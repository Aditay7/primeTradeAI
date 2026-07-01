from typing import Generator
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session
from app.config import settings
from app.database import SessionLocal
from app.core import security, exceptions
from app import crud, models

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl=f"{settings.API_V1_STR}/auth/login"
)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    db: Session = Depends(get_db), token: str = Depends(oauth2_scheme)
) -> models.User:
    token_subject = security.decode_access_token(token)
    if token_subject is None:
        raise exceptions.CredentialsException()
        
    user = crud.get_user(db, user_id=token_subject)
    if not user:
        raise exceptions.UserNotFoundException()
    return user


def get_current_active_user(
    current_user: models.User = Depends(get_current_user),
) -> models.User:
    if not current_user.is_active:
        raise exceptions.InactiveUserException()
    return current_user


def get_current_active_admin(
    current_user: models.User = Depends(get_current_active_user),
) -> models.User:
    if current_user.role != "admin":
        raise exceptions.AdminRequiredException()
    return current_user
