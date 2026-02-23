/*
  Usage:
    node scripts/generate-feedback-token.js <recipient_id>
  Example:
    node scripts/generate-feedback-token.js 24

  This will create a fresh feedback token for the given recipient id,
  store it in the database, and print a feedback URL you can open in browser.
*/

const { Pool } = require("pg");
const { createFeedbackToken, buildFeedbackUrl } = require("../utils/tokens");

async function main() {
  const recipientId = process.argv[2];
  if (!recipientId) {
    console.error(
      "Usage: node scripts/generate-feedback-token.js <recipient_id>"
    );
    process.exit(1);
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error(
      "Error: DATABASE_URL not set in environment. Set it then re-run."
    );
    process.exit(1);
  }

  const pool = new Pool({ connectionString });

  try {
    const client = await pool.connect();
    try {
      // Verify recipient exists
      const r = await client.query(
        "SELECT id, recipient_email, quotation_id FROM quotation_recipients WHERE id=$1",
        [recipientId]
      );
      if (r.rowCount === 0) {
        console.error(`Recipient id ${recipientId} not found`);
        process.exit(1);
      }
      const recipient = r.rows[0];

      // Clear previous submitted flag so a fresh token will be accepted
      await client.query(
        `UPDATE quotation_recipients SET feedback_submitted_at=NULL WHERE id=$1`,
        [recipient.id]
      );

      // create token
      const tokenData = await createFeedbackToken(recipient.id, pool, 48);

      const baseUrl = process.env.FRONTEND_URL || "http://localhost:3000";
      const feedbackUrl = buildFeedbackUrl(
        baseUrl,
        tokenData.token,
        recipient.quotation_id,
        recipient.id
      );

      console.log("✅ Created feedback token for recipient:", recipientId);
      console.log("Recipient email/phone:", recipient.recipient_email);
      console.log(
        "Feedback token (first 16 chars):",
        tokenData.token.substring(0, 16) + "..."
      );
      console.log("Feedback URL:");
      console.log(feedbackUrl);
    } finally {
      client.release();
    }
  } catch (err) {
    console.error("Error generating token:", err.message);
    process.exitCode = 2;
  } finally {
    await pool.end();
  }
}

main();
