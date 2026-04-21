import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

// Use the URL from .env which is already loaded
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL
});

async function test() {
  const client = await pool.connect();
  try {
    const res = await client.query(`
      SELECT 
        f."fromParty" as name,
        u.unit_name,
        u.state as unit_state,
        op.city as origin_city,
        op.state as origin_state
      FROM freight_list f
      LEFT JOIN unit_list u ON (TRIM(u.name) ILIKE '%' || TRIM(f."fromParty") || '%')
      LEFT JOIN main_party_list op ON (TRIM(op.bname) ILIKE '%' || TRIM(f."fromParty") || '%')
      LIMIT 10
    `);
    console.log(JSON.stringify(res.rows, null, 2));
    
    // Check if RADHA GOVIND exists at all in any table
    const checkUnits = await client.query("SELECT name FROM unit_list WHERE name ILIKE '%RADHA%'");
    console.log("RADHA in unit_list:", checkUnits.rows);
    
    const checkParty = await client.query("SELECT bname FROM main_party_list WHERE bname ILIKE '%RADHA%'");
    console.log("RADHA in main_party_list:", checkParty.rows);

  } finally {
    client.release();
    await pool.end();
  }
}

test();
