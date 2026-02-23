-- ============================================================================
-- Migration: 2025-12-05 - Establish Proper Party-Plant Foreign Key Relationship
-- ============================================================================
-- Purpose: Add proper primary key (id) to party_list table and establish 
--          Foreign Key relationship between plant_list and party_list
-- ============================================================================

-- Step 1: Add a proper SERIAL PRIMARY KEY (id) to party_list if not already present
ALTER TABLE party_list
ADD COLUMN id SERIAL PRIMARY KEY;

-- Step 2: Add party_id column to plant_list table to store FK reference
ALTER TABLE plant_list
ADD COLUMN party_id INTEGER;

-- Step 3: Add Foreign Key Constraint linking plant_list.party_id to party_list.id
ALTER TABLE plant_list
ADD CONSTRAINT fk_plant_party FOREIGN KEY (party_id) REFERENCES party_list(id) ON DELETE SET NULL;

-- Step 4: Create an index on party_id for faster lookups
CREATE INDEX idx_plant_party_id ON plant_list(party_id);

-- ============================================================================
-- Notes:
-- - ON DELETE SET NULL: If a party is deleted, plants linked to it will have
--   party_id set to NULL (avoid cascade delete to preserve plant records)
-- - The existing 'party' column in plant_list can be deprecated once frontend 
--   is updated to use party_id
-- ============================================================================
