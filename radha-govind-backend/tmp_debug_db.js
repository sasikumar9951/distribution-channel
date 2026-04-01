import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    console.log("Checking columns of freight_list...");
    const res = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'freight_list'");
    console.log("Columns:", res.rows.map(r => r.column_name));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

run();
