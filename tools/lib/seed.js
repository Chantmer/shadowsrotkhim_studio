'use strict';
// Работа с seed-SQL без привязки к драйверу SQLite.
// Подходит и better-sqlite3 (консольные команды), и node:sqlite (Studio на Electron):
// от базы нужны только db.exec() и db.prepare(sql).all().
const fs = require('fs');
const path = require('path');
const { SEED_ORDER } = require('./spec');

function lit(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'bigint') return String(v);
  return "'" + String(v).replace(/'/g, "''") + "'";
}

// БД -> dir/NN_таблица.sql
function dumpSeed(db, dir) {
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

// schema.sql + seed/*.sql в уже открытую пустую базу
function loadSchemaAndSeed(db, schemaFile, seedDir) {
  db.exec(fs.readFileSync(schemaFile, 'utf8'));
  const files = fs.readdirSync(seedDir).filter((f) => f.endsWith('.sql')).sort();
  db.exec('BEGIN');
  try {
    for (const f of files) db.exec(fs.readFileSync(path.join(seedDir, f), 'utf8'));
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return files.length;
}

module.exports = { lit, dumpSeed, loadSchemaAndSeed };
