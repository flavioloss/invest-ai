import jwt
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel
import os
from app.process.db_conn import DatabaseConnection
from cryptography.fernet import Fernet

SECRET_KEY = os.environ.get("SECRET_KEY", "secret-key")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY")
if not ENCRYPTION_KEY:
    raise ValueError("ENCRYPTION_KEY environment variable not set. Run 'python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\"' to generate a key.")
fernet = Fernet(ENCRYPTION_KEY.encode())


oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: str | None = None

def create_access_token(data: dict, expires_delta: timedelta | None = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def get_user(username: str):
    db = DatabaseConnection()
    query = f"""
    SELECT user_email, user_name, user_password 
    FROM invest_ai.dim_user WHERE user_email = '{username}'
    """
    result = db.execute_query(query)
    if result and "error" not in result and result[0]:
        user = result[0]
        return {"email": user[0], "username": user[1], "hashed_password": user[2]}
    return None

def verify_password(plain_password: str, encrypted_password: str) -> bool:
    """Verifies a plain password against an encrypted one."""
    if not encrypted_password:
        return False
    try:
        decrypted_password = fernet.decrypt(encrypted_password.encode()).decode()
        return plain_password == decrypted_password
    except Exception:
        return False

async def get_current_user(token: str = Depends(oauth2_scheme)):
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
        token_data = TokenData(username=username)
    except jwt.PyJWTError:
        raise credentials_exception
    user = get_user(username=token_data.username)
    if user is None:
        raise credentials_exception
    return user

def encrypt_password(password: str) -> str:
    """Encrypts a password."""
    return fernet.encrypt(password.encode()).decode()
