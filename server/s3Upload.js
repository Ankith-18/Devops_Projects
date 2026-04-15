// =============================================================
//  s3Upload.js — AWS S3 Upload Logic (AWS SDK v3)
//  Handles all communication with your S3 bucket.
// =============================================================

const { S3Client } = require("@aws-sdk/client-s3");
const { Upload } = require("@aws-sdk/lib-storage");

// ---------------------------------------------------------------
// 1. Create an S3 client using your credentials from .env
//    The SDK automatically reads these environment variables.
// ---------------------------------------------------------------
const s3Client = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

/**
 * uploadToS3
 * ----------
 * Uploads a single file buffer to AWS S3.
 *
 * @param {Buffer}  fileBuffer   - The raw file data (from multer memory storage)
 * @param {string}  fileName     - The unique key/path to store the file under in S3
 * @param {string}  mimeType     - The MIME type (e.g. "image/jpeg")
 * @returns {Promise<string>}    - Resolves with the public URL of the uploaded file
 */
async function uploadToS3(fileBuffer, fileName, mimeType) {
  // ---------------------------------------------------------------
  // 2. Configure the upload parameters
  // ---------------------------------------------------------------
  const uploadParams = {
    Bucket: process.env.S3_BUCKET_NAME,   // Your S3 bucket name
    Key: fileName,                          // File path/name inside the bucket
    Body: fileBuffer,                       // The actual file data
    ContentType: mimeType,                  // Tells S3 (and browsers) the file type
    // ACL: "public-read",                  // Uncomment if your bucket uses ACLs
  };

  // ---------------------------------------------------------------
  // 3. Use the managed Upload class for reliable multipart upload
  //    (handles large files automatically)
  // ---------------------------------------------------------------
  const parallelUpload = new Upload({
    client: s3Client,
    params: uploadParams,
  });

  // Wait for the upload to complete
  const result = await parallelUpload.done();

  // ---------------------------------------------------------------
  // 4. Construct and return the public URL of the uploaded file
  // ---------------------------------------------------------------
  const fileUrl = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;
  return fileUrl;
}

module.exports = { uploadToS3 };
