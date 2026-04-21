import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkPioneer() {
  try {
    const client = await pool.connect();
    console.log("Checking exact 'fromParty' strings for Pioneer:");
    const res = await client.query("SELECT DISTINCT \"fromParty\", length(\"fromParty\") as len FROM freight_list WHERE \"fromParty\" ILIKE '%Pioneer%'");
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkPioneer();
