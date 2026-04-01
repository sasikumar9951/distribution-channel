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
    const res = await client.query("SELECT bname, city, state, address FROM main_party_list WHERE bname ILIKE '%PIONEER%'");
    console.log("Pioneer results in main_party_list:");
    console.log(JSON.stringify(res.rows, null, 2));
    
    const res2 = await client.query("SELECT DISTINCT \"fromParty\" FROM freight_list WHERE \"fromParty\" ILIKE '%PIONEER%'");
    console.log("Pioneer results in freight_list:");
    console.log(JSON.stringify(res2.rows, null, 2));

    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

findPioneer();
