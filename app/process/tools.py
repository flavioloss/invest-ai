import math
from app.process.db_conn import DatabaseConnection
from typing import Dict

def list_available_asset_classes(user_id: int) -> list:
    """
    Lists all available asset classes for a given user.
    """
    with DatabaseConnection() as db:
        result = db.execute_query("""
            SELECT DISTINCT ac.asset_class_name
            FROM invest_ai.fact_asset_class_allocation AS fca
            INNER JOIN invest_ai.dim_asset_class AS ac
                ON ac.asset_class_id = fca.asset_class_id
            WHERE fca.user_id = %(user_id)s;
        """, {"user_id": user_id})

    if result is None:
        return "No asset classes found for user."

    return ", ".join([res[0] for res in result] )


def update_asset_class_allocation(user_id: int, asset_class: tuple) -> bool:
    with DatabaseConnection() as db:
        result = db.execute_query("""
            UPDATE invest_ai.fact_asset_class_allocation AS fca
            SET investment_value = COALESCE((
                    SELECT SUM(fa.investment_value)
                    FROM invest_ai.fact_asset_allocation AS fa
                    INNER JOIN invest_ai.dim_asset AS da
                        ON fa.asset_id = da.asset_id
                    WHERE da.asset_class_id = fca.asset_class_id
                    AND fa.user_id = %(user_id)s
                ), 0)
            FROM invest_ai.dim_asset_class AS ac
            WHERE fca.asset_class_id = ac.asset_class_id
            AND ac.asset_class_name = %(asset_class)s
            AND fca.user_id = %(user_id)s
            RETURNING user_id
        """, {"asset_class": asset_class[0], "user_id": user_id})
        if not result:
            return False

        result = db.execute_query("""
            UPDATE invest_ai.fact_asset_class_allocation
                SET current_alloc = COALESCE(
                    investment_value / NULLIF((
                        SELECT SUM(investment_value)
                        FROM invest_ai.fact_asset_allocation
                        WHERE user_id = %(user_id)s
                    ), 0), 0)
                WHERE user_id = %(user_id)s
                AND asset_class_id = (
                    SELECT asset_class_id FROM invest_ai.dim_asset_class
                    WHERE asset_class_name = %(asset_class)s
                )
                RETURNING user_id;
        """, {"user_id": user_id, "asset_class": asset_class[0]})
        if not result:
            return False

        return True


def update_asset_allocation(user_id: int, asset_class: tuple) -> bool:
    with DatabaseConnection() as db:
        result = db.execute_query("""
            UPDATE invest_ai.fact_asset_allocation AS fa
            SET current_alloc = COALESCE(fa.investment_value / NULLIF((
                SELECT SUM(fa2.investment_value)
                FROM invest_ai.fact_asset_allocation fa2
                INNER JOIN invest_ai.dim_asset da2
                    ON fa2.asset_id = da2.asset_id
                WHERE da2.asset_class_id = (
                    SELECT asset_class_id FROM invest_ai.dim_asset_class
                    WHERE asset_class_name = %(asset_class)s
                )
                AND fa2.user_id = %(user_id)s
            ), 0), 0)
            FROM invest_ai.dim_asset AS da
            WHERE fa.asset_id = da.asset_id
            AND da.asset_class_id = (
                SELECT asset_class_id FROM invest_ai.dim_asset_class
                WHERE asset_class_name = %(asset_class)s
            )
            AND fa.user_id = %(user_id)s
            RETURNING fa.user_id;
        """, {"asset_class": asset_class[0], "user_id": user_id})
    if not result:
        # A user may keep an asset class after removing its final asset.
        return True

    return True


def update_investments(user_id: int) -> bool:
    with DatabaseConnection() as db:
        investment_types = db.execute_query("""
            SELECT ac.asset_class_name
            FROM invest_ai.fact_asset_class_allocation AS fca
            INNER JOIN invest_ai.dim_asset_class AS ac
                ON ac.asset_class_id = fca.asset_class_id
            WHERE fca.user_id = %(user_id)s;
        """, {"user_id": user_id})

    for asset_class in investment_types:
        sucess_asset_class = update_asset_class_allocation(user_id, asset_class)
        sucess_asset = update_asset_allocation(user_id, asset_class)

        if not sucess_asset_class:
            return False

        if not sucess_asset:
            return False
    
    return True


def check_if_asset_exists(tick_code: str) -> bool:
    try:
        with DatabaseConnection() as db:
            result = db.execute_query("""
                SELECT COUNT(*) AS asset_count
                FROM invest_ai.dim_asset
                WHERE tick_code = %(tick_code)s;
            """, {"tick_code": tick_code})
        return result[0][0] > 0
    except Exception:
        return False


def get_investment_allocation_step(
    user_id: int, 
    asset_class: str, 
    investment_value: float
) -> Dict[str, str]:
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
            dataset = db.execute_query_to_df("""
                SELECT da.tick_code, fa.current_alloc, fa.desired_alloc
                FROM invest_ai.dim_asset AS da
                INNER JOIN invest_ai.fact_asset_allocation AS fa 
                    ON da.asset_id = fa.asset_id
                WHERE fa.user_id = %(user_id)s
                AND da.asset_class_id = (
                    SELECT asset_class_id FROM invest_ai.dim_asset_class
                    WHERE asset_class_name = %(asset_class)s
                );
            """, {"user_id": user_id, "asset_class": asset_class})

        if dataset is None or dataset.empty:
            return {"error": f"No data found for user {user_id} and asset type {asset_class}"}

        iteration = 0
        last_sum = -1.0
        while abs(sum_to_be_invested - investment_value) >= 0.01 and iteration < 1000:
            iteration += 1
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
            if abs(sum_to_be_invested - last_sum) < 1e-6:
                break
            last_sum = sum_to_be_invested
            updated_inv_value = investment_value - sum_to_be_invested

        for key in distribution.keys():
            distribution[key] = float(round(distribution[key], 2))

        return distribution

    except Exception as e:
        return {"error": f"Error calculating investment allocation: {e}"}


def get_investment_allocation(
    user_id: int,
    investment_value: float,
    asset_class: str = 'all',
) -> Dict[str, str]:
    """
    Given a total investment value, this function returns the
    monetary value for each investment type based on each type desired allocation.
    Works for general investment distribution.
    """
    try:
        if asset_class != 'all':
            distribution = get_investment_allocation_step(user_id, asset_class, investment_value)
            return distribution
        else:
            inv_types_and_allocs = {}
            with DatabaseConnection() as db:
                query = """
                    SELECT ac.asset_class_name, fca.desired_alloc
                    FROM invest_ai.fact_asset_class_allocation AS fca
                    INNER JOIN invest_ai.dim_asset_class AS ac
                        ON ac.asset_class_id = fca.asset_class_id
                    WHERE fca.user_id = %(user_id)s
                    AND desired_alloc > 0;
                """
                investment_types = db.execute_query(query, {"user_id": user_id})
            if not investment_types:
                return {"error": f"No data found for user {user_id}"}
            for inv_type, desired_alloc in investment_types:
                type_value = investment_value * float(desired_alloc)
                alloc = get_investment_allocation_step(user_id, inv_type, type_value)
                inv_types_and_allocs[inv_type] = alloc
            return inv_types_and_allocs

    except Exception as e:
        return {"error": f"Error calculating distribution allocation: {e}"}


def execute_investments_step(
    user_id: int, 
    alloc_dict: Dict[str, float],
    asset_class: str
) -> Dict[str, str]:
    """
    Updates the investment values for a specific asset class based on the provided allocation dictionary.
    Iterates until the sum of investment values matches the total investment value, with a maximum of 1000 iterations.
    """
    try:
        with DatabaseConnection() as db:
            values_dataset = db.execute_query_to_df("""
                SELECT da.tick_code, fa.investment_value
                FROM invest_ai.dim_asset AS da
                INNER JOIN invest_ai.fact_asset_allocation AS fa 
                    ON da.asset_id = fa.asset_id
                WHERE fa.user_id = %(user_id)s
                AND da.asset_class_id = (
                    SELECT asset_class_id FROM invest_ai.dim_asset_class
                    WHERE asset_class_name = %(asset_class)s
                );
            """, {"user_id": user_id, "asset_class": asset_class})

            if values_dataset is None or values_dataset.empty:
                return "No assets found to update."

            for tick_code, invest_value in alloc_dict.items():
                mask = values_dataset["tick_code"] == tick_code
                if mask.any():
                    values_dataset.loc[mask, "investment_value"] = (
                        values_dataset.loc[mask, "investment_value"].astype(float)
                        + float(invest_value)
                    )
            values_dataset["investment_value"] = values_dataset["investment_value"].astype(float)

            tick_value_string = ", ".join(
                str(tuple(row)) for row in values_dataset.itertuples(index=False, name=None)
            )
            db.execute_query(f"""
                UPDATE invest_ai.fact_asset_allocation AS fa
                SET investment_value = v.new_value
                FROM (
                    VALUES {tick_value_string}
                ) AS v(tick_code, new_value), invest_ai.dim_asset AS da
                WHERE fa.asset_id = da.asset_id
                AND da.tick_code = v.tick_code
                AND fa.user_id = %(user_id)s
                AND da.asset_class_id = (
                    SELECT asset_class_id FROM invest_ai.dim_asset_class
                    WHERE asset_class_name = %(asset_class)s
                );
            """, {
                "user_id": user_id,
                "asset_class": asset_class
            })

        update_success = update_investments(user_id)
        if not update_success:
            return {"error": "Error updating investments"}
        return {"message": "Investments executed successfully."}

    except Exception as e:
        return {"error": f"Error updating investments: {e}"}


def execute_investments(
    user_id: int, 
    alloc_dict: Dict[str, float],
    asset_class: str = 'all'
) -> Dict[str, str]:
    """
    Executes investments based on the provided allocation dictionary.
    """
    if asset_class == 'all':
        for asset, dist in alloc_dict.items():
            result = execute_investments_step(
                user_id=user_id,
                asset_class=asset,
                alloc_dict=dist
            )
            if "error" in result:
                return result
        return {"message": "Investments executed successfully."}
    else:
        result = execute_investments_step(
            user_id=user_id,
            asset_class=asset_class,
            alloc_dict=alloc_dict
        )
        if "error" in result:
            return result
        return {"message": "Investments executed successfully."}


def get_allocations(user_id: int) -> Dict:
    """
    Returns the current and desired allocations for both
    asset classes and individual assets for a given user.
    """
    try:
        with DatabaseConnection() as db:
            class_rows = db.execute_query("""
                SELECT ac.asset_class_name, fca.current_alloc, fca.desired_alloc,
                       fca.investment_value
                FROM invest_ai.fact_asset_class_allocation AS fca
                INNER JOIN invest_ai.dim_asset_class AS ac
                    ON ac.asset_class_id = fca.asset_class_id
                WHERE fca.user_id = %(user_id)s
                ORDER BY ac.asset_class_name;
            """, {"user_id": user_id})

            asset_rows = db.execute_query("""
                SELECT fa.asset_id, da.tick_code, da.asset_name, ac.asset_class_name,
                       fa.current_alloc, fa.desired_alloc
                FROM invest_ai.fact_asset_allocation AS fa
                INNER JOIN invest_ai.dim_asset AS da
                    ON fa.asset_id = da.asset_id
                INNER JOIN invest_ai.dim_asset_class AS ac
                    ON ac.asset_class_id = da.asset_class_id
                WHERE fa.user_id = %(user_id)s
                ORDER BY ac.asset_class_name, da.tick_code;
            """, {"user_id": user_id})

            available_class_rows = db.execute_query("""
                SELECT DISTINCT ac.asset_class_name
                FROM invest_ai.dim_asset AS da
                INNER JOIN invest_ai.dim_asset_class AS ac
                    ON ac.asset_class_id = da.asset_class_id
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM invest_ai.fact_asset_class_allocation AS fca
                    WHERE fca.user_id = %(user_id)s
                    AND fca.asset_class_id = da.asset_class_id
                )
                ORDER BY ac.asset_class_name;
            """, {"user_id": user_id})

            available_asset_rows = db.execute_query("""
                SELECT da.asset_id, da.tick_code, da.asset_name, ac.asset_class_name
                FROM invest_ai.dim_asset AS da
                INNER JOIN invest_ai.dim_asset_class AS ac
                    ON ac.asset_class_id = da.asset_class_id
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM invest_ai.fact_asset_allocation AS fa
                    WHERE fa.user_id = %(user_id)s
                    AND fa.asset_id = da.asset_id
                )
                ORDER BY ac.asset_class_name, da.tick_code;
            """, {"user_id": user_id})

        asset_class_allocations = [
            {
                "asset_class": row[0],
                "current_alloc": float(row[1]),
                "desired_alloc": float(row[2]),
                "investment_value": float(row[3] or 0),
            }
            for row in class_rows
        ]

        asset_allocations = [
            {
                "asset_id": row[0],
                "tick_code": row[1],
                "asset_name": row[2],
                "asset_class": row[3],
                "current_alloc": float(row[4]),
                "desired_alloc": float(row[5]),
            }
            for row in asset_rows
        ]

        available_assets = [
            {
                "asset_id": row[0],
                "tick_code": row[1],
                "asset_name": row[2],
                "asset_class": row[3],
            }
            for row in available_asset_rows
        ]

        return {
            "asset_class_allocations": asset_class_allocations,
            "asset_allocations": asset_allocations,
            "available_asset_classes": [row[0] for row in available_class_rows],
            "available_assets": available_assets,
        }

    except Exception:
        return {"error": "Não foi possível carregar as alocações. Tente novamente."}


def get_user_investments(user_id: int) -> Dict:
    try:
        with DatabaseConnection() as db:
            rows = db.execute_query("""
                SELECT ac.asset_class_name, fa.asset_id, da.tick_code, da.asset_name,
                       fa.investment_value
                FROM invest_ai.fact_asset_allocation fa
                JOIN invest_ai.dim_asset da ON da.asset_id = fa.asset_id
                JOIN invest_ai.dim_asset_class ac ON ac.asset_class_id = da.asset_class_id
                WHERE fa.user_id = %(user_id)s
                ORDER BY ac.asset_class_name, da.tick_code;
            """, {"user_id": user_id})
        return {"assets": [{"asset_class": r[0], "asset_id": r[1], "tick_code": r[2],
                             "asset_name": r[3], "investment_value": float(r[4] or 0)} for r in rows]}
    except Exception:
        return {"error": "Não foi possível carregar os investimentos. Tente novamente."}


def save_user_investments(user_id: int, investments: list) -> Dict:
    try:
        ids = [item["asset_id"] for item in investments]
        if len(ids) != len(set(ids)):
            return {"error": "Há ativos duplicados na solicitação."}
        with DatabaseConnection() as db:
            for item in investments:
                updated = db.execute_query("""
                    UPDATE invest_ai.fact_asset_allocation
                    SET investment_value = %(investment_value)s
                    WHERE user_id = %(user_id)s AND asset_id = %(asset_id)s
                    RETURNING asset_id;
                """, {"user_id": user_id, **item})
                if not updated:
                    raise ValueError("Um ativo não foi encontrado para este usuário.")
        if not update_investments(user_id):
            return {"error": "Não foi possível recalcular as alocações atuais."}
        return {"message": "Investimentos atualizados com sucesso."}
    except Exception:
        return {"error": "Não foi possível salvar os investimentos. Tente novamente."}


def save_desired_allocations(
    user_id: int,
    asset_class_allocations: list,
    asset_allocations: list,
    add_asset_classes: list | None = None,
    add_asset_ids: list | None = None,
    remove_asset_classes: list | None = None,
    remove_asset_ids: list | None = None,
) -> Dict:
    """
    Applies staged allocation edits, additions, and removals for one user,
    then recalculates current allocations.
    """
    try:
        add_asset_classes = add_asset_classes or []
        add_asset_ids = add_asset_ids or []
        remove_asset_classes = remove_asset_classes or []
        remove_asset_ids = remove_asset_ids or []

        class_keys = [entry["asset_class"] for entry in asset_class_allocations]
        asset_keys = [entry["asset_id"] for entry in asset_allocations]
        if len(class_keys) != len(set(class_keys)):
            return {"error": "Há classes de ativos duplicadas na solicitação."}
        if len(asset_keys) != len(set(asset_keys)):
            return {"error": "Há ativos duplicados na solicitação."}
        if len(add_asset_classes) != len(set(add_asset_classes)):
            return {"error": "Há classes de ativos duplicadas para inclusão."}
        if len(add_asset_ids) != len(set(add_asset_ids)):
            return {"error": "Há ativos duplicados para inclusão."}
        if len(remove_asset_classes) != len(set(remove_asset_classes)):
            return {"error": "Há classes de ativos duplicadas para remoção."}
        if len(remove_asset_ids) != len(set(remove_asset_ids)):
            return {"error": "Há ativos duplicados para remoção."}
        if set(remove_asset_classes) & set(class_keys):
            return {"error": "Uma classe removida não pode ser alterada na mesma solicitação."}
        if set(remove_asset_ids) & set(asset_keys):
            return {"error": "Um ativo removido não pode ser alterado na mesma solicitação."}
        if set(add_asset_classes) & set(remove_asset_classes):
            return {"error": "A mesma classe de ativo não pode ser incluída e removida na mesma solicitação."}
        if set(add_asset_ids) & set(remove_asset_ids):
            return {"error": "O mesmo ativo não pode ser incluído e removido na mesma solicitação."}

        allocation_sum_tolerance = 0.000001
        class_total = sum(float(entry["desired_alloc"]) for entry in asset_class_allocations)
        if abs(class_total - 1.0) > allocation_sum_tolerance:
            return {"error": "A soma das alocações desejadas por classe de ativo deve ser exatamente 100%."}

        with DatabaseConnection() as db:
            asset_desired_totals_by_class = {}
            for entry in asset_allocations:
                asset_class_rows = db.execute_query("""
                    SELECT ac.asset_class_name
                    FROM invest_ai.dim_asset AS da
                    INNER JOIN invest_ai.dim_asset_class AS ac
                        ON ac.asset_class_id = da.asset_class_id
                    WHERE asset_id = %(asset_id)s;
                """, {"asset_id": entry["asset_id"]})
                if not asset_class_rows:
                    return {"error": f"Ativo não encontrado: {entry['asset_id']}."}
                asset_class = asset_class_rows[0][0]
                asset_desired_totals_by_class[asset_class] = (
                    asset_desired_totals_by_class.get(asset_class, 0.0)
                    + float(entry["desired_alloc"])
                )

            unbalanced_asset_classes = [
                asset_class
                for asset_class, total in asset_desired_totals_by_class.items()
                if abs(total - 1.0) > allocation_sum_tolerance
            ]
            if unbalanced_asset_classes:
                return {
                    "error": (
                        "A soma das alocações desejadas dos ativos deve ser exatamente 100% "
                        "para cada classe: "
                        + ", ".join(unbalanced_asset_classes)
                        + "."
                    )
                }

            for asset_class in remove_asset_classes:
                existing_class = db.execute_query("""
                    SELECT 1
                    FROM invest_ai.fact_asset_class_allocation
                    WHERE user_id = %(user_id)s
                    AND asset_class_id = (
                        SELECT asset_class_id FROM invest_ai.dim_asset_class
                        WHERE asset_class_name = %(asset_class)s
                    );
                """, {"user_id": user_id, "asset_class": asset_class})
                if not existing_class:
                    raise ValueError(f"Classe de ativo não encontrada: {asset_class}.")

                db.execute_query("""
                    DELETE FROM invest_ai.fact_asset_allocation AS fa
                    USING invest_ai.dim_asset AS da
                    WHERE fa.asset_id = da.asset_id
                    AND fa.user_id = %(user_id)s
                    AND da.asset_class_id = (
                        SELECT asset_class_id FROM invest_ai.dim_asset_class
                        WHERE asset_class_name = %(asset_class)s
                    );
                """, {"user_id": user_id, "asset_class": asset_class})

                db.execute_query("""
                    DELETE FROM invest_ai.fact_asset_class_allocation
                    WHERE user_id = %(user_id)s
                    AND asset_class_id = (
                        SELECT asset_class_id FROM invest_ai.dim_asset_class
                        WHERE asset_class_name = %(asset_class)s
                    );
                """, {"user_id": user_id, "asset_class": asset_class})

            for asset_id in remove_asset_ids:
                removed_asset = db.execute_query("""
                    DELETE FROM invest_ai.fact_asset_allocation
                    WHERE user_id = %(user_id)s
                    AND asset_id = %(asset_id)s
                    RETURNING asset_id;
                """, {"user_id": user_id, "asset_id": asset_id})
                if len(removed_asset) != 1:
                    asset_class_rows = db.execute_query("""
                        SELECT ac.asset_class_name
                        FROM invest_ai.dim_asset AS da
                        INNER JOIN invest_ai.dim_asset_class AS ac
                            ON ac.asset_class_id = da.asset_class_id
                        WHERE asset_id = %(asset_id)s;
                    """, {"asset_id": asset_id})
                    if (
                        asset_class_rows
                        and asset_class_rows[0][0] in remove_asset_classes
                    ):
                        # The class removal already deleted this asset row.
                        continue
                    raise ValueError(f"Ativo não encontrado: {asset_id}.")

            for asset_class in add_asset_classes:
                available = db.execute_query("""
                    SELECT 1 FROM invest_ai.dim_asset AS da
                    INNER JOIN invest_ai.dim_asset_class AS ac
                        ON ac.asset_class_id = da.asset_class_id
                    WHERE ac.asset_class_name = %(asset_class)s
                    LIMIT 1;
                """, {"asset_class": asset_class})
                if not available:
                    raise ValueError(f"Classe de ativo indisponível: {asset_class}.")

                db.execute_query("""
                    INSERT INTO invest_ai.fact_asset_class_allocation (
                        user_id, asset_class_id, current_alloc, desired_alloc
                    )
                    VALUES (
                        %(user_id)s,
                        (SELECT asset_class_id FROM invest_ai.dim_asset_class
                         WHERE asset_class_name = %(asset_class)s), 0, 0
                    )
                    ON CONFLICT (user_id, asset_class_id) DO NOTHING;
                """, {"user_id": user_id, "asset_class": asset_class})

            for asset_id in add_asset_ids:
                asset_rows = db.execute_query("""
                    SELECT ac.asset_class_name
                    FROM invest_ai.dim_asset AS da
                    INNER JOIN invest_ai.dim_asset_class AS ac
                        ON ac.asset_class_id = da.asset_class_id
                    WHERE da.asset_id = %(asset_id)s;
                """, {"asset_id": asset_id})
                if not asset_rows:
                    raise ValueError(f"Ativo indisponível: {asset_id}.")
                asset_class = asset_rows[0][0]

                db.execute_query("""
                    INSERT INTO invest_ai.fact_asset_class_allocation (
                        user_id, asset_class_id, current_alloc, desired_alloc
                    )
                    VALUES (
                        %(user_id)s,
                        (SELECT asset_class_id FROM invest_ai.dim_asset_class
                         WHERE asset_class_name = %(asset_class)s), 0, 0
                    )
                    ON CONFLICT (user_id, asset_class_id) DO NOTHING;
                """, {"user_id": user_id, "asset_class": asset_class})

                db.execute_query("""
                    INSERT INTO invest_ai.fact_asset_allocation (
                        user_id, asset_id, current_alloc, desired_alloc
                    )
                    VALUES (%(user_id)s, %(asset_id)s, 0, 0)
                    ON CONFLICT (user_id, asset_id) DO NOTHING;
                """, {"user_id": user_id, "asset_id": asset_id})

            for entry in asset_class_allocations:
                updated = db.execute_query("""
                    UPDATE invest_ai.fact_asset_class_allocation
                    SET desired_alloc = %(desired_alloc)s
                    WHERE user_id = %(user_id)s
                    AND asset_class_id = (
                        SELECT asset_class_id FROM invest_ai.dim_asset_class
                        WHERE asset_class_name = %(asset_class)s
                    )
                    RETURNING asset_class_id;
                """, {
                    "user_id": user_id,
                    "asset_class": entry["asset_class"],
                    "desired_alloc": entry["desired_alloc"],
                })
                if len(updated) != 1:
                    raise ValueError(f"Classe de ativo não encontrada: {entry['asset_class']}.")

            for entry in asset_allocations:
                updated = db.execute_query("""
                    UPDATE invest_ai.fact_asset_allocation
                    SET desired_alloc = %(desired_alloc)s
                    WHERE user_id = %(user_id)s
                    AND asset_id = %(asset_id)s
                    RETURNING asset_id;
                """, {
                    "user_id": user_id,
                    "asset_id": entry["asset_id"],
                    "desired_alloc": entry["desired_alloc"],
                })
                if len(updated) != 1:
                    raise ValueError(f"Ativo não encontrado: {entry['asset_id']}.")

        if not update_investments(user_id):
            return {"error": "Não foi possível recalcular os investimentos após salvar as alocações."}

        return {"message": "Alocações atualizadas com sucesso."}

    except Exception:
        return {"error": "Não foi possível salvar as alocações. Tente novamente."}
