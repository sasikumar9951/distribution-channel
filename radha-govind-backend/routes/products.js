import express from "express";
import multer from "multer";

import { uploadToS3, deleteFromS3, streamFromS3 } from "../utils/s3.js";
import { limiters } from "../utils/rate-limiter.js";

const router = express.Router();

// Configure multer to use memory storage; files will be uploaded to S3
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per file
    files: 5 // Maximum 5 files per request
  }
});
// Move helper functions to module scope so they are not recreated per-initialization
/**
 * Helper: Parse Excel rows from workbook
 */
const parseExcelRows = async (buffer) => {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.getWorksheet(1);
  const rows = [];

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      const obj = {};
      row.eachCell((cell, colNumber) => {
        const header = worksheet.getRow(1).getCell(colNumber).value;
        obj[header] = cell.value;
      });
      rows.push(obj);
    }
  });

  return rows;
};

/**
 * Helper: Extract product name from row with fallback columns
 */
const extractProductName = (row) => {
  return row.name || row.Name || row["Product Name"];
};

/**
 * Helper: Parse parameters safely
 */
const parseParameters = (paramValue) => {
  if (!paramValue) return null;
  try {
    return typeof paramValue === "string" ? JSON.parse(paramValue) : paramValue;
  } catch (e) {
    // Log error message only, avoid logging user data
    console.warn(
      "parseParameters: failed to parse JSON parameters:",
      e.message,
    );
    return null;
  }
};

/**
 * Helper: Build product values for insertion
 */
const buildProductValues = (row) => {
  const name = extractProductName(row);
  const params = parseParameters(row.parameters);

  return [
    name,
    row.famous_name || row.FamousName || null,
    row.grade || null,
    row.status || "Active",
    row.status_from || null,
    row.status_to || null,
    params ? JSON.stringify(params) : null,
    row.description || null,
    row.domestic_tax || 0,
    row.overseas_tax || 0,
  ];
};

/**
 * Helper: Insert single product row
 */
const insertProductRow = async (client, row, insertQuery, rowIndex) => {
  const name = extractProductName(row);
  if (!name) {
    return { success: false, row: rowIndex + 1, reason: "Missing name" };
  }

  // Validate and parse parameters explicitly so parsing errors are handled
  if (row.parameters) {
    const parsed = parseParameters(row.parameters);
    if (parsed === null) {
      return {
        success: false,
        row: rowIndex + 1,
        reason: "Invalid JSON in 'parameters' field",
      };
    }
  }

  try {
    const values = buildProductValues(row);
    const result = await client.query(insertQuery, values);
    return { success: true, product: result.rows[0] };
  } catch (error) {
    return { success: false, row: rowIndex + 1, reason: error.message };
  }
};

/**
 * Helper: Process all product rows
 */
const processProductRows = async (client, rows) => {
  const insertQuery = `
    INSERT INTO products (name, famous_name, grade, status, status_from, status_to, specifications, description, domestic_tax, overseas_tax)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    RETURNING *
  `;

  const inserted = [];
  const failed = [];

  for (let i = 0; i < rows.length; i++) {
    const result = await insertProductRow(client, rows[i], insertQuery, i);
    if (result.success) {
      inserted.push(result.product);
    } else {
      failed.push(result);
    }
  }

  return { inserted, failed };
};

const productsRouterFactory = (pool) => {
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  // GET: List all products with pagination
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      const page = Number.parseInt(req.query.page) || 1;
      const limit = Number.parseInt(req.query.limit) || 20;
      const offset = (page - 1) * limit;

      const client = await pool.connect();

      const dataQuery = `
        SELECT id, name, famous_name, grade, status, status_from, status_to, specifications, description, price, price_given_by, created_at, updated_at
        FROM products
        ORDER BY created_at DESC
        LIMIT $1 OFFSET $2
      `;
      const countQuery = "SELECT COUNT(*) AS count FROM products";

      const dataResult = await client.query(dataQuery, [limit, offset]);
      const countResult = await client.query(countQuery);

      client.release();

      res.json({
        data: dataResult.rows,
        totalCount: Number.parseInt(countResult.rows[0].count || 0),
        page,
        limit,
        totalPages: Math.ceil(
          Number.parseInt(countResult.rows[0].count || 0) / limit,
        ),
      });
    } catch (err) {
      console.error("Error fetching products:", err);
      res.status(500).json({ error: err.message });
    }
  });
  // GET: Export all products as Excel
  router.get("/export", moderateLimiter, async (req, res) => {
    try {
      const client = await pool.connect();
      const q = `SELECT id, name, famous_name, grade, status, status_from, status_to, parameters, description, price_given_by, created_at, updated_at FROM products ORDER BY created_at DESC`;
      const result = await client.query(q);
      client.release();

      const ExcelJS = (await import("exceljs")).default;
      const data = result.rows.map((r) => ({
        id: r.id,
        name: r.name,
        famous_name: r.famous_name,
        grade: r.grade,
        status: r.status,
        status_from: r.status_from,
        status_to: r.status_to,
        parameters: r.parameters ? JSON.stringify(r.parameters) : "",
        description: r.description || "",
        price: r.price || 0,
        price_given_by: r.price_given_by || "",
        created_at: r.created_at,
        updated_at: r.updated_at,
      }));

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Products");

      if (data.length > 0) {
        const headers = Object.keys(data[0]);
        worksheet.columns = headers.map((header) => ({ header, key: header }));
        data.forEach((row) => worksheet.addRow(row));
      }

      const buf = await workbook.xlsx.writeBuffer();

      res.setHeader(
        "Content-Disposition",
        `attachment; filename=products_export_${Date.now()}.xlsx`,
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      return res.send(buf);
    } catch (err) {
      console.error("Error exporting products:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // GET: Fetch single product by ID with attachments
  router.get("/:id", lenientLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();

      const productQuery = "SELECT * FROM products WHERE id = $1";
      const attachmentsQuery =
        "SELECT * FROM product_attachments WHERE product_id = $1 ORDER BY uploaded_at DESC";

      const productResult = await client.query(productQuery, [id]);
      const attachmentsResult = await client.query(attachmentsQuery, [id]);

      client.release();

      if (productResult.rows.length === 0) {
        return res.status(404).json({ message: "Product not found" });
      }

      res.json({
        product: productResult.rows[0],
        attachments: attachmentsResult.rows,
      });
    } catch (err) {
      console.error("Error fetching product:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // POST: Create product with optional attachments
  router.post(
    "/",
    moderateLimiter,
    upload.array("attachments", 5),
    async (req, res) => {
      try {
        const {
          name,
          famous_name,
          grade,
          status,
          status_from,
          status_to,
          parameters,
          description,
          price,
          price_given_by,
          domestic_tax,
          overseas_tax
        } = req.body;

        if (!name) {
          return res.status(400).json({ error: "Product name is required" });
        }

        const client = await pool.connect();
        await client.query("BEGIN");

        try {
          // Parse parameters if string
          let parsedParams = {};
          if (parameters) {
            try {
              parsedParams =
                typeof parameters === "string"
                  ? JSON.parse(parameters)
                  : parameters;
            } catch (e) {
              // Log error message only, avoid logging user data
              console.warn("Failed to parse parameters:", e.message);
              parsedParams = {};
            }
          }

          // Insert product
          const productQuery = `
          INSERT INTO products (name, famous_name, grade, status, status_from, status_to, specifications, description, price, price_given_by, domestic_tax, overseas_tax)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING *
        `;
          const productValues = [
            name,
            famous_name || null,
            grade || null,
            status || "Active",
            status_from || null,
            status_to || null,
            JSON.stringify(parsedParams),
            description || null,
            price || 0,
            price_given_by || null,
            domestic_tax || 0,
            overseas_tax || 0
          ];

          const productResult = await client.query(productQuery, productValues);
          const productId = productResult.rows[0].id;

          // Insert attachments if any (upload to S3)
          if (req.files && req.files.length > 0) {
            const attQuery = `
            INSERT INTO product_attachments (product_id, file_name, file_path, file_type, file_size)
            VALUES ($1, $2, $3, $4, $5)
          `;

            const crypto = await import('node:crypto');
            for (const file of req.files) {
              const uuid = crypto.randomUUID();
              const key = `products/${Date.now()}-${uuid}-${file.originalname}`;
              // upload buffer to s3
              await uploadToS3(file.buffer, key, file.mimetype);
              await client.query(attQuery, [
                productId,
                file.originalname,
                key,
                file.mimetype,
                file.size,
              ]);
            }
          }

          await client.query("COMMIT");
          client.release();

          res.status(201).json({
            message: "Product created successfully!",
            product: productResult.rows[0],
          });
        } catch (dbErr) {
          await client.query("ROLLBACK");
          client.release();
          throw dbErr;
        }
      } catch (err) {
        console.error("Error creating product:", err);
        res.status(500).json({ error: err.message });
      }
    },
  );

  // POST: Bulk upload products from Excel/CSV
  router.post(
    "/upload-excel",
    moderateLimiter,
    upload.single("file"),
    async (req, res) => {
      try {
        if (!req.file)
          return res.status(400).json({ error: "No file uploaded" });

        // Parse Excel rows
        const rows = await parseExcelRows(req.file.buffer);
        if (!Array.isArray(rows) || rows.length === 0) {
          return res.status(400).json({ error: "No rows found in file" });
        }

        // Begin transaction and process rows
        const client = await pool.connect();
        await client.query("BEGIN");
        try {
          const { inserted, failed } = await processProductRows(client, rows);
          await client.query("COMMIT");
          client.release();

          return res.json({
            message: "Upload completed",
            inserted: inserted.length,
            failed,
          });
        } catch (e) {
          await client.query("ROLLBACK");
          client.release();
          throw e;
        }
      } catch (err) {
        console.error("Error uploading excel:", err);
        res.status(500).json({ error: err.message });
      }
    },
  );


  // PUT: Update product
  router.put("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const {
        name,
        famous_name,
        grade,
        status,
        status_from,
        status_to,
        parameters,
        description,
        price,
        price_given_by,
        domestic_tax,
        overseas_tax
      } = req.body;

      const client = await pool.connect();

      let parsedParams = {};
      if (parameters) {
        try {
          parsedParams =
            typeof parameters === "string"
              ? JSON.parse(parameters)
              : parameters;
        } catch (e) {
          // Log error message only, avoid logging user data
          console.warn("Failed to parse parameters:", e.message);
          parsedParams = {};
        }
      }

      const query = `
        UPDATE products
        SET name = COALESCE($1, name),
            famous_name = COALESCE($2, famous_name),
            grade = COALESCE($3, grade),
            status = COALESCE($4, status),
            status_from = COALESCE($5, status_from),
            status_to = COALESCE($6, status_to),
            specifications = COALESCE($7, specifications),
            description = COALESCE($8, description),
            price = COALESCE($9, price),
            price_given_by = COALESCE($10, price_given_by),
            domestic_tax = COALESCE($11, domestic_tax),
            overseas_tax = COALESCE($12, overseas_tax)
        WHERE id = $13
        RETURNING *
      `;

      // Fix: convert empty strings to null for timestamp columns
      const finalStatusFrom = status_from === "" ? null : status_from;
      const finalStatusTo = status_to === "" ? null : status_to;

      const result = await client.query(query, [
        name,
        famous_name,
        grade,
        status,
        finalStatusFrom,
        finalStatusTo,
        parameters ? JSON.stringify(parsedParams) : null,
        description,
        price,
        price_given_by,
        domestic_tax,
        overseas_tax,
        id,
      ]);

      client.release();

      if (result.rows.length === 0) {
        return res.status(404).json({ message: "Product not found" });
      }

      res.json({
        message: "Product updated",
        product: result.rows[0],
      });
    } catch (err) {
      console.error("Error updating product:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE: Delete product (cascades to attachments)
  router.delete("/:id", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const client = await pool.connect();

      // Fetch attachments first to delete from S3
      const attResult = await client.query(
        "SELECT file_path FROM product_attachments WHERE product_id = $1",
        [id],
      );

      // Delete product (attachments cascade delete)
      const result = await client.query(
        "DELETE FROM products WHERE id = $1 RETURNING *",
        [id],
      );

      client.release();

      // Delete objects from S3
      for (const att of attResult.rows) {
        if (att.file_path) {
          try {
            await deleteFromS3(att.file_path);
          } catch (e) {
            // Log error message only, avoid logging user data
            console.warn("Failed to delete from S3:", e.message);
          }
        }
      }

      if (result.rows.length === 0) {
        return res.status(404).json({ message: "Product not found" });
      }

      res.json({
        message: "Product deleted",
        product: result.rows[0],
      });
    } catch (err) {
      console.error("Error deleting product:", err);
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE: Remove single attachment
  router.delete(
    "/:id/attachments/:attId",
    moderateLimiter,
    async (req, res) => {
      try {
        const { id, attId } = req.params;
        const client = await pool.connect();

        // Fetch attachment
        const result = await client.query(
          "SELECT * FROM product_attachments WHERE id = $1 AND product_id = $2",
          [attId, id],
        );

        if (result.rows.length === 0) {
          client.release();
          return res.status(404).json({ message: "Attachment not found" });
        }

        const attachment = result.rows[0];

        // Delete from DB
        await client.query("DELETE FROM product_attachments WHERE id = $1", [
          attId,
        ]);
        client.release();

        // Delete from S3
        try {
          if (attachment.file_path) {
            await deleteFromS3(attachment.file_path);
          }
        } catch (e) {
          console.warn(
            `Failed to delete S3 object ${attachment.file_path}:`,
            e.message,
          );
        }

        res.json({
          message: "Attachment deleted",
          attachment,
        });
      } catch (err) {
        console.error("Error deleting attachment:", err);
        res.status(500).json({ error: err.message });
      }
    },
  );

  // GET: Download attachment
  router.get(
    "/:id/attachments/:attId/download",
    lenientLimiter,
    async (req, res) => {
      try {
        const { id, attId } = req.params;
        const client = await pool.connect();

        const result = await client.query(
          "SELECT * FROM product_attachments WHERE id = $1 AND product_id = $2",
          [attId, id],
        );

        client.release();

        if (result.rows.length === 0) {
          return res.status(404).json({ message: "Attachment not found" });
        }

        const attachment = result.rows[0];

        // Stream file from S3
        try {
          res.setHeader(
            "Content-Disposition",
            `attachment; filename="${attachment.file_name}"`,
          );
          await streamFromS3(attachment.file_path, res);
        } catch (e) {
          console.error("Error streaming from S3:", e.message);
          return res.status(500).json({ message: "Failed to download file" });
        }
      } catch (err) {
        console.error("Error downloading attachment:", err);
        res.status(500).json({ error: err.message });
      }
    },
  );

  // ============================================
  // DAILY PRICE UPDATE BROADCAST
  // ============================================
  // POST: Send daily price update to all customers
  router.post("/send-daily-rates", moderateLimiter, async (req, res) => {
    try {
      const client = await pool.connect();

      console.log("📊 Starting Daily Price Update Broadcast...");

      // 1. Fetch all products where include_in_daily_update is TRUE
      const productsResult = await client.query(
        `SELECT id, name, price, emoji, tax_details 
         FROM products 
         WHERE include_in_daily_update = true 
         ORDER BY id ASC`,
      );

      if (productsResult.rows.length === 0) {
        client.release();
        return res.status(400).json({
          error: "No products available for daily update",
        });
      }

      console.log(`📦 Found ${productsResult.rows.length} products for update`);

      // 2. Construct formatted rates list
      const ratesList = productsResult.rows
        .map((product) => {
          const name = product.name || "Product";
          const price = product.price || "N/A";
          const taxDetails = product.tax_details || "+tax";
          const emoji = product.emoji || "";

          return `${name} ${price} / ${taxDetails} ${emoji}`.trim();
        })
        .join("\n");

      console.log("📋 Rates List Constructed:\n", ratesList);

      // 3. Get all distinct active customer phone numbers
      const customersResult = await client.query(
        `SELECT DISTINCT recipient_phone 
         FROM quotation_recipients 
         WHERE recipient_phone IS NOT NULL 
         AND recipient_phone != '' 
         ORDER BY recipient_phone`,
      );

      const customerPhones = customersResult.rows.map(
        (row) => row.recipient_phone,
      );

      if (customerPhones.length === 0) {
        client.release();
        return res.status(400).json({
          error: "No active customer phone numbers found",
        });
      }

      console.log(`👥 Found ${customerPhones.length} customers for broadcast`);

      client.release();

      // 4. Get Twilio client
      const twilioModule = await import("../utils/twilio.js");
      const twilioClient = twilioModule.getTwilioClient();
      const fromWhatsApp = process.env.TWILIO_WHATSAPP_FROM;
      const templateSid = process.env.TWILIO_DAILY_RATES_TEMPLATE_SID;

      if (!fromWhatsApp) {
        return res.status(500).json({
          error: "TWILIO_WHATSAPP_FROM not configured",
        });
      }

      if (!templateSid) {
        return res.status(500).json({
          error:
            "TWILIO_DAILY_RATES_TEMPLATE_SID not configured. Create a template in Twilio Console.",
        });
      }

      // 5. Get today's date
      const todayDate = new Date().toLocaleDateString("en-IN", {
        weekday: "short",
        year: "numeric",
        month: "short",
        day: "numeric",
      });

      // 6. Send WhatsApp messages to all customers
      const results = [];
      let successCount = 0;
      let failureCount = 0;

      for (const phone of customerPhones) {
        try {
          // Normalize phone number
          let formattedPhone = phone.trim().replaceAll(/\s+/g, "");
          if (!formattedPhone.startsWith("+")) {
            formattedPhone = `+${formattedPhone}`;
          }

          console.log(`📱 Sending daily rates to ${formattedPhone}`);

          const messageOptions = {
            from: `whatsapp:${fromWhatsApp}`,
            to: `whatsapp:${formattedPhone}`,
            contentSid: templateSid,
            contentVariables: JSON.stringify({
              1: todayDate,
              2: ratesList,
            }),
          };

          const sentMessage =
            await twilioClient.messages.create(messageOptions);

          successCount++;
          results.push({
            phone: formattedPhone,
            status: "sent",
            messageSid: sentMessage.sid,
          });

          console.log(
            `✅ Message sent to ${formattedPhone} - SID: ${sentMessage.sid}`,
          );
        } catch (phoneErr) {
          failureCount++;
          results.push({
            phone,
            status: "failed",
            error: phoneErr.message,
          });

          console.warn(`❌ Failed to send to ${phone}:`, phoneErr.message);
        }
      }

      res.json({
        message: "Daily price update broadcast completed",
        totalCustomers: customerPhones.length,
        successCount,
        failureCount,
        todayDate,
        productsCount: productsResult.rows.length,
        results,
      });
    } catch (err) {
      console.error("❌ Error in daily rates broadcast:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

export default productsRouterFactory;
