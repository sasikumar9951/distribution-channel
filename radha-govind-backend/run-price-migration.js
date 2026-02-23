#!/usr/bin/env node

require("dotenv").config();
const { Pool } = require("pg");
const fs = require("node:fs");
const path = require("node:path");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function runMigration() {
  const client = await pool.connect();
  try {
    console.log("📦 Running migration: 2025-12-08_add_price_column.sql");

    const migrationPath = path.join(
      __dirname,
      "db_migrations",
      "2025-12-08_add_price_column.sql"
    );
    const migrationSQL = fs.readFileSync(migrationPath, "utf8");

    await client.query(migrationSQL);

    console.log("✅ Migration completed successfully!");
    console.log("📊 Price column added to products table");
  } catch (err) {
    console.error("❌ Migration failed:", err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration();
