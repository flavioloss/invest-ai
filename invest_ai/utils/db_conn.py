import psycopg2
import sys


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

    def connect_safely(self, query: str):
        """
        Connects to PostgreSQL using a context manager for safety.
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

                    query_result = cursor.fetchall()
                    conn

                    return query_result
        except (Exception, psycopg2.DatabaseError) as error:
            print(
                f"Error while connecting to PostgreSQL: {error}",
                file=sys.stderr
            )
