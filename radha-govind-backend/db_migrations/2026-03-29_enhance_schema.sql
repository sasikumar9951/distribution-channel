-- Migration: Enhance Schema for Radha Govind Distribution Portal
-- Date: 2026-03-29
-- Purpose: Rename entities, create product_prices table, and add specifications.

BEGIN;

-- 1. Rename party_list to main_party_list
ALTER TABLE IF EXISTS party_list RENAME TO main_party_list;

-- 2. Rename plant_list to unit_list
ALTER TABLE IF EXISTS plant_list RENAME TO unit_list;

-- 3. Rename location column in unit_list to unit_name
ALTER TABLE unit_list RENAME COLUMN location TO unit_name;

-- 4. Create product_prices table for historical daily rates
CREATE TABLE IF NOT EXISTS product_prices (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    unit_id INTEGER REFERENCES unit_list(id) ON DELETE CASCADE,
    price NUMERIC(10, 2) NOT NULL,
    price_given_by VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indicies for faster lookup
CREATE INDEX IF NOT EXISTS idx_product_prices_product_unit ON product_prices(product_id, unit_id);
CREATE INDEX IF NOT EXISTS idx_product_prices_created_at ON product_prices(created_at);

-- 5. Add specifications column to products (using jsonb for flexibility)
-- If 'parameters' already exists, we can use it or rename it. 
-- The user requested "specifications", let's add it if it doesn't exist.
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='products' AND column_name='specifications') THEN
        ALTER TABLE products ADD COLUMN specifications JSONB DEFAULT '{}';
    END IF;
END $$;

-- 6. Rename 'price' in quotations to 'total_cost' for clarity
-- Note: Check if this breaks existing frontend code. 
-- Based on the request "Payment -> Total Cost", and quotations has a 'price' field.
ALTER TABLE quotations RENAME COLUMN price TO total_cost;

-- 7. Create global_settings table
CREATE TABLE IF NOT EXISTS global_settings (
    key VARCHAR(255) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial settings
INSERT INTO global_settings (key, value) VALUES 
('logistics', '{"usd_to_inr": 83.50, "default_cha_fixed": 5000, "default_cha_variable": 2.50}')
ON CONFLICT (key) DO NOTHING;

COMMIT;
