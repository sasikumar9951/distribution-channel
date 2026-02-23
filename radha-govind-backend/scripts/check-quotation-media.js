/*
  Diagnostic script: check quotation attachments and presigned URLs
  Usage (from radha-govind-backend folder):
    Set env vars (DATABASE_URL, AWS_*) then run:
      node scripts/check-quotation-media.js <quotation_id>
*/

const { Pool } = require("pg");
const path = require("node:path");

const { generatePresignedUrl } = require("../utils/media-upload");

async function main() {
  const quotationId = process.argv[2];
  if (!quotationId) {
    console.error(
      "Usage: node scripts/check-quotation-media.js <quotation_id>"
    );
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    await pool.connect();
    const res = await pool.query(
      "SELECT * FROM quotation_attachments WHERE quotation_id=$1 ORDER BY id DESC",
      [quotationId]
    );

    if (res.rowCount === 0) {
      console.log(`No attachments found for quotation ${quotationId}`);
      process.exit(0);
    }

    console.log(
      `Found ${res.rowCount} attachment(s) for quotation ${quotationId}:`
    );
    for (const row of res.rows) {
      console.log("---");
      console.log(`id: ${row.id}`);
      console.log(`file_name: ${row.file_name}`);
      console.log(`file_path: ${row.file_path}`);
      console.log(`file_type: ${row.file_type}`);
      console.log(`file_size: ${row.file_size}`);

      // Attempt to create presigned URL if it looks like an S3 key
      try {
        if (row.file_path && typeof row.file_path === "string") {
          // Try to generate presigned URL
          const url = await generatePresignedUrl(row.file_path);
          console.log(`presigned_url: ${url}`);
        } else {
          console.log(
            "file_path missing or not a string; skipping presigned URL"
          );
        }
      } catch (err) {
        console.warn("Failed to generate presigned URL:", err.message);
      }
    }
  } catch (err) {
    console.error("Error checking attachments:", err.message);
    process.exitCode = 2;
  } finally {
    await pool.end();
  }
}

main();
