'use strict';
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { SEED_ORDER } = require('./spec');

const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA = path.join(ROOT, 'db', 'schema.sql');
const SEED_DIR = path.join(ROOT, 'db', 'seed');
const SOURCE_JSON = path.join(ROOT, 'db', 'source', 'rotkhim_bz_all.json');

function lit(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'bigint') return String(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}

// пустая база по schema.sql
function newDb(file) {
  if (file !== ':memory:') { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.rmSync(file, { force: true }); }
  const db = new Database(file);
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));
  return db;
}

// БД -> db/seed/NN_таблица.sql
function dumpSeed(db, dir = SEED_DIR) {
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.sql')) fs.rmSync(path.join(dir, f));
  let files = 0, rowsTotal = 0;
  SEED_ORDER.forEach((table, i) => {
    const rows = db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();
    if (!rows.length) return;
    const cols = Object.keys(rows[0]);
    const lines = [`-- ${table}: ${rows.length} записей (файл создан автоматически: npm run db:dump)`];
    for (const r of rows) lines.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => lit(r[c])).join(', ')});`);
    fs.writeFileSync(path.join(dir, String(i + 1).padStart(2, '0') + '_' + table + '.sql'), lines.join('\n') + '\n');
    files++; rowsTotal += rows.length;
  });
  return { files, rows: rowsTotal };
}

// schema.sql + seed/*.sql -> файл базы
function buildFromSql(file, seedDir = SEED_DIR) {
  const db = newDb(file);
  const files = fs.readdirSync(seedDir).filter((f) => f.endsWith('.sql')).sort();
  db.exec('BEGIN');
  for (const f of files) db.exec(fs.readFileSync(path.join(seedDir, f), 'utf8'));
  db.exec('COMMIT');
  return db;
}

module.exports = { ROOT, SCHEMA, SEED_DIR, SOURCE_JSON, newDb, dumpSeed, buildFromSql };
