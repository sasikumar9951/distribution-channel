import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkSpaces() {
  try {
    const res = await pool.query(`
      SELECT items, LENGTH(items) as ilen, "toParty", LENGTH("toParty") as plen
      FROM freight_list 
      WHERE "toParty" ILIKE '%SAMPOORNA%' 
      AND items ILIKE '%Rice DDGS%'
      LIMIT 1
    `);
    console.log('--- Spaces Check ---');
    if (res.rows.length === 0) {
        console.log('No records found even with ILIKE!');
    } else {
        const row = res.rows[0];
        console.log(`Item: [${row.items}] (len: ${row.ilen})`);
        console.log(`ToParty: [${row.toParty}] (len: ${row.plen})`);
    }

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkSpaces();
