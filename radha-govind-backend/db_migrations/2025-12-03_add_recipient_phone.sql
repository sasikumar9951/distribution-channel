-- Migration: Add recipient_phone column to quotation_recipients
-- Date: 2025-12-03

ALTER TABLE quotation_recipients
ADD COLUMN IF NOT EXISTS recipient_phone VARCHAR(20);

-- Create index for faster phone lookups
CREATE INDEX IF NOT EXISTS idx_quotation_recipients_phone 
ON quotation_recipients(quotation_id, recipient_phone);

-- Create a combined unique index to prevent duplicate recipients per quotation
-- Either email or phone should be unique per quotation (if present)
CREATE INDEX IF NOT EXISTS idx_quotation_recipients_email_phone 
ON quotation_recipients(quotation_id, COALESCE(recipient_email, ''), COALESCE(recipient_phone, ''));
