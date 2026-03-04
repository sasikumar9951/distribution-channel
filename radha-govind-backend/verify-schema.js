#!/usr/bin/env node

import dotenv from "dotenv";
dotenv.config();

import pg from "pg";
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const client = await pool.connect();
try {
  console.log("\n📊 Products Table Schema:");
  const result = await client.query(
    `SELECT column_name, data_type 
     FROM information_schema.columns 
     WHERE table_name='products' 
     ORDER BY ordinal_position`
  );
  console.table(result.rows);
} catch (err) {
  console.error("❌ Error:", err.message);
} finally {
  client.release();
  await pool.end();
}
