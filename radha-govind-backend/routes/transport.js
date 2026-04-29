import express from "express";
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

const transportRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // SEARCH transporters by region/route
  router.get("/search", lenientLimiter, async (req, res) => {
    const { region, route, carrier_type } = req.query;
    if (!region && !route && !carrier_type) {
      return res.status(400).json({ error: "At least one search param required: region, route, or carrier_type" });
    }
    try {
      const client = await pool.connect();
      let query = `SELECT * FROM transport_list WHERE 1=1`;
      const params = [];
      if (region) {
        params.push(`%${region}%`);
        query += ` AND (city ILIKE $${params.length} OR loadings ILIKE $${params.length} OR destinations ILIKE $${params.length} OR operating_regions ILIKE $${params.length} OR address ILIKE $${params.length})`;
      }
      if (route) {
        params.push(`%${route}%`);
        query += ` AND (loadings ILIKE $${params.length} OR destinations ILIKE $${params.length})`;
      }
      if (carrier_type) {
        params.push(carrier_type);
        query += ` AND carrier_type_category = $${params.length}`;
      }
      query += ` ORDER BY tname LIMIT 50`;
      const result = await client.query(query, params);

      // Also find transporters who have historical freight on similar routes
      let historicalTransporters = [];
      if (region) {
        const histRes = await client.query(
          `SELECT DISTINCT f."transportName", COUNT(*) as trip_count 
           FROM freight_list f 
           WHERE f."fromParty" ILIKE $1 OR f."toParty" ILIKE $1
           GROUP BY f."transportName" 
           ORDER BY trip_count DESC LIMIT 10`,
          [`%${region}%`]
        );
        historicalTransporters = histRes.rows;
      }

      client.release();
      res.json({ data: result.rows, historicalTransporters, total: result.rowCount });
    } catch (err) {
      console.error("Transport search error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // 1. GET ALL TRANSPORTERS
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const page = Number.parseInt(req.query.page) || 1;
      const limit = 100;
      const offset = (page - 1) * limit;

      const client = await pool.connect();

      // --- FIX IS HERE ---
      // 'ORDER BY id' nu munadi irundhadha eduthutu, 'ORDER BY tname' nu mathiyachi
      const dataQuery = `
        SELECT t.*, 
               (SELECT json_agg(tc.*) FROM transport_contacts tc WHERE tc.transport_id = t.id) as contacts
        FROM transport_list t
        ORDER BY t.tname ASC 
        LIMIT $1 OFFSET $2
      `;

      // Count edukurathukum 'AS count' serthu irukom
      const countQuery = "SELECT COUNT(*) AS count FROM transport_list";

      const dataResult = await client.query(dataQuery, [limit, offset]);
      const countResult = await client.query(countQuery);

      client.release();

      console.log("Data Loaded Successfully:", dataResult.rows.length); // Success Message

      res.json({
        data: dataResult.rows,
        totalCount: Number.parseInt(countResult.rows[0].count),
      });
    } catch (err) {
      console.error("Error in GET /api/transport:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // 2. CREATE (POST)
  router.post("/", moderateLimiter, async (req, res) => {
    const {
      tname,
      tnickname,
      city,
      state,
      hname,
      mobile,
      lorrytype,
      loadings,
      destinations,
      nick_name,
      handler_name,
      email,
      contacts // Array of {name, mobile, designation}
    } = req.body;
    try {
      const client = await pool.connect();
      await client.query("BEGIN");

      const query = `
        INSERT INTO transport_list 
        (tname, tnickname, city, state, hname, mobile, lorrytype, loadings, destinations, nick_name, handler_name, email)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *;
      `;
      const result = await client.query(query, [
        tname, tnickname, city, state, hname, mobile, lorrytype, loadings, destinations,
        nick_name, handler_name, email
      ]);
      
      const transportId = result.rows[0].id;

      if (Array.isArray(contacts)) {
        for (const c of contacts) {
          await client.query(
            `INSERT INTO transport_contacts (transport_id, name, mobile, designation)
             VALUES ($1, $2, $3, $4)`,
            [transportId, c.name, c.mobile, c.designation]
          );
        }
      }

      await client.query("COMMIT");
      client.release();
      res.status(201).json({ message: "Added!", data: { ...result.rows[0], contacts } });
    } catch (err) {
      console.error("Error in POST:", err);
      res.status(500).json({ error: "Failed to add" });
    }
  });

  // 3. UPDATE (PUT)
  router.put("/:id", moderateLimiter, async (req, res) => {
    const { id } = req.params;
    const {
      tname,
      tnickname,
      city,
      state,
      hname,
      mobile,
      lorrytype,
      loadings,
      destinations,
      nick_name,
      handler_name,
      email,
      contacts
    } = req.body;
    try {
      const client = await pool.connect();
      await client.query("BEGIN");

      const query = `
        UPDATE transport_list SET 
          tname=$1, tnickname=$2, city=$3, state=$4, hname=$5, mobile=$6, 
          lorrytype=$7, loadings=$8, destinations=$9, 
          nick_name=$10, handler_name=$11, email=$12 
        WHERE id=$13 
        RETURNING *
      `;
      const values = [
        tname, tnickname, city, state, hname, mobile, 
        lorrytype, loadings, destinations, 
        nick_name, handler_name, email, id
      ];
      const result = await client.query(query, values);

      if (Array.isArray(contacts)) {
        await client.query("DELETE FROM transport_contacts WHERE transport_id = $1", [id]);
        for (const c of contacts) {
          await client.query(
            `INSERT INTO transport_contacts (transport_id, name, mobile, designation)
             VALUES ($1, $2, $3, $4)`,
            [id, c.name, c.mobile, c.designation]
          );
        }
      }

      await client.query("COMMIT");
      client.release();
      if (result.rows.length === 0)
        return res.status(404).json({ error: "Not found" });
      res.json({ message: "Updated", data: { ...result.rows[0], contacts } });
    } catch (err) {
      console.error("Transport update error:", err);
      res.status(500).json({ error: "Failed to update" });
    }
  });

  // 4. DELETE (DELETE)
  router.delete("/:id", moderateLimiter, async (req, res) => {
    const { id } = req.params;
    try {
      const client = await pool.connect();
      const result = await client.query(
        "DELETE FROM transport_list WHERE id=$1 RETURNING *",
        [id]
      );
      client.release();
      if (result.rows.length === 0)
        return res.status(404).json({ error: "Not found" });
      res.json({ message: "Deleted", data: result.rows[0] });
    } catch (err) {
      console.error("Transport delete error:", err);
      res.status(500).json({ error: "Failed to delete" });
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
          const tname = row.tname || row["Transporter Name"] || row.Name;
          if (!tname) continue;

          const resT = await client.query(
            `INSERT INTO transport_list (
              tname, tnickname, city, state, hname, mobile, lorrytype, loadings, destinations,
              nick_name, handler_name, email
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
            [
              tname,
              row.tnickname || "",
              row.city || "",
              row.state || "",
              row.hname || "",
              row.mobile || "",
              row.lorrytype || "",
              row.loadings || "",
              row.destinations || "",
              row.nick_name || "",
              row.handler_name || "",
              row.email || ""
            ]
          );
          
          const tId = resT.rows[0].id;
          
          // Bulk import contacts if provided in a special format or separate columns
          // Here we assume name, mobile, desig might be in the row
          if (row.contact_name || row.contact_mobile) {
             await client.query(
               `INSERT INTO transport_contacts (transport_id, name, mobile, designation)
                VALUES ($1, $2, $3, $4)`,
               [tId, row.contact_name || "", row.contact_mobile || "", row.contact_designation || ""]
             );
          }

          inserted++;
        } catch (e) {
          failed.push({ row, error: e.message });
        }
      }
      await client.query("COMMIT");
      client.release();
      res.json({ success: true, inserted, failed });
    } catch (err) {
      console.error("Transport Excel error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default transportRouterFactory;
