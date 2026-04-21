import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function findDupes() {
  try {
    const client = await pool.connect();
    console.log("Finding manufacturer/product pairs with multiple records in DB:");
    const res = await client.query(`
      SELECT "fromParty", items, COUNT(*) 
      FROM freight_list 
      GROUP BY "fromParty", items 
      HAVING COUNT(*) > 1 
      ORDER BY COUNT(*) DESC 
      LIMIT 10
    `);
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

findDupes();
