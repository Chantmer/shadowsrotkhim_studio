'use strict';
// База -> JSON в формате БЗ.  npm run db:export [файл.json]
const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { ROOT } = require('./lib/sql');
const { exportJson } = require('./lib/engine');
const db = new Database(path.join(ROOT, 'build', 'rotkhim.db'), { readonly: true });
const out = process.argv[2] || path.join(ROOT, 'build', 'rotkhim_bz_export.json');
fs.writeFileSync(out, JSON.stringify(exportJson(db)));
console.log('Записано', out);
