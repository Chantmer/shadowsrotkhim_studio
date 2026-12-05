'use strict';
// Собранная база -> seed-SQL (после правок через Studio).  npm run db:dump
const Database = require('better-sqlite3');
const path = require('path');
const { ROOT, dumpSeed } = require('./lib/sql');
const file = process.argv[2] || path.join(ROOT, 'build', 'rotkhim.db');
const d = dumpSeed(new Database(file, { readonly: true }));
console.log(`Записано ${d.files} seed-файлов (${d.rows} строк)`);
