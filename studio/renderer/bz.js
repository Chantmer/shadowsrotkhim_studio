'use strict';
// Вкладка «База»: таблицы, поиск, редактор записи, связанные строки, «где используется».
(() => {
  const FLAG_HINT = 'пусто / 0 / 1';
  // Поля-флаги (да/нет). Остальные целые — обычные числа, даже если сейчас там только 0 и 1.
  const FLAGS = new Set(['light', 'twoh', 'ranged', 'ammo', 'is_unique', 'poison', 'human', 'leader', 'is_open', 'rest', 'smith',
    'stash', 'virtual', 'wild', 'once', 'has_cond', 'has_act', 'fnt', 'fnti', 'is_new', 'dish']);
  const T = {
    table: 'items', rows: [], filter: '', sort: null, sel: null, idCache: {},

    async init(el) {
      el.innerHTML = `
        <aside class="side" id="bz-side"></aside>
        <div class="center">
          <div class="bar">
            <h2 id="bz-title"></h2><span class="muted" id="bz-count"></span>
            <div class="grow"></div>
            <input type="search" id="bz-q" placeholder="Поиск по всем полям…">
            <button id="bz-cols">Колонки</button>
            <button id="bz-add" class="primary">+ Добавить</button>
          </div>
          <div class="grid" id="bz-grid"></div>
        </div>
        <aside class="drawer" id="bz-drawer"></aside>`;
      $('#bz-q', el).addEventListener('input', (e) => { this.filter = e.target.value.trim().toLowerCase(); this.drawGrid(); });
      $('#bz-add', el).onclick = () => this.openEditor(null);
      $('#bz-cols', el).onclick = () => this.chooseCols();
      $('#bz-side', el).addEventListener('click', (e) => { const it = e.target.closest('.it'); if (it) this.open(it.dataset.t); });
      $('#bz-grid', el).addEventListener('click', (e) => {
        const th = e.target.closest('th'); if (th) { this.sortBy(th.dataset.c); return; }
        const tr = e.target.closest('tr[data-i]'); if (tr) this.openEditor(this.view[Number(tr.dataset.i)]);
      });
      this.drawSide();
      await this.open(this.table);
      this.ready = true;
    },

    async show() { if (this.stale) { this.stale = false; this.drawSide(); await this.open(this.table, true); } },

    meta(t) { return App.byName[t || this.table]; },

    drawSide() {
      const used = new Set();
      let h = '';
      for (const [g, list] of L.groups) {
        h += `<h4>${esc(g)}</h4>`;
        for (const t of list) {
          const m = App.byName[t]; if (!m) continue; used.add(t);
          h += this.sideItem(m, false);
          for (const ch of m.children) { const cm = App.byName[ch.table]; if (cm && !used.has(cm.name)) { used.add(cm.name); h += this.sideItem(cm, true); } }
        }
      }
      const rest = App.schema.filter((m) => !used.has(m.name));
      if (rest.length) h += '<h4>Прочее</h4>' + rest.map((m) => this.sideItem(m, false)).join('');
      $('#bz-side').innerHTML = h;
    },
    sideItem(m, child) {
      return `<div class="it${child ? ' child' : ''}${m.name === this.table ? ' on' : ''}" data-t="${m.name}" title="${m.name}"><span>${esc(tl(m.name))}</span><span class="n">${m.count}</span></div>`;
    },

    async open(t, keepSel) {
      this.table = t;
      $$('#bz-side .it').forEach((x) => x.classList.toggle('on', x.dataset.t === t));
      $('#bz-title').textContent = tl(t);
      this.rows = await api('db:rows', t);
      if (!keepSel) { this.sort = null; this.closeEditor(); }
      this.drawGrid();
      if (keepSel && this.sel) {
        const m = this.meta();
        const r = this.rows.find((x) => m.pk.every((k) => x[k] === this.sel[k]));
        if (r) this.openEditor(r); else this.closeEditor();
      }
    },

    colsKey() { return 'bz-cols-' + this.table; },
    visibleCols() {
      const m = this.meta();
      const saved = localStorage.getItem(this.colsKey());
      if (saved) { const s = JSON.parse(saved).filter((c) => m.cols.some((x) => x.name === c)); if (s.length) return s; }
      if (L.defaultCols[this.table]) return L.defaultCols[this.table];
      return m.cols.filter((c) => !c.json).slice(0, 9).map((c) => c.name);
    },

    chooseCols() {
      const m = this.meta(), vis = new Set(this.visibleCols());
      const el = App.modal('Колонки: ' + tl(this.table), '<div class="fgrid">' + m.cols.map((c) =>
        `<label class="fld"><input type="checkbox" style="width:auto" data-c="${c.name}" ${vis.has(c.name) ? 'checked' : ''}> ${esc(cl(c.name))} <code>${c.name}</code></label>`).join('') +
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

    drawGrid() {
      const m = this.meta(), cols = this.visibleCols();
      let rows = this.rows;
      if (this.filter) rows = rows.filter((r) => Object.values(r).some((v) => v != null && String(v).toLowerCase().includes(this.filter)));
      if (this.sort) {
        const { c, d } = this.sort;
        rows = [...rows].sort((a, b) => {
          const x = a[c], y = b[c];
          if (x == null) return 1; if (y == null) return -1;
          return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ru')) * d;
        });
      }
      this.view = rows;
      $('#bz-count').textContent = rows.length === this.rows.length ? `${rows.length} записей` : `${rows.length} из ${this.rows.length}`;
      const selKey = this.sel ? JSON.stringify(m.pk.map((k) => this.sel[k])) : null;
      let h = '<table class="g"><thead><tr>' + cols.map((c) =>
        `<th data-c="${c}" title="${c}">${esc(cl(c))}${this.sort && this.sort.c === c ? (this.sort.d > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + '</tr></thead><tbody>';
      rows.forEach((r, i) => {
        const sel = selKey && JSON.stringify(m.pk.map((k) => r[k])) === selKey;
        h += `<tr data-i="${i}"${sel ? ' class="sel"' : ''}>` + cols.map((c) => {
          const v = r[c];
          if (v == null) return '<td class="null">—</td>';
          return `<td${typeof v === 'number' ? ' class="num"' : ''} title="${esc(String(v).slice(0, 400))}">${esc(String(v).slice(0, 160))}</td>`;
        }).join('') + '</tr>';
      });
      $('#bz-grid').innerHTML = h + '</tbody></table>';
    },

    // ---------------------------------------------------------------- редактор
    closeEditor() { this.sel = null; $('#bz-drawer').classList.remove('on'); $('#bz-drawer').innerHTML = ''; },

    async ids(t) {
      if (!this.idCache[t] || this.idCache[t].stale) {
        const rows = await api('db:rows', t);
        const pk = App.byName[t].pk[0];
        this.idCache[t] = { list: rows.map((r) => ({ id: r[pk], name: r.name || r.title || '' })) };
        this.idCache[t].set = new Set(this.idCache[t].list.map((x) => x.id));
      }
      return this.idCache[t];
    },

    isFlag(c) {
      if (!/INT/i.test(c.type) || c.pk || !FLAGS.has(c.name)) return false;
      const vals = this.rows.map((r) => r[c.name]).filter((v) => v != null);
      return vals.length > 0 && vals.every((v) => v === 0 || v === 1);
    },

    async field(c, v, opts = {}) {
      const id = 'f-' + c.name;
      const lab = `<label for="${id}">${esc(cl(c.name))} <code>${c.name}</code></label>`;
      let inp, hint = '';
      if (c.json) {
        let pretty = v == null ? '' : v;
        try { if (v) pretty = JSON.stringify(JSON.parse(v), null, 2); } catch { /* как есть */ }
        const rows = Math.min(14, Math.max(3, String(pretty).split('\n').length));
        inp = `<textarea id="${id}" data-c="${c.name}" data-json="1" rows="${rows}" spellcheck="false" style="font-family:Consolas,monospace;font-size:12.5px">${esc(pretty)}</textarea>`;
        hint = '<div class="hint">JSON</div>';
        return `<div class="fld wide">${lab}${inp}${hint}</div>`;
      }
      if (L.longText.has(c.name) || (typeof v === 'string' && v.length > 70)) {
        inp = `<textarea id="${id}" data-c="${c.name}" rows="${Math.min(16, Math.max(3, Math.ceil(String(v || '').length / 60)))}">${esc(v)}</textarea>`;
        return `<div class="fld wide">${lab}${inp}</div>`;
      }
      if (this.isFlag(c) && !opts.child) {
        inp = `<select id="${id}" data-c="${c.name}"><option value=""${v == null ? ' selected' : ''}>—</option><option value="0"${v === 0 ? ' selected' : ''}>0 · нет</option><option value="1"${v === 1 ? ' selected' : ''}>1 · да</option></select>`;
        return `<div class="fld" title="${FLAG_HINT}">${lab}${inp}</div>`;
      }
      const num = /INT|REAL/i.test(c.type);
      let list = '';
      if (c.ref && App.byName[c.ref]) {
        const ids = await this.ids(c.ref);
        list = ` list="dl-${c.ref}"`;
        if (!document.getElementById('dl-' + c.ref)) {
          const dl = document.createElement('datalist'); dl.id = 'dl-' + c.ref;
          dl.innerHTML = ids.list.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
          document.body.appendChild(dl);
        }
        const bad = v != null && v !== '' && !ids.set.has(v);
        hint = `<div class="hint${bad ? ' bad' : ''}" data-hint="${c.name}">→ ${esc(tl(c.ref))}${bad ? ': такого id нет' : ''}</div>`;
      }
      inp = `<input id="${id}" data-c="${c.name}"${num ? ' type="number" step="any"' : ''}${list}${c.ref ? ` data-ref="${c.ref}"` : ''} value="${esc(v)}">`;
      return `<div class="fld">${lab}${inp}${hint}</div>`;
    },

    async openEditor(row) {
      const m = this.meta();
      this.sel = row;
      this.drawGrid();
      const isNew = !row;
      const r = row || {};
      let h = `<div class="form"><h3>${isNew ? 'Новая запись' : esc(r.name || r.title || r[m.pk[0]])}</h3><div class="muted">${esc(tl(this.table))}${isNew ? '' : ' · ' + esc(m.pk.map((k) => r[k]).join(' · '))}</div>`;
      h += '<div class="fgrid" style="margin-top:12px">';
      for (const c of m.cols) h += await this.field(c, r[c.name]);
      h += '</div><div class="acts"><button class="primary" data-a="save">Сохранить</button>';
      if (!isNew) h += '<button data-a="copy">Копия</button><button class="danger" data-a="del">Удалить</button>';
      h += '<button data-a="close">Закрыть</button></div>';
      if (!isNew) {
        for (const ch of m.children) h += await this.childBlock(ch, r);
        if (m.pk.length === 1) h += '<div class="sub">Где используется</div><div id="bz-uses" class="muted">…</div>';
      }
      h += '</div>';
      const d = $('#bz-drawer'); d.innerHTML = h; d.classList.add('on');
      d.onclick = (e) => this.onDrawer(e);
      d.oninput = (e) => this.onRefInput(e);
      if (!isNew && m.pk.length === 1) this.drawUsages(r[m.pk[0]]);
    },

    async onRefInput(e) {
      const t = e.target; if (!t.dataset.ref) return;
      const ids = await this.ids(t.dataset.ref);
      const bad = t.value !== '' && !ids.set.has(t.value);
      t.classList.toggle('bad-ref', bad);
      const hint = t.parentElement.querySelector('.hint');
      if (hint) { hint.classList.toggle('bad', bad); hint.textContent = '→ ' + tl(t.dataset.ref) + (bad ? ': такого id нет' : ''); }
    },

    // Отправляем только изменённые поля: так пустые строки и 0 в исходных данных не превращаются в NULL.
    collect(root, orig) {
      const out = {};
      for (const inp of $$('[data-c]', root)) {
        if (inp.closest('[data-child]')) continue;
        const c = inp.dataset.c;
        let v = inp.value;
        const o = orig ? orig[c] : undefined;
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

    async onDrawer(e) {
      const a = e.target.dataset.a; if (!a) return;
      const m = this.meta(), d = $('#bz-drawer'), r = this.sel;
      try {
        if (a === 'close') { this.closeEditor(); this.drawGrid(); return; }
        if (a === 'save') {
          const data = this.collect(d, r);
          if (r && !Object.keys(data).length) { App.toast('Изменений нет'); return; }
          const key = r ? Object.fromEntries(m.pk.map((k) => [k, r[k]])) : null;
          const saved = await api('db:save', this.table, key, data);
          this.sel = saved; Object.values(this.idCache).forEach((c) => { c.stale = true; });
          App.toast('Сохранено'); await App.changed('bz'); this.drawSide(); await this.open(this.table, true);
        }
        if (a === 'copy') {
          const id = prompt('id новой записи', r[m.pk[0]] + '_copy'); if (!id) return;
          const data = { ...r, [m.pk[0]]: id };
          const saved = await api('db:save', this.table, null, data);
          this.sel = saved; App.toast('Копия создана'); await App.changed('bz'); this.drawSide(); await this.open(this.table, true);
        }
        if (a === 'del') {
          if (!confirm('Удалить запись ' + m.pk.map((k) => r[k]).join(' · ') + '? Связанные строки (добыча, состав и т.п.) удалятся вместе с ней.')) return;
          await api('db:delete', this.table, Object.fromEntries(m.pk.map((k) => [k, r[k]])));
          App.toast('Удалено'); await App.changed('bz'); this.drawSide(); this.closeEditor(); await this.open(this.table, true);
        }
        if (a === 'ch-add' || a === 'ch-del' || a === 'ch-save') await this.childAction(e.target, a);
        if (a === 'goto') { await this.open(e.target.dataset.t); const pk = this.meta().pk[0]; const row = this.rows.find((x) => String(x[pk]) === e.target.dataset.id); if (row) this.openEditor(row); }
      } catch (er) { App.toast(er.message, true); }
    },

    // ---------------------------------------------------- связанные строки
    async childBlock(ch, parent) {
      const cm = App.byName[ch.table];
      const pid = parent[App.byName[this.table].pk[0]];
      const rows = await api('db:rows', ch.table, { [ch.col]: pid });
      const cols = cm.cols.filter((c) => c.name !== ch.col);
      let h = `<div class="sub">${esc(tl(ch.table))} (${rows.length})</div><table class="mini" data-child="${ch.table}" data-col="${ch.col}" data-pid="${esc(pid)}"><tr>` +
        cols.map((c) => `<th>${esc(cl(c.name))}</th>`).join('') + '<th></th></tr>';
      for (const r of rows) {
        const key = esc(JSON.stringify(Object.fromEntries(cm.pk.map((k) => [k, r[k]]))));
        h += `<tr data-key="${key}">` + cols.map((c) => `<td><input data-c="${c.name}" value="${esc(r[c.name])}"${c.ref ? ` list="dl-${c.ref}" data-ref="${c.ref}"` : ''}></td>`).join('') +
          `<td><button class="x" data-a="ch-save" title="Сохранить строку">✓</button><button class="x danger" data-a="ch-del" title="Удалить строку">×</button></td></tr>`;
        for (const c of cols) if (c.ref) await this.ensureList(c.ref);
      }
      h += '</table><div class="acts"><button data-a="ch-add">+ Строка</button></div>';
      return h;
    },

    async ensureList(t) {
      if (document.getElementById('dl-' + t) || !App.byName[t]) return;
      const ids = await this.ids(t);
      const dl = document.createElement('datalist'); dl.id = 'dl-' + t;
      dl.innerHTML = ids.list.map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('');
      document.body.appendChild(dl);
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
      App.toast('Сохранено'); await App.changed('bz'); this.drawSide(); this.openEditor(this.sel);
    },

    async drawUsages(id) {
      const u = await api('db:usages', this.table, id);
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
