-- Migration: Extend Quotation & Mail Monitoring System
-- Date: 2025-12-01
-- Adds support for: feedback, reminders, status tracking, and scheduled quotations

-- 1. Add feedback field to quotation_recipients (to track feedback received from each recipient)
CREATE TABLE IF NOT EXISTS quotation_feedback (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  recipient_id INTEGER NOT NULL REFERENCES quotation_recipients(id) ON DELETE CASCADE,
  feedback_rating INTEGER CHECK (feedback_rating >= 1 AND feedback_rating <= 5), -- 1-5 star rating
  feedback_comment TEXT,
  feedback_type VARCHAR(32) CHECK (feedback_type IN ('Interested', 'Not Interested', 'Need More Info', 'Quote Accepted', 'Quote Rejected')),
  received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Reminders system - track reminders sent to users and clients
CREATE TABLE IF NOT EXISTS quotation_reminders (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  recipient_id INTEGER REFERENCES quotation_recipients(id) ON DELETE SET NULL,
  reminder_type VARCHAR(32) NOT NULL CHECK (reminder_type IN ('pending_quote', 'pending_feedback', 'follow_up')),
  recipient_email VARCHAR(255) NOT NULL,
  recipient_type VARCHAR(32) NOT NULL CHECK (recipient_type IN ('admin', 'client')), -- Who receives reminder
  status VARCHAR(32) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Sent', 'Failed')),
  scheduled_for TIMESTAMP NOT NULL,
  sent_at TIMESTAMP,
  failure_reason TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Update mail_replies table to link with quotations
ALTER TABLE mail_replies 
ADD COLUMN IF NOT EXISTS quotation_id INTEGER REFERENCES quotations(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS status VARCHAR(32) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Active', 'Rejected', 'Accepted', 'Follow-up Needed')),
ADD COLUMN IF NOT EXISTS admin_notes TEXT,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

-- 4. Create trigger to update mail_replies updated_at
CREATE OR REPLACE FUNCTION update_mail_replies_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_mail_replies_updated_at ON mail_replies;
CREATE TRIGGER trigger_mail_replies_updated_at
BEFORE UPDATE ON mail_replies
FOR EACH ROW
EXECUTE FUNCTION update_mail_replies_updated_at();

-- 5. Scheduled quotation jobs tracker
CREATE TABLE IF NOT EXISTS quotation_schedule_jobs (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  job_id VARCHAR(255), -- Store job ID from node-cron or scheduler
  schedule_type VARCHAR(32) NOT NULL CHECK (schedule_type IN ('once', 'weekly', 'monthly', 'custom')),
  schedule_cron VARCHAR(128),
  next_run TIMESTAMP,
  last_run TIMESTAMP,
  status VARCHAR(32) DEFAULT 'Active' CHECK (status IN ('Active', 'Paused', 'Completed', 'Failed')),
  failure_count INTEGER DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Create trigger for quotation_schedule_jobs updated_at
CREATE OR REPLACE FUNCTION update_quotation_schedule_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_quotation_schedule_jobs_updated_at ON quotation_schedule_jobs;
CREATE TRIGGER trigger_quotation_schedule_jobs_updated_at
BEFORE UPDATE ON quotation_schedule_jobs
FOR EACH ROW
EXECUTE FUNCTION update_quotation_schedule_jobs_updated_at();

-- 7. Add Twilio tracking for WhatsApp sends
CREATE TABLE IF NOT EXISTS quotation_whatsapp_sends (
  id SERIAL PRIMARY KEY,
  quotation_id INTEGER NOT NULL REFERENCES quotations(id) ON DELETE CASCADE,
  recipient_phone VARCHAR(20) NOT NULL,
  recipient_name VARCHAR(255),
  twilio_message_sid VARCHAR(255),
  status VARCHAR(32) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Queued', 'Sent', 'Delivered', 'Failed', 'Undelivered')),
  sent_at TIMESTAMP,
  delivery_status_updated_at TIMESTAMP,
  error_message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS idx_quotation_feedback_quotation_id ON quotation_feedback(quotation_id);
CREATE INDEX IF NOT EXISTS idx_quotation_reminders_quotation_id ON quotation_reminders(quotation_id);
CREATE INDEX IF NOT EXISTS idx_mail_replies_quotation_id ON mail_replies(quotation_id);
CREATE INDEX IF NOT EXISTS idx_mail_replies_status ON mail_replies(status);
CREATE INDEX IF NOT EXISTS idx_quotation_schedule_jobs_quotation_id ON quotation_schedule_jobs(quotation_id);
