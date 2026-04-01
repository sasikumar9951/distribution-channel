import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: 'postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require' });
async function test() {
  try {
    const res = await pool.query("SELECT * FROM freight_list LIMIT 1");
    console.log("COLUMNS:", Object.keys(res.rows[0]));
  } catch (e) {
    console.error(e);
  } finally {
    await pool.end();
  }
}
test();
