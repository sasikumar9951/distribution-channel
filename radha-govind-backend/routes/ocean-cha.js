import express from "express";
import { limiters } from "../utils/rate-limiter.js";

const oceanChaRouterFactory = (pool) => {
  const router = express.Router();
  const moderate = limiters.moderate();
  const lenient = limiters.lenient();

  // GET: All CHA/Ocean Freight entries
  router.get("/", lenient, async (req, res) => {
    try {
      const { type, limit = 50, offset = 0 } = req.query;
      let q = `SELECT e.*,
        fp.name AS from_party_name, tp.name AS to_party_name,
        fu.unit_name AS from_unit_name, tu.unit_name AS to_unit_name
        FROM ocean_cha_entries e
        LEFT JOIN main_party_list fp ON e.from_party_id = fp.id
        LEFT JOIN main_party_list tp ON e.to_party_id = tp.id
        LEFT JOIN unit_list fu ON e.from_unit_id = fu.id
        LEFT JOIN unit_list tu ON e.to_unit_id = tu.id
        WHERE 1=1`;
      const params = [];
      if (type) { params.push(type); q += ` AND e.entry_type = $${params.length}`; }
      q += ` ORDER BY e.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
      params.push(limit, offset);
      const result = await pool.query(q, params);
      res.json({ data: result.rows });
    } catch (err) {
      console.error("ocean-cha GET error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // POST: Create new CHA or Ocean Freight entry
  router.post("/", moderate, async (req, res) => {
    const {
      entry_type, entry_date, item, packing, query_type, container_type, cha_name,
      from_party_id, to_party_id, from_unit_id, to_unit_id, comments,
      // CHA
      lot_qty, weight_per_container, num_containers, total_charges_per_container,
      total_charges_lot, cha_charges_pmt, adjustment, final_cha,
      // Ocean
      ocean_freight, currency, exchange_rate, ocean_freight_inr,
    } = req.body;

    if (!entry_type || !["CHA", "OceanFreight"].includes(entry_type)) {
      return res.status(400).json({ error: "entry_type must be 'CHA' or 'OceanFreight'" });
    }

    try {
      const result = await pool.query(
        `INSERT INTO ocean_cha_entries (
          entry_type, entry_date, item, packing, query_type, container_type, cha_name,
          from_party_id, to_party_id, from_unit_id, to_unit_id, comments,
          lot_qty, weight_per_container, num_containers, total_charges_per_container,
          total_charges_lot, cha_charges_pmt, adjustment, final_cha,
          ocean_freight, currency, exchange_rate, ocean_freight_inr
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
        RETURNING *`,
        [
          entry_type, entry_date || null, item || null, packing || null,
          query_type || "Delivery", container_type || "20 FCL", cha_name || null,
          from_party_id || null, to_party_id || null,
          from_unit_id || null, to_unit_id || null, comments || null,
          lot_qty || null, weight_per_container || null, num_containers || null,
          total_charges_per_container || null, total_charges_lot || null,
          cha_charges_pmt || null, adjustment || 0, final_cha || null,
          ocean_freight || null, currency || "USD",
          exchange_rate || 84, ocean_freight_inr || null,
        ]
      );
      res.status(201).json({ message: "Entry saved", data: result.rows[0] });
    } catch (err) {
      console.error("ocean-cha POST error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET: Single entry
  router.get("/:id", lenient, async (req, res) => {
    try {
      const result = await pool.query("SELECT * FROM ocean_cha_entries WHERE id=$1", [req.params.id]);
      if (result.rowCount === 0) return res.status(404).json({ error: "Not found" });
      res.json({ data: result.rows[0] });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE: Remove entry
  router.delete("/:id", moderate, async (req, res) => {
    try {
      await pool.query("DELETE FROM ocean_cha_entries WHERE id=$1", [req.params.id]);
      res.json({ message: "Deleted" });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default oceanChaRouterFactory;
