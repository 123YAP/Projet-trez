"""
Service d'authentification avec JWT.
"""

import os
import bcrypt
from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from fastapi import HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

# Configuration
SECRET_KEY = os.environ.get("SECRET_KEY", "aecs-tresorerie-secret-key-2025-change-me-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_HOURS = 24

# Security
security = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    """Hash un mot de passe avec bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifie un mot de passe."""
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))


# Mots de passe pre-hashes pour eviter le hash au demarrage
# Generes avec: hash_password("aecs2025") et hash_password("tresorier2025")
USERS = {
    "admin": {
        "username": "admin",
        "hashed_password": "$2b$12$o.EdCtj0AP2KYYTXzhZRtu7j1DceJsqX65kU8XubrSprYCi19rSxu",  # aecs2025
        "role": "admin"
    },
    "tresorier": {
        "username": "tresorier",
        "hashed_password": "$2b$12$T0ieG6o7bTR441ahSRXnLel8NGfVhV6C3xw5b/qbK4WZzXOB8znLC",  # tresorier2025
        "role": "tresorier"
    }
}


def authenticate_user(username: str, password: str) -> Optional[dict]:
    """Authentifie un utilisateur."""
    user = USERS.get(username)
    if not user:
        return None
    
    # Verification directe sans passlib
    try:
        if bcrypt.checkpw(password.encode('utf-8'), user["hashed_password"].encode('utf-8')):
            return user
    except Exception:
        pass
    
    return None


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Cree un token JWT."""
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


def verify_token(token: str) -> Optional[dict]:
    """Verifie et decode un token JWT."""
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            return None
        return {"username": username, "role": payload.get("role")}
    except JWTError:
        return None


async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """Dependency pour obtenir l'utilisateur courant."""
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Non authentifie",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user = verify_token(credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide ou expire",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    return user


async def get_current_user_optional(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Optional[dict]:
    """Dependency optionnel - ne leve pas d'erreur si pas de token."""
    if not credentials:
        return None
    return verify_token(credentials.credentials)
