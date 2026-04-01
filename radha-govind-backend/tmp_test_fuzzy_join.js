import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function testFuzzyJoin() {
  // Test case: matching "PIONEER INDUSTRIES PRIVATE LTD" with "PIONEER PATHANKOT PB"
  // Wait, "PIONEER PATHANKOT PB" still doesn't match "PIONEER INDUSTRIES" even after stripping PVT LTD.
  // But maybe there's a record that DOES match if we strip suffixes.
  
  const query = `
    SELECT 
      f."fromParty",
      u.name as unit_name,
      u.address as unit_address
    FROM (SELECT 'PIONEER INDUSTRIES PRIVATE LTD' as "fromParty") f
    LEFT JOIN unit_list u ON (
      TRIM(regexp_replace(f."fromParty", '(?i)\\s+(PRIVATE LTD|PVT LTD|LIMITED|LTD|CO|CORP|INC)\\.?$', '', 'g')) ILIKE '%' || TRIM(regexp_replace(u.name, '(?i)\\s+(PRIVATE LTD|PVT LTD|LIMITED|LTD|CO|CORP|INC)\\.?$', '', 'g')) || '%'
      OR TRIM(regexp_replace(u.name, '(?i)\\s+(PRIVATE LTD|PVT LTD|LIMITED|LTD|CO|CORP|INC)\\.?$', '', 'g')) ILIKE '%' || TRIM(regexp_replace(f."fromParty", '(?i)\\s+(PRIVATE LTD|PVT LTD|LIMITED|LTD|CO|CORP|INC)\\.?$', '', 'g')) || '%'
    )
    LIMIT 5
  `;
  try {
    const client = await pool.connect();
    const res = await client.query(query);
    console.log("Fuzzy Join Test results:");
    console.log(JSON.stringify(res.rows, null, 2));
    client.release();
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

testFuzzyJoin();
