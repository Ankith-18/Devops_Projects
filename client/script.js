// =============================================================
//  script.js — CloudSnap Frontend Logic
//  Handles file selection, previews, tag inputs, upload to
//  the Node.js backend, and gallery rendering.
// =============================================================

// ---------------------------------------------------------------
// 1. Configuration
//    Change this if your server runs on a different port.
// ---------------------------------------------------------------
const API_BASE = "http://localhost:3000";

// ---------------------------------------------------------------
// 2. State
//    We keep track of selected files here.
// ---------------------------------------------------------------
let selectedFiles = []; // Array of { file: File, tag: string }

// ---------------------------------------------------------------
// 3. DOM References
// ---------------------------------------------------------------
const fileInput      = document.getElementById("fileInput");
const dropZone       = document.getElementById("dropZone");
const previewSection = document.getElementById("previewSection");
const previewGrid    = document.getElementById("previewGrid");
const fileCountBadge = document.getElementById("fileCountBadge");
const uploadActions  = document.getElementById("uploadActions");
const uploadBtn      = document.getElementById("uploadBtn");
const progressWrap   = document.getElementById("progressWrap");
const progressFill   = document.getElementById("progressFill");
const progressText   = document.getElementById("progressText");
const successAlert   = document.getElementById("successAlert");
const successMsg     = document.getElementById("successMsg");
const errorAlert     = document.getElementById("errorAlert");
const errorMsg       = document.getElementById("errorMsg");
const galleryGrid    = document.getElementById("galleryGrid");
const galleryLoader  = document.getElementById("galleryLoader");
const emptyState     = document.getElementById("emptyState");

// ---------------------------------------------------------------
// 4. File Input — Click the drop zone to open file picker
// ---------------------------------------------------------------
dropZone.addEventListener("click", (e) => {
  // Don't trigger if clicking the Browse button (it has its own label)
  if (e.target.classList.contains("btn")) return;
  fileInput.click();
});

// When files are selected via the file picker
fileInput.addEventListener("change", (e) => {
  handleNewFiles(Array.from(e.target.files));
  // Reset input so the same files can be re-selected if needed
  fileInput.value = "";
});

// ---------------------------------------------------------------
// 5. Drag & Drop Support
// ---------------------------------------------------------------
dropZone.addEventListener("dragover", (e) => {
  e.preventDefault(); // Allow drop
  dropZone.classList.add("drag-over");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("drag-over");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("drag-over");
  const droppedFiles = Array.from(e.dataTransfer.files).filter((f) =>
    f.type.startsWith("image/")
  );
  if (droppedFiles.length === 0) {
    showError("Please drop image files only.");
    return;
  }
  handleNewFiles(droppedFiles);
});

// ---------------------------------------------------------------
// 6. Handle New Files — Add to state + render previews
// ---------------------------------------------------------------
function handleNewFiles(files) {
  files.forEach((file) => {
    // Avoid duplicates (same name + size)
    const isDuplicate = selectedFiles.some(
      (sf) => sf.file.name === file.name && sf.file.size === file.size
    );
    if (!isDuplicate) {
      selectedFiles.push({ file, tag: "" });
    }
  });

  renderPreviews();
  hideAlerts();
}

// ---------------------------------------------------------------
// 7. Render Preview Cards
// ---------------------------------------------------------------
function renderPreviews() {
  if (selectedFiles.length === 0) {
    previewSection.style.display = "none";
    uploadActions.style.display = "none";
    return;
  }

  previewSection.style.display = "block";
  uploadActions.style.display = "flex";
  fileCountBadge.textContent = selectedFiles.length;

  // Clear existing previews
  previewGrid.innerHTML = "";

  selectedFiles.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "preview-card";
    card.dataset.index = index;

    // Create object URL for image preview
    const objectUrl = URL.createObjectURL(item.file);

    card.innerHTML = `
      <div class="preview-img-wrap">
        <img src="${objectUrl}" alt="${escapeHtml(item.file.name)}" 
             onload="URL.revokeObjectURL(this.src)" />
        <button class="preview-remove" title="Remove" onclick="removeFile(${index})">✕</button>
      </div>
      <div class="preview-meta">
        <p class="preview-filename" title="${escapeHtml(item.file.name)}">
          ${escapeHtml(item.file.name)}
        </p>
        <input
          class="tag-input"
          type="text"
          placeholder="Add a tag…"
          value="${escapeHtml(item.tag)}"
          maxlength="50"
          oninput="updateTag(${index}, this.value)"
        />
      </div>
    `;

    previewGrid.appendChild(card);
  });
}

// ---------------------------------------------------------------
// 8. Update Tag for a Specific File
// ---------------------------------------------------------------
function updateTag(index, value) {
  if (selectedFiles[index]) {
    selectedFiles[index].tag = value.trim();
  }
}

// ---------------------------------------------------------------
// 9. Remove a File from the Selection
// ---------------------------------------------------------------
function removeFile(index) {
  selectedFiles.splice(index, 1);
  renderPreviews();
}

// ---------------------------------------------------------------
// 10. Clear All — Reset everything
// ---------------------------------------------------------------
function clearAll() {
  selectedFiles = [];
  previewGrid.innerHTML = "";
  previewSection.style.display = "none";
  uploadActions.style.display = "none";
  hideAlerts();
}

// ---------------------------------------------------------------
// 11. Upload Images — Send files to the backend
// ---------------------------------------------------------------
async function uploadImages() {
  if (selectedFiles.length === 0) {
    showError("Please select at least one image.");
    return;
  }

  // --- Build FormData ---
  const formData = new FormData();

  selectedFiles.forEach((item, index) => {
    // Append each image file under the "images" key
    formData.append("images", item.file);
    // Append each tag under "tags[index]"
    formData.append(`tags[${index}]`, item.tag || "untagged");
  });

  // --- Show progress UI ---
  uploadBtn.disabled = true;
  progressWrap.style.display = "block";
  hideAlerts();
  animateProgress(0, 40, 500); // Fake initial progress

  try {
    // --- POST to /upload ---
    const response = await fetch(`${API_BASE}/upload`, {
      method: "POST",
      body: formData,
      // Don't set Content-Type — browser sets it with boundary automatically
    });

    animateProgress(40, 90, 300);

    const data = await response.json();

    animateProgress(90, 100, 200);

    if (!response.ok) {
      throw new Error(data.error || "Upload failed. Check server logs.");
    }

    // --- Success ---
    setTimeout(() => {
      progressWrap.style.display = "none";
      showSuccess(`✓ ${data.count} image${data.count > 1 ? "s" : ""} uploaded successfully!`);
      clearAll();
      loadGallery(); // Refresh gallery automatically
      uploadBtn.disabled = false;
    }, 300);

  } catch (err) {
    progressWrap.style.display = "none";
    uploadBtn.disabled = false;
    showError(err.message || "Network error. Is the server running?");
    console.error("Upload error:", err);
  }
}

// ---------------------------------------------------------------
// 12. Animated Progress Bar Helper
// ---------------------------------------------------------------
function animateProgress(from, to, duration) {
  const start = performance.now();
  function step(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const value = from + (to - from) * easeOut(progress);
    progressFill.style.width = `${value}%`;
    progressText.textContent = `Uploading… ${Math.round(value)}%`;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

// ---------------------------------------------------------------
// 13. Load & Render Gallery
// ---------------------------------------------------------------
async function loadGallery() {
  galleryLoader.style.display = "flex";
  emptyState.style.display = "none";
  galleryGrid.innerHTML = "";

  try {
    const response = await fetch(`${API_BASE}/gallery`);
    const data = await response.json();

    galleryLoader.style.display = "none";

    if (!data.files || data.files.length === 0) {
      emptyState.style.display = "block";
      return;
    }

    data.files.forEach((item) => {
      const card = document.createElement("div");
      card.className = "gallery-item";

      const date = new Date(item.uploadedAt).toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric",
      });

      card.innerHTML = `
        <div class="gallery-img-wrap">
          <img src="${item.url}" alt="${escapeHtml(item.originalName)}" loading="lazy" />
        </div>
        <div class="gallery-meta">
          <div class="gallery-tag">⊛ ${escapeHtml(item.tag)}</div>
          <p class="gallery-name" title="${escapeHtml(item.originalName)}">
            ${escapeHtml(item.originalName)}
          </p>
          <p class="gallery-date">${date}</p>
          <a class="gallery-link" href="${item.url}" target="_blank" rel="noopener">
            View on S3 ↗
          </a>
        </div>
      `;

      galleryGrid.appendChild(card);
    });

  } catch (err) {
    galleryLoader.style.display = "none";
    console.error("Gallery load error:", err);
    galleryGrid.innerHTML = `<p style="color:var(--text-muted);font-size:13px;padding:20px">
      Could not load gallery. Is the server running?
    </p>`;
  }
}

// ---------------------------------------------------------------
// 14. Alert Helpers
// ---------------------------------------------------------------
function showSuccess(msg) {
  successMsg.textContent = msg;
  successAlert.style.display = "flex";
  errorAlert.style.display = "none";
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorAlert.style.display = "flex";
  successAlert.style.display = "none";
}

function hideAlerts() {
  successAlert.style.display = "none";
  errorAlert.style.display = "none";
}

// ---------------------------------------------------------------
// 15. XSS Prevention Helper
// ---------------------------------------------------------------
function escapeHtml(str) {
  const div = document.createElement("div");
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

// ---------------------------------------------------------------
// 16. Auto-load gallery on page load
// ---------------------------------------------------------------
document.addEventListener("DOMContentLoaded", () => {
  loadGallery();
});
