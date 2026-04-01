import express from "express";
import { limiters } from "../utils/rate-limiter.js";

const productPricesRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // GET: All Product Prices (with optional filters)
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const { product_id, unit_id, limit = 50, offset = 0 } = req.query;
      const client = await pool.connect();
      
      let query = `
        SELECT pp.*, p.name as product_name, p.grade as product_grade, u.name as unit_nick_name, u.unit_name
        FROM product_prices pp
        JOIN products p ON pp.product_id = p.id
        JOIN unit_list u ON pp.unit_id = u.id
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
      
      // Get count for pagination
      let countQuery = "SELECT COUNT(*) FROM product_prices WHERE 1=1";
      const countParams = [];
      if (product_id) {
        countParams.push(product_id);
        countQuery += ` AND product_id = $${countParams.length}`;
      }
      if (unit_id) {
        countParams.push(unit_id);
        countQuery += ` AND unit_id = $${countParams.length}`;
      }
      const totalCount = await client.query(countQuery, countParams);

      client.release();
      res.json({
        data: result.rows,
        total: parseInt(totalCount.rows[0].count),
      });
    } catch (err) {
      console.error("Error fetching product prices:", err);
      res.status(500).json({ error: "Failed to fetch product prices" });
    }
  });

  // POST: Add new product price
  router.post("/", moderateLimiter, async (req, res) => {
    const { product_id, unit_id, price, price_given_by } = req.body;

    if (!product_id || !unit_id || !price) {
      return res.status(400).json({ error: "product_id, unit_id, and price are required" });
    }

    try {
      const client = await pool.connect();
      const query = `
        INSERT INTO product_prices (product_id, unit_id, price, price_given_by)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `;
      const result = await client.query(query, [product_id, unit_id, price, price_given_by]);
      
      // Also update the main product table's current price (daily rate)
      await client.query(
        "UPDATE products SET price = $1, price_given_by = $2 WHERE id = $3",
        [price, price_given_by, product_id]
      );

      client.release();
      res.status(201).json({ message: "Price added successfully", data: result.rows[0] });
    } catch (err) {
      console.error("Error adding product price:", err);
      res.status(500).json({ error: "Failed to add product price" });
    }
  });

  // GET: Latest price for a specific product and unit
  router.get("/latest", lenientLimiter, async (req, res) => {
    const { product_id, unit_id } = req.query;
    if (!product_id || !unit_id) {
      return res.status(400).json({ error: "product_id and unit_id are required" });
    }

    try {
      const client = await pool.connect();
      const query = `
        SELECT * FROM product_prices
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

  return router;
};

export default productPricesRouterFactory;
