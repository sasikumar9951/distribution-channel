-- Migration: Fix Gaps in Radha Govind Distribution Portal
-- Date: 2026-03-30
-- Purpose: Add missing fields and tables derived from PORTAL PROBLEMS feedback.

BEGIN;

-- 1. Enhance Unit List (formerly plant_list)
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS unit_code VARCHAR(50);
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS google_link TEXT;
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS designation VARCHAR(100);
ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS item_id INTEGER;

-- Create Unit Handlers table for multi-handler support
CREATE TABLE IF NOT EXISTS unit_handlers (
    id SERIAL PRIMARY KEY,
    unit_id INTEGER REFERENCES unit_list(id) ON DELETE CASCADE,
    handler_name VARCHAR(255),
    designation VARCHAR(100),
    mobile VARCHAR(20),
    email VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Enhance Freight List
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS truck_number VARCHAR(50);
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS carrier_type VARCHAR(50); -- truck/tanker
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS basic_freight NUMERIC(12, 2);
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS variable_freight NUMERIC(12, 2);
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS adjustment NUMERIC(12, 2);
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS total_cost NUMERIC(12, 2);
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS packing VARCHAR(50); -- Bags/Loose/Jumbo
ALTER TABLE freight_list ADD COLUMN IF NOT EXISTS freight_type VARCHAR(50); -- Delivery/Query

-- 3. Enhance Transport List
ALTER TABLE transport_list ADD COLUMN IF NOT EXISTS nick_name VARCHAR(255);
ALTER TABLE transport_list ADD COLUMN IF NOT EXISTS handler_name VARCHAR(255);
ALTER TABLE transport_list ADD COLUMN IF NOT EXISTS email VARCHAR(255);

-- Create Transport Contacts table for multi-contact support
CREATE TABLE IF NOT EXISTS transport_contacts (
    id SERIAL PRIMARY KEY,
    transport_id INTEGER REFERENCES transport_list(id) ON DELETE CASCADE,
    name VARCHAR(255),
    mobile VARCHAR(20),
    designation VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Enhance Main Party List
-- Add unique constraint to party name if possible
DO $$ 
BEGIN 
    BEGIN
        ALTER TABLE main_party_list ADD CONSTRAINT uq_main_party_name UNIQUE (pname);
    EXCEPTION WHEN duplicate_table OR duplicate_object OR others THEN
        RAISE NOTICE 'Could not add unique constraint uq_main_party_name: duplicates likely exist.';
    END;
END $$;

ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS group_name VARCHAR(255);
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS party_type VARCHAR(255);
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS broker_name VARCHAR(255);
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS business_type VARCHAR(255);
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS external_link TEXT;
ALTER TABLE main_party_list ADD COLUMN IF NOT EXISTS google_location_link TEXT;

-- 5. Enhance Products
ALTER TABLE products ADD COLUMN IF NOT EXISTS domestic_tax NUMERIC(5, 2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS overseas_tax NUMERIC(5, 2);
ALTER TABLE products ADD COLUMN IF NOT EXISTS price_given_by VARCHAR(255);

COMMIT;
