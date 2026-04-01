import express from "express";
import { Pool } from "pg";
const pool = new Pool();

try {
  const freightModule = await import("./routes/freight.js");
  const freightRouter = freightModule.default(pool);
  console.log("Freight module loaded successfully");
} catch (err) {
  console.error("Error loading freight module:");
  console.error(err);
}

try {
  const productsModule = await import("./routes/products.js");
  const productsRouter = productsModule.default(pool);
  console.log("Products module loaded successfully");
} catch (err) {
  console.error("Error loading products module:");
  console.error(err);
}

try {
  const quotationModule = await import("./routes/quotation.js");
  const quotationRouter = quotationModule.default(pool);
  console.log("Quotation module loaded successfully");
} catch (err) {
  console.error("Error loading quotation module:");
  console.error(err);
}
