import mysql.connector
from mysql.connector import Error
from config import Config


def get_connection():
    """Return a new MySQL connection using environment variables."""
    return mysql.connector.connect(
        host=Config.DB_HOST,
        port=Config.DB_PORT,
        user=Config.DB_USER,
        password=Config.DB_PASSWORD,
        database=Config.DB_NAME,
    )


def test_connection():
    conn = None
    try:
        conn = get_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT DATABASE()")
        db_name = cursor.fetchone()[0]
        cursor.close()
        return True, f"Connected to MySQL database: {db_name}"
    except Error as exc:
        return False, str(exc)
    finally:
        if conn and conn.is_connected():
            conn.close()
