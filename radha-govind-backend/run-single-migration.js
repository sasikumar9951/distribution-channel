import fs from "node:fs";
import path from "node:path";
import pg from "pg";
const { Pool } = pg;
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const migrationFile = path.join(__dirname, "db_migrations", "2026-03-30_fix_gaps.sql");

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
