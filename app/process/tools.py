import math
from app.process.db_conn import DatabaseConnection


def update_distribution(user_id: int, inv_type: tuple) -> str:
    with DatabaseConnection() as db:
        result = db.execute_query("""
            UPDATE invest_ai.fact_distribution
            SET investment_value = (
                    SELECT SUM(fa.investment_value)
                    FROM invest_ai.fact_allocation AS fa
                    INNER JOIN invest_ai.dim_asset AS da
                        ON fa.asset_id = da.asset_id
                    WHERE da.asset_type = %(inv_type)s
                )
            WHERE investment_type = %(inv_type)s
            AND user_id = %(user_id)s
        """, {"inv_type": inv_type[0], "user_id": user_id})
        if not result:
            return "Error updating distribution value."

        result = db.execute_query("""
            UPDATE invest_ai.fact_distribution
                SET current_alloc = (
                    SELECT investment_value / (
                        SELECT SUM(investment_value)
                        FROM invest_ai.fact_allocation
                    )
                )
                WHERE user_id = %(user_id)s
                AND investment_type = %(inv_type)s;
        """, {"user_id": user_id, "inv_type": inv_type[0]})
        if not result:
            return "Error updating distribution percentage."

        return "Distribution value and percentage updated successfully."


def update_allocation(user_id: int, inv_type: tuple) -> str:
    with DatabaseConnection() as db:
        result = db.execute_query("""
            UPDATE invest_ai.fact_allocation AS fa
            SET current_alloc = fa.investment_value / (
                SELECT SUM(fa2.investment_value)
                FROM invest_ai.fact_allocation fa2
                INNER JOIN invest_ai.dim_asset da2
                    ON fa2.asset_id = da2.asset_id
                WHERE da2.asset_type = %(asset_type)s
                AND fa2.user_id = %(user_id)s
            )
            FROM invest_ai.dim_asset AS da
            WHERE fa.asset_id = da.asset_id
            AND da.asset_type = %(asset_type)s
            AND fa.user_id = %(user_id)s;
        """, {"asset_type": inv_type[0], "user_id": user_id})
    if not result:
        return "Error updating asset allocation percentage."

    return "Asset allocation percentage updated successfully."


def update_investments(user_id: int) -> str:
    with DatabaseConnection() as db:
        investment_types = db.execute_query("""
            SELECT DISTINCT da.asset_type
            FROM invest_ai.dim_asset AS da
            INNER JOIN invest_ai.fact_allocation AS fa
                ON fa.asset_id = da.asset_id
            WHERE fa.user_id = %(user_id)s
            AND fa.investment_value > 0;
        """, {"user_id": user_id})

    for inv_type in investment_types:
        message_dist = update_distribution(user_id, inv_type)
        message_alloc = update_allocation(user_id, inv_type)

        if "Error" in message_dist:
            return message_dist

        if "Error" in message_alloc:
            return message_alloc
    
    return "Investment allocations and distributions updated successfully."


def check_if_asset_exists(tick_code: str) -> bool:
    try:
        with DatabaseConnection() as db:
            result = db.execute_query("""
                SELECT COUNT(*) AS asset_count
                FROM invest_ai.dim_asset
                WHERE tick_code = %(tick_code)s;
            """, {"tick_code": tick_code})
        return result[0][0] > 0
    except Exception as e:
        return {"error": f"Error checking if asset exists: {e}"}


def get_investment_allocation_step(
    user_id: int, 
    asset_type: str, 
    investment_value: float
) -> dict:
    """
    Given a total investment value, this function returns the
    monetary value for each investment based on each investment desired allocation.
    Works for specific asset types, not general investment distribution.
    """
    distribution = {}
    sum_to_be_invested = 0
    updated_inv_value = investment_value

    try:
        with DatabaseConnection() as db:
            while math.ceil(sum_to_be_invested) != investment_value:
                dataset = db.execute_query_to_df("""
                    SELECT da.tick_code, fa.current_alloc, fa.desired_alloc
                    FROM invest_ai.dim_asset AS da
                    INNER JOIN invest_ai.fact_allocation AS fa 
                        ON da.asset_id = fa.asset_id
                    WHERE fa.user_id = %(user_id)s
                    AND da.asset_type = %(asset_type)s;
                """, {"user_id": user_id, "asset_type": asset_type})
                if dataset.empty:
                    return {"error": f"No data found for user {user_id} and asset type {asset_type}"}

                for _, row in dataset.iterrows():
                    if (
                        row["desired_alloc"] >= row["current_alloc"]
                        and row["desired_alloc"] < 1.0
                    ):
                        if distribution.get(row["tick_code"]) is None:
                            distribution[row["tick_code"]] = (
                                float(row["desired_alloc"]) * updated_inv_value
                            )
                        else:
                            distribution[row["tick_code"]] += (
                                float(row["desired_alloc"]) * updated_inv_value
                            )

                sum_to_be_invested = sum(list(distribution.values()))
                updated_inv_value = investment_value - sum_to_be_invested

        for key in distribution.keys():
            distribution[key] = float(round(distribution[key], 2))

        return distribution

    except Exception as e:
        return {"error": f"Error calculating investment allocation: {e}"}


def get_investment_allocation(
    user_id: int,
    investment_value: float,
    asset_type: str = 'all',
) -> dict:
    """
    Given a total investment value, this function returns the
    monetary value for each investment type based on each type desired allocation.
    Works for general investment distribution.
    """
    try:
        if asset_type != 'all':
            distribution = get_investment_allocation_step(user_id, asset_type, investment_value)
            return distribution
        else:
            inv_types_and_allocs = {}
            with DatabaseConnection() as db:
                query = """
                    SELECT DISTINCT investment_type
                    FROM invest_ai.fact_distribution
                    WHERE user_id = %(user_id)s
                    AND investment_value > 0
                """
                investment_types = db.execute_query(query, {"user_id": user_id})
            if not investment_types:
                return {"error": f"No data found for user {user_id}"}
            for inv_type in investment_types:
                alloc = get_investment_allocation_step(user_id, inv_type[0], investment_value)
                inv_types_and_allocs[inv_type[0]] = alloc
            return inv_types_and_allocs

    except Exception as e:
        return {"error": f"Error calculating distribution allocation: {e}"}


def execute_investments_step(
    user_id: int, 
    alloc_dict: dict,
    asset_type: str
) -> str:

    try:
        with DatabaseConnection() as db:
            values_dataset = db.execute_query_to_df("""
                SELECT da.tick_code, fa.investment_value
                FROM invest_ai.dim_asset AS da
                INNER JOIN invest_ai.fact_allocation AS fa 
                    ON da.asset_id = fa.asset_id
                WHERE fa.user_id = %(user_id)s
                AND da.asset_type = %(asset_type)s;
            """, {"user_id": user_id, "asset_type": asset_type})

            for tick_code, invest_value in alloc_dict.items():
                values_dataset.loc[
                    values_dataset["tick_code"] == tick_code, "investment_value"
                ] = (
                    values_dataset.loc[
                        values_dataset["tick_code"] == tick_code, "investment_value"
                    ].astype(float)
                    + invest_value
                )

            values_dataset["investment_value"] = values_dataset["investment_value"].astype(
                float
            )

            tick_value_string = ", ".join(
                str(tuple(row)) for row in values_dataset.itertuples(index=False, name=None)
            )

            db.execute_query("""
                UPDATE invest_ai.fact_allocation AS fa
                SET investment_value = v.new_value
                FROM (
                    VALUES %(tick_value_string)s
                ) AS v(tick_code, new_value), invest_ai.dim_asset AS da
                WHERE fa.asset_id = da.asset_id
                AND da.tick_code = v.tick_code
                AND fa.user_id = %(user_id)s
                AND da.asset_type = %(asset_type)s;
            """, {
                "tick_value_string": tick_value_string,
                "user_id": user_id,
                "asset_type": asset_type
            })

            update_investments(user_id)
            return "Investments executed successfully."
    
    except Exception as e:
        return f"Error executing investments: {e}"


def execute_investments(
    user_id: int, 
    alloc_dict: dict,
    asset_type: str = 'all'
) -> None:
    if asset_type == 'all':
        for asset, dist in alloc_dict.items():
            execute_investments_step(
                user_id=user_id,
                asset_type=asset,
                alloc_dict=dist
            )
    else:
        execute_investments_step(
            user_id=user_id,
            asset_type=asset_type,
            alloc_dict=alloc_dict
        )
    update_investments(user_id=user_id)