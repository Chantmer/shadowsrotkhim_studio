'use strict';
// Вкладка «Баланс»: пакеты правок поверх базы, расчётные показатели, экономика крафта.
// Базовые данные не меняются, пока пакет не «применён».
(() => {
  const avgDice = (n, d, b) => (n && d ? n * (d + 1) / 2 : 0) + (b || 0);
  const r1 = (x) => (x == null || !Number.isFinite(x) ? null : Math.round(x * 10) / 10);
  // шанс попасть по КД с бонусом атаки (к20 ≥ КД − атака), 5%..95%
  const hit = (atk, kd) => Math.min(0.95, Math.max(0.05, (21 - ((kd || 10) - (atk || 0))) / 20));

  const VIEWS = {
    enemies: {
      title: 'Враги', table: 'enemies', filter: () => true,
      fields: ['hp', 'hp_b', 'kd', 'kd_b', 'atk', 'dmg_n', 'dmg_d', 'dmg_b', 'xp', 'cu_min', 'cu_max'],
      calc: [
        ['Урон за удар', (r) => r1(avgDice(r.dmg_n, r.dmg_d, r.dmg_b)), 'Средний урон: кубы × (грани + 1) / 2 + бонус'],
        ['Урон/ход vs КД 14', (r, ctx) => r1(avgDice(r.dmg_n, r.dmg_d, r.dmg_b) * hit(r.atk, ctx.kd)), 'Средний урон за ход по цели с выбранным КД с учётом шанса попасть'],
        ['Ходов выжить', (r, ctx) => { const dpt = avgDice(ctx.hdn, ctx.hdd, ctx.hdb) * hit(ctx.hatk, r.kd); return dpt ? r1(((r.hp || 0) + (r.hp_b || 0)) / dpt) : null; }, 'Сколько ходов враг выдержит против эталонного героя (настройки выше)'],
        ['Опыт / HP', (r) => r1((r.xp || 0) / Math.max(1, (r.hp || 0) + (r.hp_b || 0))), ''],
      ],
    },
    weapons: {
      title: 'Оружие', table: 'items', filter: (r) => r.kind === 'weapon',
      fields: ['price', 'weight', 'dur', 'atk', 'dice_n', 'dice_d', 'dice_b'],
      calc: [
        ['Урон за удар', (r) => r1(avgDice(r.dice_n, r.dice_d, r.dice_b)), ''],
        ['Урон/ход vs КД 14', (r, ctx) => r1(avgDice(r.dice_n, r.dice_d, r.dice_b) * hit((r.atk || 0) + ctx.hatk, ctx.kd)), 'С бонусом атаки эталонного героя'],
        ['Цена за ед. урона', (r) => { const a = avgDice(r.dice_n, r.dice_d, r.dice_b); return a ? r1((r.price || 0) / a) : null; }, ''],
      ],
    },
    armor: {
      title: 'Броня', table: 'items', filter: (r) => r.kind === 'armor',
      fields: ['price', 'weight', 'dur', 'defense'],
      calc: [['Цена за ед. защиты', (r) => (r.defense ? r1((r.price || 0) / r.defense) : null), '']],
    },
    consumables: { title: 'Расходники', table: 'items', filter: (r) => r.kind === 'consumable', fields: ['price', 'weight', 'shelf_r'], calc: [] },
    materials: { title: 'Материалы', table: 'items', filter: (r) => r.kind === 'material', fields: ['price', 'weight'], calc: [] },
  };

  const T = {
    view: 'enemies', pack: null, ctx: { kd: 14, hatk: 4, hdn: 1, hdd: 8, hdb: 2 },

    async init(el) {
      el.innerHTML = `
        <aside class="side" id="bal-side"></aside>
        <div class="center">
          <div class="bar">
            <h2 id="bal-title"></h2>
            <select id="bal-view" style="width:auto">${Object.entries(VIEWS).map(([k, v]) => `<option value="${k}">${v.title}</option>`).join('')}<option value="craft">Экономика крафта</option></select>
            <span class="muted">Эталон: КД цели</span><input id="bal-kd" type="number" style="width:60px" value="${this.ctx.kd}">
            <span class="muted">атака героя</span><input id="bal-hatk" type="number" style="width:60px" value="${this.ctx.hatk}">
            <span class="muted">урон героя</span><input id="bal-hdmg" style="width:80px" value="1d8+2" title="Например 1d8+2">
            <div class="grow"></div>
            <input type="search" id="bal-q" placeholder="Поиск…">
          </div>
          <div class="bal-note" id="bal-note"></div>
          <div class="grid" id="bal-grid"></div>
        </div>`;
      $('#bal-view', el).onchange = (e) => { this.view = e.target.value; this.draw(); };
      $('#bal-q', el).oninput = () => this.draw();
      $('#bal-kd', el).oninput = (e) => { this.ctx.kd = Number(e.target.value) || 10; this.draw(); };
      $('#bal-hatk', el).oninput = (e) => { this.ctx.hatk = Number(e.target.value) || 0; this.draw(); };
      $('#bal-hdmg', el).oninput = (e) => {
        const m = e.target.value.replace(/\s/g, '').match(/^(\d+)d(\d+)([+-]\d+)?$/i);
        e.target.classList.toggle('bad-ref', !m);
        if (m) { this.ctx.hdn = +m[1]; this.ctx.hdd = +m[2]; this.ctx.hdb = +(m[3] || 0); this.draw(); }
      };
      $('#bal-side', el).addEventListener('click', (e) => this.onSide(e));
      $('#bal-grid', el).addEventListener('change', (e) => this.onCell(e));
      await this.reload();
      this.ready = true;
    },

    async show() { if (this.stale) { this.stale = false; await this.reload(); } },

    async reload() {
      const [bal, enemies, items, recipes, mats] = await Promise.all([
        api('bal:load'), api('db:rows', 'enemies'), api('db:rows', 'items'), api('db:rows', 'recipes'), api('db:rows', 'recipe_materials'),
      ]);
      this.bal = bal; this.base = { enemies, items }; this.recipes = recipes; this.mats = mats;
      if (this.pack && !bal.packs.some((p) => p.id === this.pack)) this.pack = null;
      this.drawSide(); this.draw();
    },

    ov(entity, id, field) {
      if (!this.pack) return undefined;
      const o = this.bal.overrides.find((x) => x.pack_id === this.pack && x.entity === entity && x.entity_id === id && x.field === field);
      return o ? JSON.parse(o.value) : undefined;
    },
    // строка с учётом правок выбранного пакета
    eff(entity, r) {
      if (!this.pack) return r;
      const out = { ...r };
      for (const o of this.bal.overrides) if (o.pack_id === this.pack && o.entity === entity && o.entity_id === r.id) out[o.field] = JSON.parse(o.value);
      return out;
    },

    drawSide() {
      const cnt = (p) => this.bal.overrides.filter((o) => o.pack_id === p).length;
      let h = '<h4>Пакеты баланса</h4>';
      h += `<div class="it${this.pack ? '' : ' on'}" data-p=""><span>Базовые данные</span><span class="n">только просмотр</span></div>`;
      h += this.bal.packs.map((p) => `<div class="it${p.id === this.pack ? ' on' : ''}" data-p="${p.id}"><span>${esc(p.name)}</span><span class="n">${cnt(p.id)}</span></div>`).join('');
      h += '<div style="padding:10px 14px;display:flex;flex-direction:column;gap:6px"><button data-a="new">+ Новый пакет</button>';
      if (this.pack) h += '<button data-a="rename">Переименовать</button><button data-a="apply" class="primary" title="Записать значения пакета в базовые данные">Применить к базе</button><button data-a="del" class="danger">Удалить пакет</button>';
      h += '</div>';
      $('#bal-side').innerHTML = h;
    },

    async onSide(e) {
      const it = e.target.closest('.it');
      if (it) { this.pack = it.dataset.p || null; this.drawSide(); this.draw(); return; }
      const a = e.target.dataset.a; if (!a) return;
      try {
        if (a === 'new') { const n = prompt('Название пакета', 'Эксперимент ' + (this.bal.packs.length + 1)); if (!n) return; this.pack = await api('bal:createPack', n); }
        if (a === 'rename') { const p = this.bal.packs.find((x) => x.id === this.pack); const n = prompt('Название пакета', p.name); if (!n) return; await api('bal:renamePack', this.pack, n); }
        if (a === 'del') { if (!confirm('Удалить пакет со всеми правками?')) return; await api('bal:deletePack', this.pack); this.pack = null; }
        if (a === 'apply') {
          const n = this.bal.overrides.filter((o) => o.pack_id === this.pack).length;
          if (!confirm(`Записать ${n} значений пакета в базовые данные? Пакет после этого удалится.`)) return;
          await api('bal:apply', this.pack); this.pack = null; App.toast('Пакет применён к базе');
        }
        await App.changed('balance'); await this.reload();
      } catch (er) { App.toast(er.message, true); }
    },

    async onCell(e) {
      const t = e.target; if (!t.dataset.f || !this.pack) return;
      const v = t.value === '' ? null : Number(t.value);
      const base = this.base[t.dataset.e === 'items' ? 'items' : 'enemies'].find((r) => r.id === t.dataset.id);
      const val = v === base[t.dataset.f] ? null : v; // вернули базовое значение — правка не нужна
      try { await api('bal:set', this.pack, t.dataset.e, t.dataset.id, t.dataset.f, val); await App.changed('balance'); await this.reload(); } catch (er) { App.toast(er.message, true); }
    },

    draw() {
      if (this.view === 'craft') return this.drawCraft();
      const V = VIEWS[this.view], q = ($('#bal-q').value || '').toLowerCase();
      $('#bal-title').textContent = 'Баланс';
      $('#bal-note').innerHTML = this.pack
        ? 'Правки пакета не меняют базу, пока пакет не применён. Синие значения отличаются от базы, стрелка показывает изменение. Очистите ячейку или верните старое число, чтобы убрать правку.'
        : 'Это базовые данные. Чтобы попробовать другие числа, создайте пакет слева: правки в нём не трогают базу. Полноценный симулятор боёв появится после переноса правил боя в Godot.';
      const rows = this.base[V.table].filter(V.filter).filter((r) => !q || (r.id + ' ' + (r.name || '')).toLowerCase().includes(q));
      let h = '<table class="g"><thead><tr><th>id</th><th>Название</th>' + V.fields.map((f) => `<th title="${f}">${esc(cl(f))}</th>`).join('') +
        V.calc.map(([n, , tip]) => `<th title="${esc(tip)}" style="color:var(--acc2)">${esc(n)}</th>`).join('') + '</tr></thead><tbody>';
      for (const r0 of rows) {
        const r = this.eff(V.table, r0);
        h += `<tr><td>${esc(r.id)}</td><td>${esc(r.name || '')}</td>`;
        for (const f of V.fields) {
          const o = this.ov(V.table, r.id, f), changed = o !== undefined;
          const delta = changed && typeof r0[f] === 'number' ? o - r0[f] : 0;
          if (this.pack) h += `<td class="edit num${changed ? ' ov' : ''}" title="База: ${r0[f] ?? '—'}"><input type="number" step="any" data-e="${V.table}" data-id="${esc(r.id)}" data-f="${f}" value="${r[f] ?? ''}"${changed ? ' style="color:var(--chg);border-color:var(--chg)"' : ''}>${delta ? `<span class="delta ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '+' : ''}${r1(delta)}</span>` : ''}</td>`;
          else h += `<td class="num${r[f] == null ? ' null' : ''}">${r[f] ?? '—'}</td>`;
        }
        for (const [, fn] of V.calc) {
          const v = fn(r, this.ctx), b = this.pack ? fn(r0, this.ctx) : v;
          const d = v != null && b != null ? r1(v - b) : 0;
          h += `<td class="num">${v ?? '—'}${d ? `<span class="delta ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</span>` : ''}</td>`;
        }
        h += '</tr>';
      }
      $('#bal-grid').innerHTML = h + '</tbody></table>';
    },

    drawCraft() {
      const q = ($('#bal-q').value || '').toLowerCase();
      const items = Object.fromEntries(this.base.items.map((r) => [r.id, this.eff('items', r)]));
      $('#bal-title').textContent = 'Экономика крафта';
      $('#bal-note').innerHTML = 'Себестоимость: сумма цен материалов. Выход: цена результата × количество. Цены берутся с учётом выбранного пакета. Красная маржа: крафт в убыток, предметы без цены отмечены «?».';
      const rows = [];
      for (const rc of this.recipes) {
        const mats = this.mats.filter((m) => m.recipe_id === rc.id);
        let cost = 0, unknown = 0;
        for (const m of mats) { const it = items[m.item_id]; if (!it || it.price == null) unknown++; else cost += it.price * m.qty; }
        const out = items[rc.out_item];
        const value = out && out.price != null ? out.price * (rc.qty || 1) : null;
        if (q && !(rc.id + ' ' + (rc.name || '') + ' ' + (rc.out_item || '')).toLowerCase().includes(q)) continue;
        rows.push({ rc, mats, cost, unknown, value, margin: value != null ? value - cost : null });
      }
      rows.sort((a, b) => (a.margin ?? 1e9) - (b.margin ?? 1e9));
      let h = '<table class="g"><thead><tr><th>Рецепт</th><th>Навык</th><th>Ур.</th><th>Результат</th><th>Материалы</th><th>Себестоимость</th><th>Выход</th><th>Маржа</th><th>Маржа %</th></tr></thead><tbody>';
      for (const x of rows) {
        const mt = x.mats.map((m) => `${items[m.item_id] ? esc(items[m.item_id].name || m.item_id) : `<span style="color:var(--bad)">${esc(m.item_id)}</span>`} ×${m.qty}`).join(', ');
        const pct = x.margin != null && x.cost ? Math.round((x.margin / x.cost) * 100) : null;
        h += `<tr><td title="${esc(x.rc.id)}">${esc(x.rc.name || x.rc.id)}</td><td>${esc(x.rc.skill || '')}</td><td class="num">${x.rc.level ?? ''}</td><td>${esc(x.rc.out_item || '')}${x.rc.qty > 1 ? ' ×' + x.rc.qty : ''}</td>` +
          `<td title="${esc(mt.replace(/<[^>]+>/g, ''))}">${mt}</td><td class="num">${x.cost}${x.unknown ? ' ?' : ''}</td><td class="num">${x.value ?? '?'}</td>` +
          `<td class="num" style="color:${x.margin == null ? 'inherit' : x.margin < 0 ? 'var(--bad)' : 'var(--ok)'}">${x.margin ?? '—'}</td><td class="num">${pct == null ? '—' : pct + '%'}</td></tr>`;
      }
      $('#bal-grid').innerHTML = h + '</tbody></table>';
    },
  };
  App.tabs.balance = T;
})();
