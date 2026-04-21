import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkSchema() {
  try {
    const tables = ['unit_list', 'unit_handlers', 'main_party', 'products'];
    for (const table of tables) {
      try {
        const res = await pool.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1`, [table]);
        console.log(`--- Table: ${table} ---`);
        console.log(res.rows);
      } catch (e) {
        console.log(`Table ${table} not found or error.`);
      }
    }
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkSchema();
