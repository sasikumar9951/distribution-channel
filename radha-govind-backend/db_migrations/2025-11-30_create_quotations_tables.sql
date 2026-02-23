-- Migration: Create quotations and mail replies tables
-- Date: 2025-11-30

CREATE TABLE IF NOT EXISTS quotations (
  id SERIAL PRIMARY KEY,
  subject VARCHAR(512) NOT NULL,
  body TEXT,
  from_email VARCHAR(255) NOT NULL,
  status VARCHAR(32) DEFAULT 'Draft' CHECK (status IN ('Draft','Sent','Scheduled','Cancelled')),
  schedule_type VARCHAR(32) DEFAULT 'none' CHECK (schedule_type IN ('none','once','weekly','monthly','custom')),
  schedule_cron VARCHAR(128), -- optional cron expression for custom schedules
  next_run TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quotation_recipients (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  recipient_email VARCHAR(255) NOT NULL,
  recipient_name VARCHAR(255),
  status VARCHAR(32) DEFAULT 'Pending' CHECK (status IN ('Pending','Sent','Failed','FeedbackReceived')),
  last_sent_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS quotation_attachments (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(512) NOT NULL,
  file_type VARCHAR(128),
  file_size INTEGER,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Mail replies captured by mail monitor
CREATE TABLE IF NOT EXISTS mail_replies (
  id SERIAL PRIMARY KEY,
  message_id VARCHAR(255),
  in_reply_to VARCHAR(255),
  from_email VARCHAR(255),
  from_name VARCHAR(255),
  to_email VARCHAR(255),
  subject VARCHAR(512),
  body TEXT,
  raw TEXT,
  received_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Helper: trigger to update quotations.updated_at
CREATE OR REPLACE FUNCTION update_quotations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_quotations_updated_at ON quotations;
CREATE TRIGGER trigger_quotations_updated_at
BEFORE UPDATE ON quotations
FOR EACH ROW
EXECUTE FUNCTION update_quotations_updated_at();
