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
    const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'unit_list'");
    console.log('Columns in unit_list:');
    console.table(res.rows);
    
    const sample = await pool.query("SELECT id, name, town, foreign_port FROM unit_list LIMIT 5");
    console.log('Sample unit data:');
    console.table(sample.rows);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

run();
