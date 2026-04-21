import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    const res = await pool.query('SELECT "fromParty", length("fromParty") as len FROM freight_list WHERE "fromParty" ILIKE \'%Mittal Soya Protein%\' GROUP BY "fromParty"');
    console.log(JSON.stringify(res.rows, null, 2));
    
    const res2 = await pool.query('SELECT "fromParty", length("fromParty") as len FROM freight_list WHERE "fromParty" ILIKE \'%GOYAL PROTEINS%\' GROUP BY "fromParty"');
    console.log(JSON.stringify(res2.rows, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

run();
