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
    const res = await client.query('SELECT "toParty" FROM freight_list WHERE "fromParty" = $1 LIMIT 1', ['SAI AGRO FOOD PRODUCT MANDSAUR']);
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

findDest();
