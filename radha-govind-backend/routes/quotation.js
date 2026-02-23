const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { sendMail } = require("../utils/mailer");
const PDFDocument = require("pdfkit");
const { generateQuotationPdf } = require("../utils/quotation-pdf-generator");
const {
  scheduleQuotation,
  executeQuotationSend,
  cancelScheduledQuotation,
  getActiveJobs,
} = require("../utils/scheduler");
const { createReminder } = require("../utils/reminder-scheduler");
const { sendQuotationViaWhatsApp } = require("../utils/twilio");
const { uploadMultipleAttachmentsToS3 } = require("../utils/media-upload");
const { uploadToS3 } = require("../utils/s3");
const {
  createFeedbackToken,
  verifyFeedbackToken,
  markFeedbackSubmitted,
  buildFeedbackUrl,
  getTokenStatus,
} = require("../utils/tokens");
const { generatePresignedUrl } = require("../utils/media-upload");
const { limiters } = require("../utils/rate-limiter");

module.exports = (pool) => {
  const router = express.Router();

  // Create rate limiters for different endpoint categories
  const moderateLimiter = limiters.moderate();
  const lenientLimiter = limiters.lenient();

  // Upload dir for quotation attachments (local fallback)
  const uploadsDir = path.join(__dirname, "../uploads/quotations");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  // Allowed MIME types for quotation attachments
  const ALLOWED_MIME_TYPES = [
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/gif",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
    "application/zip",
  ];

  // Max file size: 5 MB per file
  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  // Max total size: 25 MB for all files in one request
  const MAX_TOTAL_SIZE = 25 * 1024 * 1024;

  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
  });

  // Custom file filter for multer
  const fileFilter = (req, file, cb) => {
    // Check MIME type
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new Error(
          `File type ${
            file.mimetype
          } is not allowed. Allowed types: ${ALLOWED_MIME_TYPES.join(", ")}`
        )
      );
    }

    // Size check will be done in multer limits
    cb(null, true);
  };

  const upload = multer({
    storage,
    fileFilter,
    limits: {
      fileSize: MAX_FILE_SIZE, // 5 MB per file
      files: 5, // Max 5 files
    },
  });

  // Middleware to handle multer errors
  const handleUploadErrors = (err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          error: `File size exceeds ${MAX_FILE_SIZE / 1024 / 1024}MB limit`,
        });
      }
      if (err.code === "LIMIT_FILE_COUNT") {
        return res
          .status(400)
          .json({ error: "Too many files. Maximum 5 files allowed." });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }
    next();
  };

  // Create a quotation (draft) or send immediately with attachments
  router.post(
    "/",
    moderateLimiter,
    upload.array("attachments", 5),
    handleUploadErrors,
    async (req, res) => {
      const client = await pool.connect();
      try {
        const {
          subject,
          body,
          from_email,
          recipients,
          schedule_type,
          schedule_cron,
          next_run,
        } = req.body;
        if (!subject) {
          return res.status(400).json({ error: "subject is required" });
        }
        // recipients expected as JSON array string: [{email,name}, ...]
        const parsedRecipients =
          typeof recipients === "string"
            ? JSON.parse(recipients)
            : recipients || [];

        await client.query("BEGIN");
        const insertQ = `INSERT INTO quotations(subject, body, from_email, status, schedule_type, schedule_cron, next_run) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`;
        const status =
          schedule_type && schedule_type !== "none" ? "Scheduled" : "Draft";
        const r = await client.query(insertQ, [
          subject,
          body,
          from_email || process.env.GMAIL_USER,
          status,
          schedule_type || "none",
          schedule_cron || null,
          next_run || null,
        ]);
        const quotation = r.rows[0];

        // recipients - enforce single feedback per client
        for (const rcpt of parsedRecipients) {
          const recipientEmail = rcpt.email || null;
          const recipientPhone = rcpt.phone || null;

          // Check if recipient already exists for this quotation (by email or phone)
          const existingRcp = await client.query(
            `SELECT id FROM quotation_recipients 
             WHERE quotation_id=$1 AND (recipient_email=$2 OR recipient_phone=$3)`,
            [quotation.id, recipientEmail, recipientPhone]
          );

          let recipientId;
          if (existingRcp.rows.length > 0) {
            // Reuse existing recipient and update phone if missing
            recipientId = existingRcp.rows[0].id;
            if (recipientPhone && !existingRcp.rows[0].recipient_phone) {
              await client.query(
                "UPDATE quotation_recipients SET recipient_phone=$1 WHERE id=$2",
                [recipientPhone, recipientId]
              );
            }
            console.log(
              `✅ Reusing existing recipient: ID ${recipientId} for ${
                recipientEmail || recipientPhone
              }`
            );
          } else {
            // Create new recipient with both email and phone
            const res = await client.query(
              "INSERT INTO quotation_recipients(quotation_id, recipient_email, recipient_phone, recipient_name) VALUES($1,$2,$3,$4) RETURNING id",
              [quotation.id, recipientEmail, recipientPhone, rcpt.name || null]
            );
            recipientId = res.rows[0].id;
            console.log(
              `✅ Created new recipient: ID ${recipientId} for ${
                recipientEmail || recipientPhone
              }`
            );
          }

          // Generate feedback token if not already present
          const tokenCheck = await client.query(
            "SELECT feedback_token FROM quotation_recipients WHERE id=$1",
            [recipientId]
          );
          if (!tokenCheck.rows[0].feedback_token) {
            await createFeedbackToken(recipientId, pool, 48);
          }
        }

        // attachments
        if (req.files && req.files.length) {
          for (const f of req.files) {
            await client.query(
              "INSERT INTO quotation_attachments(quotation_id, file_name, file_path, file_type, file_size) VALUES($1,$2,$3,$4,$5)",
              [quotation.id, f.originalname, f.filename, f.mimetype, f.size]
            );
          }
        }

        await client.query("COMMIT");

        // If send-now (no schedule_type), send emails
        if (!schedule_type || schedule_type === "none") {
          // optionally send immediately
        }

        res.json({ message: "Quotation created", quotation });
      } catch (err) {
        await client.query("ROLLBACK");
        console.error(err);
        res.status(500).json({ error: err.message });
      } finally {
        client.release();
      }
    }
  );

  // List quotations (basic)
  router.get("/", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 231
      const result = await pool.query(
        "SELECT * FROM quotations ORDER BY created_at DESC"
      );
      res.json({ data: result.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get a single quotation (used by frontend feedback page)
  router.get("/:id", lenientLimiter, async (req, res) => {
    const quotationId = req.params.id;
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware
      const qRes = await pool.query("SELECT * FROM quotations WHERE id=$1", [
        quotationId,
      ]);

      if (qRes.rowCount === 0) {
        return res.status(404).json({ error: "Quotation not found" });
      }

      res.json({ quotation: qRes.rows[0] });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Send quotation via WhatsApp (Updated for Templates)
  router.post("/:id/send-whatsapp", moderateLimiter, async (req, res) => {
    const quotationId = req.params.id;
    const { recipient_phone, recipient_name, use_s3_media } = req.body;

    const client = await pool.connect();
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware
      // Validate configuration
      const accountSid = process.env.TWILIO_ACCOUNT_SID;
      const authToken = process.env.TWILIO_AUTH_TOKEN;
      const fromWhatsApp = process.env.TWILIO_WHATSAPP_FROM;
      const templateSid = process.env.TWILIO_WHATSAPP_TEMPLATE_SID;

      if (!accountSid || !authToken || !fromWhatsApp) {
        return res.status(500).json({
          error:
            "WhatsApp sending is not configured. Ensure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_WHATSAPP_FROM are set.",
        });
      }

      if (!templateSid) {
        return res.status(500).json({
          error: "WhatsApp message template is not configured.",
          hint: "Set TWILIO_WHATSAPP_TEMPLATE_SID in .env. Create a template in Twilio Console > Messaging > Whatsapp > Templates. This avoids the 63016 error (outside messaging window).",
        });
      }

      if (!recipient_phone) {
        return res.status(400).json({ error: "recipient_phone is required" });
      }

      // Fetch quotation
      const qRes = await client.query("SELECT * FROM quotations WHERE id=$1", [
        quotationId,
      ]);

      if (qRes.rowCount === 0) {
        return res.status(404).json({ error: "Quotation not found" });
      }

      const quotation = qRes.rows[0];

      // SAVE AD-HOC RECIPIENT TO quotation_recipients TABLE
      // SAVE AD-HOC RECIPIENT TO quotation_recipients TABLE
      try {
        // Check if this recipient already exists for this quotation
        const checkRecipientRes = await client.query(
          `SELECT id FROM quotation_recipients 
           WHERE quotation_id = $1 AND recipient_phone = $2`,
          [quotationId, recipient_phone]
        );

        // If recipient doesn't exist, insert them
        if (checkRecipientRes.rowCount === 0) {
          await client.query(
            `INSERT INTO quotation_recipients (quotation_id, recipient_phone, recipient_name, recipient_email)
             VALUES ($1, $2, $3, $4)`,
            [
              quotationId,
              recipient_phone,
              recipient_name || "Ad-hoc User",
              null,
            ]
          );
          console.log(
            `✅ Saved ad-hoc recipient: ${recipient_phone} for quotation ${quotationId}`
          );
        } else {
          console.log(
            `ℹ️ Recipient ${recipient_phone} already exists for quotation ${quotationId}`
          );
        }
      } catch (err) {
        console.warn(
          `⚠️ Failed to save recipient to quotation_recipients:`,
          err.message
        );
        // Continue to send WhatsApp even if DB save fails
      }
      // --- END NEW LOGIC ---

      // 1. Get PDF URL (Media)
      let pdfUrl = null;
      if (quotation.pdf_s3_key) {
        try {
          // Generate fresh presigned URL
          pdfUrl = await generatePresignedUrl(quotation.pdf_s3_key);
        } catch (e) {
          console.warn("Failed to generate PDF URL", e);
        }
      }

      // 2. Call Twilio (Template Logic)
      console.log(`📱 Sending Template WhatsApp to ${recipient_phone}`);

      const result = await sendQuotationViaWhatsApp(
        recipient_phone,
        recipient_name || "Customer",
        {
          subject: quotation.subject,
          cost: quotation.price,
          quotation_id: quotationId,
        },
        pdfUrl, // PDF for WhatsApp
        pool
      );

      res.json({
        message: "WhatsApp message sent successfully",
        result,
      });
    } catch (err) {
      console.error("❌ WhatsApp send error:", err.message);
      res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  // Quick send endpoint used by frontend: POST /api/quotation/send
  // Accepts multipart form-data with optional attachments and a body with
  // subject, body, from_email, recipients (JSON array or comma-separated string).
  // Quick send endpoint used by frontend: POST /api/quotation/send
  // Accepts multipart form-data with optional attachments and a body with
  // subject, body, from_email, recipients (JSON array or comma-separated string).
  // Quick send endpoint used by frontend: POST /api/quotation/send
  router.post(
    "/send",
    moderateLimiter,
    upload.array("attachments", 5),
    handleUploadErrors,
    async (req, res) => {
      const client = await pool.connect();
      try {
        // Extract fields from request body
        let { subject, body, from_email, recipients } = req.body;
        const clientName = req.body.clientName || req.body.client_name || null;
        const origin = req.body.origin || null;
        const destination = req.body.destination || null;
        const price = req.body.price || req.body.total || null;
        const vehicle = req.body.vehicle || null;

        // Parse recipients
        const parsedRecipients =
          typeof recipients === "string"
            ? (() => {
                try {
                  return JSON.parse(recipients);
                } catch (e) {
                  return recipients
                    .split(",")
                    .map((s) => ({ email: s.trim() }));
                }
              })()
            : recipients || [];

        if (!parsedRecipients || parsedRecipients.length === 0) {
          const singleEmail =
            req.body.clientEmail ||
            req.body.client_email ||
            req.body.toEmail ||
            null;
          if (singleEmail) parsedRecipients.push({ email: singleEmail });
        }

        if (!parsedRecipients || parsedRecipients.length === 0)
          return res
            .status(400)
            .json({ error: "at least one recipient is required" });

        // Auto-generate subject when missing
        if (!subject || subject.trim() === "") {
          const firstRcpt =
            parsedRecipients[0] &&
            (parsedRecipients[0].email || parsedRecipients[0]);
          const inferredName = clientName || firstRcpt || "Customer";
          subject = `Quotation for ${inferredName}`;
        }

        // --- STEP 1: DB INSERTS (Transaction Start) ---
        await client.query("BEGIN");
        const distance = req.body.distance || null;
        const product_id = req.body.product_id || null;

        const r = await client.query(
          `INSERT INTO quotations(
            subject, body, from_email, status, 
            origin, destination, vehicle, price, distance, product_id
          ) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [
            subject,
            body,
            from_email || process.env.GMAIL_USER,
            "Draft",
            origin,
            destination,
            vehicle,
            price,
            distance,
            product_id,
          ]
        );
        const quotation = r.rows[0];

        // store recipients
        for (const rcpt of parsedRecipients) {
          const recipientEmail = rcpt.email || rcpt;
          const recipientPhone = rcpt.phone || null;

          // Check if recipient already exists
          const existingRcp = await client.query(
            `SELECT id FROM quotation_recipients 
             WHERE quotation_id=$1 AND (recipient_email=$2 OR recipient_phone=$3)`,
            [quotation.id, recipientEmail, recipientPhone]
          );

          let recipientId;
          if (existingRcp.rows.length > 0) {
            recipientId = existingRcp.rows[0].id;
            if (recipientPhone && !existingRcp.rows[0].recipient_phone) {
              await client.query(
                "UPDATE quotation_recipients SET recipient_phone=$1 WHERE id=$2",
                [recipientPhone, recipientId]
              );
            }
          } else {
            const res = await client.query(
              "INSERT INTO quotation_recipients(quotation_id, recipient_email, recipient_phone, recipient_name) VALUES($1,$2,$3,$4) RETURNING id",
              [quotation.id, recipientEmail, recipientPhone, rcpt.name || null]
            );
            recipientId = res.rows[0].id;
          }
        }

        // store uploaded attachments
        const attachments = [];
        if (req.files && req.files.length) {
          for (const f of req.files) {
            await client.query(
              "INSERT INTO quotation_attachments(quotation_id, file_name, file_path, file_type, file_size) VALUES($1,$2,$3,$4,$5)",
              [quotation.id, f.originalname, f.filename, f.mimetype, f.size]
            );
            attachments.push({
              filename: f.originalname,
              path: path.join(uploadsDir, f.filename),
            });
          }
        }

        // 🔥 IMPORTANT: COMMIT HERE!
        await client.query("COMMIT");

        // --- STEP 2: GENERATE PDF & SEND (After Commit) ---
        let finalPdfS3Key = null; // To store the S3 key for WhatsApp

        // Generate PDF in-memory using PDFKit
        const generatePdfBuffer = (opts) => {
          return new Promise((resolve, reject) => {
            try {
              const doc = new PDFDocument({ size: "A4", margin: 0 });
              const chunks = [];
              doc.on("data", (chunk) => chunks.push(chunk));
              doc.on("end", () => resolve(Buffer.concat(chunks)));

              // ... (KEEP YOUR EXISTING PDF GENERATION STYLING CODE HERE) ...
              // For brevity, I'm skipping the styling lines, but assume your
              // existing PDF generation logic goes here exactly as it was.

              // Copy the entire PDF content generation logic from your file
              // starting from: const primaryColor = "#1a1a1a";
              // down to: doc.end();

              const primaryColor = "#1a1a1a";
              const accentColor = "#2563eb";
              const lightGray = "#f3f4f6";
              const borderGray = "#d1d5db";
              const margin = 40;
              const pageWidth = doc.page.width;
              const pageHeight = doc.page.height;
              const contentWidth = pageWidth - 2 * margin;

              // Header
              doc.rect(0, 0, pageWidth, 100).fillAndStroke(primaryColor);
              doc
                .fontSize(32)
                .font("Helvetica-Bold")
                .fillColor("white")
                .text("QUOTATION", margin, 20);
              doc
                .fontSize(10)
                .font("Helvetica")
                .fillColor("white")
                .text("Radha Govind Extractions", pageWidth - margin - 200, 25);
              doc
                .fontSize(9)
                .fillColor("white")
                .text(
                  new Date().toLocaleDateString("en-IN"),
                  pageWidth - margin - 200,
                  doc.y + 2
                );

              doc.moveDown(4);

              // Customer Section
              doc
                .fontSize(12)
                .font("Helvetica-Bold")
                .fillColor(primaryColor)
                .text("Bill To:", margin, 120);
              doc
                .fontSize(11)
                .font("Helvetica")
                .fillColor("#333")
                .text(opts.clientName || "Client Name", margin, doc.y + 5);
              doc
                .fontSize(10)
                .fillColor("#666")
                .text(
                  opts.clientEmail || "email@example.com",
                  margin,
                  doc.y + 2
                );

              // Quote Details
              const quotationNumber = `QT-${Date.now()}`;
              doc
                .fontSize(10)
                .font("Helvetica-Bold")
                .fillColor(primaryColor)
                .text("Quotation #:", pageWidth - margin - 180, 120);
              doc
                .fontSize(10)
                .font("Helvetica")
                .fillColor("#333")
                .text(quotationNumber, pageWidth - margin - 180, doc.y + 3);

              // Table
              const separatorY = 180;
              doc
                .moveTo(margin, separatorY)
                .lineTo(pageWidth - margin, separatorY)
                .strokeColor(borderGray)
                .stroke();

              const tableY = separatorY + 20;
              doc
                .rect(margin, tableY, contentWidth, 25)
                .fillAndStroke(lightGray, borderGray);
              doc
                .fontSize(11)
                .font("Helvetica-Bold")
                .fillColor(primaryColor)
                .text("Description", margin + 10, tableY + 5);
              doc.text("Details", margin + 150 + 10, tableY + 5);

              let currentRowY = tableY + 25;
              const tableRows = [
                { label: "Origin", value: opts.origin || "-" },
                { label: "Destination", value: opts.destination || "-" },
                { label: "Vehicle Type", value: opts.vehicle || "-" },
                {
                  label: "Distance",
                  value: opts.distance ? `${opts.distance} km` : "-",
                },
              ];

              tableRows.forEach((row, idx) => {
                if (idx % 2 === 0)
                  doc
                    .rect(margin, currentRowY, contentWidth, 25)
                    .fill("#fafafa");
                doc
                  .fontSize(10)
                  .font("Helvetica-Bold")
                  .fillColor("#333")
                  .text(row.label, margin + 10, currentRowY + 6);
                doc
                  .fontSize(10)
                  .font("Helvetica")
                  .fillColor("#666")
                  .text(row.value, margin + 160, currentRowY + 6);
                doc
                  .moveTo(margin, currentRowY + 25)
                  .lineTo(pageWidth - margin, currentRowY + 25)
                  .strokeColor(borderGray)
                  .lineWidth(0.5)
                  .stroke();
                currentRowY += 25;
              });

              // Total
              const pricingSectionY = currentRowY + 30;
              doc
                .rect(pageWidth - margin - 280, pricingSectionY, 260, 80)
                .strokeColor(accentColor)
                .lineWidth(2)
                .stroke();
              doc
                .fontSize(11)
                .font("Helvetica-Bold")
                .fillColor("#333")
                .text(
                  "Total Estimate",
                  pageWidth - margin - 265,
                  pricingSectionY + 10
                );
              const fmtPrice = opts.price
                ? Number.parseInt(opts.price).toLocaleString("en-IN")
                : "0";
              doc
                .fontSize(24)
                .font("Helvetica-Bold")
                .fillColor("#16a34a")
                .text(
                  `Rs. ${fmtPrice}`,
                  pageWidth - margin - 265,
                  pricingSectionY + 28
                );

              // Footer
              doc
                .fontSize(9)
                .font("Helvetica")
                .fillColor("#666")
                .text(
                  "Thank you for your business | Radha Govind Extractions",
                  margin,
                  pageHeight - 40,
                  { align: "center", width: contentWidth }
                );

              doc.end();
            } catch (err) {
              reject(err);
            }
          });
        };

        try {
          // Use the new professional quotation PDF generator
          const path = require("path");
          const logoPath = path.join(__dirname, "../public/images/logo.png");

          console.log(`🔄 Generating PDF for quotation ${quotation.id}`);
          console.log(`   Logo path: ${logoPath}`);

          // Fetch product name if product_id is available
          let productName = "Freight Services";
          if (quotation.product_id) {
            try {
              const productResult = await client.query(
                `SELECT name FROM products WHERE id = $1`,
                [quotation.product_id]
              );
              if (productResult.rows.length > 0) {
                productName = productResult.rows[0].name;
                console.log(`   Product: ${productName}`);
              }
            } catch (err) {
              console.warn(`⚠️ Failed to fetch product name:`, err.message);
            }
          }

          const pdfBuffer = await generateQuotationPdf(
            {
              quote_number: `QT-${quotation.id}`,
              date: new Date().toLocaleDateString("en-IN"),
              validity: "4 hours",
              client_name: clientName || req.body.clientName || "Client",
              client_email: req.body.clientEmail || "email@example.com",
              client_phone: req.body.clientPhone || "",
              // Provide both `subject` and `items` so the PDF generator
              // can pick the product name correctly (it prefers data.items[0].name)
              subject: productName || req.body.subject || "Freight Services",
              items: [{ name: productName || req.body.subject || "Freight Services" }],
              specification: req.body.specification || "",
              quantity: req.body.quantity || "",
              unit: req.body.unit || "MT",
              unit_price: req.body.price || "0",
              total_price: req.body.price || "0",
              price_basis: req.body.price_basis || "CIF",
              delivery_port: destination || req.body.delivery_port || "",
              price_validity: "4 hours",
              packing: req.body.packing || "",
              port_of_loading: origin || req.body.port_of_loading || "",
              free_days_pod: req.body.free_days_pod || "14 days",
              payment_terms: req.body.payment_terms || "Sight LC",
              shipment_schedule: req.body.shipment_schedule || "",
              quality_report: req.body.quality_report || "Surveyor at POL",
              fcl: req.body.fcl || "40' HC",
              subtotal: req.body.price || "0",
              tax: req.body.tax || "0",
            },
            logoPath
          );

          console.log(
            `✅ PDF generated successfully: ${
              pdfBuffer ? pdfBuffer.length : 0
            } bytes`
          );

          if (pdfBuffer) {
            console.log(`📎 PDF Buffer generated: ${pdfBuffer.length} bytes`);

            attachments.push({
              filename: "quotation.pdf",
              content: pdfBuffer,
              contentType: "application/pdf",
            });

            console.log(
              `📧 PDF added to email attachments. Total attachments: ${attachments.length}`
            );

            // ===== PERSIST PDF TO S3 =====
            try {
              const timestamp = Date.now();
              const s3Key = `quotations/${quotation.id}/quotation-${timestamp}.pdf`;

              await uploadToS3(pdfBuffer, s3Key, "application/pdf");
              console.log(`✅ PDF uploaded to S3: ${s3Key}`);

              // Save the key for WhatsApp sending
              finalPdfS3Key = s3Key;

              await client.query(
                `INSERT INTO quotation_attachments(
                  quotation_id, file_name, file_path, file_type, file_size
                ) VALUES($1, $2, $3, $4, $5)`,
                [
                  quotation.id,
                  "quotation.pdf",
                  s3Key,
                  "application/pdf",
                  pdfBuffer.length,
                ]
              );

              await client.query(
                `UPDATE quotations SET pdf_s3_key=$1 WHERE id=$2`,
                [s3Key, quotation.id]
              );
            } catch (s3Err) {
              console.warn("⚠️  Failed to persist PDF to S3:", s3Err.message);
            }
          } else {
            console.warn("❌ PDF Buffer is null or undefined!");
          }
        } catch (pdfErr) {
          console.error("❌ Failed to generate PDF quotation:", pdfErr.message);
          console.error("Stack:", pdfErr.stack);
        }

        // --- PREPARE WHATSAPP PDF LINK ---
        let pdfPresignedUrl = null;
        if (finalPdfS3Key) {
          try {
            pdfPresignedUrl = await generatePresignedUrl(finalPdfS3Key);
          } catch (e) {
            console.warn("Failed to generate PDF URL for WhatsApp", e);
          }
        }

        // --- SEND EMAILS & WHATSAPP ---
        const rcRes = await client.query(
          "SELECT * FROM quotation_recipients WHERE quotation_id=$1",
          [quotation.id]
        );

        const baseUrl = req.headers["x-forwarded-proto"]
          ? `${req.headers["x-forwarded-proto"]}://${req.headers.host}`
          : process.env.FRONTEND_URL || "http://localhost:3000";

        for (const rcp of rcRes.rows) {
          try {
            // Get/Create Token
            const tokenRes = await client.query(
              "SELECT feedback_token FROM quotation_recipients WHERE id=$1",
              [rcp.id]
            );
            let token = tokenRes.rows[0].feedback_token;

            if (!token) {
              const td = await createFeedbackToken(rcp.id, pool, 48);
              token = td.token;
            }

            const feedbackUrl = buildFeedbackUrl(
              baseUrl,
              token,
              quotation.id,
              rcp.id
            );

            // 1. Send Email
            if (rcp.recipient_email) {
              console.log(
                `📧 Sending email to ${rcp.recipient_email} with ${attachments.length} attachments`
              );
              await sendMail(
                {
                  from: quotation.from_email,
                  to: rcp.recipient_email,
                  subject: quotation.subject,
                  html: quotation.body,
                  attachments,
                  feedbackUrl,
                },
                pool,
                quotation.id
              );
              console.log(`✅ Email sent to ${rcp.recipient_email}`);
            }

            // 2. Send WhatsApp (NEW TEMPLATE LOGIC)
            if (rcp.recipient_phone) {
              console.log(
                `📲 Sending WhatsApp to ${rcp.recipient_name} (${rcp.recipient_phone})`
              );
              await sendQuotationViaWhatsApp(
                rcp.recipient_phone,
                rcp.recipient_name || "Customer",
                {
                  subject: quotation.subject,
                  cost: quotation.price, // Maps to {{3}} in Template
                  quotation_id: quotation.id,
                },
                pdfPresignedUrl, // Maps to Header Media
                pool
              );
            }

            await client.query(
              "UPDATE quotation_recipients SET status=$1, last_sent_at=NOW() WHERE id=$2",
              ["Sent", rcp.id]
            );
          } catch (err) {
            console.warn("Failed to send to", rcp.recipient_email, err.message);
            await client.query(
              "UPDATE quotation_recipients SET status=$1 WHERE id=$2",
              ["Failed", rcp.id]
            );
          }
        }

        await client.query(
          "UPDATE quotations SET status=$1, sent_at=NOW() WHERE id=$2",
          ["Sent", quotation.id]
        );

        res.json({ message: "Quotation sent", quotation_id: quotation.id });
      } catch (err) {
        try {
          await client.query("ROLLBACK");
        } catch (e) {}
        console.error(err);
        res.status(500).json({ error: err.message });
      } finally {
        client.release();
      }
    }
  );

  // update status or other fields
  router.put("/:id", moderateLimiter, async (req, res) => {
    const id = req.params.id;
    const { status } = req.body;
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 931
      await pool.query("UPDATE quotations SET status=$1 WHERE id=$2", [
        status,
        id,
      ]);
      res.json({ message: "Updated" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // ===== NEW ENDPOINTS FOR EXTENDED FEATURES =====

  // Schedule a quotation for future sending
  router.post("/:id/schedule", moderateLimiter, async (req, res) => {
    // lgtm [cs/missing-rate-limiting] - Route is protected by moderateLimiter middleware at line 949
    const quotationId = req.params.id;
    const { schedule_type, schedule_cron, next_run } = req.body;

    const client = await pool.connect();
    try {
      // Fetch quotation
      const qRes = await client.query("SELECT * FROM quotations WHERE id=$1", [
        quotationId,
      ]);

      if (qRes.rowCount === 0) {
        return res.status(404).json({ error: "Quotation not found" });
      }

      const quotation = qRes.rows[0];

      // Schedule using cron
      const jobId = await scheduleQuotation(
        quotation,
        schedule_type,
        schedule_cron,
        next_run,
        pool
      );

      // Update quotation status
      await client.query(
        "UPDATE quotations SET status=$1, schedule_type=$2, schedule_cron=$3, next_run=$4 WHERE id=$5",
        [
          "Scheduled",
          schedule_type,
          schedule_cron || null,
          next_run,
          quotationId,
        ]
      );

      res.json({
        message: "Quotation scheduled successfully",
        jobId,
        quotation,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  // Cancel a scheduled quotation
  router.post("/:id/cancel-schedule", moderateLimiter, async (req, res) => {
    const quotationId = req.params.id;

    const client = await pool.connect();
    try {
      // Fetch schedule job
      const jobRes = await client.query(
        "SELECT job_id FROM quotation_schedule_jobs WHERE quotation_id=$1",
        [quotationId]
      );

      if (jobRes.rowCount === 0) {
        return res
          .status(404)
          .json({ error: "No scheduled job found for this quotation" });
      }

      const jobId = jobRes.rows[0].job_id;
      await cancelScheduledQuotation(jobId, pool);

      // Update quotation status
      await client.query(
        "UPDATE quotations SET status=$1, schedule_type='none' WHERE id=$2",
        ["Draft", quotationId]
      );

      res.json({ message: "Schedule cancelled successfully" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  // Get quotation details with recipients and feedback
  router.get("/:id/details", lenientLimiter, async (req, res) => {
    const quotationId = req.params.id;

    try {
      // Quotation
      const qRes = await pool.query("SELECT * FROM quotations WHERE id=$1", [
        quotationId,
      ]);

      if (qRes.rowCount === 0) {
        return res.status(404).json({ error: "Quotation not found" });
      }

      const quotation = qRes.rows[0];

      // Recipients
      const rcRes = await pool.query(
        "SELECT * FROM quotation_recipients WHERE quotation_id=$1",
        [quotationId]
      );

      // Attachments
      const atRes = await pool.query(
        "SELECT * FROM quotation_attachments WHERE quotation_id=$1",
        [quotationId]
      );

      // Feedback
      const fbRes = await pool.query(
        "SELECT * FROM quotation_feedback WHERE quotation_id=$1",
        [quotationId]
      );

      // Mail replies linked to this quotation
      const mrRes = await pool.query(
        "SELECT * FROM mail_replies WHERE quotation_id=$1 ORDER BY received_at DESC",
        [quotationId]
      );

      res.json({
        quotation: quotation,
        recipients: rcRes.rows,
        attachments: atRes.rows,
        feedback: fbRes.rows,
        mail_replies: mrRes.rows,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Debug endpoint: Get token status for a recipient (temporary, for QA)
  router.get("/:id/recipient/:rid/token-status", lenientLimiter, async (req, res) => {
    const { id, rid } = req.params;
    try {
      // Use tokens.getTokenStatus to return token information
      const status = await getTokenStatus(rid, pool);
      if (!status)
        return res.status(404).json({ error: "Recipient not found" });
      res.json({ quotation_id: id, recipient_id: rid, token_status: status });
    } catch (err) {
      console.error("Error fetching token status:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  // Submit feedback for a quotation
  router.post("/:id/feedback", moderateLimiter, async (req, res) => {
    const quotationId = req.params.id;
    const { recipient_id, feedback_rating, feedback_comment, feedback_type } =
      req.body;

    const client = await pool.connect();
    try {
      // Normalize feedback_type values coming from frontend
      const allowedFeedbackTypes = [
        "Interested",
        "Not Interested",
        "Need More Info",
        "Quote Accepted",
        "Quote Rejected",
      ];

      const mapping = {
        Approve: "Quote Accepted",
        Reject: "Quote Rejected",
        approved: "Quote Accepted",
        rejected: "Quote Rejected",
      };

      const normalizedFeedbackType = mapping[feedback_type] || feedback_type;

      if (!allowedFeedbackTypes.includes(normalizedFeedbackType)) {
        return res.status(400).json({
          error: "Invalid feedback_type",
          allowed: allowedFeedbackTypes,
        });
      }

      const result = await client.query(
        `INSERT INTO quotation_feedback(
          quotation_id, recipient_id, feedback_rating, feedback_comment, feedback_type
        ) VALUES($1, $2, $3, $4, $5) RETURNING *`,
        [
          quotationId,
          recipient_id,
          feedback_rating,
          feedback_comment,
          normalizedFeedbackType,
        ]
      );

      // Update recipient status
      await client.query(
        "UPDATE quotation_recipients SET status=$1 WHERE id=$2",
        ["FeedbackReceived", recipient_id]
      );

      res.json({
        message: "Feedback recorded successfully",
        feedback: result.rows[0],
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    } finally {
      client.release();
    }
  });

  // Submit feedback with token validation (secure, for client-facing forms)
  router.post("/:id/feedback/validate-token", moderateLimiter, async (req, res) => {
    const quotationId = req.params.id;
    const {
      token,
      recipient_id,
      feedback_rating,
      feedback_comment,
      feedback_type,
    } = req.body;

    if (!token || !recipient_id) {
      return res.status(400).json({
        error: "Token and recipient_id are required",
      });
    }

    try {
      // Verify token validity
      const tokenValid = await verifyFeedbackToken(token, recipient_id, pool);

      if (!tokenValid.valid) {
        return res.status(403).json({
          error: tokenValid.message,
        });
      }

      // Verify quotation_id matches
      if (tokenValid.quotationId !== Number.parseInt(quotationId)) {
        return res.status(403).json({
          error: "Token does not match this quotation",
        });
      }

      // Token is valid, proceed with feedback submission
      const client = await pool.connect();
      try {
        await client.query("BEGIN");

        // Normalize feedback_type values coming from frontend
        const allowedFeedbackTypes = [
          "Interested",
          "Not Interested",
          "Need More Info",
          "Quote Accepted",
          "Quote Rejected",
        ];

        const mapping = {
          Approve: "Quote Accepted",
          Reject: "Quote Rejected",
          approved: "Quote Accepted",
          rejected: "Quote Rejected",
        };

        const normalizedFeedbackType = mapping[feedback_type] || feedback_type;

        if (!allowedFeedbackTypes.includes(normalizedFeedbackType)) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            error: "Invalid feedback_type",
            allowed: allowedFeedbackTypes,
          });
        }

        const result = await client.query(
          `INSERT INTO quotation_feedback(
            quotation_id, recipient_id, feedback_rating, feedback_comment, feedback_type
          ) VALUES($1, $2, $3, $4, $5) RETURNING *`,
          [
            quotationId,
            recipient_id,
            feedback_rating,
            feedback_comment,
            normalizedFeedbackType,
          ]
        );

        // Update recipient status and mark feedback as submitted (use same client
        // so this update is part of the transaction and cannot be committed
        // independently causing inconsistent state)
        await client.query(
          `UPDATE quotation_recipients 
           SET feedback_submitted_at=NOW(), feedback_token=NULL, feedback_token_expires=NULL, status=$1
           WHERE id=$2`,
          ["FeedbackReceived", recipient_id]
        );

        await client.query("COMMIT");

        res.json({
          message: "Feedback recorded successfully",
          feedback: result.rows[0],
        });
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("Error submitting feedback:", err);
      res.status(500).json({
        error: err.message || "Failed to submit feedback",
      });
    }
  });

  // Get feedback for a quotation
  router.get("/:id/feedback", lenientLimiter, async (req, res) => {
    const quotationId = req.params.id;

    try {
      const result = await pool.query(
        "SELECT * FROM quotation_feedback WHERE quotation_id=$1 ORDER BY received_at DESC",
        [quotationId]
      );

      res.json({ feedback: result.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get formatted feedback list for admin dashboard
  router.get("/:id/feedback/list", lenientLimiter, async (req, res) => {
    const quotationId = req.params.id;

    try {
      // Get quotation details
      const qRes = await pool.query("SELECT * FROM quotations WHERE id=$1", [
        quotationId,
      ]);

      if (qRes.rowCount === 0) {
        return res.status(404).json({ error: "Quotation not found" });
      }

      // Get all feedback with recipient details
      const fbRes = await pool.query(
        `SELECT 
          fb.id,
          fb.quotation_id,
          fb.recipient_id,
          fb.feedback_rating,
          fb.feedback_comment,
          fb.feedback_type,
          fb.received_at,
          qr.recipient_email,
          qr.recipient_name
         FROM quotation_feedback fb
         LEFT JOIN quotation_recipients qr ON fb.recipient_id = qr.id
         WHERE fb.quotation_id=$1
         ORDER BY fb.received_at DESC`,
        [quotationId]
      );

      // Get recipient count
      const rcRes = await pool.query(
        "SELECT COUNT(*) as total FROM quotation_recipients WHERE quotation_id=$1",
        [quotationId]
      );

      const totalRecipients = Number.parseInt(rcRes.rows[0].total);
      const approvedCount = fbRes.rows.filter(
        (fb) => fb.feedback_type === "Approve"
      ).length;
      const rejectedCount = fbRes.rows.filter(
        (fb) => fb.feedback_type === "Reject"
      ).length;
      const pendingCount = totalRecipients - fbRes.rows.length;

      res.json({
        quotation_id: quotationId,
        subject: qRes.rows[0].subject,
        total_recipients: totalRecipients,
        total_feedback: fbRes.rows.length,
        approved_count: approvedCount,
        rejected_count: rejectedCount,
        pending_count: pendingCount,
        feedback: fbRes.rows.map((fb) => ({
          id: fb.id,
          recipient_id: fb.recipient_id,
          recipient_email: fb.recipient_email,
          recipient_name: fb.recipient_name,
          feedback_type: fb.feedback_type,
          feedback_rating: fb.feedback_rating,
          feedback_comment: fb.feedback_comment,
          received_at: fb.received_at,
        })),
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Send reminder for a quotation
  router.post("/:id/send-reminder", moderateLimiter, async (req, res) => {
    const quotationId = req.params.id;
    const {
      reminder_type,
      recipient_email,
      recipient_type,
      scheduled_for,
      recipient_id,
    } = req.body;

    try {
      const reminder = await createReminder(
        quotationId,
        recipient_id || null,
        reminder_type,
        recipient_email,
        recipient_type,
        scheduled_for,
        pool
      );

      res.json({
        message: "Reminder scheduled successfully",
        reminder,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Get reminders for a quotation
  router.get("/:id/reminders", lenientLimiter, async (req, res) => {
    const quotationId = req.params.id;

    try {
      const result = await pool.query(
        "SELECT * FROM quotation_reminders WHERE quotation_id=$1 ORDER BY scheduled_for DESC",
        [quotationId]
      );

      res.json({ reminders: result.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  // Send quotation via WhatsApp (with optional media attachments from S3)
  // Send quotation via WhatsApp (with optional media attachments from S3)

  // Get WhatsApp send history for a quotation
  router.get("/:id/whatsapp-history", lenientLimiter, async (req, res) => {
    const quotationId = req.params.id;

    try {
      const result = await pool.query(
        "SELECT * FROM quotation_whatsapp_sends WHERE quotation_id=$1 ORDER BY created_at DESC",
        [quotationId]
      );

      res.json({ whatsapp_sends: result.rows });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * POST /api/quotation/:id/finalize-order
   * Finalize an order and update manufacturer pricing history for self-training
   * This endpoint records the final order price and updates manufacturer learning data
   */
  router.post("/:id/finalize-order", moderateLimiter, async (req, res) => {
    try {
      const { id } = req.params;
      const {
        final_price,
        manufacturer_id,
        source_location,
        destination_location,
        notes,
      } = req.body;

      if (!final_price || !manufacturer_id) {
        return res.status(400).json({
          error: "final_price and manufacturer_id are required",
        });
      }

      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        // 1. Get quotation details
        const quotaQ = await client.query(
          "SELECT * FROM quotations WHERE id = $1",
          [id]
        );

        if (quotaQ.rows.length === 0) {
          return res.status(404).json({ error: "Quotation not found" });
        }

        const quotation = quotaQ.rows[0];

        // 2. Record in manufacturer_pricing_history for ML training
        const historyInsertQ = `
          INSERT INTO manufacturer_pricing_history 
          (manufacturer_id, source_location, destination_location, quoted_price, final_price, quotation_id, notes, created_at)
          VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
          RETURNING *
        `;

        const historyResult = await client.query(historyInsertQ, [
          manufacturer_id,
          source_location || quotation.origin,
          destination_location || quotation.destination,
          0, // Can be updated from quotation details if available
          final_price,
          id,
          notes,
        ]);

        // 3. Update manufacturer's average pricing for this route
        const manufacturerPricingQ = `
          INSERT INTO manufacturer_route_pricing 
          (manufacturer_id, source_location, destination_location, avg_price, total_orders, last_updated)
          VALUES ($1, $2, $3, $4, 1, NOW())
          ON CONFLICT (manufacturer_id, source_location, destination_location)
          DO UPDATE SET 
            avg_price = (SELECT AVG(final_price) FROM manufacturer_pricing_history 
                        WHERE manufacturer_id = $1 AND source_location = $2 AND destination_location = $3),
            total_orders = total_orders + 1,
            last_updated = NOW()
          RETURNING *
        `;

        const pricingResult = await client.query(manufacturerPricingQ, [
          manufacturer_id,
          source_location || quotation.origin,
          destination_location || quotation.destination,
          final_price,
        ]);

        // 4. Update quotation status
        const updateQuotaQ = `
          UPDATE quotations 
          SET status = 'Finalized', updated_at = NOW()
          WHERE id = $1
          RETURNING *
        `;

        const updatedQuota = await client.query(updateQuotaQ, [id]);

        await client.query("COMMIT");

        res.json({
          message: "Order finalized and manufacturer pricing updated",
          pricing_history: historyResult.rows[0],
          route_pricing: pricingResult.rows[0],
          quotation: updatedQuota.rows[0],
        });
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      console.error("Error finalizing order:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/quotation/manufacturer-learning/:manufacturer_id
   * Get manufacturer pricing history for self-training model
   * Returns historical pricing data used to suggest prices for similar routes
   */
  router.get("/manufacturer-learning/:manufacturer_id", lenientLimiter, async (req, res) => {
    try {
      const { manufacturer_id } = req.params;
      const { limit = 100, offset = 0 } = req.query;

      // Get pricing history
      const historyQ = `
        SELECT 
          mph.id,
          mph.manufacturer_id,
          mph.source_location,
          mph.destination_location,
          mph.quoted_price,
          mph.final_price,
          mph.notes,
          mph.created_at,
          mrp.avg_price,
          mrp.total_orders
        FROM manufacturer_pricing_history mph
        LEFT JOIN manufacturer_route_pricing mrp 
          ON mph.manufacturer_id = mrp.manufacturer_id 
          AND mph.source_location = mrp.source_location
          AND mph.destination_location = mrp.destination_location
        WHERE mph.manufacturer_id = $1
        ORDER BY mph.created_at DESC
        LIMIT $2 OFFSET $3
      `;

      const result = await pool.query(historyQ, [
        manufacturer_id,
        limit,
        offset,
      ]);

      // Get summary statistics
      const summaryQ = `
        SELECT 
          COUNT(*) as total_orders,
          AVG(final_price) as avg_final_price,
          MIN(final_price) as min_price,
          MAX(final_price) as max_price,
          STDDEV(final_price) as price_stddev,
          COUNT(DISTINCT source_location) as unique_routes,
          MAX(created_at) as last_order_date
        FROM manufacturer_pricing_history
        WHERE manufacturer_id = $1
      `;

      const summaryResult = await pool.query(summaryQ, [manufacturer_id]);

      res.json({
        manufacturer_id,
        history: result.rows,
        summary: summaryResult.rows[0],
      });
    } catch (err) {
      console.error("Error fetching manufacturer learning data:", err);
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * ===== HEALTH CHECK & MONITORING ENDPOINTS =====
   */

  /**
   * GET /api/quotation/health/jobs
   * Returns status of all active scheduled quotation jobs
   * Useful for monitoring and debugging scheduler
   */
  router.get("/health/jobs", lenientLimiter, async (req, res) => {
    try {
      const activeJobs = getActiveJobs();

      // Get scheduled jobs from database
      const dbJobs = await pool.query(
        `SELECT qsj.*, q.subject as quotation_subject
         FROM quotation_schedule_jobs qsj
         LEFT JOIN quotations q ON qsj.quotation_id = q.id
         ORDER BY qsj.created_at DESC`
      );

      // Get recent send history (last 24 hours)
      const recentSends = await pool.query(
        `SELECT 
           COUNT(*) as total_sends,
           SUM(CASE WHEN status='Sent' THEN 1 ELSE 0 END) as successful,
           SUM(CASE WHEN status='Failed' THEN 1 ELSE 0 END) as failed,
           MAX(last_sent_at) as last_send_at
         FROM quotation_recipients
         WHERE last_sent_at > NOW() - INTERVAL '24 hours'`
      );

      res.json({
        status: "healthy",
        active_jobs_in_memory: activeJobs.length,
        active_jobs: activeJobs,
        scheduled_jobs_in_db: dbJobs.rows,
        recent_activity_24h: recentSends.rows[0],
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error checking scheduler health:", err.message);
      res.status(500).json({
        status: "unhealthy",
        error: err.message,
      });
    }
  });

  /**
   * GET /api/quotation/health/test
   * Test endpoint to verify quotation system is working
   * Returns basic system info
   */
  router.get("/health/test", lenientLimiter, async (req, res) => {
    try {
      // Test database connection
      const dbTest = await pool.query("SELECT 1");

      // Count quotations
      const quotationCount = await pool.query(
        "SELECT COUNT(*) FROM quotations"
      );

      // Count pending reminders
      const pendingReminders = await pool.query(
        "SELECT COUNT(*) FROM quotation_reminders WHERE status='Pending'"
      );

      res.json({
        status: "ok",
        database: "connected",
        quotations_total: Number.parseInt(quotationCount.rows[0].count),
        pending_reminders: Number.parseInt(pendingReminders.rows[0].count),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error in health test:", err.message);
      res.status(500).json({
        status: "error",
        error: err.message,
      });
    }
  });

  /**
   * GET /api/quotation/health/recent
   * Get recent quotation activity
   * Returns list of recently sent, failed, and scheduled quotations
   */
  router.get("/health/recent", lenientLimiter, async (req, res) => {
    try {
      // lgtm [cs/missing-rate-limiting] - Route is protected by lenientLimiter middleware at line 1701
      const { limit = 20 } = req.query;

      const recentQuotations = await pool.query(
        `SELECT 
           id, subject, status, created_at, updated_at,
           (SELECT COUNT(*) FROM quotation_recipients WHERE quotation_id=q.id) as recipient_count,
           (SELECT COUNT(*) FROM quotation_recipients WHERE quotation_id=q.id AND status='Sent') as sent_count,
           (SELECT COUNT(*) FROM quotation_recipients WHERE quotation_id=q.id AND status='Failed') as failed_count
         FROM quotations q
         ORDER BY updated_at DESC
         LIMIT $1`,
        [Number.parseInt(limit)]
      );

      // Get failure summary
      const failureSummary = await pool.query(
        `SELECT 
           COUNT(*) as total_failures,
           COUNT(DISTINCT quotation_id) as quotations_with_failures,
           MAX(last_sent_at) as last_failure_time
         FROM quotation_recipients
         WHERE status='Failed'`
      );

      res.json({
        recent_quotations: recentQuotations.rows,
        failure_summary: failureSummary.rows[0],
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error fetching recent activity:", err.message);
      res.status(500).json({
        error: err.message,
      });
    }
  });

  /**
   * POST /api/quotation/health/test-send (DEVELOPMENT ONLY)
   * Test endpoint to send a test quotation email
   * Used for development and debugging
   * Body: { recipient_email, subject, body }
   */
  router.post("/health/test-send", moderateLimiter, async (req, res) => {
    // Add authorization check in production
    if (process.env.NODE_ENV === "production" && !req.headers["x-test-key"]) {
      return res
        .status(403)
        .json({ error: "Test endpoint not available in production" });
    }

    try {
      const { recipient_email, subject, body } = req.body;

      if (!recipient_email) {
        return res.status(400).json({ error: "recipient_email is required" });
      }

      const testSubject = subject || "Test Quotation";
      const testBody = body || "<p>This is a test quotation email.</p>";

      const result = await sendMail(
        {
          from: process.env.GMAIL_USER,
          to: recipient_email,
          subject: testSubject,
          html: testBody,
        },
        pool,
        null // No quotation_id for test
      );

      res.json({
        success: true,
        message: "Test email sent",
        messageId: result.messageId,
      });
    } catch (err) {
      console.error("Error sending test email:", err.message);
      res.status(500).json({
        success: false,
        error: err.message,
      });
    }
  });

  /**
   * GET /api/quotation/health/scheduled-jobs-status
   * Detailed status of all scheduled quotation jobs
   * Includes job history, errors, and next execution times
   */
  router.get("/health/scheduled-jobs-status", lenientLimiter, async (req, res) => {
    try {
      // Get jobs with full details
      const jobs = await pool.query(
        `SELECT 
           qsj.*,
           q.subject as quotation_subject,
           (SELECT COUNT(*) FROM quotation_recipients WHERE quotation_id=qsj.quotation_id) as recipient_count,
           (SELECT COUNT(*) FROM quotation_recipients WHERE quotation_id=qsj.quotation_id AND status='Sent') as sent_count
         FROM quotation_schedule_jobs qsj
         LEFT JOIN quotations q ON qsj.quotation_id = q.id
         ORDER BY qsj.created_at DESC`
      );

      // Group by status
      const summary = {
        total: jobs.rows.length,
        active: jobs.rows.filter((j) => j.status === "Active").length,
        paused: jobs.rows.filter((j) => j.status === "Paused").length,
        completed: jobs.rows.filter((j) => j.status === "Completed").length,
        failed: jobs.rows.filter((j) => j.status === "Failed").length,
      };

      res.json({
        summary,
        jobs: jobs.rows,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Error fetching scheduled job status:", err.message);
      res.status(500).json({
        error: err.message,
      });
    }
  });

  // ============================================
  // SHORT DOWNLOAD LINK ENDPOINT (for WhatsApp)
  // ============================================
  // This creates a short URL like: /api/quotation/download/63
  // Instead of long presigned URL with all query parameters
  router.get("/download/:quotationId", lenientLimiter, async (req, res) => {
    try {
      const { quotationId } = req.params;

      // Get the S3 key from database
      const result = await pool.query(
        "SELECT pdf_s3_key FROM quotations WHERE id = $1",
        [quotationId]
      );

      if (!result.rows[0] || !result.rows[0].pdf_s3_key) {
        return res
          .status(404)
          .json({ error: "PDF not found for this quotation" });
      }

      const s3Key = result.rows[0].pdf_s3_key;

      // Generate presigned URL (valid for 24 hours)
      const presignedUrl = await generatePresignedUrl(s3Key, 86400);

      // Redirect to S3 presigned URL
      res.redirect(presignedUrl);
    } catch (err) {
      console.error("Error in quotation download:", err.message);
      res.status(500).json({ error: "Failed to generate download link" });
    }
  });

  return router;
};
