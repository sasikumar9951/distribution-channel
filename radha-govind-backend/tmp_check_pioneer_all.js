import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkPioneerExact() {
  try {
    const client = await pool.connect();
    console.log("Checking all variations of 'fromParty' that contain Pioneer:");
    const res = await client.query("SELECT DISTINCT \"fromParty\", length(\"fromParty\") as len FROM freight_list WHERE \"fromParty\" ILIKE '%Pioneer%'");
    console.log(JSON.stringify(res.rows, null, 2));
    
    console.log("Checking some actual records to see if names vary slightly:");
    const res2 = await client.query("SELECT id, \"fromParty\", \"fDate\" FROM freight_list WHERE \"fromParty\" ILIKE '%Pioneer%' ORDER BY \"fDate\" DESC LIMIT 10");
    console.log(JSON.stringify(res2.rows, null, 2));
    
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkPioneerExact();
