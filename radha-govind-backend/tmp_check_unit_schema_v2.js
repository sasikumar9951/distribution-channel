import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkSchema() {
  try {
    const tables = ['unit_list', 'unit_handlers', 'main_party', 'products'];
    const results = {};
    for (const table of tables) {
      try {
        const res = await pool.query(`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = $1`, [table]);
        results[table] = res.rows;
      } catch (e) {
        results[table] = `Error: ${e.message}`;
      }
    }
    console.log(JSON.stringify(results, null, 2));
  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkSchema();
