#!/usr/bin/env node

import dotenv from "dotenv";
dotenv.config();

import pg from "pg";
const { Pool } = pg;
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const client = await pool.connect();
try {
  console.log(
    "📦 Running migration: 2025-12-09_add_product_id_to_quotations.sql"
  );

  const migrationPath = path.join(
    __dirname,
    "db_migrations",
    "2025-12-09_add_product_id_to_quotations.sql"
  );
  const migrationSQL = fs.readFileSync(migrationPath, "utf8");

  await client.query(migrationSQL);

  console.log("✅ Migration completed successfully!");
  console.log("📊 product_id column added to quotations table");
} catch (err) {
  console.error("❌ Migration failed:", err.message);
  process.exit(1);
} finally {
  client.release();
  await pool.end();
}
