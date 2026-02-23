-- Migration: Add product_id to quotations table
-- Date: 2025-12-09
-- Purpose: Link quotations to products for accurate PDF generation

BEGIN;

-- Add product_id column to quotations table
ALTER TABLE quotations
ADD COLUMN IF NOT EXISTS product_id INTEGER REFERENCES products(id) ON DELETE SET NULL;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_quotations_product_id ON quotations(product_id);

COMMIT;
