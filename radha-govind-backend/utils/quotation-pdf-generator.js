/**
 * Quotation PDF Generator - Professional Commercial Export Format
 * Matches the "Specification Sheet" style with a clean, legal layout.
 */

import PDFDocument from "pdfkit";
import fs from "node:fs";
import path from "node:path";

/**
 * Generate a professional quotation PDF
 * @param {Object} data - Quotation data (subject, price, client info, specs)
 * @param {string} logoPath - Optional path to company logo (PNG/JPG)
 * @returns {Promise<Buffer>} PDF buffer
 */
async function generateQuotationPdf(data, logoPath) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 50 });
      const chunks = [];

      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      // --- COLORS & STYLES ---
      const colors = {
        primary: "#1e3a8a", // Deep Blue (Corporate)
        accent: "#ea580c", // Burnt Orange (Highlights)
        textMain: "#1f2937",
        textLight: "#6b7280",
        tableHeader: "#1e3a8a",
        stripeLight: "#f9fafb", // Very light gray for rows
        stripeDark: "#f3f4f6", // Slightly darker gray
        border: "#e5e7eb",
      };

      const pageWidth = doc.page.width;
      const pageHeight = doc.page.height;
      const margin = 50;
      const contentWidth = pageWidth - 2 * margin;

      // ==========================
      // 1. HEADER SECTION (Full Width Blue)
      // ==========================
      const headerHeight = 110;
      doc.rect(0, 0, pageWidth, headerHeight).fill(colors.primary);

      // Logo Handling
      if (logoPath && fs.existsSync(logoPath)) {
        try {
          doc.image(logoPath, margin, 30, { height: 45, fit: [150, 45] });
        } catch (e) {
          console.warn("⚠️ Failed to load logo, using text fallback:", e.message);
          // Fallback if logo fails
          doc
            .fontSize(20)
            .font("Helvetica-Bold")
            .fillColor("white")
            .text("RADHA GOVIND", margin, 40);
        }
      } else {
        doc
          .fontSize(20)
          .font("Helvetica-Bold")
          .fillColor("white")
          .text("RADHA GOVIND", margin, 40);
      }

      // Title & Ref (Right Side of Header)
      doc
        .fontSize(16)
        .font("Helvetica")
        .fillColor("white")
        .text("COMMERCIAL QUOTATION", 0, 40, {
          align: "right",
          width: pageWidth - margin,
        });

      doc
        .fontSize(9)
        .font("Helvetica")
        .fillColor("#cbd5e1") // Light blue-gray
        .text(
          `REF: ${data.quote_number || "QT-" + Date.now().toString().slice(-6)
          }`,
          0,
          65,
          { align: "right", width: pageWidth - margin }
        );
      doc.text(
        `DATE: ${data.date || new Date().toLocaleDateString("en-IN")}`,
        0,
        78,
        { align: "right", width: pageWidth - margin }
      );

      // ==========================
      // 2. CLIENT & PRODUCT INFO
      // ==========================
      let currentY = headerHeight + 30;

      // "Bill To" Box
      doc
        .fillColor(colors.textLight)
        .fontSize(9)
        .font("Helvetica-Bold")
        .text("BILL TO:", margin, currentY);
      doc.moveDown(0.5);
      doc
        .fillColor(colors.textMain)
        .fontSize(11)
        .font("Helvetica")
        .text(data.client_name || "Valued Customer");
      doc
        .fontSize(10)
        .fillColor(colors.textLight)
        .text(data.client_email || "")
        .text(data.client_phone || "");

      // "Product" Box (Highlighted on Right)
      const boxWidth = 220;
      const boxX = pageWidth - margin - boxWidth;

      doc
        .roundedRect(boxX, currentY - 5, boxWidth, 55, 4)
        .strokeColor(colors.border)
        .stroke();
      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor(colors.textLight)
        .text("COMMODITY / ITEM", boxX + 15, currentY + 8);

      // Determine Item Name (Use first item if array, or subject)
      const mainItemName =
        data.items && data.items.length > 0
          ? data.items[0].name
          : data.subject || "Corn DDGS";
      doc
        .fontSize(14)
        .font("Helvetica-Bold")
        .fillColor(colors.accent)
        .text(mainItemName, boxX + 15, currentY + 25);

      // ==========================
      // 3. SPECIFICATION TABLE (Zebra Striped)
      // ==========================
      currentY += 80;

      // Table Header
      const col1X = margin + 10;
      const col2X = margin + 200;

      doc.rect(margin, currentY, contentWidth, 25).fill(colors.primary);
      doc.fillColor("white").fontSize(9).font("Helvetica-Bold");
      doc.text("SPECIFICATION / PARAMETER", col1X, currentY + 8);
      doc.text("DETAILS / VALUE", col2X, currentY + 8);

      currentY += 25;

      // Prepare Rows based on your image fields
      // We map the "data" object keys to this list
      const specs = [
        {
          label: "Quality Grade",
          value: data.quality_grade || data.grade || "Standard Export Grade",
        },
        {
          label: "Quantity",
          value: data.quantity
            ? `${data.quantity} ${data.unit || "Tons"}`
            : "As Requested",
        },
        { label: "Price Basis", value: data.price_basis || "CIF" },
        {
          label: "Port of Loading",
          value: data.port_of_loading || "Mundra / Kandla (India)",
        },
        {
          label: "Delivery Port",
          value: data.delivery_port || "Vietnam / Khanna",
        },
        { label: "Packing", value: data.packing || "Bags / Bulk" },
        { label: "Free Days at POD", value: data.free_days_pod || "14 Days" },
        {
          label: "Payment Terms",
          value: data.payment_terms || "Sight LC / Credit",
        },
        {
          label: "Price Validity",
          value: data.validity || data.price_validity || "4 Hours",
        },
      ];

      // Draw Rows
      specs.forEach((row, i) => {
        const rowHeight = 24;

        // Background for alternate rows
        if (i % 2 === 0) {
          doc
            .rect(margin, currentY, contentWidth, rowHeight)
            .fill(colors.stripeLight);
        } else {
          doc.rect(margin, currentY, contentWidth, rowHeight).fill("white"); // Explicit white for odd
        }

        doc.fillColor(colors.textMain).fontSize(9).font("Helvetica");
        doc.text(row.label, col1X, currentY + 7);
        doc.font("Helvetica-Bold").text(row.value, col2X, currentY + 7);

        // Bottom border for row
        doc
          .moveTo(margin, currentY + rowHeight)
          .lineTo(pageWidth - margin, currentY + rowHeight)
          .strokeColor(colors.border)
          .lineWidth(0.5)
          .stroke();

        currentY += rowHeight;
      });

      // ==========================
      // 4. PRICE HIGHLIGHT
      // ==========================
      currentY += 20;
      const priceBoxHeight = 50;

      // Draw background box for price
      doc
        .rect(margin + 250, currentY, contentWidth - 250, priceBoxHeight)
        .fill(colors.stripeDark);

      doc
        .fillColor(colors.primary)
        .fontSize(11)
        .font("Helvetica-Bold")
        .text("TOTAL QUOTED PRICE", margin + 270, currentY + 18);

      const priceText = data.total_price || data.price || "0";
      doc
        .fillColor(colors.accent)
        .fontSize(16)
        .font("Helvetica-Bold")
        .text(priceText, margin + 270 + 130, currentY + 16);

      // ==========================
      // 5. FOOTER & TERMS
      // ==========================
      const footerY = 700; // Force to bottom section of A4

      // Terms Section
      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor(colors.textMain)
        .text("TERMS & CONDITIONS", margin, footerY - 80);

      doc.fontSize(7).font("Helvetica").fillColor(colors.textLight);
      const terms = [
        "1. Rates are subject to market fluctuation unless validity period is specified.",
        "2. Final weight at discharge port will be considered for final settlement.",
        "3. Force Majeure clause applicable as per ICC rules.",
        "4. Disputes subject to local jurisdiction.",
      ];

      let termY = footerY - 65;
      terms.forEach((t) => {
        doc.text(t, margin, termY);
        termY += 10;
      });

      // Signature Section
      doc
        .fontSize(9)
        .font("Helvetica-Bold")
        .fillColor(colors.textMain)
        .text("For Radha Govind Extractions", 0, footerY - 30, {
          align: "right",
          width: pageWidth - margin,
        });

      // Line
      doc
        .moveTo(pageWidth - margin - 150, footerY)
        .lineTo(pageWidth - margin, footerY)
        .strokeColor("black")
        .stroke();
      doc
        .fontSize(8)
        .font("Helvetica")
        .text("Authorized Signatory", 0, footerY + 5, {
          align: "right",
          width: pageWidth - margin,
        });

      // Contact Footer
      doc
        .fontSize(8)
        .fillColor(colors.primary)
        .text(
          "sales@radhagovind.co  |  www.radhagovind.co",
          margin,
          pageHeight - 30,
          { align: "center", width: contentWidth }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

export { generateQuotationPdf };
