// Explicații pentru panoul Laser: carduri animate + caseta „Ce se va întâmpla”
'use strict';
(() => {
  const $ = id => document.getElementById(id), ui = LC.ui, S = LC.S;
  const H = {
    btnStart: ['Start', 'Alt+S', 'Trimite lucrarea la laser și pornește tăierea / gravarea.', ['Verifică întâi cu Cadru unde va lucra laserul', 'Ochelarii de protecție pe ochi, capacul închis', 'Nu pleca de lângă laser cât timp lucrează']],
    btnPause: ['Pauză / Continuă', '', 'Oprește temporar lucrarea; apasă din nou ca să continue din același loc.', ['Laserul se stinge cât stă în pauză', 'Util dacă vrei să verifici materialul']],
    btnStop: ['Stop', 'Alt+X', 'Oprește imediat lucrarea și stinge laserul.', ['Lucrarea nu mai poate continua de unde a rămas', 'În caz de flacără: Stop, apoi oprește alimentarea']],
    btnFrame: ['Cadru (dreptunghi)', '', 'Capul laserului merge pe dreptunghiul din jurul lucrării, cu laserul oprit.', ['Vezi exact unde va lucra pe material', 'Mută materialul dacă iese din cadru', 'Unele lasere aprind un punct slab ca să vezi traseul']],
    btnFrameHull: ['Cadru (contur)', '', 'Capul laserului ocolește conturul exterior al lucrării, cu laserul oprit.', ['Mai precis decât dreptunghiul pentru forme rotunde sau neregulate']],
    btnSendFile: ['Salvează G-code', '', 'Salvează lucrarea ca fișier G-code (.gcode).', ['Îl poți rula mai târziu sau de pe card SD, dacă laserul are', 'Fișierul conține toate mișcările și puterile']],
    btnRunFile: ['Rulează G-code', '', 'Trimite la laser un fișier G-code deja salvat.', ['Fișierul trebuie făcut pentru laserul tău (aceeași mărime de masă)']],
    btnHome: ['Home', '', 'Trimite capul laserului în colțul de pornire, pe senzori (limitatoare).', ['Funcționează doar dacă laserul are limitatoare', 'Deblochează laserul după o alarmă']],
    btnGoOrigin: ['Mergi la origine', '', 'Mută capul laserului la punctul 0,0 al lucrării.', ['Laserul e stins în timpul mișcării']],
    startFrom: ['Pornire din', '', 'Alege față de ce punct se așază lucrarea pe masă.', ['Coordonate absolute: exact ca pe ecran', 'Origine utilizator: față de originea setată din fila Mișcare', 'Poziția curentă: față de unde stă acum capul laserului']],
    jobAnchor: ['Origine job', '', 'Ce colț (sau centru) al lucrării cade în punctul de pornire.', ['Se folosește la „Poziția curentă” și „Origine utilizator”', 'Ex.: centru = capul laserului e în mijlocul piesei']],
    cutSel: ['Taie doar selecția', '', 'Trimite la laser doar formele selectate, nu tot proiectul.', ['Util când refaci o singură piesă']],
    useSelOrigin: ['Origine din selecție', '', 'Calculează originea jobului doar după formele selectate.', ['Restul formelor își păstrează poziția față de ele']],
    btnLastPos: ['Arată ultima poziție', '', 'Desenează pe ecran unde a lucrat ultima dată laserul.', ['Util ca să pui următoarea piesă lângă cea tăiată']],
    btnOptim: ['Setări optimizare', '', 'Ordinea în care laserul taie formele.', ['Întâi interiorul, apoi exteriorul', 'Drum cât mai scurt între forme']],
    btnDevices: ['Dispozitive', '', 'Alegi sau configurezi laserul: mărime masă, viteză, putere maximă.', ['Profiluri gata făcute: iKier K1 Pro, Sculpfun iCube', 'Orice laser GRBL se poate adăuga']],
    portSel: ['Port', '', 'Alegi portul USB (COM) la care e legat laserul și te conectezi.', ['Dacă nu apare, alege „Caută port USB…”', 'După conectare, starea apare deasupra butoanelor']],
    ctrlSel: ['Controler', '', 'Tipul plăcii din laser. BurnCraft Studio lucrează cu GRBL.', ['Majoritatea laserelor cu diodă au GRBL']],
    ovF: ['Viteză în timpul lucrului', '', 'Schimbă viteza cât timp laserul lucrează, fără să oprești.', ['− / + cu câte 10 %', '100 = revii la viteza din setări']],
    ovS: ['Putere în timpul lucrului', '', 'Schimbă puterea cât timp laserul lucrează.', ['− / + cu câte 10 %', 'Dacă arde prea tare, scade puterea din mers']],
  };
  Object.assign(ui.HELP, H);

  // ---- animații pentru panoul laser ----
  const D = TIPDEMOS, BLUE = '#2f9bd1', RED = '#e5383b';
  const wood = (c, W, H) => { c.fillStyle = '#e2c79a'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(140,95,50,.15)'; for (let i = 0; i < 14; i++) { c.beginPath(); c.moveTo(0, i * 14 + 4); for (let x = 0; x <= W; x += 20) c.lineTo(x, i * 14 + 4 + Math.sin((x + i * 30) / 40) * 2); c.stroke(); } };
  const head = (c, x, y, on) => { c.save(); c.fillStyle = '#333'; c.fillRect(x - 9, y - 22, 18, 16); c.fillStyle = '#555'; c.fillRect(x - 4, y - 7, 8, 5); if (on) { c.fillStyle = 'rgba(80,140,255,.9)'; c.beginPath(); c.arc(x, y, 3.5, 0, 7); c.fill(); c.fillStyle = 'rgba(80,140,255,.25)'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } c.restore(); };
  const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  const along = (P, f) => { let L = 0; for (let i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); let d = L * f;
    for (let i = 1; i < P.length; i++) { const s = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (d <= s) { const k = s ? d / s : 0; return { p: [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k], n: i }; } d -= s; } return { p: P[P.length - 1], n: P.length }; };
  const star = Array.from({ length: 11 }, (_, i) => { const a = -Math.PI / 2 + i / 10 * 6.283, r = i % 2 ? 22 : 50; return [150 + r * Math.cos(a), 95 + r * Math.sin(a)]; });
  const burnPath = (c, P, f, col = '#3a2410', w = 2.5) => { const a = along(P, f); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); P.slice(0, a.n).forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.lineTo(a.p[0], a.p[1]); c.stroke(); return a.p; };

  // ---- Start: simularea proiectului real din planșă, cu timpul estimat (în locul animației demonstrative) ----
  let SIM = null;
  function buildSim(W, H) {
    const S = LC.S, objs = ($('cutSel').checked && S.sel.length ? LC.selObjs() : S.objects).filter(o => { const L = LC.layer(o.layer); return L.output !== false; });
    const key = objs.length + ':' + S.undo.length + ':' + (S.redo ? S.redo.length : 0) + ':' + $('cutSel').checked;
    if (SIM && SIM.key === key) return SIM;
    SIM = { key, empty: !objs.length };
    if (!objs.length) return SIM;
    const imgArea = objs.filter(o => o.type === 'image').reduce((a, o) => a + o.w * o.h, 0);
    if (imgArea > 40000) { SIM.big = true; return SIM; }
    let g; try { g = GCode.generate({ machine: S.machine, layers: LC.usedLayers(), objects: objs, images: S.images, optimize: S.optimize }); } catch (e) { SIM.err = true; return SIM; }
    const mv = g.moves; let b = [1e9, 1e9, -1e9, -1e9];
    mv.forEach(m => { if (m[4] > 0) { b[0] = Math.min(b[0], m[0], m[2]); b[1] = Math.min(b[1], m[1], m[3]); b[2] = Math.max(b[2], m[0], m[2]); b[3] = Math.max(b[3], m[1], m[3]); } });
    if (b[0] > b[2]) { SIM.empty = true; return SIM; }
    const pad = 14, top = 40, sc = Math.min((W - 2 * pad) / Math.max(1, b[2] - b[0]), (H - top - pad - 6) / Math.max(1, b[3] - b[1])),
      ox = W / 2 - (b[0] + b[2]) / 2 * sc, oy = top + (H - top - 6) / 2 + (b[1] + b[3]) / 2 * sc;
    const n = mv.length, seg = new Float32Array(n * 4), pw = new Float32Array(n), cum = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) { const m = mv[i]; seg[i * 4] = ox + m[0] * sc; seg[i * 4 + 1] = oy - m[1] * sc; seg[i * 4 + 2] = ox + m[2] * sc; seg[i * 4 + 3] = oy - m[3] * sc; pw[i] = m[4];
      const d = Math.hypot(m[2] - m[0], m[3] - m[1]); cum[i + 1] = cum[i] + (m[4] < 0 ? d * 0.15 : d); }
    // conturul complet, slab, ca fundal; arsura se desenează pe un strat separat, treptat
    const base = document.createElement('canvas'); base.width = W; base.height = H; const bc = base.getContext('2d');
    wood(bc, W, H); bc.strokeStyle = 'rgba(70,45,20,.28)'; bc.lineWidth = 1; bc.beginPath();
    for (let i = 0; i < n; i++) if (pw[i] > 0) { bc.moveTo(seg[i * 4], seg[i * 4 + 1]); bc.lineTo(seg[i * 4 + 2], seg[i * 4 + 3]); } bc.stroke();
    const burn = document.createElement('canvas'); burn.width = W; burn.height = H;
    Object.assign(SIM, { seg, pw, cum, n, base, burn, bctx: burn.getContext('2d'), done: 0, lastT: 0, time: g.time, size: [b[2] - b[0], b[3] - b[1]], count: objs.length });
    return SIM;
  }
  const simText = (c, W, txt, sub) => { c.fillStyle = 'rgba(20,20,20,.8)'; c.fillRect(0, 0, W, 36); c.fillStyle = '#fff'; c.font = '600 12.5px Segoe UI, Arial'; c.fillText(txt, 8, 15); if (sub) { c.fillStyle = '#9be8a4'; c.font = '11.5px Segoe UI, Arial'; c.fillText(sub, 8, 30); } };
  D.btnStart = function (c, t, W, H) {
    const s = buildSim(W, H);
    if (s.empty || s.big || s.err) { wood(c, W, H); c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '13px Segoe UI, Arial'; c.textAlign = 'center';
      c.fillText(s.empty ? 'Nu ai nimic de trimis la laser' : s.big ? 'Imagine mare: timpul îl vezi cu Previzualizare' : 'Nu pot simula lucrarea', W / 2, H / 2); c.textAlign = 'left'; return; }
    const f = Math.min(1, t / .92), goal = f * s.cum[s.n];
    if (t < s.lastT) { s.bctx.clearRect(0, 0, W, H); s.done = 0; } s.lastT = t;
    let lo = s.done, hi = s.n; while (lo < hi) { const mid = (lo + hi) >> 1; if (s.cum[mid + 1] <= goal) lo = mid + 1; else hi = mid; }
    const bc = s.bctx; bc.strokeStyle = '#3a2410'; bc.lineWidth = 1.6; bc.lineCap = 'round'; bc.beginPath();
    for (let i = s.done; i < lo; i++) if (s.pw[i] > 0) { bc.moveTo(s.seg[i * 4], s.seg[i * 4 + 1]); bc.lineTo(s.seg[i * 4 + 2], s.seg[i * 4 + 3]); } bc.stroke(); s.done = lo;
    c.drawImage(s.base, 0, 0); c.drawImage(s.burn, 0, 0);
    // poziția capului pe mutarea curentă
    let hx, hy, on = false; if (lo < s.n) { const k = (goal - s.cum[lo]) / Math.max(1e-9, s.cum[lo + 1] - s.cum[lo]), i = lo * 4; hx = s.seg[i] + (s.seg[i + 2] - s.seg[i]) * k; hy = s.seg[i + 1] + (s.seg[i + 3] - s.seg[i + 1]) * k; on = s.pw[lo] > 0; }
    else { hx = s.seg[(s.n - 1) * 4 + 2]; hy = s.seg[(s.n - 1) * 4 + 3]; }
    if (on) { c.fillStyle = 'rgba(255,170,60,.45)'; c.beginPath(); c.arc(hx, hy, 6, 0, 7); c.fill(); }
    c.fillStyle = on ? '#2d7ff9' : '#e5383b'; c.beginPath(); c.arc(hx, hy, 3, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke();
    const fmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
    simText(c, W, `⏱ ${GCode.fmtTime(s.time * f)} din ${GCode.fmtTime(s.time)}`, `timp estimat · ${s.count} ${s.count === 1 ? 'formă' : 'forme'} · ${fmt(s.size[0])}×${fmt(s.size[1])} mm`);
    c.fillStyle = 'rgba(20,20,20,.5)'; c.fillRect(0, H - 4, W, 4); c.fillStyle = '#6ee07a'; c.fillRect(0, H - 4, W * f, 4);
  };
  D.btnStart.period = 9000;
  Object.assign(D, {
    btnPause(c, t, W, H) { wood(c, W, H); const f = t < .35 ? t / .35 * .5 : t < .7 ? .5 : .5 + (t - .7) / .3 * .5; const p = burnPath(c, star, f); head(c, p[0], p[1], !(t >= .35 && t < .7));
      if (t >= .35 && t < .7) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(250, 12, 8, 26); c.fillRect(264, 12, 8, 26); } },
    btnStop(c, t, W, H) { wood(c, W, H); const f = Math.min(t, .45) / .45 * .45; const p = burnPath(c, star, f); head(c, p[0], p[1], t < .45);
      if (t >= .45) { c.fillStyle = RED; c.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; c.lineTo(255 + 22 * Math.cos(a), 40 + 22 * Math.sin(a)); } c.fill(); c.fillStyle = '#fff'; c.font = 'bold 12px Segoe UI'; c.fillText('STOP', 240, 44); } },
    btnFrame(c, t, W, H) { wood(c, W, H); c.globalAlpha = .35; star.forEach(() => 0); c.strokeStyle = '#555'; c.setLineDash([4, 3]); c.beginPath(); star.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
      const P = rectPts(100, 45, 100, 100); const a = along(P, t); c.strokeStyle = 'rgba(229,56,59,.7)'; c.setLineDash([6, 4]); c.lineWidth = 1.5; c.beginPath(); P.slice(0, a.n).forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.lineTo(a.p[0], a.p[1]); c.stroke(); c.setLineDash([]); head(c, a.p[0], a.p[1], false); },
    btnFrameHull(c, t, W, H) { wood(c, W, H); c.strokeStyle = 'rgba(80,80,80,.4)'; c.setLineDash([4, 3]); c.beginPath(); star.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); c.setLineDash([]);
      const hull = star.filter((_, i) => i % 2 === 0); const a = along(hull, t); c.strokeStyle = 'rgba(229,56,59,.7)'; c.setLineDash([6, 4]); c.lineWidth = 1.5; c.beginPath(); hull.slice(0, a.n).forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.lineTo(a.p[0], a.p[1]); c.stroke(); c.setLineDash([]); head(c, a.p[0], a.p[1], false); },
    btnHome(c, t, W, H) { wood(c, W, H); const k = Math.min(1, t / .7), x = 150 + (20 - 150) * k, y = 95 + (25 - 95) * k; c.fillStyle = '#666'; c.fillRect(8, 8, 6, 40); c.fillRect(8, 8, 40, 6); head(c, x + 8, y + 8, false); if (t > .7) { c.fillStyle = '#2fa84f'; c.font = 'bold 13px Segoe UI'; c.fillText('✓ Home', 60, 40); } },
    btnGoOrigin(c, t, W, H) { wood(c, W, H); c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.moveTo(30, 160); c.lineTo(50, 160); c.moveTo(30, 160); c.lineTo(30, 140); c.stroke(); c.fillStyle = RED; c.font = '12px Segoe UI'; c.fillText('0,0', 36, 176);
      const k = Math.min(1, t / .7); head(c, 220 + (30 - 220) * k, 60 + (160 - 60) * k, false); },
    btnSendFile(c, t, W, H) { D.save(c, t, W, H); }, btnRunFile(c, t, W, H) { D.open(c, t, W, H); },
    startFrom(c, t, W, H) { wood(c, W, H); const k = Math.min(1, t / .6); const ox = 40 + 120 * k, oy = 150 - 70 * k; head(c, ox, oy, false); c.strokeStyle = BLUE; c.lineWidth = 2; c.strokeRect(ox, oy - 60, 80, 60); c.fillStyle = RED; c.beginPath(); c.arc(ox, oy, 4, 0, 7); c.fill(); },
    jobAnchor(c, t, W, H) { wood(c, W, H); const pts = [[0, 1], [.5, .5], [1, 0]], i = Math.floor(t * 3) % 3, [ax, ay] = pts[i]; const hx = 150, hy = 95; c.strokeStyle = BLUE; c.lineWidth = 2; c.strokeRect(hx - ax * 90, hy - ay * 60, 90, 60); head(c, hx, hy, false); c.fillStyle = RED; c.beginPath(); c.arc(hx, hy, 4, 0, 7); c.fill(); },
    cutSel(c, t, W, H) { wood(c, W, H); c.strokeStyle = 'rgba(60,60,60,.35)'; c.setLineDash([4, 3]); c.strokeRect(40, 50, 60, 60); c.setLineDash([]); const P = rectPts(170, 50, 80, 80), f = Math.min(1, t / .9), p = burnPath(c, P, f); head(c, p[0], p[1], f < 1);
      c.strokeStyle = '#2d7ff9'; c.setLineDash([3, 3]); c.strokeRect(163, 43, 94, 94); c.setLineDash([]); },
    useSelOrigin(c, t, W, H) { D.cutSel(c, t, W, H); },
    btnLastPos(c, t, W, H) { wood(c, W, H); c.strokeStyle = '#3a2410'; c.lineWidth = 2.5; c.strokeRect(40, 50, 70, 70); c.globalAlpha = .4 + .4 * Math.abs(Math.sin(t * 6.28)); c.strokeStyle = '#2fa84f'; c.setLineDash([5, 3]); c.strokeRect(34, 44, 82, 82); c.setLineDash([]); c.globalAlpha = 1; c.fillStyle = '#2fa84f'; c.font = '12px Segoe UI'; c.fillText('aici a lucrat ultima dată', 125, 90); },
    btnOptim(c, t, W, H) { D.optimize(c, t, W, H); },
    btnDevices(c, t, W, H) { D.device(c, t, W, H); },
    portSel(c, t, W, H) { c.fillStyle = '#f6f7f8'; c.fillRect(0, 0, W, H); c.fillStyle = '#ddd'; c.fillRect(30, 70, 70, 50); c.fillStyle = '#555'; c.font = '12px Segoe UI'; c.fillText('PC', 55, 100); c.fillStyle = '#333'; c.fillRect(200, 60, 80, 70); c.fillStyle = '#fff'; c.fillText('laser', 225, 100);
      const k = Math.min(1, t / .6); c.strokeStyle = '#444'; c.lineWidth = 3; c.beginPath(); c.moveTo(100, 95); c.bezierCurveTo(140, 140, 160, 50, 100 + 100 * k, 95); c.stroke(); if (t > .6) { c.fillStyle = '#2fa84f'; c.font = 'bold 13px Segoe UI'; c.fillText('✓ COM3 conectat', 95, 40); } },
    ctrlSel(c, t, W, H) { D.grbl(c, t, W, H); },
    ovF(c, t, W, H) { wood(c, W, H); const sp = t < .5 ? 1 : 2.2; const f = Math.min(1, (t < .5 ? t * .5 : .25 + (t - .5) * 1.1)); const p = burnPath(c, star, f); head(c, p[0], p[1], f < 1); c.fillStyle = '#333'; c.font = 'bold 13px Segoe UI'; c.fillText('Viteză ' + (t < .5 ? 100 : 150) + '%', 200, 25); },
    ovS(c, t, W, H) { wood(c, W, H); const f = Math.min(1, t / .9); const half = Math.min(f, .5); burnPath(c, star, half, '#3a2410', 3); if (f > .5) { const a = along(star, f), i0 = along(star, .5); c.strokeStyle = '#9b7a4f'; c.lineWidth = 2; c.beginPath(); c.moveTo(i0.p[0], i0.p[1]); star.slice(i0.n, a.n).forEach(q => c.lineTo(q[0], q[1])); c.lineTo(a.p[0], a.p[1]); c.stroke(); }
      const p = along(star, f).p; head(c, p[0], p[1], f < 1); c.fillStyle = '#333'; c.font = 'bold 13px Segoe UI'; c.fillText('Putere ' + (f < .5 ? 100 : 60) + '%', 200, 25); },
  });

  // ---- legare ----
  const bindMap = { btnStart: 'btnStart', btnPause: 'btnPause', btnStop: 'btnStop', btnFrame: 'btnFrame', btnFrameHull: 'btnFrameHull', btnSendFile: 'btnSendFile', btnRunFile: 'btnRunFile', btnHome: 'btnHome', btnGoOrigin: 'btnGoOrigin',
    startFrom: 'startFrom', jobAnchor: 'jobAnchor', btnLastPos: 'btnLastPos', btnOptim: 'btnOptim', btnDevices: 'btnDevices', portSel: 'portSel', ctrlSel: 'ctrlSel' };
  Object.entries(bindMap).forEach(([id, key]) => { const el = $(id); if (el) ui.bindTip(el, key); });
  [['cutSel', 'cutSel'], ['useSelOrigin', 'useSelOrigin']].forEach(([id, key]) => { const el = $(id) && $(id).closest('label'); if (el) ui.bindTip(el, key); });
  document.querySelectorAll('#ltab-laser .ovr > span').forEach((sp, i) => ui.bindTip(sp, i ? 'ovS' : 'ovF'));

  // ---- caseta „Ce se va întâmpla” ----
  const box = document.createElement('div'); box.id = 'laserHint'; $('machineState').after(box);
  const fmt = v => (Math.round(v * 10) / 10).toString().replace('.', ',');
  function jobInfo() {
    const objs = $('cutSel').checked && S.sel.length ? LC.selObjs() : S.objects.filter(o => { const L = LC.layer(o.layer); return L && L.output !== false && L.show !== false; });
    if (!objs.length) return null; let b = [1e9, 1e9, -1e9, -1e9]; objs.forEach(o => { const q = LC.bbox(o); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; });
    return { n: objs.length, w: b[2] - b[0], h: b[3] - b[1], b, out: b[0] < -0.01 || b[1] < -0.01 || b[2] > S.machine.w + 0.01 || b[3] > S.machine.h + 0.01 };
  }
  const startTxt = () => ({ abs: 'exact pe poziția de pe ecran', user: 'față de originea utilizator', cur: 'pornind din poziția curentă a capului' })[$('startFrom').value] || '';
  // estimarea de timp pentru proiectul curent (aceeași ca în bara de jos) + straturile care se vor arde
  function estTxt() {
    const e = LC.lastEst; let t;
    if (!e) t = '<br>⏱ Estimarea se calculează…';
    else if (e.big) t = '<br>⏱ Pentru imagini mari, timpul îl vezi cu <b>Previzualizare</b>.';
    else { const end = new Date(Date.now() + e.time * 1000); t = `<br>⏱ Timp estimat: <b>${GCode.fmtTime(e.time)}</b> · gata pe la <b>${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}</b>`; }
    const L = LC.usedLayers().filter(x => x.output !== false); if (L.length) t += '<br>' + L.slice(0, 5).map(x => `<span class="lhL"><i style="background:${x.color}"></i>${x.name}: ${x.mode === 'fill' ? 'umplere' : x.mode === 'image' ? 'imagine' : 'linie'} · ${LC.numFmt ? (LC.numFmt.grp(x.speed) || x.speed) : x.speed} mm/min · ${x.power}%${x.passes > 1 ? ' · ' + x.passes + '×' : ''}</span>`).join('<br>') + (L.length > 5 ? `<br>… încă ${L.length - 5} ${L.length - 5 === 1 ? 'strat' : 'straturi'}` : '');
    return t; }
  function what(key) {
    const con = LC.grbl && LC.grbl.connected, j = jobInfo();
    const need = con ? '' : '<span class="warn">Laserul nu e conectat – alege portul de jos.</span><br>';
    const size = j ? `${fmt(j.w)} × ${fmt(j.h)} mm` : '';
    switch (key) {
      case 'btnStart': return need + (j ? `Laserul va tăia/grava <b>${j.n} ${j.n === 1 ? 'formă' : 'forme'}</b> (${size}), ${startTxt()}.${j.out ? ' <span class="warn">Atenție: o parte iese din zona de lucru!</span>' : ''} Rulează întâi Cadru.${estTxt()}` : 'Nu ai nimic de trimis: desenează sau importă ceva.');
      case 'btnFrame': return need + (j ? `Capul se va plimba, <b>cu laserul stins</b>, pe dreptunghiul de ${size}, ${startTxt()}.` : 'Nu ai nimic desenat pentru cadru.');
      case 'btnFrameHull': return need + (j ? `Capul va ocoli <b>conturul exterior</b> al lucrării (${size}), cu laserul stins.` : 'Nu ai nimic desenat pentru cadru.');
      case 'btnPause': return need + 'Lucrarea se oprește pe loc, laserul se stinge. Apasă din nou ca să continue.';
      case 'btnStop': return need + 'Lucrarea se oprește definitiv și laserul se stinge imediat.';
      case 'btnHome': return need + 'Capul merge în colțul cu limitatoare și se resetează poziția. Deblochează și alarmele.';
      case 'btnGoOrigin': return need + 'Capul merge la punctul 0,0, cu laserul stins.';
      case 'btnSendFile': return j ? `Se salvează lucrarea (${size}) ca fișier .gcode pe calculator. Laserul nu pornește.` : 'Nu ai nimic de salvat.';
      case 'btnRunFile': return need + 'Alegi un fișier .gcode și îl trimiți direct la laser.';
      case 'startFrom': return `Acum: <b>${$('startFrom').selectedOptions[0].text}</b> – lucrarea se așază ${startTxt()}.`;
      case 'jobAnchor': return 'Alegi ce punct al lucrării cade în punctul de pornire (contează la „Poziția curentă” și „Origine utilizator”).';
      case 'cutSel': return $('cutSel').checked ? `Pornit: se trimit doar cele ${S.sel.length} forme selectate.` : 'Oprit: se trimite tot proiectul vizibil.';
      case 'useSelOrigin': return 'Originea lucrării se calculează doar după formele selectate.';
      case 'btnLastPos': return 'Arată pe ecran conturul ultimei lucrări trimise.';
      case 'btnOptim': return 'Deschide setările pentru ordinea de tăiere.';
      case 'btnDevices': return 'Deschide lista de lasere: mărime masă, viteză și putere maximă.';
      case 'portSel': return con ? 'Conectat. Alege „Deconectează” ca să eliberezi portul.' : 'Alege portul COM al laserului ca să te conectezi.';
      case 'ctrlSel': return 'BurnCraft Studio folosește controlere GRBL.';
      case 'ovF': return need + 'Schimbă viteza din mers, fără să oprești lucrarea.';
      case 'ovS': return need + 'Schimbă puterea din mers, fără să oprești lucrarea.';
    }
    return null;
  }
  function idle() {
    const con = LC.grbl && LC.grbl.connected, j = jobInfo();
    if (!con) return '<b>Pașii:</b> 1. Alege portul laserului jos → 2. Cadru, ca să vezi unde lucrează → 3. Start.';
    if (!j) return '<b>Conectat.</b> Desenează sau importă ceva, apoi folosește Cadru și Start.';
    return `<b>Gata de lucru:</b> ${j.n} ${j.n === 1 ? 'formă' : 'forme'}, ${fmt(j.w)} × ${fmt(j.h)} mm.${j.out ? ' <span class="warn">O parte iese din zona de lucru!</span>' : ''} Apasă Cadru, apoi Start.`;
  }
  let cur = null;
  const render = () => { const t = cur ? what(cur) : null; box.innerHTML = `<div class="lhT">${t ? 'Ce se va întâmpla' : 'Cum se folosește'}</div><div>${t || idle()}</div>`; box.classList.toggle('act', !!t); };
  const prev = ui.onTipHover; ui.onTipHover = (key, on) => { prev && prev(key, on); if (H[key]) { cur = on ? key : null; render(); } };
  render(); setInterval(() => { if (!cur && $('ltab-laser').offsetParent) render(); }, 1500);
})();
