from typing import List, Optional
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session
from app import crud, schemas, models
from app.api import deps
from app.core import exceptions

router = APIRouter()


@router.get("", response_model=List[schemas.TaskResponse])
def read_tasks(
    db: Session = Depends(deps.get_db),
    skip: int = 0,
    limit: int = 100,
    all_tasks: bool = False,
    current_user: models.User = Depends(deps.get_current_active_user),
):
    """
    Retrieve tasks.
    Admins can fetch all tasks across the system using all_tasks=true.
    Regular users can only fetch their own tasks.
    """
    if all_tasks:
        if current_user.role != "admin":
            raise exceptions.PermissionDeniedException("Only administrators can view all tasks.")
        return crud.get_tasks(db, skip=skip, limit=limit)
    
    return crud.get_tasks_by_owner(
        db, owner_id=current_user.id, skip=skip, limit=limit
    )


@router.post("", response_model=schemas.TaskResponse, status_code=status.HTTP_201_CREATED)
def create_task(
    *,
    db: Session = Depends(deps.get_db),
    task_in: schemas.TaskCreate,
    current_user: models.User = Depends(deps.get_current_active_user),
):
    """
    Create a new task for the current logged-in user.
    """
    return crud.create_task(db, task_in=task_in, owner_id=current_user.id)


@router.get("/{task_id}", response_model=schemas.TaskResponse)
def read_task(
    task_id: str,
    db: Session = Depends(deps.get_db),
    current_user: models.User = Depends(deps.get_current_active_user),
):
    """
    Retrieve a task by ID.
    Access is restricted to the owner of the task or administrators.
    """
    task = crud.get_task(db, task_id=task_id)
    if not task:
        raise exceptions.TaskNotFoundException()
    if task.owner_id != current_user.id and current_user.role != "admin":
        raise exceptions.PermissionDeniedException()
    return task


@router.put("/{task_id}", response_model=schemas.TaskResponse)
def update_task(
    *,
    db: Session = Depends(deps.get_db),
    task_id: str,
    task_in: schemas.TaskUpdate,
    current_user: models.User = Depends(deps.get_current_active_user),
):
    """
    Update a task by ID.
    Access is restricted to the owner of the task or administrators.
    """
    task = crud.get_task(db, task_id=task_id)
    if not task:
        raise exceptions.TaskNotFoundException()
    if task.owner_id != current_user.id and current_user.role != "admin":
        raise exceptions.PermissionDeniedException()
    
    # Input validation for status and priority if updated
    if task_in.status is not None:
        allowed_status = ["pending", "in_progress", "completed"]
        if task_in.status not in allowed_status:
            raise exceptions.APIException(
                status_code=400,
                detail=f"Invalid status value. Must be one of {allowed_status}"
            )
            
    if task_in.priority is not None:
        allowed_priority = ["low", "medium", "high"]
        if task_in.priority not in allowed_priority:
            raise exceptions.APIException(
                status_code=400,
                detail=f"Invalid priority value. Must be one of {allowed_priority}"
            )

    return crud.update_task(db, db_task=task, task_in=task_in)


@router.delete("/{task_id}", response_model=schemas.TaskResponse)
def delete_task(
    task_id: str,
    db: Session = Depends(deps.get_db),
    current_user: models.User = Depends(deps.get_current_active_user),
):
    """
    Delete a task by ID.
    Access is restricted to the owner of the task or administrators.
    """
    task = crud.get_task(db, task_id=task_id)
    if not task:
        raise exceptions.TaskNotFoundException()
    if task.owner_id != current_user.id and current_user.role != "admin":
        raise exceptions.PermissionDeniedException()
    
    return crud.delete_task(db, task_id=task_id)
