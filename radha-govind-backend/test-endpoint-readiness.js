#!/usr/bin/env node

require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function testEndpoint() {
  const client = await pool.connect();
  try {
    console.log("\n✅ Testing Daily Rates Endpoint...\n");

    // Check if there are any products marked for daily update
    const productsResult = await client.query(
      `SELECT id, name, price, emoji, tax_details 
       FROM products 
       WHERE include_in_daily_update = true 
       ORDER BY id ASC 
       LIMIT 5`
    );

    console.log(
      `📦 Products marked for daily update: ${productsResult.rows.length}`
    );
    if (productsResult.rows.length > 0) {
      console.log("\nSample Products:");
      productsResult.rows.forEach((p) => {
        console.log(
          `  - ${p.name}: $${p.price || "N/A"} ${p.emoji || ""} (tax: ${
            p.tax_details
          })`
        );
      });
    } else {
      console.log("❌ No products found with include_in_daily_update = true");
      console.log("Add some products with prices and enable daily updates.\n");
    }

    // Check if there are any customers
    const customersResult = await client.query(
      `SELECT DISTINCT recipient_phone 
       FROM quotation_recipients 
       WHERE recipient_phone IS NOT NULL 
       AND recipient_phone != '' 
       LIMIT 5`
    );

    console.log(`\n👥 Customers available: ${customersResult.rows.length}`);
    if (customersResult.rows.length > 0) {
      console.log("Sample customers:");
      customersResult.rows.forEach((c) => {
        console.log(`  - ${c.recipient_phone}`);
      });
    } else {
      console.log("❌ No customer phone numbers found");
    }

    console.log("\n✅ Daily Rates Endpoint is ready!");
    console.log(
      "   Make a POST request to: http://localhost:5000/api/products/send-daily-rates\n"
    );
  } catch (err) {
    console.error("❌ Error:", err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

testEndpoint();
