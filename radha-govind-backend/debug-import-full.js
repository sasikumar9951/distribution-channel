import express from "express";
import { Pool } from "pg";
const pool = new Pool();

const modules = [
  "./routes/freight.js",
  "./routes/party.js",
  "./routes/transport.js",
  "./routes/plant.js",
  "./routes/master-data.js",
  "./routes/products.js",
  "./routes/auth.js",
  "./routes/saved-routes.js",
  "./routes/dashboard.js",
  "./routes/mail-monitor.js",
  "./routes/quotation.js",
  "./routes/freight-management.js",
  "./routes/analytics.js",
  "./routes/admin-pricing.js",
  "./routes/twilio-webhook.js"
];

for (const m of modules) {
  try {
    const mod = await import(m);
    if (mod.default) {
      mod.default(pool);
    }
    console.log(`✅ Loaded ${m}`);
  } catch (err) {
    console.error(`❌ Failed to load ${m}:`);
    console.error(err);
  }
}
