'use strict';
const { TABLES } = require('./spec');

const isObj = (v) => v !== null && typeof v === 'object';
const toText = (v) => (v === undefined || v === null ? null : isObj(v) ? JSON.stringify(v) : v);

function insert(db, table, row) {
  const cols = Object.keys(row);
  db.prepare(`INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`)
    .run(cols.map((c) => toText(row[c])));
}

function sourcesOf(spec) {
  return spec.sources || [{ jsonName: spec.jsonName }];
}

// ------------------------------------------------------------------ ИМПОРТ
function importJson(db, bz) {
  const T = bz.tables;
  const report = { counts: {}, misc: {} };

  const run = db.transaction(() => {
    insert(db, 'meta', { key: 'schema_version', value: '1' });
    insert(db, 'meta', { key: 'source_format', value: bz.format });
    insert(db, 'meta', { key: 'source_v', value: String(bz.v) });
    insert(db, 'meta', { key: 'source_t', value: String(bz.t) });
    insert(db, 'meta', { key: 'source_raw', value: JSON.stringify(bz.raw || {}) });

    // квесты: в БЗ это только строка-название в scenes.q и rewards.quest
    const quests = new Map();
    const addQuest = (name) => {
      if (!name || quests.has(name)) return;
      quests.set(name, 'q' + String(quests.size + 1).padStart(2, '0'));
    };
    Object.values(T.scenes || {}).forEach((s) => addQuest(s.q));
    Object.values(T.rewards || {}).forEach((r) => addQuest(r.quest));
    let ord = 0;
    for (const [name, id] of quests) insert(db, 'quests', { id, name, ord: ++ord });
    report.counts.quests = quests.size;

    for (const spec of TABLES) {
      let n = 0;
      for (const src of sourcesOf(spec)) {
        const table = T[src.jsonName] || {};
        for (const [id, rec] of Object.entries(table)) {
          const row = { id };
          if (src.kind) row.kind = src.kind;
          const misc = {};
          const handled = new Set();

          for (const [f, col] of Object.entries(spec.map || {})) {
            if (rec[f] !== undefined) { row[col] = rec[f]; handled.add(f); }
          }
          for (const [f, col] of Object.entries(spec.json || {})) {
            if (rec[f] !== undefined) { row[col] = JSON.stringify(JSON.parse(rec[f])); handled.add(f); }
          }
          if (spec.questField) {
            handled.add(spec.questField);
            const q = rec[spec.questField];
            row.quest_id = q ? quests.get(q) : null;
          }
          const childRows = [];
          for (const ch of spec.children || []) {
            if (rec[ch.field] === undefined) continue;
            handled.add(ch.field);
            JSON.parse(rec[ch.field]).forEach((el, i) => {
              childRows.push([ch.table, { [ch.parentCol]: id, [ch.posCol]: i, ...ch.toRow(el) }]);
            });
          }
          for (const ch of spec.mapChildren || []) {
            if (rec[ch.field] === undefined) continue;
            handled.add(ch.field);
            for (const [k, v] of Object.entries(JSON.parse(rec[ch.field]))) {
              childRows.push([ch.table, { [ch.parentCol]: id, [ch.keyCol]: k, [ch.valCol]: v }]);
            }
          }
          for (const [f, v] of Object.entries(rec)) if (!handled.has(f)) misc[f] = v;
          if (Object.keys(misc).length) {
            if (!spec.miscCol) throw new Error(`${spec.table}/${id}: неописанные поля ${Object.keys(misc)}`);
            row[spec.miscCol] = JSON.stringify(misc);
            for (const f of Object.keys(misc)) {
              const key = `${spec.table}.${spec.miscCol}`;
              (report.misc[key] = report.misc[key] || new Set()).add(f);
            }
          }
          insert(db, spec.table, row);
          for (const [t, r] of childRows) insert(db, t, r);
          n++;
        }
      }
      report.counts[spec.table] = n;
    }
  });
  run();
  return report;
}

// ----------------------------------------------------------------- ЭКСПОРТ
const meta = (db, k) => (db.prepare('SELECT value FROM meta WHERE key=?').get(k) || {}).value;

function exportJson(db) {
  const out = {
    format: meta(db, 'source_format'), v: Number(meta(db, 'source_v')), t: Number(meta(db, 'source_t')),
    tables: {}, raw: JSON.parse(meta(db, 'source_raw') || '{}'),
  };
  const quests = new Map(db.prepare('SELECT id,name FROM quests').all().map((q) => [q.id, q.name]));

  for (const spec of TABLES) {
    const maps = Object.entries(spec.map || {});
    const jsons = Object.entries(spec.json || {});
    for (const src of sourcesOf(spec)) {
      const target = (out.tables[src.jsonName] = {});
      const rows = src.kind
        ? db.prepare(`SELECT * FROM ${spec.table} WHERE kind=? ORDER BY rowid`).all(src.kind)
        : db.prepare(`SELECT * FROM ${spec.table} ORDER BY rowid`).all();
      for (const r of rows) {
        const rec = {};
        for (const [f, col] of maps) if (r[col] !== null && r[col] !== undefined) rec[f] = r[col];
        for (const [f, col] of jsons) if (r[col] !== null && r[col] !== undefined) rec[f] = r[col]; // уже JSON-текст
        if (spec.questField) rec[spec.questField] = r.quest_id ? quests.get(r.quest_id) : '';
        for (const ch of spec.children || []) {
          const kids = db.prepare(`SELECT * FROM ${ch.table} WHERE ${ch.parentCol}=? ORDER BY ${ch.posCol}`).all(r.id);
          if (kids.length) rec[ch.field] = JSON.stringify(kids.map(ch.fromRow));
        }
        for (const ch of spec.mapChildren || []) {
          const kids = db.prepare(`SELECT * FROM ${ch.table} WHERE ${ch.parentCol}=? ORDER BY rowid`).all(r.id);
          if (kids.length) rec[ch.field] = JSON.stringify(Object.fromEntries(kids.map((k) => [k[ch.keyCol], k[ch.valCol]])));
        }
        if (spec.miscCol && r[spec.miscCol]) Object.assign(rec, JSON.parse(r[spec.miscCol]));
        target[r.id] = rec;
      }
    }
  }
  return out;
}

module.exports = { importJson, exportJson, insert };
