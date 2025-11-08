import math
from invest_ai.app.process.db_conn import DatabaseConnection

db = DatabaseConnection()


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
        SET current_alloc = fa.investment_value / (
            SELECT SUM(fa2.investment_value)
            FROM ai_invest.fact_allocation fa2
            INNER JOIN ai_invest.dim_asset da2
                ON fa2.asset_id = da2.asset_id
            WHERE da2.asset_type = '{inv_type[0]}'
            AND fa2.user_id = {user_id}
        )
        FROM ai_invest.dim_asset AS da
        WHERE fa.asset_id = da.asset_id
        AND da.asset_type = '{inv_type[0]}'
        AND fa.user_id = {user_id};
    """)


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


def get_investment_allocation(user_id, asset_type, investment_value):
    """
    Given a total investment value, this function returns the
    monetary value for each investment based on each investment desired allocation.
    Works for specific asset types, not general investment distribution.
    """
    distribution = {}
    sum_to_be_invested = 0
    updated_inv_value = investment_value

    while math.ceil(sum_to_be_invested) != investment_value:
        dataset = db.execute_query_to_df(f"""
            SELECT da.tick_code, fa.current_alloc, fa.desired_alloc
            FROM ai_invest.dim_asset AS da
            INNER JOIN ai_invest.fact_allocation AS fa 
                ON da.asset_id = fa.asset_id
            WHERE fa.user_id = {user_id}
            AND da.asset_type = '{asset_type}'
        """)

        for _, row in dataset.iterrows():
            if (
                row["desired_alloc"] >= row["current_alloc"]
                and row["desired_alloc"] < 1.0
            ):
                if distribution.get(row["tick_code"]) is None:
                    distribution[row["tick_code"]] = (
                        row["desired_alloc"] * updated_inv_value
                    )
                else:
                    distribution[row["tick_code"]] += (
                        row["desired_alloc"] * updated_inv_value
                    )

        sum_to_be_invested = sum(list(distribution.values()))
        updated_inv_value = investment_value - sum_to_be_invested

    for key in distribution.keys():
        distribution[key] = float(round(distribution[key], 2))

    return distribution


def check_if_asset_exists(tick_code):
    result = db.execute_query(f"""
        SELECT COUNT(*) AS asset_count
        FROM ai_invest.dim_asset
        WHERE tick_code = '{tick_code}'
    """)

    return result[0][0] > 0


def execute_investments(user_id, asset_type, alloc_dict):
    values_dataset = db.execute_query_to_df(f"""
        SELECT da.tick_code, fa.investment_value
        FROM ai_invest.dim_asset AS da
        INNER JOIN ai_invest.fact_allocation AS fa 
            ON da.asset_id = fa.asset_id
        WHERE fa.user_id = {user_id}
        AND da.asset_type = '{asset_type}'
    """)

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

    db.execute_query(f"""
        UPDATE ai_invest.fact_allocation AS fa
        SET investment_value = v.new_value
        FROM (
            VALUES {tick_value_string}
        ) AS v(tick_code, new_value), ai_invest.dim_asset AS da
        WHERE fa.asset_id = da.asset_id
        AND da.tick_code = v.tick_code
        AND fa.user_id = {user_id}
        AND da.asset_type = '{asset_type}';
    """)
    update_investments(user_id)
