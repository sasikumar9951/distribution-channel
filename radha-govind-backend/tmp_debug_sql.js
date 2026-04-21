import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
import fs from 'fs';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  const product = 'Soy Doc';
  const destination = 'INDIAN PORT';
  const addrParts = (destination || "").split(',').map(p => p.trim());
  const coreName = (addrParts[0] || "").replace(/pvt ltd|private limited|ltd|limited|co|corp|inc/gi, "").trim();
  const namePattern = coreName.split(' ').filter(w => w.length >= 2).slice(0, 2).join('%') || coreName;
  const searchableParts = addrParts.slice(1).map(p => `%${p}%`);

  const sourcingQ = `
    SELECT DISTINCT ON (f."fromParty")
      f."fromParty" as name,
      f."fDate",
      f."toParty"
    FROM freight_list f
    JOIN products p ON (f.items ILIKE '%' || p.name || '%' OR p.name ILIKE '%' || f.items || '%')
    WHERE p.name = $1
      AND (
        f."toParty" ILIKE $2
        OR f."toParty" ILIKE ANY($3::text[])
      )
    ORDER BY f."fromParty", f."fDate" DESC
  `;

  try {
    const res = await pool.query(sourcingQ, [product, `%${namePattern}%`, searchableParts]);
    const names = res.rows.map(r => r.name);
    const counts = {};
    names.forEach(n => { counts[n] = (counts[n] || 0) + 1; });

    const output = `Total unique manufacturers returned by SQL: ${res.rows.length}\n` + 
                   `Duplicate counts in SQL result:\n` + 
                   JSON.stringify(counts, null, 2) + `\n\n` + 
                   `Rows for Mittal Soya:\n` + 
                   JSON.stringify(res.rows.filter(r => r.name.includes('Mittal Soya')), null, 2);
    
    fs.writeFileSync('tmp_sql_output.txt', output);
    console.log('Results written to tmp_sql_output.txt');

  } catch (err) {
    console.error(err);
  } finally {
    await pool.end();
  }
}

run();
