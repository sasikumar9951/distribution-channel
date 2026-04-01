import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkColumns() {
  try {
    const res = await pool.query("SELECT * FROM product_prices LIMIT 0");
    console.log('--- Columns: product_prices ---');
    console.log(JSON.stringify(Object.keys(res.fields.reduce((acc, f) => { acc[f.name] = 1; return acc; }, {})), null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkColumns();
