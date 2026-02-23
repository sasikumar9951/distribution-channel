const express = require("express");
const router = express.Router();
const { limiters } = require("../utils/rate-limiter");

/**
 * Analytics Routes
 * Provides comprehensive analytics data for quotations, mail replies, routes, and more
 */

/**
 * Validate and sanitize the period parameter to prevent SQL injection
 * Only allows: day, week, month, year
 * @param {string} period - The period value from user input
 * @returns {string} - The validated period value
 * @throws {Error} - If period is invalid
 */
const validatePeriod = (period) => {
  const allowedPeriods = ["day", "week", "month", "year"];
  const normalizedPeriod = (period || "day").toLowerCase().trim();

  if (!allowedPeriods.includes(normalizedPeriod)) {
    throw new Error(
      `Invalid period. Allowed values: ${allowedPeriods.join(", ")}`
    );
  }

  return normalizedPeriod;
}

const analyticsRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();

  /**
   * GET /api/analytics/quotation
   * Quotation analytics with time-series data
   */
  router.get("/quotation", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware
      const { start_date, end_date, period = "day" } = req.query;

      // Validate period parameter to prevent SQL injection
      let validatedPeriod;
      try {
        validatedPeriod = validatePeriod(period);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }

      let dateFilter = "";
      const params = [];

      // Convert date strings to proper timestamps
      // If start_date is '2023-12-03', convert to '2023-12-03 00:00:00'
      // If end_date is '2025-12-03', convert to '2025-12-03 23:59:59' to include full day
      if (start_date) {
        dateFilter += ` AND q.created_at >= $${params.length + 1}`;
        params.push(start_date + " 00:00:00");
      }

      if (end_date) {
        dateFilter += ` AND q.created_at < $${params.length + 1}`;
        params.push(
          new Date(end_date).toISOString().split("T")[0] + " 23:59:59"
        );
      }

      // console.log(
      //   "Quotation analytics query - date filter:",
      //   dateFilter,
      //   "params:",
      //   params
      // );

      // Get overall summary FIRST to check if there's any data
      const summaryQuery = `
        SELECT 
          COUNT(q.id) as total_quotations,
          SUM(CASE WHEN q.status = 'Sent' THEN 1 ELSE 0 END) as total_sent,
          COUNT(DISTINCT qf.recipient_id) as unique_recipients,
          COUNT(qf.id) as total_feedback,
          ROUND(
            CAST(SUM(CASE WHEN qf.feedback_type = 'Quote Accepted' THEN 1 ELSE 0 END) AS DECIMAL) 
            / NULLIF(COUNT(qf.id), 0) * 100, 
            2
          ) as overall_acceptance_rate
        FROM quotations q
        LEFT JOIN quotation_feedback qf ON q.id = qf.quotation_id
        WHERE 1=1 ${dateFilter}
      `;

      const summaryResult = await pool.query(summaryQuery, params);
      // console.log("Quotation summary result:", summaryResult.rows[0]);

      // Get quotation metrics by time period
      const query = `
        SELECT 
          DATE_TRUNC('${validatedPeriod}', COALESCE(q.created_at, NOW())) as period,
          COUNT(q.id) as total_sent,
          SUM(CASE WHEN q.status = 'Sent' THEN 1 ELSE 0 END) as sent,
          SUM(CASE WHEN q.status = 'Draft' THEN 1 ELSE 0 END) as draft,
          COUNT(qf.id) as feedback_received,
          SUM(CASE WHEN qf.feedback_type = 'Quote Accepted' THEN 1 ELSE 0 END) as accepted,
          SUM(CASE WHEN qf.feedback_type = 'Quote Rejected' THEN 1 ELSE 0 END) as rejected,
          ROUND(
            CAST(SUM(CASE WHEN qf.feedback_type = 'Quote Accepted' THEN 1 ELSE 0 END) AS DECIMAL) 
            / NULLIF(COUNT(qf.id), 0) * 100, 
            2
          ) as acceptance_rate,
          AVG(qf.feedback_rating) as avg_rating
        FROM quotations q
        LEFT JOIN quotation_feedback qf ON q.id = qf.quotation_id
        WHERE 1=1 ${dateFilter}
        GROUP BY DATE_TRUNC('${validatedPeriod}', COALESCE(q.created_at, NOW()))
        ORDER BY period DESC
      `;

      const result = await pool.query(query, params);
      // console.log(
      //   "Quotation timeseries result rows:",
      //   result.rowCount,
      //   result.rows
      // );

      res.json({
        timeseries: result.rows,
        summary: summaryResult.rows[0],
      });
    } catch (err) {
      console.error("Error fetching quotation analytics:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/analytics/mail-replies
   * Mail reply analytics with status breakdown
   */
  router.get("/mail-replies", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware
      const { start_date, end_date } = req.query;

      let dateFilter = "";
      const params = [];

      if (start_date) {
        dateFilter += ` AND mr.received_at >= $${params.length + 1}`;
        params.push(start_date);
      }

      if (end_date) {
        dateFilter += ` AND mr.received_at <= $${params.length + 1}`;
        params.push(end_date);
      }

      // Status breakdown
      const statusQuery = `
        SELECT 
          mr.status,
          COUNT(*) as count
        FROM mail_replies mr
        WHERE 1=1 ${dateFilter}
        GROUP BY mr.status
      `;

      const statusResult = await pool.query(statusQuery, params);

      // Response time analysis
      const responseTimeQuery = `
        SELECT 
          AVG(EXTRACT(HOUR FROM (mr.received_at - q.created_at))) as avg_response_hours,
          MIN(EXTRACT(HOUR FROM (mr.received_at - q.created_at))) as min_response_hours,
          MAX(EXTRACT(HOUR FROM (mr.received_at - q.created_at))) as max_response_hours
        FROM mail_replies mr
        LEFT JOIN quotations q ON mr.quotation_id = q.id
        WHERE 1=1 ${dateFilter}
      `;

      const responseTimeResult = await pool.query(responseTimeQuery, params);

      // Overall stats
      const statsQuery = `
        SELECT 
          COUNT(*) as total_replies,
          COUNT(DISTINCT mr.from_email) as unique_senders,
          COUNT(mr.quotation_id) as replies_linked_to_quotations
        FROM mail_replies mr
        WHERE 1=1 ${dateFilter}
      `;

      const statsResult = await pool.query(statsQuery, params);

      res.json({
        status_breakdown: statusResult.rows,
        response_time: responseTimeResult.rows[0],
        stats: statsResult.rows[0],
      });
    } catch (err) {
      console.error("Error fetching mail analytics:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/analytics/routes
   * Route planning analytics
   */
  router.get("/routes", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware
      const { start_date, end_date } = req.query;

      let dateFilter = "";
      const params = [];

      if (start_date) {
        dateFilter += ` AND sr.created_at >= $${params.length + 1}`;
        params.push(start_date);
      }

      if (end_date) {
        dateFilter += ` AND sr.created_at <= $${params.length + 1}`;
        params.push(end_date);
      }

      // Route usage
      const usageQuery = `
        SELECT 
          origin,
          destination,
          COUNT(*) as times_used,
          AVG(distance::NUMERIC) as avg_distance,
          AVG(cost::NUMERIC) as avg_cost,
          MAX(created_at) as last_used
        FROM saved_routes sr
        WHERE 1=1 ${dateFilter}
        GROUP BY origin, destination
        ORDER BY times_used DESC
        LIMIT 20
      `;

      const usageResult = await pool.query(usageQuery, params);

      // Public vs Private routes
      const accessibilityQuery = `
        SELECT 
          CASE WHEN sr.is_public THEN 'Public' ELSE 'Private' END as accessibility,
          COUNT(*) as count
        FROM saved_routes sr
        WHERE 1=1 ${dateFilter}
        GROUP BY is_public
      `;

      const accessibilityResult = await pool.query(accessibilityQuery, params);

      // Cost and distance stats
      const statsQuery = `
        SELECT 
          COUNT(*) as total_routes,
          AVG(distance::NUMERIC) as avg_distance_km,
          AVG(cost::NUMERIC) as avg_cost,
          MIN(cost::NUMERIC) as min_cost,
          MAX(cost::NUMERIC) as max_cost
        FROM saved_routes sr
        WHERE 1=1 ${dateFilter}
      `;

      const statsResult = await pool.query(statsQuery, params);

      res.json({
        top_routes: usageResult.rows,
        accessibility: accessibilityResult.rows,
        stats: statsResult.rows[0],
      });
    } catch (err) {
      console.error("Error fetching route analytics:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/analytics/freight
   * Freight management analytics
   */
  router.get("/freight", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware
      const { start_date, end_date } = req.query;

      let dateFilter = "";
      const params = [];

      if (start_date) {
        dateFilter += ` AND fs.created_at >= $${params.length + 1}`;
        params.push(start_date);
      }

      if (end_date) {
        dateFilter += ` AND fs.created_at <= $${params.length + 1}`;
        params.push(end_date);
      }

      // Status breakdown
      const statusQuery = `
        SELECT 
          fs.status,
          COUNT(*) as count
        FROM freight_shipments fs
        WHERE 1=1 ${dateFilter}
        GROUP BY fs.status
      `;

      const statusResult = await pool.query(statusQuery, params);

      // Delivery performance
      const performanceQuery = `
        SELECT 
          AVG(EXTRACT(DAY FROM (fs.actual_delivery - fs.created_at))) as avg_delivery_days,
          COUNT(CASE WHEN fs.actual_delivery > fs.estimated_delivery THEN 1 END) as late_deliveries,
          COUNT(CASE WHEN fs.actual_delivery <= fs.estimated_delivery THEN 1 END) as ontime_deliveries,
          ROUND(
            CAST(COUNT(CASE WHEN fs.actual_delivery <= fs.estimated_delivery THEN 1 END) AS DECIMAL) 
            / NULLIF(COUNT(fs.actual_delivery), 0) * 100, 
            2
          ) as ontime_percentage
        FROM freight_shipments fs
        WHERE fs.actual_delivery IS NOT NULL ${dateFilter}
      `;

      const performanceResult = await pool.query(performanceQuery, params);

      // Carrier performance
      const carrierQuery = `
        SELECT 
          t."tname" as carrier_name,
          COUNT(fs.id) as shipments,
          COUNT(CASE WHEN fs.status = 'DELIVERED' THEN 1 END) as delivered,
          ROUND(
            CAST(COUNT(CASE WHEN fs.status = 'DELIVERED' THEN 1 END) AS DECIMAL) 
            / NULLIF(COUNT(fs.id), 0) * 100, 
            2
          ) as delivery_rate
        FROM freight_shipments fs
        LEFT JOIN transport_list t ON fs.assigned_carrier_id = t.id
        WHERE 1=1 ${dateFilter}
        GROUP BY t."tname"
        ORDER BY shipments DESC
      `;

      const carrierResult = await pool.query(carrierQuery, params);

      res.json({
        status_breakdown: statusResult.rows,
        delivery_performance: performanceResult.rows[0],
        carrier_performance: carrierResult.rows,
      });
    } catch (err) {
      console.error("Error fetching freight analytics:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/analytics/revenue
   * Revenue time series aggregated by period (day|month)
   */
  router.get("/revenue", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware
      const { start_date, end_date, period = "month" } = req.query;

      // Validate period parameter to prevent SQL injection
      let validatedPeriod;
      try {
        validatedPeriod = validatePeriod(period);
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }

      let dateFilter = "";
      const params = [];

      if (start_date) {
        dateFilter += ` AND "fDate" >= $${params.length + 1}`;
        params.push(start_date);
      }

      if (end_date) {
        dateFilter += ` AND "fDate" <= $${params.length + 1}`;
        params.push(end_date);
      }

      // Aggregate payments (pmt) by requested period. freight_list uses "fDate" as the date column.
      const revenueQuery = `
        SELECT
          DATE_TRUNC('${validatedPeriod}', "fDate") as period,
          COALESCE(SUM(
            CAST(NULLIF(regexp_replace(pmt::text, '[^0-9.]', '', 'g'), '') AS NUMERIC)
          ), 0) as revenue
        FROM freight_list
        WHERE 1=1 ${dateFilter}
        GROUP BY DATE_TRUNC('${validatedPeriod}', "fDate")
        ORDER BY period ASC
      `;

      const result = await pool.query(revenueQuery, params);

      res.json({ timeseries: result.rows });
    } catch (err) {
      console.error("Error fetching revenue analytics:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // Dev: return sample analytics payload (useful for UI/demo without DB changes)
  router.get("/sample", lenientLimiter, (req, res) => {
    return res.json({
      revenue: {
        timeseries: [
          { period: "2024-12-31T18:30:00.000Z", revenue: "370926" },
          { period: "2025-01-31T18:30:00.000Z", revenue: "409562" },
          { period: "2025-02-28T18:30:00.000Z", revenue: "230579" },
          { period: "2025-03-31T18:30:00.000Z", revenue: "184261" },
          { period: "2025-04-30T18:30:00.000Z", revenue: "256904" },
          { period: "2025-05-31T18:30:00.000Z", revenue: "246187" },
          { period: "2025-06-30T18:30:00.000Z", revenue: "290364" },
          { period: "2025-07-31T18:30:00.000Z", revenue: "244046" },
          { period: "2025-08-31T18:30:00.000Z", revenue: "365655" },
          { period: "2025-09-30T18:30:00.000Z", revenue: "296818" },
          { period: "2025-10-31T18:30:00.000Z", revenue: "193667" },
        ],
      },
      quotation: {
        timeseries: [
          {
            period: "2025-11-30T18:30:00.000Z",
            total_sent: "1",
            sent: "1",
            draft: "0",
            feedback_received: "1",
            accepted: "1",
            rejected: "0",
            acceptance_rate: "100.00",
            avg_rating: "5.0000000000000000",
          },
        ],
        summary: {
          total_quotations: "1",
          total_sent: "1",
          unique_recipients: "1",
          total_feedback: "1",
          overall_acceptance_rate: "100.00",
        },
      },
      mail: {
        status_breakdown: [],
        response_time: {
          avg_response_hours: null,
          min_response_hours: null,
          max_response_hours: null,
        },
        stats: {
          total_replies: "0",
          unique_senders: "0",
          replies_linked_to_quotations: "0",
        },
      },
      freight: {
        status_breakdown: [],
        delivery_performance: {
          avg_delivery_days: null,
          late_deliveries: "0",
          ontime_deliveries: "0",
          ontime_percentage: null,
        },
        carrier_performance: [],
      },
    });
  });

  /**
   * GET /api/analytics/dashboard-summary
   * Overall dashboard summary combining all metrics
   */
  router.get("/dashboard-summary", lenientLimiter, async (req, res) => {
    try {
      const { days = 30 } = req.query;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - Number.parseInt(days));

      const summaryQuery = `
        SELECT 
          (SELECT COUNT(*) FROM quotations WHERE created_at >= $1) as quotations_created,
          (SELECT COUNT(*) FROM quotation_feedback WHERE created_at >= $1) as feedback_received,
          (SELECT COUNT(*) FROM mail_replies WHERE received_at >= $1) as emails_received,
          (SELECT COUNT(*) FROM saved_routes WHERE created_at >= $1) as routes_saved,
          (SELECT COUNT(*) FROM freight_shipments WHERE created_at >= $1 AND status = 'DELIVERED') as shipments_delivered,
          (SELECT COUNT(*) FROM freight_shipments WHERE created_at >= $1 AND status IN ('PENDING', 'ASSIGNED', 'IN_TRANSIT')) as active_shipments
      `;

      const result = await pool.query(summaryQuery, [startDate]);

      res.json({
        period_days: Number.parseInt(days),
        period_start: startDate,
        period_end: new Date(),
        summary: result.rows[0],
      });
    } catch (err) {
      console.error("Error fetching dashboard summary:", err);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

module.exports = analyticsRouterFactory;
