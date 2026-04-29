-- Migration: Add display fields to quotations table
-- Date: 2026-04-29
-- Purpose: Store quote_no, quote_type, rate_type, item, grade, party_name, quote_date
--          so the Recent Quotes list on the frontend can show them correctly.

ALTER TABLE quotations ADD COLUMN IF NOT EXISTS quote_no       VARCHAR(64);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS quote_type     VARCHAR(32);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS rate_type      VARCHAR(16);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS item           VARCHAR(255);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS grade          VARCHAR(64);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS party_name     VARCHAR(255);
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS quote_date     DATE;
ALTER TABLE quotations ADD COLUMN IF NOT EXISTS price_inr      NUMERIC(14, 2);

CREATE INDEX IF NOT EXISTS idx_quotations_quote_no ON quotations(quote_no);
