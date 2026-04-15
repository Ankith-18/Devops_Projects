# ☁️ CloudSnap — Image Upload Web App with AWS S3

A full-stack web application that lets you upload multiple images with custom tags directly to **AWS S3**, built with **Node.js**, **Express**, and **Vanilla JavaScript**.

---

## 📁 Project Structure

```
s3-image-uploader/
│
├── client/                   ← Frontend (HTML, CSS, JS)
│   ├── index.html            ← Main web page UI
│   ├── style.css             ← All styles
│   └── script.js             ← Frontend logic (upload, preview, gallery)
│
├── server/                   ← Backend (Node.js + Express)
│   ├── server.js             ← Main Express server
│   ├── s3Upload.js           ← AWS S3 upload logic (SDK v3)
│   ├── package.json          ← Node.js dependencies
│   ├── .env.example          ← Template for environment variables
│   └── metadata.json         ← Auto-created: stores upload metadata
│
├── .gitignore
└── README.md
```

---

## ⚙️ Prerequisites

Before you begin, make sure you have:

- [Node.js](https://nodejs.org/) v18 or higher installed
- An **AWS account** (free tier is fine)
- An **S3 bucket** already created
- **AWS IAM credentials** with S3 permissions

---

## 🔐 Step 1 — Create AWS IAM User & Get Credentials

1. Go to [AWS Console → IAM](https://console.aws.amazon.com/iam/)
2. Click **Users → Create User**
3. Give it a name (e.g., `s3-uploader`)
4. Click **Next → Attach policies directly**
5. Search for and attach: **`AmazonS3FullAccess`**
   *(For production, create a custom policy with only the permissions you need)*
6. Click **Create User**
7. Click on the user → **Security credentials** tab
8. Scroll to **Access keys → Create access key**
9. Choose **Application running outside AWS** → Create
10. **Copy your `Access Key ID` and `Secret Access Key`** — you won't see the secret again!

---

## 🪣 Step 2 — Create & Configure Your S3 Bucket

1. Go to [AWS S3 Console](https://s3.console.aws.amazon.com/)
2. Click **Create bucket**
3. Give it a unique name (e.g., `my-cloudsnap-uploads`)
4. Choose a region (e.g., `us-east-1`)
5. **Uncheck** "Block all public access" → Acknowledge the warning
   *(This allows images to be publicly viewable by URL)*
6. Click **Create bucket**
7. Go into your bucket → **Permissions** tab → **Bucket Policy**
8. Paste this policy (replace `YOUR-BUCKET-NAME`):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::YOUR-BUCKET-NAME/*"
    }
  ]
}
```

9. Click **Save changes**

---

## 🚀 Step 3 — Install & Configure the Project

### Clone / Download the project

```bash
# Navigate to the project folder
cd s3-image-uploader/server
```

### Install Node.js dependencies

```bash
npm install
```

### Set up environment variables

```bash
# Copy the example file
cp .env.example .env

# Open .env in your editor and fill in your values:
# (Use nano, vim, VS Code, Notepad, etc.)
nano .env
```

Your `.env` file should look like:

```env
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
AWS_REGION=us-east-1
S3_BUCKET_NAME=my-cloudsnap-uploads
PORT=3000
```

---

## ▶️ Step 4 — Run the Project

```bash
# From the server/ directory:

# Option 1: Normal start
npm start

# Option 2: Development mode (auto-restarts on file changes)
npm run dev
```

You should see:

```
==============================================
🚀 Server running at http://localhost:3000
📂 S3 Bucket: my-cloudsnap-uploads
🌍 AWS Region: us-east-1
==============================================
```

Now open your browser and go to:
👉 **http://localhost:3000**

---

## 🧪 Testing the App

1. Open **http://localhost:3000**
2. Click **Browse Files** or drag images onto the drop zone
3. Add a **tag** to each image in the text box below the preview
4. Click **Upload to S3**
5. Watch the progress bar and success message
6. Your images appear in the **Gallery** below with their S3 URLs

---

## 🔌 API Reference

### `POST /upload`

Uploads one or more images to S3.

**Request:** `multipart/form-data`

| Field | Type | Description |
|-------|------|-------------|
| `images` | File[] | One or more image files |
| `tags[0]`, `tags[1]`, ... | string | Tag for each image (by index) |

**Success Response (200):**
```json
{
  "message": "Images uploaded successfully!",
  "count": 2,
  "files": [
    {
      "id": "uuid",
      "originalName": "photo.jpg",
      "s3Key": "uploads/uuid.jpg",
      "url": "https://your-bucket.s3.us-east-1.amazonaws.com/uploads/uuid.jpg",
      "tag": "vacation",
      "size": 204800,
      "mimeType": "image/jpeg",
      "uploadedAt": "2024-01-15T10:30:00.000Z"
    }
  ]
}
```

### `GET /gallery`

Returns all uploaded images and their metadata.

```json
{
  "files": [ ...array of file metadata objects... ]
}
```

---

## 🛠️ Troubleshooting

| Problem | Solution |
|---------|----------|
| `Invalid credentials` error | Double-check your `.env` AWS keys |
| `NoSuchBucket` error | Verify your `S3_BUCKET_NAME` in `.env` |
| Images not loading in gallery | Check your S3 bucket policy allows public reads |
| `CORS error` in browser | Make sure the server is running on port 3000 |
| Port already in use | Change `PORT=3001` in `.env` and refresh |
| Files over 10MB rejected | Increase `fileSize` limit in `server.js` line ~55 |

---

## 📦 Dependencies

| Package | Purpose |
|---------|---------|
| `express` | Web server framework |
| `multer` | Multipart form / file upload middleware |
| `@aws-sdk/client-s3` | AWS S3 SDK v3 |
| `@aws-sdk/lib-storage` | Managed upload (handles multipart) |
| `dotenv` | Load environment variables |
| `cors` | Allow cross-origin requests |
| `uuid` | Generate unique filenames |

---

## 🔒 Security Notes

- ✅ Never commit your `.env` file (it's in `.gitignore`)
- ✅ Files are validated by MIME type + extension before upload
- ✅ Each file gets a UUID-based name (prevents path traversal)
- ✅ File size is limited to 10MB per image
- ⚠️ For production: use IAM roles instead of access keys
- ⚠️ For production: add authentication before the `/upload` endpoint
- ⚠️ For production: use a real database (PostgreSQL, MongoDB) instead of `metadata.json`
