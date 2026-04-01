import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkPrices() {
  try {
    const res = await pool.query("SELECT * FROM product_prices LIMIT 5");
    console.log('--- Table: product_prices ---');
    console.log(JSON.stringify(res.rows, null, 2));

    const products = await pool.query("SELECT id, name FROM products WHERE name ILIKE '%Rice DDGS%'");
    console.log('\n--- Rice DDGS IDs ---');
    console.log(JSON.stringify(products.rows, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkPrices();
