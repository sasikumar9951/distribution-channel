import dotenv from "dotenv";
dotenv.config();
import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function checkSchema() {
  try {
    const res = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    console.log("ALL_TABLES:", JSON.stringify(res.rows.map(r => r.table_name)));

    const columns = await pool.query("SELECT table_name, column_name, data_type FROM information_schema.columns WHERE table_name = 'global_settings'");
    console.log("SETTINGS_COLUMNS:", JSON.stringify(columns.rows));

    try {
      const constraints = await pool.query(`
        SELECT conname, contype 
        FROM pg_constraint 
        WHERE conrelid = 'global_settings'::regclass
      `);
      console.log("SETTINGS_CONSTRAINTS:", JSON.stringify(constraints.rows));
    } catch (e) {
      console.log("SETTINGS_CONSTRAINTS_ERROR:", e.message);
    }

  } catch (err) {
    console.error("GLOBAL_ERROR:", err.message);
  } finally {
    await pool.end();
  }
}

checkSchema();
