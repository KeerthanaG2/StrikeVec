import os
import bcrypt
from datetime import datetime, timedelta, timezone
from jose import JWTError, jwt
from dotenv import load_dotenv

load_dotenv()

# Use a fallback if environment variables aren't set
SECRET     = os.getenv("JWT_SECRET", "strikevec_super_secret_key_2026_!!")
ALGORITHM  = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_EXP = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))
REFRESH_EXP= int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", 7))

def hash_password(plain: str) -> str:
    """Encodes string to bytes, salts/hashes, then decodes back to string for DB storage."""
    pwd_bytes = plain.encode('utf-8')
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Checks plain text against the hashed version stored in the DB."""
    try:
        return bcrypt.checkpw(
            plain_password.encode('utf-8'), 
            hashed_password.encode('utf-8')
        )
    except Exception as e:
        print(f"Auth Verification Error: {e}")
        return False

def create_access_token(user_id: int, role: str) -> str:
    exp = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_EXP)
    return jwt.encode({"sub": str(user_id), "role": role, "exp": exp}, SECRET, algorithm=ALGORITHM)

def create_refresh_token(user_id: int) -> tuple[str, datetime]:
    exp = datetime.now(timezone.utc) + timedelta(days=REFRESH_EXP)
    token = jwt.encode({"sub": str(user_id), "type": "refresh", "exp": exp}, SECRET, algorithm=ALGORITHM)
    return token, exp

def decode_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, SECRET, algorithms=[ALGORITHM])
    except JWTError:
        return None