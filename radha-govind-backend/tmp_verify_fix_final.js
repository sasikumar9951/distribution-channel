import axios from 'axios';
import pkg from 'pg';
const { Pool } = pkg;
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function verifyFix() {
  const baseUrl = 'http://127.0.0.1:5001';
  const product = 'Rice DDGS';
  const destination = 'SAMPOORNA FEEDS PRIVATE LIMITED';
  const manufacturer = 'PIONEER INDUSTRIES PRIVATE LTD';
  
  try {
    console.log("--- STARTING VERIFICATION ---");
    
    // 1. Check DB for how many records exist
    let client;
    try {
      console.log("Connecting to DB...");
      client = await pool.connect();
      console.log("Connected to DB successfully.");
    } catch (dbErr) {
      console.error("DB Connection failed:", dbErr.message);
      return;
    }
    
    let dbCount = 0;
    try {
      console.log(`Querying DB for: ${manufacturer}, ${product}, ${destination}`);
      const dbRes = await client.query("SELECT COUNT(*) FROM freight_list WHERE \"fromParty\" ILIKE $1 AND items ILIKE $2 AND \"toParty\" ILIKE $3", [`%${manufacturer}%`, `%${product}%`, `%${destination}%`]);
      dbCount = parseInt(dbRes.rows[0].count);
      console.log(`DB has ${dbCount} records for ${manufacturer} with ${product} going to ${destination}.`);
    } catch (queryErr) {
      console.error("DB Query failed:", queryErr.message);
      return;
    }
    
    if (dbCount <= 1) {
      console.log("Not enough records in DB to test deduplication. Please ensure there are multiple records for the same manufacturer.");
      // We'll proceed anyway to see if the API at least returns what's there.
    }

    // 2. Call Suggestions API
    const url = `${baseUrl}/api/freight/suggestions?product=${encodeURIComponent(product)}&destination=${encodeURIComponent(destination)}`;
    console.log(`Calling API: ${url}`);
    
    const res = await axios.get(url);
    const data = res.data;
    
    const allResults = [...(data.matched || []), ...(data.similar || [])];
    console.log(`API returned ${allResults.length} total results (matched + similar).`);
    
    // 3. Check for duplicates
    const names = allResults.map(r => r.name);
    const uniqueNames = new Set(names.map(n => n.trim().toLowerCase()));
    
    console.log(`Unique manufacturer names in response: ${uniqueNames.size}`);
    
    if (allResults.length === uniqueNames.size) {
      console.log("SUCCESS: No duplicate manufacturers found in the response.");
      
      // 4. Verify it's the LATEST record (if possible)
      const pioneer = allResults.find(r => r.name.toLowerCase().includes('pioneer'));
      if (pioneer) {
          console.log("Latest Pioneer record in response:");
          console.log(`- Name: ${pioneer.name}`);
          console.log(`- Last quoted: ${pioneer.info.split('Last quoted: ')[1]}`);
          console.log(`- Delivered Price: ${pioneer.deliveredPrice}`);
      }
    } else {
      console.log("FAILURE: Duplicate manufacturers still present in response!");
      const counts = {};
      names.forEach(n => { 
          const k = n.trim().toLowerCase();
          counts[k] = (counts[k] || 0) + 1; 
      });
      Object.keys(counts).forEach(k => {
        if (counts[k] > 1) console.log(`  - ${k}: ${counts[k]} times`);
      });
    }

    client.release();
  } catch (err) {
    console.error("Verification failed:", err.message);
    if (err.response) {
      console.error("Response data:", err.response.data);
    }
  } finally {
    await pool.end();
  }
}

verifyFix();
