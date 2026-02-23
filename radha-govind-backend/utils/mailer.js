const nodemailer = require("nodemailer");

// Create transporter using OAuth2 for Gmail if credentials are present,
// otherwise fallback to plain SMTP using SMTP_USER and SMTP_PASS env vars.
function createTransporter() {
  const {
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
    GMAIL_USER,
    SMTP_HOST,
    SMTP_PORT,
    SMTP_SECURE,
    SMTP_USER,
    SMTP_PASS,
    SKIP_EMAIL_SEND,
  } = process.env;

  // Test mode - return mock transporter
  if (SKIP_EMAIL_SEND === "true") {
    return {
      sendMail: async (options) => {
        console.log("📧 [TEST MODE] Email would be sent:", {
          to: options.to,
          subject: options.subject,
        });
        return { messageId: "test-" + Date.now() };
      },
    };
  }

  // Try Gmail OAuth2 first
  if (
    GMAIL_CLIENT_ID &&
    GMAIL_CLIENT_SECRET &&
    GMAIL_REFRESH_TOKEN &&
    GMAIL_USER
  ) {
    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          type: "OAuth2",
          user: GMAIL_USER,
          clientId: GMAIL_CLIENT_ID,
          clientSecret: GMAIL_CLIENT_SECRET,
          refreshToken: GMAIL_REFRESH_TOKEN,
        },
      });
      console.log("✅ Gmail OAuth2 configured");
      return transporter;
    } catch (err) {
      console.warn(
        "⚠️  Gmail OAuth2 failed, trying Gmail SMTP fallback:",
        err.message
      );
    }
  }

  // Fallback to Gmail SMTP if OAuth2 fails or is not configured
  if (GMAIL_USER && IMAP_PASS) {
    console.log("✅ Gmail SMTP configured (fallback from OAuth2)");
    return nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: GMAIL_USER,
        pass: IMAP_PASS,
      },
    });
  }

  // Standard SMTP fallback
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    console.log("✅ SMTP configured");
    return nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === "true",
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
  }

  throw new Error(
    "No mail transporter configured. Set Gmail OAuth2 or SMTP env vars or SKIP_EMAIL_SEND=true for testing."
  );
}

let transporter = null;

function getTransporter() {
  if (!transporter) transporter = createTransporter();
  return transporter;
}

/**
 * Send email and optionally track the send in database
 * @param {Object} options - Email options (from, to, subject, html, text, attachments, feedbackUrl)
 * @param {Object} pool - Optional database pool to track send
 * @param {number} quotationId - Optional quotation ID for tracking
 * @returns {Promise<Object>} - Nodemailer result with messageId
 */
async function sendMail(
  { from, to, subject, html, text, attachments = [], feedbackUrl = null },
  pool = null,
  quotationId = null
) {
  const t = getTransporter();

  // Ensure HTML is a string so concatenation doesn't produce 'null' if body is missing
  let safeHtml = html || "";

  // Enhance HTML with feedback buttons if feedbackUrl is provided
  let enhancedHtml = safeHtml;
  if (feedbackUrl) {
    const feedbackSection = `
      <hr style="margin: 30px 0; border: none; border-top: 2px solid #eee;">
      <div style="text-align: center; padding: 20px; background-color: #f9f9f9; border-radius: 8px;">
        <h3 style="margin-top: 0; color: #333;">What do you think about this quotation?</h3>
        <p style="color: #666; margin-bottom: 20px; font-size: 14px;">
          Please let us know if you'd like to proceed with this quotation or if you have any questions.
        </p>
        <table cellpadding="0" cellspacing="0" style="margin: 0 auto;">
          <tr>
            <td style="padding-right: 10px;">
              <a href="${feedbackUrl}&action=approve" 
                 style="display: inline-block; background-color: #28a745; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px;">
                ✅ Approve Quotation
              </a>
            </td>
            <td style="padding-left: 10px;">
              <a href="${feedbackUrl}&action=reject" 
                 style="display: inline-block; background-color: #dc3545; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 14px;">
                ❌ Reject Quotation
              </a>
            </td>
          </tr>
        </table>
        <p style="color: #999; margin-top: 20px; font-size: 12px;">
          💡 Tip: Clicking the buttons above will open a page where you can submit your feedback and comments.
        </p>
        <p style="color: #999; font-size: 11px;">
          ⏰ This link expires in 48 hours.
        </p>
      </div>
    `;
    enhancedHtml = safeHtml + feedbackSection;
  }

  const mailOptions = {
    from,
    to,
    subject,
    html: enhancedHtml,
    text,
    attachments,
  };

  try {
    const result = await t.sendMail(mailOptions);

    // If pool is provided, track this send in mail_sends table
    if (pool && result.messageId) {
      try {
        await pool.query(
          `INSERT INTO mail_sends(quotation_id, recipient_email, message_id, from_email, subject, status)
           VALUES($1, $2, $3, $4, $5, $6)
           ON CONFLICT(message_id) DO NOTHING`,
          [quotationId, to, result.messageId, from, subject, "Sent"]
        );
        console.log(`✅ Tracked email send: ${result.messageId} to ${to}`);
      } catch (err) {
        console.warn(`⚠️  Failed to track email send in DB:`, err.message);
      }
    }

    return result;
  } catch (err) {
    // Log failed send to database if pool provided
    if (pool && quotationId) {
      try {
        await pool.query(
          `INSERT INTO mail_sends(quotation_id, recipient_email, from_email, subject, status)
           VALUES($1, $2, $3, $4, $5)`,
          [quotationId, to, from, subject, "Failed"]
        );
      } catch (dbErr) {
        console.warn(`⚠️  Failed to log failed send:`, dbErr.message);
      }
    }
    throw err;
  }
}

module.exports = { sendMail, getTransporter };
