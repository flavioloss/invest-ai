from app.process.tools import (
    update_investments,
    get_investment_allocation,
    execute_investments,
)
from fastapi import FastAPI
from fastapi_mcp import FastApiMCP
from pydantic import BaseModel
import uvicorn

app = FastAPI()


@app.get("/")
async def root():
    return {"message": "MCP Investments Server"}


@app.get("/update_investment_allocations", operation_id="update_investment_allocations")
async def update_investment_allocations(user_id: int) -> None:
    """
    Update the investment distributions and allocations for a given user.

    Arguments:
    user_id [int]: The user ID for whom to update the investments.
    """
    update_investments(user_id=user_id)


@app.get("/get_investment_distribution", operation_id="get_investment_distribution")
async def get_investment_distribution(
    user_id: int, total_value: float, asset_class: str = 'all'
) -> dict:
    """
    Given a total investment value, this function returns the monetary
    value for each investment based on each investment percentage.
    If asset_class is 'all', it returns one estimation per asset class.

    Arguments:
    user_id [int]: The user ID for whom to get the investment distribution.
    total_value [float]: The total investment value to be distributed.
    asset_class [Optional] [str]: The asset class for 
    which to get the investment distribution. Default is 'all'.

    Returns:
    dict: A dictionary with investment ticks as keys and their corresponding monetary values.
    """
    return get_investment_allocation(
        user_id=user_id, investment_value=total_value, asset_class=asset_class
    )

class ExecuteInvestmentsRequest(BaseModel):
    user_id: int
    distribution_dict: dict
    asset_class: str = 'all'


@app.post("/execute_asset_investments", operation_id="execute_asset_investments")
async def execute_asset_investments(
    request: ExecuteInvestmentsRequest
) -> None:
    """
    Updates the investment values in the given asset class
    based on the distribution dictionary.
    Use the return value of the get_investment_distribution
    function as the parameter distribution_dict.
    If asset_class is 'all', it executes investments for all asset classes.

    Arguments:
    user_id [int]: The user ID for whom to execute the investments.
    distribution_dict [dict]: A dictionary with investment ticks as keys and their corresponding monetary values.
    asset_class [Optional] [str]: The asset class for which to execute the investments. Default is 'all'.
    """
    if request.asset_class == 'all':
        for asset, dist in request.distribution_dict.items():
            execute_investments(
                user_id=request.user_id, asset_class=asset, alloc_dict=dist
            )
    else:
        execute_investments(
            user_id=request.user_id,
            asset_class=request.asset_class,
            alloc_dict=request.distribution_dict
        )


mcp = FastApiMCP(
    app, name="MCP Investments Server", description="This server can be used to manage investments in a Database."
)

mcp.mount()

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
