const express = require("express");
const { limiters } = require("../utils/rate-limiter");
const router = express.Router();

const transportRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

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
        SELECT * FROM transport_list 
        ORDER BY tname ASC 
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
    } = req.body;
    try {
      const client = await pool.connect();
      const query = `
        INSERT INTO transport_list 
        (tname, tnickname, city, state, hname, mobile, lorrytype, loadings, destinations)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *;
      `;
      const result = await client.query(query, [
        tname,
        tnickname,
        city,
        state,
        hname,
        mobile,
        lorrytype,
        loadings,
        destinations,
      ]);
      client.release();
      res.status(201).json({ message: "Added!", data: result.rows[0] });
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
    } = req.body;
    try {
      const client = await pool.connect();
      const query = `UPDATE transport_list SET tname=$1, tnickname=$2, city=$3, state=$4, hname=$5, mobile=$6, lorrytype=$7, loadings=$8, destinations=$9 WHERE id=$10 RETURNING *`;
      const values = [
        tname,
        tnickname,
        city,
        state,
        hname,
        mobile,
        lorrytype,
        loadings,
        destinations,
        id,
      ];
      const result = await client.query(query, values);
      client.release();
      if (result.rows.length === 0)
        return res.status(404).json({ error: "Not found" });
      res.json({ message: "Updated", data: result.rows[0] });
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

  return router;
};

module.exports = transportRouterFactory;
