import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
import fs from 'fs';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkBreakdownData() {
  try {
    const client = await pool.connect();
    console.log("Checking breakdown fields for recent freight records:");
    const res = await client.query(`
      SELECT "fromParty", "toParty", pmt, "itemsQty", basic_freight, variable_freight, adjustment, total_cost, distance 
      FROM freight_list 
      ORDER BY id DESC 
      LIMIT 10
    `);
    fs.writeFileSync('c:/Users/SASIKUMAR/Downloads/Radha-Govind-Distribution-main/Radha-Govind-Distribution/radha-govind-backend/results.json', JSON.stringify(res.rows, null, 2));
    console.log("Success: Results dumped to results.json");
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkBreakdownData();
