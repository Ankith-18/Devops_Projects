// =============================================================
//  server.js — Main Express Server
//  Handles image upload requests, processes files with Multer,
//  uploads to AWS S3, and stores metadata locally.
// =============================================================

// ---------------------------------------------------------------
// 1. Load environment variables from .env file FIRST
//    (must be before any other imports that use process.env)
// ---------------------------------------------------------------
require("dotenv").config();

const express = require("express");
const multer = require("multer");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const { uploadToS3 } = require("./s3Upload");

const app = express();
const PORT = process.env.PORT || 3000;

// ---------------------------------------------------------------
// 2. Middleware Setup
// ---------------------------------------------------------------

// Allow requests from the frontend (important for local dev)
app.use(cors());

// Parse incoming JSON request bodies
app.use(express.json());

// Serve the frontend "client" folder as static files
// This lets you open index.html via http://localhost:3000
app.use(express.static(path.join(__dirname, "../client")));

// ---------------------------------------------------------------
// 3. Multer Configuration — Memory Storage
//    Files are kept in memory (as Buffers) instead of disk.
//    This is ideal for streaming directly to S3.
// ---------------------------------------------------------------
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // Max 10 MB per file
  },
  fileFilter: (req, file, cb) => {
    // Only allow image files
    const allowedTypes = /jpeg|jpg|png|gif|webp|svg/;
    const isValidMime = allowedTypes.test(file.mimetype);
    const isValidExt = allowedTypes.test(
      path.extname(file.originalname).toLowerCase()
    );

    if (isValidMime && isValidExt) {
      cb(null, true); // Accept the file
    } else {
      cb(new Error("Only image files are allowed! (jpg, png, gif, webp, svg)"));
    }
  },
});

// ---------------------------------------------------------------
// 4. Metadata Storage — Simple JSON file database
//    In production, replace this with a real database.
// ---------------------------------------------------------------
const METADATA_FILE = path.join(__dirname, "metadata.json");

// Create metadata.json if it doesn't exist yet
if (!fs.existsSync(METADATA_FILE)) {
  fs.writeFileSync(METADATA_FILE, JSON.stringify([], null, 2));
}

/** Helper: Read all metadata from the JSON file */
function readMetadata() {
  const raw = fs.readFileSync(METADATA_FILE, "utf-8");
  return JSON.parse(raw);
}

/** Helper: Write (save) metadata array to the JSON file */
function writeMetadata(data) {
  fs.writeFileSync(METADATA_FILE, JSON.stringify(data, null, 2));
}

// ---------------------------------------------------------------
// 5. POST /upload — Main Upload Endpoint
//    Accepts: multipart/form-data with:
//      - "images"  → array of image files
//      - "tags"    → array of tag strings (one per image)
// ---------------------------------------------------------------
app.post(
  "/upload",
  upload.array("images", 20), // Accept up to 20 images at once
  async (req, res) => {
    try {
      // --- 5a. Validate that files were actually sent ---
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: "No image files were uploaded." });
      }

      // --- 5b. Parse tags from the request body ---
      //   The frontend sends tags as: tags[0], tags[1], ...
      //   Express parses these into an array automatically.
      let tags = req.body.tags;
      if (!tags) tags = [];
      if (typeof tags === "string") tags = [tags]; // Handle single file edge case

      console.log(`\n📦 Received ${req.files.length} file(s) for upload...`);

      // --- 5c. Upload each file to S3 in parallel ---
      const uploadPromises = req.files.map(async (file, index) => {
        // Generate a unique filename to avoid collisions in S3
        // Format: uploads/uuid-originalname.ext
        const fileExt = path.extname(file.originalname).toLowerCase();
        const uniqueFileName = `uploads/${uuidv4()}${fileExt}`;

        // Get the tag for this specific file (default to "untagged")
        const tag = tags[index] || "untagged";

        console.log(`  ⬆️  Uploading: ${file.originalname} | Tag: ${tag}`);

        // Upload the file buffer to S3
        const fileUrl = await uploadToS3(
          file.buffer,
          uniqueFileName,
          file.mimetype
        );

        console.log(`  ✅ Uploaded: ${fileUrl}`);

        // Return the metadata object for this file
        return {
          id: uuidv4(),
          originalName: file.originalname,
          s3Key: uniqueFileName,
          url: fileUrl,
          tag: tag,
          size: file.size,
          mimeType: file.mimetype,
          uploadedAt: new Date().toISOString(),
        };
      });

      // Wait for ALL uploads to complete
      const uploadedFiles = await Promise.all(uploadPromises);

      // --- 5d. Save metadata to JSON file ---
      const existingMetadata = readMetadata();
      const updatedMetadata = [...existingMetadata, ...uploadedFiles];
      writeMetadata(updatedMetadata);

      console.log(`\n✨ All uploads complete!\n`);

      // --- 5e. Respond with success + uploaded file data ---
      return res.status(200).json({
        message: "Images uploaded successfully!",
        count: uploadedFiles.length,
        files: uploadedFiles,
      });
    } catch (error) {
      // Handle multer-specific errors (file size, file type)
      if (error instanceof multer.MulterError) {
        if (error.code === "LIMIT_FILE_SIZE") {
          return res
            .status(400)
            .json({ error: "File too large. Maximum size is 10MB per file." });
        }
        return res.status(400).json({ error: error.message });
      }

      console.error("❌ Upload error:", error.message);
      return res.status(500).json({ error: error.message });
    }
  }
);

// ---------------------------------------------------------------
// 6. GET /gallery — Fetch all uploaded images + metadata
//    Used by the frontend to display previously uploaded images.
// ---------------------------------------------------------------
app.get("/gallery", (req, res) => {
  try {
    const metadata = readMetadata();
    // Return newest first
    const sorted = [...metadata].reverse();
    res.status(200).json({ files: sorted });
  } catch (error) {
    res.status(500).json({ error: "Could not read gallery data." });
  }
});

// ---------------------------------------------------------------
// 7. Catch-all: Serve index.html for any unmatched route
// ---------------------------------------------------------------
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/index.html"));
});

// ---------------------------------------------------------------
// 8. Start the server
// ---------------------------------------------------------------
app.listen(PORT, () => {
  console.log("==============================================");
  console.log(`🚀 Server running at http://localhost:${PORT}`);
  console.log(`📂 S3 Bucket: ${process.env.S3_BUCKET_NAME}`);
  console.log(`🌍 AWS Region: ${process.env.AWS_REGION}`);
  console.log("==============================================");
});
