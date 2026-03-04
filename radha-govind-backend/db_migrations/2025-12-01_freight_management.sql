-- ============================================================================
-- FREIGHT MANAGEMENT & MANUFACTURER SELF-TRAINING TABLES
-- Date: 2025-12-01
-- Purpose: Track shipments, delivery status, and manufacturer pricing history
-- ============================================================================

-- 1. Freight Shipments Table
CREATE TABLE IF NOT EXISTS freight_shipments (
  id SERIAL PRIMARY KEY,
  freight_ref TEXT,
  status VARCHAR(32) DEFAULT 'PENDING' CHECK (status IN (
    'PENDING', 'ASSIGNED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'
  )),
  assigned_carrier_id INTEGER,
  estimated_delivery TIMESTAMP,
  actual_delivery TIMESTAMP,
  current_location VARCHAR(512),
  current_lat FLOAT,
  current_lng FLOAT,
  delivery_notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_freight_shipments_freight_ref ON freight_shipments(freight_ref);
CREATE INDEX IF NOT EXISTS idx_freight_shipments_status ON freight_shipments(status);

-- 2. Freight Shipment Timeline
CREATE TABLE IF NOT EXISTS freight_shipment_timeline (
  id SERIAL PRIMARY KEY,
  shipment_id INTEGER NOT NULL,
  status VARCHAR(32) NOT NULL,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_shipment_timeline_shipment_id ON freight_shipment_timeline(shipment_id);

-- 3. Manufacturer Pricing History
CREATE TABLE IF NOT EXISTS manufacturer_pricing_history (
  id SERIAL PRIMARY KEY,
  manufacturer_name VARCHAR(255),
  manufacturer_location VARCHAR(255),
  source_location VARCHAR(255),
  destination_location VARCHAR(255),
  quoted_price NUMERIC(10, 2),
  final_price NUMERIC(10, 2) NOT NULL,
  quotation_id INTEGER,
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_manufacturer_pricing_manufacturer ON manufacturer_pricing_history(manufacturer_name);
CREATE INDEX IF NOT EXISTS idx_manufacturer_pricing_route ON manufacturer_pricing_history(source_location, destination_location);

-- 4. Manufacturer Route Pricing
CREATE TABLE IF NOT EXISTS manufacturer_route_pricing (
  id SERIAL PRIMARY KEY,
  manufacturer_name VARCHAR(255) NOT NULL,
  manufacturer_location VARCHAR(255),
  source_location VARCHAR(255) NOT NULL,
  destination_location VARCHAR(255) NOT NULL,
  avg_price NUMERIC(10, 2),
  min_price NUMERIC(10, 2),
  max_price NUMERIC(10, 2),
  total_orders INTEGER DEFAULT 0,
  last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(manufacturer_name, source_location, destination_location)
);

CREATE INDEX IF NOT EXISTS idx_manufacturer_route_pricing_manufacturer ON manufacturer_route_pricing(manufacturer_name);

-- 5. Trigger
CREATE OR REPLACE FUNCTION update_freight_shipments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_freight_shipments_updated_at ON freight_shipments;
CREATE TRIGGER trigger_freight_shipments_updated_at
BEFORE UPDATE ON freight_shipments
FOR EACH ROW
EXECUTE FUNCTION update_freight_shipments_updated_at();

SELECT 'Freight Management & Manufacturer Self-Training tables created successfully' as status;
