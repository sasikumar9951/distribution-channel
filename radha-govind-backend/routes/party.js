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

// ...existing code...
const partyRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // This path is now relative to '/api/party'
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 12
      const page = Number.parseInt(req.query.page) || 1;
      const limit = Math.min(Number.parseInt(req.query.limit) || 100, 1000);
      const offset = (page - 1) * limit;
      const client = await pool.connect();
      const dataQuery = `
        SELECT 
          id,
          pname, bname, businesstype, partytype, address, local, city, state, 
          pincode, contactno, hname, desig, "hNo", email, msmestatus, items, "group"
        FROM main_party_list 
        ORDER BY pname ASC 
        LIMIT $1 OFFSET $2
      `;
      const dataResult = await client.query(dataQuery, [limit, offset]);
      const countQuery = "SELECT COUNT(*) FROM main_party_list";
      const countResult = await client.query(countQuery);
      const totalCount = Number.parseInt(countResult.rows[0].count);
      client.release();
      res.json({ data: dataResult.rows, totalCount: totalCount });
    } catch (err) {
      console.error("Error in /api/party:", err);
      res.status(500).json({
        message: "Failed to get party data!",
        error: err.message,
      });
    }
  });

  // GET Party with all its units (Party → Units view)
  router.get("/:id/units", lenientLimiter, async (req, res) => {
    try {
      const client = await pool.connect();
      const partyRes = await client.query("SELECT * FROM main_party_list WHERE id = $1", [req.params.id]);
      if (partyRes.rows.length === 0) {
        client.release();
        return res.status(404).json({ error: "Party not found" });
      }
      const unitsRes = await client.query(
        `SELECT u.*, 
          (SELECT json_agg(uh.*) FROM unit_handlers uh WHERE uh.unit_id = u.id) as handlers
         FROM unit_list u WHERE u.party_id = $1 ORDER BY u.name`,
        [req.params.id]
      );
      client.release();
      res.json({ party: partyRes.rows[0], units: unitsRes.rows, unitCount: unitsRes.rowCount });
    } catch (err) {
      console.error("Party units error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET: Check for duplicate/similar party names (fuzzy)
  router.get("/check-duplicate", lenientLimiter, async (req, res) => {
    const { name } = req.query;
    if (!name) return res.status(400).json({ error: "name is required" });
    try {
      const client = await pool.connect();
      // Strip common suffixes for fuzzy matching
      const cleaned = name.replace(/\s*(pvt\.?\s*ltd\.?|private\s*limited|ltd\.?|limited|co\.?|corp\.?|inc\.?)\s*$/gi, "").trim();
      const result = await client.query(
        `SELECT id, pname, city, state FROM main_party_list 
         WHERE pname ILIKE $1 OR pname ILIKE $2
         ORDER BY pname LIMIT 5`,
        [`%${cleaned}%`, `%${name}%`]
      );
      client.release();
      res.json({
        hasDuplicates: result.rows.length > 0,
        matches: result.rows,
        message: result.rows.length > 0 
          ? `Warning: ${result.rows.length} similar party name(s) found` 
          : "No duplicates found"
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
  // Suggest manufacturers using 3-tier logic: history -> DB -> Google Places
  router.get("/suggest-manufacturer", lenientLimiter, async (req, res) => {
    // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 43
    const destination = req.query.destination;
    const limit = Number.parseInt(req.query.limit) || 10;
    const offset = Number.parseInt(req.query.offset) || 0;
    const state = req.query.state || null;

    if (!destination)
      return res.status(400).json({ error: "destination is required" });

    try {
      const client = await pool.connect();

      // STEP 1: History - check freight history
      const histQ = `
        SELECT * FROM freight_list
        WHERE "toParty" ILIKE $1
        ORDER BY "fDate" DESC
        LIMIT 1
      `;
      const histRes = await client.query(histQ, [`%${destination}%`]);
      if (histRes.rows.length > 0) {
        const record = histRes.rows[0];
        client.release();
        return res.json({
          source: "history",
          items: [
            {
              name: record.fromParty,
              address: record.fromAddress || record.fromParty,
              info: "Found from past freight history",
              lat: record.fromLat || null,
              lng: record.fromLng || null,
            },
          ],
        });
      }

      // STEP 2: Database search - search main_party_list and master_data for manufacturers
      // Try main_party_list first with pagination and optional state
      let dbQ = `
        SELECT pname as name, address, city, state, pincode, businesstype
        FROM main_party_list
        WHERE (city ILIKE $1 OR local ILIKE $1 OR pname ILIKE $1 OR address ILIKE $1)
        -- Filter removed to allow Distillery, Traders, etc.
      `;
      const dbParams = [`%${destination}%`];
      if (state) {
        dbQ += ` AND state ILIKE $${dbParams.length + 1}`;
        dbParams.push(`%${state}%`);
      }
      // count
      const countQ = `SELECT COUNT(*) AS count FROM (${dbQ}) t`;
      dbQ += ` ORDER BY pname ASC LIMIT $${dbParams.length + 1} OFFSET $${dbParams.length + 2
        }`;
      dbParams.push(limit, offset);

      const dbRes = await client.query(dbQ, dbParams);
      const countRes = await client.query(
        countQ,
        dbParams.slice(0, -2)
      );
      const total = Number.parseInt(countRes.rows[0]?.count ?? 0);

      if (dbRes.rows.length > 0) {
        client.release();
        return res.json({
          source: "database",
          items: dbRes.rows.map((r) => ({
            name: r.name,
            address: r.address,
            city: r.city,
            state: r.state,
            pincode: r.pincode,
          })),
          totalCount: total,
          limit,
          offset,
        });
      }

      // If master_data table exists, try it as well (defensive) with pagination
      try {
        let mdQ = `SELECT name, address, city, state, pincode FROM master_data WHERE (city ILIKE $1 OR name ILIKE $1 OR address ILIKE $1)`;
        const mdParams = [`%${destination}%`];
        if (state) {
          mdQ += ` AND state ILIKE $${mdParams.length + 1}`;
          mdParams.push(`%${state}%`);
        }
        const mdCountQ = `SELECT COUNT(*) AS count FROM (${mdQ}) t`;
        mdQ += ` ORDER BY name ASC LIMIT $${mdParams.length + 1} OFFSET $${mdParams.length + 2
          }`;
        mdParams.push(limit, offset);
        const mdRes = await client.query(mdQ, mdParams);
        const mdCountRes = await client.query(
          mdCountQ,
          mdParams.slice(0, -2)
        );
        const mdTotal = Number.parseInt(
          mdCountRes.rows[0]?.count ?? 0
        );
        if (mdRes.rows.length > 0) {
          client.release();
          return res.json({
            source: "database",
            items: mdRes.rows,
            totalCount: mdTotal,
            limit,
            offset,
          });
        }
      } catch (e) {
        // Optionally log error for debugging, but do not expose to user
        console.warn('Error querying master_data:', e?.message || e);
      }

      // STEP 3: Google Places fallback
      const apiKey = process.env.GOOGLE_MAPS_API_KEY;
      if (!apiKey) {
        client.release();
        return res.status(404).json({
          error: "No suggestions found and GOOGLE_MAPS_API_KEY not configured",
        });
      }

      // Use Text Search: 'manufacturer near [destination]'
      const query = `manufacturer near ${destination}`;
      const url = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(
        query
      )}&key=${apiKey}`;
      const gRes = await axios.get(url);
      client.release();

      if (gRes.data?.results?.length > 0) {
        // Prefer negative index for slice
        const items = gRes.data.results.slice(-10).map((p) => ({
          name: p.name,
          address: p.formatted_address,
          place_id: p.place_id,
          lat: p.geometry?.location?.lat || null,
          lng: p.geometry?.location?.lng || null,
          rating: p.rating || null,
          source: "google",
        }));
        return res.json({ source: "google", items });
      }

      // Nothing found
      return res.json({ source: "none", items: [] });
    } catch (err) {
      // Only log error message, not user-controlled data
      console.error("Suggest Manufacturer Error:", err?.message || err);
      return res.status(500).json({ error: "Suggestion search failed" });
    }
  });

  // POST - Create new party
  router.post("/", moderateLimiter, async (req, res) => {
    try {
      const {
        pname,
        bname,
        businesstype,
        partytype,
        address,
        local,
        city,
        state,
        pincode,
        contactno,
        hname,
        desig,
        hNo,
        email,
        msmestatus,
        items,
        group,
        group_name,
        party_type,
        broker_name,
        business_type,
        external_link,
        google_location_link
      } = req.body;

      if (!pname) {
        return res.status(400).json({ error: "Party name (pname) is required" });
      }

      const client = await pool.connect();

      // Check for uniqueness
      const checkResult = await client.query("SELECT id FROM main_party_list WHERE pname = $1", [pname]);
      if (checkResult.rows.length > 0) {
        client.release();
        return res.status(400).json({ error: "A party with this name already exists." });
      }

      const query = `
        INSERT INTO main_party_list (
          pname, bname, businesstype, partytype, address, local, city, state, 
          pincode, contactno, hname, desig, "hNo", email, msmestatus, items, "group",
          group_name, party_type, broker_name, business_type, external_link, google_location_link
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23) 
        RETURNING *
      `;

      const result = await client.query(query, [
        pname,
        bname,
        businesstype,
        partytype,
        address,
        local,
        city,
        state,
        pincode,
        contactno,
        hname,
        desig,
        hNo,
        email,
        msmestatus,
        items,
        group,
        group_name,
        party_type,
        broker_name,
        business_type,
        external_link,
        google_location_link
      ]);

      client.release();
      res.status(201).json({ success: true, data: result.rows[0] });
    } catch (err) {
      console.error("Error creating party:", err);
      res.status(500).json({ error: "Failed to create party", details: err.message });
    }
  });

  // PUT - Update party by ID (using proper id column)
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 201
      const id = req.params.id;
      const {
        pname,
        bname,
        businesstype,
        partytype,
        address,
        local,
        city,
        state,
        pincode,
        contactno,
        hname,
        desig,
        hNo,
        email,
        msmestatus,
        items,
        group,
        group_name,
        party_type,
        broker_name,
        business_type,
        external_link,
        google_location_link
      } = req.body;

      const client = await pool.connect();

      // Check for uniqueness
      if (pname) {
        const checkQuery = "SELECT id FROM main_party_list WHERE pname = $1 AND id != $2";
        const checkResult = await client.query(checkQuery, [pname, id]);
        if (checkResult.rows.length > 0) {
          client.release();
          return res.status(400).json({ error: "A party with this name already exists." });
        }
      }

      const updateQuery = `
        UPDATE main_party_list SET
          pname = COALESCE($1, pname),
          bname = COALESCE($2, bname),
          businesstype = COALESCE($3, businesstype),
          partytype = COALESCE($4, partytype),
          address = COALESCE($5, address),
          local = COALESCE($6, local),
          city = COALESCE($7, city),
          state = COALESCE($8, state),
          pincode = COALESCE($9, pincode),
          contactno = COALESCE($10, contactno),
          hname = COALESCE($11, hname),
          desig = COALESCE($12, desig),
          "hNo" = COALESCE($13, "hNo"),
          email = COALESCE($14, email),
          msmestatus = COALESCE($15, msmestatus),
          items = COALESCE($16, items),
          "group" = COALESCE($17, "group"),
          group_name = COALESCE($18, group_name),
          party_type = COALESCE($19, party_type),
          broker_name = COALESCE($20, broker_name),
          business_type = COALESCE($21, business_type),
          external_link = COALESCE($22, external_link),
          google_location_link = COALESCE($23, google_location_link)
        WHERE id = $24
        RETURNING *
      `;

      const result = await client.query(updateQuery, [
        pname,
        bname,
        businesstype,
        partytype,
        address,
        local,
        city,
        state,
        pincode,
        contactno,
        hname,
        desig,
        hNo,
        email,
        msmestatus,
        items,
        group,
        group_name,
        party_type,
        broker_name,
        business_type,
        external_link,
        google_location_link,
        id,
      ]);

      client.release();

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Party not found" });
      }

      res.json({ success: true, data: result.rows[0] });
    } catch (err) {
      console.error("Error updating party:", err);
      res
        .status(500)
        .json({ error: "Failed to update party", details: err.message });
    }
  });

  // DELETE - Delete party by ID (using proper id column)
  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 285
      const id = req.params.id;

      const client = await pool.connect();
      const deleteQuery = `
        DELETE FROM main_party_list
        WHERE id = $1
      `;

      const result = await client.query(deleteQuery, [id]);
      client.release();

      if (result.rowCount === 0) {
        return res.status(404).json({ error: "Party not found" });
      }

      res.json({ success: true, message: "Party deleted successfully" });
    } catch (err) {
      console.error("Error deleting party:", err);
      res
        .status(500)
        .json({ error: "Failed to delete party", details: err.message });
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
          const pname = row.pname || row["Party Name"] || row.Name;
          if (!pname) continue;

          // Simple check for existence
          const check = await client.query("SELECT id FROM main_party_list WHERE pname = $1", [pname]);
          if (check.rows.length > 0) continue;

          await client.query(
            `INSERT INTO main_party_list (
              pname, bname, businesstype, partytype, address, local, city, state, 
              pincode, contactno, hname, desig, "hNo", email, msmestatus, items, "group",
              group_name, party_type, broker_name, business_type, external_link, google_location_link
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)`,
            [
              pname,
              row.bname || "",
              row.businesstype || "",
              row.partytype || "",
              row.address || "",
              row.local || "",
              row.city || "",
              row.state || "",
              row.pincode || "",
              row.contactno || "",
              row.hname || "",
              row.desig || "",
              row.hNo || row.handler_no || "",
              row.email || "",
              row.msmestatus || "",
              row.items || "",
              row.group || "",
              row.group_name || "",
              row.party_type || "",
              row.broker_name || "",
              row.business_type || "",
              row.external_link || "",
              row.google_location_link || ""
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
      console.error("Party Excel error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default partyRouterFactory;
