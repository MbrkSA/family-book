import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/* Resolve __dirname in ES modules */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* Database file path */
const dbPath = path.join(__dirname, 'family.db');

/* Open database */
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Failed to connect to database:', err.message);
    return;
  }
  console.log('✅ Connected to SQLite database');
});

/* Run schema.sql automatically */
const schemaPath = path.join(__dirname, 'schema.sql');
const schema = fs.readFileSync(schemaPath, 'utf8');

db.exec(schema, (err) => {
  if (err) {
    console.error('❌ Failed to run schema:', err.message);
  } else {
    console.log('✅ Database schema ready (persons, relationships)');
  }
});

export default db;
