import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function findDest() {
  try {
    const client = await pool.connect();
    // Use ILIKE to be safe
    const res = await client.query('SELECT "toParty" FROM freight_list WHERE "fromParty" ILIKE \'%SAI AGRO FOOD PRODUCT MANDSAUR%\' AND "toParty" IS NOT NULL LIMIT 1');
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

findDest();
