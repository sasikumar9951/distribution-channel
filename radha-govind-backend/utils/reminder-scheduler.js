const cron = require("node-cron");
const { sendMail } = require("./mailer");

/**
 * Initialize reminder scheduler - runs every hour to check for pending reminders
 */
function initializeReminderScheduler(pool) {
  // Check for pending reminders every hour
  cron.schedule("0 * * * *", async () => {
    await processPendingReminders(pool);
  });

  console.log("✅ Reminder scheduler initialized (checks hourly)");
}

/**
 * Process and send pending reminders
 */
async function processPendingReminders(pool) {
  const client = await pool.connect();
  try {
    // Get all pending reminders that are due
    const result = await client.query(
      `SELECT r.*, q.subject as quotation_subject 
       FROM quotation_reminders r
       JOIN quotations q ON r.quotation_id = q.id
       WHERE r.status = 'Pending' AND r.scheduled_for <= NOW()
       ORDER BY r.scheduled_for ASC
       LIMIT 10`
    );

    for (const reminder of result.rows) {
      try {
        // Prepare reminder email
        let emailSubject = "Reminder: Pending Quotation";
        let emailBody = "";

        if (reminder.reminder_type === "pending_quote") {
          emailSubject = `Reminder: Your quotation "${reminder.quotation_subject}" is pending`;
          emailBody = `
            <h3>Quotation Reminder</h3>
            <p>Dear ${reminder.recipient_name || "User"},</p>
            <p>You have a pending quotation: <strong>${
              reminder.quotation_subject
            }</strong></p>
            <p>Please take action on this quotation.</p>
          `;
        } else if (reminder.reminder_type === "pending_feedback") {
          emailSubject = `Reminder: Please provide feedback on quotation "${reminder.quotation_subject}"`;
          emailBody = `
            <h3>Feedback Reminder</h3>
            <p>Dear ${reminder.recipient_name || "User"},</p>
            <p>We're waiting for your feedback on quotation: <strong>${
              reminder.quotation_subject
            }</strong></p>
            <p>Please let us know your thoughts or decision.</p>
          `;
        } else if (reminder.reminder_type === "follow_up") {
          emailSubject = `Follow-up: Quotation "${reminder.quotation_subject}"`;
          emailBody = `
            <h3>Follow-up Message</h3>
            <p>Dear ${reminder.recipient_name || "User"},</p>
            <p>Following up on quotation: <strong>${
              reminder.quotation_subject
            }</strong></p>
            <p>Is there anything we can help clarify?</p>
          `;
        }

        // Send email
        await sendMail({
          from: process.env.GMAIL_USER,
          to: reminder.recipient_email,
          subject: emailSubject,
          html: emailBody,
        });

        // Update reminder status to Sent
        await client.query(
          `UPDATE quotation_reminders SET status='Sent', sent_at=NOW() WHERE id=$1`,
          [reminder.id]
        );

        console.log(
          `✅ Sent reminder ${reminder.id} to ${reminder.recipient_email}`
        );
      } catch (err) {
        console.error(
          `❌ Failed to send reminder ${reminder.id}:`,
          err.message
        );

        // Update with failure
        await client.query(
          `UPDATE quotation_reminders SET status='Failed', failure_reason=$1 WHERE id=$2`,
          [err.message, reminder.id]
        );
      }
    }
  } catch (err) {
    console.error("Error processing pending reminders:", err.message);
  } finally {
    client.release();
  }
}

/**
 * Schedule a new reminder
 */
async function createReminder(
  quotationId,
  recipientId,
  reminderType,
  recipientEmail,
  recipientType,
  scheduledFor,
  pool
) {
  const client = await pool.connect();
  try {
    const result = await client.query(
      `INSERT INTO quotation_reminders(
        quotation_id, recipient_id, reminder_type, recipient_email, recipient_type, scheduled_for
      ) VALUES($1, $2, $3, $4, $5, $6)
      RETURNING *`,
      [
        quotationId,
        recipientId,
        reminderType,
        recipientEmail,
        recipientType,
        scheduledFor,
      ]
    );

    console.log(
      `✅ Created reminder for quotation ${quotationId}: scheduled for ${scheduledFor}`
    );
    return result.rows[0];
  } catch (err) {
    console.error("Error creating reminder:", err.message);
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Get pending reminders for admin dashboard
 */
async function getPendingReminders(pool) {
  try {
    const result = await pool.query(
      `SELECT r.*, q.subject as quotation_subject
       FROM quotation_reminders r
       JOIN quotations q ON r.quotation_id = q.id
       WHERE r.status = 'Pending'
       ORDER BY r.scheduled_for ASC`
    );
    return result.rows;
  } catch (err) {
    console.error("Error getting pending reminders:", err.message);
    return [];
  }
}

module.exports = {
  initializeReminderScheduler,
  processPendingReminders,
  createReminder,
  getPendingReminders,
};
