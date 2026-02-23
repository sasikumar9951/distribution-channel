const { Pool } = require("pg");
const fs = require("node:fs");
const path = require("node:path");
require("dotenv").config();

async function runMigration() {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });

  try {
    const migrationsDir = path.join(__dirname, "db_migrations");
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith(".sql"))
      .sort((a, b) => a.localeCompare(b));

    for (const file of files) {
      const migrationPath = path.join(migrationsDir, file);
      const migrationSQL = fs.readFileSync(migrationPath, "utf-8");
      console.log(`Running migration: ${file}`);
      await pool.query(migrationSQL);
      console.log(`✅ ${file} applied`);
    }
    console.log("✅ All migrations applied successfully!");
  } catch (err) {
    console.error("❌ Migration failed:", err.message);
  } finally {
    await pool.end();
  }
}

runMigration();
