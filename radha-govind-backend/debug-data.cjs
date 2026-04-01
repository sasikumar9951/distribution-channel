const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require'
});

async function run() {
  try {
    console.log('--- Sampoorna related data in freight_list ---');
    const res = await pool.query("SELECT DISTINCT \"toParty\", items FROM freight_list WHERE \"toParty\" ILIKE '%Sampoorna%' OR items ILIKE '%Rice DDGS%' LIMIT 100");
    console.log(JSON.stringify(res.rows, null, 2));

    console.log('--- Sample data from party_list ---');
    const parties = await pool.query("SELECT pname, city, state FROM party_list WHERE pname ILIKE '%Sampoorna%' OR city ILIKE '%Phagwara%' LIMIT 10");
    console.log(JSON.stringify(parties.rows, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    pool.end();
  }
}
run();
