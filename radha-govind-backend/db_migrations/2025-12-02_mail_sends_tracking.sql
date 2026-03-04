-- Migration: Add mail_sends table and auto-link support
-- Date: 2025-12-02
-- Purpose: Track outbound email messageIds for automatic linking to inbound replies

-- Create table to track outbound email sends
CREATE TABLE IF NOT EXISTS mail_sends (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER REFERENCES quotations(id) ON DELETE CASCADE,
  recipient_email VARCHAR(255) NOT NULL,
  message_id VARCHAR(255) UNIQUE,
  from_email VARCHAR(255) NOT NULL,
  subject VARCHAR(512),
  status VARCHAR(32) DEFAULT 'Sent' CHECK (status IN ('Pending', 'Sent', 'Failed')),
  sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for faster lookups
CREATE INDEX IF NOT EXISTS idx_mail_sends_message_id ON mail_sends(message_id);
CREATE INDEX IF NOT EXISTS idx_mail_sends_quotation_id ON mail_sends(quotation_id);
CREATE INDEX IF NOT EXISTS idx_mail_sends_recipient_email ON mail_sends(recipient_email);
CREATE INDEX IF NOT EXISTS idx_mail_sends_sent_at ON mail_sends(sent_at);

-- Update mail_replies table with index on in_reply_to for auto-linking
CREATE INDEX IF NOT EXISTS idx_mail_replies_in_reply_to ON mail_replies(in_reply_to);

-- Optional: Add trigger to auto-link inbound mail_replies to quotations via mail_sends
-- This automatically populates quotation_id when a reply is received
CREATE OR REPLACE FUNCTION auto_link_mail_reply_to_quotation()
RETURNS TRIGGER AS $$
BEGIN
  -- If in_reply_to is set and quotation_id is not yet set, try to find matching mail_send
  IF NEW.in_reply_to IS NOT NULL AND NEW.quotation_id IS NULL THEN
    UPDATE mail_replies
    SET quotation_id = (
      SELECT quotation_id FROM mail_sends 
      WHERE message_id = NEW.in_reply_to 
      LIMIT 1
    )
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_auto_link_mail_reply ON mail_replies;
CREATE TRIGGER trigger_auto_link_mail_reply
AFTER INSERT ON mail_replies
FOR EACH ROW
EXECUTE FUNCTION auto_link_mail_reply_to_quotation();
