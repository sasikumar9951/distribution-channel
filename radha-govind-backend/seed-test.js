import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require" });

async function seed() {
  const client = await pool.connect();
  try {
    // 1. Add a product with price
    await client.query("INSERT INTO products (name, price) VALUES ('Test Steel', 45000) ON CONFLICT (name) DO UPDATE SET price = 45000");
    
    // 2. Add a party in Salem
    await client.query("INSERT INTO party_list (pname, city, state) VALUES ('Sampoorna Salem', 'Salem', 'Tamil Nadu') ON CONFLICT DO NOTHING");
    
    // 3. Add a freight record for Salem
    await client.query(`
      INSERT INTO freight_list ("fDate", "fromParty", "toParty", "transportName", items, pmt, distance)
      VALUES (NOW(), 'Plant A', 'Sampoorna Salem', 'Transporter X', 'Test Steel', 1200, 350)
    `);
    
    console.log("Seed data added.");
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
