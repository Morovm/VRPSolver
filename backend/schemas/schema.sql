-- ================================================================
-- LOGISTIC VRP - PostgreSQL Schema
-- ================================================================
-- This schema supports:
-- 1. Single depot (from env config) with future multi-depot support
-- 2. Capacitated Vehicle Routing Problem with Time Windows (CVRPTW)
-- 3. Full order and route lifecycle tracking
-- 4. Historical data preservation
-- ================================================================

-- ========================================
-- ENUM TYPES
-- ========================================

CREATE TYPE order_status AS ENUM ('pending', 'assigned', 'delivered', 'cancelled');
CREATE TYPE route_status AS ENUM ('planned', 'in_progress', 'completed', 'cancelled');


-- ========================================
-- DEPOT TABLE (for multi-depot support)
-- ========================================

CREATE TABLE IF NOT EXISTS depots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    latitude DECIMAL(9, 6) NOT NULL,
    longitude DECIMAL(9, 6) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT valid_latitude CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT valid_longitude CHECK (longitude BETWEEN -180 AND 180)
);

CREATE INDEX idx_depots_is_active ON depots(is_active);


-- ========================================
-- VEHICLES TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL UNIQUE,
    max_weight_kg DECIMAL(10, 2) NOT NULL,
    max_volume_m3 DECIMAL(10, 2) NOT NULL,
    cost_per_km DECIMAL(10, 4) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    depot_id UUID NOT NULL REFERENCES depots(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    CONSTRAINT positive_weight CHECK (max_weight_kg > 0),
    CONSTRAINT positive_volume CHECK (max_volume_m3 > 0),
    CONSTRAINT positive_cost CHECK (cost_per_km >= 0)
);

CREATE INDEX idx_vehicles_is_active ON vehicles(is_active);
CREATE INDEX idx_vehicles_depot_id ON vehicles(depot_id);


-- ========================================
-- ORDERS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Customer information
    customer_name VARCHAR(255) NOT NULL,
    customer_phone VARCHAR(20),
    
    -- Delivery details
    delivery_address TEXT NOT NULL,
    delivery_latitude DECIMAL(9, 6) NOT NULL,
    delivery_longitude DECIMAL(9, 6) NOT NULL,
    delivery_date DATE NOT NULL,
    
    -- Capacity constraints
    weight_kg DECIMAL(10, 2) NOT NULL,
    volume_m3 DECIMAL(10, 2) NOT NULL,
    
    -- Time window for delivery (same day)
    delivery_time_window_start TIME NOT NULL,
    delivery_time_window_end TIME NOT NULL,
    
    -- Status tracking
    status order_status DEFAULT 'pending',
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    delivered_at TIMESTAMP WITH TIME ZONE,
    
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


-- ========================================
-- ROUTES TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- Route assignment
    vehicle_id UUID NOT NULL REFERENCES vehicles(id),
    depot_id UUID NOT NULL REFERENCES depots(id),
    
    -- Route metrics
    total_distance_km DECIMAL(12, 2),
    total_weight_kg DECIMAL(10, 2) DEFAULT 0,
    total_volume_m3 DECIMAL(10, 2) DEFAULT 0,
    estimated_cost DECIMAL(12, 4),
    
    -- Status
    status route_status DEFAULT 'planned',
    
    -- Optimization metadata
    optimization_run_id VARCHAR(36),  -- Reference to optimization batch
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    
    CONSTRAINT positive_distance CHECK (total_distance_km IS NULL OR total_distance_km >= 0),
    CONSTRAINT positive_weight CHECK (total_weight_kg >= 0),
    CONSTRAINT positive_volume CHECK (total_volume_m3 >= 0),
    CONSTRAINT positive_cost CHECK (estimated_cost IS NULL OR estimated_cost >= 0)
);

CREATE INDEX idx_routes_vehicle_id ON routes(vehicle_id);
CREATE INDEX idx_routes_depot_id ON routes(depot_id);
CREATE INDEX idx_routes_status ON routes(status);
CREATE INDEX idx_routes_created_at ON routes(created_at);
CREATE INDEX idx_routes_optimization_run_id ON routes(optimization_run_id);


-- ========================================
-- ROUTE ASSIGNMENTS TABLE
-- Junction table: Order → Route with sequence
-- ========================================

CREATE TABLE IF NOT EXISTS route_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    
    -- References
    route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    
    -- Sequence in route
    sequence_number INTEGER NOT NULL,
    
    -- Store actual calculated distance for this leg
    distance_to_next_km DECIMAL(12, 2),
    
    -- Timestamps
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(route_id, order_id),
    CONSTRAINT positive_sequence CHECK (sequence_number > 0),
    CONSTRAINT positive_distance CHECK (distance_to_next_km IS NULL OR distance_to_next_km >= 0)
);

CREATE INDEX idx_route_assignments_route_id ON route_assignments(route_id);
CREATE INDEX idx_route_assignments_order_id ON route_assignments(order_id);
CREATE INDEX idx_route_assignments_sequence ON route_assignments(route_id, sequence_number);


-- ========================================
-- OPTIMIZATION LOG TABLE (optional, for debugging)
-- ========================================

CREATE TABLE IF NOT EXISTS optimization_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    optimization_run_id VARCHAR(36) NOT NULL,
    total_orders_count INTEGER,
    total_vehicles_count INTEGER,
    routes_created_count INTEGER,
    total_distance_km DECIMAL(12, 2),
    total_estimated_cost DECIMAL(12, 4),
    execution_time_ms INTEGER,
    status VARCHAR(50),
    error_message TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_optimization_logs_run_id ON optimization_logs(optimization_run_id);


-- ========================================
-- TRIGGERS for updated_at
-- ========================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_depots_updated_at BEFORE UPDATE ON depots
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_vehicles_updated_at BEFORE UPDATE ON vehicles
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_routes_updated_at BEFORE UPDATE ON routes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
