import pandas as pd
from openpyxl import load_workbook
from pydantic import BaseModel
import uvicorn
import math
from utils.db_conn import DatabaseConnection

db = DatabaseConnection()

def update_investments(user_id):
    investment_types = db.execute_query(f"""
        SELECT DISTINCT da.asset_type
        FROM ai_invest.dim_asset AS da
        INNER JOIN ai_invest.fact_allocation AS fa
            ON fa.asset_id = da.asset_id
        WHERE fa.user_id = {user_id} 
        AND fa.investment_value > 0
    """)
    for inv_type in investment_types:
        update_distribution(user_id, inv_type)
        update_allocation(user_id, inv_type)


def update_distribution(user_id, inv_type):
    db.execute_query(f"""
        UPDATE ai_invest.fact_distribution
        SET investment_value = (
                SELECT SUM(fa.investment_value)
                FROM ai_invest.fact_allocation AS fa
                INNER JOIN ai_invest.dim_asset AS da
                    ON fa.asset_id = da.asset_id
                WHERE da.asset_type = '{inv_type[0]}'
            )
        WHERE investment_type = '{inv_type[0]}'
        AND user_id = {user_id}
    """)

    db.execute_query(f"""
        UPDATE ai_invest.fact_distribution
            SET current_alloc = (
                SELECT investment_value / (
                    SELECT SUM(investment_value)
                    FROM ai_invest.fact_allocation
                )
            )
            WHERE user_id = {user_id}
            AND investment_type = '{inv_type[0]}';
    """)


def update_allocation(user_id, inv_type):
    db.execute_query(f"""
        UPDATE ai_invest.fact_allocation AS fa
        SET current_alloc = (
            SELECT fa.investment_value / (
                SELECT SUM(investment_value)
                FROM ai_invest.fact_allocation fa
                INNER JOIN ai_invest.dim_asset da
                    ON fa.asset_id = da.asset_id
                WHERE da.asset_type = '{inv_type[0]}'
                AND fa.user_id = {user_id}
            )
        )
        FROM ai_invest.dim_asset AS da
        WHERE fa.asset_id = da.asset_id
        AND da.asset_type = '{inv_type[0]}'
        AND fa.user_id = {user_id}
    """)


def get_investment_distribution(sheet_name: str, total_value: int) -> dict:
    """
    Given a total investment value, this function returns the 
    monetary value for each investment based on each investment percentage.
    """
    df = pd.read_excel("investments.xlsx", sheet_name=sheet_name).fillna(0)
    def_col = df.columns[0]
    distribution = {}
    sum_to_be_invested = 0
    new_value = total_value
    while math.ceil(sum_to_be_invested) != total_value:
        for _, row in df.iterrows():
            if row["Target Percentage"] >= row["Current Percentage"] and \
                row["Target Percentage"] < 1.0:
                if distribution.get(row[def_col]) is None:
                    distribution[row[def_col]] = row["Target Percentage"] * new_value
                else:
                    distribution[row[def_col]] += row["Target Percentage"] * new_value
        sum_to_be_invested = sum(list(distribution.values()))
        new_value = total_value - sum_to_be_invested
    for key in distribution.keys():
        distribution[key] = round(distribution[key], 2)
    return distribution


class InvestmentRequest(BaseModel):
    sheet_name: str
    distribution_dict: dict

@app.post(
    "/execute_investments",
    operation_id="execute_investments"
)
async def execute_investments(
    request: InvestmentRequest
) -> None:
    """
    Updates the investment values in the given sheet
    based on the distribution dictionary.
    Use the return value of the get_investment_distribution
    function as the parameter distribution_dict.
    """
    wb = load_workbook(SPREADSHEET_FILEPATH)
    ws = wb[request.sheet_name]
    for cols in list(ws.rows)[0]:
        if cols.value == "Investment":
            investment_letter = cols.column_letter
    for idx, tick_xls in enumerate(ws["A"][1:], start=1):
        current_investment = ws[investment_letter][idx].value or 0
        for tick_inv, quant in request.distribution_dict.items():
            if tick_xls.value == tick_inv and not isinstance(current_investment, str):
                ws[investment_letter][idx].value = current_investment + quant
    wb.save(SPREADSHEET_FILEPATH)


mcp = FastApiMCP(
    app,
    name="MCP Investments Server",
    description="Simple MCP Investments Server"
)

mcp.mount()

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)