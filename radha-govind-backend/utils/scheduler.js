import cron from "node-cron";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { sendMail } from "./mailer.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// In-memory job store (in production, use database or external job queue)
const activeJobs = new Map();

/**
 * Schedule a quotation to be sent at specified times
 * @param {Object} quotation - Quotation object from database
 * @param {string} scheduleType - 'once', 'weekly', 'monthly', 'custom'
 * @param {string} scheduleCron - Cron expression (only for custom type)
 * @param {Date} nextRun - Next run timestamp
 * @param {Object} pool - Database connection pool
 */
async function scheduleQuotation(
  quotation,
  scheduleType,
  scheduleCron,
  nextRun,
  pool
) {
  try {
    let cronExpression = null;

    // Convert schedule_type to cron expression
    if (scheduleType === "once") {
      // For one-time sends, we'll use a simple delayed execution
      const delay = nextRun ? new Date(nextRun).getTime() - Date.now() : 0;
      if (delay > 0) {
        setTimeout(() => executeQuotationSend(quotation.id, pool), delay);
      }
      return;
    } else if (scheduleType === "weekly") {
      cronExpression = "0 9 * * MON"; // Every Monday at 9 AM
    } else if (scheduleType === "monthly") {
      cronExpression = "0 9 1 * *"; // First day of month at 9 AM
    } else if (scheduleType === "custom") {
      cronExpression = scheduleCron;
    }

    // Validate cron expression
    if (!cron.validate(cronExpression)) {
      throw new Error(`Invalid cron expression: ${cronExpression}`);
    }

    // Create and store the cron job
    const jobId = `quote_${quotation.id}_${Date.now()}`;
    const job = cron.schedule(cronExpression, async () => {
      await executeQuotationSend(quotation.id, pool);
    });

    activeJobs.set(jobId, { job, quotationId: quotation.id, cronExpression });

    // Save job reference in database
    await pool.query(
      `INSERT INTO quotation_schedule_jobs(quotation_id, job_id, schedule_type, schedule_cron, next_run, status)
       VALUES($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING`,
      [quotation.id, jobId, scheduleType, cronExpression, nextRun, "Active"]
    );

    console.log(`✅ Scheduled quotation ${quotation.id} with job ID: ${jobId}`);
    return jobId;
  } catch (err) {
    console.error(
      `❌ Error scheduling quotation ${quotation.id}:`,
      err.message
    );
    throw err;
  }
}

/**
 * Execute quotation send for all recipients
 */
async function executeQuotationSend(quotationId, pool) {
  const client = await pool.connect();
  try {
    // Fetch quotation and recipients
    const qRes = await client.query("SELECT * FROM quotations WHERE id=$1", [
      quotationId,
    ]);

    if (qRes.rowCount === 0) {
      console.warn(`Quotation ${quotationId} not found`);
      return;
    }

    const quotation = qRes.rows[0];

    // Fetch recipients
    const rcRes = await client.query(
      "SELECT * FROM quotation_recipients WHERE quotation_id=$1",
      [quotationId]
    );

    // Fetch attachments
    const atRes = await client.query(
      "SELECT * FROM quotation_attachments WHERE quotation_id=$1",
      [quotationId]
    );

    const uploadsDir = path.join(__dirname, "../uploads/quotations");
    const attachments = atRes.rows.map((a) => ({
      filename: a.file_name,
      path: path.join(uploadsDir, a.file_path),
    }));

    // Send to each recipient
    let successCount = 0;
    let failureCount = 0;

    for (const r of rcRes.rows) {
      try {
        await sendMail(
          {
            from: quotation.from_email,
            to: r.recipient_email,
            subject: quotation.subject,
            html: quotation.body,
            attachments,
          },
          pool,
          quotationId
        );

        await client.query(
          "UPDATE quotation_recipients SET status=$1, last_sent_at=NOW() WHERE id=$2",
          ["Sent", r.id]
        );

        successCount++;
      } catch (err) {
        console.warn(`Failed to send to ${r.recipient_email}:`, err.message);
        await client.query(
          "UPDATE quotation_recipients SET status=$1 WHERE id=$2",
          ["Failed", r.id]
        );
        failureCount++;
      }
    }

    // Update quotation status
    await client.query(
      "UPDATE quotations SET status=$1, updated_at=NOW() WHERE id=$2",
      ["Sent", quotationId]
    );

    // Update job status
    await client.query(
      `UPDATE quotation_schedule_jobs SET last_run=NOW(), status=$1 WHERE quotation_id=$2`,
      ["Completed", quotationId]
    );

    console.log(
      `✅ Quotation ${quotationId} sent: ${successCount} success, ${failureCount} failed`
    );
  } catch (err) {
    console.error(`Error executing quotation send for ${quotationId}:`, err);
    await client.query(
      `UPDATE quotation_schedule_jobs SET status=$1, failure_count=failure_count+1, last_error=$2 WHERE quotation_id=$3`,
      ["Failed", err.message, quotationId]
    );
  } finally {
    client.release();
  }
}

/**
 * Cancel a scheduled quotation
 */
async function cancelScheduledQuotation(jobId, pool) {
  try {
    const jobData = activeJobs.get(jobId);
    if (jobData) {
      jobData.job.stop();
      activeJobs.delete(jobId);
    }

    await pool.query(
      "UPDATE quotation_schedule_jobs SET status=$1 WHERE job_id=$2",
      ["Paused", jobId]
    );

    console.log(`✅ Cancelled scheduled quotation: ${jobId}`);
  } catch (err) {
    console.error(`Error cancelling scheduled quotation:`, err.message);
  }
}

/**
 * Resume a paused scheduled quotation
 */
async function resumeScheduledQuotation(
  jobId,
  quotationId,
  cronExpression,
  pool
) {
  try {
    if (!cron.validate(cronExpression)) {
      throw new Error(`Invalid cron expression: ${cronExpression}`);
    }

    const job = cron.schedule(cronExpression, async () => {
      await executeQuotationSend(quotationId, pool);
    });

    activeJobs.set(jobId, { job, quotationId, cronExpression });

    await pool.query(
      "UPDATE quotation_schedule_jobs SET status=$1 WHERE job_id=$2",
      ["Active", jobId]
    );

    console.log(`✅ Resumed scheduled quotation: ${jobId}`);
  } catch (err) {
    console.error(`Error resuming scheduled quotation:`, err.message);
  }
}

/**
 * Get all active jobs (for monitoring)
 */
function getActiveJobs() {
  return Array.from(activeJobs.values()).map((j) => ({
    quotationId: j.quotationId,
    cronExpression: j.cronExpression,
  }));
}

/**
 * Reload active scheduled quotations from database on server start
 * Restores cron jobs for all active quotation_schedule_jobs rows
 */
async function loadScheduledJobsFromDatabase(pool) {
  const client = await pool.connect();
  try {
    // Query all active scheduled jobs
    const result = await client.query(
      `SELECT qsj.*, q.id as quotation_id 
       FROM quotation_schedule_jobs qsj
       JOIN quotations q ON qsj.quotation_id = q.id
       WHERE qsj.status IN ('Active', 'Paused')
       ORDER BY qsj.created_at ASC`
    );

    let loadedCount = 0;

    for (const job of result.rows) {
      try {
        // Validate cron expression before scheduling
        if (!cron.validate(job.schedule_cron)) {
          console.warn(
            `⚠️  Skipping job ${job.job_id}: invalid cron expression "${job.schedule_cron}"`
          );
          continue;
        }

        // Only restore Active jobs; Paused jobs won't execute
        if (job.status === "Active") {
          const cronJob = cron.schedule(job.schedule_cron, async () => {
            await executeQuotationSend(job.quotation_id, pool);
          });

          activeJobs.set(job.job_id, {
            job: cronJob,
            quotationId: job.quotation_id,
            cronExpression: job.schedule_cron,
          });

          console.log(
            `✅ Restored scheduled quotation job ${job.job_id} for quotation ${job.quotation_id}`
          );
          loadedCount++;
        } else {
          console.log(
            `⏸️  Skipped paused job ${job.job_id} for quotation ${job.quotation_id}`
          );
        }
      } catch (err) {
        console.error(`❌ Failed to restore job ${job.job_id}:`, err.message);
      }
    }

    console.log(
      `✅ Loaded ${loadedCount} active scheduled quotation jobs from database`
    );
  } catch (err) {
    console.error("Error loading scheduled jobs from database:", err.message);
  } finally {
    client.release();
  }
}

export {
  scheduleQuotation,
  executeQuotationSend,
  cancelScheduledQuotation,
  resumeScheduledQuotation,
  getActiveJobs,
  loadScheduledJobsFromDatabase,
};
