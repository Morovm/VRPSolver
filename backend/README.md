# Logistic VRP Backend

Production-ready backend for the Logistic Vehicle Routing Problem optimization system.

## 🏗️ Architecture

### Technology Stack
- **Framework**: FastAPI 0.104.1
- **Database**: PostgreSQL with SQLAlchemy ORM
- **Optimization**: Google OR-Tools (CVRPTW)
- **Async**: AsyncIO + asyncpg

### Layered Architecture
```
API Layer (Routers) → Service Layer (Business Logic) → Data Layer (Models/ORM)
```

## 📦 Project Structure

```
backend/
├── app/
│   ├── main.py                 # FastAPI application entrypoint
│   ├── core/
│   │   ├── config.py          # Environment configuration
│   │   └── database.py        # Database connection & session management
│   ├── models/
│   │   └── __init__.py        # SQLAlchemy ORM models
│   ├── schemas/
│   │   └── __init__.py        # Pydantic request/response schemas
│   ├── services/
│   │   ├── order_service.py   # Order business logic
│   │   ├── vehicle_service.py # Vehicle business logic
│   │   ├── depot_service.py   # Depot business logic
│   │   └── optimization_service.py  # CVRPTW solver (coming soon)
│   └── routers/
│       ├── orders.py          # Orders API endpoints
│       ├── vehicles.py        # Vehicles API endpoints
│       ├── optimization.py    # Optimization API endpoints
│       └── dashboard.py       # Dashboard API endpoints
├── migrations/                 # Alembic migrations (coming soon)
├── .env                        # Environment variables (copy from .env.example)
├── .env.example               # Example environment file
├── requirements.txt           # Python dependencies
└── README.md                  # This file
```

## 🚀 Quick Start

### 1. Prerequisites
- Python 3.10+
- PostgreSQL 12+
- pip or poetry

### 2. Setup Environment

```bash
cd backend

# Copy and configure environment variables
cp .env.example .env
# Edit .env with your database URL and other settings
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Initialize Database

```bash
# Option A: Using FastAPI startup (automatic during first run)
python -m uvicorn app.main:app --reload

# Option B: Using raw SQL
psql -U postgres -d logistic_vrp -f schemas/schema.sql
```

### 5. Run the Server

```bash
python -m uvicorn app.main:app --reload
```

The API will be available at `http://localhost:8000`

### 6. Access Documentation

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## 📋 Database Schema

### Core Tables

1. **depots** - Central depot locations
2. **vehicles** - Fleet vehicles with capacity specs
3. **orders** - Customer orders with delivery constraints
4. **routes** - Optimized delivery routes
5. **route_assignments** - Order→Route assignments with sequence
6. **optimization_logs** - Audit trail for optimization runs

### Enums

- `order_status`: pending, assigned, delivered, cancelled
- `route_status`: planned, in_progress, completed, cancelled

## 🔌 API Endpoints

### Orders
- `GET /api/orders` - List all orders
- `POST /api/orders` - Create new order
- `GET /api/orders/{id}` - Get order details
- `PATCH /api/orders/{id}` - Update order
- `PATCH /api/orders/{id}/status` - Update order status
- `DELETE /api/orders/{id}` - Cancel order

### Vehicles
- `GET /api/vehicles` - List all vehicles
- `POST /api/vehicles` - Create new vehicle
- `GET /api/vehicles/{id}` - Get vehicle details
- `PATCH /api/vehicles/{id}` - Update vehicle
- `PATCH /api/vehicles/{id}/status` - Toggle active/inactive
- `DELETE /api/vehicles/{id}` - Delete vehicle

### Optimization
- `POST /api/optimize` - Run route optimization (CVRPTW)

### Dashboard
- `GET /api/dashboard/summary` - Get dashboard statistics

## 🧠 Business Logic

### Order Status Flow
```
pending → assigned → delivered
         ↓
       cancelled
```

### Route Status Flow
```
planned → in_progress → completed
  ↓
cancelled
```

### Constraints Enforced
- **Weight Capacity**: Total order weight ≤ vehicle max_weight_kg
- **Volume Capacity**: Total order volume ≤ vehicle max_volume_m3
- **Time Windows**: Delivery times fit within order windows
- **Active Vehicles Only**: Only is_active=true vehicles used in optimization

## 📊 Key Features

### Single Depot Architecture
- Default depot location from environment variables
- Schema designed for future multi-depot support
- All vehicles start/end at depot

### Optimization Strategy
1. **Initial Assignment**: Use Euclidean distance + OR-Tools for CVRPTW
2. **Route Sequencing**: Call Neshan TSP API per vehicle (coming soon)
3. **Cost Minimization**: Minimize total_distance_km × cost_per_km

### Data Consistency
- Cascading deletes (route_assignments deleted when route deleted)
- Automatic timestamp management (created_at, updated_at)
- Status-based constraints (delivered orders excluded from optimization)

## 🔐 Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/logistic_vrp

# Depot (Origin Location)
DEPOT_LAT=35.6892          # Default: Tehran center
DEPOT_LON=51.3890

# External APIs
NESHAN_API_KEY=your_key

# Application
APP_NAME=Logistic VRP Backend
DEBUG=false
ENVIRONMENT=production
FRONTEND_URL=http://your-frontend.com
```

## 🛠️ Development

### Run Tests (coming soon)
```bash
pytest tests/
```

### Format Code
```bash
black app/
```

### Lint Code
```bash
flake8 app/
```

## 📈 Performance Considerations

- Async/await for non-blocking I/O
- Indexed queries on frequently filtered columns
- Connection pooling (NullPool in testing, default otherwise)
- Pagination support on all list endpoints

## 🔄 Integration with Frontend

The frontend should:
1. Point API requests to `http://localhost:8000/api`
2. Handle CORS (configured for localhost:3000)
3. Parse error responses with `detail` field

Example:
```typescript
const response = await fetch('http://localhost:8000/api/orders', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(orderData)
});
const order = await response.json();
```

## 🚧 Coming Soon

- [ ] Alembic migrations
- [ ] OR-Tools CVRPTW optimization
- [ ] Neshan TSP API integration
- [ ] Authentication & Authorization
- [ ] Unit & Integration Tests
- [ ] Docker & docker-compose
- [ ] API Rate Limiting
- [ ] Advanced Logging

## 📝 Notes

- All timestamps are in UTC (TIMESTAMP WITH TIME ZONE)
- UUIDs used for all primary keys
- Decimal types for monetary and geographic values (precision)
- Soft deletes via status change for audit trail (except vehicles)

## 📧 Support

For issues or questions, please refer to the main project repository.
