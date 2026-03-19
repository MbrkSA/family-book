// ... your imports remain the same
import express from 'express';
import cors from 'cors';
import db from '../db/database.js';
import multer from "multer";
import fs from "fs";
import { parse } from "csv-parse";
import path from "path";
import { fileURLToPath } from "url";
import photosRoutes from "./routes/photos.js";
import usersRoutes from "./routes/users.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 4000;

// Upload folders
const UPLOAD_ROOT = path.join(__dirname, "uploads");
const TMP_DIR = path.join(UPLOAD_ROOT, "tmp");

fs.mkdirSync(TMP_DIR, { recursive: true });

const upload = multer({ dest: TMP_DIR });

app.use("/uploads", express.static(UPLOAD_ROOT));
app.use(cors());
app.use(express.json());

app.use(usersRoutes);
app.use(photosRoutes);

/* -------------------------
   HEALTH CHECK
-------------------------- */
app.get('/', (req, res) => {
  res.json({ status: 'Family Book API running' });
});

/* -------------------------
   ADD PERSON
-------------------------- */
app.post('/persons', (req, res) => {
  const {
    full_name,
    preferred_name,
    gender,
    birth_date,
    is_zubairiyya,
    occupation,
    location,
    phone,
    email,
    is_living,
  } = req.body;

  const sql = `
    INSERT INTO persons (
      full_name,
      preferred_name,
      gender,
      birth_date,
      is_zubairiyya,
      is_living,
      occupation,
      location,
      phone,
      email
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [
      full_name,
      preferred_name,
      gender,
      birth_date,
      is_zubairiyya ? 1 : 0,
      is_living ? 1 : 0,
      occupation,
      location,
      phone,
      email,
    ],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: 'Person created', person_id: this.lastID });
    }
  );
});

/* -------------------------
   RELATIONSHIP ROUTES
   (keep your existing smart relationship code here)
-------------------------- */
/* -------------------------
   ADD RELATIONSHIP
-------------------------- 
app.post('/relationships', (req, res) => {
  const {
    person_id,
    related_person_id,
    relationship_type
  } = req.body;

  const sql = `
    INSERT INTO relationships (
      person_id,
      related_person_id,
      relationship_type
    )
    VALUES (?, ?, ?)
  `;

  db.run(sql, [person_id, related_person_id, relationship_type], function (err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    res.json({
      message: 'Relationship added',
      relationship_id: this.lastID
    });
  });
}); */

/* -------------------------
   ADD RELATIONSHIP
-------------------------- */
// Helper: check if relationship already exists
function relationshipExists(person_id, related_person_id, relationship_type, cb) {
  const sql = `
    SELECT id FROM relationships
    WHERE person_id = ? AND related_person_id = ? AND relationship_type = ?
    LIMIT 1
  `;
  db.get(sql, [person_id, related_person_id, relationship_type], (err, row) => {
    if (err) return cb(err);
    cb(null, !!row);
  });
}

// Helper: prevent loops for parent/child
function wouldCreateCycle(parentId, childId, cb) {
  // If parentId is already in child's descendants, adding parent->child would create a cycle
  // We do a BFS from child, following 'child' edges downward, and see if we reach parent.
  const visited = new Set();
  const queue = [childId];

  const step = () => {
    if (queue.length === 0) return cb(null, false);

    const current = queue.shift();
    if (current === parentId) return cb(null, true);

    if (visited.has(current)) return step();
    visited.add(current);

    const sql = `
      SELECT related_person_id AS id
      FROM relationships
      WHERE person_id = ? AND relationship_type = 'child'
    `;
    db.all(sql, [current], (err, rows) => {
      if (err) return cb(err);
      rows.forEach(r => queue.push(r.id));
      step();
    });
  };

  step();
}

// Smart relationship creator: vice-versa + validation
app.post('/relationships', (req, res) => {
  const { person_id, related_person_id, relationship_type, parent_role } = req.body;

  const a = Number(person_id);
  const b = Number(related_person_id);

  if (!a || !b || !relationship_type) {
    return res.status(400).json({ error: 'person_id, related_person_id, relationship_type are required' });
  }
  if (a === b) {
    return res.status(400).json({ error: 'Cannot relate a person to themselves' });
  }

  const allowed = new Set(['father', 'mother', 'child', 'spouse']);
  if (!allowed.has(relationship_type)) {
    return res.status(400).json({ error: 'Invalid relationship_type' });
  }

  // Determine inverse relationships to auto-create
  const toCreate = [];

  if (relationship_type === 'spouse') {
    toCreate.push([a, b, 'spouse']);
    toCreate.push([b, a, 'spouse']);
  }

  if (relationship_type === 'child') {
    // a -> child -> b  (a is parent, b is child)
    toCreate.push([a, b, 'child']);

    // also add b -> father/mother depending on parent_role
    const role = parent_role === 'mother' ? 'mother' : 'father'; // default father if not provided
    toCreate.push([b, a, role]);
  }

  if (relationship_type === 'father' || relationship_type === 'mother') {
    // a is child, b is parent if we interpret "a has father b"
    // We will treat: person_id = child, related_person_id = parent
    toCreate.push([a, b, relationship_type]);
    toCreate.push([b, a, 'child']); // parent has child
  }

  // Cycle prevention for parent/child links
  const needsCycleCheck =
    relationship_type === 'child' || relationship_type === 'father' || relationship_type === 'mother';

  const parentChildPairs = [];
  if (relationship_type === 'child') parentChildPairs.push([a, b]); // parent=a child=b
  if (relationship_type === 'father' || relationship_type === 'mother') parentChildPairs.push([b, a]); // parent=b child=a

  const doCycleCheck = (cb) => {
    if (!needsCycleCheck) return cb(null);

    // Check each parent->child we will create
    const checkNext = (i) => {
      if (i >= parentChildPairs.length) return cb(null);

      const [parentId, childId] = parentChildPairs[i];
      wouldCreateCycle(parentId, childId, (err, isCycle) => {
        if (err) return cb(err);
        if (isCycle) return cb(new Error('This relationship would create a loop/cycle in the tree'));
        checkNext(i + 1);
      });
    };

    checkNext(0);
  };

  doCycleCheck((cycleErr) => {
    if (cycleErr) return res.status(400).json({ error: cycleErr.message });

    // Insert relationships without duplicates
    const created = [];

    const createNext = (i) => {
      if (i >= toCreate.length) {
        return res.json({ message: 'Relationship(s) saved', created });
      }

      const [p, r, t] = toCreate[i];

      relationshipExists(p, r, t, (err, exists) => {
        if (err) return res.status(500).json({ error: err.message });
        if (exists) {
          created.push({ person_id: p, related_person_id: r, relationship_type: t, status: 'skipped (exists)' });
          return createNext(i + 1);
        }

        db.run(
          `INSERT INTO relationships (person_id, related_person_id, relationship_type) VALUES (?, ?, ?)`,
          [p, r, t],
          function (err2) {
            if (err2) return res.status(500).json({ error: err2.message });
            created.push({ id: this.lastID, person_id: p, related_person_id: r, relationship_type: t, status: 'created' });
            createNext(i + 1);
          }
        );
      });
    };

    createNext(0);
  });
});

/* -------------------------
   Get relationships for a person
-------------------------- */
app.get('/persons/:id/relationships', (req, res) => {
  const id = Number(req.params.id);

  const sql = `
    SELECT
      r.id,
      r.person_id,
      r.related_person_id,
      r.relationship_type,
      p.full_name AS related_full_name
    FROM relationships r
    JOIN persons p ON p.id = r.related_person_id
    WHERE r.person_id = ?
    ORDER BY r.relationship_type, p.full_name
  `;

  db.all(sql, [id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

/* -------------------------
   GET ALL PERSONS
-------------------------- */
app.get("/persons", (req, res) => {
  db.all(
    `
    SELECT
      p.*,
      u.status AS user_status
    FROM persons p
    LEFT JOIN users u ON u.person_id = p.id
    ORDER BY p.id ASC
    `,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

/* -------------------------
   ADMIN UPDATE PERSON
   ✅ COALESCE protects photo if not provided
-------------------------- */
app.put("/persons/:id", (req, res) => {
  const id = Number(req.params.id);
  const {
    profile_photo, // optional
    full_name,
    preferred_name,
    gender,
    birth_date,
    is_zubairiyya,
    is_living,
    occupation,
    location,
    phone,
    email,
  } = req.body;

  const sql = `
    UPDATE persons
    SET 
        profile_photo = COALESCE(?, profile_photo),
        full_name = ?,
        preferred_name = ?,
        gender = ?,
        birth_date = ?,
        is_zubairiyya = ?,
        is_living = ?,
        occupation = ?,
        location = ?,
        phone = ?,
        email = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(
    sql,
    [
      profile_photo ?? null,
      full_name,
      preferred_name,
      gender,
      birth_date,
      is_zubairiyya ? 1 : 0,
      is_living ? 1 : 0,
      occupation,
      location,
      phone,
      email,
      id,
    ],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: "Person updated", changes: this.changes });
    }
  );
});

/* -------------------------
   ADMIN delete endpoint (safe)
-------------------------- */
app.delete('/persons/:id', (req, res) => {
  const id = Number(req.params.id);

  db.run(`DELETE FROM relationships WHERE person_id = ? OR related_person_id = ?`, [id, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });

    db.run(`DELETE FROM persons WHERE id = ?`, [id], function(err2) {
      if (err2) return res.status(500).json({ error: err2.message });
      res.json({ message: 'Person deleted', person_id: id });
    });
  });
});

/* -------------------------
   GET CHILDREN OF A PERSON
-------------------------- */
app.get('/persons/:id/children', (req, res) => {
  const { id } = req.params;

  const sql = `
    SELECT p.*
    FROM persons p
    JOIN relationships r
      ON r.related_person_id = p.id
    WHERE r.person_id = ?
      AND r.relationship_type = 'child'
  `;

  db.all(sql, [id], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(rows);
  });
});

// Create a child and link to a parent in ONE request
app.post('/persons/:parentId/children', (req, res) => {
  const { parentId } = req.params;
  const { full_name, preferred_name, gender, birth_date, is_zubairiyya } = req.body;

  // 1) Insert child person
  const insertChildSql = `
    INSERT INTO persons (full_name, preferred_name, gender, birth_date, is_zubairiyya, is_living)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(
    insertChildSql,
    [full_name, preferred_name, gender, birth_date, is_zubairiyya ? 1 : 0, 1],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });

      const childId = this.lastID;

      // 2) Link parent -> child
      const linkSql = `
        INSERT INTO relationships (person_id, related_person_id, relationship_type)
        VALUES (?, ?, 'child')
      `;

      db.run(linkSql, [Number(parentId), childId], function (err2) {
        if (err2) return res.status(500).json({ error: err2.message });

        res.json({
          message: 'Child created and linked',
          parent_id: Number(parentId),
          child_id: childId
        });
      });
    }
  );
});

// Build a nested family tree starting from an ancestorId
app.get('/tree/:ancestorId', (req, res) => {
  const ancestorId = Number(req.params.ancestorId);

  // helper: get one person
  const getPerson = (id, cb) => {
    db.get('SELECT * FROM persons WHERE id = ?', [id], (err, row) => {
      if (err) return cb(err);
      cb(null, row);
    });
  };

  // helper: get children ids
  const getChildren = (id, cb) => {
    const sql = `
      SELECT p.*
      FROM persons p
      JOIN relationships r ON r.related_person_id = p.id
      WHERE r.person_id = ? AND r.relationship_type = 'child'
      ORDER BY p.id ASC
    `;
    db.all(sql, [id], (err, rows) => {
      if (err) return cb(err);
      cb(null, rows);
    });
  };

  // recursive builder
  const buildNode = (id, cb) => {
    getPerson(id, (err, person) => {
      if (err) return cb(err);
      if (!person) return cb(null, null);

      getChildren(id, (err2, children) => {
        if (err2) return cb(err2);

        // If no children, return leaf
        if (!children || children.length === 0) {
          return cb(null, { ...person, children: [] });
        }

        // Build each child recursively
        let pending = children.length;
        const builtChildren = [];

        children.forEach((child) => {
          buildNode(child.id, (err3, childNode) => {
            if (err3) return cb(err3);

            builtChildren.push(childNode);
            pending--;

            if (pending === 0) {
              cb(null, { ...person, children: builtChildren });
            }
          });
        });
      });
    });
  };

  buildNode(ancestorId, (err, tree) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!tree) return res.status(404).json({ error: 'Ancestor not found' });
    res.json(tree);
  });
});

/* -------------------------
   ADMIN Add update endpoint
-------------------------- */
app.put("/persons/:id", (req, res) => {
  const id = Number(req.params.id);
  const {
    profile_photo,
    full_name,
    preferred_name,
    gender,
    birth_date,
    is_zubairiyya,
    is_living,
    occupation,
    location,
    phone,
    email,
  } = req.body;

  const sql = `
    UPDATE persons
    SET 
        profile_photo = ?,
        full_name = ?,
        preferred_name = ?,
        gender = ?,
        birth_date = ?,
        is_zubairiyya = ?,
        is_living = ?,
        occupation = ?,
        location = ?,
        phone = ?,
        email = ?,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `;

  db.run(
    sql,
    [
      profile_photo,
      full_name,
      preferred_name,
      gender,
      birth_date,
      is_zubairiyya ? 1 : 0,
      is_living ? 1 : 0,
      occupation,
      location,
      phone,
      email,
      id,
    ],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ message: "Person updated", changes: this.changes });
    }
  );
});

/*app.put('/persons/:id', (req, res) => {
  const id = Number(req.params.id);
  const fields = req.body;

  const allowed = [
    'profile_photo','full_name','preferred_name','maiden_name','bio','gender',
    'birth_date','death_date','is_living','is_zubairiyya','occupation','location',
    'phone','email'
  ];

  const keys = Object.keys(fields).filter(k => allowed.includes(k));
  if (keys.length === 0) return res.status(400).json({ error: 'No valid fields to update' });

  const setClause = keys.map(k => `${k} = ?`).join(', ');
  const values = keys.map(k => fields[k]);
  values.push(id);

  const sql = `
    UPDATE persons
    SET ${setClause}, updated_at = datetime('now')
    WHERE id = ?
  `;

  db.run(sql, values, function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ message: 'Person updated', updated: this.changes });
  });
});*/

/* -------------------------
   ADMIN delete endpoint (safe)
-------------------------- */
app.delete('/persons/:id', (req, res) => {
  const id = Number(req.params.id);

  db.run(`DELETE FROM relationships WHERE person_id = ? OR related_person_id = ?`, [id, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });

    db.run(`DELETE FROM persons WHERE id = ?`, [id], function(err2) {
      if (err2) return res.status(500).json({ error: err2.message });

      res.json({ message: 'Person deleted', person_id: id });
    });
  });
});

/* -------------------------
   ADMIN Delete one relationship row
-------------------------- */
app.delete("/relationships/:id", (req, res) => {
  const id = Number(req.params.id);

  db.get(`SELECT * FROM relationships WHERE id = ?`, [id], (err, rel) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rel) return res.status(404).json({ error: "Relationship not found" });

    const a = rel.person_id;
    const b = rel.related_person_id;
    const t = rel.relationship_type;

    // If it's spouse: delete spouse both ways
    if (t === "spouse") {
      db.run(
        `
        DELETE FROM relationships
        WHERE (person_id = ? AND related_person_id = ? AND relationship_type = 'spouse')
           OR (person_id = ? AND related_person_id = ? AND relationship_type = 'spouse')
        `,
        [a, b, b, a],
        function (e2) {
          if (e2) return res.status(500).json({ error: e2.message });
          return res.json({ message: "Spouse pair deleted", deleted_count: this.changes });
        }
      );
      return;
    }

    // If it's parent/child related: delete both directions (child + father/mother)
    // Two possibilities:
    // Parent->Child: child ; Child->Parent: father OR mother
    // OR the clicked row might be the father/mother row
    db.run(
      `
      DELETE FROM relationships
      WHERE
        (person_id = ? AND related_person_id = ? AND relationship_type = 'child')
        OR
        (person_id = ? AND related_person_id = ? AND relationship_type IN ('father','mother'))
        OR
        (person_id = ? AND related_person_id = ? AND relationship_type = 'child')
        OR
        (person_id = ? AND related_person_id = ? AND relationship_type IN ('father','mother'))
      `,
      [a, b, a, b, b, a, b, a],
      function (e2) {
        if (e2) return res.status(500).json({ error: e2.message });
        return res.json({ message: "Parent/child pair deleted", deleted_count: this.changes });
      }
    );
  });
});

/* -------------------------
   IMPORT CSV
-------------------------- */
// helpers
function toBoolInt(v, defaultVal = 0) {
  if (v === undefined || v === null || v === "") return defaultVal;
  const s = String(v).trim().toLowerCase();
  if (["1", "true", "yes", "y"].includes(s)) return 1;
  if (["0", "false", "no", "n"].includes(s)) return 0;
  return defaultVal;
}

function toNullIfEmpty(v) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function splitIds(v) {
  if (!v) return [];
  return String(v)
    .split(/[|,]/) // supports "3|7|9" or "3,7,9"
    .map((x) => x.trim())
    .filter(Boolean)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
}

// Create relationship + inverse (simple + safe)
function createRelationshipPair({ person_id, related_person_id, relationship_type, parent_role }, cb) {
  // prevent self
  if (person_id === related_person_id) return cb(null);

  // Determine inverse type
  // spouse <-> spouse
  // father/mother -> child and child -> father/mother
  // child (parent says child) -> inverse is father/mother depending on parent_role
  let a = relationship_type;
  let b = null;

  if (relationship_type === "spouse") {
    b = "spouse";
  } else if (relationship_type === "father") {
    b = "child";
  } else if (relationship_type === "mother") {
    b = "child";
  } else if (relationship_type === "child") {
    b = parent_role === "mother" ? "mother" : "father";
  } else {
    return cb(null); // unknown type, skip
  }

  // For father/mother, inverse child direction is opposite:
  // If A says "father" of B => B is "child" of A
  // If A says "child" of B => B is "father/mother" of A
  const insert = (pid, rid, type, done) => {
    db.get(
      `SELECT id FROM relationships WHERE person_id=? AND related_person_id=? AND relationship_type=?`,
      [pid, rid, type],
      (err, row) => {
        if (err) return done(err);
        if (row) return done(null); // already exists
        db.run(
          `INSERT INTO relationships (person_id, related_person_id, relationship_type) VALUES (?, ?, ?)`,
          [pid, rid, type],
          done
        );
      }
    );
  };

  // Apply both directions correctly
  if (relationship_type === "father" || relationship_type === "mother") {
    // A is father/mother of B
    insert(person_id, related_person_id, a, (err) => {
      if (err) return cb(err);
      insert(related_person_id, person_id, "child", cb);
    });
  } else if (relationship_type === "child") {
    // A is parent of B? No: A says B is child of A (A -> child -> B)
    insert(person_id, related_person_id, "child", (err) => {
      if (err) return cb(err);
      insert(related_person_id, person_id, b, cb);
    });
  } else if (relationship_type === "spouse") {
    insert(person_id, related_person_id, "spouse", (err) => {
      if (err) return cb(err);
      insert(related_person_id, person_id, "spouse", cb);
    });
  } else {
    cb(null);
  }
}

/**
 * CSV IMPORT
 * POST /import/csv
 * multipart/form-data with file field name: "file"
 */
app.post("/import/csv", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded. Use form-data field name: file" });

  const filePath = req.file.path;

  const records = [];
  fs.createReadStream(filePath)
    .pipe(parse({
  columns: true,
  skip_empty_lines: true,
  trim: true,
  relax_column_count: true
}))
    .on("data", (row) => records.push(row))
    .on("error", (err) => {
      fs.unlink(filePath, () => {});
      res.status(500).json({ error: "CSV parse error", details: err.message });
    })
    .on("end", () => {
      // Transaction so import is all-or-nothing
      db.serialize(() => {
        db.run("BEGIN TRANSACTION");

        const idMap = new Map(); // csv_id -> db_id (if csv id empty, we store by row index)
        let inserted = 0;
        let updated = 0;
        let relCreated = 0;
        let relSkipped = 0;

        const upsertPerson = (row, done) => {
          const csvId = toNullIfEmpty(row.id);
          const personId = csvId ? Number(csvId) : null;

          // fields (include any you want)
          const data = {
            profile_photo: toNullIfEmpty(row.profile_photo),
            full_name: toNullIfEmpty(row.full_name),
            preferred_name: toNullIfEmpty(row.preferred_name),
            maiden_name: toNullIfEmpty(row.maiden_name),
            bio: toNullIfEmpty(row.bio),
            gender: toNullIfEmpty(row.gender),
            birth_date: toNullIfEmpty(row.birth_date),
            death_date: toNullIfEmpty(row.death_date),
            is_living: toBoolInt(row.is_living, 1),
            is_zubairiyya: toBoolInt(row.is_zubairiyya, 0),
            occupation: toNullIfEmpty(row.occupation),
            location: toNullIfEmpty(row.location),
            phone: toNullIfEmpty(row.phone),
            email: toNullIfEmpty(row.email),
          };

          if (!data.full_name) {
            return done(new Error("full_name is required in CSV"));
          }

          // If id is provided and exists, update; else insert (with that id if possible)
          if (personId) {
            db.get(`SELECT id FROM persons WHERE id=?`, [personId], (err, existing) => {
              if (err) return done(err);

              if (existing) {
                const sql = `
                  UPDATE persons SET
                    profile_photo=?,
                    full_name=?,
                    preferred_name=?,
                    maiden_name=?,
                    bio=?,
                    gender=?,
                    birth_date=?,
                    death_date=?,
                    is_living=?,
                    is_zubairiyya=?,
                    occupation=?,
                    location=?,
                    phone=?,
                    email=?,
                    updated_at=CURRENT_TIMESTAMP
                  WHERE id=?
                `;
                db.run(
                  sql,
                  [
                    data.profile_photo,
                    data.full_name,
                    data.preferred_name,
                    data.maiden_name,
                    data.bio,
                    data.gender,
                    data.birth_date,
                    data.death_date,
                    data.is_living,
                    data.is_zubairiyya,
                    data.occupation,
                    data.location,
                    data.phone,
                    data.email,
                    personId,
                  ],
                  (err2) => {
                    if (err2) return done(err2);
                    updated++;
                    idMap.set(personId, personId);
                    done(null, personId);
                  }
                );
              } else {
                // Insert with explicit ID
                const sql = `
                  INSERT INTO persons (
                    id, profile_photo, full_name, preferred_name, maiden_name, bio,
                    gender, birth_date, death_date, is_living, is_zubairiyya,
                    occupation, location, phone, email
                  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                `;
                db.run(
                  sql,
                  [
                    personId,
                    data.profile_photo,
                    data.full_name,
                    data.preferred_name,
                    data.maiden_name,
                    data.bio,
                    data.gender,
                    data.birth_date,
                    data.death_date,
                    data.is_living,
                    data.is_zubairiyya,
                    data.occupation,
                    data.location,
                    data.phone,
                    data.email,
                  ],
                  (err2) => {
                    if (err2) return done(err2);
                    inserted++;
                    idMap.set(personId, personId);
                    done(null, personId);
                  }
                );
              }
            });
          } else {
            // Insert without explicit ID
            const sql = `
              INSERT INTO persons (
                profile_photo, full_name, preferred_name, maiden_name, bio,
                gender, birth_date, death_date, is_living, is_zubairiyya,
                occupation, location, phone, email
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `;
            db.run(
              sql,
              [
                data.profile_photo,
                data.full_name,
                data.preferred_name,
                data.maiden_name,
                data.bio,
                data.gender,
                data.birth_date,
                data.death_date,
                data.is_living,
                data.is_zubairiyya,
                data.occupation,
                data.location,
                data.phone,
                data.email,
              ],
              function (err2) {
                if (err2) return done(err2);
                inserted++;
                // We can’t map without CSV id, but we return db id
                done(null, this.lastID);
              }
            );
          }
        };

        const createRelsFromRow = (row, currentPersonId, done) => {
          const fatherId = Number(toNullIfEmpty(row.father_id) || 0) || null;
          const motherId = Number(toNullIfEmpty(row.mother_id) || 0) || null;
          const spouseIds = splitIds(row.spouse_ids);

          const tasks = [];

          if (fatherId) {
            tasks.push({ person_id: currentPersonId, related_person_id: fatherId, relationship_type: "father" });
          }
          if (motherId) {
            tasks.push({ person_id: currentPersonId, related_person_id: motherId, relationship_type: "mother" });
          }
          for (const sid of spouseIds) {
            tasks.push({ person_id: currentPersonId, related_person_id: sid, relationship_type: "spouse" });
          }

          let i = 0;
          const next = () => {
            if (i >= tasks.length) return done(null);

            const t = tasks[i++];
            // skip invalid / same
            if (!t.related_person_id || t.related_person_id === currentPersonId) {
              relSkipped++;
              return next();
            }

            createRelationshipPair(t, (err) => {
              if (err) return done(err);
              relCreated++;
              next();
            });
          };

          next();
        };

        // Process sequentially to keep callback code simple and safe
        let idx = 0;
        const processNextRow = () => {
          if (idx >= records.length) {
            db.run("COMMIT", () => {
              fs.unlink(filePath, () => {});
              res.json({
                message: "CSV import completed",
                rows: records.length,
                inserted,
                updated,
                relationships_attempted: relCreated + relSkipped,
                relationships_created: relCreated,
                relationships_skipped: relSkipped,
              });
            });
            return;
          }

          const row = records[idx++];
          upsertPerson(row, (err, personId) => {
            if (err) {
              db.run("ROLLBACK", () => {
                fs.unlink(filePath, () => {});
                res.status(400).json({ error: err.message, row });
              });
              return;
            }

            createRelsFromRow(row, personId, (err2) => {
              if (err2) {
                db.run("ROLLBACK", () => {
                  fs.unlink(filePath, () => {});
                  res.status(400).json({ error: err2.message, row });
                });
                return;
              }

              processNextRow();
            });
          });
        };

        processNextRow();
      });
    });
});


/*app.get('/seed', (req, res) => {
  const sql = `
    INSERT INTO persons (full_name, preferred_name, gender, is_zubairiyya, is_living)
    VALUES (?, ?, ?, ?, ?)
  `;

  db.run(sql, ['Liman Zubair', 'Zubair', 'male', 1, 0], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    res.json({
      message: 'Ancestor inserted (GET)',
      ancestor_id: this.lastID
    });
  });
});*/

/* -------------------------
   START SERVER
-------------------------- */
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
