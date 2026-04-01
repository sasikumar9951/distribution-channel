import pkg from 'pg';
const { Pool } = pkg;
import dotenv from "dotenv";
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function testQuery() {
  const key = 'logistics';
  const value = { usd_to_inr: 84.5, test: true };
  try {
    console.log('Testing query for key:', key);
    const query = `
      INSERT INTO global_settings (key, value, updated_at)
      VALUES ($1, $2, CURRENT_TIMESTAMP)
      ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP
      RETURNING *
    `;
    const result = await pool.query(query, [key, value]);
    console.log('SUCCESS:', result.rows[0]);
  } catch (err) {
    console.error('FAILED:', err.message);
    console.error('ERROR_CODE:', err.code);
    console.error('STACK:', err.stack);
  } finally {
    await pool.end();
  }
}
testQuery();
