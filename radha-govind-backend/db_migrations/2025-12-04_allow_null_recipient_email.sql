-- Migration: Allow NULL recipient_email in quotation_recipients
-- Date: 2025-12-04

-- Make recipient_email nullable so phone-only recipients (WhatsApp) can be stored
ALTER TABLE quotation_recipients
ALTER COLUMN recipient_email DROP NOT NULL;

-- Optional: ensure there is at least one identifier (email or phone) when inserting
-- We add a CHECK constraint to enforce that at least one of recipient_email or recipient_phone is present
ALTER TABLE quotation_recipients
ADD CONSTRAINT chk_recipient_has_contact CHECK (
  (recipient_email IS NOT NULL AND length(trim(recipient_email)) > 0)
  OR (recipient_phone IS NOT NULL AND length(trim(recipient_phone)) > 0)
);

-- Indexes added earlier remain useful
