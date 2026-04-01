import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require" });

async function check() {
  const tablesRes = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
  const tables = tablesRes.rows.map(r => r.table_name);
  console.log("Tables:", tables.join(', '));
  process.exit(0);
}
check().catch(err => { console.error(err); process.exit(1); });
