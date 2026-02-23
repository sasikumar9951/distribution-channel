require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

(async () => {
  try {
    const result = await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name='transport_list' ORDER BY ordinal_position"
    );
    console.log("transport_list columns:");
    result.rows.forEach((row) => console.log("  -", row.column_name));
    await pool.end();
  } catch (err) {
    console.error(err.message);
    await pool.end();
  }
})();
