import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function checkUnit() {
  try {
    const res = await pool.query(`
      SELECT name FROM unit_list WHERE name ILIKE '%PASUPATI%'
    `);
    console.log('--- Unit Results for PASUPATI ---');
    console.log(res.rows);

    const allUnits = await pool.query(`SELECT name FROM unit_list LIMIT 10`);
    console.log('\n--- First 10 Units ---');
    console.log(allUnits.rows.map(r => r.name));

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

checkUnit();
