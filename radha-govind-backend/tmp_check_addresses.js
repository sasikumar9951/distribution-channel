import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkData() {
  try {
    const client = await pool.connect();
    console.log("--- UNIT LIST ---");
    const units = await client.query("SELECT name, address, foreign_port FROM unit_list LIMIT 5");
    console.log(JSON.stringify(units.rows, null, 2));

    console.log("\n--- FREIGHT LIST ---");
    const freight = await client.query('SELECT "fromParty", "toParty" FROM freight_list LIMIT 10');
    console.log(JSON.stringify(freight.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkData();
