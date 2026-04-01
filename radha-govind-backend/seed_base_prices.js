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
    console.log('Seeding base prices in products table...');
    
    // Fetch all products
    const res = await pool.query("SELECT id, name FROM products");
    const products = res.rows;
    
    console.log(`Found ${products.length} products. Updating prices...`);
    
    for (const product of products) {
      // Dummy base price between 15,000 and 45,000
      const dummyPrice = Math.floor(Math.random() * 30000) + 15000;
      await pool.query(
        "UPDATE products SET price = $1, price_given_by = $2 WHERE id = $3",
        [dummyPrice, 'System Dummy', product.id]
      );
      console.log(`Updated ${product.name} with price ₹${dummyPrice}`);
    }
    
    console.log('Base price seeding complete.');
    
  } catch (err) {
    console.error('Error seeding base prices:', err);
  } finally {
    await pool.end();
  }
}

run();
