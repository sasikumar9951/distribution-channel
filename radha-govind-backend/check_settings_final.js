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
    console.log("--- TABLE CHECK ---");
    const res = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    res.rows.forEach(r => console.log("TABLE: " + r.table_name));

    console.log("--- COLUMNS CHECK ---");
    const columns = await pool.query("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'global_settings' ORDER BY ordinal_position");
    columns.rows.forEach(c => console.log("COLUMN: " + c.column_name + " (" + c.data_type + ")"));

    console.log("--- CONSTRAINTS CHECK ---");
    const constraints = await pool.query(`
      SELECT conname, contype 
      FROM pg_constraint 
      WHERE conrelid = 'global_settings'::regclass
    `);
    constraints.rows.forEach(con => console.log("CONSTRAINT: " + con.conname + " type " + con.contype));

    console.log("--- DATA CHECK ---");
    const data = await pool.query("SELECT * FROM global_settings LIMIT 5");
    console.log("ROW_COUNT: " + data.rows.length);
    data.rows.forEach(row => console.log("KEY: " + row.key + " VAL_TYPE: " + typeof row.value));

  } catch (err) {
    console.error("ERROR: " + err.message);
  } finally {
    await pool.end();
  }
}

checkSchema();
