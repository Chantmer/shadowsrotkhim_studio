'use strict';
// Главный процесс Studio: окно, выбор папки проекта, мост к базе.
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { Studio } = require('./service');

let win = null;
let studio = null;
const cfgFile = () => path.join(app.getPath('userData'), 'studio.json');
const readCfg = () => { try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch { return {}; } };
const writeCfg = (c) => { fs.mkdirSync(path.dirname(cfgFile()), { recursive: true }); fs.writeFileSync(cfgFile(), JSON.stringify(c, null, 2)); };
const isProject = (dir) => !!dir && fs.existsSync(path.join(dir, 'db', 'schema.sql'));

// Папка проекта: переданная в аргументах, запомненная, или сама папка репозитория (режим разработки).
function findRoot() {
  const arg = process.argv.find((a) => a.startsWith('--project='));
  if (arg) return arg.slice('--project='.length);
  const cfg = readCfg();
  if (isProject(cfg.root)) return cfg.root;
  const dev = path.resolve(__dirname, '..');
  if (!app.isPackaged && isProject(dev)) return dev;
  // Портативный exe распаковывается во временную папку; настоящая папка exe — в PORTABLE_EXECUTABLE_DIR.
  const exeDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
  for (const d of [exeDir, path.dirname(exeDir)]) if (isProject(d)) return d;
  return null;
}

function openProject(root) {
  const s = new Studio(root);
  s.open();
  if (studio && studio.db) studio.db.close();
  studio = s;
  writeCfg({ ...readCfg(), root });
  return studio.info();
}

async function pickProject() {
  const r = await dialog.showOpenDialog(win, {
    title: 'Папка проекта Studio (где лежит db/schema.sql)', properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths[0]) return null;
  if (!isProject(r.filePaths[0])) throw new Error('В этой папке нет db/schema.sql');
  return openProject(r.filePaths[0]);
}

const need = () => { if (!studio) throw new Error('Проект не открыт'); return studio; };

const API = {
  'project:info': () => (studio ? studio.info() : null),
  'project:pick': () => pickProject(),
  'project:reveal': () => { shell.openPath(need().root); return true; },
  'db:schema': () => need().schemaInfo(),
  'db:rows': (t, where) => need().rows(t, where),
  'db:save': (t, key, row) => need().saveRow(t, key, row),
  'db:delete': (t, key) => need().deleteRow(t, key),
  'db:usages': (t, id) => need().usages(t, id),
  'db:checks': () => need().checks(),
  'db:journal': () => need().journal(),
  'db:undo': (id) => need().undo(id),
  'db:writeSeed': () => need().writeSeed(),
  'db:rebuild': () => need().rebuild(),
  'q:load': () => need().quests(),
  'q:saveScene': (s) => need().saveScene(s),
  'q:deleteScene': (id) => need().deleteScene(id),
  'q:pos': (id, x, y) => need().setScenePos(id, x, y),
  'q:resetLayout': (ids) => need().resetLayout(ids),
  'bal:load': () => need().balance(),
  'bal:createPack': (n) => need().createPack(n),
  'bal:renamePack': (id, n) => need().renamePack(id, n),
  'bal:deletePack': (id) => need().deletePack(id),
  'bal:set': (p, e, id, f, v) => need().setOverride(p, e, id, f, v),
  'bal:apply': (p) => need().applyPack(p),
};

// Ответ всегда {ok, data} или {ok:false, error}: так текст ошибки доходит до окна без обёрток Electron.
ipcMain.handle('api', async (_e, name, args) => {
  try {
    if (!API[name]) throw new Error('Неизвестный вызов ' + name);
    return { ok: true, data: await API[name](...(args || [])) };
  } catch (e) {
    return { ok: false, error: e.message || String(e) };
  }
});

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640, title: 'Тени Роткхима — Studio',
    backgroundColor: '#14161a', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
}

app.whenReady().then(() => {
  const root = findRoot();
  if (root) {
    try { openProject(root); } catch (e) { console.error(e); }
  }
  createWindow();
  if (process.env.STUDIO_SHOT) { // для проверки интерфейса: снимок окна и выход
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      const js = process.env.STUDIO_SHOT_JS;
      if (js) { await win.webContents.executeJavaScript(js); await new Promise((r) => setTimeout(r, 1200)); }
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.STUDIO_SHOT, img.toPNG());
      app.quit();
    }, 1500));
  }
});
app.on('window-all-closed', () => { if (studio && studio.db) studio.db.close(); app.quit(); });
