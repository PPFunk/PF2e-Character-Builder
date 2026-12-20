// Windows and Mac desktop app: opens the character builder (the same page as the web version) in its own window.
// Updates: the app checks UPDATE_URL for a small manifest ({ "version": "...", "url": "...index.html" }).
// When a newer version exists, the page shows an Update button; tapping it downloads the new page,
// keeps it in the app's data folder and reloads. Characters are untouched (they live in the app's storage).
const { app, BrowserWindow, shell, Menu, ipcMain, net } = require('electron');
const path = require('path');
const fs = require('fs');

/** Where updates are published. Empty until hosting is set up; then the app checks it on every start. */
const UPDATE_URL = process.env.PF2E_UPDATE_URL || require('./update-config.json').manifestUrl || '';

const bundled = path.join(__dirname, 'app');
const updated = () => path.join(app.getPath('userData'), 'web');
const readVersion = (dir) => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')).version; } catch { return ''; } };
/** Versions look like 2026.12.20.0843; newer sorts higher. */
const newer = (a, b) => a.localeCompare(b, undefined, { numeric: true }) > 0;

function currentDir() {
  const u = updated();
  return fs.existsSync(path.join(u, 'index.html')) && newer(readVersion(u), readVersion(bundled)) ? u : bundled;
}

let win;
let pending = null;

// Small settings file in the app's data folder (just fullscreen for now).
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
const readSettings = () => { try { return JSON.parse(fs.readFileSync(settingsFile(), 'utf8')); } catch { return {}; } };
const saveSettings = (patch) => { try { fs.writeFileSync(settingsFile(), JSON.stringify({ ...readSettings(), ...patch })); } catch { /* not important */ } };

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 860, minWidth: 380, minHeight: 600,
    backgroundColor: '#0b0a09', title: 'PF2E Character Builder', autoHideMenuBar: true,
    icon: path.join(bundled, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, preload: path.join(__dirname, 'preload.cjs') },
  });
  if (readSettings().fullscreen) win.setFullScreen(true);
  // F11 switches fullscreen on and off (there is no menu bar to do it).
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  const told = () => { saveSettings({ fullscreen: win.isFullScreen() }); win.webContents.send('fullscreen', win.isFullScreen()); };
  win.on('enter-full-screen', told);
  win.on('leave-full-screen', told);
  win.loadFile(path.join(currentDir(), 'index.html'));
  // Links (Archives of Nethys) open in the normal browser, not inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (/^https?:\/\//.test(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on('did-finish-load', () => { if (pending) win.webContents.send('update-available', pending.version); });
}

async function fetchText(url) {
  const res = await net.fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

/** Looks for a newer version. Returns 'off' (no update address), 'unreachable' (offline, or the repository is private), 'none' or 'available'. */
async function checkForUpdate() {
  if (!UPDATE_URL) return { status: 'off' };
  try {
    const m = JSON.parse(await fetchText(UPDATE_URL));
    if (m.version && m.url && newer(m.version, readVersion(currentDir()))) {
      pending = m;
      win?.webContents.send('update-available', m.version);
      return { status: 'available', version: m.version };
    }
    return { status: 'none', version: m.version };
  } catch { return { status: 'unreachable' }; }
}

ipcMain.handle('app-version', () => readVersion(currentDir()));
ipcMain.handle('check-update', () => checkForUpdate());
ipcMain.handle('is-fullscreen', () => Boolean(win?.isFullScreen()));
ipcMain.handle('set-fullscreen', (_e, on) => { win?.setFullScreen(Boolean(on)); return Boolean(on); });
// The page asks once it has loaded, in case the check finished before it was listening.
ipcMain.handle('pending-update', () => pending?.version ?? null);
ipcMain.handle('install-update', async () => {
  if (!pending) return false;
  const html = await fetchText(new URL(pending.url, UPDATE_URL).toString());
  if (!html.startsWith('<!doctype html') && !html.startsWith('<!DOCTYPE html')) throw new Error('Download was not the app page');
  const dir = updated();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ version: pending.version }));
  pending = null;
  win.loadFile(path.join(dir, 'index.html'));
  return true;
});

// Windows: no menu bar. Mac: the usual app menu, so Cmd+Q, Cmd+C / Cmd+V and Cmd+W work.
if (process.platform === 'darwin') {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
} else {
  Menu.setApplicationMenu(null);
}
app.whenReady().then(() => {
  createWindow();
  checkForUpdate();
  // Keep looking while the app stays open, so the Update button shows up without a restart.
  setInterval(checkForUpdate, 20 * 60 * 1000);
});
app.on('window-all-closed', () => app.quit());
// Mac: clicking the Dock icon with no window open brings one back.
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
