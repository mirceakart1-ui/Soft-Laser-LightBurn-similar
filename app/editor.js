// BurnCraft Studio — nucleul editorului: stare, obiecte, desenare, unelte, operații
'use strict';
const LC = window.LC = {};
(() => {
  const { M } = Geo;
  const $ = id => document.getElementById(id);
  const cv = $('cv'), mainCtx = cv.getContext('2d'); let ctx = mainCtx;
  LC.$ = $;

  const PALETTE = ['#000000', '#0000ff', '#ff0000', '#00c000', '#c8b400', '#ff8000', '#00c8c8', '#ff00ff', '#a0a0a0', '#000096', '#960000', '#009600',
    '#969600', '#c08040', '#0096ff', '#960096', '#646464', '#7d87b9', '#bb7784', '#4a6fe3', '#d33f6a', '#8cd78c', '#f0b98d', '#e0a0c8', '#fa64b4', '#500a78',
    '#b45a00', '#004754', '#4fc454', '#e8b830', '#e8501e', '#1e90e0'];
  LC.PALETTE = PALETTE;
  const MODE_RO = { line: 'Linie', fill: 'Umplere', offset: 'Umplere offset', fillline: 'Umplere+Linie', image: 'Imagine' };
  LC.MODE_RO = MODE_RO;

  function defaultLayer(id) {
    return { id, name: id >= 30 ? 'T' + (id - 29) : 'C' + String(id).padStart(2, '0'), color: PALETTE[id], mode: 'line', speed: 3000, power: 20, minPower: 0, passes: 1,
      zOffset: 0, zStep: 0, air: true, output: id < 30, show: true, kerf: 0, tabs: false, tabCount: 4, tabWidth: 0.5, perf: false, perfOn: 2, perfOff: 1,
      interval: 0.1, angle: 0, bidir: true, crosshatch: false, overscan: 2.5, fillIndiv: false, dither: 'jarvis', dpi: 254, negative: false, passThrough: false };
  }
  LC.defaultLayer = defaultLayer;

  const store = (k, d) => { try { const v = JSON.parse(localStorage.getItem('lasercerc2.' + k)); return v ?? d; } catch (e) { return d; } };
  const save = (k, v) => localStorage.setItem('lasercerc2.' + k, JSON.stringify(v));
  LC.store = store; LC.save = save;

  const MACHINES = {
    ikier: { name: 'iKier K1 Pro 24W (410×410)', w: 410, h: 410, sMax: 1000, rapid: 6000 },
    icube: { name: 'Sculpfun iCube (130×130)', w: 130, h: 130, sMax: 1000, rapid: 3000 },
    custom: { name: 'Personalizat', w: 400, h: 400, sMax: 1000, rapid: 5000 },
  };
  LC.MACHINES = MACHINES;

  const S = LC.S = {
    machine: Object.assign({ key: 'ikier', baud: 115200, powerCap: 100, zEnabled: false, fireEnabled: false, firePower: 1, startGcode: '', endGcode: '',
      rotary: { on: false, mmPerRot: 40, diameter: 50 }, origin: 'bl' }, MACHINES.ikier, store('machine', {})),
    layers: {}, layerOrder: [],
    objects: [], sel: [], clip: null, nextId: 1, nextGroup: 1,
    images: new Map(), imgSrc: new Map(),
    view: { scale: 1.5, ox: 40, oy: 600 },
    undo: [], redo: [],
    tool: 'select', curLayer: 0, snap: store('snap', true), showFill: true, showTravel: true,
    preview: null, simPos: 1,
    optimize: Object.assign({ innerFirst: true, nearest: true, bestStart: true, returnHome: true }, store('optimize', {})),
    poly: Object.assign({ sides: 6, points: 5, inner: 0.45 }, store('poly', {})),
    fileName: 'proiect', dirty: false,
  };
  LC.saveMachine = () => save('machine', S.machine);

  // ---------------- straturi ----------------
  LC.layer = id => { if (!S.layers[id]) { S.layers[id] = defaultLayer(id); } if (!S.layerOrder.includes(id)) S.layerOrder.push(id); return S.layers[id]; };
  LC.usedLayers = () => { const used = new Set(S.objects.map(o => o.layer)); S.layerOrder = S.layerOrder.filter(id => used.has(id)); used.forEach(id => LC.layer(id)); return S.layerOrder.map(id => S.layers[id]); };

  // ---------------- undo ----------------
  const strip = o => { const c = Object.assign({}, o); delete c._pv; delete c._pvKey; return c; };
  LC.strip = strip;
  const snap = () => JSON.stringify({ o: S.objects.map(strip), l: S.layers, lo: S.layerOrder, s: S.sel });
  LC.pushUndo = () => { S.undo.push(snap()); if (S.undo.length > 80) S.undo.shift(); S.redo = []; S.dirty = true; LC.clearPreview(); };
  const restore = s => { const d = JSON.parse(s); S.objects = d.o; S.layers = d.l; S.layerOrder = d.lo; S.sel = d.s.filter(id => S.objects.some(o => o.id === id)); LC.refresh(); };
  LC.undo = () => { if (!S.undo.length) return; S.redo.push(snap()); restore(S.undo.pop()); };
  LC.redo = () => { if (!S.redo.length) return; S.undo.push(snap()); restore(S.redo.pop()); };

  // ---------------- obiecte ----------------
  LC.selObjs = () => S.objects.filter(o => S.sel.includes(o.id));
  // cache pe obiect: Path2D în coordonate de lucru + bbox, refăcut doar când se schimbă liniile
  const geoCache = new WeakMap(); let geoSerial = 0;
  // variantă simplificată (mai puține puncte) pentru formele foarte mici pe ecran
  function lodOf(g) { if (g.lod) return g.lod; const path = new Path2D(); g.pts.forEach((q, i) => { if (!q.length) return; const st = Math.max(1, Math.ceil(q.length / 12)); path.moveTo(q[0][0], q[0][1]); for (let j = st; j < q.length; j += st) path.lineTo(q[j][0], q[j][1]); if (g.cl[i]) path.closePath(); else path.lineTo(q[q.length - 1][0], q[q.length - 1][1]); }); return g.lod = path; }
  function geoOf(o) {
    let c = geoCache.get(o); const ps = o.paths || [];
    if (c && c.paths === ps && c.n === ps.length && ps.every((p, i) => c.pts[i] === p.pts && c.cl[i] === !!p.closed)) return c;
    const path = new Path2D();
    for (const p of ps) { const q = p.pts; if (!q.length) continue; path.moveTo(q[0][0], q[0][1]); for (let i = 1; i < q.length; i++) path.lineTo(q[i][0], q[i][1]); if (p.closed) path.closePath(); }
    c = { v: ++geoSerial, paths: ps, n: ps.length, pts: ps.map(p => p.pts), cl: ps.map(p => !!p.closed), path, bb: Geo.bboxPaths(ps) || [0, 0, 0, 0], np: ps.reduce((s, p) => s + p.pts.length, 0) }; geoCache.set(o, c); return c;
  }
  LC.geoOf = geoOf; LC.imagePreview = o => imagePreview(o);
  LC.bbox = o => o.type === 'image' ? GCode.imageBBox(o) : geoOf(o).bb.slice();
  LC.unionBBox = list => { let b = null; for (const o of list) { const q = LC.bbox(o); b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q.slice(); } return b; };
  LC.selBBox = () => LC.unionBBox(LC.selObjs());

  LC.applyM = (o, m) => {
    if (o.type === 'vector') {
      o.paths = Geo.xfPaths(o.paths, m);
      if (o.text) o.tm = M.mul(m, o.tm || M.id());
      if (o.shape) { o.tm = M.mul(m, o.tm || M.id()); LC.normShape(o); }
    } else {
      const c = M.ap(m, [o.cx, o.cy]); o.cx = c[0]; o.cy = c[1];
      const det = m.a * m.d - m.b * m.c;
      const ang = Math.atan2(m.b, m.a) * 180 / Math.PI;
      const r = (o.rot || 0) * Math.PI / 180;
      // scalare în sistemul local al imaginii
      const ux = [Math.cos(r), Math.sin(r)], uy = [-Math.sin(r), Math.cos(r)];
      const mx = [m.a * ux[0] + m.c * ux[1], m.b * ux[0] + m.d * ux[1]], my = [m.a * uy[0] + m.c * uy[1], m.b * uy[0] + m.d * uy[1]];
      o.w *= Math.hypot(mx[0], mx[1]); o.h *= Math.hypot(my[0], my[1]);
      if (det < 0) { o.flipX = !o.flipX; o.rot = -(o.rot || 0) + ang + 180; }
      else o.rot = (o.rot || 0) + ang;
      o.rot = ((o.rot % 360) + 360) % 360; if (o.rot > 180) o.rot -= 360;
    }
  };
  // forme parametrice (dreptunghi cu rază, elipsă, poligon) – coordonate locale centrate în 0,0
  LC.shapeLocal = sh => sh.type === 'rect' ? Geo.rectPaths(-sh.w / 2, -sh.h / 2, sh.w, sh.h, sh.r || 0) : sh.type === 'ellipse' ? [Geo.ellipsePath(0, 0, sh.rx, sh.ry)] : Geo.polygonPaths(0, 0, sh.r, sh.n, sh.star, sh.inner);
  LC.regenShape = o => { o.paths = Geo.xfPaths(LC.shapeLocal(o.shape), o.tm); };
  LC.normShape = o => { const t = o.tm, sh = o.shape; if (Math.abs(t.b) > 1e-9 || Math.abs(t.c) > 1e-9) return;
    const sx = Math.abs(t.a), sy = Math.abs(t.d);
    if (sh.type === 'rect') { sh.w *= sx; sh.h *= sy; } else if (sh.type === 'ellipse') { sh.rx *= sx; sh.ry *= sy; } else { if (Math.abs(sx - sy) > 1e-6) return; sh.r *= sx; }
    o.tm = { a: Math.sign(t.a) || 1, b: 0, c: 0, d: Math.sign(t.d) || 1, e: t.e, f: t.f }; LC.regenShape(o); };
  LC.addShape = (sh, cx, cy, layer) => { const o = { type: 'vector', layer, shape: sh, tm: M.tr(cx, cy) }; LC.regenShape(o); return LC.addObj(o); };
  LC.addObj = (o, select = true) => { o.id = S.nextId++; LC.layer(o.layer); S.objects.push(o); if (select) S.sel = [o.id]; return o; };
  // plasează căi (coordonate oarecare) centrat pe zona de lucru, cu scalare dacă e prea mare
  LC.placeVector = (paths, layer, extra = {}, fit = true) => {
    const b = Geo.bboxPaths(paths); if (!b) return null;
    const m = S.machine; let sc = 1;
    if (fit) { const w = b[2] - b[0], h = b[3] - b[1]; if (w > m.w * 0.95 || h > m.h * 0.95) sc = Math.min(m.w * 0.9 / w, m.h * 0.9 / h); }
    const T = M.mul(M.tr(m.w / 2, m.h / 2), M.mul(M.sc(sc, sc), M.tr(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)));
    const o = Object.assign({ type: 'vector', layer, paths: Geo.xfPaths(paths, T) }, extra);
    if (o.text) o.tm = T;
    return LC.addObj(o);
  };
  // Import cu culori: fiecare culoare merge pe stratul cu cea mai apropiată culoare din paletă
  const hexRgb = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
  const parseCol = c => { if (!c) return [0, 0, 0]; if (c[0] === '#') return hexRgb(c); const m = c.match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0]; };
  LC.colorToLayer = c => { const [r, g, b] = parseCol(c); let best = 0, bd = Infinity;
    for (let i = 0; i < 30; i++) { const [R, G, B] = hexRgb(PALETTE[i]); const d = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (b - B) ** 2 * 0.11; if (d < bd) { bd = d; best = i; } } return best; };
  LC.placeColored = (paths, extra = {}) => {
    const b = Geo.bboxPaths(paths); if (!b) return [];
    const m = S.machine; let sc = 1; const w = b[2] - b[0], h = b[3] - b[1];
    if (w > m.w * 0.95 || h > m.h * 0.95) sc = Math.min(m.w * 0.9 / w, m.h * 0.9 / h);
    const T = M.mul(M.tr(m.w / 2, m.h / 2), M.mul(M.sc(sc, sc), M.tr(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2)));
    const byLayer = new Map();
    // un obiect pentru fiecare element din fișier (linie, cerc, traseu…), toate grupate
    const byEl = new Map(), layers = new Set();
    paths.forEach((p, i) => { const k = p.e ?? i; if (!byEl.has(k)) byEl.set(k, { l: LC.colorToLayer(p.c), ps: [] }); byEl.get(k).ps.push(p.nodes ? { closed: p.closed, nodes: p.nodes, pts: p.pts } : { closed: p.closed, pts: p.pts }); });
    let items = [...byEl.values()];
    if (items.length > 3000) { const m2 = new Map(); items.forEach(it => { if (!m2.has(it.l)) m2.set(it.l, { l: it.l, ps: [] }); m2.get(it.l).ps.push(...it.ps); }); items = [...m2.values()]; }
    const g = items.length > 1 ? S.nextGroup++ : undefined; const ids = [];
    for (const it of items) { layers.add(it.l); const o = Object.assign({ type: 'vector', layer: it.l, paths: Geo.xfPaths(it.ps, T) }, extra); if (g) o.group = g; ids.push(LC.addObj(o, false).id); }
    S.sel = ids; return [...layers];
  };
  // Import DXF: dimensiuni reale (mm), fiecare linie e un obiect, fiecare strat din DXF devine un strat separat cu numele lui
  LC.placeDXF = (paths, extra = {}) => {
    const b = Geo.bboxPaths(paths); if (!b) return { layers: [], moved: false, big: false };
    const m = S.machine, w = b[2] - b[0], h = b[3] - b[1];
    const fits = b[0] >= -1e-6 && b[1] >= -1e-6 && b[2] <= m.w + 1e-6 && b[3] <= m.h + 1e-6;
    const T = fits ? M.tr(0, 0) : M.tr(m.w / 2 - (b[0] + b[2]) / 2, m.h / 2 - (b[1] + b[3]) / 2);
    const info = paths.dxf || { layers: {} };
    const usedNames = [...new Set(paths.map(p => p.ln || '0'))];
    const byLayerName = usedNames.length > 1;     // mai multe straturi în DXF → le păstrăm; altfel împărțim după culoare
    const map = new Map(), taken = new Set();
    const pick = col => { const [r, g, bb] = parseCol(col); let best = -1, bd = Infinity;
      for (let i = 0; i < 30; i++) { if (taken.has(i)) continue; const [R, G, B] = hexRgb(PALETTE[i]); const d = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (bb - B) ** 2 * 0.11; if (d < bd) { bd = d; best = i; } }
      return best < 0 ? LC.colorToLayer(col) : best; };
    if (byLayerName) usedNames.forEach(n => { const col = (info.layers[n] && info.layers[n].color) || paths.find(p => (p.ln || '0') === n).c; const idx = pick(col); taken.add(idx); map.set(n, idx); const L = LC.layer(idx); L.name = n; });
    const byEl = new Map();
    paths.forEach((p, i) => { const k = p.e ?? i; if (!byEl.has(k)) byEl.set(k, { l: byLayerName ? map.get(p.ln || '0') : LC.colorToLayer(p.c), ps: [] }); byEl.get(k).ps.push({ closed: p.closed, pts: p.pts }); });
    let items = [...byEl.values()];
    if (items.length > 3000) { const m2 = new Map(); items.forEach(it => { if (!m2.has(it.l)) m2.set(it.l, { l: it.l, ps: [] }); m2.get(it.l).ps.push(...it.ps); }); items = [...m2.values()]; }
    const g = items.length > 1 ? S.nextGroup++ : undefined; const ids = [], layers = new Set();
    for (const it of items) { layers.add(it.l); const o = Object.assign({ type: 'vector', layer: it.l, paths: Geo.xfPaths(it.ps, T) }, extra); if (g) o.group = g; ids.push(LC.addObj(o, false).id); }
    S.sel = ids;
    return { layers: [...layers], names: byLayerName ? usedNames : null, moved: !fits, big: w > m.w || h > m.h, w, h, objects: items.length, info };
  };
  // proiect Bambu Suite (.lac): fiecare proces + culoare devine un strat cu setările din proiect; formele rămân separate, grupate
  LC.placeLAC = r => {
    const all = r.groups.flatMap(g => g.items.flatMap(it => it.paths)); const b = Geo.bboxPaths(all); if (!b) return null;
    const m = S.machine, w = b[2] - b[0], h = b[3] - b[1], fits = b[0] >= 0 && b[1] >= 0 && b[2] <= m.w && b[3] <= m.h;
    const T = fits ? M.tr(0, 0) : M.tr(m.w / 2 - (b[0] + b[2]) / 2, m.h / 2 - (b[1] + b[3]) / 2);
    const taken = new Set(S.objects.map(o => o.layer)), g = S.nextGroup++, ids = [], layers = [];
    for (const gr of r.groups) {
      const [cr, cg, cb] = parseCol(gr.color); let best = -1, bd = Infinity;
      for (let i = 0; i < 30; i++) { if (taken.has(i)) continue; const [R, G, B] = hexRgb(PALETTE[i]); const d = (cr - R) ** 2 * 0.3 + (cg - G) ** 2 * 0.59 + (cb - B) ** 2 * 0.11; if (d < bd) { bd = d; best = i; } }
      if (best < 0) best = LC.colorToLayer(gr.color); taken.add(best);
      const L = LC.layer(best); L.name = gr.name; L.mode = gr.mode === 'image' ? 'line' : gr.mode; if (gr.speed) L.speed = gr.speed; if (gr.power != null) L.power = gr.power; L.passes = gr.passes || 1; if (gr.interval) L.interval = gr.interval;
      layers.push(best);
      gr.items.forEach(it => { if (!it.paths.length) return; ids.push(LC.addObj({ type: 'vector', layer: best, paths: Geo.xfPaths(it.paths, T), group: g, name: it.name }, false).id); });
    }
    S.sel = ids; return { w, h, moved: !fits, big: w > m.w || h > m.h, objects: ids.length, layers };
  };
  LC.addImage = async (dataURL, name) => {
    const img = await Importers.loadImage(dataURL);
    const imgId = 'img' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    S.images.set(imgId, img); S.imgSrc.set(imgId, dataURL);
    const m = S.machine; let w = img.width * 25.4 / 96, h = img.height * 25.4 / 96;
    const k = Math.min(1, m.w * 0.6 / w, m.h * 0.6 / h); w *= k; h *= k;
    let lid = LC.usedLayers().find(l => l.mode === 'image'); lid = lid ? lid.id : firstFreeLayer('image');
    return LC.addObj({ type: 'image', layer: lid, imgId, name, cx: m.w / 2, cy: m.h / 2, w, h, rot: 0, flipX: false, flipY: false, adj: { brightness: 0, contrast: 0, gamma: 1, threshold: 128 } });
  };
  function firstFreeLayer(mode) {
    for (let i = 0; i < 30; i++) if (!S.objects.some(o => o.layer === i)) { const L = LC.layer(i); L.mode = mode; if (mode === 'image') { L.speed = 4000; L.power = 40; } return i; }
    return 0;
  }

  // ---------------- vedere ----------------
  setInterval(() => { if (!S.sel.length || dragState || S.preview || document.hidden || !document.hasFocus() || S.lowPower) return; let n = 0; for (const o of LC.selObjs()) { if (o.paths) for (const p of o.paths) n += p.pts.length; if (n > 20000) return; } S.ants = ((S.ants || 0) + 1) % 8; LC.draw(); }, 160);
  LC.resize = () => { cvRect = null; const r = cv.getBoundingClientRect(), dpr = LC.dpr(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); LC.draw(); };
  LC.fit = (b) => {
    const r = cv.getBoundingClientRect(), m = S.machine, pad = 30; b = b || [0, 0, m.w, m.h];
    const w = Math.max(1, b[2] - b[0]), h = Math.max(1, b[3] - b[1]);
    const sc = Math.min((r.width - pad * 2) / w, (r.height - pad * 2) / h);
    S.view.scale = Math.max(0.1, Math.min(80, sc)); S.view.ox = (r.width - w * S.view.scale) / 2 - b[0] * S.view.scale; S.view.oy = (r.height + h * S.view.scale) / 2 + b[1] * S.view.scale; LC.draw();
  };
  const w2s = LC.w2s = (x, y) => [S.view.ox + x * S.view.scale, S.view.oy - y * S.view.scale];
  const s2w = LC.s2w = (x, y) => [(x - S.view.ox) / S.view.scale, (S.view.oy - y) / S.view.scale];

  // ---------------- previzualizare imagine ----------------
  function imagePreview(o) {
    const L = S.layers[o.layer] || defaultLayer(o.layer);
    const key = JSON.stringify(o.adj) + L.dither + L.negative + L.passThrough + o.imgId + (S.lowPower ? 'L' : '');
    if (o._pv && o._pvKey === key) return o._pv;
    const img = S.images.get(o.imgId); if (!img) return null;
    const k = Math.min(1, (S.lowPower ? 400 : 700) / Math.max(img.width, img.height));
    const fake = { cx: img.width * k / 2, cy: img.height * k / 2, w: img.width * k, h: img.height * k, rot: 0 };
    const r = ImgProc.render(img, fake, 1, [0, 0, img.width * k, img.height * k]);
    ImgProc.adjust(r.g, o.adj, L.negative);
    const d = ImgProc.dither(r.g, r.w, r.h, L.passThrough ? 'pass' : L.dither, o.adj.threshold);
    o._pv = ImgProc.toCanvas(d, r.w, r.h); o._pvKey = key; return o._pv;
  }

  // ---------------- desenare ----------------
  let marquee = null, penPts = null, hoverPt = null, dragState = null; const CLOSE_PX = 16;
  // pe calculatoare slabe (Mod ușor) desenăm la rezoluție 1:1, nu la rezoluția mărită a ecranelor HiDPI
  LC.dpr = () => S.lowPower ? 1 : Math.min(2, window.devicePixelRatio || 1);
  let drawPending = false, staticCv = null, staticHash = null; const imgIds = new WeakMap(); let imgN = 0;
  const imgSerial = im => { if (!im) return 0; let v = imgIds.get(im); if (!v) { v = ++imgN; imgIds.set(im, v); } return v; };
  const strHash = s => { let x = 0; for (let i = 0; i < s.length; i++) x = (Math.imul(x, 31) + s.charCodeAt(i)) | 0; return x; };
  LC.invalidate = () => { staticHash = null; LC.draw(); };
  LC.draw = () => { if (drawPending) return; drawPending = true; requestAnimationFrame(() => { drawPending = false; LC.drawNow(); }); };
  let cvRect = null; new ResizeObserver(() => { cvRect = null; }).observe(cv); window.addEventListener('resize', () => { cvRect = null; });
  LC.drawNow = () => {
    drawPending = false; const r = cvRect || (cvRect = cv.getBoundingClientRect()), W = r.width, H = r.height, m = S.machine, sc = S.view.scale;
    const dpr = LC.dpr();
    const drawBg = () => {
    ctx.fillStyle = '#f3f3f3'; ctx.fillRect(0, 0, W, H);
    if (S.camBg && S.camBgImg) { const [cx0, cy0] = w2s(0, m.h); ctx.globalAlpha = S.camOpacity || 0.6; ctx.drawImage(S.camBgImg, cx0, cy0, m.w * sc, m.h * sc); ctx.globalAlpha = 1; }
    const [bx, by] = w2s(0, m.h);
    if (!S.camBg) { ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, m.w * sc, m.h * sc); }
    const target = 9 / sc; const steps = [1, 2, 5, 10, 20, 50, 100]; const step = steps.find(s => s >= target) || 100;
    ctx.lineWidth = 1; ctx.strokeStyle = '#e3e3e3'; ctx.beginPath();
    for (let x = 0; x <= m.w + 1e-6; x += step) { const [sx] = w2s(x, 0); ctx.moveTo(Math.round(sx) + .5, by); ctx.lineTo(Math.round(sx) + .5, by + m.h * sc); }
    for (let y = 0; y <= m.h + 1e-6; y += step) { const [, sy] = w2s(0, y); ctx.moveTo(bx, Math.round(sy) + .5); ctx.lineTo(bx + m.w * sc, Math.round(sy) + .5); }
    ctx.stroke(); ctx.strokeStyle = '#8c8c8c'; ctx.strokeRect(Math.round(bx) + .5, Math.round(by) + .5, Math.round(m.w * sc), Math.round(m.h * sc));
    { const [ox0, oy0] = w2s(0, 0); ctx.fillStyle = '#2fa84f'; ctx.fillRect(ox0 - 4, oy0 - 4, 8, 8); ctx.font = '11px Segoe UI, Arial'; ctx.fillStyle = '#d02020'; ctx.fillText('X', ox0 + 28, oy0 + 12); ctx.fillStyle = '#555'; ctx.fillText('Y', ox0 - 9, oy0 - 26); }

    };
    if (S.preview) { drawBg(); drawPreview(); drawHead(); drawRulers(W, H); return; }
    const [vw0, vw3] = s2w(0, 0), [vw2, vw1] = s2w(W, H);
    // stratul static (fundal, grilă, forme) se redesenează doar când se schimbă ceva în desen sau în vedere;
    // animațiile (selecția „furnici”, evidențierea la hover, cursorul de text) desenează doar deasupra lui
    let h = 7; const mix = v => { h = (Math.imul(h, 31) + (v | 0)) | 0; };
    [W * 10, H * 10, dpr * 100, S.view.ox * 100, S.view.oy * 100, sc * 1000, S.showFill ? 1 : 0, S.camBg ? 1 : 0, imgSerial(S.camBgImg), (S.camOpacity || 0) * 100, S.objects.length, m.w, m.h].forEach(mix);
    for (const k in S.layers) { const L = S.layers[k]; mix(+k); mix(strHash(L.color + L.show + L.output + L.mode + L.dither + L.negative + L.passThrough)); }
    for (const o of S.objects) { mix(o.id); mix(o.layer);
      if (o.type === 'image') { [o.cx * 100, o.cy * 100, o.w * 100, o.h * 100, (o.rot || 0) * 10, o.flipX ? 1 : 0, o.flipY ? 2 : 0, S.sel.includes(o.id) ? 1 : 0, o.id === S.hoverId ? 1 : 0, strHash(JSON.stringify(o.adj || 0) + o.imgId)].forEach(mix); }
      else mix(S.sel.includes(o.id) ? -1 : geoOf(o).v); }
    const pxW = cv.width, pxH = cv.height;
    if (!staticCv || staticCv.width !== pxW || staticCv.height !== pxH) { staticCv = document.createElement('canvas'); staticCv.width = pxW; staticCv.height = pxH; staticHash = null; }
    if (h !== staticHash) {
      staticHash = h; ctx = staticCv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      try {
        drawBg();
        for (const o of S.objects) {
          const L = S.layers[o.layer] || defaultLayer(o.layer); if (L.show === false) continue;
          ctx.globalAlpha = L.output ? 1 : 0.35;
          if (o.type === 'image') {
            const pv = imagePreview(o); if (!pv) continue;
            const [x, y] = w2s(o.cx, o.cy);
            ctx.save(); ctx.translate(x, y); ctx.rotate(-(o.rot || 0) * Math.PI / 180); ctx.scale(o.flipX ? -1 : 1, o.flipY ? -1 : 1);
            ctx.imageSmoothingEnabled = sc * o.w / pv.width < 1.5; ctx.drawImage(pv, -o.w * sc / 2, -o.h * sc / 2, o.w * sc, o.h * sc);
            const isS = S.sel.includes(o.id); if (isS) ctx.setLineDash([4, 4]); ctx.strokeStyle = o.id === S.hoverId && !isS ? '#2d7ff9' : L.color; ctx.lineWidth = isS ? 1 : o.id === S.hoverId ? 2 : 1; ctx.strokeRect(-o.w * sc / 2, -o.h * sc / 2, o.w * sc, o.h * sc); ctx.setLineDash([]);
            ctx.restore(); ctx.globalAlpha = 1; continue;
          }
          if (S.sel.includes(o.id)) { ctx.globalAlpha = 1; continue; }   // cele selectate se desenează deasupra (se pot muta fără să redesenăm tot)
          const g = geoOf(o), bb = g.bb;
          if (bb[2] < vw0 || bb[0] > vw2 || bb[3] < vw1 || bb[1] > vw3) { ctx.globalAlpha = 1; continue; }
          const k = 1 / sc, ssz = Math.max(bb[2] - bb[0], bb[3] - bb[1]) * sc;
          ctx.setTransform(dpr * sc, 0, 0, -dpr * sc, dpr * S.view.ox, dpr * S.view.oy);
          if (ssz < 1.5) { ctx.fillStyle = L.color; ctx.fillRect(bb[0], bb[1], Math.max(bb[2] - bb[0], k), Math.max(bb[3] - bb[1], k)); }
          else { const path = ssz < 24 && g.np > 24 ? lodOf(g) : g.path;
            if (S.showFill && L.mode !== 'line') { ctx.fillStyle = L.color + '55'; ctx.fill(path, 'evenodd'); }
            ctx.strokeStyle = L.color; ctx.lineWidth = 1.2 * k; ctx.stroke(path); }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
        }
      } finally { ctx.globalAlpha = 1; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx = mainCtx; }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(staticCv, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // deasupra: formele selectate și cea de sub mouse
    for (const o of S.objects) {
      if (o.type === 'image') continue; const isS = S.sel.includes(o.id), isH = !isS && (o.id === S.hoverId || (S.hoverSet && S.hoverSet.has(o.id))); if (!isS && !isH) continue;
      const L = S.layers[o.layer] || defaultLayer(o.layer); if (L.show === false) continue;
      const g = geoOf(o), bb = g.bb, k = 1 / sc; if (bb[2] < vw0 || bb[0] > vw2 || bb[3] < vw1 || bb[1] > vw3) continue;
      ctx.globalAlpha = L.output ? 1 : 0.35; ctx.setTransform(dpr * sc, 0, 0, -dpr * sc, dpr * S.view.ox, dpr * S.view.oy);
      const path = g.path;
      if (isS && S.showFill && L.mode !== 'line') { ctx.fillStyle = L.color + '55'; ctx.fill(path, 'evenodd'); }
      if (isS && S.lowPower) { ctx.strokeStyle = L.color; ctx.lineWidth = 1.2 * k; ctx.stroke(path); ctx.setLineDash([4 * k, 4 * k]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2 * k; ctx.stroke(path); ctx.setLineDash([]); }
      else if (isS) { ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 1.9 * k; ctx.stroke(path); ctx.setLineDash([4 * k, 4 * k]); ctx.lineDashOffset = -(S.ants || 0) * k; ctx.strokeStyle = L.color; ctx.lineWidth = k; ctx.stroke(path); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
      else { ctx.strokeStyle = 'rgba(45,127,249,.5)'; ctx.lineWidth = 7 * k; ctx.stroke(path); ctx.strokeStyle = '#2d7ff9'; ctx.lineWidth = 2 * k; ctx.setLineDash([6 * k, 4 * k]); ctx.stroke(path); ctx.setLineDash([]); }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.globalAlpha = 1;
      if (o.locked && isS) { const [lx, ly] = w2s(bb[2], bb[3]); ctx.fillStyle = '#c0392b'; ctx.font = '12px Segoe UI'; ctx.fillText('🔒', lx + 2, ly - 2); }
    }
    // selecție
    const sb = LC.selBBox();
    if (sb && S.tool !== 'node' && !(LC.ui && LC.ui.tedActive && LC.ui.tedActive())) {
      const [x0, y0] = w2s(sb[0], sb[3]), [x1, y1] = w2s(sb[2], sb[1]);
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#2d7ff9'; ctx.lineWidth = 1; ctx.strokeRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8); ctx.setLineDash([]);
      for (const h of handles(sb)) drawHandle(h);
      ctx.fillStyle = '#2d7ff9'; ctx.font = '11px Segoe UI'; ctx.fillText((sb[2] - sb[0]).toFixed(2) + ' × ' + (sb[3] - sb[1]).toFixed(2) + ' mm', x0 + 10, y0 - 22);
    }
    // noduri
    if (S.tool === 'node') NE.draw();
    // marquee
    if (marquee) { ctx.strokeStyle = marquee.x1 >= marquee.x0 ? '#2d7ff9' : '#2fa84f'; ctx.setLineDash(marquee.x1 >= marquee.x0 ? [] : [4, 3]); ctx.fillStyle = 'rgba(45,127,249,.08)';
      ctx.fillRect(marquee.x0, marquee.y0, marquee.x1 - marquee.x0, marquee.y1 - marquee.y0); ctx.strokeRect(marquee.x0, marquee.y0, marquee.x1 - marquee.x0, marquee.y1 - marquee.y0); ctx.setLineDash([]); }
    // creion
    if (penPts && penPts.length) { ctx.strokeStyle = PALETTE[S.curLayer]; ctx.lineWidth = 1.5; ctx.beginPath(); penPts.forEach((q, i) => { const [x, y] = w2s(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); if (hoverPt) { const [x, y] = w2s(hoverPt[0], hoverPt[1]); ctx.lineTo(x, y); } ctx.stroke(); }
    if (S.closeHint && ((penPts && penPts.length) || S.tool === 'node')) { const [x, y] = w2s(S.closeHint[0], S.closeHint[1]); ctx.strokeStyle = '#2fa84f'; ctx.fillStyle = 'rgba(47,168,79,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#2fa84f'; ctx.font = '600 12px Segoe UI, Arial'; ctx.fillText('închide forma', x + 13, y - 10); }
    if (dragState && dragState.create) { const d = dragState; const p = shapeFromDrag(d); if (p) { ctx.strokeStyle = PALETTE[S.curLayer]; ctx.beginPath(); p.forEach(pp => { pp.pts.forEach((q, i) => { const [x, y] = w2s(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); }); ctx.stroke(); } }
    // linii de ghidaj ale cursorului pe toată zona de lucru (Setări cursor)
    if (S.cursor.guides && LC._mPos && !S.preview) { const [mx, my] = LC._mPos, r = cv.getBoundingClientRect(); ctx.save(); ctx.strokeStyle = S.cursor.guideColor; ctx.globalAlpha = .75; ctx.lineWidth = 1; ctx.setLineDash([6, 4]); ctx.beginPath(); ctx.moveTo(0, my + .5); ctx.lineTo(r.width, my + .5); ctx.moveTo(mx + .5, 0); ctx.lineTo(mx + .5, r.height); ctx.stroke(); ctx.restore(); }
    // origine utilizator
    if (S.userOrigin) { const [x, y] = w2s(S.userOrigin[0], S.userOrigin[1]); ctx.strokeStyle = '#2fa84f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x + 8, y); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 8); ctx.stroke(); }
    if (S.measure) { const [a, b] = w2s(...S.measure.p0), [c, d] = w2s(...S.measure.p1); ctx.strokeStyle = '#d02020'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 3]); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); ctx.setLineDash([]);
      const dx = S.measure.p1[0] - S.measure.p0[0], dy = S.measure.p1[1] - S.measure.p0[1]; ctx.fillStyle = '#d02020'; ctx.font = '12px Segoe UI'; ctx.fillText(`${Math.hypot(dx, dy).toFixed(2)} mm  ∠${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1)}°  (Δx ${dx.toFixed(2)}, Δy ${dy.toFixed(2)})`, c + 8, d - 8); }
    if (S.showLast && S.lastJob) { const b = S.lastJob; const [x0, y0] = w2s(b[0], b[3]), [x1, y1] = w2s(b[2], b[1]); ctx.strokeStyle = '#2fa84f'; ctx.setLineDash([2, 3]); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]); }
    { const t = LC.tprState && LC.tprState(); if (t && t.pivot) { const [px, py] = w2s(...t.pivot); ctx.strokeStyle = '#9b5de5'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 6, 0, 7); ctx.stroke();
      if (t.ref) { const [rx, ry] = w2s(...t.ref); ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(rx, ry); ctx.stroke(); if (t.cur) { const [cx2, cy2] = w2s(...t.cur); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx2, cy2); ctx.stroke(); } ctx.setLineDash([]); } } }
    if (S.trimPrev && S.tool === 'trim') { ctx.strokeStyle = 'rgba(229,56,59,.85)'; ctx.lineWidth = 4; ctx.setLineDash([6, 4]); ctx.beginPath(); S.trimPrev.forEach(pl => pl.forEach((q, i) => { const [x, y] = w2s(q[0], q[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); })); ctx.stroke(); ctx.setLineDash([]); }
    if (S.snapMark) { const [x, y] = w2s(...S.snapMark.p); ctx.strokeStyle = '#00b050'; ctx.lineWidth = 2; ctx.beginPath();
      if (S.snapMark.t === 'centru') { ctx.arc(x, y, 6, 0, 7); ctx.moveTo(x - 9, y); ctx.lineTo(x + 9, y); ctx.moveTo(x, y - 9); ctx.lineTo(x, y + 9); } else if (S.snapMark.t === 'mijloc') { ctx.moveTo(x, y - 7); ctx.lineTo(x + 7, y + 5); ctx.lineTo(x - 7, y + 5); ctx.closePath(); } else ctx.rect(x - 5, y - 5, 10, 10);
      ctx.stroke(); ctx.fillStyle = '#00b050'; ctx.font = '11px Segoe UI'; ctx.fillText(S.snapMark.t, x + 9, y - 8); }
    if (LC.ui && LC.ui.drawTextCaret) LC.ui.drawTextCaret(ctx);
    drawHead(); drawRulers(W, H); if (LC.ui && LC.ui.posTextEd) LC.ui.posTextEd();
  };
  function drawRulers(W, H) {
    const t = 18, sc = S.view.scale; const steps = [1, 2, 5, 10, 20, 40, 80, 100, 200, 400, 1000]; const st = steps.find(s => s * sc >= 55) || 1000;
    ctx.fillStyle = '#f3f3f3'; ctx.fillRect(0, 0, W, t); ctx.fillRect(0, H - t, W, t); ctx.fillRect(0, 0, t + 10, H); ctx.fillRect(W - t - 10, 0, t + 10, H);
    ctx.fillStyle = '#555'; ctx.font = '12px Segoe UI, Arial'; ctx.textAlign = 'center';
    const [x0] = s2w(0, 0), [x1] = s2w(W, 0);
    for (let x = Math.ceil(x0 / st) * st; x <= x1; x += st) { const [sx] = w2s(x, 0); if (sx < t + 20 || sx > W - t - 20) continue; ctx.fillText(Math.round(x), sx, 13); ctx.fillText(Math.round(x), sx, H - 5); }
    const [, ya] = s2w(0, H), [, yb] = s2w(0, 0);
    ctx.textAlign = 'left';
    for (let y = Math.ceil(ya / st) * st; y <= yb; y += st) { const [, sy] = w2s(0, y); if (sy < t + 8 || sy > H - t - 8) continue; ctx.fillText(Math.round(y), 3, sy + 4); ctx.textAlign = 'right'; ctx.fillText(Math.round(y), W - 3, sy + 4); ctx.textAlign = 'left'; }
    ctx.textAlign = 'start';
  }
  function drawHead() {
    const st = LC.grbl && LC.grbl.status; if (!st || !st.wpos) return;
    const [x, y] = w2s(st.wpos[0], st.wpos[1]);
    ctx.strokeStyle = '#e5383b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.moveTo(x - 11, y); ctx.lineTo(x + 11, y); ctx.moveTo(x, y - 11); ctx.lineTo(x, y + 11); ctx.stroke();
  }
  function drawPreview() {
    const mv = S.preview.moves, n = Math.round(mv.length * S.simPos), sc = S.view.scale;
    ctx.lineWidth = Math.max(1, Math.min(4, (S.preview.pitch || 0.1) * sc));
    const buckets = new Map();
    for (let i = 0; i < n; i++) { const m = mv[i]; if (m[4] <= 0) continue; const k = Math.round(m[4] * 20); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(m); }
    for (const [k, list] of buckets) { const g = Math.round(210 - 200 * k / 20); ctx.strokeStyle = `rgb(${g},${Math.round(g * .82)},${Math.round(g * .62)})`; ctx.beginPath(); for (const m of list) { const [a, b] = w2s(m[0], m[1]), [c, d] = w2s(m[2], m[3]); ctx.moveTo(a, b); ctx.lineTo(c, d); } ctx.stroke(); }
    if (S.showTravel) { ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(229,56,59,.5)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < n; i++) { const m = mv[i]; if (m[4] !== -1) continue; const [a, b] = w2s(m[0], m[1]), [c, d] = w2s(m[2], m[3]); ctx.moveTo(a, b); ctx.lineTo(c, d); } ctx.stroke(); ctx.setLineDash([]); }
    if (n > 0) { const m = mv[Math.min(n, mv.length) - 1]; const [x, y] = w2s(m[2], m[3]); ctx.fillStyle = '#2d7ff9'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
  }
  function handles(b) {
    const [x0, y0] = w2s(b[0], b[3]), [x1, y1] = w2s(b[2], b[1]), xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, p = 9, r = 23;
    return [{ k: 'tl', x: x0 - p, y: y0 - p }, { k: 't', x: xm, y: y0 - p }, { k: 'tr', x: x1 + p, y: y0 - p }, { k: 'r', x: x1 + p, y: ym }, { k: 'br', x: x1 + p, y: y1 + p },
      { k: 'b', x: xm, y: y1 + p }, { k: 'bl', x: x0 - p, y: y1 + p }, { k: 'l', x: x0 - p, y: ym },
      { k: 'rot', c: 'tl', x: x0 - r, y: y0 - r }, { k: 'rot', c: 'tr', x: x1 + r, y: y0 - r }, { k: 'rot', c: 'br', x: x1 + r, y: y1 + r }, { k: 'rot', c: 'bl', x: x0 - r, y: y1 + r },
      { k: 'shx', x: Math.min(x1 - 18, xm + 22), y: y0 - p - 11 }, { k: 'shy', x: x1 + p + 11, y: Math.min(y1 - 18, ym + 22) }];
  }
  function drawHandle(h) {
    if (h.k === 'rot') { // săgeată curbă dublă
      const ang = { tl: Math.PI * 1.25, tr: Math.PI * 1.75, br: Math.PI * 0.25, bl: Math.PI * 0.75 }[h.c];
      ctx.strokeStyle = '#2d7ff9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, 7, -ang + Math.PI / 2 - 1.1, -ang + Math.PI / 2 + 1.1); ctx.stroke();
      const tip = a => { const x = h.x + 7 * Math.cos(a), y = h.y + 7 * Math.sin(a); ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fillStyle = '#2d7ff9'; ctx.fill(); };
      tip(-ang + Math.PI / 2 - 1.1); tip(-ang + Math.PI / 2 + 1.1); return;
    }
    if (h.k === 'shx' || h.k === 'shy') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2d7ff9'; ctx.lineWidth = 1.5; ctx.fillRect(h.x - 3.5, h.y - 3.5, 7, 7); ctx.strokeRect(h.x - 3.5, h.y - 3.5, 7, 7); return; }
    ctx.fillStyle = '#2d7ff9'; ctx.fillRect(h.x - 4, h.y - 4, 8, 8);
  }

  // ---------------- selecție & hit-test ----------------
  function segDist(p, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }
  function hit(o, p, tol) {
    const b = LC.bbox(o); if (p[0] < b[0] - tol || p[0] > b[2] + tol || p[1] < b[1] - tol || p[1] > b[3] + tol) return false;
    if (o.text) return true; // textul se selectează oriunde în cutia lui
    if (o.type === 'image') { const m = M.rot(-(o.rot || 0), o.cx, o.cy), q = M.ap(m, p); return Math.abs(q[0] - o.cx) <= o.w / 2 && Math.abs(q[1] - o.cy) <= o.h / 2; }
    let inside = false;
    for (const pa of o.paths) {
      const pts = pa.pts; for (let i = 1; i < pts.length; i++) if (segDist(p, pts[i - 1], pts[i]) < tol) return true;
      if (pa.closed && segDist(p, pts[pts.length - 1], pts[0]) < tol) return true;
      if (pa.closed && Geo.pointInPoly(p, pts)) inside = !inside;
    }
    return inside;
  }
  const visible = o => (S.layers[o.layer] || {}).show !== false;
  // distanța până la cea mai apropiată linie a formei (Infinity dacă e departe)
  function lineDist(o, p, tol) {
    const b = LC.bbox(o); if (p[0] < b[0] - tol || p[0] > b[2] + tol || p[1] < b[1] - tol || p[1] > b[3] + tol) return Infinity;
    let d = Infinity; for (const pa of o.paths || []) { const pts = pa.pts; for (let i = 1; i < pts.length; i++) { const q = segDist(p, pts[i - 1], pts[i]); if (q < d) d = q; } if (pa.closed && pts.length > 1) { const q = segDist(p, pts[pts.length - 1], pts[0]); if (q < d) d = q; } }
    return d;
  }
  // clic = forma a cărei LINIE e cea mai apropiată de cursor (nu ordinea în care au fost desenate);
  // interiorul contează doar pentru imagini și text; formele se iau doar pe linie sau foarte aproape de ea (8 px)
  function pick(p) {
    const tol = 8 / S.view.scale; let best = null, bd = tol;
    for (let i = S.objects.length - 1; i >= 0; i--) { const o = S.objects[i]; if (!visible(o) || o.type === 'image') continue; const d = lineDist(o, p, tol); if (d < bd) { bd = d; best = o; } }
    if (best) return best;
    for (let i = S.objects.length - 1; i >= 0; i--) { const o = S.objects[i]; if (!visible(o)) continue;
      if (o.type === 'image' || o.text) { if (hit(o, p, tol)) return o; } }
    return null;
  }
  const groupMembers = o => o.group ? S.objects.filter(x => x.group === o.group).map(x => x.id) : [o.id];
  // ---------------- editare noduri (Bezier) ----------------
  // cursoare desenate de noi (implicit negru cu contur alb – cele din Windows apar albe / invizibile pe unele PC-uri)
  // se pot personaliza din Fișier → Setări cursor: stil, culoare, contur, mărime, linii de ghidaj
  const CUR_DEF = { style: 'bc', color: '#000000', outline: '#ffffff', size: 32, guides: false, guideColor: '#2d7ff9' };
  S.cursor = Object.assign({}, CUR_DEF, LC.store('cursor', {}));
  const CURS = {
    cross: (c, o) => `<path d="M16 2v11M16 19v11M2 16h11M19 16h11" stroke="${o}" stroke-width="4" stroke-linecap="square"/><path d="M16 2v11M16 19v11M2 16h11M19 16h11" stroke="${c}" stroke-width="1.6"/><circle cx="16" cy="16" r="1.4" fill="${c}" stroke="${o}" stroke-width="1"/>`,
    move: (c, o) => `<path d="M16 2l5 5h-3.5v7h7V10.5l5 5.5-5 5.5V18h-7v7H21l-5 5-5-5h3.5v-7h-7v3.5L2 16l5.5-5.5V14h7V7H11z" fill="${c}" stroke="${o}" stroke-width="1.6" stroke-linejoin="round"/>`,
    bend: (c, o) => `<path d="M3 2v19l4.5-4.3 3 7 3-1.3-3-6.8H17z" fill="${c}" stroke="${o}" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 27c3-6 6 0 9-6s5-2 6-3" fill="none" stroke="${o}" stroke-width="4" stroke-linecap="round"/><path d="M16 27c3-6 6 0 9-6s5-2 6-3" fill="none" stroke="#2d7ff9" stroke-width="2" stroke-linecap="round"/>`,
  };
  const HOT = { cross: [16, 16], move: [16, 16], bend: [3, 2] }, NATIVE = { cross: 'crosshair', move: 'move', bend: 'copy' };
  let curCache = {};
  LC.curSvg = (k, c = S.cursor) => `<svg xmlns="http://www.w3.org/2000/svg" width="${c.size}" height="${c.size}" viewBox="0 0 32 32">${CURS[k](c.color, c.outline)}</svg>`;
  LC.cur = k => { const c = S.cursor; if (c.style === 'win') return NATIVE[k]; if (curCache[k]) return curCache[k];
    const f = c.size / 32; return (curCache[k] = `url("data:image/svg+xml,${encodeURIComponent(LC.curSvg(k))}") ${Math.round(HOT[k][0] * f)} ${Math.round(HOT[k][1] * f)}, ${NATIVE[k]}`); };
  LC.setCursorPrefs = p => { S.cursor = Object.assign({}, CUR_DEF, p); curCache = {}; LC.save('cursor', S.cursor); cv.style.cursor = S.tool === 'select' ? 'default' : LC.cur('cross'); LC.draw(); };
  LC.CUR_DEF = CUR_DEF;
  const LINK_EPS = 1e-3;
  const NE = (() => {
    let hov = null, sel = null;
    const tolPx = 7;
    const obj = () => { const o = LC.selObjs()[0]; return o && o.type === 'vector' ? o : null; };
    const ensure = o => o.paths.forEach(p => { if (!p.nodes) p.nodes = p.pts.map(q => Geo.mkNode(q.slice())); });
    const refl = p => { p.pts = Geo.flattenNodes(p.nodes, p.closed); };
    const toPath = o => { delete o.text; delete o.tm; delete o.shape; };
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const nodesOf = p => p.nodes || p.pts.map(q => ({ p: q, i: null, o: null, s: false }));
    const bez = (P, t) => { const mt = 1 - t; return [mt * mt * mt * P[0][0] + 3 * mt * mt * t * P[1][0] + 3 * mt * t * t * P[2][0] + t * t * t * P[3][0], mt * mt * mt * P[0][1] + 3 * mt * mt * t * P[1][1] + 3 * mt * t * t * P[2][1] + t * t * t * P[3][1]]; };
    const segOf = (N, si) => { const a = N[si], b = N[(si + 1) % N.length]; return [a.p, a.o || a.p, b.i || b.p, b.p]; };
    function hitTest(o, p) {
      const tol = tolPx / S.view.scale; let best = null, bd = tol;
      // mânere (doar nodul selectat și vecinii)
      if (sel && o.paths[sel.pi]) { const N = nodesOf(o.paths[sel.pi]), n = N.length;
        for (const k of [sel.ni, (sel.ni - 1 + n) % n, (sel.ni + 1) % n]) { const nd = N[k]; if (!nd) continue; for (const w of ['i', 'o']) if (nd[w]) { const d = Geo.dist(nd[w], p); if (d < bd) { bd = d; best = { t: 'h', pi: sel.pi, ni: k, w }; } } } }
      if (best) return best;
      o.paths.forEach((pa, pi) => nodesOf(pa).forEach((nd, ni) => { const d = Geo.dist(nd.p, p); if (d < bd) { bd = d; best = { t: 'node', pi, ni }; } }));
      if (best) return best;
      bd = tol;
      o.paths.forEach((pa, pi) => { const N = nodesOf(pa), n = N.length, m = pa.closed ? n : n - 1; if (n > 4000) return;
        for (let si = 0; si < m; si++) { const P = segOf(N, si), curved = P[1] !== P[0] || P[2] !== P[3]; const steps = curved ? 16 : 1; let prev = P[0];
          for (let k = 1; k <= steps; k++) { const t = k / steps, q = curved ? bez(P, t) : P[3]; const d = segDist(p, prev, q); if (d < bd) { bd = d; const tt = (k - 1 + 0.5) / steps; best = { t: 'seg', pi, si, tt: curved ? tt : Math.max(0.01, Math.min(0.99, Geo.dist(P[0], p) / (Geo.dist(P[0], P[3]) || 1))), pt: p }; } prev = q; } } });
      return best;
    }
    function draw() {
      const o = obj(); if (!o) return;
      const sc = S.view.scale;
      if (hov && hov.t === 'seg' && o.paths[hov.pi]) { const N = nodesOf(o.paths[hov.pi]), P = segOf(N, hov.si); ctx.strokeStyle = 'rgba(45,127,249,.55)'; ctx.lineWidth = 5; ctx.beginPath(); const [a, b] = w2s(...P[0]); ctx.moveTo(a, b); for (let k = 1; k <= 24; k++) { const [x, y] = w2s(...bez(P, k / 24)); ctx.lineTo(x, y); } ctx.stroke(); }
      let cnt = 0;
      o.paths.forEach((pa, pi) => { const N = nodesOf(pa); N.forEach((nd, ni) => { if (cnt++ > 8000) return; const [x, y] = w2s(...nd.p); const isSel = sel && sel.pi === pi && sel.ni === ni, isHov = hov && hov.t === 'node' && hov.pi === pi && hov.ni === ni;
        ctx.fillStyle = isSel ? '#2d7ff9' : isHov ? '#bcd6ff' : '#fff'; ctx.strokeStyle = '#2d7ff9'; ctx.lineWidth = 1.2;
        if (nd.s) { ctx.beginPath(); ctx.arc(x, y, 3.8, 0, 7); ctx.fill(); ctx.stroke(); } else { ctx.fillRect(x - 3.5, y - 3.5, 7, 7); ctx.strokeRect(x - 3.5, y - 3.5, 7, 7); } }); });
      if (sel && o.paths[sel.pi]) { const N = nodesOf(o.paths[sel.pi]), n = N.length;
        for (const k of [sel.ni, (sel.ni - 1 + n) % n, (sel.ni + 1) % n]) { const nd = N[k]; if (!nd) continue; for (const w of ['i', 'o']) if (nd[w]) { const [x0, y0] = w2s(...nd.p), [x1, y1] = w2s(...nd[w]); ctx.strokeStyle = '#e5383b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.fillStyle = '#e5383b'; ctx.beginPath(); ctx.arc(x1, y1, 3.5, 0, 7); ctx.fill(); } } }
    }
    function hover(p) { const o = obj(); if (!o) return; const h = hitTest(o, p); const k = JSON.stringify(h && [h.t, h.pi, h.ni, h.si, h.w]); if (k !== hover.k) { hover.k = k; hov = h; cv.style.cursor = LC.cur(h ? (h.t === 'seg' ? 'bend' : 'move') : 'cross'); LC.draw(); } else hov = h; }
    function down(p, e) {
      const o = obj();
      if (o) { const h = hitTest(o, p);
        if (h) { LC.pushUndo(); ensure(o); toPath(o);
          if (h.t === 'node') sel = { pi: h.pi, ni: h.ni };
          const pa = o.paths[h.pi], N = pa.nodes;
          const d0 = { node: true, o, h, p0: p, moved: false, snap: JSON.parse(JSON.stringify(N)) };
          // noduri legate: alte noduri aflate exact în același punct (intersecții, capete lipite) se mută împreună; Alt = doar acesta
          if (h.t === 'node' && !e.altKey) { const P0 = N[h.ni].p; d0.links = []; o.paths.forEach((q, qi) => { if (!q.nodes) return; q.nodes.forEach((nd, ni) => { if ((qi !== h.pi || ni !== h.ni) && Math.abs(nd.p[0] - P0[0]) < LINK_EPS && Math.abs(nd.p[1] - P0[1]) < LINK_EPS) d0.links.push({ qi, ni, s: JSON.parse(JSON.stringify(nd)) }); }); }); }
          if (h.t === 'seg') d0.needH = true; // mânerele se creează doar dacă tragi efectiv de segment
          dragState = d0; LC.draw(); return; }
      }
      const h = pick(p); if (h && h.type === 'vector') { S.sel = [h.id]; sel = null; hov = null; LC.refresh(); } else { sel = null; LC.draw(); }
    }
    function move(d, p, e) {
      const o = d.o, pa = o.paths[d.h.pi], N = pa.nodes, O = d.snap; d.moved = true;
      if (d.h.t === 'node') { let t = snapP(p, e, [o.id]); S.closeHint = null; d.closeTo = null;
        if (!pa.closed && N.length > 2 && (d.h.ni === 0 || d.h.ni === N.length - 1)) { const other = d.h.ni === 0 ? N.length - 1 : 0, op = N[other].p; if (Geo.dist(p, op) * S.view.scale < CLOSE_PX) { t = op.slice(); S.closeHint = op; S.snapMark = null; d.closeTo = other; } }
        const nd = N[d.h.ni], on = O[d.h.ni], dx = t[0] - on.p[0], dy = t[1] - on.p[1];
        nd.p = [on.p[0] + dx, on.p[1] + dy]; nd.i = on.i ? [on.i[0] + dx, on.i[1] + dy] : null; nd.o = on.o ? [on.o[0] + dx, on.o[1] + dy] : null;
        if (d.links && d.links.length) { const touched = new Set(); d.links.forEach(l => { const q = o.paths[l.qi], m = q && q.nodes[l.ni]; if (!m) return; m.p = [l.s.p[0] + dx, l.s.p[1] + dy]; m.i = l.s.i ? [l.s.i[0] + dx, l.s.i[1] + dy] : null; m.o = l.s.o ? [l.s.o[0] + dx, l.s.o[1] + dy] : null; touched.add(l.qi); }); touched.forEach(qi => qi !== d.h.pi && refl(o.paths[qi])); } }
      else if (d.h.t === 'h') { const nd = N[d.h.ni], w = d.h.w, ow = w === 'i' ? 'o' : 'i'; nd[w] = [p[0], p[1]];
        if (nd.s && O[d.h.ni][ow]) { const L = Geo.dist(O[d.h.ni][ow], nd.p), a = Math.atan2(nd.p[1] - p[1], nd.p[0] - p[0]); nd[ow] = [nd.p[0] + L * Math.cos(a), nd.p[1] + L * Math.sin(a)]; } }
      else { if (d.needH) { d.needH = false; const a = N[d.h.si], b = N[(d.h.si + 1) % N.length]; if (!a.o && !b.i) { a.o = lerp(a.p, b.p, 1 / 3); b.i = lerp(a.p, b.p, 2 / 3); } d.snap = JSON.parse(JSON.stringify(N)); }
        const O = d.snap; const t = Math.max(0.15, Math.min(0.85, d.h.tt)), k = 1 / (3 * t * (1 - t)); const dx = (p[0] - d.p0[0]) * k / 2, dy = (p[1] - d.p0[1]) * k / 2;
        const a = N[d.h.si], b = N[(d.h.si + 1) % N.length], oa = O[d.h.si], ob = O[(d.h.si + 1) % N.length];
        a.o = [oa.o[0] + dx, oa.o[1] + dy]; b.i = [ob.i[0] + dx, ob.i[1] + dy]; a.s = false; b.s = false; }
      refl(pa); LC.draw();
    }
    function finish(d) { S.closeHint = null;
      if (d && d.closeTo != null) { const pa = d.o.paths[d.h.pi], N = pa.nodes; const a = d.h.ni, b = d.closeTo;
        // nodul tras se suprapune peste capătul celălalt: le unim și închidem forma
        const keep = N[b], gone = N[a]; if (a === 0) { keep.o = gone.o; N.shift(); } else { keep.i = gone.i; N.pop(); } pa.closed = true; refl(pa); sel = null; LC.toast && LC.toast('Formă închisă'); }
      LC.refresh(); }
    function mutate(fn) { const o = obj(); if (!o) return false; LC.pushUndo(); ensure(o); toPath(o); const r = fn(o); if (r === false) { S.undo.pop(); return false; }
      o.paths = o.paths.filter(p => p.nodes.length > 1); o.paths.forEach(refl);
      if (!o.paths.length) { S.objects = S.objects.filter(x => x !== o); S.sel = []; }
      hov = null; hover.k = null; LC.refresh(); return true; }
    function splitSeg(pa, si, t) { const N = pa.nodes, a = N[si], b = N[(si + 1) % N.length];
      if (!a.o && !b.i) { N.splice(si + 1, 0, Geo.mkNode(lerp(a.p, b.p, t))); return; }
      const P = segOf(N, si), p01 = lerp(P[0], P[1], t), p12 = lerp(P[1], P[2], t), p23 = lerp(P[2], P[3], t), p012 = lerp(p01, p12, t), p123 = lerp(p12, p23, t), p = lerp(p012, p123, t);
      a.o = p01; b.i = p23; N.splice(si + 1, 0, Geo.mkNode(p, p012, p123, true)); }
    function delNode(o, pi, ni) { o.paths[pi].nodes.splice(ni, 1); if (sel && sel.pi === pi) sel = null; }
    function delSeg(o, pi, si) { const pa = o.paths[pi], N = pa.nodes, n = N.length;
      if (pa.closed) { const nn = N.slice(si + 1).concat(N.slice(0, si + 1)); nn[0].i = null; nn[nn.length - 1].o = null; pa.nodes = nn; pa.closed = false; }
      else { const A = N.slice(0, si + 1), B = N.slice(si + 1); A[A.length - 1].o = null; if (B[0]) B[0].i = null; pa.nodes = A; if (B.length > 1) o.paths.splice(pi + 1, 0, { closed: false, nodes: B, pts: [] }); }
      sel = null; }
    function breakAt(o, pi, ni) { const pa = o.paths[pi], N = pa.nodes;
      if (pa.closed) { const c = JSON.parse(JSON.stringify(N[ni])); const nn = N.slice(ni).concat(N.slice(0, ni)); nn.push(c); nn[0].i = null; nn[nn.length - 1].o = null; pa.nodes = nn; pa.closed = false; }
      else { if (ni === 0 || ni === N.length - 1) return false; const c = JSON.parse(JSON.stringify(N[ni])); const A = N.slice(0, ni + 1), B = [c].concat(N.slice(ni + 1)); A[A.length - 1].o = null; B[0].i = null; pa.nodes = A; o.paths.splice(pi + 1, 0, { closed: false, nodes: B, pts: [] }); }
      sel = null; }
    function smooth(o, pi, ni) { const pa = o.paths[pi], N = pa.nodes, n = N.length, nd = N[ni]; const prev = N[(ni - 1 + n) % n], next = N[(ni + 1) % n];
      const hasPrev = pa.closed || ni > 0, hasNext = pa.closed || ni < n - 1;
      let dir = [(hasNext ? next.p[0] : nd.p[0]) - (hasPrev ? prev.p[0] : nd.p[0]), (hasNext ? next.p[1] : nd.p[1]) - (hasPrev ? prev.p[1] : nd.p[1])];
      if (nd.i && nd.o) dir = [nd.o[0] - nd.i[0], nd.o[1] - nd.i[1]];
      const L = Math.hypot(dir[0], dir[1]) || 1; dir = [dir[0] / L, dir[1] / L];
      const l1 = hasPrev ? Geo.dist(nd.p, prev.p) / 3 : 0, l2 = hasNext ? Geo.dist(nd.p, next.p) / 3 : 0;
      nd.i = hasPrev ? [nd.p[0] - dir[0] * l1, nd.p[1] - dir[1] * l1] : null; nd.o = hasNext ? [nd.p[0] + dir[0] * l2, nd.p[1] + dir[1] * l2] : null; nd.s = true; }
    function key(k) {
      if (S.tool !== 'node') return false; const o = obj(); if (!o) return false;
      const h = hov && hov.t !== 'h' ? hov : sel ? { t: 'node', pi: sel.pi, ni: sel.ni } : null; if (!h) return false;
      return apply(h, k);
    }
    // colț drept: scoate mânerele nodului (și pe cele ale vecinilor spre el) → laturi drepte, colț ascuțit
    function sharp(o, pi, ni) { const pa = o.paths[pi], N = pa.nodes, n = N.length, nd = N[ni]; nd.i = null; nd.o = null; nd.s = false;
      if (pa.closed || ni > 0) N[(ni - 1 + n) % n].o = null; if (pa.closed || ni < n - 1) N[(ni + 1) % n].i = null; }
    // ce e sub cursor la clic dreapta (selectează nodul)
    function ctxHit(p) { const o = obj(); if (!o || S.tool !== 'node') return null; const h = hitTest(o, p); if (!h || h.t === 'h') return null;
      if (h.t === 'node') sel = { pi: h.pi, ni: h.ni }; hov = h; LC.draw();
      const nd = nodesOf(o.paths[h.pi])[h.t === 'node' ? h.ni : h.si], N = nodesOf(o.paths[h.pi]);
      h.state = h.t === 'node' ? (nd.s ? 'smooth' : (nd.i || nd.o) ? 'corner' : 'sharp') : ((N[h.si].o || N[(h.si + 1) % N.length].i) ? 'curve' : 'line');
      h.open = !o.paths[h.pi].closed; h.end = h.open && h.t === 'node' && (h.ni === 0 || h.ni === N.length - 1); return h; }
    function apply(h, k) {
      k = k.toLowerCase();
      if (k === 'r' && h.t === 'node') return mutate(o => sharp(o, h.pi, h.ni));
      if (k === 'd') return mutate(o => h.t === 'node' ? delNode(o, h.pi, h.ni) : delSeg(o, h.pi, h.si));
      if (k === 'i' && h.t === 'seg') return mutate(o => splitSeg(o.paths[h.pi], h.si, h.tt));
      if (k === 'm' && h.t === 'seg') return mutate(o => splitSeg(o.paths[h.pi], h.si, 0.5));
      if (k === 'c' && h.t === 'node') return mutate(o => { o.paths[h.pi].nodes[h.ni].s = false; });
      if (k === 's') return mutate(o => { if (h.t === 'node') smooth(o, h.pi, h.ni); else { const N = o.paths[h.pi].nodes, a = N[h.si], b = N[(h.si + 1) % N.length]; if (a.o || b.i) return false; a.o = lerp(a.p, b.p, 1 / 3); b.i = lerp(a.p, b.p, 2 / 3); } });
      if (k === 'l' && h.t === 'seg') return mutate(o => { const N = o.paths[h.pi].nodes, a = N[h.si], b = N[(h.si + 1) % N.length]; a.o = null; b.i = null; a.s = false; b.s = false; });
      if (k === 'b' && h.t === 'node') return mutate(o => breakAt(o, h.pi, h.ni));
      return false;
    }
    function dbl(p) { const o = obj(); if (!o) return; const h = hitTest(o, p); if (!h) return;
      if (h.t === 'node') mutate(o => delNode(o, h.pi, h.ni)); else if (h.t === 'seg') mutate(o => { const pa = o.paths[h.pi]; splitSeg(pa, h.si, h.tt); const nd = pa.nodes[h.si + 1]; nd.s = false; nd.i = null; nd.o = null; sel = { pi: h.pi, ni: h.si + 1 }; }); }
    function delSel() { if (S.tool !== 'node') return false; if (!sel) return false; const s = sel; return mutate(o => delNode(o, s.pi, s.ni)); }
    function reset() { hov = null; sel = null; hover.k = null; if (S.tool === 'node') $('stMsg').textContent = 'Noduri: trage nodul / mânerul / linia (o ondulezi) · nodurile suprapuse se mută împreună (Alt = doar unul) · D șterge · I inserează · M la mijloc · R colț drept · C colț · S rotunjit/curbă · clic dreapta = meniu nod · L linie · B rupe · dublu clic adaugă/șterge'; else if ($('stMsg').textContent.startsWith('Noduri')) $('stMsg').textContent = ''; }
    // unește formele selectate și pune câte un nod la fiecare intersecție de linii (nodurile suprapuse se mută împreună)
    function nodesAtX(quiet) {
      let vec = LC.selObjs().filter(o => o.type === 'vector' && !o.locked);
      if (!vec.length) { LC.toast('Selectează liniile / formele (vectoriale)'); return false; }
      LC.pushUndo();
      vec.forEach(o => { ensure(o); toPath(o); });
      let o = vec[0];
      if (vec.length > 1) { o.paths = vec.flatMap(v => v.paths); delete o.group; S.objects = S.objects.filter(x => x === o || !vec.includes(x)); S.sel = [o.id]; }
      // segmentele, aproximate cu bucăți drepte (curbele în 16)
      const pcs = [];
      o.paths.forEach((pa, pi) => { const N = pa.nodes, n = N.length, m = pa.closed ? n : n - 1;
        for (let si = 0; si < m; si++) { const P = segOf(N, si), curved = P[1] !== P[0] || P[2] !== P[3], st = curved ? 16 : 1; let a = P[0];
          for (let k = 0; k < st; k++) { const b = curved ? bez(P, (k + 1) / st) : P[3]; pcs.push({ pi, si, k, st, a, b, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) }); a = b; } } });
      if (pcs.length > 12000) { LC.toast('Desen prea complex pentru intersecții automate'); S.undo.pop(); return false; }
      pcs.sort((p, q) => p.x0 - q.x0);
      const ins = new Map(), E = 1e-9, add = (pc, u, pt) => { const t = (pc.k + u) / pc.st; if (t < 1e-4 || t > 1 - 1e-4) return; const key = pc.pi + ':' + pc.si; const L = ins.get(key) || []; if (!L.some(z => Math.abs(z.t - t) < 1e-4)) L.push({ t, pt }); ins.set(key, L); };
      for (let i = 0; i < pcs.length; i++) { const A = pcs[i];
        for (let j = i + 1; j < pcs.length; j++) { const B = pcs[j]; if (B.x0 > A.x1 + 1e-6) break; if (B.y0 > A.y1 + 1e-6 || B.y1 < A.y0 - 1e-6) continue;
          if (A.pi === B.pi && A.si === B.si) continue;
          const rx = A.b[0] - A.a[0], ry = A.b[1] - A.a[1], sx = B.b[0] - B.a[0], sy = B.b[1] - B.a[1], den = rx * sy - ry * sx; if (Math.abs(den) < E) continue;
          const qx = B.a[0] - A.a[0], qy = B.a[1] - A.a[1], u = (qx * sy - qy * sx) / den, v = (qx * ry - qy * rx) / den;
          if (u < -1e-7 || u > 1 + 1e-7 || v < -1e-7 || v > 1 + 1e-7) continue;
          const pt = [A.a[0] + rx * u, A.a[1] + ry * u]; add(A, Math.min(1, Math.max(0, u)), pt); add(B, Math.min(1, Math.max(0, v)), pt); } }
      let cnt = 0;
      // inserăm de la sfârșit spre început, ca indicii să rămână valabili
      [...ins.keys()].map(k => k.split(':').map(Number)).sort((a, b) => a[0] - b[0] || b[1] - a[1]).forEach(([pi, si]) => {
        const pa = o.paths[pi], L = ins.get(pi + ':' + si).sort((a, b) => b.t - a.t); let span = 1;
        L.forEach(z => { splitSeg(pa, si, z.t / span); span = z.t; const nd = pa.nodes[si + 1]; nd.p = z.pt.slice(); if (!nd.i && !nd.o) nd.s = false; cnt++; }); });
      o.paths.forEach(refl); sel = null; hov = null; hover.k = null;
      LC.refresh();
      if (!quiet || cnt || vec.length > 1) LC.toast(cnt ? `${vec.length > 1 ? vec.length + ' forme unite · ' : ''}${cnt} noduri puse la intersecții – trage de ele sau de linii ca să le ondulezi` : (vec.length > 1 ? vec.length + ' forme unite – nu s-au găsit intersecții' : 'Nu s-au găsit intersecții'), 5000);
      return true;
    }
    return { draw, hover, down, move, finish, key, dbl, delSel, reset, ctxHit, apply, nodesAtX };
  })();

  LC.select = (ids, add) => { if (add) { const s = new Set(S.sel); ids.forEach(i => s.has(i) && add === 'toggle' ? s.delete(i) : s.add(i)); S.sel = [...s]; } else S.sel = ids.slice(); };
  LC.selectAll = () => { S.sel = S.objects.filter(visible).map(o => o.id); LC.refresh(); };

  // ---------------- unelte (mouse) ----------------
  const snapV = (v, e) => (S.snap && !(e && e.altKey)) ? Math.round(v / snapStep()) * snapStep() : v;
  const snapStep = () => S.view.scale > 8 ? 0.1 : S.view.scale > 3 ? 0.5 : 1;
  // ---------------- lipire la obiecte ----------------
  S.snapObj = store('snapObj', true); S.snapMark = null;
  let snapIdx = null;
  function pathSnapPts(p, out) {
    const src = p.nodes ? p.nodes.map(n => n.p) : p.pts; const n = src.length;
    if (p.nodes || n <= 300) { src.forEach(q => out.push([q[0], q[1], 'nod'])); }
    else src.forEach((q, i) => { if (i === 0 || i === n - 1) { out.push([q[0], q[1], 'nod']); return; } const a = src[i - 1], b = src[i + 1];
      const a1 = Math.atan2(q[1] - a[1], q[0] - a[0]), a2 = Math.atan2(b[1] - q[1], b[0] - q[0]); let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2 * Math.PI - da; if (da > 0.5) out.push([q[0], q[1], 'nod']); });
    if (p.pts.length <= 300) { const P = p.pts, m = p.closed ? P.length : P.length - 1; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (Geo.dist(a, b) > 1) out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'mijloc']); } }
  }
  function buildSnap(exclude) {
    const pts = []; const ex = new Set(exclude || []);
    for (const o of S.objects) { if (ex.has(o.id) || !visible(o)) continue; const b = LC.bbox(o); pts.push([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 'centru']);
      if (o.type === 'vector') for (const p of o.paths) { pathSnapPts(p, pts); if (pts.length > 60000) break; } else pts.push([b[0], b[1], 'colț'], [b[2], b[1], 'colț'], [b[2], b[3], 'colț'], [b[0], b[3], 'colț']); }
    const cell = 5, grid = new Map();
    pts.forEach(q => { const k = Math.floor(q[0] / cell) + ',' + Math.floor(q[1] / cell); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); });
    return { grid, cell, key: [...ex].join(','), ver: S.objVer };
  }
  function nearestSnap(p, exclude) {
    const key = (exclude || []).join(',');
    if (!snapIdx || snapIdx.key !== key || snapIdx.ver !== S.objVer) snapIdx = buildSnap(exclude);
    const tol = 10 / S.view.scale, c = snapIdx.cell, r = Math.ceil(tol / c); const cx = Math.floor(p[0] / c), cy = Math.floor(p[1] / c);
    let best = null, bd = tol;
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const l = snapIdx.grid.get((cx + i) + ',' + (cy + j)); if (l) for (const q of l) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd || (d === bd && q[2] === 'nod')) { bd = d; best = q; } } }
    return best;
  }
  const objSnapOn = e => S.snapObj !== !!(e && e.ctrlKey);
  // întoarce punctul lipit (obiecte, apoi grilă) și setează marcajul vizual
  function snapP(p, e, exclude) {
    S.snapMark = null;
    if (objSnapOn(e)) { const q = nearestSnap(p, exclude); if (q) { S.snapMark = { p: [q[0], q[1]], t: q[2] }; return [q[0], q[1]]; } }
    return [snapV(p[0], e), snapV(p[1], e)];
  }
  LC.snapP = snapP;
  LC.invalidateSnap = () => { S.objVer = (S.objVer || 0) + 1; };

  S.shapeKind = store('shapeKind', 'rect');
  const shapeOf = (kind, w, h) => kind === 'rect' ? { type: 'rect', w, h, r: 0 } : kind === 'rrect' ? { type: 'rect', w, h, r: Math.min(w, h) * 0.18 } : kind === 'ellipse' ? { type: 'ellipse', rx: w / 2, ry: h / 2 }
    : kind === 'tri' ? { type: 'polygon', n: 3, star: false, inner: 0.45, r: Math.max(w, h) / 2 } : kind === 'star' ? { type: 'polygon', n: S.poly.points || 5, star: true, inner: S.poly.inner || 0.45, r: Math.max(w, h) / 2 }
    : { type: 'polygon', n: S.poly.sides || 6, star: false, inner: 0.45, r: Math.max(w, h) / 2 };
  function dragBox(d) {
    let [x0, y0] = d.p0, [x1, y1] = d.p1; let w = x1 - x0, h = y1 - y0;
    if (d.shift || ['tri', 'poly', 'star'].includes(d.create)) { const s = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * s; h = Math.sign(h || 1) * s; }
    const aw = Math.abs(w), ah = Math.abs(h); if (aw < 0.2 && ah < 0.2) return null;
    return { cx: Math.min(x0, x0 + w) + aw / 2, cy: Math.min(y0, y0 + h) + ah / 2, w: aw, h: ah };
  }
  function shapeFromDrag(d) { const b = dragBox(d); if (!b) return null; return Geo.xfPaths(LC.shapeLocal(shapeOf(d.create, b.w, b.h)), M.tr(b.cx, b.cy)); }
  LC.setShapeKind = k => { S.shapeKind = k; save('shapeKind', k); const ic = { rect: 'rect', rrect: 'rrect', ellipse: 'ellipse', tri: 'triangle', poly: 'polygon', star: 'star' }[k];
    const btn = $('shapeTool'); if (btn) { btn.querySelector('svg.ic') && btn.querySelector('svg.ic').remove(); btn.insertAdjacentHTML('afterbegin', icon(ic, 20)); } LC.setTool('shape'); };
  LC.setTool = t => { if (t === 'node' && S.tool !== 'node' && LC.selObjs().filter(o => o.type === 'vector').length > 1) NE.nodesAtX(true); if (t === 'rect' || t === 'ellipse' || t === 'polygon') { S.shapeKind = t === 'polygon' ? (S.poly.star ? 'star' : 'poly') : t; save('shapeKind', S.shapeKind); t = 'shape'; } if (penPts) finishPen(false); if (t !== 'tpr' && tpr) { tpr = null; } S.tool = t; if (t !== 'measure') S.measure = null; NE.reset(); document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t)); $('shapeTool') && $('shapeTool').classList.toggle('on', t === 'shape'); S.trimPrev = null; cv.style.cursor = t === 'select' ? 'default' : LC.cur('cross'); LC.refresh(); };
  function finishPen(close) {
    if (penPts && penPts.length > 1) { LC.pushUndo(); LC.addObj({ type: 'vector', layer: S.curLayer, paths: [{ closed: close, pts: penPts }] }); }
    penPts = null; hoverPt = null; S.closeHint = null; LC.refresh();
  }
  LC.finishPen = finishPen; LC.penActive = () => !!penPts; LC.cancelPen = () => { penPts = null; S.closeHint = null; LC.draw(); };

  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('mousedown', e => {
    if (document.activeElement && document.activeElement !== document.body && document.activeElement.id !== 'textEdArea') document.activeElement.blur();
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, p = s2w(mx, my);
    if (e.button === 1 || e.button === 2) { dragState = { pan: true, right: e.button === 2, moved: false, mx, my, ox: S.view.ox, oy: S.view.oy, cx: e.clientX, cy: e.clientY, p }; return; }
    if (S.preview) return;
    const sp = snapP(p, e);
    if (S.tool === 'line') {
      if (!penPts) penPts = [sp];
      else { const f = penPts[0]; if (penPts.length > 2 && (Math.hypot(f[0] - p[0], f[1] - p[1]) * S.view.scale < CLOSE_PX || Math.hypot(f[0] - sp[0], f[1] - sp[1]) * S.view.scale < CLOSE_PX)) return finishPen(true); penPts.push(constrain(sp, e)); }
      LC.draw(); return;
    }
    if (S.tool === 'shape') { dragState = { create: S.shapeKind, p0: sp, p1: sp }; return; }
    if (S.tool === 'trim') { LC.trimAt(p); return; }
    if (S.tool === 'text') { if (LC.ui.tedHit(p)) { e.preventDefault(); return; } const h = pick(p); if (h && h.text && !LC.ui.tedActive()) { LC.ui.textEdit(h); e.preventDefault(); return; } LC.ui.textEdit(null, sp); e.preventDefault(); return; }
    if (S.tool === 'position') { if (LC.grbl && LC.grbl.connected) { LC.grbl.send('G90'); LC.grbl.send(`G0 X${sp[0].toFixed(2)} Y${sp[1].toFixed(2)}`); } else LC.toast('Conectează laserul'); return; }
    if (S.tool === 'measure') { S.measure = { p0: sp, p1: sp }; dragState = { measure: true }; LC.draw(); return; }
    if (S.tool === 'node') { NE.down(p, e); return; }
    if (S.tool === 'tpr') { LC.tprDown(p, e); return; }
    // select
    const sb = LC.selBBox();
    if (sb) {
      const hh = handles(sb).find(h => Math.abs(h.x - mx) < 7 && Math.abs(h.y - my) < 7);
      if (hh && !LC.selObjs().some(o => o.locked)) {
        LC.pushUndo();
        dragState = { handle: hh.k, sb, orig: LC.selObjs().map(o => JSON.parse(JSON.stringify(LC.strip(o)))), p0: p, center: [(sb[0] + sb[2]) / 2, (sb[1] + sb[3]) / 2] };
        return;
      }
    }
    const h = pick(p);
    if (h) {
      const g = e.altKey && !e.ctrlKey ? [h.id] : groupMembers(h);
      if (e.ctrlKey && e.altKey) { if (!S.sel.includes(h.id)) LC.select(g); }
      else if (e.ctrlKey && e.shiftKey) { S.sel = S.sel.filter(id => !g.includes(id)); LC.refresh(); return; }
      else if (e.ctrlKey) { LC.select(g, 'toggle'); LC.refresh(); return; }
      else if (e.shiftKey) LC.select(g, true);
      else if (!S.sel.includes(h.id)) LC.select(g);
      if (LC.selObjs().some(o => o.locked)) { LC.refresh(); $('stMsg').textContent = '🔒 Selecția conține forme blocate (clic dreapta → Deblochează)'; return; }
      LC.pushUndo();
      let grab = p; if (S.snapObj) { const ids = S.objects.filter(o => !S.sel.includes(o.id)).map(o => o.id); const q = nearestSnap(p, ids); if (q) grab = [q[0], q[1]]; }
      dragState = { move: true, p0: p, grab, orig: LC.selObjs().map(o => JSON.parse(JSON.stringify(LC.strip(o)))), moved: false, dup: e.ctrlKey && e.altKey };
      LC.refresh(); return;
    }
    if (!e.shiftKey && !e.ctrlKey) S.sel = [];
    marquee = { x0: mx, y0: my, x1: mx, y1: my, mode: e.ctrlKey && e.shiftKey ? 'remove' : e.ctrlKey ? 'toggle' : e.shiftKey ? 'add' : 'set' }; LC.refresh();
  });
  function constrain(p, e) { if (!e.shiftKey || !penPts || !penPts.length) return p; const a = penPts[penPts.length - 1]; const dx = p[0] - a[0], dy = p[1] - a[1]; const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, L = Math.hypot(dx, dy); return [a[0] + L * Math.cos(ang), a[1] + L * Math.sin(ang)]; }

  window.addEventListener('mousemove', e => {
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, p = s2w(mx, my);
    if (e.target === cv || dragState) { const f = LC.ui && LC.ui.uf ? LC.ui.uf() : 1, u = LC.ui && LC.ui.units ? LC.ui.units() : 'mm'; $('stCursor').textContent = `X: ${(p[0] / f).toFixed(u === 'in' ? 3 : 2)}  Y: ${(p[1] / f).toFixed(u === 'in' ? 3 : 2)} ${u}`; }
    if (S.cursor.guides) { const inCv = e.target === cv || !!dragState; const nm = inCv ? [mx, my] : null; if (String(nm) !== String(LC._mPos)) { LC._mPos = nm; LC.draw(); } }
    if (!dragState && e.target === cv && S.tool === 'node') NE.hover(p);
    if (!dragState && e.target === cv && S.tool === 'trim') { cancelAnimationFrame(LC._tr); LC._tr = requestAnimationFrame(() => LC.trimHover(p)); }
    if (S.tool === 'tpr') { LC.tprMove(p, e); if (LC.tprState() && LC.tprState().step < 2) { snapP(p, e); LC.draw(); } }
    if (!dragState && !marquee && e.target === cv && S.tool === 'select' && !S.preview) { const h = pick(p); const id = h ? h.id : null; if (id !== S.hoverId) { S.hoverId = id; S.hoverSet = h ? new Set(groupMembers(h)) : null; cv.style.cursor = h ? 'pointer' : 'default'; cancelAnimationFrame(LC._hr); LC._hr = requestAnimationFrame(LC.draw); } }
    if (S.tool === 'line' && penPts) { const f = penPts[0]; S.closeHint = penPts.length > 2 && Math.hypot(f[0] - p[0], f[1] - p[1]) * S.view.scale < CLOSE_PX ? f : null; hoverPt = S.closeHint ? f.slice() : constrain(snapP(p, e), e); if (S.closeHint) S.snapMark = null; LC.draw(); }
    else if (!dragState && ['line', 'rect', 'ellipse', 'polygon', 'measure', 'text'].includes(S.tool) && e.target === cv) { const m0 = S.snapMark; snapP(p, e); if (m0 !== S.snapMark) LC.draw(); }
    if (marquee) { marquee.x1 = mx; marquee.y1 = my; LC.draw(); return; }
    const d = dragState; if (!d) return;
    if (d.pan) { if (Math.abs(mx - d.mx) + Math.abs(my - d.my) > 4) d.moved = true; if (d.moved) { S.view.ox = d.ox + mx - d.mx; S.view.oy = d.oy + my - d.my; LC.draw(); } return; }
    if (d.measure) { S.measure.p1 = snapP(p, e); LC.draw(); return; }
    if (d.create) { d.p1 = snapP(p, e); d.shift = e.shiftKey; LC.draw(); return; }
    if (d.node) { NE.move(d, p, e); return; }
    const objs = LC.selObjs();
    if (d.move) {
      let dx = p[0] - d.p0[0], dy = p[1] - d.p0[1]; S.snapMark = null;
      let snapped = false;
      if (objSnapOn(e)) { const q = nearestSnap(p, S.sel); if (q) { dx = q[0] - d.grab[0]; dy = q[1] - d.grab[1]; S.snapMark = { p: [q[0], q[1]], t: q[2] }; snapped = true; } }
      if (e.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (!snapped) { const ob = LC.unionBBox(d.orig); const nx = snapV(ob[0] + dx, e), ny = snapV(ob[1] + dy, e); dx = nx - ob[0]; dy = ny - ob[1]; }
      objs.forEach((o, i) => { Object.assign(o, JSON.parse(JSON.stringify(d.orig[i]))); LC.applyM(o, M.tr(dx, dy)); });
      d.moved = true; LC.draw(); LC.ui && LC.ui.numbars(); return;
    }
    if (d.handle) {
      const b = d.sb; let m;
      if (d.handle === 'shx' || d.handle === 'shy') {
        const W = (b[2] - b[0]) || 1, H = (b[3] - b[1]) || 1;
        if (d.handle === 'shx') { let k = (p[0] - d.p0[0]) / H; if (e.shiftKey) k = Math.tan(Math.round(Math.atan(k) * 180 / Math.PI / 5) * 5 * Math.PI / 180); m = { a: 1, b: 0, c: k, d: 1, e: -k * d.center[1], f: 0 }; $('stMsg').textContent = 'Înclinare orizontală: ' + (Math.atan(k) * 180 / Math.PI).toFixed(1) + '°'; }
        else { let k = (p[1] - d.p0[1]) / W; m = { a: 1, b: k, c: 0, d: 1, e: 0, f: -k * d.center[0] }; $('stMsg').textContent = 'Înclinare verticală: ' + (Math.atan(k) * 180 / Math.PI).toFixed(1) + '°'; }
      } else if (d.handle === 'rot') {
        const a0 = Math.atan2(d.p0[1] - d.center[1], d.p0[0] - d.center[0]), a1 = Math.atan2(p[1] - d.center[1], p[0] - d.center[0]);
        let deg = (a1 - a0) * 180 / Math.PI; if (e.shiftKey) deg = Math.round(deg / 15) * 15;
        m = M.rot(deg, d.center[0], d.center[1]); $('stMsg').textContent = 'Rotație: ' + deg.toFixed(1) + '°';
      } else {
        const k = d.handle; const ax = k.includes('l') ? b[2] : k.includes('r') ? b[0] : (b[0] + b[2]) / 2, ay = k.includes('t') ? b[1] : k.includes('b') ? b[3] : (b[1] + b[3]) / 2;
        const w = b[2] - b[0] || 1e-6, h = b[3] - b[1] || 1e-6;
        let sx = k.includes('l') ? (b[2] - p[0]) / w : k.includes('r') ? (p[0] - b[0]) / w : 1;
        let sy = k.includes('t') ? (p[1] - b[1]) / h : k.includes('b') ? (b[3] - p[1]) / h : 1;
        sx = Math.max(0.005, sx); sy = Math.max(0.005, sy);
        const corner = k.length === 2; const lock = LC.ui ? LC.ui.lockRatio() : true;
        if (corner && (lock !== e.shiftKey)) { const s = Math.max(sx, sy); sx = sy = s; }
        if (!corner && (k === 't' || k === 'b') && lock !== e.shiftKey && false) sx = sy;
        m = M.sc(sx, sy, ax, ay);
      }
      objs.forEach((o, i) => { Object.assign(o, JSON.parse(JSON.stringify(d.orig[i]))); LC.applyM(o, m); });
      LC.draw(); LC.ui && LC.ui.numbars();
    }
  });
  window.addEventListener('mouseup', e => {
    if (marquee) {
      const m = marquee; marquee = null;
      if (Math.abs(m.x1 - m.x0) > 3 || Math.abs(m.y1 - m.y0) > 3) {
        const a = s2w(Math.min(m.x0, m.x1), Math.max(m.y0, m.y1)), b = s2w(Math.max(m.x0, m.x1), Math.min(m.y0, m.y1));
        const enclose = m.x1 >= m.x0; const ids = [];
        S.objects.filter(visible).forEach(o => { const q = LC.bbox(o);
          const inside = q[0] >= a[0] && q[2] <= b[0] && q[1] >= a[1] && q[3] <= b[1];
          const touch = !(q[2] < a[0] || q[0] > b[0] || q[3] < a[1] || q[1] > b[1]);
          if (enclose ? inside : touch) ids.push(...groupMembers(o)); });
        const u = [...new Set(ids)];
        if (m.mode === 'remove') S.sel = S.sel.filter(id => !u.includes(id)); else if (m.mode === 'toggle') LC.select(u, 'toggle'); else LC.select(u, m.mode === 'add');
      }
      LC.refresh(); return;
    }
    const d = dragState; dragState = null; S.snapMark = null; if (!d) return;
    if (d.pan) { if (d.right && !d.moved && !S.preview) { if (S.tool === 'line' && penPts) { LC.finishPen(false); return; } { const nh = NE.ctxHit(d.p); if (nh) { LC.ui.nodeMenu(d.cx, d.cy, nh); return; } } const h = pick(d.p); if (h && !S.sel.includes(h.id)) LC.select(groupMembers(h)); if (!h && S.tool !== 'select') LC.setTool('select'); LC.refresh(); LC.ui.ctxMenu(d.cx, d.cy, h); } return; }
    if (d.create) { const b = dragBox(d); if (b) { LC.pushUndo(); LC.addShape(shapeOf(d.create, b.w, b.h), b.cx, b.cy, S.curLayer); LC.setTool('select'); } LC.refresh(); return; }
    if (d.move && !d.moved) { S.undo.pop(); return; }
    if (d.move && d.dup) { const copies = d.orig.map(o => Object.assign(JSON.parse(JSON.stringify(o)))); copies.forEach(c => LC.addObj(c, false)); }
    if (d.node && !d.moved) S.undo.pop();
    if (d.node && d.moved) NE.finish(d);
    $('stMsg').textContent = '';
    if (d.move || d.handle || d.node) LC.refresh();
  });
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, p = s2w(mx, my);
    // viteza zoom-ului (Vizualizare → Zoom): 1 = foarte lent … 10 = foarte rapid; 5 = normal
    const sp = (S.zoomSpeed || 5) / 5, dy = Math.max(-300, Math.min(300, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY)) * (S.zoomInvert ? -1 : 1);
    const k = Math.pow(1.0015, -dy * sp); S.view.scale = Math.max(0.1, Math.min(120, S.view.scale * k));
    S.view.ox = mx - p[0] * S.view.scale; S.view.oy = my + p[1] * S.view.scale; LC.draw();
  }, { passive: false });
  cv.addEventListener('dblclick', e => {
    const r = cv.getBoundingClientRect(), p = s2w(e.clientX - r.left, e.clientY - r.top);
    if (S.tool === 'line' && penPts) { penPts.pop(); return finishPen(false); }
    if (S.tool === 'node') { NE.dbl(p); return; }
    const o = pick(p); if (!o) return;
    if (o.text) LC.ui.textEdit(o); else if (o.type === 'vector') { S.sel = [o.id]; LC.setTool('node'); }
  });
  LC.cancelDrag = () => {
    const d = dragState; if (!d) { if (marquee) { marquee = null; LC.draw(); return true; } return false; }
    dragState = null;
    if (d.orig) { LC.selObjs().forEach((o, i) => { if (d.orig[i]) Object.assign(o, JSON.parse(JSON.stringify(d.orig[i]))); }); S.undo.pop(); }
    $('stMsg').textContent = ''; LC.refresh(); return true;
  };
  LC.deleteNode = () => NE.delSel();
  LC.nodesAtX = q => NE.nodesAtX(q);
  LC.breakAtNode = () => NE.key('b');
  LC.nodeKey = k => NE.key(k);
  LC.nodeApply = (h, k) => NE.apply(h, k);
  LC.nodeCtxHit = p => NE.ctxHit(p);

  // ---------------- operații pe selecție ----------------
  const needSel = (n = 1) => { const s = LC.selObjs(); if (s.length < n) { LC.toast(n > 1 ? `Selectează cel puțin ${n} obiecte` : 'Selectează mai întâi un obiect'); return null; } return s; };
  LC.needSel = needSel;
  LC.transformSel = m => { const s = needSel(); if (!s) return; if (s.some(o => o.locked)) return LC.toast('Selecția conține forme blocate'); LC.pushUndo(); s.forEach(o => LC.applyM(o, m)); LC.refresh(); };
  LC.mirror = ax => { const b = LC.selBBox(); if (!b) return; const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2; LC.transformSel(ax === 'h' ? M.sc(-1, 1, cx, cy) : M.sc(1, -1, cx, cy)); };
  LC.rotateSel = deg => { const b = LC.selBBox(); if (!b) return; LC.transformSel(M.rot(deg, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2)); };
  LC.del = () => { if (S.tool === 'node') { if (!LC.deleteNode()) LC.toast('Selectează un nod (clic pe el), apoi Delete'); return; } const s = needSel(); if (!s) return; LC.pushUndo(); S.objects = S.objects.filter(o => !S.sel.includes(o.id)); S.sel = []; LC.refresh(); };
  LC.copy = () => { const s = needSel(); if (!s) return; S.clip = s.map(o => JSON.parse(JSON.stringify(LC.strip(o)))); S.clipTag = 'BurnCraft-clip-' + Date.now(); try { navigator.clipboard.writeText(S.clipTag).catch(() => {}); } catch (e) {} };
  LC.cut = () => { LC.copy(); if (S.clip) LC.del(); };
  LC.paste = (inPlace) => {
    if (!S.clip) return; LC.pushUndo(); const ids = []; const gmap = {};
    S.clip.forEach(c => { const o = JSON.parse(JSON.stringify(c)); if (o.group) o.group = gmap[o.group] = gmap[o.group] || S.nextGroup++; if (!inPlace) LC.applyM(o, M.tr(5, -5)); LC.addObj(o, false); ids.push(o.id); });
    if (!inPlace) S.clip.forEach(c => LC.applyM(c, M.tr(5, -5)));
    S.sel = ids; LC.refresh();
  };
  LC.duplicate = () => { LC.copy(); LC.paste(); };
  LC.group = () => { const s = needSel(2); if (!s) return; LC.pushUndo(); const g = S.nextGroup++; s.forEach(o => o.group = g); LC.refresh(); };
  LC.ungroup = () => { const s = needSel(); if (!s) return; LC.pushUndo(); s.forEach(o => delete o.group); LC.refresh(); };
  LC.toFront = () => { const s = needSel(); if (!s) return; LC.pushUndo(); S.objects = S.objects.filter(o => !s.includes(o)).concat(s); LC.refresh(); };
  LC.toBack = () => { const s = needSel(); if (!s) return; LC.pushUndo(); S.objects = s.concat(S.objects.filter(o => !s.includes(o))); LC.refresh(); };
  LC.align = how => {
    const s = needSel(); if (!s) return; LC.pushUndo();
    const ref = s.length > 1 ? LC.bbox(S.objects.find(o => o.id === S.sel[0])) : [0, 0, S.machine.w, S.machine.h];
    const units = groupUnits(s);
    units.forEach(u => { const b = LC.unionBBox(u); let dx = 0, dy = 0;
      if (how === 'left') dx = ref[0] - b[0]; if (how === 'right') dx = ref[2] - b[2]; if (how === 'hc') dx = (ref[0] + ref[2]) / 2 - (b[0] + b[2]) / 2;
      if (how === 'bottom') dy = ref[1] - b[1]; if (how === 'top') dy = ref[3] - b[3]; if (how === 'vc') dy = (ref[1] + ref[3]) / 2 - (b[1] + b[3]) / 2;
      if (how === 'center') { dx = (ref[0] + ref[2]) / 2 - (b[0] + b[2]) / 2; dy = (ref[1] + ref[3]) / 2 - (b[1] + b[3]) / 2; }
      u.forEach(o => LC.applyM(o, M.tr(dx, dy))); });
    LC.refresh();
  };
  LC.pageCenter = () => { const b = LC.selBBox(); if (!b) return; LC.transformSel(M.tr(S.machine.w / 2 - (b[0] + b[2]) / 2, S.machine.h / 2 - (b[1] + b[3]) / 2)); };
  function groupUnits(s) { const map = new Map(); s.forEach(o => { const k = o.group ? 'g' + o.group : 'o' + o.id; if (!map.has(k)) map.set(k, []); map.get(k).push(o); }); return [...map.values()]; }
  LC.distribute = (axis, mode) => {
    const s = needSel(3); if (!s) return; LC.pushUndo();
    const units = groupUnits(s).map(u => ({ u, b: LC.unionBBox(u) }));
    const i0 = axis === 'h' ? 0 : 1, i1 = axis === 'h' ? 2 : 3;
    units.sort((a, b) => a.b[i0] - b.b[i0]);
    const first = units[0].b, last = units[units.length - 1].b;
    if (mode === 'centers') { const c0 = (first[i0] + first[i1]) / 2, c1 = (last[i0] + last[i1]) / 2;
      units.forEach((x, k) => { const c = (x.b[i0] + x.b[i1]) / 2, t = c0 + (c1 - c0) * k / (units.length - 1); x.u.forEach(o => LC.applyM(o, axis === 'h' ? M.tr(t - c, 0) : M.tr(0, t - c))); }); }
    else { const total = units.reduce((a, x) => a + x.b[i1] - x.b[i0], 0), gap = (last[i1] - first[i0] - total) / (units.length - 1); let pos = first[i0];
      units.forEach(x => { const d = pos - x.b[i0]; x.u.forEach(o => LC.applyM(o, axis === 'h' ? M.tr(d, 0) : M.tr(0, d))); pos += x.b[i1] - x.b[i0] + gap; }); }
    LC.refresh();
  };
  LC.sameSize = (which) => { const s = needSel(2); if (!s) return; LC.pushUndo(); const ref = LC.bbox(S.objects.find(o => o.id === S.sel[0]));
    s.forEach(o => { const b = LC.bbox(o); const sx = which !== 'h' ? (ref[2] - ref[0]) / ((b[2] - b[0]) || 1) : 1, sy = which !== 'w' ? (ref[3] - ref[1]) / ((b[3] - b[1]) || 1) : 1; LC.applyM(o, M.sc(sx, sy, b[0], b[1])); }); LC.refresh(); };
  // booleene
  LC.bool = op => {
    const s = needSel(op === 'union' ? 1 : 2); if (!s) return; const vec = s.filter(o => o.type === 'vector'); if (vec.length < (op === 'union' ? 1 : 2)) return LC.toast('Operația necesită forme vectoriale închise');
    const first = S.objects.find(o => o.id === S.sel.find(id => vec.some(v => v.id === id)));
    let res;
    if (op === 'union') res = Geo.boolean(vec.map(o => o.paths), [], 'union');
    else res = Geo.boolean([first.paths], vec.filter(o => o !== first).map(o => o.paths), op);
    if (!res.length) { LC.toast(op === 'inter' ? 'Formele nu se suprapun – intersecția e goală' : 'Operația necesită forme închise'); return; }
    const keepOpen = vec.flatMap(o => o.paths.filter(p => !p.closed));
    LC.pushUndo();
    S.objects = S.objects.filter(o => !vec.includes(o));
    LC.addObj({ type: 'vector', layer: first.layer, paths: res });
    if (keepOpen.length) { LC.addObj({ type: 'vector', layer: first.layer, paths: keepOpen }, false); LC.toast('Traseele deschise nu participă la operație și au fost păstrate separat'); }
    LC.refresh();
  };
  LC.offsetSel = (dist, join, keepOrig) => {
    const s = needSel(); if (!s) return; LC.pushUndo(); const ids = [];
    s.filter(o => o.type === 'vector').forEach(o => { const res = Geo.offset(o.paths, dist, join, true); if (res.length) { const n = LC.addObj({ type: 'vector', layer: o.layer, paths: res }, false); ids.push(n.id); } });
    if (!keepOrig) S.objects = S.objects.filter(o => !s.includes(o) || o.type !== 'vector');
    S.sel = ids; LC.refresh();
  };
  LC.corners = (r, type) => { const s = needSel(); if (!s) return; LC.pushUndo(); const j = type === 'chamfer' ? 'square' : 'round';
    s.filter(o => o.type === 'vector').forEach(o => { const closed = o.paths.filter(p => p.closed && p.pts.length > 2), open = o.paths.filter(p => !p.closed); if (!closed.length) return;
      let res = Geo.offset(Geo.offset(closed, r, j), -r, j); res = Geo.offset(Geo.offset(res, -r, j), r, j); if (res.length) { o.paths = res.concat(open); delete o.text; delete o.shape; delete o.tm; } });
    LC.refresh(); };
  LC.lockSel = on => { const s = needSel(); if (!s) return; LC.pushUndo(); s.forEach(o => { if (on) o.locked = true; else delete o.locked; }); LC.refresh(); LC.toast(on ? 'Forme blocate' : 'Forme deblocate'); };
  LC.toBitmap = async (dpi = 254) => {
    const s = needSel(); if (!s) return; const vec = s.filter(o => o.type === 'vector'); if (!vec.length) return LC.toast('Selectează forme vectoriale');
    const b = LC.unionBBox(vec), k = dpi / 25.4, pad = 1;
    const c = document.createElement('canvas'); c.width = Math.ceil((b[2] - b[0] + 2 * pad) * k); c.height = Math.ceil((b[3] - b[1] + 2 * pad) * k);
    if (c.width * c.height > 6e7) return LC.toast('Selecția e prea mare pentru conversie');
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.strokeStyle = '#000'; x.lineWidth = 0.2 * k; x.lineJoin = 'round';
    const P = q => [(q[0] - b[0] + pad) * k, (b[3] + pad - q[1]) * k];
    for (const o of vec) { const L = S.layers[o.layer] || {}; x.beginPath(); for (const pa of o.paths) { pa.pts.forEach((q, i) => { const [a, bb] = P(q); i ? x.lineTo(a, bb) : x.moveTo(a, bb); }); if (pa.closed) x.closePath(); } if (L.mode && L.mode !== 'line') x.fill('evenodd'); x.stroke(); }
    LC.pushUndo();
    const im = await LC.addImage(c.toDataURL('image/png'), 'bitmap');
    im.w = c.width / k; im.h = c.height / k; im.cx = (b[0] + b[2]) / 2; im.cy = (b[1] + b[3]) / 2;
    S.objects = S.objects.filter(o => !vec.includes(o)); S.sel = [im.id]; LC.refresh();
  };
  LC.breakApart = () => { const s = needSel(); if (!s) return; LC.pushUndo(); const ids = [];
    s.filter(o => o.type === 'vector').forEach(o => {
      // la linie (tăiere / contur) fiecare traseu devine obiect separat, ca să poți lua doar liniile din interior;
      // la umplere, contururile cu găuri rămân împreună (altfel gaura s-ar grava plin)
      const L = S.layers[o.layer] || defaultLayer(o.layer);
      if (!(L && L.mode === 'fill')) { S.objects = S.objects.filter(x => x !== o); o.paths.forEach(p => ids.push(LC.addObj({ type: 'vector', layer: o.layer, paths: [p] }, false).id)); return; }
      const closed = o.paths.filter(p => p.closed), open = o.paths.filter(p => !p.closed);
      const outers = closed.filter(p => !closed.some(q => q !== p && Geo.pointInPoly(p.pts[0], q.pts) && Math.abs(Geo.polyArea(q.pts)) > Math.abs(Geo.polyArea(p.pts))) );
      const parts = outers.map(p => [p]);
      closed.filter(p => !outers.includes(p)).forEach(h => { const host = parts.filter(pp => Geo.pointInPoly(h.pts[0], pp[0].pts)).sort((a, b) => Math.abs(Geo.polyArea(a[0].pts)) - Math.abs(Geo.polyArea(b[0].pts)))[0]; if (host) host.push(h); else parts.push([h]); });
      open.forEach(p => parts.push([p]));
      S.objects = S.objects.filter(x => x !== o);
      parts.forEach(pp => ids.push(LC.addObj({ type: 'vector', layer: o.layer, paths: pp }, false).id)); });
    S.sel = ids; LC.refresh(); if (ids.length > 1) LC.toast(`Separat în ${ids.length} obiecte – dă clic în gol, apoi clic pe linia dorită (Shift+clic pentru mai multe)`, 5000); };
  LC.combine = () => { const s = needSel(2); if (!s) return; const vec = s.filter(o => o.type === 'vector'); LC.pushUndo(); const paths = vec.flatMap(o => o.paths);
    S.objects = S.objects.filter(o => !vec.includes(o)); LC.addObj({ type: 'vector', layer: vec[0].layer, paths }); LC.refresh(); };
  LC.closePaths = (tol = 0.5) => { const s = needSel(); if (!s) return; LC.pushUndo(); let n = 0;
    s.forEach(o => o.type === 'vector' && o.paths.forEach(p => { if (!p.closed && p.pts.length > 2) { p.closed = true; n++; } })); LC.toast(n + ' trasee închise'); LC.refresh(); };
  LC.autoJoin = (tol = 0.1) => { const s = needSel(); if (!s) return; LC.pushUndo();
    s.filter(o => o.type === 'vector').forEach(o => {
      let open = o.paths.filter(p => !p.closed).map(p => p.pts.slice()); const closed = o.paths.filter(p => p.closed);
      let changed = true;
      while (changed) { changed = false;
        for (let i = 0; i < open.length && !changed; i++) for (let j = 0; j < open.length && !changed; j++) { if (i === j) continue;
          const a = open[i], b = open[j], d = Geo.dist;
          if (d(a[a.length - 1], b[0]) < tol) { open[i] = a.concat(b.slice(1)); open.splice(j, 1); changed = true; }
          else if (d(a[a.length - 1], b[b.length - 1]) < tol) { open[i] = a.concat(b.slice().reverse().slice(1)); open.splice(j, 1); changed = true; } } }
      const res = []; open.forEach(p => { if (p.length > 2 && Geo.dist(p[0], p[p.length - 1]) < tol) res.push({ closed: true, pts: p.slice(0, -1) }); else res.push({ closed: false, pts: p }); });
      o.paths = closed.concat(res); });
    LC.refresh(); LC.toast('Trasee unite'); };
  LC.gridArray = (cols, rows, dx, dy) => { const s = needSel(); if (!s) return; LC.pushUndo(); const ids = S.sel.slice();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (!r && !c) continue;
      const gmap = {};
      s.forEach(o => { const n = JSON.parse(JSON.stringify(LC.strip(o))); if (n.group) n.group = gmap[n.group] = gmap[n.group] || S.nextGroup++; LC.applyM(n, M.tr(c * dx, -r * dy)); LC.addObj(n, false); ids.push(n.id); }); }
    S.sel = ids; LC.refresh(); };
  LC.circArray = (count, cx, cy, rotateCopies, total = 360) => { const s = needSel(); if (!s) return; LC.pushUndo(); const ids = S.sel.slice(); const b = LC.selBBox(); const mc = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const step = total >= 360 ? 360 / count : total / Math.max(1, count - 1);
    for (let k = 1; k < count; k++) { const a = step * k; s.forEach(o => { const n = JSON.parse(JSON.stringify(LC.strip(o))); delete n.group;
      if (rotateCopies) LC.applyM(n, M.rot(a, cx, cy)); else { const p = M.ap(M.rot(a, cx, cy), mc); LC.applyM(n, M.tr(p[0] - mc[0], p[1] - mc[1])); }
      LC.addObj(n, false); ids.push(n.id); }); }
    S.sel = ids; LC.refresh(); };
  // Trasare: rasterizarea se păstrează în cache ca previzualizarea live să fie rapidă
  let traceCache = null;
  LC.traceRaw = (o, opts) => {
    const img = S.images.get(o.imgId); const k = Math.min(1, (opts.maxPx || 1200) / Math.max(img.width, img.height));
    const pxmm = Math.max(img.width * k / o.w, 0.5); const bb = GCode.imageBBox(o);
    const key = o.imgId + JSON.stringify([o.w, o.h, o.rot, o.flipX, o.flipY, o.adj, pxmm]);
    if (!traceCache || traceCache.key !== key) { const r = ImgProc.render(img, o, pxmm, bb); ImgProc.adjust(r.g, o.adj, false); traceCache = { key, r }; }
    const r = traceCache.r;
    let lo = opts.lo ?? 0, hi = opts.hi ?? opts.threshold ?? 128; if (opts.invert) { lo = opts.threshold ?? 128; hi = 255; }
    const mask = new Uint8Array(r.w * r.h); for (let i = 0; i < mask.length; i++) mask[i] = r.g[i] >= lo && r.g[i] <= hi ? 1 : 0;
    let loops = Geo.traceMask(mask, r.w, r.h);
    const minArea = (opts.ignore || 0) * pxmm * pxmm;
    loops = loops.filter(l => Math.abs(Geo.polyArea(l)) >= Math.max(minArea, 2));
    loops = loops.map(l => { let pts = l; if (opts.smooth) pts = Geo.chaikin(pts, true, opts.smooth); return Geo.simplifyDP(pts.concat([pts[0]]), opts.tol ?? 0.6).slice(0, -1); }).filter(p => p.length > 2);
    return { loops, r, pxmm, bb };
  };
  LC.traceImage = (o, opts) => { const t = LC.traceRaw(o, opts); return t.loops.map(pts => ({ closed: true, pts: pts.map(q => [t.bb[0] + q[0] / t.pxmm, t.bb[3] - q[1] / t.pxmm]) })); };

  // ---------------- foarfecă (Trim / cut away) ----------------
  let trimCache = null;
  function segInter(a, b, c, d) { const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], den = rx * sy - ry * sx; if (Math.abs(den) < 1e-12) return null;
    const qx = c[0] - a[0], qy = c[1] - a[1], t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den; return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? t : null; }
  const segsOf = p => { const P = p.pts, r = []; for (let i = 0; i < P.length - 1; i++) r.push([P[i], P[i + 1]]); if (p.closed && P.length > 2) r.push([P[P.length - 1], P[0]]); return r; };
  function trimTarget(p) {
    const tol = 8 / S.view.scale; let best = null, bd = tol;
    for (let k = S.objects.length - 1; k >= 0; k--) { const o = S.objects[k]; if (o.type !== 'vector' || !visible(o) || o.locked) continue; const b = LC.bbox(o); if (p[0] < b[0] - tol || p[0] > b[2] + tol || p[1] < b[1] - tol || p[1] > b[3] + tol) continue;
      o.paths.forEach((pa, pi) => { let acc = 0; segsOf(pa).forEach(([a, c], si) => { const L = Geo.dist(a, c), d = segDist(p, a, c); if (d < bd) { bd = d; const dx = c[0] - a[0], dy = c[1] - a[1]; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (L * L) : 0; t = Math.max(0, Math.min(1, t)); best = { o, pi, s: acc + t * L }; } acc += L; }); }); }
    return best;
  }
  function interList(o, pi) {
    const key = o.id + ':' + pi + ':' + S.objVer; if (trimCache && trimCache.key === key) return trimCache;
    const pa = o.paths[pi], TS = segsOf(pa), cum = [0]; TS.forEach(([a, c]) => cum.push(cum[cum.length - 1] + Geo.dist(a, c)));
    const tb = Geo.bboxPaths([pa]), sList = [];
    const others = []; for (const q of S.objects) { if (q.type !== 'vector' || !visible(q)) continue; q.paths.forEach((pp, j) => { if (q === o && j === pi) return; const b = Geo.bboxPaths([pp]); if (b && !(b[2] < tb[0] || b[0] > tb[2] || b[3] < tb[1] || b[1] > tb[3])) others.push(segsOf(pp)); }); }
    TS.forEach(([a, b], i) => { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      const test = (c, d) => { if (Math.max(c[0], d[0]) < x0 || Math.min(c[0], d[0]) > x1 || Math.max(c[1], d[1]) < y0 || Math.min(c[1], d[1]) > y1) return; const t = segInter(a, b, c, d); if (t !== null) sList.push(cum[i] + t * (cum[i + 1] - cum[i])); };
      for (const os of others) for (const [c, d] of os) test(c, d);
      TS.forEach(([c, d], j) => { const n = TS.length; if (Math.abs(i - j) <= 1 || (pa.closed && Math.abs(i - j) === n - 1)) return; test(c, d); }); });
    sList.sort((x, y) => x - y); const L = cum[cum.length - 1]; const u = [];
    sList.forEach(s => { if (!u.length || s - u[u.length - 1] > 1e-6) u.push(s); });
    trimCache = { key, s: pa.closed ? u.filter(s => s < L - 1e-6) : u.filter(s => s > 1e-6 && s < L - 1e-6), L, cum, TS }; return trimCache;
  }
  function extract(I, s0, s1) { // polilinie de la s0 la s1 (fără înfășurare)
    const out = []; const pt = s => { let i = I.cum.findIndex((c, k) => k > 0 && c >= s - 1e-12); if (i < 1) i = 1; const [a, b] = I.TS[i - 1], L = I.cum[i] - I.cum[i - 1], t = L ? (s - I.cum[i - 1]) / L : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
    out.push(pt(s0)); for (let i = 1; i < I.cum.length - 1; i++) if (I.cum[i] > s0 + 1e-9 && I.cum[i] < s1 - 1e-9) out.push(I.TS[i][0]); out.push(pt(s1)); return out;
  }
  // întoarce { o, pi, remove: [polilinii eliminate], keep: [trasee rămase] }
  function trimCalc(p) {
    const tg = trimTarget(p); if (!tg) return null; const pa = tg.o.paths[tg.pi], I = interList(tg.o, tg.pi), s = tg.s, L = I.L, X = I.s;
    if (pa.closed) {
      if (X.length < 2) return { ...tg, remove: [pa.pts.concat([pa.pts[0]])], keep: [] };
      let b = X.find(v => v > s); let a = [...X].reverse().find(v => v < s);
      const rem = [], keep = [];
      if (a === undefined) a = X[X.length - 1]; if (b === undefined) b = X[0];
      if (a < b) rem.push(extract(I, a, b)); else { rem.push(extract(I, a, L).concat(extract(I, 0, b).slice(1))); }
      if (a < b) keep.push(b < L ? extract(I, b, L).concat(extract(I, 0, a).slice(1)) : extract(I, 0, a)); else keep.push(extract(I, b, a));
      return { ...tg, remove: rem, keep: keep.map(pts => ({ closed: false, pts })) };
    }
    const B = [0, ...X, L]; let k = 0; while (k < B.length - 2 && B[k + 1] < s) k++;
    const keep = []; if (B[k] > 1e-6) keep.push({ closed: false, pts: extract(I, 0, B[k]) }); if (B[k + 1] < L - 1e-6) keep.push({ closed: false, pts: extract(I, B[k + 1], L) });
    return { ...tg, remove: [extract(I, B[k], B[k + 1])], keep };
  }
  LC.trimHover = p => { const r = trimCalc(p); S.trimPrev = r ? r.remove : null; LC.draw(); };
  LC.trimAt = p => {
    const r = trimCalc(p); if (!r) return; LC.pushUndo(); const o = r.o;
    o.paths.splice(r.pi, 1, ...r.keep.filter(k => k.pts.length > 1 && Geo.pathLength(k.pts, false) > 1e-4)); delete o.text; delete o.tm; delete o.shape;
    if (!o.paths.length) { S.objects = S.objects.filter(x => x !== o); S.sel = S.sel.filter(id => id !== o.id); }
    S.trimPrev = null; trimCache = null; LC.refresh(); LC.trimHover(p);
  };

  // ---------------- funcții suplimentare (ca în LightBurn) ----------------
  const geoKey = o => o.type === 'image' ? 'img' + o.imgId + [o.cx, o.cy, o.w, o.h, o.rot].map(v => v.toFixed(2)).join() : o.paths.map(p => (p.closed ? 'c' : 'o') + p.pts.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(';')).sort().join('|');
  // contopește liniile care se suprapun (aceeași culoare / strat) într-o singură linie, ca laserul să nu treacă de două ori
  LC.mergeOverlaps = (tol = 0.02) => {
    const pool = (S.sel.length ? LC.selObjs() : S.objects).filter(o => o.type === 'vector' && !o.locked && !o.text);
    if (!pool.length) { LC.toast('Nu sunt linii de contopit'); return; }
    const TOL = 0.02, DT = Math.max(TOL, +tol || TOL), AT = 0.002, KEY = q => Math.round(q[0] / TOL) + ',' + Math.round(q[1] / TOL);
    let removed = 0, merges = 0; const repl = [];
    const byLayer = new Map(); pool.forEach(o => { if (!byLayer.has(o.layer)) byLayer.set(o.layer, []); byLayer.get(o.layer).push(o); });
    for (const [layer, objs] of byLayer) {
      const segs = [];
      objs.forEach((o, oi) => o.paths.forEach((pa, pi) => { const P = pa.pts, n = P.length, m = pa.closed ? n : n - 1;
        for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % n], L = Geo.dist(a, b); if (L < 1e-6) continue;
          let th = Math.atan2(b[1] - a[1], b[0] - a[0]); if (th < 0) th += Math.PI; if (th >= Math.PI - AT) th -= Math.PI;
          const u = [Math.cos(th), Math.sin(th)], d = -u[1] * a[0] + u[0] * a[1];
          segs.push({ a, b, L, th, u, d, oi, pi, t0: Math.min(u[0] * a[0] + u[1] * a[1], u[0] * b[0] + u[1] * b[1]), t1: Math.max(u[0] * a[0] + u[1] * a[1], u[0] * b[0] + u[1] * b[1]) }); } }));
      segs.sort((p, q) => p.th - q.th || p.d - q.d);
      const hit = new Set(), newSegs = [];
      // grupăm segmentele de pe aceeași dreaptă (unghi + distanță), apoi unim intervalele care se suprapun
      // grupe: același unghi, iar distanța dintre linii cel mult DT (măsurată de la prima linie din grup, ca să nu „curgă” peste o hașură deasă)
      const angGroups = []; for (let i = 0; i < segs.length;) { let j = i + 1; while (j < segs.length && segs[j].th - segs[j - 1].th < AT) j++; angGroups.push(segs.slice(i, j)); i = j; }
      const lines = []; angGroups.forEach(A => { A.sort((p, q) => p.d - q.d); for (let i = 0; i < A.length;) { let j = i + 1; while (j < A.length && A[j].d - A[i].d <= DT + 1e-9) j++; lines.push(A.slice(i, j)); i = j; } });
      for (const LN of lines) {
        if (LN.length > 1) { const G = LN.slice().sort((p, q) => p.t0 - q.t0), ref = { u: G[0].u, d: G.reduce((s, z) => s + z.d * z.L, 0) / G.reduce((s, z) => s + z.L, 0) };
          let cur = [G[0]], hi = G[0].t1;
          const flush = () => { if (cur.length > 1 && cur.some((s, k) => k && s.t0 < Math.max(...cur.slice(0, k).map(z => z.t1)) - TOL)) {
              const lo = cur[0].t0, top = Math.max(...cur.map(s => s.t1)), sum = cur.reduce((s, z) => s + z.L, 0); removed += sum - (top - lo); merges++;
              cur.forEach(s => hit.add(s)); const dd = cur.reduce((s, z) => s + z.d * z.L, 0) / sum, n = [-ref.u[1], ref.u[0]], pt = t => [n[0] * dd + ref.u[0] * t, n[1] * dd + ref.u[1] * t]; newSegs.push([pt(lo), pt(top)]); } };
          for (let k = 1; k < G.length; k++) { if (G[k].t0 <= hi + TOL) { cur.push(G[k]); hi = Math.max(hi, G[k].t1); } else { flush(); cur = [G[k]]; hi = G[k].t1; } }
          flush(); }
      }
      if (!hit.size) continue;
      // căile atinse se refac din segmente; celelalte rămân neschimbate (cu curbele lor)
      const touched = new Set([...hit].map(s => s.oi + ':' + s.pi)), keep = [], edges = newSegs.slice();
      segs.forEach(s => { if (!hit.has(s) && touched.has(s.oi + ':' + s.pi)) edges.push([s.a, s.b]); });
      objs.forEach((o, oi) => o.paths.forEach((pa, pi) => { if (!touched.has(oi + ':' + pi)) keep.push(pa); }));
      // înlănțuim segmentele în linii continue
      const adj = new Map(), used = new Array(edges.length).fill(false), add = (k, i) => { if (!adj.has(k)) adj.set(k, []); adj.get(k).push(i); };
      edges.forEach(([a, b], i) => { add(KEY(a), i); add(KEY(b), i); });
      const walk = (start, startKey) => { const pts = [start]; let k = startKey;
        for (;;) { const nx = (adj.get(k) || []).find(i => !used[i]); if (nx == null) break; used[nx] = true; const [a, b] = edges[nx], fwd = KEY(a) === k, q = fwd ? b : a; pts.push(q); k = KEY(q); }
        return pts; };
      const out = [];
      const ends = [...adj.entries()].filter(([, l]) => l.length !== 2).map(([k]) => k);
      for (const k of ends) for (const i of adj.get(k)) if (!used[i]) { const [a, b] = edges[i], s = KEY(a) === k ? a : b; out.push({ closed: false, pts: walk(s, k) }); }
      edges.forEach(([a], i) => { if (!used[i]) { const pts = walk(a, KEY(a)); const closed = pts.length > 3 && KEY(pts[0]) === KEY(pts[pts.length - 1]); if (closed) pts.pop(); out.push({ closed, pts }); } });
      // scoatem punctele de pe linie dreaptă (noduri inutile)
      out.forEach(p => { const P = p.pts; if (P.length < 3) return; const r = [P[0]];
        for (let i = 1; i < P.length - 1; i++) { const a = r[r.length - 1], b = P[i], c = P[i + 1]; const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(cr) > 1e-4 * (Geo.dist(a, c) || 1) || (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0) r.push(b); }
        r.push(P[P.length - 1]); p.pts = r; });
      repl.push({ objs, layer, paths: keep.concat(out.filter(p => p.pts.length > 1)) });
    }
    if (!repl.length) { LC.toast('Nu am găsit linii suprapuse de aceeași culoare'); return; }
    LC.pushUndo(); const ids = [];
    repl.forEach(r => { S.objects = S.objects.filter(o => !r.objs.includes(o)); const o = LC.addObj({ type: 'vector', layer: r.layer, paths: r.paths }, false); ids.push(o.id); });
    S.sel = ids; LC.refresh();
    LC.toast(`Linii contopite · ${removed.toFixed(1)} mm de linie dublă eliminată (laserul nu mai trece de două ori)`, 5000);
  };
  LC.deleteDuplicates = () => {
    const pool = S.sel.length ? LC.selObjs() : S.objects; const seen = new Set(), dup = []; let paths = 0;
    pool.forEach(o => { const k = o.layer + ':' + geoKey(o); if (seen.has(k)) dup.push(o); else seen.add(k); });
    LC.pushUndo();
    S.objects = S.objects.filter(o => !dup.includes(o));
    S.objects.forEach(o => { if (o.type !== 'vector' || !pool.includes(o)) return; const ks = new Set(); const before = o.paths.length; o.paths = o.paths.filter(p => { const k = p.pts.map(q => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(';'); if (ks.has(k)) return false; ks.add(k); return true; }); paths += before - o.paths.length; });
    S.sel = S.sel.filter(id => S.objects.some(o => o.id === id));
    if (!dup.length && !paths) S.undo.pop(); LC.refresh(); LC.toast(dup.length || paths ? `Șterse: ${dup.length} obiecte duplicate, ${paths} trasee duplicate` : 'Nu am găsit duplicate');
  };
  LC.mirrorAcrossLine = () => {
    const s = needSel(2); if (!s) return;
    const line = s.find(o => o.type === 'vector' && o.paths.length === 1 && !o.paths[0].closed && o.paths[0].pts.length === 2);
    if (!line) return LC.toast('Selectează și o linie dreaptă (2 puncte) – desenată cu unealta Linii – peste care să oglindesc');
    const [P, Q] = line.paths[0].pts, L = Geo.dist(P, Q); if (L < 1e-6) return; const ux = (Q[0] - P[0]) / L, uy = (Q[1] - P[1]) / L;
    const a = 2 * ux * ux - 1, b = 2 * ux * uy, d = 2 * uy * uy - 1;
    const m = { a, b, c: b, d, e: P[0] - a * P[0] - b * P[1], f: P[1] - b * P[0] - d * P[1] };
    LC.pushUndo(); s.filter(o => o !== line).forEach(o => LC.applyM(o, m)); LC.refresh();
  };
  LC.dock = dir => {
    const s = needSel(); if (!s) return; const b = LC.unionBBox(s), m = S.machine, others = S.objects.filter(o => !s.includes(o) && visible(o)).map(o => LC.bbox(o));
    let d = 0;
    if (dir === 'left') { let lim = 0; others.forEach(q => { if (q[2] <= b[0] + 1e-6 && q[3] > b[1] && q[1] < b[3]) lim = Math.max(lim, q[2]); }); d = lim - b[0]; }
    if (dir === 'right') { let lim = m.w; others.forEach(q => { if (q[0] >= b[2] - 1e-6 && q[3] > b[1] && q[1] < b[3]) lim = Math.min(lim, q[0]); }); d = lim - b[2]; }
    if (dir === 'down') { let lim = 0; others.forEach(q => { if (q[3] <= b[1] + 1e-6 && q[2] > b[0] && q[0] < b[2]) lim = Math.max(lim, q[3]); }); d = lim - b[1]; }
    if (dir === 'up') { let lim = m.h; others.forEach(q => { if (q[1] >= b[3] - 1e-6 && q[2] > b[0] && q[0] < b[2]) lim = Math.min(lim, q[1]); }); d = lim - b[3]; }
    LC.transformSel(dir === 'left' || dir === 'right' ? M.tr(d, 0) : M.tr(0, d));
  };
  LC.nest = (gap = 2) => {
    const s = needSel(2); if (!s) return; if (s.some(o => o.locked)) return LC.toast('Selecția conține forme blocate');
    const units = groupUnits(s).map(u => ({ u, b: LC.unionBBox(u) })).sort((a, b) => (b.b[3] - b.b[1]) - (a.b[3] - a.b[1]));
    const m = S.machine; let x = gap, y = gap, rowH = 0, over = false;
    LC.pushUndo();
    for (const it of units) { const w = it.b[2] - it.b[0], h = it.b[3] - it.b[1];
      if (x + w > m.w - gap && x > gap) { x = gap; y += rowH + gap; rowH = 0; }
      if (y + h > m.h) over = true;
      it.u.forEach(o => LC.applyM(o, M.tr(x - it.b[0], y - it.b[1]))); x += w + gap; rowH = Math.max(rowH, h); }
    LC.refresh(); LC.toast(over ? 'Atenție: nu încap toate piesele în zona de lucru' : `${units.length} piese aranjate (spațiu ${gap} mm)`);
  };
  LC.selectInside = () => {
    const s = LC.selObjs(); const host = s.find(o => o.type === 'vector' && o.paths.some(p => p.closed)); if (!host) return LC.toast('Selectează o formă închisă');
    const polys = host.paths.filter(p => p.closed).map(p => p.pts);
    const inside = S.objects.filter(o => o !== host && visible(o) && (() => { const b = LC.bbox(o); const pts = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; return pts.every(q => polys.some(pl => Geo.pointInPoly(q, pl))); })());
    S.sel = [host.id, ...inside.map(o => o.id)]; LC.refresh(); LC.toast(inside.length + ' forme în interior');
  };
  LC.selectSmaller = () => {
    const s = LC.selObjs(); if (s.length !== 1) return LC.toast('Selectează o singură formă de referință'); const b = LC.bbox(s[0]), A = (b[2] - b[0]) * (b[3] - b[1]);
    const sm = S.objects.filter(o => o !== s[0] && visible(o) && (() => { const q = LC.bbox(o); return (q[2] - q[0]) * (q[3] - q[1]) < A; })());
    S.sel = [s[0].id, ...sm.map(o => o.id)]; LC.refresh(); LC.toast(sm.length + ' forme mai mici');
  };
  // rotire / scalare în două puncte: clic = pivot, clic = referință, mișcă, clic = gata (Shift = doar rotire)
  let tpr = null;
  LC.startTwoPoint = () => { const s = needSel(); if (!s) return; if (s.some(o => o.locked)) return LC.toast('Selecția conține forme blocate'); LC.setTool('tpr'); tpr = { step: 0 }; $('stMsg').textContent = 'Rotire/scalare în 2 puncte: clic pe PIVOT'; };
  LC.tprDown = (p, e) => {
    if (!tpr) return;
    if (tpr.step === 0) { tpr.pivot = snapP(p, e); tpr.step = 1; $('stMsg').textContent = 'Clic pe punctul de REFERINȚĂ'; }
    else if (tpr.step === 1) { tpr.ref = snapP(p, e); if (Geo.dist(tpr.ref, tpr.pivot) < 1e-3) return; tpr.step = 2; LC.pushUndo(); tpr.orig = LC.selObjs().map(o => JSON.parse(JSON.stringify(LC.strip(o)))); $('stMsg').textContent = 'Mișcă mouse-ul și dă clic pentru a fixa (Shift = doar rotire, Esc = anulare)'; }
    else { tpr = null; LC.setTool('select'); $('stMsg').textContent = ''; LC.refresh(); }
    LC.draw();
  };
  LC.tprMove = (p, e) => {
    if (!tpr || tpr.step !== 2) return; const t = snapP(p, e), P = tpr.pivot, R = tpr.ref;
    const a = Math.atan2(t[1] - P[1], t[0] - P[0]) - Math.atan2(R[1] - P[1], R[0] - P[0]); const k = e.shiftKey ? 1 : Geo.dist(t, P) / Geo.dist(R, P);
    const m = M.mul(M.tr(P[0], P[1]), M.mul(M.rot(a * 180 / Math.PI), M.mul(M.sc(k, k), M.tr(-P[0], -P[1]))));
    LC.selObjs().forEach((o, i) => { Object.assign(o, JSON.parse(JSON.stringify(tpr.orig[i]))); LC.applyM(o, m); });
    tpr.cur = t; $('stMsg').textContent = `Rotire ${(a * 180 / Math.PI).toFixed(1)}° · scară ${(k * 100).toFixed(1)}%`; LC.draw();
  };
  LC.tprCancel = () => { if (!tpr) return false; if (tpr.step === 2) { LC.selObjs().forEach((o, i) => Object.assign(o, JSON.parse(JSON.stringify(tpr.orig[i])))); S.undo.pop(); } tpr = null; LC.setTool('select'); $('stMsg').textContent = ''; LC.refresh(); return true; };
  LC.tprState = () => tpr;

  // ---------------- utilitare UI ----------------
  LC.toast = (msg, ms = 2800) => { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(LC.toast.t); LC.toast.t = setTimeout(() => t.classList.add('hidden'), ms); };
  LC.clearPreview = () => { if (S.preview) { S.preview = null; $('previewBar').classList.add('hidden'); LC.draw(); } };
  LC.refresh = () => { LC.invalidateSnap(); LC.ui && LC.ui.refresh(); LC.draw(); };
})();
