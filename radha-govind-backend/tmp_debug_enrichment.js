import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function testJoin() {
  const query = `
    SELECT 
      f."fromParty",
      u.unit_name,
      u.address as unit_address,
      op.city as origin_city,
      op.state as origin_state
    FROM freight_list f
    LEFT JOIN unit_list u ON (
      TRIM(u.name) ILIKE '%' || TRIM(f."fromParty") || '%'
      OR TRIM(f."fromParty") ILIKE '%' || TRIM(u.name) || '%'
    )
    LEFT JOIN main_party_list op ON (
      TRIM(op.bname) ILIKE '%' || TRIM(f."fromParty") || '%'
      OR TRIM(f."fromParty") ILIKE '%' || TRIM(op.bname) || '%'
    )
    WHERE f."fromParty" ILIKE '%PIONEER INDUSTRIES%'
    LIMIT 1
  `;
  try {
    const client = await pool.connect();
    const res = await client.query(query);
    console.log("Join test for PIONEER INDUSTRIES:");
    console.log(JSON.stringify(res.rows, null, 2));
    
    if (res.rows.length > 0) {
      const r = res.rows[0];
      let origin_raw = r.unit_address || r.unit_name || r.fromParty;
      let originAddress = origin_raw;
      const partyContext = [r.origin_city, r.origin_state].filter(Boolean).join(', ');
      
      if (partyContext && !originAddress.toLowerCase().includes((r.origin_city || "").toLowerCase())) {
        originAddress = `${originAddress}, ${partyContext}`;
      }
      console.log("Enriched Address result:", originAddress);
    }
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

testJoin();
