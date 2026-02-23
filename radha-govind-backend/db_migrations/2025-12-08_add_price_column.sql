-- Migration: Add price column to products table
-- Date: 2025-12-08
-- Purpose: Store product price for daily rates broadcast

BEGIN;

-- Add price column (NUMERIC, nullable)
ALTER TABLE products
ADD COLUMN IF NOT EXISTS price NUMERIC(10, 2) NULL;

-- Create index on price for faster filtering
CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);

COMMIT;
