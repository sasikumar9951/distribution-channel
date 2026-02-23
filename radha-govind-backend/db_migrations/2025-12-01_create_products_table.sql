-- Migration: Create Products master table with attachments and status management
-- Date: 2025-12-01
-- This adds support for product master data with:
-- - Custom fields (name, famous_name, grade, status, parameters)
-- - Time-based status (Active/Inactive by date range)
-- - File attachments (images, documents)

-- 1. Create Products table
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  famous_name VARCHAR(255),
  grade VARCHAR(100),
  status VARCHAR(20) DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  status_from TIMESTAMP,
  status_to TIMESTAMP,
  parameters JSONB DEFAULT '{}'::jsonb,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Create Products Attachments table
CREATE TABLE IF NOT EXISTS product_attachments (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(512) NOT NULL,
  file_type VARCHAR(50),
  file_size INTEGER,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Create indexes
CREATE INDEX IF NOT EXISTS idx_products_status ON products(status);
CREATE INDEX IF NOT EXISTS idx_products_status_dates ON products(status_from, status_to);
CREATE INDEX IF NOT EXISTS idx_product_attachments_product_id ON product_attachments(product_id);

-- 4. Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_products_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 5. Apply trigger
DROP TRIGGER IF EXISTS trigger_products_updated_at ON products;
CREATE TRIGGER trigger_products_updated_at
BEFORE UPDATE ON products
FOR EACH ROW
EXECUTE FUNCTION update_products_updated_at();
