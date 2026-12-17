// BurnCraft Studio — proces principal Electron
const { shell, app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
// setările și presetările rămân în folderul vechi (de pe vremea numelui LaserCerc)
try { app.setPath('userData', path.join(app.getPath('appData'), 'LaserCerc')); } catch (e) { }
const fs = require('fs');
const { execFile } = require('child_process');

// ---- deschiderea fișierelor primite din Windows (dublu clic pe .bcs / .lcp, „Deschide cu…”) ----
const OPENABLE = /\.(bcs|lcp|lac|svg|dxf|png|jpe?g|bmp|gif|webp|gcode|nc|gc|ngc)$/i;
const filesFromArgv = argv => argv.slice(1).filter(a => !a.startsWith('--') && OPENABLE.test(a) && fs.existsSync(a));
let pendingFiles = filesFromArgv(process.argv);
let rendererReady = false;
function sendFiles(list) {
  if (!win || !rendererReady) { pendingFiles.push(...list); return; }
  for (const f of list) {
    try { const buf = fs.readFileSync(f); win.webContents.send('open-file', { name: path.basename(f), path: f, b64: buf.toString('base64') }); } catch (e) {}
  }
}
// ---- asocierea fișierelor .bcs (și a celor vechi .lcp) cu programul (per utilizator, fără drepturi de administrator) ----
function exePath() { return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath; }
function registerFileType(force) {
  if (process.platform !== 'win32') return Promise.resolve('doar Windows');
  const exe = exePath(), base = 'HKCU\\Software\\Classes\\';
  // dacă BurnCraft Studio e instalat, asocierea rămâne la versiunea instalată (o copie portabilă nu o mai fură)
  const inst = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'BurnCraft Studio', 'BurnCraft Studio.exe');
  if (!force && fs.existsSync(inst) && path.resolve(inst).toLowerCase() !== path.resolve(exe).toLowerCase()) return Promise.resolve('instalat');
  const fico = path.join(path.dirname(exe), 'burncraft-fisier.ico'), icoVal = fs.existsSync(fico) ? `"${fico}"` : `"${exe}",0`;
  const cmds = [
    [base + '.bcs', '/ve', '/d', 'BurnCraft.Proiect'],
    [base + '.lcp', '/ve', '/d', 'BurnCraft.Proiect'],
    [base + 'BurnCraft.Proiect', '/ve', '/d', 'Proiect BurnCraft Studio'],
    [base + 'BurnCraft.Proiect\\DefaultIcon', '/ve', '/d', icoVal],
    [base + 'BurnCraft.Proiect\\shell\\open\\command', '/ve', '/d', `"${exe}" "%1"`],
    [base + 'Applications\\' + path.basename(exe) + '\\shell\\open\\command', '/ve', '/d', `"${exe}" "%1"`],
  ];
  // DXF / SVG / G-code: BurnCraft Studio apare recomandat la „Deschide cu” și în Setări → Aplicații implicite
  const appIco = fs.existsSync(path.join(path.dirname(exe), 'burncraft.ico')) ? `"${path.join(path.dirname(exe), 'burncraft.ico')}"` : `"${exe}",0`;
  for (const [pid, desc, exts] of [['BurnCraft.DXF', 'Desen DXF', ['.dxf']], ['BurnCraft.SVG', 'Desen SVG', ['.svg']], ['BurnCraft.LAC', 'Proiect Bambu Suite', ['.lac']], ['BurnCraft.GCode', 'Fișier G-code pentru laser', ['.gcode', '.nc', '.ngc']]]) {
    cmds.push([base + pid, '/ve', '/d', desc], [base + pid + '\\DefaultIcon', '/ve', '/d', appIco], [base + pid + '\\shell\\open\\command', '/ve', '/d', `"${exe}" "%1"`],
      [base + pid + '\\Application', '/v', 'ApplicationName', 'BurnCraft Studio']);
    for (const x of exts) cmds.push([base + x + '\\OpenWithProgids', '/v', pid, ''], ['HKCU\\Software\\BurnCraft Studio\\Capabilities\\FileAssociations', '/v', x, pid]);
  }
  // miniaturi în Explorer pe orice PC: .bcs e o imagine PNG, citită de cititorul de miniaturi încorporat în Windows
  // (nu de cel setat pentru .png, care poate fi al altui program și refuză alte extensii)
  const TP = '\\ShellEx\\{e357fccd-a995-4576-b01f-234630154e96}', WINTHUMB = '{C7657C4A-9F68-40fa-A4DF-96BC08EB3551}';
  for (const k of ['.bcs', 'SystemFileAssociations\\.bcs', 'BurnCraft.Proiect']) cmds.push([base + k + TP, '/ve', '/d', WINTHUMB]);
  cmds.push([base + 'BurnCraft.Proiect', '/v', 'TypeOverlay', '']);
  cmds.push(['HKCU\\Software\\BurnCraft Studio\\Capabilities\\FileAssociations', '/v', '.bcs', 'BurnCraft.Proiect'],
    ['HKCU\\Software\\BurnCraft Studio\\Capabilities', '/v', 'ApplicationName', 'BurnCraft Studio'],
    ['HKCU\\Software\\BurnCraft Studio\\Capabilities', '/v', 'ApplicationDescription', 'Program de gravură și tăiere laser (GRBL)'],
    ['HKCU\\Software\\RegisteredApplications', '/v', 'BurnCraft Studio', 'Software\\BurnCraft Studio\\Capabilities']);
  return new Promise(res => {
    const marker = path.join(app.getPath('userData'), 'asociere.txt');
    try { if (!force && fs.readFileSync(marker, 'utf8') === exe + '|3') return res('deja asociat'); } catch (e) {}
    let left = cmds.length, ok = true;
    cmds.forEach(c => execFile('reg', c[1] === '/ve' ? ['add', c[0], '/ve', '/d', c[3], '/f'] : ['add', c[0], '/v', c[2], '/d', c[3], '/f'], err => { if (err) ok = false; if (--left === 0) {
      if (ok) { try { fs.writeFileSync(marker, exe + '|3'); } catch (e) {} execFile('ie4uinit.exe', ['-show'], () => {}); }
      res(ok ? 'ok' : 'eroare'); } }));
  });
}
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on('second-instance', (e, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } sendFiles(filesFromArgv(argv)); });
// ---- salvare / deschidere directă pe disc (Ctrl+S scrie peste fișierul deja salvat, fără să mai întrebe) ----
ipcMain.handle('file-write', async (e, p, data) => { try { fs.writeFileSync(p, Buffer.from(data)); return { ok: true, name: path.basename(p) }; } catch (err) { return { ok: false, error: err.message }; } });
ipcMain.handle('file-save-dialog', async (e, defName, en) => {
  const r = await dialog.showSaveDialog(win, { title: en ? 'Save project' : 'Salvează proiectul', defaultPath: defName, filters: [{ name: en ? 'BurnCraft Studio project' : 'Proiect BurnCraft Studio', extensions: ['bcs'] }] });
  return r.canceled ? null : r.filePath;
});
ipcMain.handle('file-open-dialog', async (e, en) => {
  const r = await dialog.showOpenDialog(win, { title: en ? 'Open project' : 'Deschide proiect', properties: ['openFile'], filters: [{ name: en ? 'BurnCraft Studio project' : 'Proiect BurnCraft Studio', extensions: ['bcs', 'lcp', 'lac', 'json'] }, { name: en ? 'Bambu Suite project' : 'Proiect Bambu Suite', extensions: ['lac'] }] });
  if (r.canceled || !r.filePaths[0]) return null; const p = r.filePaths[0];
  try { return { path: p, name: path.basename(p), data: new Uint8Array(fs.readFileSync(p)) }; } catch (err) { return { error: err.message }; }
});
ipcMain.on('renderer-ready', () => { rendererReady = true; const l = pendingFiles; pendingFiles = []; sendFiles(l); });
ipcMain.handle('register-file-type', () => registerFileType(true));
// deschide Setări → Aplicații implicite direct la BurnCraft Studio (Windows nu lasă programele să se facă singure implicite)
ipcMain.handle('open-default-apps', async () => { try { await shell.openExternal('ms-settings:defaultapps?registeredAppUser=BurnCraft%20Studio'); return true; } catch (e) { try { await shell.openExternal('ms-settings:defaultapps'); return true; } catch (e2) { return false; } } });
let uiLang = 'ro'; ipcMain.on('set-lang', (e, l) => { uiLang = l === 'en' ? 'en' : 'ro'; });

let win = null;
let pendingSerialCallback = null;

function createWindow() {
  win = new BrowserWindow({
    icon: path.join(__dirname, 'app', 'icon.png'),
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'BurnCraft Studio',
    backgroundColor: '#1e2430',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      backgroundThrottling: true,
    },
  });
  Menu.setApplicationMenu(null);

  const ses = win.webContents.session;

  // Web Serial: când aplicația cere un port, trimitem lista către interfață
  ses.on('select-serial-port', (event, portList, webContents, callback) => {
    event.preventDefault();
    pendingSerialCallback = callback;
    const ports = portList.map(p => ({
      portId: p.portId,
      name: p.displayName || p.portName || 'Port',
      portName: p.portName || '',
      vendorId: p.vendorId || '',
      productId: p.productId || '',
    }));
    win.webContents.send('serial-port-list', ports);
  });
  const allowed = ['serial', 'local-fonts', 'media', 'clipboard-read', 'clipboard-sanitized-write', 'fileSystem'];
  ses.setPermissionCheckHandler((wc, permission) => allowed.includes(permission));
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(allowed.includes(permission)));
  ses.setDevicePermissionHandler(details => details.deviceType === 'serial');

  // Butonul X: întrebarea o pune interfața, în fereastra ei (stilul programului)
  let allowClose = false;
  win.on('close', e => { if (allowClose) return; e.preventDefault(); win.webContents.send('close-request'); });
  ipcMain.removeAllListeners('force-close'); ipcMain.on('force-close', () => { allowClose = true; win.close(); });
  win.webContents.on('will-prevent-unload', event => { event.preventDefault(); });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  if (process.argv.includes('--dev')) win.webContents.openDevTools();
}

ipcMain.on('serial-port-chosen', (e, portId) => {
  if (pendingSerialCallback) {
    pendingSerialCallback(portId || '');
    pendingSerialCallback = null;
  }
});

app.whenReady().then(() => { createWindow(); registerFileType(false); });
app.on('window-all-closed', () => app.quit());
