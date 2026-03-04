-- ============================================================================
-- Add Primary Key to plant_list table
-- Date: 2025-12-04
-- Purpose: Add missing id column as primary key for proper CRUD operations
-- ============================================================================

-- Check if id column already exists, if not add it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'plant_list' AND column_name = 'id'
  ) THEN
    -- Add id column with serial type (auto-increment)
    ALTER TABLE plant_list 
    ADD COLUMN id SERIAL PRIMARY KEY;
    
    RAISE NOTICE 'Added id column to plant_list table';
  END IF;
END $$;

SELECT 'plant_list table updated with id column' as status;
