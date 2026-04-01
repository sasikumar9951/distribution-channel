import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkColumns() {
  try {
    const res = await pool.query(`
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = 'unit_list' 
        AND table_schema = 'public'
    `);
    console.log('--- Columns in unit_list ---');
    console.log(JSON.stringify(res.rows.map(r => r.column_name), null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkColumns();
