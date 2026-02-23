-- Migration: Add Daily Price Update Broadcast columns
-- Date: 2025-12-08
-- Purpose: Add emoji, tax_details, and include_in_daily_update columns to products table

BEGIN;

-- Add emoji column (VARCHAR(50), nullable)
ALTER TABLE products
ADD COLUMN IF NOT EXISTS emoji VARCHAR(50) NULL;

-- Add tax_details column (VARCHAR(50), default '+tax')
ALTER TABLE products
ADD COLUMN IF NOT EXISTS tax_details VARCHAR(50) DEFAULT '+tax';

-- Add include_in_daily_update column (BOOLEAN, default true)
ALTER TABLE products
ADD COLUMN IF NOT EXISTS include_in_daily_update BOOLEAN DEFAULT true;

-- Create index on include_in_daily_update for faster filtering
CREATE INDEX IF NOT EXISTS idx_products_daily_update ON products(include_in_daily_update);

COMMIT;
