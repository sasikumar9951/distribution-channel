const express = require("express");
const router = express.Router();
const { limiters } = require("../utils/rate-limiter");

const dashboardRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();

  // GET: Dashboard Stats
  router.get("/stats", lenientLimiter, async (req, res) => {
    try {
      const client = await pool.connect();

      // 1. Total Customers
      const partyQuery = await client.query("SELECT COUNT(*) FROM party_list");
      const totalCustomers = Number.parseInt(partyQuery.rows[0].count || 0);

      // 2. Total Orders (Freight)
      const freightQuery = await client.query(
        "SELECT COUNT(*) FROM freight_list"
      );
      const totalOrders = Number.parseInt(freightQuery.rows[0].count || 0);

      // 3. Total Manufacturers (Plants)
      const plantQuery = await client.query("SELECT COUNT(*) FROM plant_list");
      const totalManufacturers = Number.parseInt(plantQuery.rows[0].count || 0);

      // 4. Saved Routes (Quotations/Plans)
      // Note: Table illana 0 nu varum (Safety check)
      let totalSavedRoutes = 0;
      try {
        const routeQuery = await client.query(
          "SELECT COUNT(*) FROM saved_routes"
        );
        totalSavedRoutes = Number.parseInt(routeQuery.rows[0].count || 0);
      } catch (e) {
        console.warn("Saved Routes table might be missing");
      }

      // 4b. Pending Quotations (awaiting approval/action)
      let pendingQuotations = 0;
      try {
        const pendingQuery = await client.query(
          "SELECT COUNT(*) FROM quotations WHERE status != 'Draft'"
        );
        pendingQuotations = Number.parseInt(pendingQuery.rows[0].count || 0);
      } catch (e) {
        console.warn(
          "Quotations table might be missing or pending query failed"
        );
      }

      // 5. Total Revenue
      let totalRevenue = 0;
      try {
        const revenueQuery = await client.query(`
          SELECT SUM(CAST(NULLIF(regexp_replace(pmt::text, '[^0-9.]', '', 'g'), '') AS NUMERIC)) 
          FROM freight_list
        `);
        totalRevenue = Number.parseInt(revenueQuery.rows[0].sum || 0);
      } catch (e) {
        console.error("Revenue Calculation Error:", e.message);
      }

      client.release();

      res.json({
        success: true,
        customers: totalCustomers,
        orders: totalOrders,
        revenue: totalRevenue,
        manufacturers: totalManufacturers,
        savedRoutes: totalSavedRoutes,
        pendingQuotations: pendingQuotations,
      });
    } catch (err) {
      console.error("Dashboard Stats Error:", err);
      res.status(500).json({ error: "Failed to fetch stats" });
    }
  });

  return router;
};

module.exports = dashboardRouterFactory;
