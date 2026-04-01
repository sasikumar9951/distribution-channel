import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function getColumns() {
  try {
    const client = await pool.connect();
    const res = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'main_party_list'");
    console.log(res.rows.map(r => r.column_name));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

getColumns();
