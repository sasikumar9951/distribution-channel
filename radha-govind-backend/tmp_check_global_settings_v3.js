import pkg from 'pg';
const { Pool } = pkg;
import dotenv from "dotenv";
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function check() {
  const table = 'global_settings';
  try {
    const constraints = await pool.query(`
      SELECT conname, contype 
      FROM pg_constraint 
      WHERE conrelid = '${table}'::regclass
    `);
    console.log('Constraints:', constraints.rows);
    const data = await pool.query(`SELECT * FROM ${table}`);
    console.log('Data:', data.rows);
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}
check();
