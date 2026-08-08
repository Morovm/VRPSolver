-- ================================================================
-- LOGISTIC VRP - PostgreSQL Schema (reference DDL)
-- ================================================================
-- Single depot: coordinates from env (DEPOT_LAT, DEPOT_LON in config).
-- Apply schema with: alembic upgrade head
-- ================================================================

-- ========================================
-- STATUS COLUMNS
-- ========================================
-- Statuses are plain VARCHAR + CHECK constraints (native_enum=False in the
-- ORM/migration) — no Postgres ENUM types exist.


-- ========================================
-- VEHICLES TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    max_weight_kg DECIMAL(10, 2) NOT NULL,
    max_volume_m3 DECIMAL(10, 2) NOT NULL,
    cost_per_km DECIMAL(10, 4) NOT NULL,
    has_traffic_permit BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMP,

    CONSTRAINT positive_weight CHECK (max_weight_kg > 0),
    CONSTRAINT positive_volume CHECK (max_volume_m3 > 0),
    CONSTRAINT positive_cost CHECK (cost_per_km >= 0)
);

CREATE INDEX idx_vehicles_is_active ON vehicles(is_active);
CREATE INDEX idx_vehicles_is_deleted ON vehicles(is_deleted);


-- ========================================
-- ORDERS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20),
    delivery_address TEXT NOT NULL,
    delivery_latitude DOUBLE PRECISION NOT NULL,
    delivery_longitude DOUBLE PRECISION NOT NULL,
    delivery_date DATE NOT NULL,
    weight_kg DECIMAL(10, 2) NOT NULL,
    volume_m3 DECIMAL(10, 2) NOT NULL,
    delivery_time_window_start TIME NOT NULL,
    delivery_time_window_end TIME NOT NULL,
    status VARCHAR(9) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'assigned', 'delivered', 'cancelled')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    delivered_at TIMESTAMP,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    deleted_at TIMESTAMP,
    optimization_run_id VARCHAR(36),

    CONSTRAINT valid_delivery_latitude CHECK (delivery_latitude BETWEEN -90 AND 90),
    CONSTRAINT valid_delivery_longitude CHECK (delivery_longitude BETWEEN -180 AND 180),
    CONSTRAINT positive_weight CHECK (weight_kg > 0),
    CONSTRAINT positive_volume CHECK (volume_m3 > 0),
    CONSTRAINT valid_time_window CHECK (delivery_time_window_start <= delivery_time_window_end)
);

CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_delivery_date ON orders(delivery_date);
CREATE INDEX idx_orders_status_delivery_date ON orders(status, delivery_date);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_orders_is_deleted ON orders(is_deleted);
CREATE INDEX idx_orders_optimization_run_id ON orders(optimization_run_id);


-- ========================================
-- ROUTES TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id),
    total_distance_km DECIMAL(12, 2),
    total_weight_kg DECIMAL(10, 2) NOT NULL DEFAULT 0,
    total_volume_m3 DECIMAL(10, 2) NOT NULL DEFAULT 0,
    estimated_cost DECIMAL(12, 4),
    status VARCHAR(11) NOT NULL DEFAULT 'planned'
        CHECK (status IN ('planned', 'in_progress', 'completed', 'cancelled')),
    optimization_run_id VARCHAR(36),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,

    CONSTRAINT positive_distance CHECK (total_distance_km IS NULL OR total_distance_km >= 0),
    CONSTRAINT positive_weight CHECK (total_weight_kg >= 0),
    CONSTRAINT positive_volume CHECK (total_volume_m3 >= 0),
    CONSTRAINT positive_cost CHECK (estimated_cost IS NULL OR estimated_cost >= 0)
);

CREATE INDEX idx_routes_vehicle_id ON routes(vehicle_id);
CREATE INDEX idx_routes_status ON routes(status);
CREATE INDEX idx_routes_created_at ON routes(created_at);
CREATE INDEX idx_routes_optimization_run_id ON routes(optimization_run_id);


-- ========================================
-- ROUTE ASSIGNMENTS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS route_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    sequence_number INTEGER NOT NULL,
    distance_to_next_km DECIMAL(12, 2),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT uq_route_assignments_route_order UNIQUE(route_id, order_id),
    CONSTRAINT positive_sequence CHECK (sequence_number > 0),
    CONSTRAINT positive_distance CHECK (distance_to_next_km IS NULL OR distance_to_next_km >= 0)
);

CREATE INDEX idx_route_assignments_route_id ON route_assignments(route_id);
CREATE INDEX idx_route_assignments_order_id ON route_assignments(order_id);
CREATE INDEX idx_route_assignments_sequence ON route_assignments(route_id, sequence_number);


-- ========================================
-- OPTIMIZATION LOGS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS optimization_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    optimization_run_id VARCHAR(36) NOT NULL UNIQUE,
    delivery_date DATE NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    total_orders_count INTEGER,
    total_vehicles_count INTEGER,
    routes_created_count INTEGER,
    total_distance_km DECIMAL(12, 2),
    total_estimated_cost DECIMAL(12, 4),
    execution_time_ms INTEGER,
    status VARCHAR(50),
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_optimization_logs_run_id ON optimization_logs(optimization_run_id);
CREATE INDEX idx_optimization_logs_delivery_date ON optimization_logs(delivery_date);
CREATE INDEX idx_optimization_logs_active_date ON optimization_logs(delivery_date, is_active);
