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

const freightRouterFactory = (pool) => {
  console.log("--- FREIGHT_JS_VERSION: 101 (RESTORED LIST ROUTE) ---");
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();
  const strictLimiter = limiters.strict();

  // 0. CREATE (POST) - Added missing route
  router.post("/", moderateLimiter, async (req, res) => {
    try {
      const {
        fDate, fromParty, toParty, transportName, items, itemsQty, pmt, distance,
        truck_number, carrier_type, basic_freight, variable_freight, adjustment, 
        packing, freight_type
      } = req.body;

      // Auto-calculate total_cost
      // Formula: (Qty * Rate PMT) + Variable Freight + Adjustment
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
          packing, freight_type
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING *
      `;
      const result = await client.query(query, [
        fDate || new Date(), fromParty, toParty, transportName, items, itemsQty, pmt, distance,
        truck_number, carrier_type, basic_freight, variable_freight, adjustment, total_cost,
        packing, freight_type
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

      let query = 'SELECT * FROM freight_list';
      let countQuery = 'SELECT COUNT(*) FROM freight_list';
      let params = [limit, offset];

      if (search) {
        query += ' WHERE "fromParty" ILIKE $3 OR "toParty" ILIKE $3 OR items ILIKE $3';
        countQuery += ' WHERE "fromParty" ILIKE $1 OR "toParty" ILIKE $1 OR items ILIKE $1';
        params.push(`%${search}%`);
      }

      query += ' ORDER BY "fDate" DESC LIMIT $1 OFFSET $2';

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

  router.get("/suggestions", lenientLimiter, async (req, res) => {
    console.log("Suggestions API hit (V2-DISTINCT-ON) with query:", req.query);
    const { product, destination, is_sea } = req.query;

    if (!product || !destination) {
      return res.status(400).json({ error: "product and destination are required" });
    }

    try {
      const client = await pool.connect();

      // 1. Fetch Product Details (ID, Grade, Base Price)
      const prodRes = await client.query(
        "SELECT id, name, grade, price FROM products WHERE name ILIKE $1",
        [product]
      );
      if (prodRes.rows.length === 0) {
        client.release();
        return res.status(404).json({ error: "Product not found" });
      }
      const productData = prodRes.rows[0];

      // 2. Query Setup - SMART DESTINATION MATCHING
      const addrParts = (destination || "").split(',').map(p => p.trim());
      const cityRegion = addrParts.length >= 2 ? addrParts[addrParts.length - 2] : (addrParts[0] || "");
      const coreName = (addrParts[0] || "").replace(/pvt ltd|private limited|ltd|limited|co|corp|inc/gi, "").trim();
      const namePattern = coreName.split(' ').filter(w => w.length >= 2).slice(0, 2).join('%') || coreName;
      const searchableParts = addrParts.slice(1).map(p => `%${p}%`);

      // 2. Fetch Potential Origins and Logistics Settings
      const settingsRes = await client.query("SELECT value FROM global_settings WHERE key = 'logistics'");
      const settings = settingsRes.rows[0]?.value || { usd_to_inr: 83.5, default_cha_fixed: 5000, default_cha_variable: 2.5 };
      const usdToInr = settings.usd_to_inr;

      console.log(`[DEBUG] Suggestions request:
        Product: ${product}
        ProductData ID: ${productData.id}
        Destination: ${destination}
        CoreName: ${coreName}
        NamePattern: ${namePattern}
        AddrParts: ${JSON.stringify(addrParts)}
        SearchableParts: ${JSON.stringify(searchableParts)}`);

      const sourcingQ = `
        SELECT 
          f."fromParty" as name,
          COALESCE(NULLIF(u.address, ''), u.unit_name, f."fromParty") as origin_raw,
          f.pmt as road_freight_pmt,
          f.basic_freight,
          f.variable_freight,
          f.adjustment,
          f."itemsQty",
          f.items,
          COALESCE(u.ocean_freight, 0) as ocean_freight_usd,
          COALESCE(u.cha_charges, 0) as cha_charges_unit,
          COALESCE(lp.price, p.price) as ex_price,
          f.distance,
          f."fDate",
          f."toParty",
          p.grade as product_grade,
          u.id as unit_id,
          u.foreign_port,
          u.address as unit_address,
          u.unit_name,
          COALESCE(op.city, u.unit_name) as origin_city,
          COALESCE(op.state, u.state) as origin_state,
          tp.city as to_city,
          tp.state as to_state
        FROM freight_list f
        JOIN products p ON (f.items ILIKE '%' || p.name || '%' OR p.name ILIKE '%' || f.items || '%')
        LEFT JOIN unit_list u ON (
          TRIM(u.name) ILIKE '%' || TRIM(f."fromParty") || '%'
          OR TRIM(f."fromParty") ILIKE '%' || TRIM(u.name) || '%'
          OR TRIM(regexp_replace(f."fromParty", '(?i)\s+(PRIVATE LIMITED|PVT LTD|PVT\.? LTD\.?|LIMITED|LTD|CO|CORP|INC|TRADING|COMPANY|EXTRACTIONS|INDUSTRIES|SOLUTIONS|PRODUCT|VENTURES|BIOPRODUCTS|BIOFUEL|AGRO|REFINERY|HOSPITALITY)\.?$', '', 'g')) ILIKE '%' || TRIM(regexp_replace(u.name, '(?i)\s+(PRIVATE LIMITED|PVT LTD|PVT\.? LTD\.?|LIMITED|LTD|CO|CORP|INC|TRADING|COMPANY|EXTRACTIONS|INDUSTRIES|SOLUTIONS|PRODUCT|VENTURES|BIOPRODUCTS|BIOFUEL|AGRO|REFINERY|HOSPITALITY)\.?$', '', 'g')) || '%'
        )
        LEFT JOIN main_party_list op ON (
          TRIM(op.bname) ILIKE '%' || TRIM(f."fromParty") || '%'
          OR TRIM(f."fromParty") ILIKE '%' || TRIM(op.bname) || '%'
          OR TRIM(regexp_replace(f."fromParty", '(?i)\s+(PRIVATE LIMITED|PVT LTD|PVT\.? LTD\.?|LIMITED|LTD|CO|CORP|INC|TRADING|COMPANY|EXTRACTIONS|INDUSTRIES|SOLUTIONS|PRODUCT|VENTURES|BIOPRODUCTS|BIOFUEL|AGRO|REFINERY|HOSPITALITY)\.?$', '', 'g')) ILIKE '%' || TRIM(regexp_replace(op.bname, '(?i)\s+(PRIVATE LIMITED|PVT LTD|PVT\.? LTD\.?|LIMITED|LTD|CO|CORP|INC|TRADING|COMPANY|EXTRACTIONS|INDUSTRIES|SOLUTIONS|PRODUCT|VENTURES|BIOPRODUCTS|BIOFUEL|AGRO|REFINERY|HOSPITALITY)\.?$', '', 'g')) || '%'
        )
        LEFT JOIN main_party_list tp ON (
          TRIM(tp.bname) ILIKE '%' || TRIM(f."toParty") || '%'
          OR TRIM(f."toParty") ILIKE '%' || TRIM(tp.bname) || '%'
          OR TRIM(regexp_replace(f."toParty", '(?i)\s+(PRIVATE LIMITED|PVT LTD|PVT\.? LTD\.?|LIMITED|LTD|CO|CORP|INC|TRADING|COMPANY|EXTRACTIONS|INDUSTRIES|SOLUTIONS|PRODUCT|VENTURES|BIOPRODUCTS|BIOFUEL|AGRO|REFINERY|HOSPITALITY)\.?$', '', 'g')) ILIKE '%' || TRIM(regexp_replace(tp.bname, '(?i)\s+(PRIVATE LIMITED|PVT LTD|PVT\.? LTD\.?|LIMITED|LTD|CO|CORP|INC|TRADING|COMPANY|EXTRACTIONS|INDUSTRIES|SOLUTIONS|PRODUCT|VENTURES|BIOPRODUCTS|BIOFUEL|AGRO|REFINERY|HOSPITALITY)\.?$', '', 'g')) || '%'
        )
        LEFT JOIN (
           SELECT DISTINCT ON (unit_id, product_id) unit_id, price, created_at
           FROM product_prices
           WHERE product_id = $1
           ORDER BY unit_id, product_id, created_at DESC
        ) lp ON lp.unit_id = u.id
        WHERE p.name = $2
          AND (
            f."toParty" ILIKE $3 
            OR f."toParty" ILIKE ANY($4::text[])
          )
        ORDER BY f."fDate" DESC
      `;
      
      const sourcingRes = await client.query(sourcingQ, [
        productData.id,
        product,
        `%${namePattern}%`,
        searchableParts,
      ]);

      console.log(`[DEBUG] Query returned ${sourcingRes.rows.length} rows`);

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
        const deliveredPrice = (freight || 0) + exPrice;
        const rGrade = r.product_grade || "";
        const pGrade = productData.grade || "";
        
        // Match Type Logic
        const cleanToParty = (r.toParty || "").toLowerCase().replace(/pvt ltd|private limited|ltd|limited|co|corp|inc|[.,]/gi, "").trim();
        const cleanSearchName = coreName.toLowerCase().replace(/[.,]/g, "").trim();
        const isExactName = cleanToParty.includes(cleanSearchName) || cleanSearchName.includes(cleanToParty);

        // ENRICH ORIGIN ADDRESS & PARSE CITY/STATE
        let originAddress = r.origin_raw;
        const partyContext = [r.origin_city, r.origin_state].filter(Boolean).join(', ');
        
        if (r.unit_name && r.unit_address && r.unit_address.length < 15) {
          originAddress = `${r.unit_name}, ${r.unit_address}`;
        } else if (r.unit_address) {
          originAddress = r.unit_address;
        }

        // Add party context if missing
        if (partyContext && !originAddress.toLowerCase().includes((r.origin_city || "").toLowerCase())) {
          originAddress = `${originAddress}, ${partyContext}`;
        }

        // --- SMART GEOGRAPHIC PARSING ---
        let city = r.origin_city;
        let state = r.origin_state;

        // If city/state are still null or N/A, try to extract from unit_name or originAddress
        const fullAddr = (r.unit_name || originAddress || "").trim();
        const addrParts = fullAddr.split(",").map(p => p.trim());
        
        if (!city || city === "N/A") {
          // If u.unit_name looks like "City, Local, State", first part is city
          if (addrParts.length > 0 && addrParts[0]) {
             city = addrParts[0];
          }
        }

        if (!state || state === "N/A") {
          // Look for state in the last parts of the address
          const stateDict = {
            "AP": "Andhra Pradesh", "AR": "Arunachal Pradesh", "AS": "Assam", "BR": "Bihar", "CT": "Chhattisgarh",
            "GA": "Goa", "GJ": "Gujarat", "HR": "Haryana", "HP": "Himachal Pradesh", "JH": "Jharkhand",
            "KA": "Karnataka", "KL": "Kerala", "MP": "Madhya Pradesh", "MH": "Maharashtra", "MN": "Manipur",
            "ML": "Meghalaya", "MZ": "Mizoram", "NL": "Nagaland", "OR": "Odisha", "OD": "Odisha", "PB": "Punjab",
            "RJ": "Rajasthan", "SK": "Sikkim", "TN": "Tamil Nadu", "TG": "Telangana", "TR": "Tripura",
            "UP": "Uttar Pradesh", "UK": "Uttarakhand", "WB": "West Bengal"
          };
          
          // Try to find a state name or code in the address
          for (const segment of addrParts.reverse()) {
            // Check for direct matches in our dictionary codes
            const codeMatch = segment.match(/\b(AP|AR|AS|BR|CT|GA|GJ|HR|HP|JH|KA|KL|MP|MH|MN|ML|MZ|NL|OR|OD|PB|RJ|SK|TN|TG|TR|UP|UK|WB)\b/i);
            if (codeMatch) {
              state = stateDict[codeMatch[1].toUpperCase()];
              break;
            }
            // Check for full state name matches
            for (const fullName of Object.values(stateDict)) {
              if (segment.toLowerCase().includes(fullName.toLowerCase())) {
                state = fullName;
                break;
              }
            }
            if (state && state !== "N/A") break;
          }
        }

        // Construct the final detailed origin address
        let finalOrigin = originAddress;
        if (city && city !== "N/A" && !finalOrigin.toLowerCase().includes(city.toLowerCase())) {
          finalOrigin = `${finalOrigin}, ${city}`;
        }
        if (state && state !== "N/A" && !finalOrigin.toLowerCase().includes(state.toLowerCase())) {
          finalOrigin = `${finalOrigin}, ${state}`;
        }

        return {
          name: r.name,
          origin: isSea ? (r.foreign_port || finalOrigin) : finalOrigin,
          city: city || "N/A", // Keep for internal use if needed
          state: state || "N/A",
          freight: freight,
          exPrice: r.ex_price,
          deliveredPrice: deliveredPrice,
          distance: r.distance,
          info: `Grade: ${r.product_grade || 'All'} | Mode: ${isSea ? 'Sea' : 'Road'} | Last quoted: ${new Date(r.fDate).toLocaleDateString()}`,
          item: r.items,
          destination: r.toParty,
          source: "intelligent-sourcing",
          gradeMatch: (rGrade === pGrade || (!rGrade && !pGrade)) ? 1 : 0,
          isExactName: isExactName,
          fDate: r.fDate,
          breakdown: {
            pmt_cost: r.road_freight_pmt,
            basic_freight: Number(r.basic_freight || 0) || (Number(r.road_freight_pmt || 0) * Number(r.itemsQty || 0)),
            variable_freight: r.variable_freight || 0,
            adjustment: r.adjustment || 0,
            items_qty: r.itemsQty,
            payload_tons: r.itemsQty, 
            distance_km: r.distance || 0,
            total_trip_cost: (Number(r.road_freight_pmt || 0) * Number(r.itemsQty || 0)) + Number(r.variable_freight || 0) + Number(r.adjustment || 0)
          }
        };
      });

      // Deduplicate - keep only the latest record for each distinct manufacturer + terminal (origin)
      const uniqueResultsMap = new Map();
      scoredResults.forEach(item => {
        const nameKey = (item.name || "").trim().toLowerCase();
        const originKey = (item.origin || "").trim().toLowerCase();
        // The composite key defines a "terminal"
        const compositeKey = `${nameKey}|${originKey}`;
        
        const existing = uniqueResultsMap.get(compositeKey);
        const currentDate = item.fDate ? new Date(item.fDate) : null;
        const existingDate = (existing && existing.fDate) ? new Date(existing.fDate) : null;
        
        // Pick the record with the most recent fDate for this terminal
        if (!existing || (currentDate && (!existingDate || currentDate > existingDate))) {
          uniqueResultsMap.set(compositeKey, item);
        }
      });
      const deDupedResults = Array.from(uniqueResultsMap.values());

      // Sort by Delivered Price
      deDupedResults.sort((a, b) => a.deliveredPrice - b.deliveredPrice);

      let finalMatched = deDupedResults.filter(r => r.isExactName).slice(0, 10);
      let finalSimilar = deDupedResults.filter(r => !r.isExactName).slice(0, 10);

      // 4. Fallback/Others (Google Places ONLY as requested)
      let othersFinal = [];
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;

      console.log(`[DEBUG] Google Search? Key Exists: ${!!apiKey} | CityRegion: ${cityRegion}`);

      if (apiKey) {
        try {
          const searchQuery = `${product} manufacturer or supplier in ${cityRegion}`;
          const gUrl = "https://places.googleapis.com/v1/places:searchText";
          
          console.log(`[DEBUG] Calling New Google Places (searchText): ${searchQuery}`);
          
          const gRes = await axios.post(gUrl, {
            textQuery: searchQuery,
            maxResultCount: 15
          }, {
            headers: {
              "Content-Type": "application/json",
              "X-Goog-Api-Key": apiKey,
              "X-Goog-FieldMask": "places.displayName,places.formattedAddress,places.internationalPhoneNumber,places.websiteUri"
            }
          });
          
          console.log(`[DEBUG] New Google API Results: ${gRes.data?.places?.length || 0}`);

          if (gRes.data?.places?.length > 0) {
            const existingNames = new Set([
              ...finalMatched.map(r => r.name.toLowerCase()),
              ...finalSimilar.map(r => r.name.toLowerCase())
            ]);

            othersFinal = gRes.data.places
              .filter(p => !existingNames.has(p.displayName?.text?.toLowerCase()))
              .slice(0, 15).map(p => ({
                name: p.displayName?.text || "Unknown Manufacturer",
                origin: p.formattedAddress,
                freight: 0,
                exPrice: 0,
                deliveredPrice: 0,
                distance: 0,
                phone: p.internationalPhoneNumber || "N/A",
                website: p.websiteUri || "",
                info: "New manufacturer from Google",
                source: "google"
              }));
            
            console.log(`[DEBUG] After Deduplication: ${othersFinal.length} rows`);
          }
        } catch (gErr) {
          console.error("[DEBUG] Google Places Exception:", gErr.message);
          if (gErr.response) console.error("[DEBUG] Google API Error Details:", JSON.stringify(gErr.response.data));
        }
      }

      client.release();
      console.log(`[DEBUG] Final Response: 
        Matched: ${finalMatched.length} 
        Similar: ${finalSimilar.length} 
        Others: ${othersFinal.length}`);
      res.json({
        matched: finalMatched,
        similar: finalSimilar,
        others: othersFinal.slice(0, 15)
      });
    } catch (err) {
      console.error("Suggestions API Error:", err);
      res.status(500).json({ error: "Failed to fetch suggestions" });
    }
  });

  // Calculate freight cost using Python model (Rule-based or ML)
  router.post("/predict", moderateLimiter, async (req, res) => {
    const { distance_km, vehicle_type } = req.body;

    if (!distance_km || !vehicle_type) {
      return res.status(400).json({ error: "distance_km and vehicle_type are required" });
    }

    try {
      const pythonScriptPath = path.join(__dirname, "..", "freight_model_ml.py");
      const modelPath = path.join(__dirname, "..", "model.joblib");

      if (fs.existsSync(modelPath)) {
        const pythonExe = process.env.PYTHON_PATH || (process.platform === "win32" ? String.raw`C:\Python311\python.exe` : "/usr/bin/python3");
        const py = spawn(pythonExe, [pythonScriptPath, "predict", "--distance", distance_km.toString(), "--vehicle", vehicle_type]);
        let out = "";
        py.stdout.on("data", (d) => (out += d.toString()));
        py.on("close", (code) => {
          if (code !== 0) {
            const { totalCost, breakdown } = estimateRuleBased(distance_km, vehicle_type);
            return res.json({ source: "rule-based", estimatedCost: totalCost, breakdown: breakdown });
          }
          try {
            const parsed = JSON.parse(out.trim());
            const payloadTons = vehicle_type === "Mini Truck" ? 1.5 : (vehicle_type === "Trailer" ? 30 : 25);
            const pmt = Math.round(parsed.predicted_cost / payloadTons);
            return res.json({ source: "ml", estimatedCost: pmt, breakdown: { pmt_cost: pmt, total_trip_cost: parsed.predicted_cost, payload_tons: payloadTons } });
          } catch (e) {
            const { totalCost, breakdown } = estimateRuleBased(distance_km, vehicle_type);
            return res.json({ source: "rule-based", estimatedCost: totalCost, breakdown: breakdown });
          }
        });
      } else {
        const { totalCost, breakdown } = estimateRuleBased(distance_km, vehicle_type);
        res.json({ source: "rule-based", estimatedCost: totalCost, breakdown: breakdown });
      }
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // Helper: Rule-based cost estimation (fallback)
  const estimateRuleBased = (distance, vehicleType) => {
    const rates = { "Standard Truck": 50, Container: 80, Trailer: 100, "Mini Truck": 35 };
    const baseRate = rates[vehicleType] || 50;
    const baseCost = distance * baseRate;
    const fuelSurcharge = baseCost * 0.1;
    const driverAllowance = distance > 500 ? 1000 : 500;

    const payloadTons = vehicleType === "Mini Truck" ? 1.5 : (vehicleType === "Trailer" ? 30 : 25);
    const total = Math.round(baseCost + fuelSurcharge + driverAllowance);
    const pmt = Math.round(total / payloadTons);

    return {
      totalCost: pmt, // Frontend expects PMT here as 'cost'
      breakdown: {
        base_rate: baseRate,
        base_cost: Math.round(baseCost),
        fuel_surcharge_amount: Math.round(fuelSurcharge),
        driver_allowance: driverAllowance,
        payload_tons: payloadTons,
        distance_km: distance,
        total_trip_cost: total,
        pmt_cost: pmt,
      }
    };
  }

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
        packing, freight_type
      } = req.body;

      // Re-calculate total_cost if values changed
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
          packing = COALESCE($15, packing), freight_type = COALESCE($16, freight_type)
        WHERE id = $17 RETURNING *`,
        [
          fDate, fromParty, toParty, transportName, items, itemsQty, pmt, distance,
          truck_number, carrier_type, basic_freight, variable_freight, adjustment, total_cost,
          packing, freight_type, id
        ]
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
          // Mapping fields from common Excel headers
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
              adjustment, total_cost, packing, freight_type
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
            [
              fDate, fromParty, toParty, transportName, items, itemsQty, pmt,
              row.distance || 0,
              row.truck_number || "",
              row.carrier_type || "",
              row.basic_freight || 0,
              vFreight,
              adj,
              total_cost,
              row.packing || "",
              row.freight_type || "Road"
            ]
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
