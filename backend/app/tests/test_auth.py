def test_register_first_user_is_admin(client):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": "securepassword123", "full_name": "Admin User"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "admin@example.com"
    assert data["role"] == "admin"
    assert "id" in data


def test_register_subsequent_user_is_normal_user(client):
    # First user (becomes admin)
    client.post(
        "/api/v1/auth/register",
        json={"email": "admin@example.com", "password": "securepassword123", "full_name": "Admin User"},
    )
    # Second user (normal user)
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "securepassword123", "full_name": "Normal User"},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "user@example.com"
    assert data["role"] == "user"


def test_register_duplicate_email(client):
    # First user
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "securepassword123", "full_name": "Normal User"},
    )
    # Duplicate email registration
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "differentpassword", "full_name": "Another Name"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Email already registered"


def test_register_short_password(client):
    response = client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "short", "full_name": "Normal User"},
    )
    assert response.status_code == 422


def test_login_successful(client):
    # Register user
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "securepassword123", "full_name": "Normal User"},
    )
    # Login
    response = client.post(
        "/api/v1/auth/login",
        data={"username": "user@example.com", "password": "securepassword123"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_wrong_credentials(client):
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "securepassword123", "full_name": "Normal User"},
    )
    response = client.post(
        "/api/v1/auth/login",
        data={"username": "user@example.com", "password": "wrongpassword"},
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "Incorrect email or password"


def test_read_user_me(client):
    # Register & Login
    client.post(
        "/api/v1/auth/register",
        json={"email": "user@example.com", "password": "securepassword123", "full_name": "Normal User"},
    )
    login_response = client.post(
        "/api/v1/auth/login",
        data={"username": "user@example.com", "password": "securepassword123"},
    )
    token = login_response.json()["access_token"]

    # Fetch profile
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "user@example.com"
    assert data["full_name"] == "Normal User"
