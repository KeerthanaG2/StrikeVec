import os
import sys
import psycopg2
import bcrypt
from dotenv import load_dotenv

# Path setup to find your .env file in the parent folder
env_path = os.path.join(os.path.dirname(__file__), '..', '.env')
load_dotenv(env_path)

def hash_password(password: str) -> str:
    # This uses the modern bcrypt library directly, skipping the broken passlib
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

USERS = [
    ("admin@strikevec.com",   "Admin@123"),
    ("coach@strikevec.com",   "Coach@123"),
    ("player1@strikevec.com", "Player@123"),
    ("player2@strikevec.com", "Player@123"),
]

try:
    print(f"Connecting to database: {os.getenv('DB_NAME', 'strikevec')}...")
    conn = psycopg2.connect(
        host=os.getenv("DB_HOST", "localhost"),
        port=os.getenv("DB_PORT", 5432),
        database=os.getenv("DB_NAME", "strikevec"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASS", "") # This pulls from your .env
    )
    cur = conn.cursor()

    print("Seeding passwords...")
    for email, plain in USERS:
        hashed = hash_password(plain)
        # We use UPDATE because the schema.sql already put the rows in; 
        # we are just fixing the password_hash column.
        cur.execute("UPDATE users SET password_hash=%s WHERE email=%s", (hashed, email))
        print(f"  ✓ Updated: {email}")

    conn.commit()
    print("✅ Seed complete. All passwords are now valid!")

except Exception as e:
    print(f"❌ Error during seeding: {e}")
finally:
    if 'cur' in locals(): cur.close()
    if 'conn' in locals(): conn.close()