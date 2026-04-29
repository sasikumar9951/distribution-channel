import express from "express";
const router = express.Router();
import multer from "multer";
import ExcelJS from "exceljs";
import { limiters } from "../utils/rate-limiter.js";

// Configure Multer (File upload memory-la handle panna)
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

const masterDataRouterFactory = (pool) => {
  const moderateLimiter = limiters.moderate();
  const lenientLimiter = limiters.lenient();

  // POST: Upload Excel/CSV File
  router.post("/upload", moderateLimiter, upload.single("file"), async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 16 - file upload/database operations
      if (!req.file) return res.status(400).json({ error: "No file uploaded" });

      const tableType = req.body.tableType; // Frontend-la irundhu vara selection

      // Excel/CSV Read Panna
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(req.file.buffer);
      const worksheet = workbook.getWorksheet(1);
      const data = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1) {
          const obj = {};
          row.eachCell((cell, colNumber) => {
            const header = worksheet.getRow(1).getCell(colNumber).value;
            obj[header] = cell.value;
          });
          data.push(obj);
        }
      });

      if (data.length === 0)
        return res.status(400).json({ error: "File is empty" });

      const client = await pool.connect();
      await client.query("BEGIN"); // Transaction Start

      try {
        for (const row of data) {
          // --- 1. FREIGHT LIST (Rates History) ---
          if (tableType === "freight") {
            const query = `
              INSERT INTO freight_list 
              ("fDate", "fromParty", "toParty", "transportName", "items", "itemsQty", "pmt")
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            `;
            // CSV Headers: fDate, fromParty, toParty, transportName, items, itemsQty, pmt
            const values = [
              row["fDate"] || null,
              row["fromParty"],
              row["toParty"],
              row["transportName"],
              row["items"],
              row["itemsQty"],
              row["pmt"],
            ];
            await client.query(query, values);
          }

          // --- 2. PARTY LIST (Customers) ---
          else if (tableType === "party") {
            // CSV Headers used: pname, address, city, state, contactno, partytype, coords
            const query = `
              INSERT INTO main_party_list 
              ("pname", "address", "city", "state", "contactno", "partytype", "coords")
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            `;
            const values = [
              row["pname"], // Party Name
              row["address"], // Address
              row["city"], // City
              row["state"], // State
              row["contactno"], // Mobile
              row["partytype"], // Buyer/Supplier
              row["coords"], // Lat,Lng
            ];
            await client.query(query, values);
          }

          // --- 3. PLANT LIST (Manufacturers) ---
          else if (tableType === "plant") {
            // CSV Headers used: name, party, location, address, "Handler Name", "Handler Mobile", "Handler E-Mail", coords
            const query = `
              INSERT INTO unit_list 
              ("name", "party", "unit_name", "address", "Handler Name", "Handler Mobile", "Handler E-Mail", "coords")
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            `;
            const values = [
              row["name"], // Plant Name
              row["party"], // Related Party
              row["location"], // Location
              row["address"], // Full Address
              row["Handler Name"], // Handler Name (Space iruku CSV la)
              row["Handler Mobile"], // Mobile
              row["Handler E-Mail"], // Email
              row["coords"],
            ];
            await client.query(query, values);
          }

          // --- 4. TRANSPORT LIST ---
          else if (tableType === "transport") {
            // CSV Headers used: tname, city, mobile, lorrytype, address, coords
            const query = `
              INSERT INTO transport_list 
              ("tname", "city", "mobile", "lorrytype", "address", "coords")
              VALUES ($1, $2, $3, $4, $5, $6)
            `;
            const values = [
              row["tname"], // Transport Name
              row["city"], // City
              row["mobile"], // Mobile
              row["lorrytype"], // Lorry Type
              row["address"], // Address
              row["coords"],
            ];
            await client.query(query, values);
          }
        }

        await client.query("COMMIT"); // Ellam save pannu
        client.release();
        res.json({
          message: `Success! Uploaded ${data.length} records to ${tableType}.`,
          count: data.length,
        });
      } catch (dbErr) {
        await client.query("ROLLBACK"); // Error vandha revert pannidu
        client.release();
        console.error("DB Insert Error:", dbErr);
        res
          .status(500)
          .json({ error: "Database Error. Check if columns exist in DB." });
      }
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Server Processing Error" });
    }
  });

  // GET: All settings or specific setting
  const getSettings = async (req, res) => {
    const { key } = req.params;
    try {
      const client = await pool.connect();
      let query = "SELECT * FROM global_settings";
      let params = [];
      if (key) {
        query += " WHERE key = $1";
        params.push(key);
      }
      const result = await client.query(query, params);
      client.release();
      if (key && result.rows.length === 0) return res.status(404).json({ error: "Setting not found" });
      res.json(key ? result.rows[0] : result.rows);
    } catch (err) {
      console.error("Fetch settings error:", err);
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  };

  router.get("/settings", lenientLimiter, getSettings);
  router.get("/settings/:key", lenientLimiter, getSettings);

  // POST: Update or Create setting
  router.post("/settings/:key", moderateLimiter, async (req, res) => {
    const { key } = req.params;
    const { value } = req.body;
    if (value === undefined) return res.status(400).json({ error: "Value is required" });
    try {
      const client = await pool.connect();
      const query = `
        INSERT INTO global_settings (key, value, updated_at)
        VALUES ($1, $2, CURRENT_TIMESTAMP)
        ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP
        RETURNING *
      `;
      const result = await client.query(query, [key, value]);
      client.release();
      res.json({ message: "Setting updated successfully", data: result.rows[0] });
    } catch (err) {
      console.error("Update setting error:", err);
      res.status(500).json({ error: "Failed to update setting" });
    }
  });

  // ===== DROPDOWN OPTIONS MANAGEMENT =====

  // GET: All dropdown options, optionally by category
  router.get("/dropdown-options", lenientLimiter, async (req, res) => {
    try {
      const { category } = req.query;
      const client = await pool.connect();
      let query = "SELECT * FROM dropdown_options WHERE is_active = true";
      const params = [];
      if (category) {
        params.push(category);
        query += ` AND category = $1`;
      }
      query += " ORDER BY category, sort_order, label";
      const result = await client.query(query, params);
      client.release();

      // Group by category for easier frontend consumption
      const grouped = {};
      result.rows.forEach(r => {
        if (!grouped[r.category]) grouped[r.category] = [];
        grouped[r.category].push(r);
      });
      res.json({ data: result.rows, grouped });
    } catch (err) {
      console.error("Dropdown options error:", err);
      res.status(500).json({ error: "Failed to fetch dropdown options" });
    }
  });

  // POST: Add dropdown option
  router.post("/dropdown-options", moderateLimiter, async (req, res) => {
    const { category, label, value, sort_order } = req.body;
    if (!category || !label || !value) {
      return res.status(400).json({ error: "category, label, and value are required" });
    }
    try {
      const client = await pool.connect();
      const result = await client.query(
        `INSERT INTO dropdown_options (category, label, value, sort_order)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (category, value) DO UPDATE SET label = $2, sort_order = $4, is_active = true
         RETURNING *`,
        [category, label, value, sort_order || 0]
      );
      client.release();
      res.status(201).json({ data: result.rows[0] });
    } catch (err) {
      console.error("Add dropdown option error:", err);
      res.status(500).json({ error: "Failed to add dropdown option" });
    }
  });

  // DELETE: Soft-delete dropdown option
  router.delete("/dropdown-options/:id", moderateLimiter, async (req, res) => {
    try {
      const client = await pool.connect();
      await client.query("UPDATE dropdown_options SET is_active = false WHERE id = $1", [req.params.id]);
      client.release();
      res.json({ message: "Deleted" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default masterDataRouterFactory;

// GET: Download table as CSV
export const downloadCsv = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();

  router.get("/download", lenientLimiter, async (req, res) => {
    let table = req.query.table;
    // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 156 - database query for CSV export
    // console.log("/api/master-data/download called with table param:", table);
    if (!table) return res.status(400).json({ error: "table is required" });

    // Map frontend table names to actual database table names
    const tableMap = {
      freight: "freight_list",
      party: "main_party_list",
      plant: "unit_list",
      transport: "transport_list",
      products: "products",
    };

    const mapped = tableMap[String(table).toLowerCase()] || table;

    table = mapped;

    // Whitelist allowed tables to avoid SQL injection and accidental exposure
    const allowed = [
      "freight_list",
      "main_party_list",
      "unit_list",
      "transport_list",
      "products",
    ];
    if (!allowed.includes(table))
      return res.status(400).json({ error: "table not allowed" });

    try {
      const client = await pool.connect();
      const result = await client.query(`SELECT * FROM ${table} LIMIT 10000`);
      client.release();

      const rows = result.rows;
      if (!rows || rows.length === 0) return res.status(200).json({ data: [] });

      const headers = Object.keys(rows[0]);
      const csv = [headers.join(",")]
        .concat(
          rows.map((r) =>
            headers
              .map(
                (h) =>
                  `"${r[h] !== null && r[h] !== undefined
                    ? String(r[h]).replaceAll('"', '""')
                    : ""
                  }"`,
              )
              .join(","),
          ),
        )
        .join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${table}_${Date.now()}.xlsx"`,
      );
      res.send(csv);
    } catch (err) {
      console.error("Download CSV error:", err);
      res.status(500).json({ error: "Failed to download" });
    }
  });

  // GET: Download as Excel (XLSX)
  router.get("/download-excel/:table", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 225 - database query for Excel export
      const table = req.params.table;
      const validTables = [
        "freight",
        "party",
        "plant",
        "transport",
        "products",
      ];

      if (!validTables.includes(table)) {
        return res.status(400).json({ error: "Invalid table" });
      }

      const client = await pool.connect();

      let query;
      if (table === "freight") {
        query = "SELECT * FROM freight_list ORDER BY fDate DESC";
      } else if (table === "party") {
        query = "SELECT * FROM main_party_list ORDER BY pname ASC";
      } else if (table === "plant") {
        query = "SELECT * FROM unit_list ORDER BY name ASC";
      } else if (table === "transport") {
        query = "SELECT * FROM transport_list ORDER BY tname ASC";
      } else if (table === "products") {
        query = "SELECT * FROM products ORDER BY created_at DESC";
      }

      const result = await client.query(query);
      client.release();

      const data = result.rows;

      // Create Excel workbook
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Data");

      if (data.length > 0) {
        const headers = Object.keys(data[0]);
        worksheet.columns = headers.map((header) => ({ header, key: header }));
        data.forEach((row) => worksheet.addRow(row));
      }

      // Generate buffer
      const buffer = await workbook.xlsx.writeBuffer();

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${table}_${Date.now()}.xlsx"`,
      );
      res.send(buffer);
    } catch (err) {
      console.error("Download Excel error:", err);
      res.status(500).json({ error: "Failed to download Excel" });
    }
  });

  return router;
};
