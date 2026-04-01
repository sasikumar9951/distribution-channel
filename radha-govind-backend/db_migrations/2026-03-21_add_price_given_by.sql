-- Add price_given_by column to products and quotations tables
ALTER TABLE products ADD COLUMN IF NOT EXISTS price_given_by TEXT;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS price_given_by TEXT;
