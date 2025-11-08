from process.tools import (
    update_investments,
    get_investment_allocation,
    execute_investments,
)
from fastapi import FastAPI
from fastapi_mcp import FastApiMCP
import uvicorn

app = FastAPI()


@app.get("/")
async def root():
    return {"message": "MCP Investments Server"}


@app.get("/update_investment_allocations", operation_id="update_investment_allocations")
async def update_investment_allocations(user_id: int) -> None:
    """
    Update the investment distributions and allocations for a given user.
    """
    update_investments(user_id=user_id)


@app.get("/get_investment_distribution", operation_id="get_investment_distribution")
async def get_investment_distribution(
    user_id: int, asset_type: str, total_value: int
) -> dict:
    """
    Given a total investment value, this function returns the monetary
    value for each investment based on each investment percentage.
    """
    return get_investment_allocation(
        user_id=user_id, asset_type=asset_type, investment_value=total_value
    )


@app.get("/execute_asset_investments", operation_id="execute_asset_investments")
async def execute_asset_investments(
    user_id: int, asset_type: str, distribution_dict: dict
) -> None:
    """
    Updates the investment values in the given asset type
    based on the distribution dictionary.
    Use the return value of the get_investment_distribution
    function as the parameter distribution_dict.
    """
    execute_investments(
        user_id=user_id, asset_type=asset_type, alloc_dict=distribution_dict
    )


mcp = FastApiMCP(
    app, name="MCP Investments Server", description="Simple MCP Investments Server"
)

mcp.mount()

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
