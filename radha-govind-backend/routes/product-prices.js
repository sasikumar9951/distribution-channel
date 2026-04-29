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

const productPricesRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // GET: All Product Prices (with optional filters + price age)
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const { product_id, unit_id, limit = 50, offset = 0 } = req.query;
      const client = await pool.connect();
      
      let query = `
        SELECT pp.*, 
          p.name as product_name, p.grade as product_grade,
          COALESCE(u.name, pp.unit_name) as unit_nick_name,
          COALESCE(u.unit_name, pp.unit_name) as unit_name,
          u.city as unit_city, u.state as unit_state,
          EXTRACT(DAY FROM NOW() - pp.created_at)::INTEGER as age_days,
          pp.price_given_by
        FROM product_prices pp
        JOIN products p ON pp.product_id = p.id
        LEFT JOIN unit_list u ON pp.unit_id = u.id
        WHERE 1=1
      `;
      const params = [];

      if (product_id) {
        params.push(product_id);
        query += ` AND pp.product_id = $${params.length}`;
      }
      if (unit_id) {
        params.push(unit_id);
        query += ` AND pp.unit_id = $${params.length}`;
      }

      query += ` ORDER BY pp.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      params.push(limit, offset);

      const result = await client.query(query, params);
      
      let countQuery = "SELECT COUNT(*) FROM product_prices WHERE 1=1";
      const countParams = [];
      if (product_id) { countParams.push(product_id); countQuery += ` AND product_id = $${countParams.length}`; }
      if (unit_id) { countParams.push(unit_id); countQuery += ` AND unit_id = $${countParams.length}`; }
      const totalCount = await client.query(countQuery, countParams);

      client.release();
      res.json({ data: result.rows, total: parseInt(totalCount.rows[0].count) });
    } catch (err) {
      console.error("Error fetching product prices:", err);
      res.status(500).json({ error: "Failed to fetch product prices" });
    }
  });

  // POST: Add new product price
  router.post("/", moderateLimiter, async (req, res) => {
    const { product_id, unit_id, unit_name, price, price_given_by, price_date, grade } = req.body;

    if (!product_id || !price) {
      return res.status(400).json({ error: "product_id and price are required" });
    }

    try {
      const client = await pool.connect();

      // Try to resolve unit_id from unit_name if not provided
      let resolvedUnitId = unit_id || null;
      if (!resolvedUnitId && unit_name) {
        const ur = await client.query(
          "SELECT id FROM unit_list WHERE name ILIKE $1 OR unit_name ILIKE $1 LIMIT 1",
          [unit_name]
        );
        if (ur.rows.length > 0) resolvedUnitId = ur.rows[0].id;
      }

      // Check if unit_name column exists in product_prices, add it if missing
      let hasUnitNameCol = false;
      try {
        await client.query("SELECT unit_name FROM product_prices LIMIT 1");
        hasUnitNameCol = true;
      } catch { hasUnitNameCol = false; }

      let query, params;
      if (resolvedUnitId) {
        if (hasUnitNameCol) {
          query = `INSERT INTO product_prices (product_id, unit_id, unit_name, price, price_given_by, price_date, grade) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`;
          params = [product_id, resolvedUnitId, unit_name || null, price, price_given_by || null, price_date || new Date(), grade || null];
        } else {
          query = `INSERT INTO product_prices (product_id, unit_id, price, price_given_by, price_date) VALUES ($1, $2, $3, $4, $5) RETURNING *`;
          params = [product_id, resolvedUnitId, price, price_given_by || null, price_date || new Date()];
        }
      } else {
        // No unit — store with NULL unit_id and use unit_name text only if column exists
        if (hasUnitNameCol) {
          query = `INSERT INTO product_prices (product_id, unit_id, unit_name, price, price_given_by, price_date, grade) VALUES ($1, NULL, $2, $3, $4, $5, $6) RETURNING *`;
          params = [product_id, unit_name || null, price, price_given_by || null, price_date || new Date(), grade || null];
        } else {
          return res.status(400).json({ error: "unit_id is required (unit_name column not available in DB)" });
        }
      }

      const result = await client.query(query, params);
      client.release();
      res.status(201).json({ message: "Price added successfully", data: result.rows[0] });
    } catch (err) {
      console.error("Error adding product price:", err);
      res.status(500).json({ error: "Failed to add product price", detail: err.message });
    }
  });

  // GET: Latest price for a specific product and unit (with age)
  router.get("/latest", lenientLimiter, async (req, res) => {
    const { product_id, unit_id } = req.query;
    if (!product_id || !unit_id) {
      return res.status(400).json({ error: "product_id and unit_id are required" });
    }

    try {
      const client = await pool.connect();
      const query = `
        SELECT *, 
          EXTRACT(DAY FROM NOW() - created_at)::INTEGER as age_days
        FROM product_prices
        WHERE product_id = $1 AND unit_id = $2
        ORDER BY created_at DESC
        LIMIT 1
      `;
      const result = await client.query(query, [product_id, unit_id]);
      client.release();
      
      if (result.rows.length === 0) {
        return res.status(404).json({ message: "No price found for this combination" });
      }
      res.json(result.rows[0]);
    } catch (err) {
      console.error("Error fetching latest price:", err);
      res.status(500).json({ error: "Failed to fetch latest price" });
    }
  });

  // GET: Price history for a product across all units
  router.get("/history", lenientLimiter, async (req, res) => {
    const { product_id, days = 30 } = req.query;
    if (!product_id) {
      return res.status(400).json({ error: "product_id is required" });
    }
    try {
      const client = await pool.connect();
      const result = await client.query(`
        SELECT pp.*, u.name as unit_nick_name, u.unit_name, u.city, u.state,
          EXTRACT(DAY FROM NOW() - pp.created_at)::INTEGER as age_days
        FROM product_prices pp
        JOIN unit_list u ON pp.unit_id = u.id
        WHERE pp.product_id = $1 AND pp.created_at >= NOW() - INTERVAL '1 day' * $2
        ORDER BY pp.created_at DESC
      `, [product_id, days]);
      client.release();
      res.json({ data: result.rows });
    } catch (err) {
      console.error("Price history error:", err);
      res.status(500).json({ error: "Failed to fetch price history" });
    }
  });

  // POST: Bulk upload product prices from Excel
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
          // Expected columns: product_name (or product_id), unit_name (or unit_id), price, price_given_by, date
          let productId = row.product_id;
          let unitId = row.unit_id;

          // Resolve product by name if no ID
          if (!productId && row.product_name) {
            const pr = await client.query("SELECT id FROM products WHERE name ILIKE $1 LIMIT 1", [row.product_name]);
            if (pr.rows.length > 0) productId = pr.rows[0].id;
          }

          // Resolve unit by name if no ID
          if (!unitId && row.unit_name) {
            const ur = await client.query("SELECT id FROM unit_list WHERE name ILIKE $1 OR unit_name ILIKE $1 LIMIT 1", [row.unit_name]);
            if (ur.rows.length > 0) unitId = ur.rows[0].id;
          }

          if (!productId || !unitId || !row.price) {
            failed.push({ row, error: "Missing product_id, unit_id, or price" });
            continue;
          }

          await client.query(
            `INSERT INTO product_prices (product_id, unit_id, price, price_given_by, price_date)
             VALUES ($1, $2, $3, $4, $5)`,
            [productId, unitId, row.price, row.price_given_by || null, row.date || new Date()]
          );
          inserted++;
        } catch (e) {
          failed.push({ row, error: e.message });
        }
      }
      await client.query("COMMIT");
      client.release();
      res.json({ success: true, inserted, failed, message: `${inserted} prices uploaded` });
    } catch (err) {
      console.error("Price Excel upload error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default productPricesRouterFactory;
