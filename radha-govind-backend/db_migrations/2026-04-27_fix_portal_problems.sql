-- Migration: Fix Portal Problems — Complete Logic Overhaul
-- Date: 2026-04-27
-- Purpose: Add unit-level FK to freight, ports table, dropdown options, transport regions, product UoM

BEGIN;

-- =============================================
-- 1. FREIGHT LIST: Add Unit-Level Foreign Keys
-- =============================================
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS from_unit_id INTEGER REFERENCES unit_list(id) ON DELETE SET NULL;
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS to_unit_id INTEGER REFERENCES unit_list(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_freight_from_unit ON freight_list(from_unit_id);
CREATE INDEX IF NOT EXISTS idx_freight_to_unit ON freight_list(to_unit_id);

-- Add from/to party IDs for faster join (party level, not just unit)
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS from_party_id INTEGER REFERENCES main_party_list(id) ON DELETE SET NULL;
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS to_party_id INTEGER REFERENCES main_party_list(id) ON DELETE SET NULL;

-- =============================================
-- 2. PORTS REFERENCE TABLE (for Sea Route logic)
-- =============================================
CREATE TABLE IF NOT EXISTS ports (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'India',
    latitude NUMERIC(10,8),
    longitude NUMERIC(11,8),
    port_type VARCHAR(50) DEFAULT 'sea', -- 'sea', 'inland', 'foreign'
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed major Indian ports
INSERT INTO ports (name, city, state, latitude, longitude, port_type) VALUES
('Jawaharlal Nehru Port (JNPT)', 'Navi Mumbai', 'Maharashtra', 18.9500, 72.9500, 'sea'),
('Mundra Port', 'Mundra', 'Gujarat', 22.8394, 69.7250, 'sea'),
('Chennai Port', 'Chennai', 'Tamil Nadu', 13.0827, 80.2707, 'sea'),
('Visakhapatnam Port', 'Vizag', 'Andhra Pradesh', 17.6868, 83.2185, 'sea'),
('Kandla Port', 'Kandla', 'Gujarat', 23.0333, 70.2167, 'sea'),
('Kolkata Port', 'Kolkata', 'West Bengal', 22.5726, 88.3639, 'sea'),
('Paradip Port', 'Paradip', 'Odisha', 20.2644, 86.6085, 'sea'),
('Tuticorin Port', 'Tuticorin', 'Tamil Nadu', 8.7642, 78.1348, 'sea'),
('Mangalore Port', 'Mangalore', 'Karnataka', 12.9141, 74.8560, 'sea'),
('Cochin Port', 'Kochi', 'Kerala', 9.9312, 76.2673, 'sea')
ON CONFLICT DO NOTHING;

-- Seed major foreign destination ports
INSERT INTO ports (name, city, state, country, latitude, longitude, port_type) VALUES
('Ho Chi Minh City Port', 'HCMC', '', 'Vietnam', 10.7769, 106.7009, 'foreign'),
('Colombo Port', 'Colombo', '', 'Sri Lanka', 6.9271, 79.8612, 'foreign'),
('Mombasa Port', 'Mombasa', '', 'Kenya', -4.0435, 39.6682, 'foreign'),
('Dar es Salaam Port', 'Dar es Salaam', '', 'Tanzania', -6.7924, 39.2083, 'foreign'),
('Jebel Ali Port', 'Dubai', '', 'UAE', 25.0077, 55.0622, 'foreign')
ON CONFLICT DO NOTHING;

-- =============================================
-- 3. DROPDOWN OPTIONS (Master Data Management)
-- =============================================
CREATE TABLE IF NOT EXISTS dropdown_options (
    id SERIAL PRIMARY KEY,
    category VARCHAR(100) NOT NULL,
    label VARCHAR(255) NOT NULL,
    value VARCHAR(255) NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(category, value)
);

-- Seed common dropdown options
INSERT INTO dropdown_options (category, label, value, sort_order) VALUES
-- Party Types
('party_type', 'Buyer', 'Buyer', 1),
('party_type', 'Supplier', 'Supplier', 2),
('party_type', 'Both', 'Both', 3),
-- Business Types
('business_type', 'Distillery', 'Distillery', 1),
('business_type', 'Trader', 'Trader', 2),
('business_type', 'Broker', 'Broker', 3),
('business_type', 'Manufacturer', 'Manufacturer', 4),
('business_type', 'Exporter', 'Exporter', 5),
('business_type', 'Importer', 'Importer', 6),
-- MSME Status
('msme_status', 'Micro', 'Micro', 1),
('msme_status', 'Small', 'Small', 2),
('msme_status', 'Medium', 'Medium', 3),
('msme_status', 'Not Applicable', 'Not Applicable', 4),
-- Designations
('designation', 'Owner', 'Owner', 1),
('designation', 'Director', 'Director', 2),
('designation', 'Manager', 'Manager', 3),
('designation', 'Purchase Head', 'Purchase Head', 4),
('designation', 'Sales Head', 'Sales Head', 5),
('designation', 'Logistics Head', 'Logistics Head', 6),
('designation', 'Accountant', 'Accountant', 7),
-- Packing Types
('packing', 'Bags', 'Bags', 1),
('packing', 'Loose', 'Loose', 2),
('packing', 'Jumbo Bags', 'Jumbo Bags', 3),
-- Freight Types
('freight_type', 'Delivery', 'Delivery', 1),
('freight_type', 'Query', 'Query', 2),
-- Carrier Types
('carrier_type', 'Truck', 'Truck', 1),
('carrier_type', 'Tanker', 'Tanker', 2),
('carrier_type', 'Container', 'Container', 3),
('carrier_type', 'Trailer', 'Trailer', 4),
-- Transport Carrier Types
('transport_carrier_type', 'Local', 'Local', 1),
('transport_carrier_type', 'Inter-State', 'Inter-State', 2),
('transport_carrier_type', 'Border', 'Border', 3),
('transport_carrier_type', 'CHA', 'CHA', 4),
-- Address Types (for party)
('address_type', 'Head Office', 'Head Office', 1),
('address_type', 'Registered Office', 'Registered Office', 2),
('address_type', 'Corporate Office', 'Corporate Office', 3),
('address_type', 'Factory', 'Factory', 4),
-- Container Types
('container_type', '20 FCL', '20 FCL', 1),
('container_type', '40 FCL', '40 FCL', 2),
-- Quote Types
('quote_type', 'Domestic', 'Domestic', 1),
('quote_type', 'Overseas', 'Overseas', 2),
-- Rate Types (Overseas)
('rate_type_overseas', 'FOB', 'FOB', 1),
('rate_type_overseas', 'CFR', 'CFR', 2),
('rate_type_overseas', 'CIF', 'CIF', 3),
-- Rate Types (Domestic)
('rate_type_domestic', 'EX', 'EX', 1),
('rate_type_domestic', 'FOR', 'FOR', 2),
-- Currencies
('currency', 'USD', 'USD', 1),
('currency', 'EUR', 'EUR', 2),
('currency', 'INR', 'INR', 3),
('currency', 'GBP', 'GBP', 4),
-- Unit of Measurement
('uom', 'MT', 'MT', 1),
('uom', 'KG', 'KG', 2),
('uom', 'Packages', 'Packages', 3),
('uom', 'Litre', 'Litre', 4)
ON CONFLICT (category, value) DO NOTHING;

-- =============================================
-- 4. PRODUCT ENHANCEMENTS
-- =============================================
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit_of_measurement VARCHAR(50) DEFAULT 'MT';

-- =============================================
-- 5. TRANSPORT ENHANCEMENTS
-- =============================================
ALTER TABLE transport_list ADD COLUMN IF NOT EXISTS operating_regions TEXT;
ALTER TABLE transport_list ADD COLUMN IF NOT EXISTS carrier_type_category VARCHAR(50); -- local/inter-state/border/cha
ALTER TABLE transport_list ADD COLUMN IF NOT EXISTS complete_address TEXT;

-- =============================================
-- 6. UNIT LIST ENHANCEMENTS
-- =============================================
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS city VARCHAR(100);
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS pincode VARCHAR(10);
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS address_type VARCHAR(50);
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS latitude NUMERIC(10,8);
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS longitude NUMERIC(11,8);

-- =============================================
-- 7. FREIGHT RATES CONFIG (move from hardcoded)
-- =============================================
INSERT INTO global_settings (key, value) VALUES 
('freight_rates', '{
  "per_km_rates": {
    "Standard Truck": 50,
    "Container": 80,
    "Trailer": 100,
    "Mini Truck": 35
  },
  "fuel_surcharge_pct": 10,
  "driver_allowance_short": 500,
  "driver_allowance_long": 1000,
  "long_distance_threshold_km": 500,
  "payload_tons": {
    "Standard Truck": 25,
    "Container": 25,
    "Trailer": 30,
    "Mini Truck": 1.5
  }
}')
ON CONFLICT (key) DO NOTHING;

-- =============================================
-- 8. PRODUCT PRICES: Add date column for explicit pricing date
-- =============================================
ALTER TABLE product_prices ADD COLUMN IF NOT EXISTS price_date DATE DEFAULT CURRENT_DATE;
CREATE INDEX IF NOT EXISTS idx_product_prices_date ON product_prices(price_date);

-- =============================================
-- 9. MAIN PARTY LIST: Add address_type column
-- =============================================
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS address_type VARCHAR(50);
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS country VARCHAR(100) DEFAULT 'India';
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS port VARCHAR(255);

-- =============================================
-- 10. PERFORMANCE INDEXES
-- =============================================
CREATE INDEX IF NOT EXISTS idx_freight_fdate ON freight_list("fDate" DESC);
CREATE INDEX IF NOT EXISTS idx_freight_from_party ON freight_list("fromParty");
CREATE INDEX IF NOT EXISTS idx_freight_to_party ON freight_list("toParty");
CREATE INDEX IF NOT EXISTS idx_freight_items ON freight_list(items);
CREATE INDEX IF NOT EXISTS idx_freight_from_party_id ON freight_list(from_party_id);
CREATE INDEX IF NOT EXISTS idx_freight_to_party_id ON freight_list(to_party_id);
CREATE INDEX IF NOT EXISTS idx_product_prices_unit_product ON product_prices(unit_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_unit_list_party_id ON unit_list(party_id);
CREATE INDEX IF NOT EXISTS idx_unit_list_name ON unit_list(name);
CREATE INDEX IF NOT EXISTS idx_ports_active ON ports(is_active, port_type);
CREATE INDEX IF NOT EXISTS idx_dropdown_active ON dropdown_options(is_active, category);

COMMIT;
