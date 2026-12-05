'use strict';
// Проверка «ничего не потерялось»:
// JSON -> SQLite -> seed-SQL -> новая база -> JSON, затем сравнение с исходным JSON.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { importJson, exportJson } = require('./lib/engine');
const { newDb, dumpSeed, buildFromSql, SOURCE_JSON } = require('./lib/sql');

const src = JSON.parse(fs.readFileSync(process.argv[2] || SOURCE_JSON, 'utf8'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rk-verify-'));

const a = newDb(':memory:');
importJson(a, src);
dumpSeed(a, path.join(tmp, 'seed'));
const b = buildFromSql(path.join(tmp, 'b.db'), path.join(tmp, 'seed'));
const out = exportJson(b);

// строки с JSON внутри сравниваем как JSON, а не как текст (пробелы не важны)
function norm(v) {
  if (typeof v === 'string' && /^\s*[\[{]/.test(v)) { try { return norm(JSON.parse(v)); } catch { /* обычная строка */ } }
  if (Array.isArray(v)) return v.map(norm);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, norm(v[k])]));
  return v;
}
const diffs = [];
function cmp(x, y, p) {
  if (JSON.stringify(x) === JSON.stringify(y)) return;
  if (x && y && typeof x === 'object' && typeof y === 'object' && !Array.isArray(x)) {
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) cmp(x[k], y[k], p + '.' + k);
  } else diffs.push(`${p}: было ${JSON.stringify(x)?.slice(0, 80)} → стало ${JSON.stringify(y)?.slice(0, 80)}`);
}
let tables = 0, records = 0;
for (const t of Object.keys(src.tables)) {
  tables++; records += Object.keys(src.tables[t]).length;
  cmp(norm(src.tables[t]), norm(out.tables[t] || {}), t);
}
for (const k of ['format', 'v', 't', 'raw']) cmp(norm(src[k]), norm(out[k]), k);
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`Таблиц: ${tables}, записей: ${records}`);
if (diffs.length) { console.log(`РАСХОЖДЕНИЙ: ${diffs.length}`); diffs.slice(0, 40).forEach((d) => console.log(' ', d)); process.exit(1); }
console.log('OK: после JSON → SQL → seed → SQL → JSON данные совпадают с исходными полностью.');
