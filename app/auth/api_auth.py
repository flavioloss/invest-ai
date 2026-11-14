import jwt
from datetime import datetime, timedelta
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from pydantic import BaseModel, EmailStr
import os
from app.process.db_conn import DatabaseConnection
from cryptography.fernet import Fernet

SECRET_KEY = os.environ.get("SECRET_KEY")
if not SECRET_KEY:
    raise ValueError("SECRET_KEY environment variable not set.")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

ENCRYPTION_KEY = os.environ.get("ENCRYPTION_KEY")
if not ENCRYPTION_KEY:
    raise ValueError("ENCRYPTION_KEY environment variable not set.")
fernet = Fernet(ENCRYPTION_KEY.encode())

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str | None = None
    phone: str | None = None
    investor_profile: str | None = None
    investment_goals: str | None = None
    time_horizon: str | None = None
    risk_tolerance: str | None = None
    investment_experience: str | None = None

class UserPasswordUpdate(BaseModel):
    current_password: str
    new_password: str

class UserResponse(BaseModel):
    user_id: int
    email: EmailStr
    full_name: str | None = None
    phone: str | None = None
    investor_profile: str | None = None
    investment_goals: str | None = None
    time_horizon: str | None = None
    risk_tolerance: str | None = None
    investment_experience: str | None = None
    role: str


class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: str | None = None

def encrypt_password(password: str) -> str:
    """Encrypts a password."""
    return fernet.encrypt(password.encode()).decode()

def verify_password(plain_password: str, encrypted_password: str) -> bool:
    """Verifies a plain password against an encrypted one."""
    if not encrypted_password:
        return False
    try:
        decrypted_password = fernet.decrypt(encrypted_password.encode()).decode()
        return plain_password == decrypted_password
    except Exception:
        return False

def get_user(username: str):
    """
    Retrieve a user record from the database by email/username.
 
    Args:
        username (str): The email address (or username) of the user to retrieve.
 
    Returns:
        dict | None: A dictionary containing user data with the keys
        ``user_id``, ``email``, ``username``, ``hashed_password``, ``phone``, and profile fields
        if the user is found; otherwise ``None`` if no user exists.
    """
    with DatabaseConnection() as db:
        query = """
        SELECT user_id, user_email, user_name, user_password, user_phone,
               investor_profile, investment_goals, time_horizon, risk_tolerance, investment_experience,
               role
        FROM invest_ai.dim_user 
        WHERE user_email = %s
        """
        result = db.execute_query(query, (username,))
    if result:
        user = result[0]
        return {
            "user_id": user[0], 
            "email": user[1], 
            "username": user[2], 
            "full_name": user[2],
            "hashed_password": user[3], 
            "phone": user[4],
            "investor_profile": user[5],
            "investment_goals": user[6],
            "time_horizon": user[7],
            "risk_tolerance": user[8],
            "investment_experience": user[9],
            "role": user[10]
        }
    return None
 
def create_user(user: UserCreate):
    """
    Create a new user record in the database.
 
    This function encrypts the provided password, inserts the user into the
    ``invest_ai.dim_user`` table, and returns a representation of the created user.
 
    :param user: User creation data including email, plaintext password,
        and investment preferences.
    :type user: UserCreate
    :returns: The newly created user.
    :rtype: UserResponse
    :raises fastapi.HTTPException: With status code 400 if the email is already
        registered or if the user could not be created in the database.
    """
    if get_user(user.email):
        raise HTTPException(status_code=400, detail="Email already registered")
    encrypted_password = encrypt_password(user.password)
 
    with DatabaseConnection() as db:
        query = """
        INSERT INTO invest_ai.dim_user (
            user_email, user_password, user_name, user_phone,
            investor_profile, investment_goals, time_horizon, risk_tolerance, investment_experience, role
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, 'user')
        RETURNING user_id, user_email, user_name, user_phone,
                  investor_profile, investment_goals, time_horizon, risk_tolerance, investment_experience, role;
        """
        params = (
            user.email, 
            encrypted_password, 
            user.full_name, 
            user.phone,
            user.investor_profile,
            user.investment_goals,
            user.time_horizon,
            user.risk_tolerance,
            user.investment_experience
        )
        result = db.execute_query(query, params)
 
    if result:
        new_user = result[0]
        return UserResponse(
            user_id=new_user[0], 
            email=new_user[1], 
            full_name=new_user[2], 
            phone=new_user[3],
            investor_profile=new_user[4],
            investment_goals=new_user[5],
            time_horizon=new_user[6],
            risk_tolerance=new_user[7],
            investment_experience=new_user[8],
            role=new_user[9]
        )
    raise HTTPException(status_code=400, detail="Could not create user")

def update_user_password(user_email: str, update_data: UserPasswordUpdate):
    """
    Update the password for an existing user identified by email.

    Args:
        user_email (str): The email address of the user whose password will be updated.
        update_data (UserPasswordUpdate): Object containing the new password value.

    Returns:
        dict: A dictionary with a success message under the ``"message"`` key
        when the password is updated successfully.

    Raises:
        HTTPException: With status code 404 if the user is not found.
        HTTPException: With status code 500 if an error occurs while updating
            the password in the database.
    """
    user = get_user(user_email)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if not verify_password(update_data.current_password, user["hashed_password"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    encrypted_password = encrypt_password(update_data.new_password)
    query = "UPDATE invest_ai.dim_user SET user_password = %s WHERE user_email = %s RETURNING user_id"
    params = (encrypted_password, user_email)
    with DatabaseConnection() as db:
        result = db.execute_query(query, params)

    if result:
        return {"message": "Password updated successfully"}
    raise HTTPException(status_code=500, detail="Could not update password")

def create_access_token(data: dict, expires_delta: timedelta | None = None):
    """
    Create a signed JWT access token.

    Args:
        data (dict): The payload data to include in the token. Typically contains a
            subject identifier under the "sub" claim (for example, the user's email).
        expires_delta (timedelta | None, optional): An optional time delta specifying
            how long the token should remain valid. If not provided, a default
            expiration of 15 minutes from the current UTC time is used.

    Returns:
        str: The encoded JWT access token string, signed with the configured
        SECRET_KEY and ALGORITHM, and containing an "exp" (expiration) claim.
    """
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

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
    except jwt.InvalidTokenError:
        raise credentials_exception
    user = get_user(username=token_data.username)
    if user is None:
        raise credentials_exception
    return user
