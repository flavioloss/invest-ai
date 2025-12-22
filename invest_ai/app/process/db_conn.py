import psycopg2
import os
import pandas as pd


class DatabaseConnection:
    """
    A class to handle PostgreSQL database connections.
    """
    def __init__(self):

        self.db_host = os.getenv("POSTGRES_HOST")
        self.db_name = os.getenv("POSTGRES_DB")
        self.db_user = os.getenv("POSTGRES_USER")
        self.db_password = os.getenv("POSTGRES_PASSWORD")
        self.db_port = os.getenv("POSTGRES_PORT")
        print(f"DatabaseConnection initialized with host={self.db_host}, db={self.db_name}, user={self.db_user}, port={self.db_port}")

    def execute_query(self, query: str, params: tuple = None):
        """
        Connects to PostgreSQL and executes a query. Commits for data-changing queries.
        Returns query result for SELECT or INSERT...RETURNING, else None.
        """
        try:
            with psycopg2.connect(
                host=self.db_host,
                database=self.db_name,
                user=self.db_user,
                password=self.db_password,
                port=self.db_port
            ) as conn:
                with conn.cursor() as cursor:
                    cursor.execute(query, params)
                    
                    # For SELECT, we just fetch
                    if query.strip().lower().startswith("select"):
                        return cursor.fetchall()
                    
                    # For other queries (INSERT, UPDATE, DELETE) we commit
                    conn.commit()

                    # If it was an INSERT/UPDATE with RETURNING, fetch result
                    if "returning" in query.strip().lower():
                        return cursor.fetchall()
                    
                    return None
        except (Exception, psycopg2.DatabaseError) as error:
            return {
                "error": f"Error executing query: {error}"
            }

    def execute_query_to_df(self, query: str):
        """
        Connects to PostgreSQL and executes a query. Commits for data-changing queries.
        Returns query result for SELECT, else None.
        """
        try:
            with psycopg2.connect(
                host=self.db_host,
                database=self.db_name,
                user=self.db_user,
                password=self.db_password,
                port=self.db_port
            ) as conn:
                with conn.cursor() as cursor:
                    cursor.execute(query)
                    result = cursor.fetchall()
                    columns = [col.name.lower() for col in cursor.description]

            return pd.DataFrame(result, columns=columns)

        except (Exception, psycopg2.DatabaseError) as error:
            return {
                "error": f"Error executing query: {error}"
            }
