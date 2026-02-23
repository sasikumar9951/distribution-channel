/**
 * Quotation Media Upload Helper
 * Handles uploading quotation attachments to S3 and generating presigned URLs for Twilio
 */

const { uploadToS3 } = require("./s3");
const { GetObjectCommand, S3Client } = require("@aws-sdk/client-s3");
const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");
const fs = require("node:fs");
const path = require("node:path");

const REGION = process.env.AWS_REGION || process.env.S3_REGION || "us-east-1";
const BUCKET = process.env.S3_BUCKET;
const S3_UPLOAD_PREFIX = "quotation-attachments"; // S3 folder prefix

const s3 = new S3Client({
  region: REGION,
  credentials: process.env.AWS_ACCESS_KEY_ID
    ? {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      }
    : undefined,
});

/**
 * Generate presigned URL for S3 object (for Twilio media)
 * @param {string} key - S3 object key
 * @param {number} expiresIn - URL expiration in seconds (default: 7200 = 2 hours)
 * @returns {Promise<string>} - Presigned URL
 */
async function generatePresignedUrl(key, expiresIn = 7200) {
  if (!BUCKET) {
    throw new Error("S3_BUCKET not configured for presigned URLs");
  }

  try {
    const cmd = new GetObjectCommand({ Bucket: BUCKET, Key: key });
    const url = await getSignedUrl(s3, cmd, { expiresIn });
    return url;
  } catch (err) {
    console.error("Error generating presigned URL:", err.message);
    throw err;
  }
}

/**
 * Upload quotation attachment to S3 and return presigned URL
 * @param {Object} file - Multer file object (originalname, mimetype, buffer)
 * @param {number} quotationId - Quotation ID for folder organization
 * @returns {Promise<Object>} - { presignedUrl, s3Key, fileName }
 */
async function uploadQuotationAttachmentToS3(file, quotationId) {
  if (!BUCKET) {
    throw new Error("S3_BUCKET not configured");
  }

  try {
    // Generate S3 key: quotation-attachments/123/1701533400000-filename.pdf
    const timestamp = Date.now();
    const sanitizedName = file.originalname.replaceAll(/\s+/g, "_");
    const s3Key = `${S3_UPLOAD_PREFIX}/${quotationId}/${timestamp}-${sanitizedName}`;

    // Upload file to S3
    await uploadToS3(file.buffer, s3Key, file.mimetype);
    console.log(`✅ Uploaded to S3: ${s3Key}`);

    // Generate presigned URL (valid for 2 hours)
    const presignedUrl = await generatePresignedUrl(s3Key, 7200);

    return {
      presignedUrl,
      s3Key,
      fileName: file.originalname,
      fileSize: file.size,
      mimeType: file.mimetype,
    };
  } catch (err) {
    console.error("Error uploading to S3:", err.message);
    throw err;
  }
}

/**
 * Upload multiple attachment files to S3 and return presigned URLs
 * Useful for generating media URLs for Twilio WhatsApp
 * @param {Array} files - Array of multer file objects
 * @param {number} quotationId - Quotation ID
 * @returns {Promise<Array>} - Array of { presignedUrl, s3Key, fileName, mimeType }
 */
async function uploadMultipleAttachmentsToS3(files, quotationId) {
  if (!files || files.length === 0) {
    return [];
  }

  const results = [];
  for (const file of files) {
    try {
      const result = await uploadQuotationAttachmentToS3(file, quotationId);
      results.push(result);
    } catch (err) {
      console.warn(`Failed to upload ${file.originalname}:`, err.message);
      // Continue processing remaining files
    }
  }
  return results;
}

/**
 * Get presigned URLs for local file uploads (for testing without multer)
 * @param {string} filePath - Local file path
 * @returns {Promise<string>} - Presigned URL
 */
async function getPresignedUrlForLocalFile(filePath) {
  try {
    const fileName = path.basename(filePath);
    const timestamp = Date.now();
    const s3Key = `${S3_UPLOAD_PREFIX}/local/${timestamp}-${fileName}`;

    // Read file from disk
    const fileBuffer = fs.readFileSync(filePath);
    const mimeType = getMimeTypeFromExtension(path.extname(filePath));

    // Upload to S3
    await uploadToS3(fileBuffer, s3Key, mimeType);
    console.log(`✅ Uploaded local file to S3: ${s3Key}`);

    // Generate presigned URL
    const presignedUrl = await generatePresignedUrl(s3Key, 7200);
    return presignedUrl;
  } catch (err) {
    console.error("Error uploading local file:", err.message);
    throw err;
  }
}

/**
 * Determine MIME type from file extension
 * @param {string} ext - File extension (e.g., '.pdf')
 * @returns {string} - MIME type
 */
function getMimeTypeFromExtension(ext) {
  const mimeTypes = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".doc": "application/msword",
    ".docx":
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx":
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".txt": "text/plain",
    ".zip": "application/zip",
  };
  return mimeTypes[ext.toLowerCase()] || "application/octet-stream";
}

module.exports = {
  generatePresignedUrl,
  uploadQuotationAttachmentToS3,
  uploadMultipleAttachmentsToS3,
  getPresignedUrlForLocalFile,
  getMimeTypeFromExtension,
};
