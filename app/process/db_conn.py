from typing import Optional
import psycopg2
import os
import pandas as pd
import functools
from contextlib import closing


@functools.lru_cache(maxsize=4)
def _get_creds_cached():
    return {
        "POSTGRES_HOST": os.getenv("POSTGRES_HOST"),
        "POSTGRES_DB": os.getenv("POSTGRES_DB"),
        "POSTGRES_USER": os.getenv("POSTGRES_USER"),
        "POSTGRES_PASSWORD": os.getenv("POSTGRES_PASSWORD"),
        "POSTGRES_PORT": os.getenv("POSTGRES_PORT"),
    }


class DatabaseConnection:
    """
    A class to handle PostgreSQL database connections and queries.
    """
    def __init__(self):
        pg_secrets = _get_creds_cached()
        self._conn_kwargs = {
            "host": pg_secrets.get("POSTGRES_HOST"),
            "database": pg_secrets.get("POSTGRES_DB"),
            "user": pg_secrets.get("POSTGRES_USER"),
            "password": pg_secrets.get("POSTGRES_PASSWORD"),
            "port": pg_secrets.get("POSTGRES_PORT"),
        }
        self._conn: Optional[psycopg2.extensions.connection] = None

    def __enter__(self):
        self._conn = psycopg2.connect(**self._conn_kwargs)
        return self
    
    def __exit__(self, exc_type, exc, tb):
        if exc:
            self._conn.rollback()
        else:
            self._conn.commit()
        self._conn.close()
        self._conn = None

    def close(self):
        if self._conn is not None:
            self._conn.close()
            self._conn = None

    def execute_query(self, query: str, params: Optional[dict] = None) -> list:
        """Execute a query and return rows (empty list for non-SELECT, no-RETURNING)."""
        if self._conn is not None:
            return self._run(self._conn, query, params)

        with closing(psycopg2.connect(**self._conn_kwargs)) as conn:
            with conn:
                return self._run(conn, query, params)

    @staticmethod
    def _run(conn, query: str, params: Optional[dict]) -> list:
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return cursor.fetchall() if cursor.description is not None else []


    def execute_query_to_df(self, query: str, params: Optional[dict] = None):
        if self._conn is not None:
            return self._run_to_df(self._conn, query, params)

        with closing(psycopg2.connect(**self._conn_kwargs)) as conn:
            with conn:
                return self._run_to_df(conn, query, params)

    @staticmethod
    def _run_to_df(conn, query: str, params: Optional[dict]) -> pd.DataFrame:
        """
        Execute a query and return a pandas DataFrame.
        """
        with conn.cursor() as cursor:
            cursor.execute(query, params)
            return pd.DataFrame(
                cursor.fetchall(),
                columns=[col.name.lower() for col in cursor.description]
            ) if cursor.description is not None else None