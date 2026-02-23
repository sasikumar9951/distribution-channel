-- Migration: Make recipient_email nullable in quotation_recipients
-- Date: 2025-12-09
-- Reason: Allow ad-hoc WhatsApp recipients who provide only a phone number

ALTER TABLE quotation_recipients
ALTER COLUMN recipient_email DROP NOT NULL;

-- Add constraint to ensure at least one of email or phone is provided
ALTER TABLE quotation_recipients
ADD CONSTRAINT check_recipient_email_or_phone 
CHECK (
  (recipient_email IS NOT NULL AND length(trim(recipient_email)) > 0)
  OR (recipient_phone IS NOT NULL AND length(trim(recipient_phone)) > 0)
);
