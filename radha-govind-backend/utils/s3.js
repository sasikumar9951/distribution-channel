const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");
const stream = require("node:stream");

const REGION = process.env.AWS_REGION || process.env.S3_REGION || "us-east-1";
const BUCKET = process.env.S3_BUCKET;

if (!BUCKET) {
  console.warn(
    "Warning: S3_BUCKET not set in env. File uploads to S3 will fail until configured."
  );
}

const s3 = new S3Client({
  region: REGION,
  credentials: process.env.AWS_ACCESS_KEY_ID
    ? {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      }
    : undefined,
});

async function uploadToS3(buffer, key, contentType) {
  if (!BUCKET) throw new Error("S3_BUCKET not configured");

  const cmd = new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: buffer,
    ContentType: contentType,
  });
  await s3.send(cmd);
  return key;
}

async function deleteFromS3(key) {
  if (!BUCKET) throw new Error("S3_BUCKET not configured");
  const cmd = new DeleteObjectCommand({ Bucket: BUCKET, Key: key });
  await s3.send(cmd);
}

async function streamFromS3(key, res) {
  if (!BUCKET) throw new Error("S3_BUCKET not configured");
  const cmd = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  const data = await s3.send(cmd);
  const bodyStream = data.Body;
  if (bodyStream.pipe) {
    bodyStream.pipe(res);
  } else {
    // in some environments Body may be a Buffer
    res.end(Buffer.from(await streamToBuffer(bodyStream)));
  }
}

function streamToBuffer(readable) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    readable.on("data", (chunk) => chunks.push(chunk));
    readable.on("end", () => resolve(Buffer.concat(chunks)));
    readable.on("error", reject);
  });
}

module.exports = { uploadToS3, deleteFromS3, streamFromS3 };
