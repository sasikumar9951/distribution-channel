import twilio from "twilio";

let client = null;

/**
 * Initialize Twilio client
 */
function getTwilioClient() {
  if (!client) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;

    if (!accountSid || !authToken) {
      throw new Error(
        "Twilio credentials not configured. Set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in .env"
      );
    }

    client = twilio(accountSid, authToken);
  }

  return client;
}

/**
 * Send quotation via WhatsApp using Twilio Message Templates
 * This avoids the 24-hour messaging window restriction (error 63016)
 *
 * Requirements:
 * - Must have approved WhatsApp message templates in Twilio Console
 * - Template example (ContentSid):
 *   Name: "quotation_notification"
 *   Parameters: {{1}} = name, {{2}} = subject, {{3}} = cost, {{4}} = quotation_id
 *   Content: "Dear {{1}}, Thank you for your inquiry about {{2}}. The estimated cost is {{3}}. Quotation ID: {{4}}"
 *
 * @param {string} toPhoneNumber  - Customer phone number
 * @param {string} recipientName  - Customer name
 * @param {Object} quotation      - { subject, cost, quotation_id }
 * @param {string|null} pdfUrl    - Public URL to quotation PDF (S3 presigned)
 * @param {Pool|null} pool        - pg pool for logging (optional)
 */
async function sendQuotationViaWhatsApp(
  toPhoneNumber,
  recipientName,
  quotation,
  pdfUrl,
  pool
) {
  try {
    const twilioClient = getTwilioClient();
    const fromWhatsApp = process.env.TWILIO_WHATSAPP_FROM;
    const templateSid = process.env.TWILIO_WHATSAPP_TEMPLATE_SID;

    if (!fromWhatsApp) {
      throw new Error("TWILIO_WHATSAPP_FROM not configured in .env");
    }

    if (!templateSid) {
      throw new Error(
        "TWILIO_WHATSAPP_TEMPLATE_SID not configured in .env. Please create a message template in Twilio Console."
      );
    }

    // 1. Normalize phone number
    let formattedPhone = (toPhoneNumber || "").trim().replaceAll(/\s+/g, "");
    if (!formattedPhone.startsWith("+")) {
      formattedPhone = `+${formattedPhone}`;
    }

    if (!formattedPhone.startsWith("+")) {
      throw new Error(`Invalid phone number: ${toPhoneNumber}`);
    }

    const name = (recipientName || "Customer").trim();
    const subject = (quotation.subject || "Quotation").trim();
    const rawCost = quotation.cost ?? quotation.price ?? "0";
    const costStr = String(rawCost).trim();
    const quotationId = String(quotation.quotation_id || "N/A").trim();

    // Convert long presigned URL to short download URL
    let shortPdfUrl = null;
    if (pdfUrl && quotation.quotation_id) {
      // Create short URL like: https://your-api.com/api/quotation/download/63
      const baseUrl =
        process.env.BACKEND_URL ||
        process.env.API_BASE_URL ||
        "http://localhost:5000";
      shortPdfUrl = `${baseUrl}/api/quotation/download/${quotation.quotation_id}`;
      console.log("📎 Using short PDF URL:", shortPdfUrl);
    }

    // ---------------------------
    // SEND TEMPLATE MESSAGE
    // ---------------------------

    // For TEXT category template, include PDF URL as a parameter
    let templateVariables = {
      1: name,
      2: subject,
      3: costStr,
      4: quotationId,
    };

    // If PDF URL provided, add SHORT URL as parameter 5
    if (shortPdfUrl) {
      templateVariables[5] = shortPdfUrl;
      console.log("📎 Including short PDF URL in template message");
    }

    const templateOptions = {
      from: `whatsapp:${fromWhatsApp}`,
      to: `whatsapp:${formattedPhone}`,
      contentSid: templateSid,
      contentVariables: JSON.stringify(templateVariables),
    };

    console.log("📱 Sending WhatsApp TEMPLATE message to", formattedPhone);
    console.log("  Template SID:", templateSid);
    console.log("  Variables:", [
      name,
      subject,
      costStr,
      quotationId,
      pdfUrl ? "(PDF URL included)" : "(no PDF)",
    ]);

    const sentTemplateMessage = await twilioClient.messages.create(
      templateOptions
    );

    console.log(
      `✅ WhatsApp template message sent! SID: ${sentTemplateMessage.sid}`
    );

    // ---------------------------
    // LOG TO DATABASE
    // ---------------------------

    // Log to DB
    if (pool && quotation.quotation_id) {
      await pool.query(
        `INSERT INTO quotation_whatsapp_sends(
          quotation_id,
          recipient_phone,
          recipient_name,
          twilio_message_sid,
          status
        ) VALUES($1, $2, $3, $4, $5)`,
        [
          quotation.quotation_id,
          formattedPhone,
          name,
          sentTemplateMessage.sid,
          "Sent",
        ]
      );
    }

    return {
      success: true,
      messageSid: sentTemplateMessage.sid,
      status: "Sent",
      templateUsed: true,
      pdfIncluded: !!pdfUrl,
    };
  } catch (err) {
    console.error("❌ WhatsApp Error:", err.message, err.code, err.moreInfo);
    return {
      success: false,
      error: err.message,
      code: err.code,
      details: err.moreInfo,
    };
  }
}

/**
 * Update the delivery status of a WhatsApp message in the database
 */
async function updateWhatsAppDeliveryStatus(messageSid, messageStatus, pool) {
  try {
    const client = await pool.connect();
    try {
      await client.query(
        `UPDATE quotation_whatsapp_sends 
         SET status=$1, delivery_status_updated_at=NOW()
         WHERE twilio_message_sid=$2`,
        [messageStatus, messageSid]
      );
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Error updating WhatsApp delivery status:", err.message);
  }
}

/**
 * Verify Twilio webhook signature to ensure request came from Twilio
 */
function verifyTwilioWebhookSignature(url, params, signature) {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    console.warn("TWILIO_AUTH_TOKEN not set, skipping signature verification.");
    return true; // Or throw error based on your security requirements
  }
  return twilio.validateRequest(authToken, signature, url, params);
}

export {
  getTwilioClient,
  sendQuotationViaWhatsApp,
  updateWhatsAppDeliveryStatus,
  verifyTwilioWebhookSignature,
};
