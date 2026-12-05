'use strict';
// Отчёт о «висячих» ссылках: id, на которые ссылаются, но которых нет в таблицах.  npm run db:check
const path = require('path');
const Database = require('better-sqlite3');
const { ROOT } = require('./lib/sql');
const { runChecks } = require('./lib/checks');
const db = new Database(process.argv[2] || path.join(ROOT, 'build', 'rotkhim.db'), { readonly: true });

let bad = 0;
for (const { label, missing } of runChecks(db)) {
  console.log(`${missing.length ? '✗' : '✓'} ${label}${missing.length ? `: нет в таблице ${missing.length} шт.` : ''}`);
  for (const { id, usedIn } of missing.slice(0, 8)) console.log(`     ${id}   (используется в: ${usedIn.slice(0, 3).join(', ')}${usedIn.length > 3 ? '…' : ''})`);
  if (missing.length > 8) console.log(`     … и ещё ${missing.length - 8}`);
  bad += missing.length;
}
console.log(bad ? `\nВсего битых ссылок: ${bad}` : '\nБитых ссылок нет');
