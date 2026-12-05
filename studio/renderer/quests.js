'use strict';
// Вкладка «Схема квестов»: блок-схемы разделов, редактор сцены (текст, выборы, проверки, бой).
(() => {
  const NW = 196, NH = 54, GX = 92, GY = 22;
  const TERM = { '@hub': 'Хаб · ветка закончена', hub: 'Хаб · ветка закончена', '@bg': 'Фоновое задание · продолжится позже', '@arrive': 'Прибытие', '(fn)': '(задаётся кодом)' };
  const KIND = { choice: 'выбор', ok: 'успех', fail: 'провал', win: 'победа', lose: 'поражение', flee: 'бегство' };
  const short = (s, n) => { s = (s || '').replace(/\n/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
  function wrap(s, w, lines) {
    const words = String(s || '').split(/\s+/).filter(Boolean), out = []; let cur = '';
    for (const x of words) { if ((cur + ' ' + x).trim().length <= w) cur = (cur + ' ' + x).trim(); else { if (cur) out.push(cur); cur = x; } }
    if (cur) out.push(cur);
    if (out.length > lines) { out.length = lines; out[lines - 1] = short(out[lines - 1] + '…', w); }
    return out;
  }

  const T = {
    sec: null, sel: null, zoom: 1, draft: null, dirty: false,

    async init(el) {
      el.innerHTML = `
        <aside class="side" id="q-side"></aside>
        <div class="center">
          <div class="bar">
            <h2 id="q-title"></h2><span class="muted" id="q-stat"></span>
            <div class="grow"></div>
            <div class="legend"><span><i style="background:var(--edge)"></i>выбор</span><span><i style="background:var(--ok)"></i>успех / победа</span><span><i style="background:var(--bad)"></i>провал / поражение</span><span><i style="background:var(--warn)"></i>бегство</span></div>
            <button id="q-zo" title="Мельче">−</button><button id="q-zi" title="Крупнее">+</button>
            <button id="q-relayout" title="Убрать ручные положения блоков в этом разделе">Авто-раскладка</button>
            <button id="q-new" class="primary">+ Сцена</button>
          </div>
          <div class="sec-desc" id="q-desc"></div>
          <div class="flowwrap" id="q-flow"></div>
        </div>
        <aside class="drawer" id="q-panel"></aside>`;
      $('#q-side', el).addEventListener('click', (e) => { const it = e.target.closest('.it'); if (it) this.openSec(it.dataset.s); });
      $('#q-zi', el).onclick = () => this.setZoom(this.zoom * 1.2);
      $('#q-zo', el).onclick = () => this.setZoom(this.zoom / 1.2);
      $('#q-new', el).onclick = () => this.newScene();
      $('#q-relayout', el).onclick = () => this.relayout();
      const flow = $('#q-flow', el);
      flow.addEventListener('wheel', (e) => { if (e.ctrlKey) { e.preventDefault(); this.setZoom(this.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); } }, { passive: false });
      flow.addEventListener('mousedown', (e) => this.dragStart(e));
      const p = $('#q-panel', el);
      p.addEventListener('input', (e) => this.onPanelInput(e));
      p.addEventListener('change', (e) => this.onPanelInput(e));
      p.addEventListener('click', (e) => this.onPanelClick(e));
      await this.reload();
      this.ready = true;
    },

    async show() { if (this.stale) { this.stale = false; await this.reload(); } },

    async reload() {
      const d = await api('q:load');
      this.D = d;
      const W = {};
      for (const s of d.scenes) W[s.id] = { ...s, choices: [], combat: null };
      for (const c of d.choices) if (W[c.scene_id]) W[c.scene_id].choices.push(c);
      for (const c of d.combats) if (W[c.scene_id]) W[c.scene_id].combat = { ...c, foes: [] };
      for (const f of d.foes) if (W[f.scene_id] && W[f.scene_id].combat) W[f.scene_id].combat.foes.push(f.enemy_id);
      this.W = W;
      this.sections = d.sections.map((s) => ({ ...s, roots: d.roots.filter((r) => r.section_id === s.id) }));
      // сцены, до которых не дойти ни из одного раздела
      const reach = new Set();
      for (const s of this.sections) this.layout(s).order.forEach((k) => reach.add(k));
      const orphans = Object.keys(W).filter((k) => !reach.has(k));
      this.sections.push({ id: '__orph', title: 'Вне схемы', kind: 'extra', descr: 'Сцены, до которых нельзя дойти ни из одного раздела: не подключены или ведут из кода игры.', roots: orphans.map((k) => ({ scene_id: k })) });
      if (!this.sec || !this.sections.some((s) => s.id === this.sec)) this.sec = this.sections[0] && this.sections[0].id;
      this.drawSide();
      this.draw();
      if (this.sel && W[this.sel] && !this.dirty) this.openPanel(this.sel);
    },

    drawSide() {
      const grp = { main: 'Основная линия', side: 'Побочные', extra: 'Прочее' };
      let h = '';
      for (const k of ['main', 'side', 'extra']) {
        const list = this.sections.filter((s) => s.kind === k); if (!list.length) continue;
        h += `<h4>${grp[k]}</h4>` + list.map((s) => `<div class="it${s.id === this.sec ? ' on' : ''}" data-s="${s.id}" title="${esc(s.descr || '')}"><span>${esc(s.title)}</span><span class="n">${this.layout(s).order.length}</span></div>`).join('');
      }
      $('#q-side').innerHTML = h;
    },

    openSec(id) {
      if (this.dirty && !confirm('В сцене есть несохранённые правки. Перейти без сохранения?')) return;
      this.sec = id; this.sel = null; this.dirty = false; this.closePanel();
      $$('#q-side .it').forEach((x) => x.classList.toggle('on', x.dataset.s === id));
      this.draw();
      $('#q-flow').scrollTo(0, 0);
    },

    secObj() { return this.sections.find((s) => s.id === this.sec); },

    edges(k) {
      const s = this.W[k], out = [];
      s.choices.forEach((c) => {
        if (c.ck_skill) {
          const lb = `${c.text} · ${c.ck_skill}, СЛ ${c.ck_dc}`;
          if (c.ck_ok) out.push([c.ck_ok, 'ok', lb + ' · успех']);
          if (c.ck_fail) out.push([c.ck_fail, 'fail', lb + ' · провал']);
        } else if (c.go) out.push([c.go, 'choice', c.text + (c.cost ? ' (платно)' : '') + (c.has_cond ? ' (при условии)' : '')]);
      });
      if (s.combat) [['win', 'win', 'победа'], ['lose', 'lose', 'поражение'], ['flee', 'flee', 'бегство'], ['spare', 'win', 'пощадить']]
        .forEach(([key, kind, txt]) => { if (s.combat[key]) out.push([s.combat[key], kind, 'Бой: ' + txt]); });
      if (s.nxt) out.push([s.nxt, 'choice', 'Далее']);
      return out;
    },

    layout(sec) {
      const W = this.W, depth = {}, order = [], q = [];
      const go = () => { while (q.length) { const k = q.shift(); order.push(k); for (const [t] of this.edges(k)) if (W[t] && !(t in depth)) { depth[t] = depth[k] + 1; q.push(t); } } };
      const roots = sec.roots.map((r) => r.scene_id).filter((r) => W[r]);
      for (const r of roots) if (!(r in depth)) { depth[r] = 0; q.push(r); }
      go();
      for (const s of Object.values(W)) if (s.section === sec.id && !(s.id in depth)) { roots.push(s.id); depth[s.id] = 0; q.push(s.id); go(); }
      const E = {}; order.forEach((k) => { E[k] = this.edges(k); });
      return { roots, depth, order, E };
    },

    draw() {
      const sec = this.secObj(); if (!sec) return;
      const L2 = this.layout(sec);
      this.L = L2;
      $('#q-title').textContent = sec.title;
      const nck = L2.order.reduce((a, k) => a + this.W[k].choices.filter((c) => c.ck_skill).length, 0);
      const ncb = L2.order.filter((k) => this.W[k].combat).length;
      $('#q-stat').textContent = `${L2.order.length} сцен · проверок ${nck} · боёв ${ncb}`;
      $('#q-desc').innerHTML = esc(sec.descr || '') + (sec.loc ? ` <span class="tag">${esc(sec.loc)}</span>` : '') +
        sec.roots.filter((r) => r.hook).map((r) => ` <span class="tag" title="Вход: ${esc(r.scene_id)}">${esc(r.hook)}</span>`).join('');
      $('#q-flow').innerHTML = this.svg(sec, L2);
      this.setZoom(this.zoom);
    },

    svg(sec, L2) {
      const { roots, depth, order, E } = L2, W = this.W, layers = {};
      order.forEach((k) => (layers[depth[k]] = layers[depth[k]] || []).push(k));
      const terms = {};
      order.forEach((k) => E[k].forEach(([t]) => { if (!W[t]) terms[t] = Math.max(depth[k] + 1, terms[t] || 0); }));
      Object.entries(terms).forEach(([t, dd]) => (layers[dd] = layers[dd] || []).push('T:' + t));
      const maxd = Math.max(0, ...Object.keys(layers).map(Number)), pos = {};
      for (let l = 0; l <= maxd; l++) {
        const arr = layers[l] = layers[l] || [];
        if (l > 0) {
          const bary = (n) => { const ps = []; (layers[l - 1] || []).forEach((p) => { if (!p.startsWith('T:') && E[p].some(([t]) => t === n || 'T:' + t === n)) ps.push(pos[p]); }); return ps.length ? ps.reduce((a, b) => a + b) / ps.length : 1e9; };
          const oi = (n) => (order.indexOf(n) < 0 ? 999 : order.indexOf(n));
          arr.sort((a, b) => (bary(a) - bary(b)) || (oi(a) - oi(b)));
        }
        arr.forEach((n, i) => { pos[n] = i; });
      }
      const maxn = Math.max(1, ...Object.values(layers).map((v) => v.length));
      let H = maxn * (NH + GY) + GY + 10, Wd = 40 + (maxd + 1) * (NW + GX) - GX;
      const xy = {};
      for (let l = 0; l <= maxd; l++) {
        const arr = layers[l], tot = arr.length * (NH + GY) - GY, y0 = (H - tot) / 2;
        arr.forEach((n, i) => { xy[n] = [20 + l * (NW + GX), y0 + i * (NH + GY)]; });
      }
      for (const n of Object.keys(xy)) {
        const s = !n.startsWith('T:') && W[n];
        if (s && s.pos_x != null) { xy[n] = [s.pos_x, s.pos_y]; Wd = Math.max(Wd, s.pos_x + NW + 20); H = Math.max(H, s.pos_y + NH + 30); }
      }
      this.xy = xy; this.W0 = Wd; this.H0 = H;
      const o = [`<svg class="flow" id="q-svg" viewBox="0 0 ${Wd} ${H}" width="${Wd}" height="${H}"><defs>` +
        Object.keys(KIND).map((c) => `<marker id="a-${c}" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" class="mk-${c}"/></marker>`).join('') + '</defs><g id="q-edges">'];
      o.push(this.edgesSvg(order, E));
      o.push('</g>');
      for (const [n, [x, y]] of Object.entries(xy)) {
        if (n.startsWith('T:')) {
          const t = n.slice(2), lab = TERM[t] || t;
          o.push(`<g class="nd term" data-id="${esc(n)}" transform="translate(${x},${y})"><rect width="${NW}" height="${NH}" rx="26"/>` +
            wrap(lab, 26, 2).map((l, i) => `<text x="${NW / 2}" y="${22 + i * 15}" text-anchor="middle">${esc(l)}</text>`).join('') + '</g>');
          continue;
        }
        const s = W[n];
        let cls = 'nd';
        if (s.combat) cls += ' combat';
        if (s.choices.some((c) => c.ck_skill)) cls += ' check';
        if (roots.includes(n)) cls += ' root';
        if (s.is_new) cls += ' isnew';
        if (n === this.sel) cls += ' sel';
        const ln = wrap(s.title || n, 25, 2);
        o.push(`<g class="${cls}" data-id="${esc(n)}" transform="translate(${x},${y})"><title>${esc(short(s.text, 300))}</title><rect width="${NW}" height="${NH}" rx="6"/>` +
          ln.map((l, i) => `<text x="10" y="${18 + i * 15}">${esc(l)}</text>`).join('') +
          `<text class="id" x="10" y="${NH - 7}">${esc(n)}${s.combat ? ' · бой' : ''}</text></g>`);
      }
      o.push('</svg>');
      return o.join('');
    },

    edgesSvg(order, E) {
      const xy = this.xy, W = this.W, seen = new Set(), o = [];
      order.forEach((k) => E[k].forEach(([t, kd, lb]) => {
        const tk = W[t] ? t : 'T:' + t, key = k + '|' + tk + '|' + kd;
        if (seen.has(key) || !xy[tk] || !xy[k]) return; seen.add(key);
        const x1 = xy[k][0] + NW, y1 = xy[k][1] + NH / 2, x2 = xy[tk][0], y2 = xy[tk][1] + NH / 2;
        let d;
        if (xy[tk][0] <= xy[k][0]) {
          const a = xy[k][0] + NW / 2, b = xy[k][1], c = xy[tk][0] + NW / 2, e = xy[tk][1], top = Math.min(b, e) - 24;
          d = `M${a} ${b} C${a} ${top} ${c} ${top} ${c} ${e - 2}`;
        } else { const cx = (x2 - x1) / 2; d = `M${x1} ${y1} C${x1 + cx} ${y1} ${x2 - cx} ${y2} ${x2 - 2} ${y2}`; }
        o.push(`<path class="e e-${kd}" d="${d}" marker-end="url(#a-${kd})"><title>${esc(lb)}</title></path>`);
      }));
      return o.join('');
    },

    setZoom(z) {
      this.zoom = Math.min(2.5, Math.max(0.25, z));
      const s = $('#q-svg'); if (!s) return;
      s.setAttribute('width', this.W0 * this.zoom); s.setAttribute('height', this.H0 * this.zoom);
    },

    // ---------------------------------------------- перетаскивание блоков
    dragStart(e) {
      const g = e.target.closest('.nd'); if (!g || e.button !== 0) return;
      const id = g.dataset.id;
      if (id.startsWith('T:')) return;
      const start = [e.clientX, e.clientY], p0 = [...this.xy[id]];
      let moved = false;
      const move = (ev) => {
        const dx = (ev.clientX - start[0]) / this.zoom, dy = (ev.clientY - start[1]) / this.zoom;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        moved = true;
        this.xy[id] = [Math.max(0, p0[0] + dx), Math.max(0, p0[1] + dy)];
        g.setAttribute('transform', `translate(${this.xy[id][0]},${this.xy[id][1]})`);
        $('#q-edges').innerHTML = this.edgesSvg(this.L.order, this.L.E);
      };
      const up = async () => {
        window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
        if (!moved) { this.select(id); return; }
        const [x, y] = this.xy[id].map(Math.round);
        this.W[id].pos_x = x; this.W[id].pos_y = y;
        try { await api('q:pos', id, x, y); } catch (er) { App.toast(er.message, true); }
      };
      window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
    },

    async relayout() {
      const ids = this.L.order.filter((k) => this.W[k].pos_x != null);
      if (!ids.length) { App.toast('В этом разделе блоки и так расставлены автоматически'); return; }
      await api('q:resetLayout', ids);
      ids.forEach((k) => { this.W[k].pos_x = null; this.W[k].pos_y = null; });
      this.draw();
    },

    select(id) {
      if (this.dirty && id !== this.sel && !confirm('В сцене есть несохранённые правки. Открыть другую без сохранения?')) return;
      this.sel = id; this.dirty = false;
      $$('#q-svg .nd').forEach((g) => g.classList.toggle('sel', g.dataset.id === id));
      this.openPanel(id);
      const xy = this.xy && this.xy[id], f = $('#q-flow');
      if (xy && f) {
        const x = xy[0] * this.zoom, y = xy[1] * this.zoom;
        if (x < f.scrollLeft || x + NW * this.zoom > f.scrollLeft + f.clientWidth || y < f.scrollTop || y + NH * this.zoom > f.scrollTop + f.clientHeight)
          f.scrollTo({ left: Math.max(0, x - f.clientWidth / 2 + NW * this.zoom / 2), top: Math.max(0, y - f.clientHeight / 2), behavior: 'smooth' });
      }
    },

    // ------------------------------------------------------------ редактор
    closePanel() { $('#q-panel').classList.remove('on'); $('#q-panel').innerHTML = ''; },

    targetOpts(cur) {
      const here = this.L ? this.L.order : [];
      const inSec = new Set(here);
      const opt = (v, t) => `<option value="${esc(v)}"${v === (cur || '') ? ' selected' : ''}>${esc(t)}</option>`;
      let h = opt('', '— нет —');
      h += '<optgroup label="Служебные">' + ['@hub', '@bg', '@arrive'].map((t) => opt(t, TERM[t])).join('') + '</optgroup>';
      h += '<optgroup label="В этом разделе">' + here.map((k) => opt(k, `${this.W[k].title || k} · ${k}`)).join('') + '</optgroup>';
      h += '<optgroup label="Другие сцены">' + Object.keys(this.W).filter((k) => !inSec.has(k)).map((k) => opt(k, `${this.W[k].title || k} · ${k}`)).join('') + '</optgroup>';
      if (cur && !this.W[cur] && !TERM[cur]) h += opt(cur, cur + ' (нет такой сцены)');
      return h;
    },

    openPanel(id) {
      const src = this.W[id]; if (!src) { this.closePanel(); return; }
      this.draft = JSON.parse(JSON.stringify(src));
      this.drawPanel();
    },

    drawPanel() {
      const s = this.draft, D = this.D;
      const locs = '<option value="">— нет —</option>' + D.locations.map((l) => `<option value="${l.id}"${l.id === s.loc ? ' selected' : ''}>${esc(l.name || l.id)} · ${l.id}</option>`).join('');
      const quests = '<option value="">— нет —</option>' + D.quests.map((q) => `<option value="${q.id}"${q.id === s.quest_id ? ' selected' : ''}>${esc(q.name)}</option>`).join('');
      let h = `<div class="form"><h3>${esc(s.title || s.id)}</h3><div class="muted">${esc(s.id)}${s.is_new ? ' · новая сцена (в игре её ещё нет)' : ''}${this.dirty ? ' · <b style="color:var(--warn)">не сохранено</b>' : ''}</div>`;
      h += `<div class="fgrid" style="margin-top:12px">
        <div class="fld"><label>Заголовок</label><input data-f="title" value="${esc(s.title)}"${s.fnti ? ' disabled title="Заголовок собирается кодом игры"' : ''}></div>
        <div class="fld"><label>Место</label><select data-f="loc">${locs}</select></div>
        <div class="fld"><label>Квест (из БЗ)</label><select data-f="quest_id">${quests}</select></div>
        <div class="fld"><label>Глава</label><input type="number" data-f="chap" value="${esc(s.chap)}"></div>
        <div class="fld wide"><label>Текст сцены</label><textarea data-f="text" rows="11"${s.fnt ? ' disabled' : ''}>${esc(s.text)}</textarea>
        <div class="hint">${(s.text || '').length} зн.${s.fnt ? ' · текст собирается кодом игры, править нельзя' : ''} · <code>{{f:флаг|текст}}</code> — показывается при флаге, <code>{{!f:флаг|…}}</code> — без флага, <code>{{h:герой|…}}</code> — для героя.</div></div>
      </div>`;
      // бой
      h += '<div class="sub">Бой</div>';
      if (s.combat) {
        const enemies = D.enemies.map((e) => `<option value="${e.id}">${esc(e.name || e.id)}</option>`).join('');
        h += '<datalist id="q-dl-en">' + enemies + '</datalist>';
        h += `<div class="fld"><label>Враги (id через запятую)</label><input data-cb="foes" list="q-dl-en" value="${esc(s.combat.foes.join(', '))}"></div>`;
        const unknown = s.combat.foes.filter((f) => !D.enemies.some((e) => e.id === f));
        if (unknown.length) h += `<div class="hint bad" style="margin:-6px 0 8px">Нет в таблице врагов: ${unknown.map(esc).join(', ')}</div>`;
        h += '<div class="fgrid">' + [['win', 'Победа →'], ['lose', 'Поражение →'], ['flee', 'Бегство →'], ['spare', 'Пощадить →']]
          .map(([k, lab]) => `<div class="fld"><label>${lab}</label><select data-cbt="${k}">${this.targetOpts(s.combat[k])}</select></div>`).join('') + '</div>';
        h += '<div class="acts"><button class="danger" data-a="rmcombat">Убрать бой</button></div>';
      } else h += '<div class="acts"><button data-a="addcombat">+ Добавить бой</button></div>';
      // выборы
      h += `<div class="sub">Выборы (${s.choices.length})</div>`;
      h += `<div class="fld"><label>Далее (переход без выбора)</label><select data-f="nxt">${this.targetOpts(s.nxt)}</select></div>`;
      s.choices.forEach((c, i) => {
        const tags = (c.has_cond ? '<span class="tag" title="Условие появления задано кодом игры">по условию</span>' : '') +
          (c.has_act ? '<span class="tag" title="При выборе выполняется код игры">+ действие в коде</span>' : '') + (c.once ? '<span class="tag">один раз</span>' : '');
        h += `<div class="cho" data-c="${i}"><div class="fgrid"><div class="fld wide"><label>Текст выбора</label><input data-k="text" value="${esc(c.text)}"></div>
          <div class="fld"><label>Тип</label><select data-k="kind"><option value="go"${c.ck_skill ? '' : ' selected'}>Обычный переход</option><option value="ck"${c.ck_skill ? ' selected' : ''}>Проверка навыка</option></select></div>
          <div class="fld"><label>Цена (медь)</label><input type="number" min="0" data-k="cost" value="${esc(c.cost || '')}"></div>`;
        if (c.ck_skill) {
          h += `<div class="fld"><label>Навык</label><select data-k="ck_skill">${D.skills.map((x) => `<option${x === c.ck_skill ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
            <div class="fld"><label>Сложность</label><input type="number" min="1" max="30" data-k="ck_dc" value="${esc(c.ck_dc)}"></div>
            <div class="fld"><label>Успех →</label><select data-k="ck_ok">${this.targetOpts(c.ck_ok)}</select></div>
            <div class="fld"><label>Провал →</label><select data-k="ck_fail">${this.targetOpts(c.ck_fail)}</select></div>`;
        } else h += `<div class="fld wide"><label>Ведёт в</label><select data-k="go">${this.targetOpts(c.go)}</select></div>`;
        h += `</div>${tags ? `<div class="tags">${tags}</div>` : ''}<div class="acts" style="margin-top:4px"><button data-a="up" title="Выше">↑</button><button data-a="down" title="Ниже">↓</button><button class="danger" data-a="delc">Удалить выбор</button></div></div>`;
      });
      h += '<div class="acts"><button data-a="addc">+ Добавить выбор</button></div>';
      h += `<div class="acts" style="border-top:1px solid var(--line);padding-top:12px"><button class="primary" data-a="save">Сохранить сцену</button><button data-a="revert">Отменить правки</button>${s.is_new ? '<button class="danger" data-a="rmscene">Удалить сцену</button>' : ''}<button data-a="close">Закрыть</button></div>`;
      if (!s.is_new) h += '<p class="hint">Сцену игры нельзя удалить. Чтобы она пропала из хода игры, уберите ведущие в неё переходы.</p>';
      h += '</div>';
      const p = $('#q-panel'); p.innerHTML = h; p.classList.add('on');
    },

    markDirty() { if (!this.dirty) { this.dirty = true; const m = $('#q-panel .muted'); if (m && !m.innerHTML.includes('не сохранено')) m.innerHTML += ' · <b style="color:var(--warn)">не сохранено</b>'; } },

    onPanelInput(e) {
      const t = e.target, s = this.draft; if (!s) return;
      if (t.dataset.f) { s[t.dataset.f] = t.type === 'number' ? (t.value === '' ? null : Number(t.value)) : t.value; this.markDirty(); return; }
      if (t.dataset.cb === 'foes') { s.combat.foes = t.value.split(',').map((x) => x.trim()).filter(Boolean); this.markDirty(); return; }
      if (t.dataset.cbt) { s.combat[t.dataset.cbt] = t.value; this.markDirty(); return; }
      const box = t.closest('.cho'); if (!box || !t.dataset.k) return;
      const c = s.choices[Number(box.dataset.c)], k = t.dataset.k;
      if (k === 'kind') {
        if (e.type !== 'change') return;
        if (t.value === 'ck') { c.ck_skill = this.D.skills[0]; c.ck_dc = 10; c.ck_ok = c.go; c.ck_fail = c.go; c.go = null; }
        else { c.go = c.ck_ok; c.ck_skill = c.ck_dc = c.ck_ok = c.ck_fail = null; }
        this.markDirty(); this.drawPanel(); return;
      }
      c[k] = t.type === 'number' ? (t.value === '' ? null : Number(t.value)) : t.value;
      this.markDirty();
    },

    async onPanelClick(e) {
      const a = e.target.dataset.a; if (!a) return;
      const s = this.draft;
      const box = e.target.closest('.cho'), i = box ? Number(box.dataset.c) : -1;
      try {
        if (a === 'addc') { s.choices.push({ text: 'Новый выбор', go: '' }); this.markDirty(); this.drawPanel(); }
        if (a === 'delc') { s.choices.splice(i, 1); this.markDirty(); this.drawPanel(); }
        if (a === 'up' && i > 0) { [s.choices[i - 1], s.choices[i]] = [s.choices[i], s.choices[i - 1]]; this.markDirty(); this.drawPanel(); }
        if (a === 'down' && i < s.choices.length - 1) { [s.choices[i + 1], s.choices[i]] = [s.choices[i], s.choices[i + 1]]; this.markDirty(); this.drawPanel(); }
        if (a === 'addcombat') { s.combat = { foes: [], win: '', lose: '', flee: '', spare: '' }; this.markDirty(); this.drawPanel(); }
        if (a === 'rmcombat') { s.combat = null; this.markDirty(); this.drawPanel(); }
        if (a === 'revert') { this.dirty = false; this.openPanel(s.id); }
        if (a === 'close') { if (this.dirty && !confirm('Закрыть без сохранения?')) return; this.dirty = false; this.sel = null; this.closePanel(); this.draw(); }
        if (a === 'save') {
          await api('q:saveScene', s);
          this.dirty = false; App.toast('Сцена сохранена'); await App.changed('quests'); await this.reload(); this.openPanel(s.id);
        }
        if (a === 'rmscene') {
          if (!confirm('Удалить сцену ' + s.id + '?')) return;
          await api('q:deleteScene', s.id); this.dirty = false; this.sel = null; this.closePanel(); App.toast('Сцена удалена'); await App.changed('quests'); await this.reload();
        }
      } catch (er) { App.toast(er.message, true); }
    },

    async newScene() {
      const sec = this.secObj();
      if (!sec || sec.id === '__orph') { App.toast('Выберите раздел, в который добавить сцену', true); return; }
      const base = (sec.roots[0] && sec.roots[0].scene_id.split('_')[0]) || sec.id;
      let n = 1; while (this.W[`${base}_new${n}`]) n++;
      const id = prompt('id новой сцены (латиница, без пробелов)', `${base}_new${n}`);
      if (!id) return;
      if (!/^[a-z0-9_]+$/i.test(id)) { App.toast('id: только латиница, цифры и _', true); return; }
      if (this.W[id]) { App.toast('Сцена с таким id уже есть', true); return; }
      const chap = this.L.order.length ? this.W[this.L.order[0]].chap : null;
      try {
        await api('q:saveScene', { id, title: 'Новая сцена', text: '', section: sec.id, is_new: 1, chap, choices: [] });
        await App.changed('quests'); await this.reload(); this.select(id);
      } catch (er) { App.toast(er.message, true); }
    },
  };
  App.tabs.quests = T;
})();
