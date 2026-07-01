# AuraTask — Next-Gen Scalable Task Platform

A modular, secure, high-fidelity Task Management application designed for high scale. The system is split into a **FastAPI** backend REST API and a **Next.js** frontend dashboard using a production-ready modular architecture.

---

## 🏗️ Architectural Design

```mermaid
graph TD
    subgraph Frontend [Next.js Dashboard - Port 3000]
        UI[Glassmorphic UI Pages] --> Client[API Client / Token Injector]
        Client --> AuthG[Auth Router Guards]
    end
    
    subgraph Backend [FastAPI Server - Port 8000]
        Main[main.py app] --> Cors[CORS Middleware]
        Cors --> Routing[API Router /v1]
        
        Routing --> AuthRouter["/auth"]
        Routing --> TaskRouter["/tasks"]
        Routing --> UserRouter["/users"]
        
        AuthRouter -.-> Security[Security Utilities JWT / bcrypt]
        TaskRouter -.-> Security
        
        TaskRouter -.-> RBAC[RBAC Filters]
        
        AuthRouter --> CRUD_U[User CRUD]
        UserRouter --> CRUD_U
        TaskRouter --> CRUD_T[Task CRUD]
        
        CRUD_U --> Models[SQLAlchemy Database Models]
        CRUD_T --> Models
        
        Models --> DB[(SQLite / PostgreSQL)]
    end
    
    Client -- Bearer Token / HTTPS --> Cors
```

### 📂 Directory Structure

#### Backend (`/backend`)
Utilizes a standard **domain-driven modular architecture** typical of modern python teams:
- `/app/core`: Core application configs, Pydantic settings, security utils (bcrypt, JWT), and centralized custom exceptions.
- `/app/models`: SQLAlchemy database schemas mapping users and tasks.
- `/app/schemas`: Pydantic request/response validation schemas.
- `/app/crud`: Encapsulated database operations to abstract SQL logic away from API routers.
- `/app/api`: Versioned endpoints (`v1/auth.py`, `v1/tasks.py`, `v1/users.py`) and Dependency injection files (`deps.py`) for handling database connections and user authorization.
- `/app/tests`: Standardized unit and integration test suite using `pytest` and `TestClient`.

#### Frontend (`/frontend`)
Constructed with **Next.js (App Router)** and stylized with vanilla CSS Modules:
- `/src/app`: Application pages (Welcome Hero, Register, Suspense-wrapped Login, Dashboard).
- `/src/components`: UI widgets (Navbar, Toast notification system, Task creation/edit modal).
- `/src/styles`: CSS variables, animations, scrollbars, and scoped CSS modules.
- `/src/utils`: Custom HTTP client encapsulating JWT persistence and routing guards.

---

## ⚡ Quick Start

### Prerequisites
- Python 3.13+
- Node.js 25+
- Docker & Docker Compose (Optional)

---

### Option A: Manual Setup (Local Development)

#### 1. Start the Backend API
```bash
# Navigate to backend directory
cd backend

# Create & activate a virtual environment
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install requirements
pip install --upgrade pip
pip install -r requirements.txt
pip install email-validator

# Run the FastAPI server
uvicorn app.main:app --reload --port 8000
```
- The backend server starts on `http://localhost:8000`.
- **Interactive Swagger Documentation**: Open `http://localhost:8000/docs`.

#### 2. Start the Frontend Dashboard
```bash
# Open a new terminal window
cd frontend

# Install Node modules
npm install

# Run in development mode
npm run dev
```
- The frontend will run on `http://localhost:3000`.

---

### Option B: Docker Compose Orchestration (Production Ready)
Spin up the entire stack with a single command:
```bash
docker-compose up --build
```
This deploys the backend container on port `8000` and the Next.js frontend on port `3000`, automatically linking their communication.

---

## 🧪 Running Automated Tests
The backend contains a test suite verifying JWT issuance, authentication validation, database schemas, and RBAC restrictions:
```bash
cd backend
source venv/bin/activate
pytest -v
```

---

## 🔒 Security Practices

1. **Password Hashing**: Passwords are saved as securely hashed values in the database using the `bcrypt` algorithm inside `passlib`.
2. **JWT Authentication**: Logged in clients receive a JSON Web Token signed with `HS256`. The token expires after 7 days, forcing re-authentication.
3. **Role-Based Access Control (RBAC)**:
   - **Regular Users** (`role = user`): Can perform CRUD on tasks they *own*.
   - **Administrators** (`role = admin`): Can read/write/delete *any* task in the database, view all registered users in the system, and toggle between a personal dashboard and a global system-wide operations log.
   - *Demo Node*: To make testing easy, the **first user** to register on a clean database automatically receives the `admin` role. Alternatively, registering any email containing the text `admin` (e.g. `admin@example.com`) registers them as an Admin.

---

## 📡 API Reference Endpoint Catalog

### Authentication
- `POST /api/v1/auth/register`: Create a new user profile.
- `POST /api/v1/auth/login`: Supply `username` (email) and `password` inside standard urlencoded form-data. Returns a JWT access token.
- `GET /api/v1/auth/me`: Retreive the authenticated user profile (Header: `Authorization: Bearer <Token>`).

### Task Management
- `GET /api/v1/tasks`: List tasks. Supports paging `skip` and `limit`. Optional query `all_tasks=true` allows admins to retrieve system-wide task logs.
- `POST /api/v1/tasks`: Create a task. Accepts `title` (required), `description`, `priority` (low, medium, high), and `status` (pending, in_progress, completed).
- `GET /api/v1/tasks/{id}`: Fetch single task details. Restricted to owners and admins.
- `PUT /api/v1/tasks/{id}`: Update a task. Restricted to owners and admins.
- `DELETE /api/v1/tasks/{id}`: Delete a task. Restricted to owners and admins.

### User Management (Admin Only)
- `GET /api/v1/users`: List all profiles in the database.
- `PUT /api/v1/users/{id}`: Update user metadata or promote roles (e.g., user to admin).
- `DELETE /api/v1/users/{id}`: Remove user account from the registry.

---

## 📈 Scalability Note: Production Expansion Guide

To expand this project into a high-throughput enterprise platform, we recommend implementing the following architectural shifts:

### 1. Caching & Memory Store (Redis)
- **Session Cache**: Cache JWT blocklists (for immediate revocation/logout) and active user profiles in a Redis instance to avoid repetitive database roundtrips on authentication checks.
- **Task Serialization**: Store frequently fetched user task pages in Redis with dynamic key expiration linked to CRUD actions (cache invalidation on task write).
- **Rate-Limiting**: Enforce sliding-window rate limiting on critical endpoints (`/auth/login` and `/auth/register`) using Redis.

### 2. Relational Database Scale-Out (PostgreSQL)
- **Connection Pooling**: Migrate local SQLite to a multi-node PostgreSQL instance and configure `pgBouncer` to handle connection pooling efficiently.
- **Read-Write Splitting**: Set up a PostgreSQL primary instance for write queries (inserts, deletes) and multiple replica instances for read operations (`GET /tasks`).

### 3. Distributed Microservices Transition
- Divide the application into decoupled microservices:
  - **Auth/User Service**: Handles sign-up, JWT lifecycle, permissions, and roles.
  - **Task Operations Service**: Handles task CRUD logic.
- **Inter-service Communication**:
  - Use highly optimized **gRPC** for synchronous internal RPCs.
  - Integrate an event broker like **Apache Kafka** or **RabbitMQ** to publish asynchronous events (e.g., `user_registered` event triggers the Task Service to create default onboarding tasks).

### 4. Logging, Tracing, & Monitoring
- **Structured Logs**: Replace default print logs with formatted JSON logs via `structlog` for ingestion into Elasticsearch / Logstash / Kibana (ELK) or Grafana Loki.
- **Distributed Tracing**: Implement **OpenTelemetry** hooks to trace request duration across both Next.js frontend, authentication checks, and database calls.
- **Metrics collection**: Expose a `/metrics` Prometheus endpoint to track API latency, active DB connections, and CPU usage.

### 5. High Availability & Orchestration
- **Stateless Replicas**: Deploy the FastAPI server as a containerized service inside a Kubernetes Cluster (EKS/GKE). Scale pods horizontally using Horizontal Pod Autoscaling (HPA) based on CPU/Memory usage.
- **Load Balancing**: Use **NGINX** or an AWS Application Load Balancer to distribute client traffic across API instances using round-robin routing.
