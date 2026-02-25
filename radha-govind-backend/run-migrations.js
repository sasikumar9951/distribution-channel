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

const migrationsDir = path.join(__dirname, "db_migrations");

try {
  const client = await pool.connect();

  // Get all .sql files sorted by name (date-based naming ensures order)
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));

  console.log(`Found ${files.length} migration files`);

  for (const file of files) {
    const filePath = path.join(migrationsDir, file);
    const sql = fs.readFileSync(filePath, "utf-8");

    try {
      console.log(`\nRunning migration: ${file}`);
      await client.query(sql);
      console.log(`✅ ${file} completed successfully`);
    } catch (err) {
      console.error(`❌ Error in ${file}:`, err.message);
      // Continue with next migration even if one fails
    }
  }

  client.release();
  console.log("\n✅ All migrations completed");
  process.exit(0);
} catch (err) {
  console.error("Migration runner error:", err);
  process.exit(1);
}
