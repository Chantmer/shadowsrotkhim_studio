'use strict';
// Разовая миграция: БЗ (JSON) -> SQLite -> seed-SQL.  npm run db:import
const fs = require('fs');
const { importJson } = require('./lib/engine');
const { newDb, dumpSeed, SOURCE_JSON } = require('./lib/sql');

const src = process.argv[2] || SOURCE_JSON;
const bz = JSON.parse(fs.readFileSync(src, 'utf8'));
const db = newDb(':memory:');
const rep = importJson(db, bz);
console.log('Импортировано:', rep.counts);
for (const [k, v] of Object.entries(rep.misc)) console.log(`  в ${k} попали поля без своей колонки:`, [...v].join(', '));
const d = dumpSeed(db);
console.log(`Записано ${d.files} seed-файлов (${d.rows} строк) в db/seed/`);
