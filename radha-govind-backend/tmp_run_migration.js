import fs from "node:fs";
import path from "node:path";
import pg from "pg";
const { Pool } = pkg; // Using pkg for pg if needed
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import pg correctly for ESM
import pkg from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const migrationFile = path.join(__dirname, "db_migrations", "2026-04-01_fix_global_settings_schema.sql");

async function run() {
  try {
    const client = await pool.connect();
    const sql = fs.readFileSync(migrationFile, "utf-8");

    console.log(`\nRunning migration: ${migrationFile}`);
    await client.query(sql);
    console.log(`✅ Migration completed successfully`);

    client.release();
    process.exit(0);
  } catch (err) {
    console.error("Migration runner error:", err);
    process.exit(1);
  }
}

run();
