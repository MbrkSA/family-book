import express from "express";
import db from "../../db/database.js";

const router = express.Router();

/**
 * POST /users/invite
 * body: { person_ids: [1,2,3] }
 *
 * Rules:
 * - Only invite persons that have email
 * - Skip if already has a user row (invited/active/deactivated)
 */
router.post("/users/invite", (req, res) => {
  const person_ids = req.body?.person_ids;

  if (!Array.isArray(person_ids) || person_ids.length === 0) {
    return res.status(400).json({ error: "person_ids must be a non-empty array" });
  }

  const ids = [...new Set(person_ids.map((x) => Number(x)).filter(Boolean))];
  if (ids.length === 0) return res.status(400).json({ error: "No valid person_ids" });

  const placeholders = ids.map(() => "?").join(",");

  // Get persons (must exist + must have email)
  db.all(
    `SELECT id, email FROM persons WHERE id IN (${placeholders})`,
    ids,
    (err, persons) => {
      if (err) return res.status(500).json({ error: "DB error", details: err.message });

      const eligible = (persons || []).filter((p) => p.email && String(p.email).trim());
      const eligibleIds = eligible.map((p) => p.id);

      if (eligibleIds.length === 0) {
        return res.json({ message: "No eligible persons (must have email)", invited: 0, skipped: ids.length });
      }

      // Insert users if not exists
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO users (person_id, email, status, invited_at, created_at, updated_at)
        VALUES (?, ?, 'invited', datetime('now'), datetime('now'), datetime('now'))
      `);

      let invited = 0;
      let skipped = 0;

      // Need to know who was ignored vs inserted:
      // We'll check existence first for each id.
      const checkStmt = db.prepare(`SELECT id FROM users WHERE person_id = ?`);

      for (const p of eligible) {
        checkStmt.get([p.id], (e2, row) => {
          if (e2) {
            // ignore single row error, but count as skipped
            skipped++;
            return;
          }
          if (row) {
            skipped++;
          } else {
            stmt.run([p.id, p.email], (e3) => {
              if (!e3) invited++;
              else skipped++;
            });
          }
        });
      }

      // finalize after small delay (sqlite callbacks are async)
      setTimeout(() => {
        stmt.finalize();
        checkStmt.finalize();
        return res.json({
          message: "Invites processed",
          requested: ids.length,
          eligible: eligibleIds.length,
          invited,
          skipped,
        });
      }, 50);
    }
  );
});

/**
 * POST /users/:personId/activate
 * - If user row exists -> set active
 * - If not exist but person has email -> create as active
 */
router.post("/users/:personId/activate", (req, res) => {
  const personId = Number(req.params.personId);
  if (!personId) return res.status(400).json({ error: "Invalid personId" });

  db.get(`SELECT id, email FROM persons WHERE id = ?`, [personId], (err, person) => {
    if (err) return res.status(500).json({ error: "DB error", details: err.message });
    if (!person) return res.status(404).json({ error: "Person not found" });
    if (!person.email || !String(person.email).trim()) {
      return res.status(400).json({ error: "Person must have an email to activate" });
    }

    db.get(`SELECT * FROM users WHERE person_id = ?`, [personId], (err2, user) => {
      if (err2) return res.status(500).json({ error: "DB error", details: err2.message });

      if (!user) {
        db.run(
          `INSERT INTO users (person_id, email, status, activated_at, created_at, updated_at)
           VALUES (?, ?, 'active', datetime('now'), datetime('now'), datetime('now'))`,
          [personId, person.email],
          function (err3) {
            if (err3) return res.status(500).json({ error: "DB error", details: err3.message });
            return res.json({ message: "User created + activated", person_id: personId, status: "active" });
          }
        );
      } else {
        db.run(
          `UPDATE users
           SET status = 'active',
               activated_at = COALESCE(activated_at, datetime('now')),
               deactivated_at = NULL,
               updated_at = datetime('now')
           WHERE person_id = ?`,
          [personId],
          function (err4) {
            if (err4) return res.status(500).json({ error: "DB error", details: err4.message });
            return res.json({ message: "User activated", person_id: personId, status: "active" });
          }
        );
      }
    });
  });
});

/**
 * POST /users/:personId/deactivate
 * - must exist, then status -> deactivated
 */
router.post("/users/:personId/deactivate", (req, res) => {
  const personId = Number(req.params.personId);
  if (!personId) return res.status(400).json({ error: "Invalid personId" });

  db.get(`SELECT * FROM users WHERE person_id = ?`, [personId], (err, user) => {
    if (err) return res.status(500).json({ error: "DB error", details: err.message });
    if (!user) return res.status(404).json({ error: "User not found for this person" });

    db.run(
      `UPDATE users
       SET status = 'deactivated',
           deactivated_at = datetime('now'),
           updated_at = datetime('now')
       WHERE person_id = ?`,
      [personId],
      function (err2) {
        if (err2) return res.status(500).json({ error: "DB error", details: err2.message });
        return res.json({ message: "User deactivated", person_id: personId, status: "deactivated" });
      }
    );
  });
});

export default router;
