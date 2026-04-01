import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function getSchema() {
  try {
    const client = await pool.connect();
    const tables = ['unit_list', 'freight_list', 'products', 'party_list'];
    for (const table of tables) {
      console.log(`\n--- SCHEMA FOR ${table} ---`);
      const columns = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = '${table}'
      `);
      console.log(JSON.stringify(columns.rows, null, 2));
    }
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

getSchema();
