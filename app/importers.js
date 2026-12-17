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

  // ---- DXF (LINE, LWPOLYLINE, POLYLINE, CIRCLE, ARC, ELLIPSE, SPLINE, POINT, SOLID, INSERT/blocuri) ----
  // Păstrează fiecare linie ca obiect separat, straturile (layer-ele) din DXF cu numele și culoarea lor și dimensiunile reale.
  function importDXF(text) {
    const lines = text.split(/\r?\n/);
    const pairs = [];
    for (let i = 0; i + 1 < lines.length; i += 2) pairs.push([parseInt(lines[i].trim(), 10), lines[i + 1].trim()]);
    // secțiunile fișierului
    const sections = {};
    for (let i = 0; i < pairs.length; i++) {
      if (pairs[i][0] === 0 && pairs[i][1] === 'SECTION' && pairs[i + 1] && pairs[i + 1][0] === 2) {
        const name = pairs[i + 1][1]; let j = i + 2; const body = [];
        while (j < pairs.length && !(pairs[j][0] === 0 && pairs[j][1] === 'ENDSEC')) body.push(pairs[j++]);
        sections[name] = body; i = j;
      }
    }
    const toEnts = body => { const ents = []; let cur = null; for (const [c, v] of body || []) { if (c === 0) { if (cur) ents.push(cur); cur = { type: v, g: [] }; } else if (cur) cur.g.push([c, v]); } if (cur) ents.push(cur); return ents; };
    const get = (e, code, def = 0) => { const f = e.g.find(p => p[0] === code); return f ? parseFloat(f[1]) : def; };
    const gets = (e, code, def = '') => { const f = e.g.find(p => p[0] === code); return f ? f[1] : def; };
    // unități ($INSUNITS): 1 inch, 2 picioare, 4 mm, 5 cm, 6 m; 0 = nedefinit (considerăm mm)
    let unit = 1; { const h = sections.HEADER || []; for (let i = 0; i < h.length; i++) if (h[i][0] === 9 && h[i][1] === '$INSUNITS' && h[i + 1]) { unit = { 1: 25.4, 2: 304.8, 4: 1, 5: 10, 6: 1000, 8: 0.0000254, 9: 0.0254, 10: 914.4, 14: 100 }[parseInt(h[i + 1][1], 10)] || 1; } }
    const ACI = { 1: '#ff0000', 2: '#ffff00', 3: '#00ff00', 4: '#00ffff', 5: '#0000ff', 6: '#ff00ff', 7: '#000000', 8: '#808080', 9: '#c0c0c0', 10: '#ff0000', 30: '#ff7f00', 40: '#ffbf00', 50: '#ffff00', 90: '#00ff00', 130: '#00ffff', 150: '#0080ff', 170: '#0000ff', 210: '#ff00ff', 250: '#333333', 251: '#505050', 252: '#696969', 253: '#828282', 254: '#bebebe', 255: '#ffffff' };
    const hsl2hex = h => { const f = n => { const k = (n + h / 30) % 12, a = 0.5 * Math.min(0.5, 0.5); const v = 0.5 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
    const aci = n => ACI[n] || (n >= 10 && n < 250 ? hsl2hex(((Math.floor(n / 10) - 1) * 15) % 360) : '#000000');
    // tabelul de straturi: nume, culoare, oprit / înghețat
    const layerInfo = {};
    toEnts(sections.TABLES).filter(e => e.type === 'LAYER').forEach(e => { const name = gets(e, 2, '0'), col = get(e, 62, 7), tc = e.g.find(p => p[0] === 420);
      layerInfo[name] = { color: tc ? '#' + (+tc[1]).toString(16).padStart(6, '0') : aci(Math.abs(col)), off: col < 0 || (get(e, 70) & 1) === 1 }; });
    // blocuri (folosite de INSERT)
    const blocks = {}; { let cur = null; for (const e of toEnts(sections.BLOCKS)) { if (e.type === 'BLOCK') { cur = { name: gets(e, 2), bx: get(e, 10), by: get(e, 20), ents: [] }; blocks[cur.name] = cur; } else if (e.type === 'ENDBLK') cur = null; else if (cur) cur.ents.push(e); } }
    const arcPts = (cx, cy, r, a0, a1) => { if (a1 < a0) a1 += 360; const n = Math.max(8, Math.ceil((a1 - a0) / 360 * Math.max(24, r * 6))); const pts = []; for (let k = 0; k <= n; k++) { const a = (a0 + (a1 - a0) * k / n) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return pts; };
    const bulgeSeg = (p0, p1, b, out) => {
      if (!b) { out.push(p1); return; }
      const th = 4 * Math.atan(b), d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (d < 1e-9) return;
      const r = d / (2 * Math.sin(th / 2)), mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
      const h = Math.sqrt(Math.max(0, r * r - d * d / 4)) * (Math.abs(th) > Math.PI ? -1 : 1) * Math.sign(b);
      const ux = -(p1[1] - p0[1]) / d, uy = (p1[0] - p0[0]) / d, cx = mx + ux * h, cy = my + uy * h, a0 = Math.atan2(p0[1] - cy, p0[0] - cx);
      const n = Math.max(4, Math.ceil(Math.abs(th) * Math.abs(r) * 3));
      for (let k = 1; k <= n; k++) { const a = a0 + th * k / n; out.push([cx + Math.abs(r) * Math.cos(a), cy + Math.abs(r) * Math.sin(a)]); }
    };
    const paths = []; let eid = 0, skippedOff = 0, skippedText = 0;
    const xfPt = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
    const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    function walk(ents, m, parentLayer, parentCol, depth, groupId) {
      for (let k = 0; k < ents.length; k++) {
        const e = ents[k];
        let ln = gets(e, 8, '0'); if (ln === '0' && parentLayer) ln = parentLayer;   // entitățile din bloc de pe stratul 0 iau stratul blocului
        const L = layerInfo[ln] || { color: '#000000', off: false };
        if (L.off) { skippedOff++; if (e.type === 'POLYLINE') while (k + 1 < ents.length && ents[k + 1].type !== 'SEQEND') k++; continue; }
        const tc = e.g.find(p => p[0] === 420), ac = e.g.find(p => p[0] === 62);
        let col = tc ? '#' + (+tc[1]).toString(16).padStart(6, '0') : ac && +ac[1] !== 256 && +ac[1] !== 0 ? aci(Math.abs(+ac[1])) : (ac && +ac[1] === 0 && parentCol) ? parentCol : L.color;
        const id = groupId != null ? groupId : eid++;
        const push = (closed, pts) => { if (pts.length < 1) return; paths.push({ closed, pts: pts.map(p => { const q = xfPt(m, p); return [q[0] * unit, q[1] * unit]; }), c: col, e: id, ln }); };
        if (e.type === 'LINE') push(false, [[get(e, 10), get(e, 20)], [get(e, 11), get(e, 21)]]);
        else if (e.type === 'CIRCLE') push(true, Geo.ellipsePts(get(e, 10), get(e, 20), get(e, 40), get(e, 40), Math.max(24, Math.min(240, Math.ceil(get(e, 40) * unit * 6)))));
        else if (e.type === 'ARC') push(false, arcPts(get(e, 10), get(e, 20), get(e, 40), get(e, 50), get(e, 51)));
        else if (e.type === 'POINT') { const x = get(e, 10), y = get(e, 20), d = 0.05 / unit; push(false, [[x - d, y], [x + d, y]]); }
        else if (e.type === 'SOLID' || e.type === '3DFACE') { const P = [[get(e, 10), get(e, 20)], [get(e, 11), get(e, 21)], [get(e, 13, get(e, 12)), get(e, 23, get(e, 22))], [get(e, 12), get(e, 22)]]; push(true, P); }
        else if (e.type === 'LWPOLYLINE') {
          const closed = (get(e, 70) & 1) === 1; const vs = [];
          for (const [c, v] of e.g) { if (c === 10) vs.push({ x: parseFloat(v), y: 0, b: 0 }); else if (c === 20 && vs.length) vs[vs.length - 1].y = parseFloat(v); else if (c === 42 && vs.length) vs[vs.length - 1].b = parseFloat(v); }
          if (vs.length < 2) continue; const pts = [[vs[0].x, vs[0].y]];
          for (let j = 1; j < vs.length; j++) bulgeSeg([vs[j - 1].x, vs[j - 1].y], [vs[j].x, vs[j].y], vs[j - 1].b, pts);
          if (closed) bulgeSeg([vs[vs.length - 1].x, vs[vs.length - 1].y], [vs[0].x, vs[0].y], vs[vs.length - 1].b, pts);
          push(closed, pts);
        } else if (e.type === 'POLYLINE') {
          const closed = (get(e, 70) & 1) === 1; const vs = [];
          while (k + 1 < ents.length && ents[k + 1].type === 'VERTEX') { k++; vs.push({ x: get(ents[k], 10), y: get(ents[k], 20), b: get(ents[k], 42) }); }
          if (k + 1 < ents.length && ents[k + 1].type === 'SEQEND') k++;
          if (vs.length < 2) continue; const pts = [[vs[0].x, vs[0].y]];
          for (let j = 1; j < vs.length; j++) bulgeSeg([vs[j - 1].x, vs[j - 1].y], [vs[j].x, vs[j].y], vs[j - 1].b, pts);
          if (closed) bulgeSeg([vs[vs.length - 1].x, vs[vs.length - 1].y], [vs[0].x, vs[0].y], vs[vs.length - 1].b, pts);
          push(closed, pts);
        } else if (e.type === 'ELLIPSE') {
          const cx = get(e, 10), cy = get(e, 20), mx = get(e, 11), my = get(e, 21), ratio = get(e, 40) || 1;
          let t0 = get(e, 41), t1 = e.g.some(p => p[0] === 42) ? get(e, 42) : Math.PI * 2; if (t1 <= t0) t1 += Math.PI * 2;
          const R = Math.hypot(mx, my), ang = Math.atan2(my, mx), n = 96, pts = [];
          for (let j = 0; j <= n; j++) { const t = t0 + (t1 - t0) * j / n; const x = R * Math.cos(t), y = R * ratio * Math.sin(t); pts.push([cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]); }
          push(Math.abs(t1 - t0 - Math.PI * 2) < 1e-6, pts);
        } else if (e.type === 'SPLINE') {
          const fit = [], ctl = [];
          for (const [c, v] of e.g) { if (c === 11) fit.push([parseFloat(v), 0]); else if (c === 21 && fit.length) fit[fit.length - 1][1] = parseFloat(v); if (c === 10) ctl.push([parseFloat(v), 0]); else if (c === 20 && ctl.length) ctl[ctl.length - 1][1] = parseFloat(v); }
          const deg = get(e, 71, 3);
          let pts = fit.length > 1 ? fit : ctl;
          // prin punctele de potrivire trece o curbă netedă (Catmull-Rom), nu o linie frântă
          if (fit.length > 2) { const P = fit, o2 = [P[0]]; for (let j = 0; j < P.length - 1; j++) { const p0 = P[Math.max(0, j - 1)], p1 = P[j], p2 = P[j + 1], p3 = P[Math.min(P.length - 1, j + 2)];
              for (let t = 1; t <= 12; t++) { const u = t / 12, u2 = u * u, u3 = u2 * u; o2.push([0, 1].map(d => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u2 + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u3))); } }
            pts = o2; }
          // curbă B-spline din punctele de control (mai fidelă decât poligonul de control)
          if (fit.length < 2 && ctl.length > deg) { const knots = e.g.filter(p => p[0] === 40).map(p => parseFloat(p[1]));
            if (knots.length === ctl.length + deg + 1) { const out = [], t0 = knots[deg], t1 = knots[ctl.length], N = Math.max(24, ctl.length * 8);
              const deBoor = t => { let s = deg; while (s < ctl.length - 1 && t >= knots[s + 1]) s++; const d = []; for (let j = 0; j <= deg; j++) d.push(ctl[j + s - deg].slice());
                for (let r = 1; r <= deg; r++) for (let j = deg; j >= r; j--) { const i = j + s - deg, den = knots[i + deg - r + 1] - knots[i], a = den ? (t - knots[i]) / den : 0; d[j] = [(1 - a) * d[j - 1][0] + a * d[j][0], (1 - a) * d[j - 1][1] + a * d[j][1]]; } return d[deg]; };
              for (let j = 0; j <= N; j++) out.push(deBoor(t0 + (t1 - t0) * j / N)); pts = out; } }
          if (pts.length > 1) push((get(e, 70) & 1) === 1, pts);
        } else if (e.type === 'INSERT' && depth < 8) {
          const B = blocks[gets(e, 2)]; if (!B) continue;
          const sx = get(e, 41, 1) || 1, sy = get(e, 42, 1) || 1, rot = get(e, 50) * Math.PI / 180, c = Math.cos(rot), sn = Math.sin(rot);
          const cols = Math.max(1, get(e, 70, 1)), rows = Math.max(1, get(e, 71, 1)), dc = get(e, 44), dr = get(e, 45);
          for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
            const ins = [c, sn, -sn, c, get(e, 10) + (q * dc * c - r * dr * sn), get(e, 20) + (q * dc * sn + r * dr * c)];
            const local = mul(ins, [sx, 0, 0, sy, -B.bx * sx, -B.by * sy]);
            walk(B.ents, mul(m, local), ln, col, depth + 1, groupId != null ? groupId : eid++);
          }
        } else if (e.type === 'TEXT' || e.type === 'MTEXT') skippedText++;
      }
    }
    walk(toEnts(sections.ENTITIES), [1, 0, 0, 1, 0, 0], null, null, 0, null);
    if (!paths.length) throw new Error('Nu am găsit entități suportate în DXF');
    const out = Geo.clean(paths);
    out.dxf = { layers: layerInfo, unit, skippedOff, skippedText };
    return out;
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


  // ---------------- proiecte Bambu Suite (.lac) = arhivă ZIP cu desenul în JSON ----------------
  async function unzip(buf, want) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf); let e = u8.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('fișierul .lac nu este o arhivă validă');
    let n = dv.getUint16(e + 10, true), p = dv.getUint32(e + 16, true); const out = {}, dec = new TextDecoder();
    while (n--) { if (dv.getUint32(p, true) !== 0x02014b50) break;
      const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
      if (!want(name)) continue;
      const lo = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = u8.subarray(lo, lo + csz);
      if (meth === 0) out[name] = raw.slice(); else if (meth === 8) out[name] = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); }
    return out;
  }
  async function importLAC(buf) {
    const F = await unzip(buf, n => /^2D\/(2dmodel|entry)\.json$/.test(n) || /^Metadata2D\/.*\.(json|config)$/.test(n));
    const J = n => { const k = Object.keys(F).find(x => x === n || x.endsWith(n)); return k ? JSON.parse(new TextDecoder().decode(F[k])) : null; };
    const model = J('2D/2dmodel.json'); if (!model || !model.canvas_list) throw new Error('nu am găsit desenul în fișierul .lac');
    const entry = J('2D/entry.json') || {}, settings = J('project_settings.json') || {};
    const procCfgName = Object.keys(F).find(n => /Process.*\.config$/.test(n)), proc = procCfgName ? J(procCfgName) : {};
    const canvas = model.canvas_list[0], byId = new Map(); canvas.obj_list.forEach(o => byId.set(o.obj_id, o));
    const objProc = new Map(); ((settings.canvas_settings || [])[0] || { object_settings: [] }).object_settings.forEach(o => objProc.set(o.obj_id, o));
    const mx = t => { const v = String(t || '1 0 0 1 0 0').trim().split(/[\s,]+/).map(Number); return { a: v[0], b: v[1], c: v[2], d: v[3], e: v[4], f: v[5] }; };
    const comps = o => { let c = o.components; if (typeof c === 'string') try { c = JSON.parse(c); } catch (e) { c = []; } return Array.isArray(c) ? c : []; };
    const items = []; let skipped = 0;
    const walk = (id, m, proc0, depth) => { const o = byId.get(id); if (!o || depth > 30) return;
      const ps = objProc.get(id) || proc0; const c = comps(o);
      if (c.length) { c.forEach(k => walk(k.obj_id, Geo.M.mul(m, mx(k.transform)), ps, depth + 1)); return; }
      if (!o.path_data) { skipped++; return; }
      const paths = Geo.xfPaths(Geo.parsePathD(o.path_data), m).map(p => ({ closed: p.closed || !!o.is_closed, pts: p.pts.map(q => [q[0], -q[1]]), nodes: p.nodes ? p.nodes.map(n => ({ p: [n.p[0], -n.p[1]], i: n.i ? [n.i[0], -n.i[1]] : null, o: n.o ? [n.o[0], -n.o[1]] : null, s: n.s })) : undefined }));
      const rgb = String(o.color || '0 0 0').split(/\s+/).map(Number), hex = '#' + rgb.slice(0, 3).map(v => Math.max(0, Math.min(255, v | 0)).toString(16).padStart(2, '0')).join('');
      items.push({ id, name: o.name, color: hex, process: (ps && ps.process_type) || 'LaserLineCut', over: ps, paths: Geo.clean(paths) }); };
    comps(canvas).forEach(k => walk(k.obj_id, mx(k.transform), null, 0));
    const MODE = { LaserLineCut: 'line', LaserLineEngrave: 'line', LaserFillEngrave: 'fill', LaserImageEngrave: 'image', LaserPrintThenCut: 'line' };
    const NAME = { LaserLineCut: 'Tăiere', LaserLineEngrave: 'Gravare linie', LaserFillEngrave: 'Gravare umplere', LaserImageEngrave: 'Gravare imagine', LaserPrintThenCut: 'Tăiere' };
    const groups = new Map();
    items.forEach(it => { const k = it.process + '|' + it.color; if (!groups.has(k)) { const P = Object.assign({}, proc[it.process] || {}, it.over || {});
        groups.set(k, { name: NAME[it.process] || it.process, color: it.color, mode: MODE[it.process] || 'line', speed: P.speed ? Math.round(P.speed * 60) : null, power: P.max_power ?? null, passes: P.number_of_passes || 1, interval: P.scanning_interval || null, items: [] }); }
      groups.get(k).items.push(it); });
    const batch = (((settings.canvas_settings || [])[0] || {}).making_batch_list || [])[0] || {};
    return { title: entry.Title || '', designer: entry.Designer || '', material: batch.material_name || '', groups: [...groups.values()], skipped };
  }
  return { importSVG, importDXF, importLAC, loadImage, fileToDataURL, fileToText };
})();
