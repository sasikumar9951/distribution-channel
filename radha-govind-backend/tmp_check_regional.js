import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function dumpParties() {
  try {
    const res = await pool.query(`SELECT DISTINCT "toParty" FROM freight_list LIMIT 100`);
    console.log('--- ALL toParty Names (Subset) ---');
    console.log(res.rows.map(r => r.toParty));

    const total = await pool.query(`SELECT COUNT(*) FROM freight_list`);
    console.log('\nTotal Records:', total.rows[0].count);

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

dumpParties();
