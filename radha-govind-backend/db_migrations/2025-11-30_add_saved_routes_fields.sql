-- Migration: Add privacy/share fields to saved_routes
-- Run this against your Postgres DB connected to the app

ALTER TABLE IF EXISTS saved_routes
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS owner_id INTEGER,
  ADD COLUMN IF NOT EXISTS share_token TEXT;

-- Optionally populate share_token for existing public rows (requires pgcrypto extension)
-- CREATE EXTENSION IF NOT EXISTS pgcrypto;
-- UPDATE saved_routes SET share_token = gen_random_uuid() WHERE is_public = TRUE AND (share_token IS NULL OR share_token = '');

-- Add index on share_token for fast lookup
CREATE INDEX IF NOT EXISTS idx_saved_routes_share_token ON saved_routes(share_token);
