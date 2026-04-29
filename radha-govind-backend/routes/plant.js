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

// Helper: Distance Calculation
const getDistanceFromLatLonInKm = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) *
    Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) *
    Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
const deg2rad = (deg) => {
  return deg * (Math.PI / 180);
}

const plantRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  router.get("/nearby", lenientLimiter, async (req, res) => {
    const {
      lat,
      lng,
      destination,
      radius = 50,
      limit = 20,
      offset = 0,
      state,
    } = req.query;

    if (!lat || !lng || !destination) {
      return res
        .status(400)
        .json({ message: "Required: lat, lng, destination" });
    }

    const searchRadius = Number.parseFloat(radius);
    const userLat = Number.parseFloat(lat);
    const userLng = Number.parseFloat(lng);
    const searchCity = destination.toLowerCase().trim(); // User pota City (small letters)

    let suggestions = [];

    try {
      const client = await pool.connect();

      // --- 🟢 LEVEL 1: HISTORY CHECK ---
      const historyQuery = `SELECT * FROM freight_list WHERE "toParty" ILIKE $1 ORDER BY "fDate" DESC LIMIT 3`;
      const historyResult = await client.query(historyQuery, [
        `%${destination}%`,
      ]);

      if (historyResult.rows.length > 0) {
        suggestions.push({
          source: "HISTORY",
          message: "Found in Past Records 🕒",
          data: historyResult.rows.map((row) => ({
            name: row.fromParty,
            price: row.pmt,
            location: row.transportName,
          })),
        });
      }

      // --- 🔵 LEVEL 2: INTERNAL DB CHECK (Updated Logic) ---
      const plantQuery = `SELECT * FROM unit_list`;
      const plantResult = await client.query(plantQuery);

      let filtered = plantResult.rows;

      if (state) {
        filtered = filtered.filter(
          (p) => p.state && p.state.toLowerCase() === state.toLowerCase()
        );
      }

      const nearbyPlants = filtered.filter((plant) => {
        // Case A: Coordinates Iruka? (Distance Check)
        if (plant.coords) {
          const [pLat, pLng] = plant.coords.split(",").map(Number);
          const dist = getDistanceFromLatLonInKm(userLat, userLng, pLat, pLng);
          if (dist <= searchRadius) {
            plant.matchType = `${dist.toFixed(1)} km away`;
            return true;
          }
        }

        // Case B: Coordinates Illaya? (Text/City Check) - NEW LOGIC!
        // Plant location "Salem" nu irundhu, user "Salem" keta, idhu match aagum.
        if (plant.unit_name?.toLowerCase().includes(searchCity)) {
          plant.matchType = "City Name Match";
          return true;
        }

        return false;
      });

      if (nearbyPlants.length > 0) {
        const sliced = nearbyPlants.slice(
          Number.parseInt(offset),
          Number.parseInt(offset) + Number.parseInt(limit)
        );
        suggestions.push({
          source: "INTERNAL_DB",
          message: "Found in Your Database 🏢",
          data: sliced.map((p) => ({
            name: p.name,
            location: p.unit_name,
            distance: p.matchType, // "5 km away" or "City Name Match"
            handler: p["Handler Name"],
          })),
        });
      }

      // --- 🟠 LEVEL 3: GOOGLE API ---
      if (process.env.GOOGLE_MAPS_API_KEY) {
        try {
          const googleUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=manufacturer+near+${destination}&key=${process.env.GOOGLE_MAPS_API_KEY}`;
          const googleRes = await axios.get(googleUrl);

          if (googleRes.data.results.length > 0) {
            suggestions.push({
              source: "GOOGLE_API",
              message: "Found via Google Live Search 🌍",
              data: googleRes.data.results.slice(0, 5).map((place) => ({
                name: place.name,
                location: place.formatted_address,
                rating: place.rating,
              })),
            });
          }
        } catch (gErr) {
          console.error("Google API Err:", gErr.message);
        }
      }

      client.release();
      res.json({ success: true, suggestions });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // --- OTHER ROUTES (Keep POST/GET as is) ---
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 100;
      const offset = (page - 1) * limit;
      const client = await pool.connect();

      const data = await client.query(
        `SELECT u.*,
                COALESCE(p.bname, p.pname, u.party) AS party_name,
                u.unit_name AS location,
                pr.name AS product_name,
                (
                  SELECT json_agg(json_build_object(
                    'handler_name', uh.handler_name,
                    'mobile', uh.mobile,
                    'designation', uh.designation,
                    'email', uh.email
                  ))
                  FROM unit_handlers uh WHERE uh.unit_id = u.id
                ) AS handlers,
                -- legacy flat handler columns as fallback
                u."Handler Name" AS legacy_handler_name,
                u."Handler Mobile" AS legacy_handler_mobile,
                u."Handler Designation" AS legacy_handler_designation,
                u."Handler E-Mail" AS legacy_handler_email
         FROM unit_list u
         LEFT JOIN main_party_list p ON u.party_id = p.id
         LEFT JOIN products pr ON u.item_id = pr.id
         ORDER BY u.name ASC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      );
      const countRes = await client.query('SELECT COUNT(*) FROM unit_list');
      client.release();
      res.json({ data: data.rows, totalCount: parseInt(countRes.rows[0].count) });
    } catch (err) {
      console.error("Plant GET error:", err.message);
      res.status(500).json({ error: "Failed to fetch plants", details: err.message });
    }
  });

  router.post("/", moderateLimiter, async (req, res) => {
    try {
      const {
        name,
        party_id,
        location,
        address,
        gst_no,
        coords,
        is_overseas,
        foreign_port,
        ocean_freight,
        cha_charges,
        google_link,
        designation,
        item_id,
        broker_name,
        unit_group,
        comments,
        state,
        handlers // Array of {handler_name, designation, mobile, email}
      } = req.body;

      const client = await pool.connect();
      
      // Auto-generate unit_code
      let unit_code = "";
      if (party_id) {
        const countRes = await client.query("SELECT COUNT(*) FROM unit_list WHERE party_id = $1", [party_id]);
        const count = parseInt(countRes.rows[0].count) + 1;
        unit_code = `P${party_id}U${count}`;
      }

      await client.query("BEGIN");
      
      const query = `
        INSERT INTO unit_list (
          name, party_id, unit_name, address, gstno, coords, 
          is_overseas, foreign_port, ocean_freight, cha_charges,
          unit_code, google_link, designation, item_id,
          broker_name, unit_group, comments, state
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
        RETURNING *
      `;
      const result = await client.query(query, [
        name, party_id, location, address, gst_no, coords, 
        is_overseas || false, foreign_port, ocean_freight || 0, cha_charges || 0,
        unit_code, google_link, designation, item_id,
        broker_name, unit_group, comments, state
      ]);
      
      const unitId = result.rows[0].id;

      // Insert handlers if provided
      if (Array.isArray(handlers) && handlers.length > 0) {
        for (const h of handlers) {
          await client.query(
            `INSERT INTO unit_handlers (unit_id, handler_name, designation, mobile, email)
             VALUES ($1, $2, $3, $4, $5)`,
            [unitId, h.handler_name, h.designation, h.mobile, h.email]
          );
        }
      }

      await client.query("COMMIT");
      client.release();
      res.status(201).json({ success: true, data: { ...result.rows[0], handlers } });
    } catch (e) {
      console.error("Plant POST error:", e);
      res.status(500).json({ error: "Failed to add unit", details: e.message });
    }
  });

  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      // Avoid logging user-controlled data
      const client = await pool.connect();
      const result = await client.query(
        "DELETE FROM unit_list WHERE id = $1 RETURNING *",
        [id]
      );
      client.release();
      if (!result || result.rowCount === 0) {
        return res.status(404).json({ message: "Plant not found", id });
      }
      res.json({ message: "Deleted successfully", data: result.rows[0] });
    } catch (err) {
      console.error("Error deleting plant:", err?.message);
      res.status(500).json({ error: err?.message });
    }
  });

  // UPDATE PLANT BY ID
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const {
        name,
        party_id,
        location,
        address,
        gst_no,
        coords,
        is_overseas,
        foreign_port,
        ocean_freight,
        cha_charges,
        google_link,
        designation,
        item_id,
        broker_name,
        unit_group,
        comments,
        state,
        handlers
      } = req.body;

      const client = await pool.connect();
      await client.query("BEGIN");

      const result = await client.query(
        `UPDATE unit_list SET 
          name = COALESCE($1, name),
          party_id = COALESCE($2, party_id),
          unit_name = COALESCE($3, unit_name),
          address = COALESCE($4, address),
          gstno = COALESCE($5, gstno),
          coords = COALESCE($6, coords),
          is_overseas = COALESCE($7, is_overseas),
          foreign_port = COALESCE($8, foreign_port),
          ocean_freight = COALESCE($9, ocean_freight),
          cha_charges = COALESCE($10, cha_charges),
          google_link = COALESCE($11, google_link),
          designation = COALESCE($12, designation),
          item_id = COALESCE($13, item_id),
          broker_name = COALESCE($14, broker_name),
          unit_group = COALESCE($15, unit_group),
          comments = COALESCE($16, comments),
          state = COALESCE($17, state)
        WHERE id = $18
        RETURNING *`,
        [
          name, party_id, location, address, gst_no, coords,
          is_overseas, foreign_port, ocean_freight, cha_charges,
          google_link, designation, item_id, 
          broker_name, unit_group, comments, state, id
        ]
      );

      if (Array.isArray(handlers)) {
        // Simple approach: delete and re-insert handlers
        await client.query("DELETE FROM unit_handlers WHERE unit_id = $1", [id]);
        for (const h of handlers) {
          await client.query(
            `INSERT INTO unit_handlers (unit_id, handler_name, designation, mobile, email)
             VALUES ($1, $2, $3, $4, $5)`,
            [id, h.handler_name, h.designation, h.mobile, h.email]
          );
        }
      }

      await client.query("COMMIT");
      client.release();

      if (!result || result.rowCount === 0) {
        return res.status(404).json({ message: "Unit not found", id });
      }
      res.json({
        success: true,
        message: "Updated successfully",
        data: { ...result.rows[0], handlers },
      });
    } catch (err) {
      console.error("Error updating unit:", err?.message);
      res.status(500).json({ error: err?.message });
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
          const name = row.name || row["Unit Name"] || row.Name;
          if (!name) continue;

          // Auto-generate unit_code if not provided
          let unit_code = row.unit_code || "";
          const party_id = row.party_id;
          if (!unit_code && party_id) {
            const countRes = await client.query("SELECT COUNT(*) FROM unit_list WHERE party_id = $1", [party_id]);
            unit_code = `P${party_id}U${parseInt(countRes.rows[0].count) + 1 + inserted}`;
          }

          await client.query(
            `INSERT INTO unit_list (
              name, party_id, unit_name, address, gstno, coords, 
              is_overseas, foreign_port, ocean_freight, cha_charges,
              unit_code, google_link, designation, item_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
            [
              name, 
              party_id || null, 
              row.unit_name || row.location || "", 
              row.address || "", 
              row.gst_no || row.gstno || "", 
              row.coords || "", 
              row.is_overseas === "true" || row.is_overseas === true,
              row.foreign_port || "",
              row.ocean_freight || 0,
              row.cha_charges || 0,
              unit_code,
              row.google_link || "",
              row.designation || "",
              row.item_id || null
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
      console.error("Plant Excel error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default plantRouterFactory;

