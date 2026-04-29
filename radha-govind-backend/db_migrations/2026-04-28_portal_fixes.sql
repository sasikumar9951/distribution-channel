-- Migration: 2026-04-28_portal_fixes.sql
-- Adds missing columns needed for portal problem fixes

-- 1. Add unit_name and grade columns to product_prices (for free-text price history)
ALTER TABLE product_prices
  ADD COLUMN IF NOT EXISTS unit_name TEXT,
  ADD COLUMN IF NOT EXISTS grade TEXT;

-- 2. Make unit_id nullable in product_prices (so price can be added without a unit)
ALTER TABLE product_prices
  ALTER COLUMN unit_id DROP NOT NULL;

-- 3. Add unit_of_measurement to products table
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS unit_of_measurement TEXT DEFAULT 'MT';

-- 4. Add address_type and foreign customer fields to party table
ALTER TABLE main_party_list
  ADD COLUMN IF NOT EXISTS address_type TEXT,
  ADD COLUMN IF NOT EXISTS is_foreign_customer BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS foreign_port TEXT;

-- 5. Create ocean_cha_entries table for CHA/Ocean Freight records
CREATE TABLE IF NOT EXISTS ocean_cha_entries (
  id SERIAL PRIMARY KEY,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('CHA', 'OceanFreight')),
  entry_date DATE,
  item TEXT,
  packing TEXT,
  query_type TEXT DEFAULT 'Delivery',
  container_type TEXT DEFAULT '20 FCL',
  cha_name TEXT,
  from_party_id INTEGER,
  to_party_id INTEGER,
  from_unit_id INTEGER,
  to_unit_id INTEGER,
  comments TEXT,

  -- CHA fields
  lot_qty NUMERIC,
  weight_per_container NUMERIC,
  num_containers INTEGER,
  total_charges_per_container NUMERIC,
  total_charges_lot NUMERIC,
  cha_charges_pmt NUMERIC,
  adjustment NUMERIC DEFAULT 0,
  final_cha NUMERIC,

  -- Ocean Freight fields
  ocean_freight NUMERIC,
  currency TEXT DEFAULT 'USD',
  exchange_rate NUMERIC DEFAULT 84,
  ocean_freight_inr NUMERIC,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Add quote_no, quote_type, rate_type to quotations table (for new quote builder)
ALTER TABLE quotations
  ADD COLUMN IF NOT EXISTS quote_no TEXT,
  ADD COLUMN IF NOT EXISTS quote_type TEXT DEFAULT 'Domestic',
  ADD COLUMN IF NOT EXISTS rate_type TEXT DEFAULT 'EX',
  ADD COLUMN IF NOT EXISTS item TEXT,
  ADD COLUMN IF NOT EXISTS grade TEXT,
  ADD COLUMN IF NOT EXISTS load_unit TEXT,
  ADD COLUMN IF NOT EXISTS party_name TEXT,
  ADD COLUMN IF NOT EXISTS ex_price NUMERIC,
  ADD COLUMN IF NOT EXISTS freight_cost NUMERIC,
  ADD COLUMN IF NOT EXISTS cha_cost NUMERIC,
  ADD COLUMN IF NOT EXISTS ocean_freight_cost NUMERIC,
  ADD COLUMN IF NOT EXISTS additional_cost NUMERIC,
  ADD COLUMN IF NOT EXISTS margin NUMERIC,
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC,
  ADD COLUMN IF NOT EXISTS tax_rate NUMERIC,
  ADD COLUMN IF NOT EXISTS price_inr NUMERIC,
  ADD COLUMN IF NOT EXISTS price_usd NUMERIC;
