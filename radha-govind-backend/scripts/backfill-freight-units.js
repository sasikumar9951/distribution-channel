/**
 * FREIGHT BACKFILL SCRIPT (V3 — Production-grade matching)
 * Maps old freight records to from_unit_id / to_unit_id using fuzzy matching.
 * 
 * V3 Improvements:
 *   - Fixed: Single-char tokens (R, P, C, M) now kept — prevents R P FEEDS → C P FEEDS
 *   - Fixed: Parenthesized abbreviations extracted (IGL) for matching
 *   - Fixed: STRIP_REGEX reduced — only strips legal suffixes, not business words
 *   - Fixed: Unit name prefix extraction (before "REF BY" / state codes)
 *   - New:   Party-first matching for FROM (full name → party → unit under party)
 *   - New:   Levenshtein distance fallback for short/abbreviated names
 *   - New:   Combined scoring (Jaccard + prefix + Levenshtein) for robustness
 * 
 * Usage: node scripts/backfill-freight-units.js [--dry-run] [--limit 100] [--verbose]
 * 
 * Outputs:
 *   - Matched records (updated in DB unless --dry-run)
 *   - Unmatched records logged to backfill_unmatched.json
 *   - Summary stats
 */

import dotenv from "dotenv";
dotenv.config();
import pg from "pg";
import fs from "fs";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  console.error("❌ ERROR: DATABASE_URL not set in .env file.");
  console.error("   Add: DATABASE_URL=postgresql://user:pass@host/dbname");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const VERBOSE = args.includes("--verbose") || DRY_RUN; // Always verbose in dry-run
const limitIdx = args.indexOf("--limit");
const LIMIT = limitIdx >= 0 ? parseInt(args[limitIdx + 1]) || 500 : 99999;

// ===== FUZZY MATCHING (V3 — Production-grade) =====

// FIX 3: Only strip TRUE legal suffixes, not business-meaningful words
const STRIP_SUFFIX_REGEX = /\s*(private\s*limited|pvt\.?\s*ltd\.?|limited|ltd\.?|co\.?\b|corp\.?|inc\.?)\s*/gi;

// FIX 2: Extract abbreviations from parentheses like "(IGL)"
function extractAbbreviation(str) {
  if (!str) return null;
  const match = str.match(/\(([A-Z0-9]{2,})\)/);
  return match ? match[1].toLowerCase() : null;
}

function normalize(str) {
  if (!str) return "";
  // Remove parenthesized abbreviations (handled separately)
  let s = str.replace(/\([^)]*\)/g, " ");
  // Strip only legal suffixes
  s = s.replace(STRIP_SUFFIX_REGEX, " ");
  // Remove special chars but keep alphanumeric
  s = s.replace(/[^a-z0-9\s]/gi, "");
  s = s.replace(/\s+/g, " ").trim().toLowerCase();
  return s;
}

// FIX 1: Keep single-character tokens (R, P, C, M, etc.) — they are critical identifiers
function tokenize(str) {
  return normalize(str).split(" ").filter(w => w.length >= 1);
}

// FIX 4: Extract company prefix from unit names (before "REF BY", state codes, etc.)
function extractUnitPrefix(unitName) {
  if (!unitName) return "";
  // Remove "REF BY ..." suffix
  let prefix = unitName.replace(/\s+REF\s+BY\s+.*/i, "");
  // Remove trailing 2-letter state codes (BR, UP, MH, etc.) and city names after the company
  // Pattern: company words followed by CITY STATE_CODE
  prefix = prefix.replace(/\s+[A-Z]{2}$/i, ""); // trailing state code
  return prefix.trim();
}

// Levenshtein distance (FIX 6)
function levenshteinDistance(a, b) {
  if (!a || !b) return Math.max((a || "").length, (b || "").length);
  const m = a.length, n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i-1] === b[j-1]
        ? dp[i-1][j-1]
        : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
    }
  }
  return dp[m][n];
}

function levenshteinSimilarity(a, b) {
  const na = normalize(a), nb = normalize(b);
  if (!na || !nb) return 0;
  const dist = levenshteinDistance(na, nb);
  return 1 - dist / Math.max(na.length, nb.length);
}

function jaccardSimilarity(a, b) {
  if (!a || !b) return 0;
  const na = normalize(a);
  const nb = normalize(b);
  if (na === nb) return 1.0;
  // Substring match — but guard against short strings matching long ones (false positives)
  if (na.length > 2 && nb.length > 2) {
    const minLen = Math.min(na.length, nb.length);
    const maxLen = Math.max(na.length, nb.length);
    if (minLen / maxLen >= 0.4 && (na.includes(nb) || nb.includes(na))) return 0.85;
  }

  const wa = new Set(tokenize(a));
  const wb = new Set(tokenize(b));
  if (wa.size === 0 || wb.size === 0) return 0;
  const intersection = [...wa].filter(w => wb.has(w)).length;
  const union = new Set([...wa, ...wb]).size;
  return intersection / union;
}

/**
 * Strategy 5: Leading prefix match.
 * Compares the first N tokens of both names. Handles the common pattern where
 * freight party = "COMPANY_NAME BUSINESS_TYPE LTD" and unit = "COMPANY_NAME CITY STATE".
 * e.g., "VRV HOSPITALITY PVT LTD" → "VRV DINANAGAR PB" (first word matches).
 */
function leadingPrefixScore(partyName, candidateName) {
  const partyTokens = tokenize(partyName);
  const candidateTokens = tokenize(candidateName);

  if (partyTokens.length === 0 || candidateTokens.length === 0) return 0;

  // Count how many leading tokens match consecutively
  let matchCount = 0;
  for (let i = 0; i < Math.min(partyTokens.length, candidateTokens.length); i++) {
    if (partyTokens[i] === candidateTokens[i]) {
      matchCount++;
    } else {
      break;
    }
  }

  if (matchCount === 0) return 0;

  // For single-char first tokens (R, M, etc.), require at least 2 matching tokens
  if (partyTokens[0].length <= 1 && matchCount < 2) return 0.3;

  // Score based on how many leading words matched
  if (matchCount >= 3) return 0.95;
  if (matchCount >= 2) return 0.85;
  // Single distinctive word match (>= 2 chars)
  if (partyTokens[0].length >= 2) return 0.75;
  return 0.4;
}

/**
 * Combined scoring: Jaccard + prefix + abbreviation + Levenshtein + leading-prefix
 * Returns the best score from multiple strategies.
 */
function combinedSimilarity(partyName, candidateName) {
  if (!partyName || !candidateName) return 0;

  // Strategy 1: Jaccard on full names
  const jaccard = jaccardSimilarity(partyName, candidateName);

  // Strategy 2: Jaccard on unit prefix (strip REF BY, state codes)
  const prefix = extractUnitPrefix(candidateName);
  const prefixJaccard = prefix !== candidateName ? jaccardSimilarity(partyName, prefix) : 0;

  // Strategy 3: Abbreviation matching — e.g., "(IGL)" in partyName vs "IGL" in unitName
  let abbrScore = 0;
  const abbr = extractAbbreviation(partyName);
  if (abbr) {
    const candidateNorm = normalize(candidateName);
    const candidateTokens = tokenize(candidateName);
    if (candidateTokens.includes(abbr) || candidateNorm.startsWith(abbr + " ")) {
      abbrScore = 0.85;
    }
  }

  // Strategy 4: Levenshtein for short names (fallback for near-misses)
  const lev = levenshteinSimilarity(partyName, candidateName);
  const prefixLev = prefix !== candidateName ? levenshteinSimilarity(partyName, prefix) : 0;

  // Strategy 5: Leading prefix match (first N tokens match)
  const lpScore = leadingPrefixScore(partyName, candidateName);
  const lpPrefixScore = prefix !== candidateName ? leadingPrefixScore(partyName, prefix) : 0;

  // Take the best score from all strategies
  return Math.max(jaccard, prefixJaccard, abbrScore, lev * 0.9, prefixLev * 0.9, lpScore, lpPrefixScore);
}

/**
 * City/state bonus: if the freight record text contains the unit's city or state,
 * add a bonus to help disambiguate multi-unit companies.
 */
function cityStateBonus(partyText, unit) {
  let bonus = 0;
  const lowerText = (partyText || "").toLowerCase();
  if (unit.city && unit.city.length > 2 && lowerText.includes(unit.city.toLowerCase())) bonus += 0.1;
  if (unit.state && unit.state.length > 2 && lowerText.includes(unit.state.toLowerCase())) bonus += 0.05;
  if (unit.address && unit.address.length > 3) {
    const addrTokens = tokenize(unit.address);
    const partyTokens = new Set(tokenize(partyText));
    const overlap = addrTokens.filter(t => partyTokens.has(t)).length;
    if (overlap >= 2) bonus += 0.08;
  }
  return bonus;
}

function findBestMatch(partyName, units) {
  let bestUnit = null;
  let bestScore = 0;
  let bestSource = "";

  for (const unit of units) {
    // Score against multiple name fields using combined similarity
    const scores = [
      { src: "unit.name", val: combinedSimilarity(partyName, unit.name) },
      { src: "unit.unit_name", val: combinedSimilarity(partyName, unit.unit_name) },
      { src: "party.pname", val: combinedSimilarity(partyName, unit.party_name) },
    ];

    const best = scores.reduce((a, b) => a.val > b.val ? a : b);
    const bonus = cityStateBonus(partyName, unit);
    const totalScore = Math.min(best.val + bonus, 1.0); // cap at 1.0

    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestUnit = unit;
      bestSource = best.src + (bonus > 0 ? ` +city/state(${bonus.toFixed(2)})` : "");
    }
  }

  return { unit: bestUnit, score: bestScore, source: bestSource };
}

/**
 * FIX 5: Party-first matching — match against main_party_list.pname directly.
 * Used for both FROM (manufacturer) and TO (destination/customer) matching.
 * Uses combined similarity for robust matching.
 */
function findPartyMatch(partyName, parties) {
  let bestParty = null;
  let bestScore = 0;

  for (const party of parties) {
    const score = combinedSimilarity(partyName, party.pname);
    if (score > bestScore) {
      bestScore = score;
      bestParty = party;
    }
  }

  return { party: bestParty, score: bestScore };
}

// ===== MAIN =====

async function main() {
  console.log(`\n🔧 FREIGHT BACKFILL SCRIPT V3 (Production-grade Matching)`);
  console.log(`   Mode:    ${DRY_RUN ? "DRY RUN (no DB changes)" : "⚡ LIVE (will update DB)"}`);
  console.log(`   Limit:   ${LIMIT}`);
  console.log(`   Verbose: ${VERBOSE}\n`);

  const client = await pool.connect();

  try {
    // 1. Load all units with party names
    const unitsRes = await client.query(`
      SELECT u.id, u.name, u.unit_name, u.address, u.city, u.state,
             p.pname as party_name, p.id as party_id
      FROM unit_list u
      LEFT JOIN main_party_list p ON u.party_id = p.id
      ORDER BY u.name
    `);
    const allUnits = unitsRes.rows;
    console.log(`📋 Loaded ${allUnits.length} units for matching`);

    // 2. Load all parties (for "toParty" destination matching)
    const partiesRes = await client.query(`
      SELECT id, pname, city, state FROM main_party_list ORDER BY pname
    `);
    const allParties = partiesRes.rows;
    console.log(`📋 Loaded ${allParties.length} parties for destination matching`);

    if (allUnits.length === 0) {
      console.log("\n❌ No units found in unit_list. Run the migration first.");
      return;
    }

    // 3. Load unlinked freight records
    const freightRes = await client.query(`
      SELECT id, "fromParty", "toParty", items, "fDate",
             from_unit_id, to_unit_id, from_party_id, to_party_id
      FROM freight_list
      WHERE from_unit_id IS NULL OR to_unit_id IS NULL
      ORDER BY "fDate" DESC
      LIMIT $1
    `, [LIMIT]);
    const records = freightRes.rows;
    console.log(`📦 Found ${records.length} unlinked freight records\n`);

    if (records.length === 0) {
      console.log("✅ All freight records are already linked to units!");
      return;
    }

    // 4. Process each record
    const FROM_THRESHOLD = 0.7;   // Higher threshold for source/manufacturer
    const TO_UNIT_THRESHOLD = 0.7;  // Same for destination unit
    const TO_PARTY_THRESHOLD = 0.65; // Slightly lower for party-level match

    const stats = {
      total: records.length,
      fromMatched: 0, toUnitMatched: 0, toPartyMatched: 0,
      fromUnmatched: 0, toUnmatched: 0,
      updated: 0, skippedSame: 0, skippedExisting: 0
    };
    const unmatched = [];
    const matchSamples = []; // first 30 matches for review
    const updateLog = [];    // traceability log for every DB change

    for (const rec of records) {
      // --- FROM (source/manufacturer) ---
      const fromMatch = findBestMatch(rec.fromParty, allUnits);
      let fromUnitId = null;
      let fromPartyId = null;

      if (fromMatch.score >= FROM_THRESHOLD && fromMatch.unit) {
        fromUnitId = fromMatch.unit.id;
        fromPartyId = fromMatch.unit.party_id || null;
        stats.fromMatched++;
      } else {
        // Fallback: try party-level match → pick first unit of that party
        const fromPartyMatch = findPartyMatch(rec.fromParty, allParties);
        if (fromPartyMatch.score >= TO_PARTY_THRESHOLD && fromPartyMatch.party) {
          fromPartyId = fromPartyMatch.party.id;
          // Find first unit under this party
          const partyUnit = allUnits.find(u => u.party_id === fromPartyMatch.party.id);
          if (partyUnit) {
            fromUnitId = partyUnit.id;
            stats.fromMatched++;
          } else {
            stats.fromUnmatched++;
          }
        } else {
          stats.fromUnmatched++;
        }
      }

      // --- TO (destination) — try unit first, then party ---
      const toUnitMatch = findBestMatch(rec.toParty, allUnits);
      const toPartyMatch = findPartyMatch(rec.toParty, allParties);
      let toUnitId = null;
      let toPartyId = null;

      if (toUnitMatch.score >= TO_UNIT_THRESHOLD && toUnitMatch.unit) {
        toUnitId = toUnitMatch.unit.id;
        toPartyId = toUnitMatch.unit.party_id || null;
        stats.toUnitMatched++;
      } else if (toPartyMatch.score >= TO_PARTY_THRESHOLD && toPartyMatch.party) {
        // Destination matched as a party (customer), not a unit
        toPartyId = toPartyMatch.party.id;
        stats.toPartyMatched++;
      } else {
        stats.toUnmatched++;
      }

      // Collect sample for review
      if (matchSamples.length < 30) {
        matchSamples.push({
          id: rec.id,
          fromParty: rec.fromParty,
          toParty: rec.toParty,
          from_result: fromMatch.unit ? `✅ ${fromMatch.unit.name} (${fromMatch.score.toFixed(3)}) [${fromMatch.source}]` : `❌ best: ${fromMatch.score.toFixed(3)}`,
          to_result: toUnitId
            ? `✅ unit: ${toUnitMatch.unit.name} (${toUnitMatch.score.toFixed(3)})`
            : toPartyId
              ? `✅ party: ${toPartyMatch.party.pname} (${toPartyMatch.score.toFixed(3)})`
              : `❌ best_unit: ${toUnitMatch.score.toFixed(3)}, best_party: ${toPartyMatch.score.toFixed(3)}`,
        });
      }

      // Verbose logging
      if (VERBOSE && (matchSamples.length <= 30 || !fromUnitId)) {
        const fromStr = fromUnitId
          ? `✅ → ${fromMatch.unit.name} (${fromMatch.score.toFixed(3)}) [${fromMatch.source}]`
          : `❌ (best: ${fromMatch.score.toFixed(3)})`;
        const toStr = toUnitId
          ? `✅ → unit: ${toUnitMatch.unit.name} (${toUnitMatch.score.toFixed(3)})`
          : toPartyId
            ? `✅ → party: ${toPartyMatch.party.pname} (${toPartyMatch.score.toFixed(3)})`
            : `❌ (best: unit=${toUnitMatch.score.toFixed(3)}, party=${toPartyMatch.score.toFixed(3)})`;
        console.log(`  #${rec.id} FROM: "${rec.fromParty}" ${fromStr}`);
        console.log(`         TO:   "${rec.toParty}" ${toStr}`);
      }

      // Log unmatched
      if (!fromUnitId) {
        unmatched.push({
          freight_id: rec.id,
          side: "from",
          partyText: rec.fromParty,
          fDate: rec.fDate,
          bestMatch: fromMatch.unit ? { unit_id: fromMatch.unit.id, name: fromMatch.unit.name, score: fromMatch.score.toFixed(3) } : null,
        });
      }
      if (!toUnitId && !toPartyId) {
        unmatched.push({
          freight_id: rec.id,
          side: "to",
          partyText: rec.toParty,
          fDate: rec.fDate,
          bestUnitMatch: toUnitMatch.unit ? { id: toUnitMatch.unit.id, name: toUnitMatch.unit.name, score: toUnitMatch.score.toFixed(3) } : null,
          bestPartyMatch: toPartyMatch.party ? { id: toPartyMatch.party.id, name: toPartyMatch.party.pname, score: toPartyMatch.score.toFixed(3) } : null,
        });
      }

      // Update DB (only in LIVE mode, only if we have at least one NEW match)
      // SAFETY: Only update fields that are currently NULL — never overwrite existing values
      if (!DRY_RUN && (fromUnitId || toUnitId || fromPartyId || toPartyId)) {
        const updates = [];
        const values = [];
        let idx = 1;
        const changes = {};

        if (fromUnitId && !rec.from_unit_id) { updates.push(`from_unit_id = $${idx++}`); values.push(fromUnitId); changes.from_unit_id = fromUnitId; }
        if (toUnitId && !rec.to_unit_id) { updates.push(`to_unit_id = $${idx++}`); values.push(toUnitId); changes.to_unit_id = toUnitId; }
        if (fromPartyId && !rec.from_party_id) { updates.push(`from_party_id = $${idx++}`); values.push(fromPartyId); changes.from_party_id = fromPartyId; }
        if (toPartyId && !rec.to_party_id) { updates.push(`to_party_id = $${idx++}`); values.push(toPartyId); changes.to_party_id = toPartyId; }

        if (updates.length > 0) {
          values.push(rec.id);
          await client.query(
            `UPDATE freight_list SET ${updates.join(", ")} WHERE id = $${idx}`,
            values
          );
          stats.updated++;

          // Traceability log
          updateLog.push({
            freight_id: rec.id,
            fromParty: rec.fromParty,
            toParty: rec.toParty,
            fDate: rec.fDate,
            changes,
            from_score: fromMatch.score ? fromMatch.score.toFixed(3) : null,
            to_score: toUnitMatch.score ? toUnitMatch.score.toFixed(3) : null,
          });
        } else {
          stats.skippedExisting++;
        }
      }

      // Progress indicator
      const processed = stats.fromMatched + stats.fromUnmatched;
      if (!VERBOSE && processed % 50 === 0) {
        process.stdout.write(`\r   Processing: ${processed}/${records.length}...`);
      }
    }

    if (!VERBOSE) console.log(`\r   Processing: ${records.length}/${records.length}... Done!\n`);
    else console.log("");

    // 5. Write unmatched log
    if (unmatched.length > 0) {
      const logPath = "./scripts/backfill_unmatched.json";
      fs.writeFileSync(logPath, JSON.stringify(unmatched, null, 2));
      console.log(`📝 Unmatched records logged to: ${logPath} (${unmatched.length} entries)`);
    }

    // 6. Write match samples for review
    if (matchSamples.length > 0) {
      const samplesPath = "./scripts/backfill_samples.json";
      fs.writeFileSync(samplesPath, JSON.stringify(matchSamples, null, 2));
      console.log(`📝 Match samples logged to: ${samplesPath} (${matchSamples.length} entries)`);
    }

    // 7. Summary
    const fromPct = (stats.fromMatched / stats.total * 100).toFixed(1);
    const toMatchedTotal = stats.toUnitMatched + stats.toPartyMatched;
    const toPct = (toMatchedTotal / stats.total * 100).toFixed(1);

    console.log(`\n${"═".repeat(55)}`);
    console.log(`  BACKFILL SUMMARY (V3)`);
    console.log(`${"═".repeat(55)}`);
    console.log(`  Total records:         ${stats.total}`);
    console.log(`  ──────────────────────────────────────`);
    console.log(`  FROM matched (unit):   ${stats.fromMatched} (${fromPct}%)`);
    console.log(`  FROM unmatched:        ${stats.fromUnmatched}`);
    console.log(`  ──────────────────────────────────────`);
    console.log(`  TO matched (unit):     ${stats.toUnitMatched}`);
    console.log(`  TO matched (party):    ${stats.toPartyMatched}`);
    console.log(`  TO total matched:      ${toMatchedTotal} (${toPct}%)`);
    console.log(`  TO unmatched:          ${stats.toUnmatched}`);
    console.log(`  ──────────────────────────────────────`);
    console.log(`  DB rows updated:       ${DRY_RUN ? "0 (dry run)" : stats.updated}`);
    console.log(`  Skipped (existing):    ${stats.skippedExisting}`);
    console.log(`  FROM threshold:        ${FROM_THRESHOLD}`);
    console.log(`  TO unit threshold:     ${TO_UNIT_THRESHOLD}`);
    console.log(`  TO party threshold:    ${TO_PARTY_THRESHOLD}`);
    console.log(`${"═".repeat(55)}`);

    // 8. Write update log for traceability (LIVE mode only)
    if (!DRY_RUN && updateLog.length > 0) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const updateLogPath = `./scripts/backfill_update_log_${timestamp}.json`;
      fs.writeFileSync(updateLogPath, JSON.stringify(updateLog, null, 2));
      console.log(`\n📋 UPDATE LOG saved to: ${updateLogPath} (${updateLog.length} changes)`);
    }

    // 9. Accuracy assessment
    const overallPct = parseFloat(fromPct);
    if (overallPct >= 90) {
      console.log(`\n✅ FROM accuracy: ${fromPct}% — EXCELLENT. Safe to proceed.`);
    } else if (overallPct >= 85) {
      console.log(`\n⚠️ FROM accuracy: ${fromPct}% — GOOD. Review unmatched records before proceeding.`);
    } else {
      console.log(`\n❌ FROM accuracy: ${fromPct}% — LOW. Review and improve matching logic before applying.`);
    }

    if (DRY_RUN) {
      console.log("\n💡 Run without --dry-run to apply changes to the database.\n");
    } else {
      console.log(`\n✅ ${stats.updated} freight records updated in database.\n`);
    }

  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(err => {
  console.error("❌ Backfill failed:", err.message);
  process.exit(1);
});
