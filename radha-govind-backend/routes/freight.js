import express from "express";
import axios from "axios";
import multer from "multer";
import { limiters } from "../utils/rate-limiter.js";

const storage = multer.memoryStorage();
const upload = multer({ storage });

const parseExcelRows = async (buffer) => {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.getWorksheet(1);
  const rows = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      const rowData = {};
      row.eachCell((cell, colNumber) => {
        const header = worksheet.getRow(1).getCell(colNumber).value;
        if (header) rowData[header] = cell.value;
      });
      rows.push(rowData);
    }
  });
  return rows;
};
// 1. IMPORT REQUIRED MODULES FOR PYTHON EXECUTION
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Haversine distance helper
const haversineKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

const freightRouterFactory = (pool) => {
  console.log("--- FREIGHT_JS_VERSION: 200 (UNIT-BASED LOGIC) ---");
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();
  const strictLimiter = limiters.strict();

  // 0. CREATE (POST) - with unit_id support
  router.post("/", moderateLimiter, async (req, res) => {
    try {
      const {
        fDate, fromParty, toParty, transportName, items, itemsQty, pmt, distance,
        truck_number, carrier_type, basic_freight, variable_freight, adjustment, 
        packing, freight_type, from_unit_id, to_unit_id, from_party_id, to_party_id
      } = req.body;

      const qty = parseFloat(itemsQty) || 0;
      const rate = parseFloat(pmt) || 0;
      const vFreight = parseFloat(variable_freight) || 0;
      const adj = parseFloat(adjustment) || 0;
      const total_cost = (qty * rate) + vFreight + adj;

      const client = await pool.connect();
      const query = `
        INSERT INTO freight_list (
          "fDate", "fromParty", "toParty", "transportName", items, "itemsQty", pmt, distance,
          truck_number, carrier_type, basic_freight, variable_freight, adjustment, total_cost,
          packing, freight_type, from_unit_id, to_unit_id, from_party_id, to_party_id
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
        RETURNING *
      `;
      const result = await client.query(query, [
        fDate || new Date(), fromParty, toParty, transportName, items, itemsQty, pmt, distance,
        truck_number, carrier_type, basic_freight, variable_freight, adjustment, total_cost,
        packing, freight_type, from_unit_id || null, to_unit_id || null,
        from_party_id || null, to_party_id || null
      ]);
      client.release();
      res.status(201).json({ success: true, data: result.rows[0] });
    } catch (err) {
      console.error("Freight POST error:", err);
      res.status(500).json({ error: "Failed to add freight", details: err.message });
    }
  });

  // 1. GET ALL FREIGHT DATA (With Pagination)
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const { page = 1, limit = 10, search = "" } = req.query;
      const offset = (page - 1) * limit;
      const client = await pool.connect();

      let query = 'SELECT f.*, ou.unit_name as from_unit_name, ou.city as from_city, ou.state as from_state, du.unit_name as to_unit_name, du.city as to_city, du.state as to_state FROM freight_list f LEFT JOIN unit_list ou ON f.from_unit_id = ou.id LEFT JOIN unit_list du ON f.to_unit_id = du.id';
      let countQuery = 'SELECT COUNT(*) FROM freight_list';
      let params = [limit, offset];

      if (search) {
        query += ' WHERE f."fromParty" ILIKE $3 OR f."toParty" ILIKE $3 OR f.items ILIKE $3';
        countQuery += ' WHERE "fromParty" ILIKE $1 OR "toParty" ILIKE $1 OR items ILIKE $1';
        params.push(`%${search}%`);
      }

      query += ' ORDER BY f."fDate" DESC LIMIT $1 OFFSET $2';

      const data = await client.query(query, params);
      const totalCount = await client.query(countQuery, search ? [`%${search}%`] : []);
      client.release();

      res.json({
        data: data.rows,
        total: parseInt(totalCount.rows[0].count),
        page: parseInt(page),
        limit: parseInt(limit),
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // SUGGESTIONS API V3 — Unit-based with transparency
  router.get("/suggestions", lenientLimiter, async (req, res) => {
    console.log("Suggestions API V3 (UNIT-BASED) with query:", req.query);
    const { product, destination, is_sea } = req.query;

    if (!product || !destination) {
      return res.status(400).json({ error: "product and destination are required" });
    }

    try {
      const client = await pool.connect();

      // 1. Fetch Product
      const prodRes = await client.query(
        "SELECT id, name, grade, price FROM products WHERE name ILIKE $1",
        [product]
      );
      if (prodRes.rows.length === 0) {
        client.release();
        return res.status(404).json({ error: "Product not found" });
      }
      const productData = prodRes.rows[0];

      // 2. Parse destination
      const addrParts = (destination || "").split(',').map(p => p.trim());
      const cityRegion = addrParts.length >= 2 ? addrParts[addrParts.length - 2] : (addrParts[0] || "");
      const coreName = (addrParts[0] || "").replace(/pvt ltd|private limited|ltd|limited|co|corp|inc/gi, "").trim();
      const namePattern = coreName.split(' ').filter(w => w.length >= 2).slice(0, 2).join('%') || coreName;
      const searchableParts = addrParts.slice(1).filter(p => p.length > 1).map(p => `%${p}%`);

      // 3. Fetch settings
      const settingsRes = await client.query("SELECT value FROM global_settings WHERE key = 'logistics'");
      const settings = settingsRes.rows[0]?.value || { usd_to_inr: 83.5, default_cha_fixed: 5000, default_cha_variable: 2.5 };
      const usdToInr = settings.usd_to_inr;

      // 4. Fetch freight rates config
      const ratesRes = await client.query("SELECT value FROM global_settings WHERE key = 'freight_rates'");
      const ratesConfig = ratesRes.rows[0]?.value || null;

      console.log(`[V3] Product: ${product} | Dest: ${destination} | NamePattern: ${namePattern}`);

      // 5. MAIN QUERY — Prefer unit_id FK, fallback to fuzzy
      const sourcingQ = `
        SELECT 
          f.id as freight_id,
          f."fromParty" as name,
          COALESCE(NULLIF(u.address, ''), u.unit_name, f."fromParty") as origin_raw,
          f.pmt as road_freight_pmt,
          f.basic_freight, f.variable_freight, f.adjustment,
          f."itemsQty", f.items,
          COALESCE(u.ocean_freight, 0) as ocean_freight_usd,
          COALESCE(u.cha_charges, 0) as cha_charges_unit,
          COALESCE(lp.price, 0) as ex_price,
          lp.created_at as price_updated_at,
          f.distance, f."fDate", f."toParty",
          p.grade as product_grade,
          u.id as unit_id, u.foreign_port, u.address as unit_address,
          u.unit_name, u.coords as unit_coords,
          COALESCE(u.city, op.city) as origin_city,
          COALESCE(u.state, op.state) as origin_state,
          tp.city as to_city, tp.state as to_state,
          CASE WHEN f.from_unit_id IS NOT NULL THEN 'unit_fk' ELSE 'fuzzy' END as match_method
        FROM freight_list f
        JOIN products p ON (f.items ILIKE '%' || p.name || '%' OR p.name ILIKE '%' || f.items || '%')
        LEFT JOIN unit_list u ON (
          (f.from_unit_id IS NOT NULL AND u.id = f.from_unit_id)
          OR (f.from_unit_id IS NULL AND (
            TRIM(LOWER(u.name)) = TRIM(LOWER(f."fromParty"))
            OR TRIM(u.name) ILIKE '%' || TRIM(f."fromParty") || '%'
            OR TRIM(f."fromParty") ILIKE '%' || TRIM(u.name) || '%'
          ))
        )
        LEFT JOIN main_party_list op ON (u.party_id IS NOT NULL AND op.id = u.party_id)
        LEFT JOIN main_party_list tp ON (f.to_party_id IS NOT NULL AND tp.id = f.to_party_id)
        LEFT JOIN (
           SELECT DISTINCT ON (unit_id, product_id) unit_id, product_id, price, created_at
           FROM product_prices WHERE product_id = $1
           ORDER BY unit_id, product_id, created_at DESC
        ) lp ON lp.unit_id = u.id
        WHERE p.name = $2
          AND (f."toParty" ILIKE $3 OR f."toParty" ILIKE ANY($4::text[]))
        ORDER BY f."fDate" DESC
        LIMIT 200
      `;

      const sourcingRes = await client.query(sourcingQ, [
        productData.id, product, `%${namePattern}%`,
        searchableParts.length > 0 ? searchableParts : ['%__NOMATCH__%'],
      ]);

      console.log(`[V3] Query returned ${sourcingRes.rows.length} rows`);

      // 6. Score & enrich results
      const scoredResults = sourcingRes.rows.map(r => {
        const isSea = is_sea === 'true';
        let freight = 0;
        
        if (isSea) {
          const oceanINR = Number(r.ocean_freight_usd || 0) * usdToInr;
          const cha = Number(r.cha_charges_unit || 0) || (settings.default_cha_fixed + (Number(r.ex_price || 0) * (settings.default_cha_variable / 100)));
          freight = oceanINR + cha;
        } else {
          freight = Number(r.road_freight_pmt || 0);
        }

        const exPrice = Number(r.ex_price || 0);
        const hasUnitPrice = r.price_updated_at !== null && exPrice > 0;
        const deliveredPrice = (freight || 0) + exPrice;

        // Price age calculation
        const priceAgeDays = r.price_updated_at 
          ? Math.floor((Date.now() - new Date(r.price_updated_at).getTime()) / 86400000)
          : null;
        const freightAgeDays = r.fDate
          ? Math.floor((Date.now() - new Date(r.fDate).getTime()) / 86400000)
          : null;

        // Match type
        const cleanToParty = (r.toParty || "").toLowerCase().replace(/pvt ltd|private limited|ltd|limited|co|corp|inc|[.,]/gi, "").trim();
        const cleanSearchName = coreName.toLowerCase().replace(/[.,]/g, "").trim();
        const isExactName = cleanToParty.includes(cleanSearchName) || cleanSearchName.includes(cleanToParty);

        // Origin address from unit data (not regex parsing)
        let originAddress = r.unit_address || r.origin_raw || r.name;
        
        // Parse city and state from unit_name since database fields are null
        let city = "N/A";
        let state = "N/A";
        
        if (r.origin_city && r.origin_city.toLowerCase() !== 'na') {
          city = r.origin_city;
        } else if (r.unit_name) {
          // Parse from unit_name format: "City, District, State - PIN"
          const parts = r.unit_name.split(',').map(p => p.trim());
          if (parts.length >= 3) {
            city = parts[0]; // First part is city
            state = parts[2].split(' - ')[0]; // Third part contains state before PIN
          } else if (parts.length >= 2) {
            city = parts[0];
            state = parts[1].split(' - ')[0];
          }
        } else if (r.name) {
          // Extract location from company name patterns
          const name = r.name;
          const nameLower = name.toLowerCase();
          
          // Look for specific location patterns in company names
          if (nameLower.includes('karnataka') || nameLower.includes('bangalore') || nameLower.includes('bengaluru')) {
            state = 'Karnataka';
            city = nameLower.includes('bangalore') || nameLower.includes('bengaluru') ? 'Bangalore' : city;
          } else if (nameLower.includes('maharashtra') || nameLower.includes('mumbai') || nameLower.includes('pune')) {
            state = 'Maharashtra';
            city = nameLower.includes('mumbai') ? 'Mumbai' : nameLower.includes('pune') ? 'Pune' : city;
          } else if (nameLower.includes('tamil nadu') || nameLower.includes('chennai')) {
            state = 'Tamil Nadu';
            city = nameLower.includes('chennai') ? 'Chennai' : city;
          } else if (nameLower.includes('delhi')) {
            state = 'Delhi';
            city = 'Delhi';
          } else if (nameLower.includes('gujarat')) {
            state = 'Gujarat';
            city = nameLower.includes('ahmedabad') ? 'Ahmedabad' : nameLower.includes('surat') ? 'Surat' : city;
          } else if (nameLower.includes('punjab')) {
            state = 'Punjab';
            city = nameLower.includes('ludhiana') ? 'Ludhiana' : city;
          } else if (nameLower.includes('rajasthan')) {
            state = 'Rajasthan';
            city = nameLower.includes('jaipur') ? 'Jaipur' : city;
          } else if (nameLower.includes('madhya pradesh')) {
            state = 'Madhya Pradesh';
            city = nameLower.includes('indore') ? 'Indore' : nameLower.includes('bhopal') ? 'Bhopal' : city;
          } else if (nameLower.includes('uttar pradesh')) {
            state = 'Uttar Pradesh';
            city = nameLower.includes('lucknow') ? 'Lucknow' : nameLower.includes('kanpur') ? 'Kanpur' : city;
          } else if (nameLower.includes('west bengal') || nameLower.includes('kolkata')) {
            state = 'West Bengal';
            city = nameLower.includes('kolkata') ? 'Kolkata' : city;
          } else if (nameLower.includes('andhra pradesh')) {
            state = 'Andhra Pradesh';
          } else if (nameLower.includes('telangana')) {
            state = 'Telangana';
          } else if (nameLower.includes('kerala')) {
            state = 'Kerala';
          } else if (nameLower.includes('odisha')) {
            state = 'Odisha';
          } else if (nameLower.includes('assam')) {
            state = 'Assam';
          } else if (nameLower.includes('bihar')) {
            state = 'Bihar';
          } else if (nameLower.includes('rajasthan')) {
            state = 'Rajasthan';
          }
          
          // If still no city/state, use company name as city for better display
          if (city === "N/A" && state === "N/A") {
            city = r.name.split(' ')[0]; // Use first word of company name
          }
        }
        
        if (r.origin_state && r.origin_state.toLowerCase() !== 'na') {
          state = r.origin_state;
        }

        if (city !== "N/A" && !originAddress.toLowerCase().includes(city.toLowerCase())) {
          originAddress = `${originAddress}, ${city}`;
        }
        if (state !== "N/A" && !originAddress.toLowerCase().includes(state.toLowerCase())) {
          originAddress = `${originAddress}, ${state}`;
        }

        return {
          name: r.name,
          origin: isSea ? (r.foreign_port || originAddress) : originAddress,
          city, state, freight, exPrice, deliveredPrice,
          distance: r.distance,
          info: `Grade: ${r.product_grade || 'All'} | Mode: ${isSea ? 'Sea' : 'Road'} | Last: ${new Date(r.fDate).toLocaleDateString()} (${freightAgeDays}d ago)${!hasUnitPrice ? ' | ⚠️ No unit price' : ''}`,
          item: r.items,
          destination: r.toParty,
          source: "intelligent-sourcing",
          matchMethod: r.match_method,
          isExactName, fDate: r.fDate,
          freightAgeDays, priceAgeDays,
          priceAgeLabel: priceAgeDays !== null ? `${priceAgeDays}d old` : "No unit price",
          freightRecordId: r.freight_id,
          unitId: r.unit_id,
          breakdown: {
            pmt_cost: r.road_freight_pmt,
            basic_freight: Number(r.basic_freight || 0) || (Number(r.road_freight_pmt || 0) * Number(r.itemsQty || 0)),
            variable_freight: r.variable_freight || 0,
            adjustment: r.adjustment || 0,
            items_qty: r.itemsQty,
            payload_tons: r.itemsQty,
            distance_km: r.distance || 0,
            total_trip_cost: (Number(r.road_freight_pmt || 0) * Number(r.itemsQty || 0)) + Number(r.variable_freight || 0) + Number(r.adjustment || 0),
            match_method: r.match_method,
            freight_record_id: r.freight_id,
            unit_id: r.unit_id
          }
        };
      });

      // 7. Deduplicate — keep latest per manufacturer+origin
      const uniqueResultsMap = new Map();
      scoredResults.forEach(item => {
        const key = `${(item.name||"").trim().toLowerCase()}|${(item.origin||"").trim().toLowerCase()}`;
        const existing = uniqueResultsMap.get(key);
        const cd = item.fDate ? new Date(item.fDate) : null;
        const ed = existing?.fDate ? new Date(existing.fDate) : null;
        if (!existing || (cd && (!ed || cd > ed))) uniqueResultsMap.set(key, item);
      });
      const deDupedResults = Array.from(uniqueResultsMap.values());
      deDupedResults.sort((a, b) => a.deliveredPrice - b.deliveredPrice);

      let finalMatched = deDupedResults.filter(r => r.isExactName).slice(0, 10);
      let finalSimilar = deDupedResults.filter(r => !r.isExactName).slice(0, 10);

      // 8. Google Places fallback
      let othersFinal = [];
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;
      if (apiKey) {
        try {
          const searchQuery = `${product} manufacturer or supplier in ${cityRegion}`;
          const gRes = await axios.post("https://places.googleapis.com/v1/places:searchText", {
            textQuery: searchQuery, maxResultCount: 15
          }, {
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.internationalPhoneNumber,places.websiteUri"
            }
          });
          if (gRes.data?.places?.length > 0) {
            const existingNames = new Set([
              ...finalMatched.map(r => r.name.toLowerCase()),
              ...finalSimilar.map(r => r.name.toLowerCase())
            ]);
            othersFinal = gRes.data.places
              .filter(p => !existingNames.has(p.displayName?.text?.toLowerCase()))
              .slice(0, 15).map(p => ({
                name: p.displayName?.text || "Unknown",
                origin: p.formattedAddress,
                freight: 0, exPrice: 0, deliveredPrice: 0, distance: 0,
                phone: p.internationalPhoneNumber || "N/A",
                website: p.websiteUri || "",
                info: "New manufacturer from Google",
                source: "google"
              }));
          }
        } catch (gErr) {
          console.error("[V3] Google Places Error:", gErr.message);
        }
      }

      client.release();
      res.json({ matched: finalMatched, similar: finalSimilar, others: othersFinal.slice(0, 15) });
    } catch (err) {
      console.error("Suggestions V3 Error:", err);
      res.status(500).json({ error: "Failed to fetch suggestions" });
    }
  });

  // Freight cost prediction (configurable rates from DB)
  router.post("/predict", moderateLimiter, async (req, res) => {
    const { distance_km, vehicle_type } = req.body;
    if (!distance_km || !vehicle_type) {
      return res.status(400).json({ error: "distance_km and vehicle_type are required" });
    }
    try {
      // Try to load rates from global_settings
      let ratesConfig = null;
      try {
        const client = await pool.connect();
        const rr = await client.query("SELECT value FROM global_settings WHERE key = 'freight_rates'");
        client.release();
        ratesConfig = rr.rows[0]?.value || null;
      } catch(e) { /* ignore, use defaults */ }

      const { totalCost, breakdown } = estimateRuleBased(distance_km, vehicle_type, ratesConfig);
      res.json({ source: "rule-based", estimatedCost: totalCost, breakdown });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Helper: Rule-based cost estimation (now uses configurable rates)
  const estimateRuleBased = (distance, vehicleType, config) => {
    const defaultRates = { "Standard Truck": 50, Container: 80, Trailer: 100, "Mini Truck": 35 };
    const defaultPayload = { "Standard Truck": 25, Container: 25, Trailer: 30, "Mini Truck": 1.5 };

    const rates = config?.per_km_rates || defaultRates;
    const payloads = config?.payload_tons || defaultPayload;
    const fuelPct = config?.fuel_surcharge_pct || 10;
    const driverShort = config?.driver_allowance_short || 500;
    const driverLong = config?.driver_allowance_long || 1000;
    const longThreshold = config?.long_distance_threshold_km || 500;

    const baseRate = rates[vehicleType] || 50;
    const baseCost = distance * baseRate;
    const fuelSurcharge = baseCost * (fuelPct / 100);
    const driverAllowance = distance > longThreshold ? driverLong : driverShort;
    const payloadTons = payloads[vehicleType] || 25;
    const total = Math.round(baseCost + fuelSurcharge + driverAllowance);
    const pmt = Math.round(total / payloadTons);

    return {
      totalCost: pmt,
      breakdown: {
        base_rate: baseRate, base_cost: Math.round(baseCost),
        fuel_surcharge_pct: fuelPct, fuel_surcharge_amount: Math.round(fuelSurcharge),
        driver_allowance: driverAllowance, payload_tons: payloadTons,
        distance_km: distance, total_trip_cost: total, pmt_cost: pmt,
        source: config ? "global_settings" : "default_hardcoded"
      }
    };
  };

  // DELETE FREIGHT BY ID
  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();
      const result = await client.query("DELETE FROM freight_list WHERE id = $1 RETURNING *", [id]);
      client.release();
      if (!result || result.rowCount === 0) return res.status(404).json({ message: "Freight not found", id });
      res.json({ message: "Deleted successfully", data: result.rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // UPDATE FREIGHT BY ID
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const { 
        fDate, fromParty, toParty, transportName, items, itemsQty, pmt, distance,
        truck_number, carrier_type, basic_freight, variable_freight, adjustment,
        packing, freight_type, from_unit_id, to_unit_id, from_party_id, to_party_id
      } = req.body;

      const qty = parseFloat(itemsQty) || 0;
      const rate = parseFloat(pmt) || 0;
      const vFreight = parseFloat(variable_freight) || 0;
      const adj = parseFloat(adjustment) || 0;
      const total_cost = (qty * rate) + vFreight + adj;

      const client = await pool.connect();
      const result = await client.query(
        `UPDATE freight_list SET 
          "fDate" = COALESCE($1, "fDate"), "fromParty" = COALESCE($2, "fromParty"), "toParty" = COALESCE($3, "toParty"),
          "transportName" = COALESCE($4, "transportName"), items = COALESCE($5, items), "itemsQty" = COALESCE($6, "itemsQty"),
          pmt = COALESCE($7, pmt), distance = COALESCE($8, distance),
          truck_number = COALESCE($9, truck_number), carrier_type = COALESCE($10, carrier_type),
          basic_freight = COALESCE($11, basic_freight), variable_freight = COALESCE($12, variable_freight),
          adjustment = COALESCE($13, adjustment), total_cost = COALESCE($14, total_cost),
          packing = COALESCE($15, packing), freight_type = COALESCE($16, freight_type),
          from_unit_id = COALESCE($17, from_unit_id), to_unit_id = COALESCE($18, to_unit_id),
          from_party_id = COALESCE($19, from_party_id), to_party_id = COALESCE($20, to_party_id)
        WHERE id = $21 RETURNING *`,
        [fDate, fromParty, toParty, transportName, items, itemsQty, pmt, distance,
         truck_number, carrier_type, basic_freight, variable_freight, adjustment, total_cost,
         packing, freight_type, from_unit_id||null, to_unit_id||null, from_party_id||null, to_party_id||null, id]
      );
      client.release();
      if (!result || result.rowCount === 0) return res.status(404).json({ message: "Freight not found", id });
      res.json({ success: true, message: "Updated successfully", data: result.rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // EXCEL UPLOAD
  router.post("/upload-excel", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No file uploaded" });
      const rows = await parseExcelRows(req.file.buffer);
      const client = await pool.connect();
      let inserted = 0;
      let failed = [];

      await client.query("BEGIN");
      for (const row of rows) {
        try {
          const fDate = row.fDate || row["Date"] || new Date();
          const fromParty = row.fromParty || row["From"] || row["From Party"];
          const toParty = row.toParty || row["To"] || row["To Party"];
          const transportName = row.transportName || row["Transport"] || row["Carrier"];
          const items = row.items || row["Product"] || "";
          const itemsQty = parseFloat(row.itemsQty || row["Quantity"] || 0);
          const pmt = parseFloat(row.pmt || row["Rate"] || 0);
          const vFreight = parseFloat(row.variable_freight || 0);
          const adj = parseFloat(row.adjustment || 0);
          const total_cost = (itemsQty * pmt) + vFreight + adj;

          if (!fromParty || !toParty) continue;

          await client.query(
            `INSERT INTO freight_list (
              "fDate", "fromParty", "toParty", "transportName", items, "itemsQty", pmt, 
              distance, truck_number, carrier_type, basic_freight, variable_freight, 
              adjustment, total_cost, packing, freight_type, from_unit_id, to_unit_id
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
            [fDate, fromParty, toParty, transportName, items, itemsQty, pmt,
             row.distance || 0, row.truck_number || "", row.carrier_type || "",
             row.basic_freight || 0, vFreight, adj, total_cost,
             row.packing || "", row.freight_type || "Road",
             row.from_unit_id || null, row.to_unit_id || null]
          );
          inserted++;
        } catch (e) {
          failed.push({ row, error: e.message });
        }
      }
      await client.query("COMMIT");
      client.release();
      res.json({ success: true, inserted, failed });
    } catch (err) {
      console.error("Freight Excel error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default freightRouterFactory;
