import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkParties() {
  try {
    const client = await pool.connect();
    console.log("Checking for PIONEER INDUSTRIES in party_list:");
    const res = await client.query("SELECT name, city, state, address FROM party_list WHERE name ILIKE '%PIONEER INDUSTRIES%' LIMIT 5");
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkParties();
