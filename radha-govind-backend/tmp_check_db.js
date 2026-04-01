import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkData() {
  try {
    const res = await pool.query(`
      SELECT items, "fromParty", "toParty", COUNT(*) 
      FROM freight_list 
      WHERE items ILIKE '%Rice DDGS%' 
      GROUP BY items, "fromParty", "toParty" 
      LIMIT 10
    `);
    console.log('--- Freight List Samples ---');
    console.log(JSON.stringify(res.rows, null, 2));

    const units = await pool.query('SELECT name FROM unit_list LIMIT 5');
    console.log('\n--- Unit List Samples ---');
    console.log(JSON.stringify(units.rows, null, 2));

    const products = await pool.query('SELECT name, grade FROM products WHERE name ILIKE \'%Rice DDGS%\'');
    console.log('\n--- Products Samples ---');
    console.log(JSON.stringify(products.rows, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkData();
