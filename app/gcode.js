// Procesare imagini + generator G-code GRBL (mod laser $32=1, putere dinamică M4)
'use strict';
const ImgProc = (() => {
  // Desenează imaginea obiectului (rotită / oglindită) într-o pânză aliniată la cutia ei în lume
  function render(img, o, pxPerMm, bbox) {
    const W = Math.max(1, Math.round((bbox[2] - bbox[0]) * pxPerMm)), H = Math.max(1, Math.round((bbox[3] - bbox[1]) * pxPerMm));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    ctx.translate((o.cx - bbox[0]) * pxPerMm, (bbox[3] - o.cy) * pxPerMm);
    ctx.rotate(-(o.rot || 0) * Math.PI / 180);
    ctx.scale(o.flipX ? -1 : 1, o.flipY ? -1 : 1);
    ctx.drawImage(img, -o.w * pxPerMm / 2, -o.h * pxPerMm / 2, o.w * pxPerMm, o.h * pxPerMm);
    const d = ctx.getImageData(0, 0, W, H).data, g = new Float32Array(W * H);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
    return { g, w: W, h: H };
  }
  function adjust(g, adj = {}, negative) {
    const ct = 1 + (adj.contrast || 0) / 100, br = (adj.brightness || 0) * 1.28, gm = adj.gamma || 1;
    for (let i = 0; i < g.length; i++) {
      let v = g[i];
      if (gm !== 1) v = 255 * Math.pow(v / 255, 1 / gm);
      v = (v - 128) * ct + 128 + br;
      if (negative) v = 255 - v;
      g[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return g;
  }
  const KERNELS = {
    floyd: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]], fdiv: 16,
    atkinson: [[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]],
    jarvis: [[1, 0, 7], [2, 0, 5], [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3], [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1]],
    stucki: [[1, 0, 8], [2, 0, 4], [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2], [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1]],
    sierra: [[1, 0, 5], [2, 0, 3], [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2], [-1, 2, 2], [0, 2, 3], [1, 2, 2]],
  };
  const DIVS = { floyd: 16, atkinson: 8, jarvis: 48, stucki: 42, sierra: 32 };
  const BAYER = (() => { const m = [[0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22], [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21]]; return m; })();
  // întoarce Uint8 0..255 (0 = negru = putere maximă)
  function dither(g, w, h, mode, threshold = 128) {
    const out = new Uint8ClampedArray(w * h);
    if (mode === 'gray' || mode === 'pass') { for (let i = 0; i < g.length; i++) out[i] = g[i]; return out; }
    if (mode === 'threshold') { for (let i = 0; i < g.length; i++) out[i] = g[i] < threshold ? 0 : 255; return out; }
    if (mode === 'ordered') { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; out[i] = g[i] < (BAYER[y & 7][x & 7] + 0.5) * 4 ? 0 : 255; } return out; }
    const K = KERNELS[mode] || KERNELS.floyd, D = DIVS[mode] || 16;
    const buf = Float32Array.from(g);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, o = buf[i] < 128 ? 0 : 255, e = buf[i] - o; out[i] = o;
      for (const [dx, dy, wt] of K) { const xx = x + dx, yy = y + dy; if (xx >= 0 && xx < w && yy < h) buf[yy * w + xx] += e * wt / D; }
    }
    return out;
  }
  function toCanvas(data, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); const id = ctx.createImageData(w, h);
    for (let i = 0; i < data.length; i++) { const v = data[i]; id.data[i * 4] = v; id.data[i * 4 + 1] = v; id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = v > 250 ? 0 : 255; }
    ctx.putImageData(id, 0, 0); return c;
  }
  return { render, adjust, dither, toCanvas };
})();

const GCode = (() => {
  const f3 = v => { const r = Math.round(v * 1000) / 1000; return (Object.is(r, -0) ? 0 : r).toString(); };
  const { M } = Geo;

  function imageBBox(o) {
    const m = M.rot(o.rot || 0, o.cx, o.cy);
    const c = [[o.cx - o.w / 2, o.cy - o.h / 2], [o.cx + o.w / 2, o.cy - o.h / 2], [o.cx + o.w / 2, o.cy + o.h / 2], [o.cx - o.w / 2, o.cy + o.h / 2]].map(p => M.ap(m, p));
    return [Math.min(...c.map(p => p[0])), Math.min(...c.map(p => p[1])), Math.max(...c.map(p => p[0])), Math.max(...c.map(p => p[1]))];
  }

  function rowIntervals(sets, y) {
    const all = [];
    for (const paths of sets) {
      const xs = [];
      for (const p of paths) { const pts = p.pts, n = pts.length;
        for (let i = 0, j = n - 1; i < n; j = i++) { const a = pts[j], b = pts[i]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) all.push([xs[i], xs[i + 1]]);
    }
    all.sort((a, b) => a[0] - b[0]);
    const m = [];
    for (const iv of all) { if (m.length && iv[0] <= m[m.length - 1][1]) m[m.length - 1][1] = Math.max(m[m.length - 1][1], iv[1]); else m.push(iv.slice()); }
    return m.filter(iv => iv[1] - iv[0] > 0.005);
  }

  // Ordonare trasee: interioare întâi, cel mai apropiat vecin, punct de start optim
  function orderPaths(paths, start, opt) {
    const closed = [], open = [];
    paths.forEach(p => (p.closed && p.pts.length > 2 ? closed : open).push(p));
    const info = closed.map(p => ({ p, b: Geo.bboxPaths([p]), depth: 0 }));
    if (opt.innerFirst && info.length < 4000) {
      for (const a of info) for (const c of info) {
        if (a === c) continue;
        if (a.b[0] >= c.b[0] && a.b[2] <= c.b[2] && a.b[1] >= c.b[1] && a.b[3] <= c.b[3] && Geo.pointInPoly(a.p.pts[0], c.p.pts)) a.depth++;
      }
    }
    const groups = new Map();
    info.forEach(i => { const k = opt.innerFirst ? i.depth : 0; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i.p); });
    const levels = [...groups.keys()].sort((a, b) => b - a);
    let pos = start.slice(); const out = [];
    const nearest = list => {
      const rest = list.slice();
      while (rest.length) {
        let bi = 0, bd = Infinity, bs = 0, rev = false;
        if (opt.nearest) rest.forEach((p, i) => {
          if (p.closed) {
            if (opt.bestStart) p.pts.forEach((q, k) => { const d = (q[0] - pos[0]) ** 2 + (q[1] - pos[1]) ** 2; if (d < bd) { bd = d; bi = i; bs = k; rev = false; } });
            else { const q = p.pts[0], d = (q[0] - pos[0]) ** 2 + (q[1] - pos[1]) ** 2; if (d < bd) { bd = d; bi = i; bs = 0; } }
          } else {
            const a = p.pts[0], b = p.pts[p.pts.length - 1];
            const da = (a[0] - pos[0]) ** 2 + (a[1] - pos[1]) ** 2, db = (b[0] - pos[0]) ** 2 + (b[1] - pos[1]) ** 2;
            if (da < bd) { bd = da; bi = i; rev = false; bs = 0; } if (db < bd) { bd = db; bi = i; rev = true; bs = 0; }
          }
        });
        const p = rest.splice(bi, 1)[0]; let pts = p.pts;
        if (p.closed && bs) pts = pts.slice(bs).concat(pts.slice(0, bs));
        if (rev) pts = pts.slice().reverse();
        out.push({ closed: p.closed, pts }); const e = p.closed ? pts[0] : pts[pts.length - 1]; pos = e;
      }
    };
    nearest(open);
    levels.forEach(l => nearest(groups.get(l)));
    return out;
  }

  function generate(project, opts = {}) {
    const { machine, layers, objects, images } = project;
    const opt = Object.assign({ innerFirst: true, nearest: true, bestStart: true, returnHome: true }, project.optimize || {});
    const ox = opts.offsetX || 0, oy = opts.offsetY || 0;
    const ys = machine.rotary && machine.rotary.on ? (machine.rotary.mmPerRot / (Math.PI * machine.rotary.diameter)) : 1;
    const sMax = machine.sMax || 1000, rapid = machine.rapid || 6000;
    const L = [], moves = []; let cx = null, cy = null, lastF = null, lastS = null, time = 0, cutLen = 0;
    const out = (x, y) => [x + ox, (y + oy) * ys];
    L.push('; Generat de BurnCraft Studio', '; ' + new Date().toLocaleString('ro-RO'), 'G21', 'G90', 'M5');
    if (machine.startGcode) L.push(...machine.startGcode.split('\n').filter(s => s.trim()));
    const clampOn = opts.clamp && !(machine.rotary && machine.rotary.on);
    const clamp = (x, y) => clampOn ? [Math.max(0, Math.min(machine.w, x)), Math.max(0, Math.min(machine.h, y))] : [x, y];
    const G0 = (x, y) => {
      [x, y] = clamp(...out(x, y));
      if (cx !== null && Math.abs(x - cx) < 1e-4 && Math.abs(y - cy) < 1e-4) return;
      L.push('G0 X' + f3(x) + ' Y' + f3(y));
      if (cx !== null) { moves.push([cx, cy, x, y, -1]); time += Math.hypot(x - cx, y - cy) / rapid * 60; }
      cx = x; cy = y;
    };
    const G1 = (x, y, s, f) => {
      [x, y] = out(x, y); if (!s) [x, y] = clamp(x, y);
      let l = 'G1';
      if (cx === null || Math.abs(x - cx) > 1e-4) l += ' X' + f3(x);
      if (cy === null || Math.abs(y - cy) > 1e-4) l += ' Y' + f3(y);
      const moved = l !== 'G1';
      if (s !== lastS) { l += ' S' + s; lastS = s; }
      if (f !== lastF) { l += ' F' + f; lastF = f; }
      if (l === 'G1') return;
      if (!moved && !/S|F/.test(l)) return;
      L.push(l);
      if (moved && cx !== null) { const d = Math.hypot(x - cx, y - cy); moves.push([cx, cy, x, y, s / sMax]); time += d / f * 60; if (s > 0) cutLen += d; }
      cx = x; cy = y;
    };
    const pctS = p => Math.round(Math.max(0, Math.min(100, p)) / 100 * sMax * Math.min(1, (machine.powerCap ?? 100) / 100));
    const curPos = () => cx === null ? [0, 0] : [cx - ox, cy / ys - oy];

    function emitPolylines(list, F, S, layer) {
      const ordered = orderPaths(list, curPos(), opt);
      for (const p of ordered) {
        let pieces = [{ on: true, pts: p.closed ? p.pts.concat([p.pts[0]]) : p.pts }];
        const Lt = Geo.pathLength(p.pts, p.closed);
        if (layer.tabs && p.closed && layer.tabCount > 0 && Lt > layer.tabCount * layer.tabWidth * 2) {
          const n = layer.tabCount, w = layer.tabWidth;
          const centers = []; for (let k = 0; k < n; k++) centers.push((k + 0.5) * Lt / n);
          const isOn = d => !centers.some(c => Math.abs(d - c) < w / 2);
          const breaks = (a, b) => centers.flatMap(c => [c - w / 2, c + w / 2]).filter(d => d > a && d < b).sort((x, y) => x - y);
          pieces = Geo.splitByPattern(p.pts, true, isOn, breaks);
        }
        if (layer.perf && layer.perfOn > 0 && layer.perfOff > 0) {
          const per = layer.perfOn + layer.perfOff, np = [];
          let base = 0;
          for (const pc of pieces) {
            const len = Geo.pathLength(pc.pts, false);
            if (pc.on) {
              const b0 = base;
              const isOn = d => ((d + b0) % per) < layer.perfOn;
              const breaks = (a, b) => { const r = []; for (let k = Math.floor((a + b0) / per); k * per - b0 < b; k++) [k * per - b0, k * per + layer.perfOn - b0].forEach(d => { if (d > a && d < b) r.push(d); }); return r.sort((x, y) => x - y); };
              np.push(...Geo.splitByPattern(pc.pts, false, isOn, breaks));
            } else np.push(pc);
            base += len;
          }
          pieces = np;
        }
        G0(pieces[0].pts[0][0], pieces[0].pts[0][1]);
        for (const pc of pieces) for (let i = 1; i < pc.pts.length; i++) G1(pc.pts[i][0], pc.pts[i][1], pc.on ? S : 0, F);
      }
    }

    function emitFill(sets, F, S, layer, angle) {
      const step = Math.max(0.02, layer.interval || 0.1), os = layer.overscan || 0;
      const back = M.rot(angle), fwd = M.rot(-angle);
      const rs = sets.map(paths => Geo.xfPaths(paths, fwd));
      const b = Geo.bboxPaths(rs.flat()); if (!b) return;
      let dir = 1;
      for (let y = b[3] - step / 2; y > b[1]; y -= step) {
        let ivs = rowIntervals(rs, y); if (!ivs.length) continue;
        if (dir < 0) ivs = ivs.map(iv => [iv[1], iv[0]]).reverse();
        const P = x => M.ap(back, [x, y]);
        let p = P(ivs[0][0] - os * dir); G0(p[0], p[1]);
        if (os) { p = P(ivs[0][0]); G1(p[0], p[1], 0, F); }
        ivs.forEach((iv, k) => { if (k) { p = P(iv[0]); G1(p[0], p[1], 0, F); } p = P(iv[1]); G1(p[0], p[1], S, F); });
        if (os) { p = P(ivs[ivs.length - 1][1] + os * dir); G1(p[0], p[1], 0, F); }
        if (layer.bidir !== false) dir = -dir;
      }
    }

    function emitImage(o, F, layer) {
      const img = images.get(o.imgId); if (!img) return;
      const pxmm = (layer.dpi || 254) / 25.4, bb = imageBBox(o);
      const r = ImgProc.render(img, o, pxmm, bb);
      ImgProc.adjust(r.g, o.adj, layer.negative);
      const data = ImgProc.dither(r.g, r.w, r.h, layer.passThrough ? 'pass' : (layer.dither || 'floyd'), o.adj && o.adj.threshold);
      const px = (bb[2] - bb[0]) / r.w, py = (bb[3] - bb[1]) / r.h, os = layer.overscan || 0;
      const maxS = pctS(layer.power), minS = pctS(layer.minPower || 0);
      let dir = 1;
      for (let rr = 0; rr < r.h; rr++) {
        const y = bb[3] - (rr + 0.5) * py, row = data.subarray(rr * r.w, (rr + 1) * r.w);
        let first = -1, last = -1;
        for (let c = 0; c < r.w; c++) if (row[c] < 250) { if (first < 0) first = c; last = c; }
        if (first < 0) continue;
        const sv = c => { const v = row[c]; if (v >= 250) return 0; return Math.round(minS + (maxS - minS) * (1 - v / 255)); };
        const X = c => bb[0] + c * px;
        if (dir > 0) {
          G0(X(first) - os, y); if (os) G1(X(first), y, 0, F);
          let c = first; while (c <= last) { const s = sv(c); let e = c; while (e + 1 <= last && sv(e + 1) === s) e++; G1(X(e + 1), y, s, F); c = e + 1; }
          if (os) G1(X(last + 1) + os, y, 0, F);
        } else {
          G0(X(last + 1) + os, y); if (os) G1(X(last + 1), y, 0, F);
          let c = last; while (c >= first) { const s = sv(c); let e = c; while (e - 1 >= first && sv(e - 1) === s) e--; G1(X(e), y, s, F); c = e - 1; }
          if (os) G1(X(first) - os, y, 0, F);
        }
        if (layer.bidir !== false) dir = -dir;
      }
    }

    for (const layer of layers) {
      if (!layer.output) continue;
      const objs = objects.filter(o => o.layer === layer.id); if (!objs.length) continue;
      const F = Math.round(layer.speed), S = pctS(layer.power), passes = Math.max(1, layer.passes | 0);
      const vec = objs.filter(o => o.type === 'vector'), imgs = objs.filter(o => o.type === 'image');
      L.push(`; ---- Strat ${layer.id} ${layer.name}: ${layer.mode}, ${F} mm/min, ${layer.power}%, ${passes}x`);
      if (layer.air) L.push('M8');
      L.push('M4 S0'); lastS = 0;
      for (let pass = 0; pass < passes; pass++) {
        if (passes > 1) L.push('; trecerea ' + (pass + 1));
        if (machine.zEnabled && (layer.zOffset || layer.zStep)) L.push('G0 Z' + f3((layer.zOffset || 0) - pass * (layer.zStep || 0)));
        const mode = layer.mode;
        if (vec.length && (mode === 'fill' || mode === 'fillline' || mode === 'image')) {
          const sets = vec.map(o => o.paths.filter(p => p.closed && p.pts.length > 2)).filter(s => s.length);
          const groups = layer.fillIndiv ? sets.map(s => [s]) : [sets];
          for (const g of groups) { emitFill(g, F, S, layer, layer.angle || 0); if (layer.crosshatch) emitFill(g, F, S, layer, (layer.angle || 0) + 90); }
        }
        if (vec.length && mode === 'offset') {
          const rings = [], step = Math.max(0.02, layer.interval || 0.1);
          for (const o of vec) {
            let d = -step / 2, cur = Geo.offset(o.paths, d), guard = 0;
            while (cur.length && guard++ < 5000) { rings.push(...cur); d -= step; cur = Geo.offset(o.paths, d); }
          }
          emitPolylines(rings, F, S, layer);
        }
        if (vec.length && (mode === 'line' || mode === 'fillline')) {
          let list = [];
          for (const o of vec) {
            if (layer.kerf && mode === 'line') { list.push(...Geo.offset(o.paths, layer.kerf, 'round')); list.push(...o.paths.filter(p => !p.closed)); }
            else list.push(...o.paths);
          }
          const lineLayer = mode === 'fillline' ? Object.assign({}, layer, { tabs: false, perf: false }) : layer;
          emitPolylines(list, F, S, lineLayer);
        }
        for (const o of imgs) emitImage(o, F, layer);
      }
      L.push('M5'); if (layer.air) L.push('M9');
    }
    if (machine.endGcode) L.push(...machine.endGcode.split('\n').filter(s => s.trim()));
    L.push('M5');
    if (opt.returnHome) L.push('G0 X' + f3(opts.homeX ?? 0) + ' Y' + f3(opts.homeY ?? 0));
    L.push('; sfârșit');
    return { lines: L, moves, time: time * 1.12, cutLen };
  }

  // G-code -> mișcări (pentru previzualizarea fișierelor încărcate)
  function parse(text, sMax = 1000) {
    const moves = []; let x = 0, y = 0, s = 0, f = 1000, mode = 0, abs = true, laser = false, time = 0;
    for (let line of text.split(/\r?\n/)) {
      line = line.replace(/;.*$|\(.*?\)/g, '').toUpperCase(); if (!line.trim()) continue;
      const w = {}; line.replace(/([A-Z])\s*([-+]?\d*\.?\d+)/g, (_, k, v) => { if (k === 'G' || k === 'M') (w[k] = w[k] || []).push(+v); else w[k] = +v; });
      (w.G || []).forEach(g => { if (g === 0 || g === 1 || g === 2 || g === 3) mode = g > 1 ? 1 : g; if (g === 90) abs = true; if (g === 91) abs = false; });
      (w.M || []).forEach(m => { if (m === 3 || m === 4) laser = true; if (m === 5) laser = false; });
      if (w.S !== undefined) s = w.S; if (w.F !== undefined) f = w.F;
      if (w.X === undefined && w.Y === undefined) continue;
      const nx = w.X === undefined ? x : abs ? w.X : x + w.X, ny = w.Y === undefined ? y : abs ? w.Y : y + w.Y;
      const d = Math.hypot(nx - x, ny - y);
      moves.push([x, y, nx, ny, mode === 0 ? -1 : laser ? s / sMax : 0]);
      time += mode === 0 ? d / 6000 * 60 : d / f * 60; x = nx; y = ny;
    }
    return { moves, time };
  }

  function fmtTime(sec) { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + 'h ' : '') + (h || m ? m + 'min ' : '') + s + 's'; }
  return { generate, parse, fmtTime, imageBBox, orderPaths };
})();
