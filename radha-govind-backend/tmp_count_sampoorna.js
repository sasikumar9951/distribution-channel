import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkCount() {
  try {
    const res = await pool.query(`
      SELECT count(*) 
      FROM freight_list 
      WHERE items ILIKE '%Rice DDGS%' AND "toParty" ILIKE '%SAMPOORNA%'
    `);
    console.log('--- Rice DDGS Records for Sampoorna ---');
    console.log(res.rows[0].count);

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkCount();
