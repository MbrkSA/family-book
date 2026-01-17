import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import db from "../../db/database.js";

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// uploads folder: server/uploads/photos
const PHOTOS_DIR = path.join(__dirname, "../uploads/photos");

// ensure folder exists
fs.mkdirSync(PHOTOS_DIR, { recursive: true });

// multer config (store in temp first)
const upload = multer({ dest: path.join(__dirname, "../uploads/tmp") });

/* ---------------------------------------------------
   Upload profile photo
   POST /persons/:id/photo
--------------------------------------------------- */
router.post("/persons/:id/photo", upload.single("photo"), async (req, res) => {
  const personId = Number(req.params.id);

  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded. Use field name 'photo'" });
  }

  if (!personId) {
    return res.status(400).json({ error: "Invalid person id" });
  }

  const ext = path.extname(req.file.originalname).toLowerCase() || ".jpg";
  const finalName = `${personId}${ext}`;
  const finalPath = path.join(PHOTOS_DIR, finalName);

  try {
    // move file
    fs.renameSync(req.file.path, finalPath);

    const relativePath = `uploads/photos/${finalName}`;

    // save path in DB
    db.run(
      `UPDATE persons SET profile_photo = ? WHERE id = ?`,
      [relativePath, personId],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });

        res.json({
          message: "Photo uploaded",
          profile_photo: relativePath,
        });
      }
    );
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

/* ---------------------------------------------------
   Bulk upload photos
   POST /photos/bulk
   expects files named 1.jpg, 2.png, etc
--------------------------------------------------- */
router.post("/photos/bulk", upload.array("photos"), async (req, res) => {
  if (!req.files || !req.files.length) {
    return res.status(400).json({ error: "No files uploaded" });
  }

  let uploaded = 0;
  let skipped = 0;

  for (const file of req.files) {
    const name = path.parse(file.originalname).name; // "7" from "7.jpg"
    const ext = path.extname(file.originalname).toLowerCase();

    const personId = Number(name);
    if (!personId) {
      skipped++;
      fs.unlinkSync(file.path);
      continue;
    }

    const finalName = `${personId}${ext}`;
    const finalPath = path.join(PHOTOS_DIR, finalName);

    fs.renameSync(file.path, finalPath);

    const relativePath = `uploads/photos/${finalName}`;

    await new Promise((resolve, reject) => {
      db.run(
        `UPDATE persons SET profile_photo = ? WHERE id = ?`,
        [relativePath, personId],
        (err) => (err ? reject(err) : resolve())
      );
    });

    uploaded++;
  }

  res.json({
    message: "Bulk upload completed",
    uploaded,
    skipped,
  });
});

export default router;
