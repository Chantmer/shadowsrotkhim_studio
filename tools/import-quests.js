'use strict';
// Разовая миграция графа квестов из старой «Схемы квестов Роткхима.html» в SQL.
// Берёт из HTML выборы, проверки навыков, бои, разделы и входы, дописывает их
// к сценам из db/seed и перезаписывает db/seed.
//   node tools/import-quests.js "путь/к/Схема квестов Роткхима.html"
const fs = require('fs');
const vm = require('vm');
const { buildFromSql, dumpSeed } = require('./lib/sql');

const file = process.argv[2];
if (!file) { console.error('Укажите путь к «Схема квестов Роткхима.html»'); process.exit(1); }
const html = fs.readFileSync(file, 'utf8');
const script = html.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1];
const a = script.indexOf('const BASE=');
const b = script.indexOf('];', script.indexOf('SKILLS=[', a)) + 2;
const ctx = {};
vm.runInNewContext(script.slice(a, b).replace(/^const /, 'var ') + '; this.R={BASE,SECT,HOOKT,SKILLS};', ctx);
const { BASE, SECT, HOOKT, SKILLS } = ctx.R;

const db = buildFromSql(':memory:');
const known = new Set(db.prepare('SELECT id FROM scenes').all().map((r) => r.id));
const n = { sections: 0, roots: 0, choices: 0, checks: 0, combats: 0, foes: 0, scenesNew: 0 };

db.transaction(() => {
  for (const t of ['scene_combat_foes', 'scene_combats', 'scene_choices', 'quest_section_roots', 'quest_sections', 'check_skills']) db.exec(`DELETE FROM ${t}`);
  SKILLS.forEach((name, i) => db.prepare('INSERT INTO check_skills (name, ord) VALUES (?, ?)').run(name, i + 1));
  SECT.forEach((s, i) => {
    db.prepare('INSERT INTO quest_sections (id, title, kind, loc, descr, ord) VALUES (?,?,?,?,?,?)')
      .run(s.id, s.title, s.kind, s.loc || null, s.desc || null, i + 1);
    n.sections++;
    s.roots.forEach((r, pos) => {
      db.prepare('INSERT INTO quest_section_roots (section_id, pos, scene_id, hook) VALUES (?,?,?,?)').run(s.id, pos, r, HOOKT[r] || null);
      n.roots++;
    });
  });
  const upd = db.prepare('UPDATE scenes SET chap=?, nxt=?, fnt=?, fnti=? WHERE id=?');
  const ins = db.prepare('INSERT INTO scenes (id, title, loc, text, chap, nxt, fnt, fnti) VALUES (?,?,?,?,?,?,?,?)');
  for (const [id, s] of Object.entries(BASE)) {
    const v = [s.chap || null, s.nxt || null, s.fnt ? 1 : null, s.fnti ? 1 : null];
    if (known.has(id)) upd.run(...v, id); else { ins.run(id, s.title, s.loc || null, s.t, ...v); n.scenesNew++; }
    s.ch.forEach((c, pos) => {
      const ck = c.ck || [];
      db.prepare(`INSERT INTO scene_choices (scene_id, pos, text, go, ck_skill, ck_dc, ck_ok, ck_fail, cost, once, has_cond, has_act)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, pos, c.t, c.go || null, ck[0] || null, ck[1] ?? null, ck[2] || null, ck[3] || null,
        c.cost || null, c.once ? 1 : null, c.cond ? 1 : null, c.act ? 1 : null);
      n.choices++; if (c.ck) n.checks++;
    });
    if (s.combat) {
      const c = s.combat;
      db.prepare('INSERT INTO scene_combats (scene_id, win, lose, flee, spare) VALUES (?,?,?,?,?)')
        .run(id, c.win || null, c.lose || null, c.flee || null, c.spare || null);
      n.combats++;
      (c.foes || []).forEach((f, pos) => { db.prepare('INSERT INTO scene_combat_foes (scene_id, pos, enemy_id) VALUES (?,?,?)').run(id, pos, f); n.foes++; });
    }
  }
  db.prepare("UPDATE meta SET value='2' WHERE key='schema_version'").run();
})();

const d = dumpSeed(db);
console.log('Граф квестов импортирован:', n);
console.log(`Записано ${d.files} seed-файлов (${d.rows} строк) в db/seed/`);
