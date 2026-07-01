from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app import crud, schemas, models
from app.api import deps
from app.core import exceptions

router = APIRouter()


@router.get("", response_model=List[schemas.UserResponse])
def read_users(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    current_user: models.User = Depends(deps.get_current_active_admin),
):
    """
    Retrieve all registered users. Restricted to administrators.
    """
    return crud.get_users(db, skip=skip, limit=limit)


@router.put("/{user_id}", response_model=schemas.UserResponse)
def update_user_by_admin(
    user_id: str,
    user_in: schemas.UserUpdate,
    db: Session = Depends(deps.get_db),
    current_user: models.User = Depends(deps.get_current_active_admin),
):
    """
    Update details/roles of any user. Restricted to administrators.
    """
    db_user = crud.get_user(db, user_id=user_id)
    if not db_user:
        raise exceptions.UserNotFoundException()
    
    # Do not allow demoting the last admin if we want, but let's keep it simple
    return crud.update_user(db, db_user=db_user, user_in=user_in)


@router.delete("/{user_id}", response_model=schemas.UserResponse)
def delete_user_by_admin(
    user_id: str,
    db: Session = Depends(deps.get_db),
    current_user: models.User = Depends(deps.get_current_active_admin),
):
    """
    Delete any user. Restricted to administrators.
    """
    if user_id == current_user.id:
        raise exceptions.APIException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot delete themselves."
        )
    db_user = crud.get_user(db, user_id=user_id)
    if not db_user:
        raise exceptions.UserNotFoundException()
        
    return crud.delete_user(db, user_id=user_id)
