import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require'
});

const products = [
  'BAJRA',
  'Broken Rice',
  'Copper Sulphate',
  'Corn DDGS',
  'Crude RB Oil',
  'DORB',
  'Enzymes',
  'GN doc',
  'Herbal items (Moringa, Tulsi)',
  'MAIZE GLUTEN',
  'MBM',
  'MDOC (DEOILED CORN DDGS)',
  'Maize',
  'Molasses',
  'NEEM',
  'Other',
  'Rapeseed Meal',
  'Rice DDGS',
  'Rice Gluten',
  'SHEA DOC',
  'Soy Doc',
  'Soya husk',
  'YEAST'
];

async function seed() {
  const client = await pool.connect();
  try {
    for (const p of products) {
      // Use ON CONFLICT if the table has a unique constraint on 'name'
      // Otherwise, we can just check if it exists first
      const check = await client.query('SELECT id FROM products WHERE name = $1', [p]);
      if (check.rows.length === 0) {
        await client.query('INSERT INTO products (name, status) VALUES ($1, $2)', [p, 'Active']);
        console.log(`✅ Added: ${p}`);
      } else {
        console.log(`⏩ Skipped (already exists): ${p}`);
      }
    }
  } catch (err) {
    console.error('❌ Error during seeding:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
