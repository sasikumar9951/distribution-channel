
import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL
});

async function renameColumn() {
  const client = await pool.connect();
  try {
    await client.query(`
      ALTER TABLE global_settings 
      RENAME COLUMN settings TO value
    `);
    console.log("Column 'settings' renamed to 'value' successfully!");
  } catch (err) {
    console.error("Migration Error:", err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

renameColumn();
