-- Migration: Fix Global Settings Schema
-- Date: 2026-04-01
-- Purpose: Add missing updated_at column and ensure value is JSONB.

BEGIN;

-- Add updated_at if missing
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='global_settings' AND column_name='updated_at') THEN
        ALTER TABLE global_settings ADD COLUMN updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;
        RAISE NOTICE 'Added updated_at column to global_settings';
    ELSE
        RAISE NOTICE 'updated_at column already exists in global_settings';
    END IF;
END $$;

-- Ensure value is JSONB
DO $$ 
BEGIN 
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='global_settings' AND column_name='value') THEN
        IF (SELECT data_type FROM information_schema.columns WHERE table_name='global_settings' AND column_name='value') != 'jsonb' THEN
            ALTER TABLE global_settings ALTER COLUMN value TYPE JSONB USING value::jsonb;
            RAISE NOTICE 'Changed value column type to JSONB in global_settings';
        ELSE
            RAISE NOTICE 'value column is already JSONB in global_settings';
        END IF;
    END IF;
END $$;

COMMIT;
