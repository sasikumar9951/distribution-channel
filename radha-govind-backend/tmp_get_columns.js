import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function getSchema() {
  const tables = ['unit_list', 'freight_list', 'party_list'];
  try {
    const client = await pool.connect();
    for (const table of tables) {
      console.log(`\n--- ${table} columns ---`);
      const res = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = $1
      `, [table]);
      console.log(res.rows.map(r => r.column_name).join(', '));
    }
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

getSchema();
