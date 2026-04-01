import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkSampoorna() {
  try {
    const res = await pool.query(`
      SELECT DISTINCT items
      FROM freight_list 
      WHERE "toParty" ILIKE '%SAMPOORNA%'
    `);
    console.log('--- Items for Sampoorna in DB ---');
    console.log(res.rows.map(r => r.items));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkSampoorna();
