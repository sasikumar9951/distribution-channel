import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: "postgresql://neondb_owner:npg_SVcmhCUk9Q1P@ep-frosty-cell-adqn7izz-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
});

async function testQuery() {
  const productDataId = 20; // Rice DDGS
  const product = 'Rice DDGS';
  const namePattern = 'SAMPOORNA%FEEDS';
  const searchableParts = ['%Phagwara%', '%Punjab%', '%India%'];
  const destination = 'Sampoorna Feeds Pvt Ltd., Phagwara, Punjab, India';

  const sourcingQ = `
    WITH latest_prices AS (
      SELECT DISTINCT ON (unit_id, product_id) unit_id, price, created_at
      FROM product_prices
      WHERE product_id = $1
      ORDER BY unit_id, product_id, created_at DESC
    ),
    origin_metrics AS (
      SELECT 
        f."fromParty" as name,
        u.unit_name as origin,
        f.pmt as road_freight_pmt,
        COALESCE(u.ocean_freight, 0) as ocean_freight_usd,
        COALESCE(u.cha_charges, 0) as cha_charges_unit,
        COALESCE(lp.price, p.price) as ex_price,
        f.distance,
        f."fDate",
        f."toParty",
        p.grade as product_grade,
        u.id as unit_id,
        u.foreign_port
      FROM freight_list f
      JOIN products p ON p.name = f.items
      JOIN unit_list u ON TRIM(u.name) ILIKE TRIM(f."fromParty")
      LEFT JOIN latest_prices lp ON lp.unit_id = u.id
      WHERE f.items = $2
    )
    SELECT * FROM origin_metrics
    WHERE (
      "toParty" ILIKE $3 
      OR "toParty" ILIKE ANY($4::text[])
      OR $5 ILIKE '%' || "toParty" || '%'
    )
  `;

  try {
    const res = await pool.query(sourcingQ, [
      productDataId,
      product,
      `%${namePattern}%`,
      searchableParts,
      destination
    ]);
    console.log('Query successful, rows:', res.rows.length);
  } catch (err) {
    console.error('QUERY FAILED:', err);
  } finally {
    await pool.end();
  }
}

testQuery();
