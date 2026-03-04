-- Migration: add numeric id to freight_list and freight_id to freight_shipments
-- Date: 2025-12-02
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='freight_list' AND column_name='id'
  ) THEN
    ALTER TABLE freight_list ADD COLUMN id SERIAL;
    ALTER TABLE freight_list ADD PRIMARY KEY (id);
  END IF;
END$$;

-- Add freight_id to freight_shipments to reference freight_list.id (keeps freight_ref for compatibility)
ALTER TABLE IF EXISTS freight_shipments ADD COLUMN IF NOT EXISTS freight_id INTEGER;

-- Create indexes to speed joins
CREATE INDEX IF NOT EXISTS idx_freight_list_id ON freight_list(id);
CREATE INDEX IF NOT EXISTS idx_freight_shipments_freight_id ON freight_shipments(freight_id);

COMMIT;

SELECT 'Migration 2025-12-02_add_freight_ids applied';
