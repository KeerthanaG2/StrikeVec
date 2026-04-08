import psycopg2
import bcrypt

def hash_password(plain_password: str) -> str:
    # Convert string to bytes, salt it, and hash it
    pwd_bytes = plain_password.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode('utf-8')

try:
    # MANUALLY PUT YOUR POSTGRES PASSWORD HERE
    conn = psycopg2.connect(
        host="localhost",
        database="strikevec",
        user="postgres",
        password='keeru'
    )
    cur = conn.cursor()

    print("Updating passwords using direct bcrypt...")
    
    # User data: (Email, Plain Text Password)
    users_to_update = [
        ('admin@strikevec.com', 'Admin@123'),
        ('coach@strikevec.com', 'Coach@123'),
        ('player@strikevec.com', 'Player@123')
    ]

    for email, password in users_to_update:
        hashed_pw = hash_password(password)
        cur.execute(
            "UPDATE users SET password_hash=%s WHERE email=%s", 
            (hashed_pw, email)
        )

    conn.commit()
    print("✅ Passwords set successfully!")
    
except Exception as e:
    print(f"❌ Error: {e}")
finally:
    if 'conn' in locals() and conn:
        conn.close()