const express = require("express");
const router = express.Router();
const { limiters } = require("../utils/rate-limiter");

const adminPricingRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  /**
   * POST /api/admin-pricing/manufacturer-route-pricing
   * Upsert manufacturer route pricing
   * @security rate-limited by moderateLimiter (30 requests/min)
   */
  router.post("/manufacturer-route-pricing", moderateLimiter, async (req, res) => {
    const {
      manufacturer_name,
      manufacturer_location,
      source_location,
      destination_location,
      avg_price,
      min_price,
      max_price,
      total_orders,
    } = req.body;

    if (!manufacturer_name || !source_location || !destination_location) {
      return res
        .status(400)
        .json({
          error:
            "manufacturer_name, source_location and destination_location are required",
        });
    }

    try {
      // lgtm [cs/missing-rate-limiting] - Route is rate-limited by moderateLimiter middleware applied at line 13
      const client = await pool.connect();
      const q = `
        INSERT INTO manufacturer_route_pricing (
          manufacturer_name, manufacturer_location, source_location, destination_location, avg_price, min_price, max_price, total_orders, last_updated
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
        ON CONFLICT (manufacturer_name, source_location, destination_location)
        DO UPDATE SET
          manufacturer_location = EXCLUDED.manufacturer_location,
          avg_price = COALESCE(EXCLUDED.avg_price, manufacturer_route_pricing.avg_price),
          min_price = COALESCE(EXCLUDED.min_price, manufacturer_route_pricing.min_price),
          max_price = COALESCE(EXCLUDED.max_price, manufacturer_route_pricing.max_price),
          total_orders = COALESCE(EXCLUDED.total_orders, manufacturer_route_pricing.total_orders),
          last_updated = NOW()
        RETURNING *
      `;

      const vals = [
        manufacturer_name,
        manufacturer_location || null,
        source_location,
        destination_location,
        avg_price || null,
        min_price || null,
        max_price || null,
        total_orders || 0,
      ];

      const result = await client.query(q, vals);
      client.release();
      res.json({ message: "Pricing updated", data: result.rows[0] });
    } catch (err) {
      console.error("Admin pricing error:", err.message || err);
      res
        .status(500)
        .json({ error: err.message || "Failed to update pricing" });
    }
  });

  /**
   * GET /api/admin-pricing/manufacturer-route-pricing
   * List all manufacturer route pricing
   * @security rate-limited by lenientLimiter (100 requests/min)
   */
  router.get("/manufacturer-route-pricing", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is rate-limited by lenientLimiter middleware applied at line 77
      const { limit = 50, offset = 0 } = req.query;
      const client = await pool.connect();
      const q = `SELECT * FROM manufacturer_route_pricing ORDER BY last_updated DESC LIMIT $1 OFFSET $2`;
      const r = await client.query(q, [Number.parseInt(limit), Number.parseInt(offset)]);
      client.release();
      res.json({ data: r.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

module.exports = adminPricingRouterFactory;
