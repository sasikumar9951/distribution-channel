import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkPioneerHex() {
  try {
    const client = await pool.connect();
    console.log("Checking exact bytes for 'fromParty' containing Pioneer:");
    const res = await client.query(`
      SELECT 
        "fromParty", 
        encode("fromParty"::bytea, 'hex') as hex,
        length("fromParty") as len,
        COUNT(*) 
      FROM freight_list 
      WHERE "fromParty" ILIKE '%Pioneer%' 
      GROUP BY "fromParty"
    `);
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkPioneerHex();
