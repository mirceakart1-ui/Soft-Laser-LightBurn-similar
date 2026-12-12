// Import SVG, DXF și imagini
'use strict';
const Importers = (() => {
  const PX2MM = 25.4 / 96;

  function applyM(m, p) { return [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f]; }

  function importSVG(text) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg') throw new Error('Fișier SVG invalid');
    // atașăm temporar în pagină ca browserul să calculeze transformările
    const holder = document.createElement('div');
    holder.style.cssText = 'position:absolute;left:-99999px;top:0;';
    const node = document.importNode(svg, true);
    holder.appendChild(node); document.body.appendChild(holder);
    const paths = [];
    try {
      const els = node.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon');
      let ei = 0;
      for (const el of els) {
      ei++;
        if (el.closest('defs,clipPath,mask,symbol,marker,pattern')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const col = (v) => v && v !== 'none' && !v.startsWith('url') && !/rgba\(.*,\s*0\)$/.test(v) ? v : null;
        const color = col(cs.stroke) || col(cs.fill) || 'rgb(0, 0, 0)';
        const m = el.getCTM(); if (!m) continue;
        const unit = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * PX2MM || PX2MM;
        let sub = [];
        const tag = el.nodeName.toLowerCase();
        const n = a => parseFloat(el.getAttribute(a)) || 0;
        if (tag === 'path') sub = Geo.parsePathD(el.getAttribute('d') || '', unit);
        else if (tag === 'rect') {
          const x = n('x'), y = n('y'), w = n('width'), h = n('height');
          let rx = n('rx') || n('ry');
          if (w > 0 && h > 0) {
            if (rx > 0) sub = Geo.rectPaths(x, y, w, h, rx);
            else sub = [{ closed: true, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] }];
          }
        } else if (tag === 'circle') { if (n('r') > 0) sub = [Geo.ellipsePath(n('cx'), n('cy'), n('r'), n('r'))]; }
        else if (tag === 'ellipse') { if (n('rx') > 0 && n('ry') > 0) sub = [Geo.ellipsePath(n('cx'), n('cy'), n('rx'), n('ry'))]; }
        else if (tag === 'line') sub = [{ closed: false, pts: [[n('x1'), n('y1')], [n('x2'), n('y2')]] }];
        else if (tag === 'polyline' || tag === 'polygon') {
          const v = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(parseFloat);
          const pts = []; for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
          sub = [{ closed: tag === 'polygon', pts }];
        }
        const mm = Geo.M.mul(Geo.M.sc(PX2MM, PX2MM), { a: m.a, b: m.b, c: m.c, d: m.d, e: m.e, f: m.f });
        for (const s of Geo.xfPaths(sub, mm)) paths.push(Object.assign(s, { c: color, e: ei }));
      }
    } finally { holder.remove(); }
    if (!paths.length) throw new Error('Nu am găsit contururi în SVG (textul trebuie transformat în contur: Inkscape → Path → Object to Path)');
    return Geo.clean(Geo.flipYPaths(paths));
  }

  // ---- DXF (LINE, LWPOLYLINE, POLYLINE, CIRCLE, ARC, ELLIPSE, SPLINE) ----
  function importDXF(text) {
    const lines = text.split(/\r?\n/);
    const pairs = [];
    for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([parseInt(lines[i].trim(), 10), lines[i + 1].trim()]);
    let i = 0; while (i < pairs.length && !(pairs[i][0] === 2 && pairs[i][1] === 'ENTITIES')) i++;
    const ents = []; let cur = null;
    for (; i < pairs.length; i++) {
      const [c, v] = pairs[i];
      if (c === 0) { if (cur) ents.push(cur); if (v === 'ENDSEC') { cur = null; break; } cur = { type: v, g: [] }; }
      else if (cur) cur.g.push([c, v]);
    }
    if (cur) ents.push(cur);
    const paths = [];
    const get = (e, code) => { const f = e.g.find(p => p[0] === code); return f ? parseFloat(f[1]) : 0; };
    const arcPts = (cx, cy, r, a0, a1) => {
      if (a1 < a0) a1 += 360;
      const n = Math.max(8, Math.ceil((a1 - a0) / 360 * Math.max(24, r * 6)));
      const pts = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return pts;
    };
    const bulgeSeg = (p0, p1, b, out) => {
      if (!b) { out.push(p1); return; }
      const th = 4 * Math.atan(b), d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (d < 1e-9) return;
      const r = d / (2 * Math.sin(th / 2));
      const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
      const h = Math.sqrt(Math.max(0, r * r - d * d / 4)) * (Math.abs(th) > Math.PI ? -1 : 1) * Math.sign(b);
      const ux = -(p1[1] - p0[1]) / d, uy = (p1[0] - p0[0]) / d;
      const cx = mx + ux * h, cy = my + uy * h;
      const a0 = Math.atan2(p0[1] - cy, p0[0] - cx);
      const n = Math.max(4, Math.ceil(Math.abs(th) * Math.abs(r) * 3));
      for (let k = 1; k <= n; k++) { const a = a0 + th * k / n; out.push([cx + Math.abs(r) * Math.cos(a), cy + Math.abs(r) * Math.sin(a)]); }
    };
    const ACI = { 1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#0000ff', 6: '#ff00ff', 7: '#000000', 8: '#808080', 9: '#c0c0c0' };
    for (let k = 0; k < ents.length; k++) {
      const e = ents[k]; const n0 = paths.length;
      const tc = e.g.find(p => p[0] === 420), ac = e.g.find(p => p[0] === 62);
      const ecol = tc ? '#' + (+tc[1]).toString(16).padStart(6, '0') : ac && ACI[Math.abs(+ac[1])] ? ACI[Math.abs(+ac[1])] : '#000000';
      e.__col = ecol; e.__n0 = n0;
      if (e.type === 'LINE') paths.push({ closed: false, pts: [[get(e, 10), get(e, 20)], [get(e, 11), get(e, 21)]] });
      else if (e.type === 'CIRCLE') paths.push({ closed: true, pts: Geo.ellipsePts(get(e, 10), get(e, 20), get(e, 40), get(e, 40), Math.max(24, Math.min(240, Math.ceil(get(e, 40) * 6)))) });
      else if (e.type === 'ARC') paths.push({ closed: false, pts: arcPts(get(e, 10), get(e, 20), get(e, 40), get(e, 50), get(e, 51)) });
      else if (e.type === 'LWPOLYLINE') {
        const closed = (get(e, 70) & 1) === 1; const vs = [];
        for (const [c, v] of e.g) { if (c === 10) vs.push({ x: parseFloat(v), y: 0, b: 0 }); else if (c === 20 && vs.length) vs[vs.length - 1].y = parseFloat(v); else if (c === 42 && vs.length) vs[vs.length - 1].b = parseFloat(v); }
        if (vs.length < 2) continue;
        const pts = [[vs[0].x, vs[0].y]];
        for (let j = 1; j < vs.length; j++) bulgeSeg([vs[j - 1].x, vs[j - 1].y], [vs[j].x, vs[j].y], vs[j - 1].b, pts);
        if (closed) bulgeSeg([vs[vs.length - 1].x, vs[vs.length - 1].y], [vs[0].x, vs[0].y], vs[vs.length - 1].b, pts);
        paths.push({ closed, pts });
      } else if (e.type === 'POLYLINE') {
        const closed = (get(e, 70) & 1) === 1; const vs = [];
        while (k + 1 < ents.length && ents[k + 1].type === 'VERTEX') { k++; vs.push({ x: get(ents[k], 10), y: get(ents[k], 20), b: get(ents[k], 42) }); }
        if (vs.length < 2) continue;
        const pts = [[vs[0].x, vs[0].y]];
        for (let j = 1; j < vs.length; j++) bulgeSeg([vs[j - 1].x, vs[j - 1].y], [vs[j].x, vs[j].y], vs[j - 1].b, pts);
        if (closed) bulgeSeg([vs[vs.length - 1].x, vs[vs.length - 1].y], [vs[0].x, vs[0].y], vs[vs.length - 1].b, pts);
        paths.push({ closed, pts });
      } else if (e.type === 'ELLIPSE') {
        const cx = get(e, 10), cy = get(e, 20), mx = get(e, 11), my = get(e, 21), ratio = get(e, 40) || 1;
        let t0 = get(e, 41), t1 = e.g.some(p => p[0] === 42) ? get(e, 42) : Math.PI * 2; if (t1 <= t0) t1 += Math.PI * 2;
        const R = Math.hypot(mx, my), ang = Math.atan2(my, mx), n = 96, pts = [];
        for (let j = 0; j <= n; j++) { const t = t0 + (t1 - t0) * j / n; const x = R * Math.cos(t), y = R * ratio * Math.sin(t); pts.push([cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]); }
        paths.push({ closed: Math.abs(t1 - t0 - Math.PI * 2) < 1e-6, pts });
      } else if (e.type === 'SPLINE') {
        // folosim punctele de potrivire dacă există, altfel poligonul de control (aproximare)
        const fit = [], ctl = [];
        for (let j = 0; j < e.g.length; j++) {
          const [c, v] = e.g[j];
          if (c === 11) fit.push([parseFloat(v), 0]); else if (c === 21 && fit.length) fit[fit.length - 1][1] = parseFloat(v);
          if (c === 10) ctl.push([parseFloat(v), 0]); else if (c === 20 && ctl.length) ctl[ctl.length - 1][1] = parseFloat(v);
        }
        const pts = fit.length > 1 ? fit : ctl;
        if (pts.length > 1) paths.push({ closed: (get(e, 70) & 1) === 1, pts });
      }
    }
    // atașăm culoarea fiecărei entități la traseele create din ea
    for (let k = 0; k < ents.length; k++) { const e = ents[k]; if (e.__n0 === undefined) continue; let n1 = paths.length; for (let j = k + 1; j < ents.length; j++) if (ents[j].__n0 !== undefined) { n1 = ents[j].__n0; break; } for (let q = e.__n0; q < n1; q++) { paths[q].c = e.__col; paths[q].e = k; } }
    if (!paths.length) throw new Error('Nu am găsit entități suportate în DXF');
    return Geo.clean(paths);
  }

  function loadImage(src) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Imagine invalidă')); im.src = src; });
  }
  function fileToDataURL(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  }
  function fileToText(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); });
  }

  return { importSVG, importDXF, loadImage, fileToDataURL, fileToText };
})();
