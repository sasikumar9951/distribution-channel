const crypto = require("node:crypto");

/**
 * Generate a secure, cryptographically random feedback token
 * @returns {string} - 64-character hex string token
 */
function generateFeedbackToken() {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Calculate token expiration time (48 hours from now)
 * @param {number} hoursFromNow - Number of hours until expiration (default: 48)
 * @returns {Date} - Expiration timestamp
 */
function calculateTokenExpiration(hoursFromNow = 48) {
  const expirationTime = new Date();
  expirationTime.setHours(expirationTime.getHours() + hoursFromNow);
  return expirationTime;
}

/**
 * Generate feedback token for a recipient and store in database
 * @param {number} recipientId - quotation_recipients.id
 * @param {Object} pool - PostgreSQL connection pool
 * @param {number} hoursValid - Hours until token expires (default: 48)
 * @returns {Promise<Object>} - { token, expiresAt }
 */
async function createFeedbackToken(recipientId, pool, hoursValid = 48) {
  const token = generateFeedbackToken();
  const expiresAt = calculateTokenExpiration(hoursValid);

  try {
    await pool.query(
      `UPDATE quotation_recipients 
       SET feedback_token=$1, feedback_token_expires=$2 
       WHERE id=$3`,
      [token, expiresAt, recipientId]
    );

    return {
      token,
      expiresAt,
      hoursValid,
    };
  } catch (err) {
    console.error(
      "Error creating feedback token for recipient",
      recipientId,
      err
    );
    throw err;
  }
}

/**
 * Verify feedback token validity
 * @param {string} token - Feedback token from URL parameter
 * @param {number} recipientId - quotation_recipients.id to verify token belongs to
 * @param {Object} pool - PostgreSQL connection pool
 * @returns {Promise<Object>} - { valid: boolean, recipientId, quotationId, expiresAt, message }
 */
async function verifyFeedbackToken(token, recipientId, pool) {
  try {
    const result = await pool.query(
      `SELECT 
        id, 
        quotation_id, 
        feedback_token, 
        feedback_token_expires,
        feedback_submitted_at,
        status
       FROM quotation_recipients 
       WHERE id=$1 AND feedback_token=$2`,
      [recipientId, token]
    );

    if (result.rows.length === 0) {
      return {
        valid: false,
        message: "Invalid token or recipient ID",
      };
    }

    const recipient = result.rows[0];

    // Check if token is expired
    if (
      recipient.feedback_token_expires &&
      new Date(recipient.feedback_token_expires) < new Date()
    ) {
      return {
        valid: false,
        message:
          "Token has expired. Please request a new quotation or ask for a new feedback link.",
      };
    }

    // Check if feedback already submitted
    if (recipient.feedback_submitted_at) {
      return {
        valid: false,
        message: "Feedback already submitted for this quotation link.",
      };
    }

    return {
      valid: true,
      recipientId: recipient.id,
      quotationId: recipient.quotation_id,
      expiresAt: recipient.feedback_token_expires,
      message: "Token is valid",
    };
  } catch (err) {
    console.error("Error verifying feedback token:", err);
    return {
      valid: false,
      message: "Error verifying token. Please try again.",
    };
  }
}

/**
 * Mark feedback as submitted for a recipient (one-time use)
 * @param {number} recipientId - quotation_recipients.id
 * @param {Object} pool - PostgreSQL connection pool
 * @returns {Promise<void>}
 */
async function markFeedbackSubmitted(recipientId, pool) {
  try {
    await pool.query(
      `UPDATE quotation_recipients 
       SET feedback_submitted_at=NOW(), feedback_token=NULL, feedback_token_expires=NULL
       WHERE id=$1`,
      [recipientId]
    );
  } catch (err) {
    console.error("Error marking feedback as submitted:", err);
    throw err;
  }
}

/**
 * Build feedback submission URL with token
 * @param {string} baseUrl - Base application URL (e.g., https://example.com)
 * @param {string} token - Feedback token
 * @param {number} quotationId - quotation.id
 * @param {number} recipientId - quotation_recipients.id
 * @returns {string} - Complete feedback URL
 */
function buildFeedbackUrl(baseUrl, token, quotationId, recipientId) {
  const url = new URL("/quotation-feedback", baseUrl);
  url.searchParams.append("token", token);
  url.searchParams.append("quotation_id", quotationId);
  url.searchParams.append("recipient_id", recipientId);
  return url.toString();
}

/**
 * Get token validity status for a recipient (for debugging)
 * @param {number} recipientId - quotation_recipients.id
 * @param {Object} pool - PostgreSQL connection pool
 * @returns {Promise<Object>} - Token status info
 */
async function getTokenStatus(recipientId, pool) {
  try {
    const result = await pool.query(
      `SELECT 
        id, 
        recipient_email,
        feedback_token,
        feedback_token_expires,
        feedback_submitted_at,
        status
       FROM quotation_recipients 
       WHERE id=$1`,
      [recipientId]
    );

    if (result.rows.length === 0) {
      return null;
    }

    const recipient = result.rows[0];
    const now = new Date();
    const expiresAt = new Date(recipient.feedback_token_expires || 0);

    return {
      recipientId: recipient.id,
      email: recipient.email,
      hasToken: !!recipient.feedback_token,
      tokenExpired: recipient.feedback_token_expires ? expiresAt < now : null,
      expiresAt: recipient.feedback_token_expires,
      feedbackSubmitted: !!recipient.feedback_submitted_at,
      feedbackSubmittedAt: recipient.feedback_submitted_at,
      status: recipient.status,
    };
  } catch (err) {
    console.error("Error getting token status:", err);
    throw err;
  }
}

module.exports = {
  generateFeedbackToken,
  calculateTokenExpiration,
  createFeedbackToken,
  verifyFeedbackToken,
  markFeedbackSubmitted,
  buildFeedbackUrl,
  getTokenStatus,
};
