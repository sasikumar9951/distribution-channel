import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function findTestCase() {
  try {
    const client = await pool.connect();
    // Find a case where fromParty and items have duplicates and there is a toParty
    const res = await client.query(`
      SELECT f1."fromParty", f1.items, f1."toParty", COUNT(*)
      FROM freight_list f1
      GROUP BY f1."fromParty", f1.items, f1."toParty"
      HAVING COUNT(*) > 1
      LIMIT 1
    `);
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

findTestCase();
