/*
  Diagnostic script: Check feedback token status
  Usage:
    node scripts/check-feedback-token.js <recipient_id> <token>
  
  Example:
    node scripts/check-feedback-token.js 1 abc123def456...
*/

const { Pool } = require("pg");

async function main() {
  const recipientId = process.argv[2];
  const token = process.argv[3];

  if (!recipientId) {
    console.error(
      "Usage: node scripts/check-feedback-token.js <recipient_id> [token]"
    );
    console.error("Example: node scripts/check-feedback-token.js 5");
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    // Check recipient details
    console.log(`\n📋 Checking recipient ID: ${recipientId}`);
    const rcpRes = await pool.query(
      `SELECT 
        id, quotation_id, recipient_email, recipient_name, status,
        feedback_token, feedback_token_expires, feedback_submitted_at
       FROM quotation_recipients 
       WHERE id=$1`,
      [recipientId]
    );

    if (rcpRes.rowCount === 0) {
      console.log(`❌ Recipient NOT FOUND with id=${recipientId}`);
      process.exit(0);
    }

    const recipient = rcpRes.rows[0];
    console.log(`✅ Recipient found:`);
    console.log(`   Email: ${recipient.recipient_email}`);
    console.log(`   Name: ${recipient.recipient_name}`);
    console.log(`   Quotation ID: ${recipient.quotation_id}`);
    console.log(`   Status: ${recipient.status}`);
    console.log(
      `   Feedback Token: ${
        recipient.feedback_token
          ? recipient.feedback_token.substring(0, 16) + "..."
          : "❌ NONE"
      }`
    );
    console.log(
      `   Token Expires: ${recipient.feedback_token_expires || "❌ NONE"}`
    );
    console.log(
      `   Feedback Submitted: ${
        recipient.feedback_submitted_at ? "✅ YES" : "❌ NO"
      }`
    );

    if (token) {
      console.log(`\n🔐 Checking token match:`);
      console.log(`   Token provided: ${token.substring(0, 16)}...`);
      console.log(
        `   Token in DB: ${
          recipient.feedback_token
            ? recipient.feedback_token.substring(0, 16) + "..."
            : "NONE"
        }`
      );

      if (!recipient.feedback_token) {
        console.log(`   ❌ NO TOKEN IN DB - Cannot verify`);
      } else if (recipient.feedback_token === token) {
        console.log(`   ✅ TOKEN MATCHES`);

        if (recipient.feedback_token_expires) {
          const expiresAt = new Date(recipient.feedback_token_expires);
          const now = new Date();
          if (expiresAt < now) {
            console.log(`   ⏰ TOKEN EXPIRED at ${expiresAt.toISOString()}`);
          } else {
            const hoursLeft = (expiresAt - now) / (1000 * 60 * 60);
            console.log(
              `   ⏰ TOKEN VALID - Expires in ${hoursLeft.toFixed(1)} hours`
            );
          }
        }

        if (recipient.feedback_submitted_at) {
          console.log(
            `   ⚠️  FEEDBACK ALREADY SUBMITTED at ${recipient.feedback_submitted_at}`
          );
        }
      } else {
        console.log(`   ❌ TOKEN MISMATCH - Tokens do not match`);
        console.log(`      Provided: ${token}`);
        console.log(`      DB has:   ${recipient.feedback_token}`);
      }
    }

    // Check quotation details
    if (recipient.quotation_id) {
      console.log(`\n📄 Quotation details (ID: ${recipient.quotation_id}):`);
      const qRes = await pool.query(
        `SELECT id, subject, status, created_at FROM quotations WHERE id=$1`,
        [recipient.quotation_id]
      );
      if (qRes.rowCount > 0) {
        const q = qRes.rows[0];
        console.log(`   Subject: ${q.subject}`);
        console.log(`   Status: ${q.status}`);
        console.log(`   Created: ${q.created_at}`);
      }

      // Check other recipients for same quotation
      const otherRes = await pool.query(
        `SELECT id, recipient_email, status, feedback_token, feedback_submitted_at 
         FROM quotation_recipients 
         WHERE quotation_id=$1`,
        [recipient.quotation_id]
      );
      console.log(
        `\n👥 All recipients for this quotation (${otherRes.rowCount} total):`
      );
      for (const r of otherRes.rows) {
        console.log(
          `   - ID ${r.id}: ${r.recipient_email} | Status: ${
            r.status
          } | Token: ${r.feedback_token ? "✅" : "❌"} | Submitted: ${
            r.feedback_submitted_at ? "✅" : "❌"
          }`
        );
      }
    }

    console.log("\n");
  } catch (err) {
    console.error("Error:", err.message);
    process.exitCode = 2;
  } finally {
    await pool.end();
  }
}

main();
