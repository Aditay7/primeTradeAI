def test_task_crud_by_owner(client):
    # Register & Login User A
    client.post(
        "/api/v1/auth/register",
        json={"email": "usera@example.com", "password": "securepassword123", "full_name": "User A"},
    )
    login_a = client.post(
        "/api/v1/auth/login",
        data={"username": "usera@example.com", "password": "securepassword123"},
    )
    token_a = login_a.json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Create task
    response = client.post(
        "/api/v1/tasks",
        json={"title": "Task A", "description": "Details A", "status": "pending", "priority": "low"},
        headers=headers_a
    )
    assert response.status_code == 201
    task = response.json()
    assert task["title"] == "Task A"
    assert task["description"] == "Details A"
    assert task["status"] == "pending"
    assert task["priority"] == "low"
    task_id = task["id"]

    # Read task
    response = client.get(f"/api/v1/tasks/{task_id}", headers=headers_a)
    assert response.status_code == 200
    assert response.json()["title"] == "Task A"

    # Update task
    response = client.put(
        f"/api/v1/tasks/{task_id}",
        json={"title": "Task A Updated", "status": "in_progress"},
        headers=headers_a
    )
    assert response.status_code == 200
    assert response.json()["title"] == "Task A Updated"
    assert response.json()["status"] == "in_progress"

    # Delete task
    response = client.delete(f"/api/v1/tasks/{task_id}", headers=headers_a)
    assert response.status_code == 200
    assert response.json()["id"] == task_id

    # Verify deleted
    response = client.get(f"/api/v1/tasks/{task_id}", headers=headers_a)
    assert response.status_code == 404


def test_task_isolation_between_users(client):
    # Register & Login User A (Admin - since they are first)
    client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": "securepassword123", "full_name": "Admin"},
    )
    # Register & Login User B (Normal User)
    client.post(
        "/api/v1/auth/register",
        json={"email": "userb@example.com", "password": "securepassword123", "full_name": "User B"},
    )
    login_b = client.post(
        "/api/v1/auth/login",
        data={"username": "userb@example.com", "password": "securepassword123"},
    )
    token_b = login_b.json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    # Register & Login User C (Normal User)
    client.post(
        "/api/v1/auth/register",
        json={"email": "userc@example.com", "password": "securepassword123", "full_name": "User C"},
    )
    login_c = client.post(
        "/api/v1/auth/login",
        data={"username": "userc@example.com", "password": "securepassword123"},
    )
    token_c = login_c.json()["access_token"]
    headers_c = {"Authorization": f"Bearer {token_c}"}

    # User B creates a task
    response = client.post(
        "/api/v1/tasks",
        json={"title": "User B Task", "description": "Private info"},
        headers=headers_b
    )
    task_b_id = response.json()["id"]

    # User C tries to fetch User B's task (should fail)
    response = client.get(f"/api/v1/tasks/{task_b_id}", headers=headers_c)
    assert response.status_code == 403

    # User C tries to update User B's task (should fail)
    response = client.put(
        f"/api/v1/tasks/{task_b_id}",
        json={"title": "Hacked Title"},
        headers=headers_c
    )
    assert response.status_code == 403

    # User C tries to delete User B's task (should fail)
    response = client.delete(f"/api/v1/tasks/{task_b_id}", headers=headers_c)
    assert response.status_code == 403


def test_admin_privileges(client):
    # Register Admin (First User)
    client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": "securepassword123", "full_name": "Admin User"},
    )
    login_admin = client.post(
        "/api/v1/auth/login",
        data={"username": "admin@example.com", "password": "securepassword123"},
    )
    token_admin = login_admin.json()["access_token"]
    headers_admin = {"Authorization": f"Bearer {token_admin}"}

    # Register Normal User
    client.post(
        "/api/v1/auth/register",
        json={"email": "normal@example.com", "password": "securepassword123", "full_name": "Normal User"},
    )
    login_normal = client.post(
        "/api/v1/auth/login",
        data={"username": "normal@example.com", "password": "securepassword123"},
    )
    token_normal = login_normal.json()["access_token"]
    headers_normal = {"Authorization": f"Bearer {token_normal}"}

    # Normal user creates task
    response = client.post(
        "/api/v1/tasks",
        json={"title": "Normal Task", "description": "Details"},
        headers=headers_normal
    )
    task_id = response.json()["id"]

    # Admin reads normal user's task (should succeed)
    response = client.get(f"/api/v1/tasks/{task_id}", headers=headers_admin)
    assert response.status_code == 200
    assert response.json()["title"] == "Normal Task"

    # Admin updates normal user's task (should succeed)
    response = client.put(
        f"/api/v1/tasks/{task_id}",
        json={"title": "Admin Override"},
        headers=headers_admin
    )
    assert response.status_code == 200
    assert response.json()["title"] == "Admin Override"

    # Normal user fetches all tasks (should only return 1 task)
    response = client.get("/api/v1/tasks", headers=headers_normal)
    assert response.status_code == 200
    assert len(response.json()) == 1

    # Normal user tries to fetch all global tasks (should fail with 403)
    response = client.get("/api/v1/tasks?all_tasks=true", headers=headers_normal)
    assert response.status_code == 403

    # Admin fetches all global tasks (should succeed)
    response = client.get("/api/v1/tasks?all_tasks=true", headers=headers_admin)
    assert response.status_code == 200
    assert len(response.json()) >= 1
