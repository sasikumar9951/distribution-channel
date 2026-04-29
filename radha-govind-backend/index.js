import dotenv from "dotenv";
dotenv.config();
import express from "express";
import cors from "cors";
import { Pool } from "pg";
import { initializeReminderScheduler } from "./utils/reminder-scheduler.js";
import { loadScheduledJobsFromDatabase } from "./utils/scheduler.js";

const app = express();
console.log("--- RADHA GOVIND BACKEND STARTUP (BUILD 1008) ---");
app.disable("x-powered-by");
const port = 5001;
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    credentials: true,
  })
);
app.use(express.json());

if (!process.env.DATABASE_URL) {
  console.error("ERROR: DATABASE_URL environment variable is not set.");
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 30000, // Increased for Neon cold starts
});

// Add error listener to prevent crashes on transient connection drops
pool.on("error", (err) => {
  console.error("Unexpected error on idle database client", err);
});

app.get("/api/debug-schema", async (req, res) => {
  try {
    const client = await pool.connect();
    const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    const columns = await client.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name IN ('unit_list', 'freight_list', 'global_settings')");
    client.release();
    res.json({
      url: process.env.DATABASE_URL?.substring(0, 30) + "...",
      tables: tables.rows.map(r => r.table_name),
      columns: columns.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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
const productPricesModule = await import("./routes/product-prices.js");
const internationalModule = await import("./routes/international-logistics.js");
const oceanChaModule = await import("./routes/ocean-cha.js");
const seaCompareModule = await import("./routes/sea-compare.js");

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
const productPricesRouter = productPricesModule.default(pool);

const internationalRouter = internationalModule.default(pool);
const oceanChaRouter = oceanChaModule.default(pool);
const seaCompareRouter = seaCompareModule.default(pool);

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
app.use("/api/quotation", quotationRouter);
app.use("/api/freight-management", freightManagementRouter);
app.use("/api/analytics", analyticsRouter);
app.use("/api/admin", adminPricingRouter);
app.use("/api/twilio", twilioWebhookRouter);
app.use("/api/product-prices", productPricesRouter);
app.use("/api/international-logistics", internationalRouter);
app.use("/api/ocean-cha", oceanChaRouter);
app.use("/api/sea-compare", seaCompareRouter);

// Health check endpoint
app.get("/api/health", async (req, res) => {
  try {
    const client = await pool.connect();
    await client.query("SELECT 1");
    client.release();
    res.json({ status: "ok", db: "connected", uptime: process.uptime(), timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: "error", db: "disconnected", error: err.message });
  }
});

// 404 handler for unmatched API routes
app.use("/api", (req, res) => {
  res.status(404).json({ success: false, error: `Route ${req.method} ${req.originalUrl} not found` });
});

// Global error handler (must be last middleware)
const { globalErrorHandler } = await import("./utils/error-handler.js");
app.use(globalErrorHandler);

app.listen(port, () => {
  console.log("Backend server is running on http://localhost:5001");
  
  // Initialize background tasks
  initializeReminderScheduler(pool);
  loadScheduledJobsFromDatabase(pool)
    .then(() => console.log("✅ Quotation scheduler initialized"))
    .catch(err => console.error("⚠️ Failed to load scheduled jobs:", err.message));
});
