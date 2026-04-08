import os
import psycopg2
from psycopg2 import pool
from dotenv import load_dotenv

load_dotenv()
_pool = None

def get_pool():
    global _pool
    if _pool is None:
        _pool = pool.SimpleConnectionPool(
            minconn=1, maxconn=20,
            host=os.getenv("DB_HOST", "localhost"),
            port=int(os.getenv("DB_PORT", 5432)),
            database=os.getenv("DB_NAME", "strikevec"),
            user=os.getenv("DB_USER", "postgres"),
            password=os.getenv("DB_PASS", ""),
        )
    return _pool

class DB:
    def __enter__(self):
        self.conn = get_pool().getconn()
        return self.conn

    def __exit__(self, exc_type, *_):
        if exc_type:
            self.conn.rollback()
        else:
            self.conn.commit() # Ensure changes are saved
        get_pool().putconn(self.conn)
        return False

    @classmethod
    def execute_query(cls, query, params=None):
        """Standard helper to execute a query and return results."""
        # We use 'with cls() as conn' because your class 
        # uses __enter__ and __exit__ to handle the pool
        with cls() as conn:
            with conn.cursor() as cur:
                cur.execute(query, params)
                if cur.description:  # If it's a SELECT or has RETURNING
                    return cur.fetchall()
                return None

# Add this to the bottom of database.py

def init_db():
    """Create missing tables on startup."""
    query = """
    CREATE TABLE IF NOT EXISTS coach_player_links (
        id SERIAL PRIMARY KEY,
        coach_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        player_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(coach_id, player_id)
    );
    """
    DB.execute_query(query)
    print("✅ Database tables verified/created.")

# Call it once when the module is imported or in main.py
if __name__ == "__main__":
    init_db()