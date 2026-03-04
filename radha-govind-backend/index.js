import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import { Pool } from "pg";
import { initializeReminderScheduler } from "./utils/reminder-scheduler.js";
import { loadScheduledJobsFromDatabase } from "./utils/scheduler.js";

const app = express();
app.disable("x-powered-by");
const port = 5000;
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    credentials: true,
  })
);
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
// (All routers are now imported dynamically below for ES module compatibility)

// Dynamic import for ES module compatibility
const freightModule = await import("./routes/freight.js");
const partyModule = await import("./routes/party.js");
const transportModule = await import("./routes/transport.js");
const plantModule = await import("./routes/plant.js");
const masterDataModule = await import("./routes/master-data.js");
const productsModule = await import("./routes/products.js");
const authModule = await import("./routes/auth.js");
const savedRoutesModule = await import("./routes/saved-routes.js");
const dashboardModule = await import("./routes/dashboard.js");
const mailMonitorModule = await import("./routes/mail-monitor.js");
const quotationModule = await import("./routes/quotation.js");
const freightManagementModule = await import("./routes/freight-management.js");
const analyticsModule = await import("./routes/analytics.js");
const adminPricingModule = await import("./routes/admin-pricing.js");
const twilioWebhookModule = await import("./routes/twilio-webhook.js");

const freightRouter = freightModule.default(pool);
const partyRouter = partyModule.default(pool);
const transportRouter = transportModule.default(pool);
const plantRouter = plantModule.default(pool);
const masterDataRouter = masterDataModule.default(pool);
const masterDataDownloadRouter = masterDataModule.downloadCsv(pool);
const productsRouter = productsModule.default(pool);
const authRouter = authModule.default(pool);
const savedRoutesRouter = savedRoutesModule.default(pool);
const dashboardRouter = dashboardModule.default(pool);
const mailMonitorRouter = mailMonitorModule.default(pool);
const quotationRouter = quotationModule.default(pool);
const freightManagementRouter = freightManagementModule.default(pool);
const analyticsRouter = analyticsModule.default(pool);
const adminPricingRouter = adminPricingModule.default(pool);
const twilioWebhookRouter = twilioWebhookModule.default(pool);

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
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'freight_list'",
    );
    res.json(result.rows.map((row) => row.column_name));
  } catch (err) {
    res.send(err.message);
  }
});

// Initialize reminder scheduler
initializeReminderScheduler(pool);

// Load scheduled quotation jobs from database on startup
await loadScheduledJobsFromDatabase(pool);
console.log("✅ Quotation scheduler initialized on startup");

// 5. Start Server
app.listen(port, () => {
  console.log(`Backend server is running on http://localhost:${port}`);
});
