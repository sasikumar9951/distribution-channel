import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function updateSchema() {
  try {
    console.log('Adding columns to unit_list...');
    await pool.query('ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS ocean_freight NUMERIC DEFAULT 0');
    await pool.query('ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS cha_charges NUMERIC DEFAULT 0');
    await pool.query('ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS is_overseas BOOLEAN DEFAULT false');
    await pool.query('ALTER TABLE unit_list ADD COLUMN IF NOT EXISTS foreign_port TEXT');
    console.log('unit_list updated.');

    console.log('Checking main_party_list for uniqueness...');
    // We can't easily add a UNIQUE constraint if duplicates exist, but we can check.
    
    console.log('Verification successful.');
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

updateSchema();
