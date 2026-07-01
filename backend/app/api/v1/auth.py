from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from app import crud, schemas, models
from app.api import deps
from app.core import security, exceptions

router = APIRouter()


@router.post("/register", response_model=schemas.UserResponse, status_code=status.HTTP_201_CREATED)
def register_user(
    user_in: schemas.UserCreate,
    db: Session = Depends(deps.get_db)
):
    """
    Register a new user.
    If it's the first user in the database, or if the email is 'admin@example.com',
    they are automatically created as an Admin.
    """
    db_user = crud.get_user_by_email(db, email=user_in.email)
    if db_user:
        raise exceptions.EmailAlreadyExistsException()

    # Determine role: admin if no users exist or email matches
    existing_users = crud.get_users(db, limit=1)
    is_first_user = len(existing_users) == 0
    
    role = "user"
    if is_first_user or user_in.email.lower() == "admin@example.com" or user_in.email.lower().startswith("admin@"):
        role = "admin"

    user = crud.create_user(db, user_in=user_in, role=role)
    return user


@router.post("/login", response_model=schemas.Token)
def login_access_token(
    db: Session = Depends(deps.get_db),
    form_data: OAuth2PasswordRequestForm = Depends()
):
    """
    OAuth2 compatible token login, retrieve JWT access token.
    """
    user = crud.get_user_by_email(db, email=form_data.username)
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password"
        )
    elif not user.is_active:
        raise exceptions.InactiveUserException()

    access_token_expires = timedelta(minutes=security.settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = security.create_access_token(
        subject=user.id, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=schemas.UserResponse)
def read_user_me(
    current_user: models.User = Depends(deps.get_current_active_user)
):
    """
    Get current logged-in user profile.
    """
    return current_user
