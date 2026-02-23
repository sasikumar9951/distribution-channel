const express = require("express");
const {
  updateWhatsAppDeliveryStatus,
  verifyTwilioWebhookSignature,
} = require("../utils/twilio");
const { limiters } = require("../utils/rate-limiter");

/**
 * Twilio Webhook Handler
 * Receives delivery status updates for WhatsApp messages
 * Route: POST /api/twilio/webhook
 *
 * Twilio sends webhook notifications for:
 * - MessageStatus: message delivery/read status
 * - IncomingMessageReceived: incoming WhatsApp messages (not used here, handled by mail-monitor)
 *
 * Configuration in Twilio Console:
 * - Set Webhook URL: https://your-domain/api/twilio/webhook
 * - Event Subscriptions: Message Status Updates (optional: incoming messages)
 */

const twilioWebhookRouterFactory = (pool) => {
  const router = express.Router();
  const lenientLimiter = limiters.lenient();
  const moderateLimiter = limiters.moderate();

  /**
   * POST /api/twilio/webhook
   * Handles incoming webhook notifications from Twilio
   *
   * Query params (from Twilio):
   * - MessageSid: unique identifier for the message
   * - MessageStatus: sent, delivered, read, failed, undelivered
   * - ErrorCode: error code if failed (optional)
   * - ErrorMessage: error details if failed (optional)
   */
  router.post("/webhook", moderateLimiter, async (req, res) => {
    try {
      const messageSid = req.body.MessageSid;
      const messageStatus = req.body.MessageStatus;
      const errorCode = req.body.ErrorCode;
      const errorMessage = req.body.ErrorMessage;

      // Optional: Verify Twilio webhook signature
      // Uncomment to enable signature verification (requires full URL and original request body)
      /*
      const url = `https://your-domain${req.originalUrl}`;
      const isValid = verifyTwilioWebhookSignature(
        url,
        req.body,
        req.get("X-Twilio-Signature")
      );
      
      if (!isValid) {
        console.warn("⚠️  Invalid Twilio webhook signature");
        return res.status(403).json({ error: "Forbidden: Invalid signature" });
      }
      */

      if (!messageSid) {
        return res.status(400).json({ error: "MessageSid is required" });
      }

      console.log(
        `📬 Twilio webhook received: ${messageSid} → ${messageStatus}`
      );

      // Update the delivery status in database
      await updateWhatsAppDeliveryStatus(messageSid, messageStatus, pool);

      // If failed, also log the error
      if (errorCode && errorMessage) {
        console.warn(
          `⚠️  Message ${messageSid} failed: [${errorCode}] ${errorMessage}`
        );

        // Optionally: Update error message in database
        const client = await pool.connect();
        try {
          await client.query(
            `UPDATE quotation_whatsapp_sends 
             SET status=$1, error_message=$2, delivery_status_updated_at=NOW()
             WHERE twilio_message_sid=$3`,
            [messageStatus, `[${errorCode}] ${errorMessage}`, messageSid]
          );
        } finally {
          client.release();
        }
      }

      // Return 200 OK to acknowledge receipt (required by Twilio)
      res.status(200).json({
        success: true,
        message: `Webhook processed for ${messageSid}`,
      });
    } catch (err) {
      console.error("Error processing Twilio webhook:", err.message);
      // Return 500 to indicate failure (Twilio will retry)
      res.status(500).json({ error: err.message });
    }
  });

  /**
   * GET /api/twilio/webhook/status
   * Health check endpoint to verify webhook is configured correctly
   */
  router.get("/webhook/status", lenientLimiter, async (req, res) => {
    try {
      // Check if Twilio credentials are configured
      const hasTwilioConfig =
        process.env.TWILIO_ACCOUNT_SID &&
        process.env.TWILIO_AUTH_TOKEN &&
        process.env.TWILIO_WHATSAPP_FROM;

      // Get recent webhook activity from database
      const recentWebhooks = await pool.query(
        `SELECT 
          COUNT(*) as total_sends,
          SUM(CASE WHEN status = 'Delivered' THEN 1 ELSE 0 END) as delivered,
          SUM(CASE WHEN status = 'Failed' THEN 1 ELSE 0 END) as failed,
          SUM(CASE WHEN status = 'Sent' THEN 1 ELSE 0 END) as sent,
          MAX(delivery_status_updated_at) as last_update
        FROM quotation_whatsapp_sends
        WHERE created_at > NOW() - INTERVAL '24 hours'`
      );

      res.json({
        status: "ok",
        twilio_configured: hasTwilioConfig,
        webhook_url: `POST https://your-domain/api/twilio/webhook`,
        recent_activity_24h: recentWebhooks.rows[0],
      });
    } catch (err) {
      console.error("Error checking webhook status:", err.message);
      res.status(500).json({ error: err.message });
    }
  });

  return router;
};

module.exports = twilioWebhookRouterFactory;
