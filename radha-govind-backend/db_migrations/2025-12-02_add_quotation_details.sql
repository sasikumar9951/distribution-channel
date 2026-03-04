-- Migration: Add quotation details columns for hybrid WhatsApp strategy
-- Date: 2025-12-02
-- Purpose: Store origin, destination, vehicle, price as columns for easy retrieval in WhatsApp summaries

ALTER TABLE quotations ADD COLUMN IF NOT EXISTS origin VARCHAR(255);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS destination VARCHAR(255);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS vehicle VARCHAR(255);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS price NUMERIC(12, 2);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS distance NUMERIC(10, 2);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_quotations_origin_destination ON quotations(origin, destination);
CREATE INDEX IF NOT EXISTS idx_quotations_status ON quotations(status);

-- Add audit columns for tracking
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS pdf_s3_key VARCHAR(512);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP;

COMMIT;
