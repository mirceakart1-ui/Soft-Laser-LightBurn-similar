// LaserCerc — proces principal Electron
const { app, BrowserWindow, ipcMain, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

// ---- deschiderea fișierelor primite din Windows (dublu clic pe .lcp, „Deschide cu…”) ----
const OPENABLE = /\.(lcp|svg|dxf|png|jpe?g|bmp|gif|webp|gcode|nc|gc|ngc)$/i;
const filesFromArgv = argv => argv.slice(1).filter(a => !a.startsWith('--') && OPENABLE.test(a) && fs.existsSync(a));
let pendingFiles = filesFromArgv(process.argv);
let rendererReady = false;
function sendFiles(list) {
  if (!win || !rendererReady) { pendingFiles.push(...list); return; }
  for (const f of list) {
    try { const buf = fs.readFileSync(f); win.webContents.send('open-file', { name: path.basename(f), path: f, b64: buf.toString('base64') }); } catch (e) {}
  }
}
// ---- asocierea fișierelor .lcp cu programul (per utilizator, fără drepturi de administrator) ----
function exePath() { return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath; }
function registerFileType(force) {
  if (process.platform !== 'win32') return Promise.resolve('doar Windows');
  const exe = exePath(), base = 'HKCU\\Software\\Classes\\';
  // dacă LaserCerc e instalat, asocierea rămâne la versiunea instalată (o copie portabilă nu o mai fură)
  const inst = path.join(process.env.LOCALAPPDATA || '', 'Programs', 'LaserCerc', 'LaserCerc.exe');
  if (!force && fs.existsSync(inst) && path.resolve(inst).toLowerCase() !== path.resolve(exe).toLowerCase()) return Promise.resolve('instalat');
  const fico = path.join(path.dirname(exe), 'lasercerc-fisier.ico'), icoVal = fs.existsSync(fico) ? `"${fico}"` : `"${exe}",0`;
  const cmds = [
    [base + '.lcp', '/ve', '/d', 'LaserCerc.Proiect'],
    [base + 'LaserCerc.Proiect', '/ve', '/d', 'Proiect LaserCerc'],
    [base + 'LaserCerc.Proiect\\DefaultIcon', '/ve', '/d', icoVal],
    [base + 'LaserCerc.Proiect\\shell\\open\\command', '/ve', '/d', `"${exe}" "%1"`],
    [base + 'Applications\\' + path.basename(exe) + '\\shell\\open\\command', '/ve', '/d', `"${exe}" "%1"`],
  ];
  return new Promise(res => {
    const marker = path.join(app.getPath('userData'), 'asociere.txt');
    try { if (!force && fs.readFileSync(marker, 'utf8') === exe) return res('deja asociat'); } catch (e) {}
    let left = cmds.length, ok = true;
    cmds.forEach(c => execFile('reg', ['add', c[0], c[1], c[2], c[3], '/f'], err => { if (err) ok = false; if (--left === 0) {
      if (ok) { try { fs.writeFileSync(marker, exe); } catch (e) {} execFile('ie4uinit.exe', ['-show'], () => {}); }
      res(ok ? 'ok' : 'eroare'); } }));
  });
}
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
app.on('second-instance', (e, argv) => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } sendFiles(filesFromArgv(argv)); });
ipcMain.on('renderer-ready', () => { rendererReady = true; const l = pendingFiles; pendingFiles = []; sendFiles(l); });
ipcMain.handle('register-file-type', () => registerFileType(true));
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
    title: 'LaserCerc',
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

  // Butonul X: dacă proiectul are modificări nesalvate, întrebăm (altfel Electron blochează închiderea în tăcere)
  win.webContents.on('will-prevent-unload', event => {
    const r = dialog.showMessageBoxSync(win, { type: 'question', buttons: uiLang === 'en' ? ['Quit without saving', 'Cancel'] : ['Ieși fără salvare', 'Renunță'], defaultId: 1, cancelId: 1,
      title: 'LaserCerc', message: uiLang === 'en' ? 'The project has unsaved changes.' : 'Proiectul are modificări nesalvate.', detail: uiLang === 'en' ? 'Do you want to close the program without saving?' : 'Vrei să închizi programul fără să salvezi?' });
    if (r === 0) event.preventDefault();
  });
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
