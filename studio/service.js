'use strict';
// Работа с базой для Studio (главный процесс Electron).
// Драйвер — встроенный node:sqlite: нативных модулей нет, exe собирается без пересборки.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { dumpSeed, loadSchemaAndSeed } = require('../tools/lib/seed');
const { SEED_ORDER } = require('../tools/lib/spec');
const { REFS, runChecks } = require('../tools/lib/checks');

const plain = (r) => (r ? { ...r } : r);
const all = (db, sql, ...a) => db.prepare(sql).all(...a).map(plain);
const get = (db, sql, ...a) => plain(db.prepare(sql).get(...a));

// Колонки, в которых лежит JSON-текст.
const JSON_COLS = new Set(['res', 'use', 'extra', 'misc', 'gear', 'inv', 'forage', 'hunt', 'data']);

class Studio {
  constructor(root) {
    this.root = root;
    this.schema = path.join(root, 'db', 'schema.sql');
    this.seedDir = path.join(root, 'db', 'seed');
    this.dbFile = path.join(root, 'build', 'rotkhim.db');
    this.db = null;
  }

  // ---------------------------------------------------------------- база
  open() {
    if (!fs.existsSync(this.schema)) throw new Error('В папке нет db/schema.sql: это не проект Studio');
    if (!fs.existsSync(this.dbFile)) this.rebuild();
    else { this.db = new DatabaseSync(this.dbFile); this.prepare(); }
    return this.info();
  }

  prepare() {
    this.db.exec('PRAGMA foreign_keys = ON');
    // Журнал правок Studio: не входит в seed, живёт только в рабочей базе.
    this.db.exec(`CREATE TABLE IF NOT EXISTS studio_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, tbl TEXT NOT NULL, row_key TEXT NOT NULL,
      action TEXT NOT NULL, before TEXT, after TEXT, dumped INTEGER DEFAULT 0)`);
  }

  // Пересобрать рабочую базу из schema.sql + seed (несохранённые в seed правки пропадут).
  rebuild() {
    if (this.db) { this.db.close(); this.db = null; }
    fs.mkdirSync(path.dirname(this.dbFile), { recursive: true });
    for (const f of [this.dbFile, this.dbFile + '-journal', this.dbFile + '-wal']) fs.rmSync(f, { force: true });
    this.db = new DatabaseSync(this.dbFile);
    loadSchemaAndSeed(this.db, this.schema, this.seedDir);
    this.prepare();
    return this.info();
  }

  // Записать рабочую базу в db/seed/*.sql (это и коммитится в git).
  writeSeed() {
    const r = dumpSeed(this.db, this.seedDir);
    this.db.exec('UPDATE studio_log SET dumped=1 WHERE dumped=0');
    return { ...r, ...this.info() };
  }

  info() {
    const pending = get(this.db, 'SELECT COUNT(*) n FROM studio_log WHERE dumped=0').n;
    return { root: this.root, dbFile: this.dbFile, pending };
  }

  tx(fn) {
    this.db.exec('BEGIN');
    this.db.exec('PRAGMA defer_foreign_keys = ON'); // FK проверяются на COMMIT: можно переименовывать id
    try { const r = fn(); this.db.exec('COMMIT'); return r; } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  log(tbl, key, action, before, after) {
    this.db.prepare('INSERT INTO studio_log (ts, tbl, row_key, action, before, after) VALUES (?,?,?,?,?,?)')
      .run(new Date().toISOString(), tbl, JSON.stringify(key), action, before ? JSON.stringify(before) : null, after ? JSON.stringify(after) : null);
  }

  // ------------------------------------------------------------- описание
  tableNames() {
    const have = new Set(all(this.db, "SELECT name FROM sqlite_master WHERE type='table'").map((t) => t.name));
    return SEED_ORDER.filter((t) => have.has(t));
  }

  tableMeta(t) {
    const cols = all(this.db, `PRAGMA table_info(${t})`).map((c) => ({
      name: c.name, type: c.type, pk: c.pk, notnull: !!c.notnull, json: JSON_COLS.has(c.name), ref: (REFS[t] || {})[c.name] || null,
    }));
    const fks = all(this.db, `PRAGMA foreign_key_list(${t})`).map((f) => ({ table: f.table, from: f.from, to: f.to || 'id' }));
    const pk = cols.filter((c) => c.pk).sort((a, b) => a.pk - b.pk).map((c) => c.name);
    return { name: t, cols, pk, fks, count: get(this.db, `SELECT COUNT(*) n FROM ${t}`).n };
  }

  schemaInfo() {
    const tables = this.tableNames().map((t) => this.tableMeta(t));
    // дочерние таблицы: у которых есть FK c ON DELETE CASCADE на родителя
    for (const t of tables) {
      t.children = tables.filter((c) => c.name !== t.name && c.fks.some((f) => f.table === t.name))
        .map((c) => ({ table: c.name, col: c.fks.find((f) => f.table === t.name).from }));
    }
    return tables;
  }

  // --------------------------------------------------------------- строки
  assertTable(t) { if (!this.tableNames().includes(t)) throw new Error('Нет таблицы ' + t); }

  rows(t, where) {
    this.assertTable(t);
    if (where) {
      const cols = Object.keys(where);
      return all(this.db, `SELECT * FROM ${t} WHERE ${cols.map((c) => c + '=?').join(' AND ')} ORDER BY rowid`, ...cols.map((c) => where[c]));
    }
    return all(this.db, `SELECT * FROM ${t} ORDER BY rowid`);
  }

  keyWhere(meta, key) {
    return { sql: meta.pk.map((c) => c + '=?').join(' AND '), args: meta.pk.map((c) => key[c]) };
  }

  normRow(meta, row) {
    const out = {};
    for (const c of meta.cols) {
      if (!(c.name in row)) continue;
      let v = row[c.name];
      if (v === '' || v === undefined) v = null;
      if (v !== null && c.json) {
        try { v = JSON.stringify(typeof v === 'string' ? JSON.parse(v) : v); } catch { throw new Error(`Поле ${c.name}: это не JSON`); }
      }
      if (v !== null && /INT/i.test(c.type)) {
        const n = Number(v); if (!Number.isFinite(n)) throw new Error(`Поле ${c.name}: нужно число`); v = Math.trunc(n);
      }
      if (v !== null && /REAL/i.test(c.type)) {
        const n = Number(v); if (!Number.isFinite(n)) throw new Error(`Поле ${c.name}: нужно число`); v = n;
      }
      if (typeof v === 'boolean') v = v ? 1 : 0;
      out[c.name] = v;
    }
    return out;
  }

  // key: старый ключ (null — новая запись). Возвращает сохранённую строку.
  saveRow(t, key, row) {
    this.assertTable(t);
    const meta = this.tableMeta(t);
    const data = this.normRow(meta, row);
    for (const k of meta.pk) {
      if (key && !(k in data)) data[k] = key[k]; // частичная правка: ключ остаётся прежним
      if (data[k] === null || data[k] === undefined) throw new Error(`Не заполнено ключевое поле ${k}`);
    }
    return this.tx(() => {
      let before = null;
      if (key) {
        const w = this.keyWhere(meta, key);
        before = get(this.db, `SELECT * FROM ${t} WHERE ${w.sql}`, ...w.args);
        if (!before) throw new Error('Запись не найдена: её удалили?');
        const cols = Object.keys(data);
        this.db.prepare(`UPDATE ${t} SET ${cols.map((c) => c + '=?').join(',')} WHERE ${w.sql}`).run(...cols.map((c) => data[c]), ...w.args);
        // переименование id: ведём за собой дочерние строки
        if (meta.pk.length === 1 && key[meta.pk[0]] !== data[meta.pk[0]]) this.renameRefs(t, key[meta.pk[0]], data[meta.pk[0]]);
      } else {
        const w = this.keyWhere(meta, data);
        if (get(this.db, `SELECT 1 x FROM ${t} WHERE ${w.sql}`, ...w.args)) throw new Error('Запись с таким ключом уже есть');
        const cols = Object.keys(data);
        this.db.prepare(`INSERT INTO ${t} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => data[c]));
      }
      const nk = Object.fromEntries(meta.pk.map((c) => [c, data[c]]));
      const w2 = this.keyWhere(meta, nk);
      const after = get(this.db, `SELECT * FROM ${t} WHERE ${w2.sql}`, ...w2.args);
      this.log(t, nk, key ? 'update' : 'insert', before, after);
      return after;
    });
  }

  // Переименование id: обновить все ссылки (по REFS и FK), чтобы ничего не повисло.
  renameRefs(t, from, to) {
    for (const [tbl, cols] of Object.entries(REFS)) {
      for (const [col, target] of Object.entries(cols)) {
        if (target === t) this.db.prepare(`UPDATE ${tbl} SET ${col}=? WHERE ${col}=?`).run(to, from);
      }
    }
    this.db.prepare('UPDATE balance_overrides SET entity_id=? WHERE entity=? AND entity_id=?').run(to, t, from);
  }

  deleteRow(t, key) {
    this.assertTable(t);
    const meta = this.tableMeta(t);
    return this.tx(() => {
      const w = this.keyWhere(meta, key);
      const before = get(this.db, `SELECT * FROM ${t} WHERE ${w.sql}`, ...w.args);
      if (!before) return false;
      this.db.prepare(`DELETE FROM ${t} WHERE ${w.sql}`).run(...w.args);
      this.log(t, key, 'delete', before, null);
      return true;
    });
  }

  // Где используется запись: все ссылки на t.id
  usages(t, id) {
    const out = [];
    for (const [tbl, cols] of Object.entries(REFS)) {
      for (const [col, target] of Object.entries(cols)) {
        if (target !== t) continue;
        const rows = all(this.db, `SELECT * FROM ${tbl} WHERE ${col}=? LIMIT 50`, id);
        for (const r of rows) out.push({ table: tbl, col, row: r });
      }
    }
    return out;
  }

  checks() { return runChecks(this.db); }

  journal(limit = 200) {
    return all(this.db, 'SELECT * FROM studio_log ORDER BY id DESC LIMIT ?', limit);
  }

  // Откатить одну правку из журнала (вернуть строку «как было»).
  undo(logId) {
    const e = get(this.db, 'SELECT * FROM studio_log WHERE id=?', logId);
    if (!e) throw new Error('Нет такой записи журнала');
    const meta = this.tableMeta(e.tbl);
    const before = e.before ? JSON.parse(e.before) : null;
    const after = e.after ? JSON.parse(e.after) : null;
    return this.tx(() => {
      if (after) { const w = this.keyWhere(meta, after); this.db.prepare(`DELETE FROM ${e.tbl} WHERE ${w.sql}`).run(...w.args); }
      if (before) {
        const cols = Object.keys(before);
        this.db.prepare(`INSERT OR REPLACE INTO ${e.tbl} (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((c) => before[c]));
      }
      this.log(e.tbl, JSON.parse(e.row_key), 'undo#' + e.id, after, before);
      return true;
    });
  }

  // ------------------------------------------------------------- квесты
  quests() {
    const db = this.db;
    return {
      sections: all(db, 'SELECT * FROM quest_sections ORDER BY ord'),
      roots: all(db, 'SELECT * FROM quest_section_roots ORDER BY section_id, pos'),
      scenes: all(db, 'SELECT id, quest_id, title, loc, text, chap, nxt, fnt, fnti, section, is_new, pos_x, pos_y FROM scenes ORDER BY rowid'),
      choices: all(db, 'SELECT * FROM scene_choices ORDER BY scene_id, pos'),
      combats: all(db, 'SELECT * FROM scene_combats'),
      foes: all(db, 'SELECT * FROM scene_combat_foes ORDER BY scene_id, pos'),
      enemies: all(db, 'SELECT id, name FROM enemies ORDER BY id'),
      locations: all(db, 'SELECT id, name FROM locations ORDER BY rowid'),
      skills: all(db, 'SELECT name FROM check_skills ORDER BY ord').map((r) => r.name),
      quests: all(db, 'SELECT * FROM quests ORDER BY ord'),
    };
  }

  // Сохранить сцену целиком: поля, выборы, бой.
  saveScene(s) {
    const db = this.db;
    if (!s || !s.id) throw new Error('Нет id сцены');
    return this.tx(() => {
      const snap = (id) => ({
        scene: get(db, 'SELECT * FROM scenes WHERE id=?', id),
        choices: all(db, 'SELECT * FROM scene_choices WHERE scene_id=? ORDER BY pos', id),
        combat: get(db, 'SELECT * FROM scene_combats WHERE scene_id=?', id),
        foes: all(db, 'SELECT * FROM scene_combat_foes WHERE scene_id=? ORDER BY pos', id),
      });
      const before = snap(s.id);
      const f = {
        title: s.title || null, loc: s.loc || null, text: s.text ?? '', chap: s.chap ?? null, nxt: s.nxt || null,
        section: s.section || null, is_new: s.is_new ? 1 : null, quest_id: s.quest_id || null,
      };
      if (before.scene) {
        db.prepare('UPDATE scenes SET title=?, loc=?, text=?, chap=?, nxt=?, section=?, is_new=?, quest_id=? WHERE id=?')
          .run(f.title, f.loc, f.text, f.chap, f.nxt, f.section, f.is_new, f.quest_id, s.id);
      } else {
        db.prepare('INSERT INTO scenes (id, title, loc, text, chap, nxt, section, is_new, quest_id) VALUES (?,?,?,?,?,?,?,?,?)')
          .run(s.id, f.title, f.loc, f.text, f.chap, f.nxt, f.section, 1, f.quest_id);
      }
      db.prepare('DELETE FROM scene_choices WHERE scene_id=?').run(s.id);
      (s.choices || []).forEach((c, pos) => {
        const ck = c.ck_skill ? c : {};
        db.prepare(`INSERT INTO scene_choices (scene_id, pos, text, go, ck_skill, ck_dc, ck_ok, ck_fail, cost, once, has_cond, has_act)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(s.id, pos, c.text || '', c.ck_skill ? null : (c.go || null),
          ck.ck_skill || null, ck.ck_skill ? Number(ck.ck_dc) || 10 : null, ck.ck_ok || null, ck.ck_fail || null,
          Number(c.cost) || null, c.once ? 1 : null, c.has_cond ? 1 : null, c.has_act ? 1 : null);
      });
      db.prepare('DELETE FROM scene_combats WHERE scene_id=?').run(s.id);
      if (s.combat) {
        const c = s.combat;
        db.prepare('INSERT INTO scene_combats (scene_id, win, lose, flee, spare) VALUES (?,?,?,?,?)')
          .run(s.id, c.win || null, c.lose || null, c.flee || null, c.spare || null);
        (c.foes || []).filter(Boolean).forEach((e, pos) => db.prepare('INSERT INTO scene_combat_foes (scene_id, pos, enemy_id) VALUES (?,?,?)').run(s.id, pos, e));
      }
      this.log('scenes', { id: s.id }, before.scene ? 'scene' : 'scene-new', before, snap(s.id));
      return true;
    });
  }

  deleteScene(id) {
    return this.tx(() => {
      const s = get(this.db, 'SELECT * FROM scenes WHERE id=?', id);
      if (!s) return false;
      if (!s.is_new) throw new Error('Удалять можно только сцены, созданные в Studio. Сцену игры можно отвязать, убрав ведущие в неё переходы.');
      this.db.prepare('DELETE FROM scenes WHERE id=?').run(id);
      this.log('scenes', { id }, 'delete', s, null);
      return true;
    });
  }

  setScenePos(id, x, y) {
    this.db.prepare('UPDATE scenes SET pos_x=?, pos_y=? WHERE id=?').run(x, y, id);
    return true;
  }

  resetLayout(ids) {
    const st = this.db.prepare('UPDATE scenes SET pos_x=NULL, pos_y=NULL WHERE id=?');
    this.tx(() => ids.forEach((i) => st.run(i)));
    return true;
  }

  // -------------------------------------------------------------- баланс
  balance() {
    return {
      packs: all(this.db, 'SELECT * FROM balance_packs ORDER BY created'),
      overrides: all(this.db, 'SELECT * FROM balance_overrides'),
    };
  }

  createPack(name) {
    const id = 'p' + Date.now().toString(36);
    this.db.prepare('INSERT INTO balance_packs (id, name, created) VALUES (?,?,?)').run(id, name || 'Новый пакет', new Date().toISOString());
    this.log('balance_packs', { id }, 'insert', null, { id, name });
    return id;
  }

  renamePack(id, name) { this.db.prepare('UPDATE balance_packs SET name=? WHERE id=?').run(name, id); return true; }

  deletePack(id) {
    this.db.prepare('DELETE FROM balance_packs WHERE id=?').run(id);
    this.log('balance_packs', { id }, 'delete', { id }, null);
    return true;
  }

  // value === null -> убрать переопределение
  setOverride(pack, entity, entityId, field, value) {
    this.assertTable(entity);
    if (value === null || value === undefined || value === '') {
      this.db.prepare('DELETE FROM balance_overrides WHERE pack_id=? AND entity=? AND entity_id=? AND field=?').run(pack, entity, entityId, field);
    } else {
      this.db.prepare('INSERT OR REPLACE INTO balance_overrides (pack_id, entity, entity_id, field, value) VALUES (?,?,?,?,?)')
        .run(pack, entity, entityId, field, JSON.stringify(value));
    }
    this.log('balance_overrides', { pack, entity, entityId, field }, 'set', null, { value });
    return true;
  }

  // Перенести пакет в базовые данные (и удалить его).
  applyPack(pack) {
    const ov = all(this.db, 'SELECT * FROM balance_overrides WHERE pack_id=?', pack);
    return this.tx(() => {
      for (const o of ov) {
        const before = get(this.db, `SELECT * FROM ${o.entity} WHERE id=?`, o.entity_id);
        if (!before || !(o.field in before)) continue;
        this.db.prepare(`UPDATE ${o.entity} SET ${o.field}=? WHERE id=?`).run(JSON.parse(o.value), o.entity_id);
        this.log(o.entity, { id: o.entity_id }, 'balance', before, get(this.db, `SELECT * FROM ${o.entity} WHERE id=?`, o.entity_id));
      }
      this.db.prepare('DELETE FROM balance_packs WHERE id=?').run(pack);
      return ov.length;
    });
  }
}

module.exports = { Studio };
