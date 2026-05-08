-- Create orders table
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(255) NOT NULL,
  last_name VARCHAR(255) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  address TEXT NOT NULL,
  weight DECIMAL(10, 2) NOT NULL,
  volume DECIMAL(10, 2) NOT NULL,
  time_start TIMESTAMP NOT NULL,
  time_end TIMESTAMP NOT NULL,
  lat DECIMAL(10, 8),
  lng DECIMAL(11, 8),
  status VARCHAR(50) DEFAULT 'در انتظار',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create vehicles table
CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_model VARCHAR(255) NOT NULL,
  max_weight DECIMAL(10, 2) NOT NULL,
  max_volume DECIMAL(10, 2) NOT NULL,
  driver_first_name VARCHAR(255) NOT NULL,
  driver_last_name VARCHAR(255) NOT NULL,
  driver_mobile VARCHAR(20) NOT NULL,
  status VARCHAR(50) DEFAULT 'فعال',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE vehicles ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for orders
CREATE POLICY "Enable all access for authenticated users" ON orders
FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');

-- Create RLS policies for vehicles
CREATE POLICY "Enable all access for authenticated users" ON vehicles
FOR ALL USING (auth.role() = 'authenticated') WITH CHECK (auth.role() = 'authenticated');

-- Create indexes for better performance
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE INDEX idx_vehicles_status ON vehicles(status);
CREATE INDEX idx_vehicles_created_at ON vehicles(created_at DESC);
