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
const TMP_DIR = path.join(__dirname, "../uploads/tmp");

fs.mkdirSync(PHOTOS_DIR, { recursive: true });
fs.mkdirSync(TMP_DIR, { recursive: true });

// multer config (store temp)
const upload = multer({ dest: TMP_DIR });

function personExists(personId) {
  return new Promise((resolve, reject) => {
    db.get(`SELECT id FROM persons WHERE id = ?`, [personId], (err, row) => {
      if (err) return reject(err);
      resolve(!!row);
    });
  });
}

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
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: "Invalid person id" });
  }

  try {
    const exists = await personExists(personId);
    if (!exists) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ error: `Person ${personId} not found` });
    }

    const ext = path.extname(req.file.originalname).toLowerCase() || ".jpg";
    const finalName = `${personId}${ext}`;
    const finalPath = path.join(PHOTOS_DIR, finalName);

    fs.renameSync(req.file.path, finalPath);

    const relativePath = `uploads/photos/${finalName}`;

    db.run(
      `UPDATE persons SET profile_photo = ? WHERE id = ?`,
      [relativePath, personId],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Photo uploaded", profile_photo: relativePath });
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
    return res.status(400).json({ error: "No files uploaded (field name must be 'photos')" });
  }

  let uploaded = 0;
  let skipped = 0;
  const errors = [];

  for (const file of req.files) {
    try {
      const base = path.parse(file.originalname).name; // "7" from "7.jpg"
      const ext = path.extname(file.originalname).toLowerCase() || ".jpg";

      const personId = Number(base);
      if (!personId) {
        skipped++;
        fs.unlinkSync(file.path);
        continue;
      }

      const exists = await personExists(personId);
      if (!exists) {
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
    } catch (err) {
      skipped++;
      errors.push({ file: file.originalname, error: err.message });
      try {
        fs.unlinkSync(file.path);
      } catch {}
    }
  }

  res.json({
    message: "Bulk upload completed",
    uploaded,
    skipped,
    errors,
  });
});

export default router;
