import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkPioneerHexAll() {
  try {
    const client = await pool.connect();
    console.log("Checking hex bytes for ALL Pioneer records:");
    const res = await client.query("SELECT encode(\"fromParty\"::bytea, 'hex') as hex, \"fromParty\", \"fDate\" FROM freight_list WHERE \"fromParty\" ILIKE '%Pioneer%' ORDER BY \"fDate\" DESC LIMIT 10");
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkPioneerHexAll();
