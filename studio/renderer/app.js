'use strict';
// Оболочка Studio: вкладки, общие помощники, проверка, журнал, запись в seed.
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const api = (name, ...a) => window.studio.call(name, ...a);
const L = window.LABELS;
const tl = (t) => L.tables[t] || t;
const cl = (c) => L.cols[c] || c;

const App = {
  tabs: {}, // name -> {init(el), show(), refresh()}
  current: 'bz',
  schema: null,

  setTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem('theme', t);
  },

  async start() {
    this.setTheme(localStorage.getItem('theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
    $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) this.show(b.dataset.tab); });
    $('#b-seed').onclick = () => this.writeSeed();
    $('#b-checks').onclick = () => this.showChecks();
    $('#b-journal').onclick = () => this.showJournal();
    $('#b-more').onclick = (e) => { e.stopPropagation(); $('#more').hidden = !$('#more').hidden; };
    document.addEventListener('click', () => { $('#more').hidden = true; });
    $('#more').addEventListener('click', (e) => { const a = e.target.dataset.act; if (a) this.menu(a); });
    $('#b-pick').onclick = () => this.menu('pick');
    $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) this.closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeModal();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); this.writeSeed(); }
    });
    const info = await api('project:info');
    if (!info) { $('#noproject').hidden = false; return; }
    await this.load();
  },

  async load() {
    $('#noproject').hidden = true;
    this.schema = await api('db:schema');
    this.byName = Object.fromEntries(this.schema.map((t) => [t.name, t]));
    for (const [name, t] of Object.entries(this.tabs)) {
      t.el = $('#tab-' + name);
      await t.init(t.el);
    }
    this.show(this.current);
    this.status();
  },

  show(name) {
    this.current = name;
    $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
    $$('.tab').forEach((s) => s.classList.toggle('on', s.id === 'tab-' + name));
    if (this.tabs[name] && this.tabs[name].show) this.tabs[name].show();
  },

  async status() {
    const i = await api('project:info');
    if (!i) return;
    const p = $('#pending');
    p.textContent = i.pending ? `не записано в seed: ${i.pending}` : 'seed актуален';
    p.classList.toggle('dirty', !!i.pending); p.classList.toggle('ok', !i.pending);
    p.title = 'Папка проекта: ' + i.root;
  },

  // после любой правки: обновить счётчик и пометить остальные вкладки устаревшими
  async changed(from) {
    this.schema = await api('db:schema');
    this.byName = Object.fromEntries(this.schema.map((t) => [t.name, t]));
    for (const [n, t] of Object.entries(this.tabs)) if (n !== from) t.stale = true;
    this.status();
  },

  async writeSeed() {
    try {
      const r = await api('db:writeSeed');
      this.toast(`Записано в db/seed: ${r.files} файлов, ${r.rows} строк. Теперь изменения можно закоммитить.`);
      this.status();
    } catch (e) { this.toast(e.message, true); }
  },

  async menu(a) {
    $('#more').hidden = true;
    if (a.startsWith('theme-')) { this.setTheme(a.slice(6)); return; }
    try {
      if (a === 'rebuild') {
        if (!confirm('Пересобрать рабочую базу из db/seed? Правки, не записанные в seed, пропадут.')) return;
        await api('db:rebuild'); await this.reloadAll(); this.toast('База пересобрана из seed');
      } else if (a === 'pick') {
        const r = await api('project:pick'); if (r) { await this.reloadAll(); this.toast('Открыт проект ' + r.root); }
      } else if (a === 'reveal') await api('project:reveal');
    } catch (e) { this.toast(e.message, true); }
  },

  async reloadAll() {
    for (const t of Object.values(this.tabs)) t.ready = false;
    await this.load();
  },

  modal(title, html) {
    $('#modal h3').textContent = title;
    $('#modal .mb').innerHTML = html;
    $('#modal').hidden = false;
    return $('#modal .mb');
  },
  closeModal() { $('#modal').hidden = true; },

  toast(msg, bad) {
    const t = $('#toast');
    t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
    clearTimeout(this._tt); this._tt = setTimeout(() => { t.hidden = true; }, bad ? 6000 : 3500);
  },

  async showChecks() {
    const res = await api('db:checks');
    const total = res.reduce((a, r) => a + r.missing.length, 0);
    let h = `<p class="muted">Ссылки на id, которых нет в таблицах. ${total ? 'Всего: ' + total : 'Битых ссылок нет.'}</p>`;
    for (const r of res) {
      h += `<div class="chk"><b class="${r.missing.length ? 'no' : 'ok'}">${r.missing.length ? '✗' : '✓'}</b> ${esc(r.label)}`;
      if (r.missing.length) {
        h += ` — нет в «${esc(tl(r.target))}»: ${r.missing.length}<ul>` +
          r.missing.map((m) => `<li><code>${esc(m.id)}</code> используется в: ${m.usedIn.slice(0, 6).map(esc).join(', ')}${m.usedIn.length > 6 ? '…' : ''}</li>`).join('') + '</ul>';
      }
      h += '</div>';
    }
    this.modal('Проверка ссылок', h);
  },

  async showJournal() {
    const rows = await api('db:journal');
    const act = { insert: 'добавлено', update: 'изменено', delete: 'удалено', scene: 'сцена', 'scene-new': 'новая сцена', set: 'баланс', balance: 'из пакета' };
    let h = '<p class="muted">Последние 200 правок. «Откатить» возвращает запись в состояние до правки.</p><table class="mini"><tr><th>Когда</th><th>Таблица</th><th>Запись</th><th>Что</th><th>В seed</th><th></th></tr>';
    for (const r of rows) {
      const key = Object.values(JSON.parse(r.row_key)).join(' · ');
      const canUndo = r.tbl !== 'scenes' && r.tbl !== 'balance_overrides' && !r.action.startsWith('undo');
      h += `<tr><td>${esc(new Date(r.ts).toLocaleString('ru-RU'))}</td><td>${esc(tl(r.tbl))}</td><td><code>${esc(key)}</code></td>` +
        `<td>${esc(act[r.action] || r.action)}</td><td>${r.dumped ? '✓' : ''}</td><td>${canUndo ? `<button data-undo="${r.id}">Откатить</button>` : ''}</td></tr>`;
    }
    h += '</table>';
    const el = this.modal('Журнал правок', rows.length ? h : '<p class="muted">Правок пока нет.</p>');
    el.addEventListener('click', async (e) => {
      const id = e.target.dataset.undo; if (!id) return;
      try { await api('db:undo', Number(id)); this.toast('Правка откачена'); await this.changed(); for (const t of Object.values(this.tabs)) t.stale = true; this.show(this.current); this.showJournal(); } catch (er) { this.toast(er.message, true); }
    });
  },
};
window.App = App;
window.addEventListener('DOMContentLoaded', () => App.start().catch((e) => App.toast(e.message, true)));
