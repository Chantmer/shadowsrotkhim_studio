'use strict';
// Консольные команды: better-sqlite3 + общие функции из seed.js.
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const seed = require('./seed');

const ROOT = path.resolve(__dirname, '..', '..');
const SCHEMA = path.join(ROOT, 'db', 'schema.sql');
const SEED_DIR = path.join(ROOT, 'db', 'seed');
const SOURCE_JSON = path.join(ROOT, 'db', 'source', 'rotkhim_bz_all.json');

// пустая база по schema.sql
function newDb(file) {
  if (file !== ':memory:') { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.rmSync(file, { force: true }); }
  const db = new Database(file);
  db.exec(fs.readFileSync(SCHEMA, 'utf8'));
  return db;
}

// БД -> db/seed/NN_таблица.sql
const dumpSeed = (db, dir = SEED_DIR) => seed.dumpSeed(db, dir);

// schema.sql + seed/*.sql -> файл базы
function buildFromSql(file, seedDir = SEED_DIR) {
  if (file !== ':memory:') { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.rmSync(file, { force: true }); }
  const db = new Database(file);
  seed.loadSchemaAndSeed(db, SCHEMA, seedDir);
  return db;
}

module.exports = { ROOT, SCHEMA, SEED_DIR, SOURCE_JSON, newDb, dumpSeed, buildFromSql, lit: seed.lit };
