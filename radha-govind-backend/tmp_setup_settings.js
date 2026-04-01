import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function setupSettings() {
  try {
    await pool.query('CREATE TABLE IF NOT EXISTS global_settings (key TEXT PRIMARY KEY, value JSONB)');
    console.log('Table global_settings created or exists');
    
    const initialLogistics = {
      usd_to_inr: 83.5,
      default_cha_fixed: 5000,
      default_cha_variable: 2.5
    };
    
    await pool.query(
      "INSERT INTO global_settings (key, value) VALUES ('logistics', $1) ON CONFLICT (key) DO NOTHING",
      [initialLogistics]
    );
    console.log('Initial settings seeded');

    // Also seed other items if needed
    const dropdowns = {
      businesstype: ["Manufacturer", "Trader", "Distributor", "Retailer"],
      msmestatus: ["Micro", "Small", "Medium", "Large"],
      items: ["Rice DDGS", "Corn DDGS", "Soybean DOC", "Maize"],
      desig: ["Manager", "Director", "Proprietor", "Purchase Head"]
    };

    for (const [key, value] of Object.entries(dropdowns)) {
        await pool.query(
          "INSERT INTO global_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING",
          [key, value]
        );
        console.log(`Seeded ${key}`);
    }

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

setupSettings();
