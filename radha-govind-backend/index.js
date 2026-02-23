require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const { initializeReminderScheduler } = require("./utils/reminder-scheduler");
const { loadScheduledJobsFromDatabase } = require("./utils/scheduler");

const app = express();
const port = 5000;
app.use(cors());
app.use(express.json());

// 1. Create the database connection pool
if (!process.env.DATABASE_URL) {
  console.error("ERROR: DATABASE_URL environment variable is not set.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 10000, // 10 seconds varaikum wait pannum (New Line)
});
// 2. Test DB Route
app.get("/test-db", async (req, res) => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW()");
    res.json({
      message: "Database connection successful!",
      time: result.rows[0].now,
    });
    client.release();
  } catch (err) {
    console.error("Database connection error:", err);
    res.status(500).json({
      message: "Database connection failed!",
      error: err.message,
    });
  }
});

// 3. Import Routes
const freightRouter = require("./routes/freight")(pool);
const partyRouter = require("./routes/party")(pool);
const transportRouter = require("./routes/transport")(pool);
const plantRouter = require("./routes/plant")(pool);
const masterDataRouter = require("./routes/master-data")(pool);
// mount the downloadCsv router as well (secure whitelist is handled inside)
const masterDataDownloadRouter = require("./routes/master-data").downloadCsv(
  pool
);
const productsRouter = require("./routes/products")(pool);
const authRouter = require("./routes/auth")(pool);
const savedRoutesRouter = require("./routes/saved-routes")(pool);
const dashboardRouter = require("./routes/dashboard")(pool);
const mailMonitorRouter = require("./routes/mail-monitor")(pool);
const quotationRouter = require("./routes/quotation")(pool); // NEW IMPORT
const freightManagementRouter = require("./routes/freight-management")(pool); // NEW IMPORT
const analyticsRouter = require("./routes/analytics")(pool); // NEW IMPORT
const adminPricingRouter = require("./routes/admin-pricing")(pool);
const twilioWebhookRouter = require("./routes/twilio-webhook")(pool); // NEW IMPORT

// 4. Use Routes
app.use("/api/freight", freightRouter);
app.use("/api/party", partyRouter);
app.use("/api/transport", transportRouter);
app.use("/api/plant", plantRouter);
app.use("/api/master-data", masterDataRouter);
app.use("/api/master-data", masterDataDownloadRouter);
app.use("/api/products", productsRouter);
app.use("/api/auth", authRouter);
app.use("/api/saved-routes", savedRoutesRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/mail-monitor", mailMonitorRouter);
app.use("/api/quotation", quotationRouter); // NEW ROUTE
app.use("/api/freight-management", freightManagementRouter); // NEW ROUTE
app.use("/api/analytics", analyticsRouter); // NEW ROUTE
app.use("/api/admin", adminPricingRouter);
app.use("/api/twilio", twilioWebhookRouter); // NEW ROUTE
// Add this temporarily in index.js to find column names
app.get("/check-columns", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'freight_list'"
    );
    res.json(result.rows.map((row) => row.column_name));
  } catch (err) {
    res.send(err.message);
  }
});

// Initialize reminder scheduler
initializeReminderScheduler(pool);

// Load scheduled quotation jobs from database on startup
loadScheduledJobsFromDatabase(pool).then(() => {
  console.log("✅ Quotation scheduler initialized on startup");
});

// 5. Start Server
app.listen(port, () => {
  console.log(`Backend server is running on http://localhost:${port}`);
});
