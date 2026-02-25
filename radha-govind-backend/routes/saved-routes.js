import express from "express";
import { limiters } from "../utils/rate-limiter.js";
const savedRoutesRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // POST: Save a new route (supports privacy and owner)
  router.post("/", moderateLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 11
      const {
        origin,
        destination,
        waypoints,
        distance,
        duration,
        cost,
        is_public,
        owner_id,
      } = req.body;

      if (!origin || !destination) {
        return res
          .status(400)
          .json({ message: "Origin and Destination are required." });
      }

      const client = await pool.connect();

      // generate a share token if the route is public
      const share_token = is_public
        ? req.body.share_token || crypto.randomUUID()
        : null;

      // Try to insert with optional columns if they exist in the table
      const insertQuery = `
        INSERT INTO saved_routes (origin, destination, waypoints, distance, duration, cost, is_public, owner_id, share_token)
        VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7, false), $8, $9)
        RETURNING *;
      `;

      const result = await client.query(insertQuery, [
        origin,
        destination,
        waypoints || "",
        distance || null,
        duration || null,
        cost || null,
        is_public === true,
        owner_id || null,
        share_token,
      ]);

      client.release();

      res.status(201).json({
        message: "Route saved successfully!",
        data: result.rows[0],
      });
    } catch (err) {
      console.error("Error saving route:", err);
      res
        .status(500)
        .json({ message: "Failed to save route", error: err.message });
    }
  });

  // GET: Fetch all saved routes (History) with pagination
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 72
      const page = Number.parseInt(req.query.page) || 1;
      const limit = Number.parseInt(req.query.limit) || 10;
      const offset = (page - 1) * limit;

      const client = await pool.connect();

      const dataQuery =
        "SELECT * FROM saved_routes ORDER BY created_at DESC LIMIT $1 OFFSET $2";
      const countQuery = "SELECT COUNT(*) AS count FROM saved_routes";

      const dataResult = await client.query(dataQuery, [limit, offset]);
      const countResult = await client.query(countQuery);

      client.release();

      res.json({
        data: dataResult.rows,
        totalCount: Number.parseInt(countResult.rows[0].count || 0),
        page,
        limit,
        totalPages: Math.ceil(Number.parseInt(countResult.rows[0].count || 0) / limit),
      });
    } catch (err) {
      console.error("Error fetching routes:", err);
      res
        .status(500)
        .json({ message: "Failed to fetch routes", error: err.message });
    }
  });

  // GET: Fetch single route by id
  router.get("/:id", lenientLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();
      const result = await client.query(
        "SELECT * FROM saved_routes WHERE id = $1",
        [id]
      );
      client.release();
      if (result.rows.length === 0)
        return res.status(404).json({ message: "Route not found" });
      res.json({ data: result.rows[0] });
    } catch (err) {
      console.error("Error fetching route by id:", err);
      res
        .status(500)
        .json({ message: "Failed to fetch route", error: err.message });
    }
  });

  // GET: Fetch public route by share token
  router.get("/share/token/:token", lenientLimiter, async (req, res) => {
    try {
      const { token } = req.params;
      const client = await pool.connect();
      const result = await client.query(
        "SELECT * FROM saved_routes WHERE share_token = $1 AND is_public = TRUE",
        [token]
      );
      client.release();
      if (result.rows.length === 0)
        return res.status(404).json({ message: "Shared route not found" });
      res.json({ data: result.rows[0] });
    } catch (err) {
      console.error("Error fetching shared route:", err);
      res
        .status(500)
        .json({ message: "Failed to fetch shared route", error: err.message });
    }
  });

  // PUT: Regenerate share token for a route
  router.put("/:id/regenerate-token", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();

      const new_token = crypto.randomUUID();
      const result = await client.query(
        "UPDATE saved_routes SET share_token = $1, is_public = TRUE WHERE id = $2 RETURNING *",
        [new_token, id]
      );

      client.release();

      if (result.rows.length === 0)
        return res.status(404).json({ message: "Route not found" });
      res.json({ message: "Token regenerated", data: result.rows[0] });
    } catch (err) {
      console.error("Error regenerating token:", err);
      res
        .status(500)
        .json({ message: "Failed to regenerate token", error: err.message });
    }
  });

  // PUT: Revoke share token (make route private)
  router.put("/:id/revoke-token", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();

      const result = await client.query(
        "UPDATE saved_routes SET share_token = NULL, is_public = FALSE WHERE id = $1 RETURNING *",
        [id]
      );

      client.release();

      if (result.rows.length === 0)
        return res.status(404).json({ message: "Route not found" });
      res.json({ message: "Route is now private", data: result.rows[0] });
    } catch (err) {
      console.error("Error revoking token:", err);
      res
        .status(500)
        .json({ message: "Failed to revoke token", error: err.message });
    }
  });

  // DELETE: Remove a saved route
  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();
      const result = await client.query(
        "DELETE FROM saved_routes WHERE id = $1 RETURNING *",
        [id]
      );
      client.release();
      if (result.rows.length === 0)
        return res.status(404).json({ message: "Route not found" });
      res.json({ message: "Route deleted", data: result.rows[0] });
    } catch (err) {
      console.error("Error deleting saved route:", err);
      res
        .status(500)
        .json({ message: "Failed to delete route", error: err.message });
    }
  });

  return router;
};

export default savedRoutesRouterFactory;
