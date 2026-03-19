-- PERSONS TABLE
CREATE TABLE IF NOT EXISTS persons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_photo TEXT,
  full_name TEXT NOT NULL,
  preferred_name TEXT,
  maiden_name TEXT,
  bio TEXT,
  gender TEXT CHECK(gender IN ('male', 'female')),
  birth_date TEXT,
  death_date TEXT,
  is_living INTEGER DEFAULT 1,
  is_zubairiyya INTEGER DEFAULT 1,
  occupation TEXT,
  location TEXT,
  phone TEXT,
  email TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

-- RELATIONSHIPS TABLE
CREATE TABLE IF NOT EXISTS relationships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL,
  related_person_id INTEGER NOT NULL,
  relationship_type TEXT NOT NULL CHECK(
    relationship_type IN ('father', 'mother', 'spouse', 'child')
  ),
  start_date TEXT,
  end_date TEXT,
  FOREIGN KEY (person_id) REFERENCES persons(id),
  FOREIGN KEY (related_person_id) REFERENCES persons(id)
);

-- Users linked to Persons (one-to-one)
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL UNIQUE,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'invited', -- invited | active | deactivated
  invited_at TEXT,
  activated_at TEXT,
  deactivated_at TEXT,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (person_id) REFERENCES persons(id) ON DELETE CASCADE
);

-- OPTIONAL INDEXES (faster lookups)
CREATE INDEX IF NOT EXISTS idx_users_person_id ON users(person_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_relationships_person ON relationships(person_id);
CREATE INDEX IF NOT EXISTS idx_relationships_related ON relationships(related_person_id);
CREATE INDEX IF NOT EXISTS idx_relationships_type ON relationships(relationship_type);
CREATE UNIQUE INDEX IF NOT EXISTS rel_unique
ON relationships(person_id, related_person_id, relationship_type);
