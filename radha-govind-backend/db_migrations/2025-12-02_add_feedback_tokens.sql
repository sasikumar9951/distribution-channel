-- Migration: Add feedback token support for secure quotation feedback links
-- Date: 2025-12-02
-- Purpose: Enable customers to submit feedback via secure token-based URLs

-- Add feedback token columns to quotation_recipients
ALTER TABLE quotation_recipients
  ADD COLUMN IF NOT EXISTS feedback_token VARCHAR(255) UNIQUE,
  ADD COLUMN IF NOT EXISTS feedback_token_expires TIMESTAMP,
  ADD COLUMN IF NOT EXISTS feedback_submitted_at TIMESTAMP;

-- Create indexes for token lookups and expiration checking
CREATE INDEX IF NOT EXISTS idx_quotation_recipients_feedback_token 
  ON quotation_recipients(feedback_token);

CREATE INDEX IF NOT EXISTS idx_quotation_recipients_token_expires 
  ON quotation_recipients(feedback_token_expires);

CREATE INDEX IF NOT EXISTS idx_quotation_recipients_feedback_submitted 
  ON quotation_recipients(feedback_submitted_at);

-- Add comment documenting the new columns
COMMENT ON COLUMN quotation_recipients.feedback_token IS 'Secure token for feedback submission via email link';
COMMENT ON COLUMN quotation_recipients.feedback_token_expires IS 'Expiration timestamp for feedback token (typically 48 hours after sending)';
COMMENT ON COLUMN quotation_recipients.feedback_submitted_at IS 'Timestamp when customer submitted feedback via the token link';
