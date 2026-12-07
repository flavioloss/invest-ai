from app.process.tools import (
    list_available_asset_classes,
    get_investment_allocation,
    execute_investments,
    update_investments,
    get_allocations,
    save_desired_allocations,
    get_user_investments,
    save_user_investments,
)
from app.process.prompts import (
    INVEST_CHATBOT_SYSTEM_PROMPT,
    INVEST_CHATBOT_USER_PROMPT,
)
from app.process.llm import LLM
from app.process.memory import (
    insert_chat_history, 
    get_chat_history,
    process_chat_history
)
from app.auth.api_auth import (
    create_access_token,
    get_current_user,
    get_user,
    verify_password,
    create_user,
    update_user_password,
    UserCreate, 
    UserPasswordUpdate,
    UserResponse,
    Token
)
from fastapi import Depends, FastAPI, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, Field
from datetime import date, datetime, timedelta, timezone
from psycopg2 import IntegrityError
from app.process.db_conn import DatabaseConnection
from app.process.build_financial_report import FinancialReportBuilder
import uvicorn
import os
import json
import math
import requests
from dotenv import load_dotenv
from typing import Dict, List, Union
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

app = FastAPI()

# CORS Middleware
origins = [
    "http://meuroboinvestidor.com.br",
    "https://meuroboinvestidor.com.br",
    "https://app.meuroboinvestidor.com.br",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/token", response_model=Token)
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    user = get_user(form_data.username)
    if not user or not verify_password(form_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=30)
    access_token = create_access_token(
        data={"sub": user["email"]}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/users/me", response_model=UserResponse)
async def read_users_me(current_user: dict = Depends(get_current_user)):
    return current_user

@app.post("/users", response_model=UserResponse)
def register_user(user: UserCreate):
    """Creates a new user."""
    return create_user(user)

@app.put("/users/password")
def update_password(update_data: UserPasswordUpdate, current_user: dict = Depends(get_current_user)):
    """Updates a user's password."""
    return update_user_password(current_user["email"], update_data)


def require_administrator(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != "administrator":
        raise HTTPException(status_code=403, detail="Acesso restrito a administradores")
    return current_user


class AssetCreate(BaseModel):
    asset_class: str = Field(min_length=1, max_length=20)
    tick_code: str = Field(min_length=1, max_length=10)
    asset_name: str = Field(min_length=1)
    region: str | None = Field(default=None, max_length=50)
    sector: str | None = Field(default=None, max_length=50)
    category: str | None = Field(default=None, max_length=50)
    company_size: str | None = Field(default=None, max_length=20)
    currency: str | None = Field(default=None, max_length=10)
    asset_manager: str | None = Field(default=None, max_length=100)
    expense_ratio: float | None = Field(default=None, ge=0, le=9.9999)
    current_price: float | None = Field(default=None, ge=0, le=99999999.99)
    yearly_rentability: float | None = Field(default=None, ge=-999.99, le=999.99)
    dividend_yield: float | None = Field(default=None, ge=0, le=999.99)
    maturity_date: date | None = None


@app.get("/admin/users")
def list_users(_: dict = Depends(require_administrator)):
    query = """
        SELECT user_id, user_name, user_email, user_phone, role
        FROM invest_ai.dim_user
        ORDER BY user_name NULLS LAST, user_email
    """
    with DatabaseConnection() as db:
        rows = db.execute_query(query)
    return [
        {"user_id": row[0], "full_name": row[1], "email": row[2], "phone": row[3], "role": row[4]}
        for row in rows
    ]


@app.delete("/admin/users/{user_id}")
def delete_user(user_id: int, current_user: dict = Depends(require_administrator)):
    if user_id == current_user["user_id"]:
        raise HTTPException(status_code=400, detail="Não é possível remover a própria conta por esta página")
    with DatabaseConnection() as db:
        rows = db.execute_query(
            "DELETE FROM invest_ai.dim_user WHERE user_id = %s RETURNING user_id",
            (user_id,),
        )
    if not rows:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    return {"message": "Usuário removido com sucesso"}


ASSET_COLUMNS = (
    "da.asset_id, ac.asset_class_name, da.tick_code, da.asset_name, da.region, da.sector, da.category, "
    "da.company_size, da.currency, da.asset_manager, da.expense_ratio, da.current_price, "
    "da.yearly_rentability, da.dividend_yield, da.maturity_date"
)


def asset_row_to_dict(row):
    return dict(zip(
        ("asset_id", "asset_class", "tick_code", "asset_name", "region", "sector", "category",
         "company_size", "currency", "asset_manager", "expense_ratio", "current_price",
         "yearly_rentability", "dividend_yield", "maturity_date"),
        row,
    ))


@app.get("/admin/assets")
def list_assets(_: dict = Depends(require_administrator)):
    with DatabaseConnection() as db:
        rows = db.execute_query(
            f"SELECT {ASSET_COLUMNS} FROM invest_ai.dim_asset AS da "
            "INNER JOIN invest_ai.dim_asset_class AS ac "
            "ON ac.asset_class_id = da.asset_class_id "
            "ORDER BY ac.asset_class_name, da.tick_code"
        )
    return [asset_row_to_dict(row) for row in rows]


@app.post("/admin/assets")
def create_asset(asset: AssetCreate, _: dict = Depends(require_administrator)):
    query = """
        WITH inserted AS (
          INSERT INTO invest_ai.dim_asset (
            asset_class_id, tick_code, asset_name, region, sector, category, company_size,
            currency, asset_manager, expense_ratio, current_price, yearly_rentability,
            dividend_yield, maturity_date
          ) SELECT ac.asset_class_id, %(tick_code)s, %(asset_name)s, %(region)s, %(sector)s,
            %(category)s, %(company_size)s, %(currency)s, %(asset_manager)s,
            %(expense_ratio)s, %(current_price)s, %(yearly_rentability)s,
            %(dividend_yield)s, %(maturity_date)s
          FROM invest_ai.dim_asset_class AS ac
          WHERE ac.asset_class_name = %(asset_class)s
          RETURNING asset_id, asset_class_id, tick_code, asset_name, region, sector, category,
                  company_size, currency, asset_manager, expense_ratio, current_price,
                  yearly_rentability, dividend_yield, maturity_date
        )
        SELECT i.asset_id, ac.asset_class_name, i.tick_code, i.asset_name, i.region, i.sector,
               i.category, i.company_size, i.currency, i.asset_manager, i.expense_ratio,
               i.current_price, i.yearly_rentability, i.dividend_yield, i.maturity_date
        FROM inserted AS i
        INNER JOIN invest_ai.dim_asset_class AS ac ON ac.asset_class_id = i.asset_class_id
    """
    values = asset.model_dump()
    values["tick_code"] = values["tick_code"].strip().upper()
    values["asset_class"] = values["asset_class"].strip()
    values["asset_name"] = values["asset_name"].strip()
    try:
        with DatabaseConnection() as db:
            rows = db.execute_query(query, values)
    except IntegrityError as error:
        if getattr(error, "pgcode", None) == "23505":
            raise HTTPException(status_code=409, detail="Já existe um ativo dessa classe com esse código")
        raise HTTPException(status_code=400, detail="Não foi possível salvar o ativo com os dados informados")
    if not rows:
        raise HTTPException(status_code=400, detail="Classe de ativo não encontrada")
    return asset_row_to_dict(rows[0])


@app.delete("/admin/assets/{asset_id}")
def delete_asset(asset_id: int, _: dict = Depends(require_administrator)):
    try:
        with DatabaseConnection() as db:
            rows = db.execute_query(
                "DELETE FROM invest_ai.dim_asset WHERE asset_id = %s RETURNING asset_id",
                (asset_id,),
            )
    except IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Este ativo está vinculado a uma carteira e não pode ser removido.",
        )
    if not rows:
        raise HTTPException(status_code=404, detail="Ativo não encontrado")
    return {"message": "Ativo removido com sucesso"}

def init_tools():
    return {
        "get_investment_allocation": {
            "function": get_investment_allocation,
            "description": (
                "Given a total investment value, this function returns the monetary "
                "value for each investment based on each investment percentage. "
                "If asset_class is 'all', it returns one estimation per asset class."
            ),
            "args": {
                "user_id": {
                    "description": "The user ID for whom to get the investment distribution.",
                    "type": "integer",
                },
                "investment_value": {
                    "description": "The total investment value to be distributed.",
                    "type": "number",
                },
                "asset_class": {
                    "description": "The asset class for which to get the investment distribution (e.g., ETF, BDR, etc). Defaults to 'all'.",
                    "type": "string",
                    "optional": True,
                    "default": "all"
                },
            },
        },
        "execute_investments": {
            "function": execute_investments,
            "description": (
                "Updates the investment values in the given asset class "
                "based on the distribution dictionary. "
                "Use the return value of the get_investment_distribution "
                "function as the parameter distribution_dict. "
                "If asset_class is 'all', it executes investments for all asset classes."
            ),
            "args": {
                "user_id": {
                    "description": "The user ID for whom to execute the investments.",
                    "type": "integer",
                },
                "alloc_dict": {
                    "description": "A dictionary with investment ticks as keys and their corresponding monetary values.",
                    "type": "object",
                },
                "asset_class": {
                    "description": "The asset class for which to execute the investments (e.g., ETF, BDR, etc). Defaults to 'all'.",
                    "type": "string",
                    "optional": True,
                    "default": "all"
                },
            },
        },
    }


@app.get("/")
async def root():
    return {"message": "InvestAI API"}


class ChatbotRequest(BaseModel):
    user_id: int
    user_message: str
    use_memory: bool = True


class UserRequest(BaseModel):
    user_id: int


class AssetClassAllocUpdate(BaseModel):
    asset_class: str
    # Allocation values are stored as ratios (for example, 0.25 means 25%).
    desired_alloc: float = Field(ge=0, le=1)


class AssetAllocUpdate(BaseModel):
    asset_id: int
    desired_alloc: float = Field(ge=0, le=1)


class AllocationsUpdateRequest(BaseModel):
    asset_class_allocations: List[AssetClassAllocUpdate]
    asset_allocations: List[AssetAllocUpdate]
    add_asset_classes: List[str] = Field(default_factory=list)
    add_asset_ids: List[int] = Field(default_factory=list)
    remove_asset_classes: List[str] = Field(default_factory=list)
    remove_asset_ids: List[int] = Field(default_factory=list)


class InvestmentValueUpdate(BaseModel):
    asset_id: int
    investment_value: float = Field(ge=0)


class InvestmentsUpdateRequest(BaseModel):
    investments: List[InvestmentValueUpdate]


@app.post("/invest_ai_chat")
async def invest_ai_chat(
    request: ChatbotRequest, current_user: dict = Depends(get_current_user)
) -> Union[str, Dict[str, str]]:
    """
    Handles the user question by providing it to a chatbot
    """
    if request.user_id != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Forbidden")

    try:
        available_tools = init_tools()
        llm = LLM(
            model_name=os.getenv("LITELLM_MODEL"),
            api_key=os.getenv("LITELLM_API_KEY"),
            available_tools=available_tools,
            verbose=True,
        )

        user_data = get_chat_history(user_id=request.user_id)
        if isinstance(user_data, dict) and "error" in user_data:
            raise HTTPException(
                status_code=500, 
                detail=f"Error retrieving chat history: {user_data['error']}"
            )

        raw_chat_history = user_data.get('chat_history', '[]')
        try:
            chat_history = json.loads(raw_chat_history)
        except json.JSONDecodeError:
            chat_history = []

        if chat_history and isinstance(chat_history[0], dict) and chat_history[0].get("role") == "system":
            chat_history[0]["content"] = INVEST_CHATBOT_SYSTEM_PROMPT

        new_chat = True
        if chat_history:
            new_chat = False

        if not request.use_memory:
            chat_history = []
            new_chat = True

        message = []
        if new_chat:
            message.append({"role": "system", "content": INVEST_CHATBOT_SYSTEM_PROMPT})

        message.append({"role": "user", "content": INVEST_CHATBOT_USER_PROMPT.format(
            user_id=request.user_id,
            available_asset_classes=list_available_asset_classes(request.user_id),
            user_question=request.user_message
        )})

        response = llm.complete_with_tools(
            user_message=message,
            call_tools=available_tools,
            insert_tool_call_instruction=True,
            chat_history=chat_history
        )

        if "error" in response:
            raise HTTPException(
                status_code=500, 
                detail=f"Error in response generation: {response['error']}"
            )

        if request.use_memory:

            processed_chat_history = process_chat_history(
                chat_history=chat_history,
                new_chat=new_chat,
                chat_messages=llm.messages,
                user_message=request.user_message,
                llm_response=response['message']
            )

            insert_result = insert_chat_history(
                user_id=request.user_id, 
                chat_history=processed_chat_history,
                new_chat=new_chat
            )

            if isinstance(insert_result, dict) and "error" in insert_result:
                raise HTTPException(
                    status_code=500, 
                    detail=f"Error saving chat history: {insert_result['error']}"
                )

        return response["message"]

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/update_user_investments")
async def update_user_investments(
    request: UserRequest, current_user: dict = Depends(get_current_user)
) -> Dict[str, str]:
    """
    Updates the investment values for a given user.
    """
    if request.user_id != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Forbidden")

    try:
        update_success = update_investments(user_id=request.user_id)
        if not update_success:
            raise HTTPException(status_code=500, detail="Error updating user investments.")

        return {"message": "User investments updated successfully."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/clear_user_chat_history")
async def clear_user_chat_history(
    request: UserRequest, current_user: dict = Depends(get_current_user)
) -> Dict[str, str]:
    """
    Clears the chat history for a given user.
    """
    if request.user_id != current_user["user_id"]:
        raise HTTPException(status_code=403, detail="Forbidden")

    try:
        result = insert_chat_history(
            user_id=request.user_id, 
            chat_history=[],
            new_chat=True
        )
        if isinstance(result, dict) and "error" in result:
            raise HTTPException(
                status_code=500, 
                detail=f"Error clearing chat history: {result['error']}"
            )

        return {"message": "Chat history cleared successfully."}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/allocations")
async def fetch_allocations(
    current_user: dict = Depends(get_current_user)
):
    """
    Returns the current and desired allocations for both asset classes
    and individual assets for the given user.
    """
    try:
        data = get_allocations(user_id=current_user["user_id"])
        if isinstance(data, dict) and "error" in data:
            raise HTTPException(status_code=500, detail=data["error"])
        return data
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Não foi possível carregar as alocações. Tente novamente.",
        )


@app.get("/exchange-rate")
def fetch_usd_brl_exchange_rate(
    current_user: dict = Depends(get_current_user),
):
    """Return the latest published USD-to-BRL reference rate."""
    del current_user  # Authentication keeps this endpoint consistent with dashboard data.
    try:
        response = requests.get(
            "https://api.frankfurter.dev/v2/rate/USD/BRL",
            timeout=5,
        )
        response.raise_for_status()
        payload = response.json()
        rate = payload.get("rate")
        if not isinstance(rate, (int, float)) or not math.isfinite(rate) or rate <= 0:
            raise ValueError("The rate provider returned an invalid USD/BRL rate.")
        return {
            "base": "USD",
            "quote": "BRL",
            "rate": rate,
            "date": payload.get("date"),
            "retrieved_at": datetime.now(timezone.utc).isoformat(),
        }
    except (requests.RequestException, ValueError, TypeError, AttributeError):
        raise HTTPException(
            status_code=502,
            detail="Não foi possível obter a cotação USD/BRL no momento.",
        )


@app.get("/investments")
async def fetch_user_investments(current_user: dict = Depends(get_current_user)):
    result = get_user_investments(current_user["user_id"])
    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])
    return result


@app.post("/assets/{asset_id}/financial-report")
async def create_asset_financial_report(
    asset_id: int, current_user: dict = Depends(get_current_user)
):
    """Return this week's report for an asset, generating it if not cached."""
    try:
        with DatabaseConnection() as db:
            eligible_asset = db.execute_query(
                """
                SELECT da.tick_code, ac.asset_class_name
                FROM invest_ai.fact_asset_allocation AS fa
                INNER JOIN invest_ai.dim_asset AS da ON da.asset_id = fa.asset_id
                INNER JOIN invest_ai.dim_asset_class AS ac
                    ON ac.asset_class_id = da.asset_class_id
                WHERE fa.user_id = %(user_id)s
                  AND fa.asset_id = %(asset_id)s
                  AND fa.desired_alloc > 0
                  AND ac.asset_class_name IN ('BDR', 'Stock')
                """,
                {"user_id": current_user["user_id"], "asset_id": asset_id},
            )
        if not eligible_asset:
            raise HTTPException(
                status_code=404,
                detail="Asset not found in your eligible desired allocation.",
            )
        return FinancialReportBuilder().build_asset_financial_report(asset_id=asset_id)
    except HTTPException:
        raise
    except LookupError:
        raise HTTPException(status_code=404, detail="Asset not found")
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Could not create asset report: {error}")


@app.post("/user-reports/{asset_class}")
async def create_user_financial_report(
    asset_class: str, current_user: dict = Depends(get_current_user)
):
    """Return this week's personalized report for a supported portfolio class."""
    if asset_class.casefold() not in {"bdr", "stock"}:
        raise HTTPException(status_code=400, detail="Reports are currently available for BDR and Stock.")
    try:
        return FinancialReportBuilder().build_financial_report(
            user_id=current_user["user_id"], asset_class=asset_class
        )
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Could not create user report: {error}")


@app.put("/investments")
async def update_user_investments_values(
    request: InvestmentsUpdateRequest,
    current_user: dict = Depends(get_current_user),
):
    result = save_user_investments(
        current_user["user_id"],
        [item.model_dump() for item in request.investments],
    )
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@app.put("/allocations")
async def update_allocations(
    request: AllocationsUpdateRequest, current_user: dict = Depends(get_current_user)
):
    """
    Saves allocation edits and staged class/asset additions or removals,
    then recalculates current allocations.
    """
    try:
        result = save_desired_allocations(
            user_id=current_user["user_id"],
            asset_class_allocations=[
                {"asset_class": a.asset_class, "desired_alloc": a.desired_alloc}
                for a in request.asset_class_allocations
            ],
            asset_allocations=[
                {"asset_id": a.asset_id, "desired_alloc": a.desired_alloc}
                for a in request.asset_allocations
            ],
            add_asset_classes=request.add_asset_classes,
            add_asset_ids=request.add_asset_ids,
            remove_asset_classes=request.remove_asset_classes,
            remove_asset_ids=request.remove_asset_ids,
        )
        if isinstance(result, dict) and "error" in result:
            raise HTTPException(status_code=500, detail=result["error"])
        return result
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Não foi possível salvar as alocações. Tente novamente.",
        )


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
