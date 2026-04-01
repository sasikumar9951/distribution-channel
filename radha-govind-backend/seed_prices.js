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
    const productsRes = await pool.query('SELECT id, name FROM products');
    const unitsRes = await pool.query('SELECT id, name FROM unit_list');
    
    console.log(`Found ${productsRes.rows.length} products and ${unitsRes.rows.length} units.`);
    
    const products = productsRes.rows;
    const units = unitsRes.rows;
    
    console.log('Fetching existing prices...');
    const existingRes = await pool.query('SELECT product_id, unit_id FROM product_prices');
    const existingSet = new Set(existingRes.rows.map(r => `${r.product_id}-${r.unit_id}`));
    console.log(`Found ${existingRes.rows.length} existing price records.`);

    let toInsert = [];
    for (const p of products) {
      for (const u of units) {
        if (!existingSet.has(`${p.id}-${u.id}`)) {
          // Dummy price between 10,000 and 30,000
          const dummyPrice = Math.floor(Math.random() * 20000) + 10000;
          toInsert.push([p.id, u.id, dummyPrice, 'System Dummy', new Date()]);
        }
      }
    }

    if (toInsert.length === 0) {
      console.log('No new prices to insert.');
      return;
    }

    console.log(`Inserting ${toInsert.length} dummy prices...`);
    
    // Batch insert
    for (let i = 0; i < toInsert.length; i += 500) {
      const batch = toInsert.slice(i, i + 500);
      const valuesStr = batch.map((_, idx) => `($${idx * 5 + 1}, $${idx * 5 + 2}, $${idx * 5 + 3}, $${idx * 5 + 4}, $${idx * 5 + 5})`).join(', ');
      const query = `INSERT INTO product_prices (product_id, unit_id, price, price_given_by, created_at) VALUES ${valuesStr}`;
      const flattened = batch.flat();
      await pool.query(query, flattened);
      console.log(`Inserted batch ${i / 500 + 1}`);
    }

    console.log('Seeding complete.');
  } catch (err) {
    console.error('Error during seeding:', err);
  } finally {
    await pool.end();
  }
}

run();
