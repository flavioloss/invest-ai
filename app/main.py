from app.process.tools import (
    list_available_asset_classes,
    get_investment_allocation,
    execute_investments,
    update_investments,
    get_allocations,
    save_desired_allocations,
    include_asset_class_for_user,
    include_asset_for_user,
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
import uvicorn
import os
from datetime import timedelta
import json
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


class AssetClassIncludeRequest(BaseModel):
    asset_class: str


class AssetIncludeRequest(BaseModel):
    asset_id: int = Field(ge=1)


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
            model_name="gemini/gemini-2.5-flash",
            api_key=os.getenv("GEMINI_API_KEY"),
            temperature=0.1,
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
            messages=message,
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
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/allocations/classes")
async def include_allocation_asset_class(
    request: AssetClassIncludeRequest,
    current_user: dict = Depends(get_current_user),
):
    """Adds a catalog asset class to the authenticated user's allocations."""
    result = include_asset_class_for_user(
        user_id=current_user["user_id"],
        asset_class=request.asset_class,
    )
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@app.post("/allocations/assets")
async def include_allocation_asset(
    request: AssetIncludeRequest,
    current_user: dict = Depends(get_current_user),
):
    """Adds a catalog asset to the authenticated user's allocations."""
    result = include_asset_for_user(
        user_id=current_user["user_id"],
        asset_id=request.asset_id,
    )
    if "error" in result:
        raise HTTPException(status_code=400, detail=result["error"])
    return result


@app.put("/allocations")
async def update_allocations(
    request: AllocationsUpdateRequest, current_user: dict = Depends(get_current_user)
):
    """
    Updates desired_alloc for asset classes and individual assets,
    then calls update_investments to recalculate current allocations.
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
        )
        if isinstance(result, dict) and "error" in result:
            raise HTTPException(status_code=500, detail=result["error"])
        return result
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
