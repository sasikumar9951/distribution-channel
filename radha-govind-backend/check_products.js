import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    const res = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'products'");
    console.log('Columns in products table:');
    console.table(res.rows);
    
    const countRes = await pool.query("SELECT count(*) FROM products");
    console.log(`Total products: ${countRes.rows[0].count}`);
    
    const sampleRes = await pool.query("SELECT id, name, price FROM products LIMIT 5");
    console.log('Sample data:');
    console.table(sampleRes.rows);
    
  } catch (err) {
    console.error('Error:', err);
  } finally {
    await pool.end();
  }
}

run();
