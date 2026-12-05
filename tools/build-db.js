'use strict';
// schema.sql + seed/*.sql -> build/rotkhim.db.  npm run db:build
const path = require('path');
const { ROOT, buildFromSql } = require('./lib/sql');
const out = path.join(ROOT, 'build', 'rotkhim.db');
const db = buildFromSql(out);
const n = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()
  .map((t) => [t.name, db.prepare(`SELECT COUNT(*) c FROM ${t.name}`).get().c]);
console.log('Собрано', out); console.log(Object.fromEntries(n));
