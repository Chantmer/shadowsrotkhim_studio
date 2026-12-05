'use strict';
// Разовая миграция: БЗ (JSON) -> SQLite -> seed-SQL.  npm run db:import
const fs = require('fs');
const { importJson } = require('./lib/engine');
const { newDb, dumpSeed, SOURCE_JSON } = require('./lib/sql');

const args = process.argv.slice(2);
const force = args.includes('--force');
const src = args.find((a) => !a.startsWith('--')) || SOURCE_JSON;
const path = require('path');
const { SEED_DIR } = require('./lib/sql');
if (!force && fs.existsSync(path.join(SEED_DIR)) && fs.readdirSync(SEED_DIR).some((f) => /scene_choices|balance_/.test(f))) {
  console.error('В db/seed уже есть граф квестов и/или данные баланса, импорт JSON их сотрёт.');
  console.error('Если это точно нужно: npm run db:import -- --force');
  process.exit(1);
}
const bz = JSON.parse(fs.readFileSync(src, 'utf8'));
const db = newDb(':memory:');
const rep = importJson(db, bz);
console.log('Импортировано:', rep.counts);
for (const [k, v] of Object.entries(rep.misc)) console.log(`  в ${k} попали поля без своей колонки:`, [...v].join(', '));
const d = dumpSeed(db);
console.log(`Записано ${d.files} seed-файлов (${d.rows} строк) в db/seed/`);
