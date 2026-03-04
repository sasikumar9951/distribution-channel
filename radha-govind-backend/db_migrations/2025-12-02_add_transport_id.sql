-- Migration: add numeric id to transport_list
-- Date: 2025-12-02
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name='transport_list' AND column_name='id'
  ) THEN
    ALTER TABLE transport_list ADD COLUMN id SERIAL;
    ALTER TABLE transport_list ADD PRIMARY KEY (id);
  END IF;
END$$;

CREATE INDEX IF NOT EXISTS idx_transport_list_id ON transport_list(id);

COMMIT;

SELECT 'Migration 2025-12-02_add_transport_id applied';
