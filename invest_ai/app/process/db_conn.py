import psycopg2
import sys
import pandas as pd


class DatabaseConnection:
    """
    A class to handle PostgreSQL database connections.
    """
    def __init__(self):
        self.DB_SERVER = "localhost"
        self.DB_NAME = "invest_ai"
        self.DB_USER = "admin"
        self.DB_PASSWORD = "admin"
        self.DB_PORT = "5432"

    def execute_query(self, query: str):
        """
        Connects to PostgreSQL and executes a query. Commits for data-changing queries.
        Returns query result for SELECT, else None.
        """
        try:
            with psycopg2.connect(
                host=self.DB_SERVER,
                database=self.DB_NAME,
                user=self.DB_USER,
                password=self.DB_PASSWORD,
                port=self.DB_PORT
            ) as conn:
                with conn.cursor() as cursor:
                    cursor.execute(query)
                    if query.strip().lower().startswith("select"):
                        return cursor.fetchall()
                    else:
                        conn.commit()
                        return None
        except (Exception, psycopg2.DatabaseError) as error:
            print(
                f"Error while connecting to PostgreSQL: {error}",
                file=sys.stderr
            )

    def execute_query_to_df(self, query: str):
        """
        Connects to PostgreSQL and executes a query. Commits for data-changing queries.
        Returns query result for SELECT, else None.
        """
        try:
            with psycopg2.connect(
                host=self.DB_SERVER,
                database=self.DB_NAME,
                user=self.DB_USER,
                password=self.DB_PASSWORD,
                port=self.DB_PORT
            ) as conn:
                with conn.cursor() as cursor:
                    cursor.execute(query)
                    result = cursor.fetchall()
                    columns = [col.name.lower() for col in cursor.description]

            return pd.DataFrame(result, columns=columns)

        except (Exception, psycopg2.DatabaseError) as error:
            return {
                "error": f"Error while connecting to PostgreSQL: {error}"
            }