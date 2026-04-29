import "dotenv/config";
import pg from "pg";
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });

// Indian state code → full name mapping
const STATE_MAP = {
  "AP": "Andhra Pradesh", "AR": "Arunachal Pradesh", "AS": "Assam",
  "BR": "Bihar", "CG": "Chhattisgarh", "GA": "Goa", "GJ": "Gujarat",
  "HR": "Haryana", "HP": "Himachal Pradesh", "JH": "Jharkhand",
  "JK": "Jammu & Kashmir", "KA": "Karnataka", "KL": "Kerala",
  "MP": "Madhya Pradesh", "MH": "Maharashtra", "MN": "Manipur",
  "ML": "Meghalaya", "MZ": "Mizoram", "NL": "Nagaland",
  "OD": "Odisha", "PB": "Punjab", "RJ": "Rajasthan",
  "SK": "Sikkim", "TN": "Tamil Nadu", "TS": "Telangana",
  "TR": "Tripura", "UK": "Uttarakhand", "UP": "Uttar Pradesh",
  "WB": "West Bengal", "DL": "Delhi", "GC": "Chhattisgarh",
  "CH": "Chandigarh", "TG": "Telangana",
};

// Extract state code from address text
function extractStateFromAddress(address) {
  if (!address) return null;
  const addr = address.toUpperCase();
  // Common patterns: "BIHAR", "MAHARASHTRA", "UTTAR PRADESH", etc.
  for (const [code, name] of Object.entries(STATE_MAP)) {
    if (addr.includes(name.toUpperCase())) return { code, name };
  }
  // Try finding state code at end of address near pincode
  const stateCodeMatch = addr.match(/,\s*([A-Z]{2})\s*[-–]?\s*\d{6}/);
  if (stateCodeMatch && STATE_MAP[stateCodeMatch[1]]) {
    return { code: stateCodeMatch[1], name: STATE_MAP[stateCodeMatch[1]] };
  }
  return null;
}

// Extract city from address (first part after commas, or district)
function extractCityFromAddress(address) {
  if (!address) return null;
  // Try "Dist: CITY" or "Dist- CITY" pattern
  const distMatch = address.match(/Dist[:\-.\s]+([A-Za-z\s]+?)[\s,]/i);
  if (distMatch) return distMatch[1].trim();
  // Try comma-separated parts — city is usually 2nd or 3rd token
  const parts = address.split(",").map(p => p.trim()).filter(p => p.length > 1);
  if (parts.length >= 2) {
    // Return the part that looks most like a city (not a plot number, not a state)
    for (const part of parts.slice(1)) {
      const clean = part.replace(/[-\d]/g, "").trim();
      if (clean.length >= 3 && !clean.match(/^(PLOT|SURVEY|GATE|KHASRA|ADDRESS|POST|VILLAGE)/i)) {
        return clean.split(/\s+/).slice(0, 2).join(" "); // Take first 2 words
      }
    }
  }
  return null;
}

// Extract city and state from unit name pattern: "COMPANY CITY STATE_CODE"
// Handles: "BHARAT BUXAR BR", "FRESH REF BY SAM SIR BENGALURU KA", "HYGENA NALAGARH SOLAN HP"
function extractFromUnitName(name) {
  if (!name) return { city: null, stateCode: null, stateName: null };
  
  const tokens = name.trim().split(/\s+/);
  
  // Find the rightmost 2-letter state code token
  let stateIdx = -1;
  for (let i = tokens.length - 1; i >= 1; i--) {
    const t = tokens[i].toUpperCase();
    if (STATE_MAP[t]) {
      stateIdx = i;
      break;
    }
  }
  
  if (stateIdx < 0) return { city: null, stateCode: null, stateName: null };
  
  const stateCode = tokens[stateIdx].toUpperCase();
  const stateName = STATE_MAP[stateCode];
  
  // City is the token immediately before the state code
  // For "BHARAT BUXAR BR" → city = "BUXAR"
  // For "FRESH REF BY SAM SIR BENGALURU KA" → city = "BENGALURU"
  // For "HYGENA NALAGARH SOLAN HP" → city = "SOLAN"
  let city = null;
  if (stateIdx >= 2) {
    const candidateCity = tokens[stateIdx - 1];
    // Skip noise words
    const skipWords = ["PENDING", "ADDRESS", "REF", "BY", "FROM", "-", "--"];
    if (!skipWords.includes(candidateCity.toUpperCase()) && candidateCity.length >= 2) {
      city = candidateCity.charAt(0).toUpperCase() + candidateCity.slice(1).toLowerCase();
    }
  }
  
  return { city, stateCode, stateName };
}

// ===== MAIN =====
const DRY_RUN = process.argv.includes("--dry-run");
console.log(`\n🏙️  UNIT CITY/STATE BACKFILL`);
console.log(`   Mode: ${DRY_RUN ? "DRY RUN" : "⚡ LIVE"}\n`);

const units = await pool.query(`SELECT id, name, address, city, state FROM unit_list ORDER BY id`);
console.log(`📋 Found ${units.rows.length} units\n`);

let updated = 0, skipped = 0, failed = 0;
const updates = [];

for (const unit of units.rows) {
  // Skip if already has city AND state
  if (unit.city && unit.state) { skipped++; continue; }

  // Strategy 1: Extract from unit name
  const fromName = extractFromUnitName(unit.name);
  
  // Strategy 2: Extract from address
  const fromAddr = extractStateFromAddress(unit.address);
  const cityFromAddr = extractCityFromAddress(unit.address);

  const finalState = fromName.stateName || (fromAddr ? fromAddr.name : null);
  const finalCity = fromName.city || cityFromAddr;

  if (finalCity || finalState) {
    const setClauses = [];
    const values = [];
    let idx = 1;

    if (finalCity && !unit.city) {
      setClauses.push(`city = $${idx++}`);
      values.push(finalCity);
    }
    if (finalState && !unit.state) {
      setClauses.push(`state = $${idx++}`);
      values.push(finalState);
    }

    if (setClauses.length > 0) {
      values.push(unit.id);
      if (!DRY_RUN) {
        await pool.query(`UPDATE unit_list SET ${setClauses.join(", ")} WHERE id = $${idx}`, values);
      }
      updated++;
      if (updated <= 20) {
        console.log(`  ✅ #${unit.id} ${unit.name}`);
        console.log(`     city: ${finalCity || "—"} | state: ${finalState || "—"}`);
      }
      updates.push({ id: unit.id, name: unit.name, city: finalCity, state: finalState });
    } else {
      skipped++;
    }
  } else {
    failed++;
    if (failed <= 10) {
      console.log(`  ❌ #${unit.id} ${unit.name} — could not extract city/state`);
    }
  }
}

console.log(`\n${"═".repeat(45)}`);
console.log(`  CITY/STATE BACKFILL SUMMARY`);
console.log(`${"═".repeat(45)}`);
console.log(`  Total units:    ${units.rows.length}`);
console.log(`  Updated:        ${updated}`);
console.log(`  Skipped:        ${skipped}`);
console.log(`  Failed:         ${failed}`);
console.log(`${"═".repeat(45)}`);

if (DRY_RUN) {
  console.log(`\n💡 Run without --dry-run to apply changes.\n`);
} else {
  console.log(`\n✅ ${updated} units updated with city/state.\n`);
}

await pool.end();
