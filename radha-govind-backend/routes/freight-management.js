const express = require("express");
const router = express.Router();
const { limiters } = require("../utils/rate-limiter");

/**
 * Freight Management Routes
 * Handles shipment tracking, status updates, carrier assignments, and delivery confirmation
 */

const freightManagementRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  /**
   * GET /api/freight-management/orders
   * List all freight orders with pagination and filtering
   */
  router.get("/orders", lenientLimiter, async (req, res) => {
    try {
      const {
        page = 1,
        limit = 20,
        status,
        carrier_id,
        source_location,
        destination_location,
      } = req.query;

      const offset = (page - 1) * limit;
      let query = `
        SELECT 
          f.id,
          f."fDate" as order_date,
          f."fromParty" as source_party,
          f."toParty" as destination_party,
          f."items" as product_name,
          f."itemsQty" as quantity,
          f."pmt" as cost,
          fs.status,
          fs.assigned_carrier_id,
          fs.estimated_delivery,
          fs.actual_delivery,
          fs.current_location,
          fs.created_at,
          fs.updated_at,
          t."tname" as carrier_name,
          t."mobile" as carrier_phone,
          t."city" as carrier_city
        FROM freight_list f
        LEFT JOIN freight_shipments fs ON f.id = fs.freight_id
        LEFT JOIN transport_list t ON fs.assigned_carrier_id = t.id
        WHERE 1=1
      `;

      const params = [];
      let paramCount = 1;

      if (status) {
        query += ` AND fs.status = $${paramCount}`;
        params.push(status);
        paramCount++;
      }

      if (carrier_id) {
        query += ` AND fs.assigned_carrier_id = $${paramCount}`;
        params.push(carrier_id);
        paramCount++;
      }

      if (source_location) {
        query += ` AND f."fromParty" ILIKE $${paramCount}`;
        params.push(`%${source_location}%`);
        paramCount++;
      }

      if (destination_location) {
        query += ` AND f."toParty" ILIKE $${paramCount}`;
        params.push(`%${destination_location}%`);
        paramCount++;
      }

      query += ` ORDER BY fs.created_at DESC LIMIT $${paramCount} OFFSET $${
        paramCount + 1
      }`;
      params.push(limit, offset);

      const result = await pool.query(query, params);

      // Get total count
      let countQuery =
        "SELECT COUNT(*) FROM freight_list f LEFT JOIN freight_shipments fs ON f.id = fs.freight_id WHERE 1=1";
      const countParams = [];
      let countParamCount = 1;

      if (status) {
        countQuery += ` AND fs.status = $${countParamCount}`;
        countParams.push(status);
        countParamCount++;
      }
      if (carrier_id) {
        countQuery += ` AND fs.assigned_carrier_id = $${countParamCount}`;
        countParams.push(carrier_id);
        countParamCount++;
      }

      const countResult = await pool.query(countQuery, countParams);
      const totalCount = Number.parseInt(countResult.rows[0]?.count ?? 0);

      res.json({
        data: result.rows,
        pagination: {
          page: Number.parseInt(page),
          limit: Number.parseInt(limit),
          total: totalCount,
          pages: Math.ceil(totalCount / limit),
        },
      });
    } catch (err) {
      console.error("Error fetching orders:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/freight-management/orders/:id
   * Get detailed information for a specific freight order
   */
  router.get("/orders/:id", lenientLimiter, async (req, res) => {
    try {
      const { id } = req.params;

      const query = `
        SELECT 
          f.*,
          fs.id as shipment_id,
          fs.status,
          fs.assigned_carrier_id,
          fs.estimated_delivery,
          fs.actual_delivery,
          fs.current_location,
          fs.current_lat,
          fs.current_lng,
          fs.delivery_notes,
          fs.created_at as shipment_created_at,
          fs.updated_at as shipment_updated_at,
          t."tname" as carrier_name,
          t."mobile" as carrier_phone,
          t."email" as carrier_email,
          t."city" as carrier_city
        FROM freight_list f
        LEFT JOIN freight_shipments fs ON f.id = fs.freight_id
        LEFT JOIN transport_list t ON fs.assigned_carrier_id = t.id
        WHERE f.id = $1
      `;

      const result = await pool.query(query, [id]);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "Order not found" });
      }

      // Get timeline history
      const timelineQuery = `
        SELECT * FROM freight_shipment_timeline
        WHERE shipment_id = (SELECT id FROM freight_shipments WHERE freight_id = $1)
        ORDER BY created_at ASC
      `;

      const timelineResult = await pool.query(timelineQuery, [id]);

      res.json({
        order: result.rows[0] ?? {},
        timeline: timelineResult.rows,
      });
    } catch (err) {
      console.error("Error fetching order details:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * POST /api/freight-management/orders/:id/assign-carrier
   * Assign a carrier/transport company to a freight order
   */
  router.post("/orders/:id/assign-carrier", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const { carrier_id, estimated_delivery } = req.body;

      if (!carrier_id) {
        return res.status(400).json({ error: "carrier_id is required" });
      }

      const client = await pool.connect();

      try {
        // Check if shipment exists
        const shipmentQuery =
          "SELECT id FROM freight_shipments WHERE freight_id = $1";
        const shipmentResult = await client.query(shipmentQuery, [id]);

        let shipmentId;

        if (shipmentResult.rows.length === 0) {
          // Create new shipment if doesn't exist
          const createQuery = `
            INSERT INTO freight_shipments (freight_id, status, assigned_carrier_id, estimated_delivery)
            VALUES ($1, 'ASSIGNED', $2, $3)
            RETURNING id
          `;
          const createResult = await client.query(createQuery, [
            id,
            carrier_id,
            estimated_delivery,
          ]);
          shipmentId = createResult.rows[0]?.id;
        } else {
          // Update existing shipment
          shipmentId = shipmentResult.rows[0]?.id;
          const updateQuery = `
            UPDATE freight_shipments 
            SET assigned_carrier_id = $1, estimated_delivery = $2, status = 'ASSIGNED', updated_at = NOW()
            WHERE id = $3
          `;
          await client.query(updateQuery, [
            carrier_id,
            estimated_delivery,
            shipmentId,
          ]);
        }

        // Add timeline entry
        const timelineQuery = `
          INSERT INTO freight_shipment_timeline (shipment_id, status, notes, created_at)
          VALUES ($1, 'ASSIGNED', 'Carrier assigned', NOW())
        `;
        await client.query(timelineQuery, [shipmentId]);

        res.json({
          message: "Carrier assigned successfully",
          shipment_id: shipmentId,
        });
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("Error assigning carrier:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * PUT /api/freight-management/orders/:id/track
   * Update shipment tracking information
   */
  router.put("/orders/:id/track", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const {
        status,
        current_location,
        current_lat,
        current_lng,
        delivery_notes,
      } = req.body;

      const client = await pool.connect();

      try {
        // Get shipment
        const shipmentQuery =
          "SELECT id FROM freight_shipments WHERE freight_id = $1";
        const shipmentResult = await client.query(shipmentQuery, [id]);

        if (shipmentResult.rows.length === 0) {
          return res.status(404).json({ error: "Shipment not found" });
        }

        const shipmentId = shipmentResult.rows[0]?.id;

        // Update shipment
        const updateQuery = `
          UPDATE freight_shipments 
          SET status = COALESCE($1, status),
              current_location = COALESCE($2, current_location),
              current_lat = COALESCE($3, current_lat),
              current_lng = COALESCE($4, current_lng),
              delivery_notes = COALESCE($5, delivery_notes),
              updated_at = NOW()
          WHERE id = $6
          RETURNING *
        `;

        const updateResult = await client.query(updateQuery, [
          status,
          current_location,
          current_lat,
          current_lng,
          delivery_notes,
          shipmentId,
        ]);

        // Add timeline entry
        if (status) {
          const timelineQuery = `
            INSERT INTO freight_shipment_timeline (shipment_id, status, notes, created_at)
            VALUES ($1, $2, $3, NOW())
          `;
          await client.query(timelineQuery, [
            shipmentId,
            status,
            delivery_notes,
          ]);
        }

        res.json({
          message: "Shipment updated successfully",
          shipment: updateResult.rows[0] ?? {},
        });
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("Error updating shipment:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * POST /api/freight-management/orders/:id/confirm-delivery
   * Confirm delivery and mark order as completed
   */
  router.post("/orders/:id/confirm-delivery", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const { actual_delivery, delivery_notes } = req.body;

      const client = await pool.connect();

      try {
        // Get shipment
        const shipmentQuery =
          "SELECT id FROM freight_shipments WHERE freight_id = $1";
        const shipmentResult = await client.query(shipmentQuery, [id]);

        if (shipmentResult.rows.length === 0) {
          return res.status(404).json({ error: "Shipment not found" });
        }

        const shipmentId = shipmentResult.rows[0]?.id;

        // Update shipment
        const updateQuery = `
          UPDATE freight_shipments 
          SET status = 'DELIVERED',
              actual_delivery = $1,
              delivery_notes = $2,
              updated_at = NOW()
          WHERE id = $3
          RETURNING *
        `;

        const updateResult = await client.query(updateQuery, [
          actual_delivery || new Date(),
          delivery_notes,
          shipmentId,
        ]);

        // Add timeline entry
        const timelineQuery = `
          INSERT INTO freight_shipment_timeline (shipment_id, status, notes, created_at)
          VALUES ($1, 'DELIVERED', $2, NOW())
        `;
        await client.query(timelineQuery, [shipmentId, delivery_notes]);

        res.json({
          message: "Delivery confirmed successfully",
          shipment: updateResult.rows[0] ?? {},
        });
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("Error confirming delivery:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/freight-management/stats
   * Get freight management statistics
   */
  router.get("/stats", lenientLimiter, async (req, res) => {
    try {
      const statsQueries = {
        active_shipments: `SELECT COUNT(*) as count FROM freight_shipments WHERE status IN ('ASSIGNED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY')`,
        delivered: `SELECT COUNT(*) as count FROM freight_shipments WHERE status = 'DELIVERED'`,
        delayed: `SELECT COUNT(*) as count FROM freight_shipments WHERE estimated_delivery < NOW() AND status != 'DELIVERED'`,
        avg_delivery_time: `SELECT 
          AVG(EXTRACT(DAY FROM (actual_delivery - created_at))) as avg_days
          FROM freight_shipments 
          WHERE actual_delivery IS NOT NULL`,
      };

      const results = {};

      for (const [key, query] of Object.entries(statsQueries)) {
        const result = await pool.query(query);
          results[key] =
            result.rows[0]?.count === undefined
              ? result.rows[0]?.[Object.keys(result.rows[0])[0]]
              : result.rows[0]?.count;
      }

      res.json(results);
    } catch (err) {
      console.error("Error fetching stats:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

module.exports = freightManagementRouterFactory;
