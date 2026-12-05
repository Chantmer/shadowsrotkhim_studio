'use strict';
// Вкладка «База»: разделы кнопками (как в старой БЗ), таблица, карточка записи справа.
(() => {
  // Поля-флаги (да/нет). Остальные целые — обычные числа, даже если сейчас там только 0 и 1.
  const FLAGS = new Set(['light', 'twoh', 'ranged', 'ammo', 'is_unique', 'poison', 'human', 'leader', 'is_open', 'rest', 'smith',
    'stash', 'virtual', 'wild', 'once', 'has_cond', 'has_act', 'fnt', 'fnti', 'is_new', 'dish']);
  // Короткие метки флагов для колонки «Свойства».
  const FLAG_PILL = { light: ['лёгкое', ''], twoh: ['двуручное', ''], ranged: ['дальнее', 'y'], ammo: ['боеприпас', ''], poison: ['яд', 'g'],
    is_unique: ['уник.', 'y'], leader: ['вожак', 'r'], rest: ['отдых', 'g'], smith: ['кузница', ''], stash: ['тайник', ''], wild: ['дикая', ''] };
  const dice = (n, d, b) => (d ? `${n || 1}к${d}${b ? (b > 0 ? '+' : '') + b : ''}` : (b ? String(b) : null));
  const avg = (n, d, b) => (d ? (n || 1) * (d + 1) / 2 + (b || 0) : null);
  const r1 = (x) => Math.round(x * 10) / 10;
  // Вычисляемые колонки таблицы.
  const VCOLS = {
    $dice: ['Урон', (r) => dice(r.dice_n, r.dice_d, r.dice_b), (r) => avg(r.dice_n, r.dice_d, r.dice_b)],
    $hit: ['Удар', (r) => dice(r.dmg_n, r.dmg_d, r.dmg_b), (r) => avg(r.dmg_n, r.dmg_d, r.dmg_b)],
    $kind: ['Тип', (r) => (r.human ? 'разумный' : 'зверь')],
    $copper: ['Медь', (r) => (r.cu_max ? `${r.cu_min || 0}–${r.cu_max}` : null), (r) => r.cu_max || 0],
    $flags: ['Свойства', null],
  };

  const T = {
    view: null, rows: [], filter: '', sort: null, sel: null, idCache: {}, counts: {},

    async init(el) {
      el.innerHTML = `
        <div class="bzp">
          <div class="secs" id="bz-secs"></div>
          <div class="tools">
            <h2 id="bz-title"></h2><span class="count" id="bz-count"></span>
            <input type="search" id="bz-q" placeholder="Поиск по названию, id, описанию">
            <div class="grow"></div>
            <button id="bz-cols">Колонки</button>
            <button id="bz-add" class="primary">+ Добавить</button>
          </div>
          <p class="tnote" id="bz-note" hidden></p>
          <div class="grid-wrap" id="bz-grid"></div>
        </div>
        <div class="scrim" id="bz-scrim" hidden></div>
        <aside class="drawer ov" id="bz-drawer">
          <div class="dh"><div style="flex:1;min-width:0"><h2 id="bz-dt"></h2><small id="bz-ds"></small></div><button class="x" data-a="close" title="Закрыть (Esc)">×</button></div>
          <div class="db" id="bz-db"></div>
          <div class="df" id="bz-df"></div>
        </aside>`;
      this.views = L.views.flatMap(([g, list]) => list.map((v) => ({ ...v, group: g }))).filter((v) => App.byName[v.table]);
      $('#bz-q', el).addEventListener('input', (e) => { this.filter = e.target.value.trim().toLowerCase(); this.drawGrid(); });
      $('#bz-add', el).onclick = () => this.openEditor(null);
      $('#bz-cols', el).onclick = () => this.chooseCols();
      $('#bz-secs', el).addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) this.open(b.dataset.v); });
      $('#bz-grid', el).addEventListener('click', (e) => {
        const th = e.target.closest('th'); if (th) { this.sortBy(th.dataset.c); return; }
        const tr = e.target.closest('tr[data-i]'); if (tr) this.openEditor(this.view_[Number(tr.dataset.i)]);
      });
      $('#bz-scrim', el).onclick = () => this.closeEditor();
      const d = $('#bz-drawer', el);
      d.addEventListener('click', (e) => this.onDrawer(e));
      d.addEventListener('input', (e) => { this.onRefInput(e); this.drawCalc(); });
      d.addEventListener('change', (e) => { if (e.target.dataset.flag) e.target.closest('.flag').classList.remove('unset'); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && App.current === 'bz' && $('#modal').hidden) this.closeEditor(); });
      await this.countViews();
      await this.open(localStorage.getItem('bz-view') || this.views[0].key);
      this.ready = true;
    },

    async show() { if (this.stale) { this.stale = false; this.idCache = {}; await this.countViews(); await this.open(this.view.key, true); } },

    meta(t) { return App.byName[t || this.view.table]; },

    async countViews() {
      this.counts = {};
      const byTable = {};
      for (const v of this.views) {
        if (!v.where) { this.counts[v.key] = this.meta(v.table).count; continue; }
        byTable[v.table] = byTable[v.table] || await api('db:rows', v.table);
        this.counts[v.key] = byTable[v.table].filter((r) => Object.entries(v.where).every(([k, x]) => r[k] === x)).length;
      }
      this.drawSecs();
    },

    drawSecs() {
      let h = '';
      for (const [g] of L.views) {
        const list = this.views.filter((v) => v.group === g); if (!list.length) continue;
        h += `<div class="tg"><span>${esc(g)}</span>` + list.map((v) =>
          `<button class="chip${this.view && this.view.key === v.key ? ' on' : ''}" data-v="${v.key}" title="${esc(tl(v.table))}">${esc(v.label)} <small>${this.counts[v.key] ?? ''}</small></button>`).join('') + '</div>';
      }
      $('#bz-secs').innerHTML = h;
    },

    async open(key, keepSel) {
      const v = this.views.find((x) => x.key === key) || this.views[0];
      this.view = v; localStorage.setItem('bz-view', v.key);
      this.drawSecs();
      $('#bz-title').textContent = v.label;
      const note = $('#bz-note'); note.hidden = !v.note; note.textContent = v.note || '';
      this.rows = await api('db:rows', v.table, v.where || undefined);
      if (!keepSel) { this.sort = null; this.closeEditor(); }
      this.drawGrid();
      if (keepSel && this.sel) {
        const m = this.meta();
        const r = this.rows.find((x) => m.pk.every((k) => x[k] === this.sel[k]));
        if (r) this.openEditor(r); else this.closeEditor();
      }
    },

    // ---------------------------------------------------------------- таблица
    colsKey() { return 'bz-cols2-' + this.view.key; },
    allCols() {
      const m = this.meta();
      return [...(this.view.cols || []).filter((c) => c.startsWith('$')), ...m.cols.map((c) => c.name)];
    },
    visibleCols() {
      const all = new Set(this.allCols());
      const saved = localStorage.getItem(this.colsKey());
      if (saved) { const s = JSON.parse(saved).filter((c) => all.has(c)); if (s.length) return s; }
      if (this.view.cols) return this.view.cols;
      if (L.defaultCols[this.view.table]) return L.defaultCols[this.view.table];
      return this.meta().cols.filter((c) => !c.json).slice(0, 8).map((c) => c.name);
    },
    colLabel(c) { return c.startsWith('$') ? VCOLS[c][0] : cl(c); },

    chooseCols() {
      const vis = new Set(this.visibleCols());
      const el = App.modal('Колонки: ' + this.view.label, '<div class="fgrid">' + this.allCols().map((c) =>
        `<label class="fld"><input type="checkbox" data-c="${c}" ${vis.has(c) ? 'checked' : ''}> ${esc(this.colLabel(c))}${c.startsWith('$') ? '' : ` <code>${c}</code>`}</label>`).join('') +
        '</div><div class="acts"><button class="primary" data-ok>Применить</button><button data-reset>По умолчанию</button></div>');
      el.querySelector('[data-ok]').onclick = () => {
        localStorage.setItem(this.colsKey(), JSON.stringify($$('input[data-c]', el).filter((i) => i.checked).map((i) => i.dataset.c)));
        App.closeModal(); this.drawGrid();
      };
      el.querySelector('[data-reset]').onclick = () => { localStorage.removeItem(this.colsKey()); App.closeModal(); this.drawGrid(); };
    },

    sortBy(c) {
      if (!this.sort || this.sort.c !== c) this.sort = { c, d: 1 }; else if (this.sort.d === 1) this.sort.d = -1; else this.sort = null;
      this.drawGrid();
    },
    sortVal(r, c) {
      if (!c.startsWith('$')) return r[c];
      const [, show, num] = VCOLS[c];
      if (num) return num(r);
      if (show) return show(r);
      return this.flagPills(r).length;
    },

    flagPills(r) {
      const out = [];
      for (const [f, [t, k]] of Object.entries(FLAG_PILL)) if (r[f] === 1 && !(f === 'ranged' && this.view.table === 'items' && r.kind !== 'weapon')) out.push(`<span class="pill ${k}">${t}</span>`);
      if (r.fly) out.push('<span class="pill y">летает</span>');
      return out;
    },

    cell(r, c) {
      if (c.startsWith('$')) {
        if (c === '$flags') return `<td>${this.flagPills(r).join('')}</td>`;
        const v = VCOLS[c][1](r);
        return v == null ? '<td class="null">—</td>' : `<td class="num">${esc(v)}</td>`;
      }
      const v = r[c];
      if (FLAGS.has(c)) return `<td>${v === 1 ? '<span class="pill g">да</span>' : v === 0 ? '<span class="muted">нет</span>' : ''}</td>`;
      if (v == null || v === '') return '<td class="null">—</td>';
      const m = this.meta();
      const cls = m.pk[0] === c ? 'id' : (c === 'name' || c === 'title') ? 'n' : typeof v === 'number' ? 'num' : (L.longText.has(c) || String(v).length > 60) ? 'long' : '';
      return `<td${cls ? ` class="${cls}"` : ''} title="${esc(String(v).slice(0, 400))}">${esc(String(v).slice(0, 160))}</td>`;
    },

    drawGrid() {
      const m = this.meta(), cols = this.visibleCols();
      let rows = this.rows;
      if (this.filter) rows = rows.filter((r) => Object.values(r).some((v) => v != null && String(v).toLowerCase().includes(this.filter)));
      if (this.sort) {
        const { c, d } = this.sort;
        rows = [...rows].sort((a, b) => {
          const x = this.sortVal(a, c), y = this.sortVal(b, c);
          if (x == null) return 1; if (y == null) return -1;
          return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ru')) * d;
        });
      }
      this.view_ = rows;
      $('#bz-count').textContent = rows.length === this.rows.length ? `записей: ${rows.length}` : `${rows.length} из ${this.rows.length}`;
      const selKey = this.sel ? JSON.stringify(m.pk.map((k) => this.sel[k])) : null;
      let h = '<table class="g"><thead><tr>' + cols.map((c) =>
        `<th data-c="${c}" title="${c.startsWith('$') ? 'вычисляется' : c}"${this.sort && this.sort.c === c ? ' class="s"' : ''}>${esc(this.colLabel(c))}${this.sort && this.sort.c === c ? (this.sort.d > 0 ? ' ▴' : ' ▾') : ''}</th>`).join('') + '</tr></thead><tbody>';
      rows.forEach((r, i) => {
        const sel = selKey && JSON.stringify(m.pk.map((k) => r[k])) === selKey;
        h += `<tr data-i="${i}"${sel ? ' class="sel"' : ''}>` + cols.map((c) => this.cell(r, c)).join('') + '</tr>';
      });
      if (!rows.length) h += `<tr><td colspan="${cols.length}" class="muted" style="padding:24px 14px">${this.filter ? 'Ничего не найдено.' : 'Записей нет. Нажмите «+ Добавить».'}</td></tr>`;
      $('#bz-grid').innerHTML = h + '</tbody></table>';
      const s = $('#bz-grid tr.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
    },

    // ---------------------------------------------------------------- карточка
    closeEditor() {
      this.sel = null; $('#bz-drawer').classList.remove('on'); $('#bz-scrim').hidden = true;
      $('#bz-db').innerHTML = ''; $$('#bz-grid tr.sel').forEach((x) => x.classList.remove('sel'));
    },

    async ids(t) {
      if (!this.idCache[t]) {
        const rows = await api('db:rows', t);
        const pk = App.byName[t].pk[0];
        this.idCache[t] = { list: rows.map((r) => ({ id: r[pk], name: r.name || r.title || '' })) };
        this.idCache[t].set = new Set(this.idCache[t].list.map((x) => x.id));
      }
      return this.idCache[t];
    },
    async ensureList(t) {
      const ids = await this.ids(t);
      let dl = document.getElementById('dl-' + t);
      if (!dl) { dl = document.createElement('datalist'); dl.id = 'dl-' + t; document.body.appendChild(dl); }
      if (dl.dataset.n !== String(ids.list.length)) {
        dl.innerHTML = ids.list.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
        dl.dataset.n = String(ids.list.length);
      }
      return ids;
    },

    isFlag(c) { return /INT/i.test(c.type) && !c.pk && FLAGS.has(c.name); },

    flagBox(c, v) {
      return `<label class="flag${v == null ? ' unset' : ''}" title="${v == null ? 'не задано' : ''}"><input type="checkbox" data-c="${c.name}" data-flag="1" data-orig="${v == null ? '' : v}"${v === 1 ? ' checked' : ''}><span>${esc(cl(c.name))}</span></label>`;
    },

    async field(c, v) {
      const id = 'f-' + c.name;
      const lab = `<label for="${id}">${esc(cl(c.name))} <code>${c.name}</code></label>`;
      if (c.json) {
        let pretty = v == null ? '' : v;
        try { if (v) pretty = JSON.stringify(JSON.parse(v), null, 2); } catch { /* как есть */ }
        const rows = Math.min(14, Math.max(3, String(pretty).split('\n').length));
        return `<div class="fld wide">${lab}<textarea class="mono" id="${id}" data-c="${c.name}" data-json="1" rows="${rows}" spellcheck="false">${esc(pretty)}</textarea></div>`;
      }
      if (L.longText.has(c.name) || (typeof v === 'string' && v.length > 70)) {
        return `<div class="fld wide">${lab}<textarea id="${id}" data-c="${c.name}" rows="${Math.min(16, Math.max(3, Math.ceil(String(v || '').length / 64)))}">${esc(v)}</textarea></div>`;
      }
      const num = /INT|REAL/i.test(c.type);
      let list = '', hint = '';
      if (c.ref && App.byName[c.ref]) {
        const ids = await this.ensureList(c.ref);
        list = ` list="dl-${c.ref}"`;
        const bad = v != null && v !== '' && !ids.set.has(v);
        const nm = !bad && v != null ? (ids.list.find((x) => x.id === v) || {}).name : '';
        hint = `<div class="hint${bad ? ' bad' : ''}">→ ${esc(tl(c.ref))}${bad ? ': такого id нет' : nm ? ': ' + esc(nm) : ''}</div>`;
      }
      const ro = this.view.where && c.name in this.view.where ? ' readonly title="Определяется разделом"' : '';
      return `<div class="fld">${lab}<input id="${id}" data-c="${c.name}"${num ? ' type="number" step="any"' : ''}${list}${c.ref ? ` data-ref="${c.ref}"` : ''}${ro} value="${esc(v)}">${hint}</div>`;
    },

    async fieldsHtml(r) {
      const m = this.meta(), byName = Object.fromEntries(m.cols.map((c) => [c.name, c]));
      const secs = L.sections[this.view.key] || L.sections[this.view.table];
      const used = new Set();
      const block = async (names) => {
        let h = '', flags = '';
        for (const n of names) {
          const c = byName[n]; if (!c || used.has(n)) continue; used.add(n);
          if (this.view.where && n in this.view.where) continue; // вид задаётся разделом
          if (this.isFlag(c)) flags += this.flagBox(c, r[n]); else h += await this.field(c, r[n]);
        }
        return h + (flags ? `<div class="flags">${flags}</div>` : '');
      };
      if (!secs) return `<div class="fgrid">${await block(m.cols.map((c) => c.name))}</div>`;
      let h = '<div class="fgrid">';
      for (const [title, names] of secs) {
        const b = await block(names);
        if (b) h += `<div class="sec">${esc(title)}</div>${b}`;
      }
      const rest = m.cols.map((c) => c.name).filter((n) => !used.has(n));
      if (rest.length) {
        const filled = rest.filter((n) => r[n] != null && r[n] !== '').length;
        h += `<details class="more"${filled && !this.view.where ? ' open' : ''}><summary>Другие поля (${rest.length}${filled ? ', заполнено ' + filled : ''})</summary><div class="fgrid">${await block(rest)}</div></details>`;
      }
      return h + '</div>';
    },

    // Расчёт, как в старой БЗ: шанс попасть и урон за ход против КД 10 / 13 / 16.
    calcHtml(v) {
      const n = (k) => (v[k] === '' || v[k] == null ? null : Number(v[k]));
      const hitVs = (atk, a) => [10, 13, 16].map((kd) => {
        const p = Math.min(0.95, Math.max(0.05, (21 - (kd - (atk || 0))) / 20));
        return `${kd}: ${Math.round(p * 100)}% · ${r1(p * a)}`;
      }).join(' / ');
      if (this.view.table === 'enemies') {
        const a = avg(n('dmg_n'), n('dmg_d'), n('dmg_b')), atk = n('atk');
        return `<div class="calc"><div><small>HP</small><b>${(n('hp') ?? '—')}${n('hp_b') ? ' +' + n('hp_b') : ''}</b></div><div><small>КД</small><b>${(n('kd') ?? '—')}${n('kd_b') ? ' +' + n('kd_b') : ''}</b></div>` +
          `<div><small>Атака</small><b>${atk == null ? '—' : (atk >= 0 ? '+' : '') + atk}</b></div><div><small>Удар</small><b>${dice(n('dmg_n'), n('dmg_d'), n('dmg_b')) || 'оружие'}</b></div>` +
          (a != null ? `<div style="flex-basis:100%"><small>Попадание · урон за ход по КД героя</small><span>${hitVs(atk, a)}</span></div>` : '') + '</div>';
      }
      if (this.view.key === 'weapon') {
        const a = avg(n('dice_n'), n('dice_d'), n('dice_b')), atk = n('atk');
        if (a == null) return '';
        return `<div class="calc"><div><small>Урон</small><b>${dice(n('dice_n'), n('dice_d'), n('dice_b'))}</b></div><div><small>Средний</small><b>${r1(a)}</b></div>` +
          `<div><small>Атака</small><b>${(atk >= 0 ? '+' : '') + (atk || 0)}</b></div><div style="flex-basis:100%"><small>Без модификатора героя: попадание · урон за ход по КД</small><span>${hitVs(atk, a)}</span></div></div>`;
      }
      return '';
    },
    drawCalc() {
      const el = $('#bz-calc'); if (!el) return;
      const v = {}; $$('#bz-db [data-c]').forEach((i) => { if (!i.closest('[data-child]')) v[i.dataset.c] = i.value; });
      el.innerHTML = this.calcHtml(v);
    },

    async openEditor(row) {
      const m = this.meta();
      this.sel = row;
      $$('#bz-grid tr').forEach((tr) => tr.classList.toggle('sel', !!row && this.view_[Number(tr.dataset.i)] === row));
      const isNew = !row;
      const r = row ? { ...row } : { ...(this.view.where || {}) };
      $('#bz-dt').textContent = isNew ? 'Новая запись' : (r.name || r.title || r[m.pk[0]]);
      $('#bz-ds').textContent = this.view.label + (isNew ? '' : ' · ' + m.pk.map((k) => r[k]).join(' · '));
      let h = `<div id="bz-calc">${this.calcHtml(r)}</div>` + await this.fieldsHtml(r);
      if (!isNew) {
        for (const ch of m.children) h += await this.childBlock(ch, r);
        if (m.pk.length === 1) h += '<div class="sub">Где используется</div><div id="bz-uses" class="muted">…</div>';
      }
      $('#bz-db').innerHTML = h; $('#bz-db').scrollTop = 0;
      $('#bz-df').innerHTML = '<button class="primary" data-a="save" title="Ctrl+Enter">Сохранить</button>' +
        (isNew ? '' : '<button data-a="copy">Копия</button>') + '<div class="grow"></div>' +
        (isNew ? '' : '<button class="danger" data-a="del">Удалить</button>');
      $('#bz-drawer').classList.add('on'); $('#bz-scrim').hidden = false;
      $('#bz-drawer').onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('#bz-df [data-a=save]').click(); } };
      if (!isNew && m.pk.length === 1) this.drawUsages(r[m.pk[0]]);
    },

    async onRefInput(e) {
      const t = e.target; if (!t.dataset || !t.dataset.ref) return;
      const ids = await this.ids(t.dataset.ref);
      const bad = t.value !== '' && !ids.set.has(t.value);
      t.classList.toggle('bad-ref', bad);
      const hint = t.parentElement.querySelector('.hint');
      if (hint) {
        const nm = !bad && t.value ? (ids.list.find((x) => x.id === t.value) || {}).name : '';
        hint.classList.toggle('bad', bad); hint.textContent = '→ ' + tl(t.dataset.ref) + (bad ? ': такого id нет' : nm ? ': ' + nm : '');
      }
    },

    // Отправляем только изменённые поля: так пустые строки и 0 в исходных данных не превращаются в NULL.
    collect(root, orig) {
      const out = {};
      for (const inp of $$('[data-c]', root)) {
        if (inp.closest('[data-child]')) continue;
        const c = inp.dataset.c;
        let v = inp.value;
        const o = orig ? orig[c] : undefined;
        if (inp.dataset.flag) {
          const was = inp.dataset.orig;
          v = inp.checked ? '1' : (was === '' ? '' : '0');
          if (v === was) continue;
          out[c] = v === '' ? null : v; continue;
        }
        if (inp.dataset.json) {
          if (v.trim() === '') v = null;
          else { try { v = JSON.stringify(JSON.parse(v)); } catch { throw new Error(`«${cl(c)}»: это не JSON`); } }
          let on = o; try { if (o) on = JSON.stringify(JSON.parse(o)); } catch { /* */ }
          if (orig && (v ?? null) === (on ?? null)) continue;
        } else if (orig) {
          const os = o == null ? '' : String(o);
          if (v === os) continue;
        } else if (v === '') continue;
        out[c] = v === '' ? null : v;
      }
      return out;
    },

    async afterChange(msg) {
      this.idCache = {};
      App.toast(msg); await App.changed('bz'); await this.countViews(); await this.open(this.view.key, true);
    },

    async onDrawer(e) {
      const btn = e.target.closest('[data-a]'); if (!btn) return;
      const a = btn.dataset.a;
      const m = this.meta(), r = this.sel;
      try {
        if (a === 'close') { this.closeEditor(); return; }
        if (a === 'save') {
          const data = this.collect($('#bz-db'), r);
          if (!r && this.view.where) Object.assign(data, this.view.where);
          if (r && !Object.keys(data).length) { App.toast('Изменений нет'); return; }
          const key = r ? Object.fromEntries(m.pk.map((k) => [k, r[k]])) : null;
          this.sel = await api('db:save', this.view.table, key, data);
          await this.afterChange('Сохранено');
        }
        if (a === 'copy') {
          const id = prompt('id новой записи', r[m.pk[0]] + '_copy'); if (!id) return;
          this.sel = await api('db:save', this.view.table, null, { ...r, [m.pk[0]]: id });
          await this.afterChange('Копия создана');
        }
        if (a === 'del') {
          if (!confirm('Удалить запись ' + m.pk.map((k) => r[k]).join(' · ') + '? Связанные строки (добыча, состав и т.п.) удалятся вместе с ней.')) return;
          await api('db:delete', this.view.table, Object.fromEntries(m.pk.map((k) => [k, r[k]])));
          this.closeEditor(); await this.afterChange('Удалено');
        }
        if (a === 'ch-add' || a === 'ch-del' || a === 'ch-save') await this.childAction(btn, a);
        if (a === 'goto') await this.goto(btn.dataset.t, btn.dataset.id);
      } catch (er) { App.toast(er.message, true); }
    },

    // Открыть запись любой таблицы: находим подходящий раздел (для предметов — по виду).
    async goto(table, id) {
      const pk = App.byName[table].pk[0];
      const all = await api('db:rows', table);
      const row = all.find((x) => String(x[pk]) === String(id));
      const v = this.views.find((x) => x.table === table && (!x.where || (row && Object.entries(x.where).every(([k, w]) => row[k] === w))));
      if (!v) { App.toast('Раздел для «' + tl(table) + '» не найден', true); return; }
      this.filter = ''; $('#bz-q').value = '';
      await this.open(v.key);
      const r = this.rows.find((x) => String(x[pk]) === String(id));
      if (r) { this.sel = r; this.drawGrid(); await this.openEditor(r); }
    },

    // ---------------------------------------------------- связанные строки
    async childBlock(ch, parent) {
      const cm = App.byName[ch.table];
      const pid = parent[App.byName[this.view.table].pk[0]];
      const rows = await api('db:rows', ch.table, { [ch.col]: pid });
      const cols = cm.cols.filter((c) => c.name !== ch.col && c.name !== 'pos');
      for (const c of cols) if (c.ref && App.byName[c.ref]) await this.ensureList(c.ref);
      let h = `<div class="sub">${esc(tl(ch.table))} <span class="count">${rows.length}</span></div><table class="mini" data-child="${ch.table}" data-col="${ch.col}" data-pid="${esc(pid)}"><tr>` +
        cols.map((c) => `<th>${esc(cl(c.name))}</th>`).join('') + '<th></th></tr>';
      for (const r of rows) {
        const key = esc(JSON.stringify(Object.fromEntries(cm.pk.map((k) => [k, r[k]]))));
        h += `<tr data-key="${key}">` + cols.map((c) => {
          let bad = false;
          if (c.ref && this.idCache[c.ref] && r[c.name] != null) bad = !this.idCache[c.ref].set.has(r[c.name]);
          return `<td><input data-c="${c.name}" value="${esc(r[c.name])}"${c.ref ? ` list="dl-${c.ref}" data-ref="${c.ref}"` : ''}${bad ? ' class="bad-ref" title="Такого id нет"' : ''}></td>`;
        }).join('') +
          '<td style="white-space:nowrap"><button class="x" data-a="ch-save" title="Сохранить строку">✓</button><button class="x" data-a="ch-del" title="Удалить строку" style="color:var(--blood)">×</button></td></tr>';
      }
      h += '</table><div class="acts" style="margin-top:6px"><button data-a="ch-add">+ Строка</button></div>';
      return h;
    },

    async childAction(btn, a) {
      const block = a === 'ch-add' ? btn.closest('.acts').previousElementSibling : btn.closest('table');
      const t = block.dataset.child, col = block.dataset.col, pid = block.dataset.pid, cm = App.byName[t];
      if (a === 'ch-add') {
        const row = { [col]: pid };
        if (cm.cols.some((c) => c.name === 'pos')) {
          const rows = await api('db:rows', t, { [col]: pid });
          row.pos = rows.reduce((mx, r) => Math.max(mx, r.pos + 1), 0);
        }
        const free = cm.pk.find((k) => !(k in row));
        if (free) { const v = prompt(cl(free) + ' (' + free + ')'); if (!v) return; row[free] = v; }
        await api('db:save', t, null, row);
      } else {
        const tr = btn.closest('tr'), key = JSON.parse(tr.dataset.key);
        if (a === 'ch-del') await api('db:delete', t, key);
        else {
          const data = {};
          $$('input[data-c]', tr).forEach((i) => { data[i.dataset.c] = i.value === '' ? null : i.value; });
          await api('db:save', t, key, data);
        }
      }
      App.toast('Сохранено'); await App.changed('bz'); await this.countViews();
      const keep = $('#bz-db').scrollTop; await this.openEditor(this.sel); $('#bz-db').scrollTop = keep;
    },

    async drawUsages(id) {
      const u = await api('db:usages', this.view.table, id);
      const el = $('#bz-uses'); if (!el) return;
      if (!u.length) { el.textContent = 'Ссылок на эту запись нет.'; return; }
      el.innerHTML = u.slice(0, 60).map((x) => {
        const m = App.byName[x.table];
        const own = m.pk.length === 1 && m.pk[0] === 'id'; // своя запись с id — открываем её, иначе родителя
        const parentFk = m.fks[0];
        const target = own || !parentFk ? x.table : parentFk.table;
        const tid = own || !parentFk ? x.row[m.pk[0]] : x.row[parentFk.from];
        return `<div class="use">${esc(tl(x.table))} · <a data-a="goto" data-t="${target}" data-id="${esc(tid)}">${esc(tid)}</a> <span>(${esc(cl(x.col))})</span></div>`;
      }).join('') + (u.length > 60 ? `<div class="use">… ещё ${u.length - 60}</div>` : '');
    },
  };
  App.tabs.bz = T;
})();
