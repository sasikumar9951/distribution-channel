import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function findPioneer() {
  try {
    const client = await pool.connect();
    console.log("Searching for 'PIONEER' in all likely tables:");
    
    console.log("\n--- freight_list (distinct fromParty) ---");
    const fRes = await client.query("SELECT DISTINCT \"fromParty\" FROM freight_list WHERE \"fromParty\" ILIKE '%PIONEER%'");
    console.log(JSON.stringify(fRes.rows, null, 2));

    console.log("\n--- main_party_list ---");
    const pRes = await client.query("SELECT bname, city, state, address FROM main_party_list WHERE bname ILIKE '%PIONEER%'");
    console.log(JSON.stringify(pRes.rows, null, 2));

    console.log("\n--- unit_list ---");
    const uRes = await client.query("SELECT name, address FROM unit_list WHERE name ILIKE '%PIONEER%'");
    console.log(JSON.stringify(uRes.rows, null, 2));

    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

findPioneer();
