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
    const partyName = 'PIONEER INDUSTRIES PRIVATE LTD';
    const query = `
        SELECT f."fromParty", pl.city as from_city, pl.state as from_state
        FROM freight_list f
        LEFT JOIN party_list pl ON TRIM(pl.pname) ILIKE TRIM(f."fromParty")
        WHERE f."fromParty" ILIKE $1 
        LIMIT 5
    `;
    const res = await pool.query(query, [`%${partyName}%`]);
    console.log("Join Results for PIONEER:", JSON.stringify(res.rows, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

run();
