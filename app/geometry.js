// Geometrie: matrici, curbe, forme, text, operații booleene/offset (Clipper), trasare imagine
'use strict';
const Geo = (() => {
  // ---------- curbe ----------
  function cubic(p0, p1, p2, p3, n, out) {
    for (let i = 1; i <= n; i++) {
      const t = i / n, mt = 1 - t, a = mt * mt * mt, b = 3 * mt * mt * t, c = 3 * mt * t * t, d = t * t * t;
      out.push([a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]]);
    }
  }
  function quad(p0, p1, p2, n, out) {
    for (let i = 1; i <= n; i++) { const t = i / n, mt = 1 - t; out.push([mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0], mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]]); }
  }
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const segs = (len, unit, tol = 0.2) => Math.max(3, Math.min(240, Math.ceil(len * unit / tol)));

  function svgArc(p0, rx, ry, phiDeg, fa, fs, p1, unit, out) {
    if (rx === 0 || ry === 0) { out.push(p1); return; }
    const phi = phiDeg * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2;
    const x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
    if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
    const co = Math.sqrt(Math.max(0, num / den)) * (fa === fs ? -1 : 1);
    const cxp = co * rx * y1 / ry, cyp = -co * ry * x1 / rx;
    const cx = cp * cxp - sp * cyp + (p0[0] + p1[0]) / 2, cy = sp * cxp + cp * cyp + (p0[1] + p1[1]) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry);
    let dt = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
    const n = segs(Math.abs(dt) * Math.max(rx, ry), unit);
    for (let i = 1; i <= n; i++) { const t = t1 + dt * i / n, ct = Math.cos(t), st = Math.sin(t); out.push([cx + rx * ct * cp - ry * st * sp, cy + rx * ct * sp + ry * st * cp]); }
  }

  // ---------- noduri Bezier: {p:[x,y], i:[x,y]|null, o:[x,y]|null, s:bool} ----------
  function flattenNodes(nodes, closed, unit = 1) {
    const n = nodes.length; if (!n) return [];
    const out = [nodes[0].p.slice()]; const m = closed ? n : n - 1;
    for (let k = 0; k < m; k++) {
      const a = nodes[k], b = nodes[(k + 1) % n];
      if (a.o || b.i) { const c1 = a.o || a.p, c2 = b.i || b.p; cubic(a.p, c1, c2, b.p, segs(dist(a.p, c1) + dist(c1, c2) + dist(c2, b.p), unit, 0.08), out); }
      else out.push(b.p.slice());
    }
    if (closed && out.length > 1 && dist(out[0], out[out.length - 1]) < 1e-6) out.pop();
    return out;
  }
  const mkNode = (p, i = null, o = null, s = false) => ({ p, i, o, s });
  const nodesPath = (nodes, closed) => ({ closed, nodes, pts: flattenNodes(nodes, closed) });
  // arc eliptic SVG -> segmente cubice [c1, c2, p]
  function arcCubics(p0, rx, ry, phiDeg, fa, fs, p1) {
    if (rx === 0 || ry === 0) return [[p0, p1, p1]];
    const phi = phiDeg * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (p0[0] - p1[0]) / 2, dy = (p0[1] - p1[1]) / 2;
    const x1 = cp * dx + sp * dy, y1 = -sp * dx + cp * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry); if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
    const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
    const co = Math.sqrt(Math.max(0, num / den)) * (fa === fs ? -1 : 1);
    const cxp = co * rx * y1 / ry, cyp = -co * ry * x1 / rx;
    const cx = cp * cxp - sp * cyp + (p0[0] + p1[0]) / 2, cy = sp * cxp + cp * cyp + (p0[1] + p1[1]) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (x1 - cxp) / rx, (y1 - cyp) / ry);
    let dt = ang((x1 - cxp) / rx, (y1 - cyp) / ry, (-x1 - cxp) / rx, (-y1 - cyp) / ry);
    if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
    const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9)), d = dt / n, k = 4 / 3 * Math.tan(d / 4);
    const P = t => [cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp];
    const D = t => [-rx * Math.sin(t) * cp - ry * Math.cos(t) * sp, -rx * Math.sin(t) * sp + ry * Math.cos(t) * cp];
    const res = [];
    for (let i = 0; i < n; i++) { const a = t1 + d * i, b = a + d, pa = P(a), pb = P(b), da = D(a), db = D(b);
      res.push([[pa[0] + k * da[0], pa[1] + k * da[1]], [pb[0] - k * db[0], pb[1] - k * db[1]], i === n - 1 ? p1.slice() : pb]); }
    return res;
  }
  function parsePathD(d, unit = 1) {
    const toks = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    let i = 0, cmd = '', cur = [0, 0], start = [0, 0], lastCtrl = null, lastCmd = '';
    const res = []; let nodes = null;
    const num = () => parseFloat(toks[i++]);
    const isNum = () => i < toks.length && !/^[a-zA-Z]$/.test(toks[i]);
    const ensure = () => { if (!nodes) nodes = [mkNode(start.slice())]; };
    const last = () => nodes[nodes.length - 1];
    const flush = closed => {
      if (nodes && nodes.length > 1) {
        if (closed && dist(nodes[0].p, last().p) < 1e-6) { const l = nodes.pop(); nodes[0].i = l.i; }
        nodes.forEach(n => { if (n.i && n.o) { const a = Math.atan2(n.p[1] - n.i[1], n.p[0] - n.i[0]), b = Math.atan2(n.o[1] - n.p[1], n.o[0] - n.p[0]); n.s = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.05; } });
        res.push({ closed, nodes, pts: flattenNodes(nodes, closed, unit) });
      }
      nodes = null;
    };
    while (i < toks.length) {
      if (/^[a-zA-Z]$/.test(toks[i])) cmd = toks[i++];
      else if (!cmd) { i++; continue; }
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
      if (C === 'Z') { flush(true); cur = start.slice(); lastCtrl = null; lastCmd = 'Z'; if (isNum()) { cmd = rel ? 'l' : 'L'; } continue; }
      if (!isNum()) continue;
      const ox = rel ? cur[0] : 0, oy = rel ? cur[1] : 0;
      switch (C) {
        case 'M': flush(false); cur = [ox + num(), oy + num()]; start = cur.slice(); nodes = [mkNode(cur.slice())]; cmd = rel ? 'l' : 'L'; lastCtrl = null; break;
        case 'L': cur = [ox + num(), oy + num()]; ensure(); nodes.push(mkNode(cur.slice())); lastCtrl = null; break;
        case 'H': cur = [(rel ? cur[0] : 0) + num(), cur[1]]; ensure(); nodes.push(mkNode(cur.slice())); lastCtrl = null; break;
        case 'V': cur = [cur[0], (rel ? cur[1] : 0) + num()]; ensure(); nodes.push(mkNode(cur.slice())); lastCtrl = null; break;
        case 'C': case 'S': {
          const c1 = C === 'C' ? [ox + num(), oy + num()] : (lastCtrl && /[CS]/.test(lastCmd)) ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]] : cur.slice();
          const c2 = [ox + num(), oy + num()], p = [ox + num(), oy + num()];
          ensure(); last().o = c1; nodes.push(mkNode(p, c2)); lastCtrl = c2; cur = p; break;
        }
        case 'Q': case 'T': {
          const q = C === 'Q' ? [ox + num(), oy + num()] : (lastCtrl && /[QT]/.test(lastCmd)) ? [2 * cur[0] - lastCtrl[0], 2 * cur[1] - lastCtrl[1]] : cur.slice();
          const p = [ox + num(), oy + num()];
          ensure(); last().o = [cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1])]; nodes.push(mkNode(p, [p[0] + 2 / 3 * (q[0] - p[0]), p[1] + 2 / 3 * (q[1] - p[1])]));
          lastCtrl = q; cur = p; break;
        }
        case 'A': {
          const rx = num(), ry = num(), rot = num();
          let fa, fs;
          const flagTok = toks[i];
          if (/^[01][01]/.test(flagTok) && flagTok.length > 1) { fa = +flagTok[0]; fs = +flagTok[1]; const rest = flagTok.slice(2); if (rest) toks[i] = rest; else i++; }
          else { fa = num(); const t2 = toks[i]; if (/^[01]./.test(t2) && t2.length > 1 && !t2.includes('e')) { fs = +t2[0]; toks[i] = t2.slice(1); } else fs = num(); }
          const p = [ox + num(), oy + num()];
          ensure(); for (const [c1, c2, q] of arcCubics(cur, rx, ry, rot, fa ? 1 : 0, fs ? 1 : 0, p)) { last().o = c1; nodes.push(mkNode(q, c2)); }
          cur = p; lastCtrl = null; break;
        }
        default: i++;
      }
      lastCmd = C;
    }
    flush(false);
    return res;
  }

  function ellipsePts(cx, cy, rx, ry, n) {
    n = n || Math.max(32, Math.min(360, Math.ceil(Math.max(rx, ry) * 4)));
    const pts = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; pts.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); }
    return pts;
  }
  const KAPPA = 0.5522847498;
  function ellipsePath(cx, cy, rx, ry) {
    const kx = rx * KAPPA, ky = ry * KAPPA;
    return nodesPath([mkNode([cx + rx, cy], [cx + rx, cy - ky], [cx + rx, cy + ky], true), mkNode([cx, cy + ry], [cx + kx, cy + ry], [cx - kx, cy + ry], true),
      mkNode([cx - rx, cy], [cx - rx, cy + ky], [cx - rx, cy - ky], true), mkNode([cx, cy - ry], [cx - kx, cy - ry], [cx + kx, cy - ry], true)], true);
  }
  function rectPaths(x, y, w, h, r = 0) {
    if (r <= 0) return [nodesPath([[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(p => mkNode(p)), true)];
    r = Math.min(r, w / 2, h / 2); const k = r * KAPPA, N = [];
    N.push(mkNode([x + r, y], [x + r - k, y], null), mkNode([x + w - r, y], null, [x + w - r + k, y]));
    N.push(mkNode([x + w, y + r], [x + w, y + r - k], null), mkNode([x + w, y + h - r], null, [x + w, y + h - r + k]));
    N.push(mkNode([x + w - r, y + h], [x + w - r + k, y + h], null), mkNode([x + r, y + h], null, [x + r - k, y + h]));
    N.push(mkNode([x, y + h - r], [x, y + h - r + k], null), mkNode([x, y + r], null, [x, y + r - k]));
    return [nodesPath(N, true)];
  }
  function polygonPaths(cx, cy, r, n, star, inner = 0.45) {
    const pts = []; const k = star ? n * 2 : n;
    for (let i = 0; i < k; i++) { const a = Math.PI / 2 + i / k * Math.PI * 2; const rr = star && i % 2 ? r * inner : r; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    return [nodesPath(pts.map(p => mkNode(p)), true)];
  }

  // ---------- matrici afine {a,b,c,d,e,f}: x' = a x + c y + e, y' = b x + d y + f ----------
  const M = {
    id: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
    mul: (m, n) => ({ a: m.a * n.a + m.c * n.b, b: m.b * n.a + m.d * n.b, c: m.a * n.c + m.c * n.d, d: m.b * n.c + m.d * n.d, e: m.a * n.e + m.c * n.f + m.e, f: m.b * n.e + m.d * n.f + m.f }),
    tr: (x, y) => ({ a: 1, b: 0, c: 0, d: 1, e: x, f: y }),
    sc: (sx, sy, ox = 0, oy = 0) => ({ a: sx, b: 0, c: 0, d: sy, e: ox - sx * ox, f: oy - sy * oy }),
    rot: (deg, ox = 0, oy = 0) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return { a: c, b: s, c: -s, d: c, e: ox - c * ox + s * oy, f: oy - s * ox - c * oy }; },
    ap: (m, p) => [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f],
  };
  const xfNode = (n, m) => ({ p: M.ap(m, n.p), i: n.i ? M.ap(m, n.i) : null, o: n.o ? M.ap(m, n.o) : null, s: n.s });
  const xfPaths = (paths, m) => paths.map(p => p.nodes ? { closed: p.closed, nodes: p.nodes.map(n => xfNode(n, m)), pts: p.pts.map(q => M.ap(m, q)) } : { closed: p.closed, pts: p.pts.map(q => M.ap(m, q)) });

  function bboxPaths(paths) {
    let b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of paths) for (const q of p.pts) { if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[0] > b[2]) b[2] = q[0]; if (q[1] > b[3]) b[3] = q[1]; }
    return isFinite(b[0]) ? b : null;
  }
  const flipYPaths = paths => paths.map(p => ({ ...p, pts: p.pts.map(q => [q[0], -q[1]]), nodes: p.nodes ? p.nodes.map(n => ({ p: [n.p[0], -n.p[1]], i: n.i ? [n.i[0], -n.i[1]] : null, o: n.o ? [n.o[0], -n.o[1]] : null, s: n.s })) : undefined }));
  function dedupe(pts) {
    if (!pts.length) return pts; const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) { const a = out[out.length - 1], b = pts[i]; if (Math.abs(a[0] - b[0]) > 1e-4 || Math.abs(a[1] - b[1]) > 1e-4) out.push(b); }
    return out;
  }
  const clean = paths => paths.map(p => ({ ...p, pts: dedupe(p.pts) })).filter(p => p.pts.length > 1);

  function polyArea(pts) { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return a / 2; }
  function pointInPoly(p, pts) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
    return c;
  }
  function pathLength(pts, closed) { let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]); if (closed && pts.length > 1) L += dist(pts[pts.length - 1], pts[0]); return L; }

  // Împarte o polilinie după un model on/off în funcție de distanța parcursă
  function splitByPattern(pts, closed, isOn, breaks) {
    const P = closed ? pts.concat([pts[0]]) : pts.slice();
    const out = []; let d = 0; let cur = { on: isOn(0.0001), pts: [P[0]] };
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], L = dist(a, b); if (L < 1e-9) continue;
      const bs = breaks(d, d + L);
      for (const bd of bs) {
        const t = (bd - d) / L; const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        cur.pts.push(q); out.push(cur); cur = { on: isOn(bd + 1e-6), pts: [q] };
      }
      cur.pts.push(b); d += L;
    }
    if (cur.pts.length > 1) out.push(cur);
    return out;
  }

  // ---------- Simplificare ----------
  function simplifyDP(pts, tol) {
    if (pts.length < 3) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [s, e] = stack.pop(); let md = 0, mi = -1;
      const ax = pts[s][0], ay = pts[s][1], bx = pts[e][0], by = pts[e][1], L = Math.hypot(bx - ax, by - ay);
      for (let i = s + 1; i < e; i++) { const d = L < 1e-9 ? Math.hypot(pts[i][0] - ax, pts[i][1] - ay) : Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L; if (d > md) { md = d; mi = i; } }
      if (md > tol && mi > 0) { keep[mi] = 1; stack.push([s, mi], [mi, e]); }
    }
    return pts.filter((_, i) => keep[i]);
  }
  function chaikin(pts, closed, it = 1) {
    for (let k = 0; k < it; k++) {
      const out = []; const n = pts.length;
      for (let i = 0; i < (closed ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]], [0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]); }
      if (!closed) { out.unshift(pts[0]); out.push(pts[n - 1]); }
      pts = out;
    }
    return pts;
  }

  // ---------- Clipper (booleene și offset) ----------
  const CS = 1000;
  const toC = paths => paths.filter(p => p.closed && p.pts.length > 2).map(p => p.pts.map(q => ({ X: Math.round(q[0] * CS), Y: Math.round(q[1] * CS) })));
  const fromC = cps => cps.filter(p => p.length > 2).map(p => ({ closed: true, pts: p.map(q => [q.X / CS, q.Y / CS]) }));
  function normalizeSet(paths) {
    // even-odd -> poligoane cu orientare corectă
    const c = new ClipperLib.Clipper(); c.AddPaths(toC(paths), ClipperLib.PolyType.ptSubject, true);
    const sol = new ClipperLib.Paths(); c.Execute(ClipperLib.ClipType.ctUnion, sol, ClipperLib.PolyFillType.pftEvenOdd, ClipperLib.PolyFillType.pftEvenOdd);
    return sol;
  }
  // sets: listă de seturi (fiecare obiect = un set even-odd)
  function boolean(subjSets, clipSets, op) {
    const c = new ClipperLib.Clipper();
    subjSets.forEach(s => c.AddPaths(normalizeSet(s), ClipperLib.PolyType.ptSubject, true));
    clipSets.forEach(s => c.AddPaths(normalizeSet(s), ClipperLib.PolyType.ptClip, true));
    const ct = { union: ClipperLib.ClipType.ctUnion, diff: ClipperLib.ClipType.ctDifference, inter: ClipperLib.ClipType.ctIntersection, xor: ClipperLib.ClipType.ctXor }[op];
    const sol = new ClipperLib.Paths(); c.Execute(ct, sol, ClipperLib.PolyFillType.pftNonZero, ClipperLib.PolyFillType.pftNonZero);
    return fromC(sol);
  }
  function offset(paths, delta, join = 'round', openToo = false) {
    const co = new ClipperLib.ClipperOffset(2, 0.05 * CS);
    const jt = { round: ClipperLib.JoinType.jtRound, miter: ClipperLib.JoinType.jtMiter, square: ClipperLib.JoinType.jtSquare }[join];
    co.AddPaths(normalizeSet(paths), jt, ClipperLib.EndType.etClosedPolygon);
    if (openToo) {
      const open = paths.filter(p => !p.closed).map(p => p.pts.map(q => ({ X: Math.round(q[0] * CS), Y: Math.round(q[1] * CS) })));
      co.AddPaths(open, jt, ClipperLib.EndType.etOpenRound);
    }
    const sol = new ClipperLib.Paths(); co.Execute(sol, delta * CS);
    return fromC(sol);
  }

  // ---------- Fonturi ----------
  const fonts = {}; let sysFonts = null; const sysCache = {};
  function b64ToBuf(b64) { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
  function loadBuiltinFonts() { for (const k in window.FONT_DATA) { try { fonts[k] = opentype.parse(b64ToBuf(window.FONT_DATA[k])); } catch (e) { console.error(e); } } }
  async function listSystemFonts() {
    if (sysFonts) return sysFonts;
    sysFonts = {};
    try {
      if (window.queryLocalFonts) {
        const all = await window.queryLocalFonts();
        for (const f of all) { (sysFonts[f.family] = sysFonts[f.family] || []).push(f); }
      }
    } catch (e) { console.warn('fonturi sistem', e); }
    return sysFonts;
  }
  async function getFont(family, style) {
    if (!family || family === 'Roboto (inclus)') return null;
    const key = family + '|' + style; if (sysCache[key]) return sysCache[key];
    const list = (await listSystemFonts())[family]; if (!list) return null;
    const fd = list.find(f => f.style === style) || list.find(f => /regular|normal/i.test(f.style)) || list[0];
    const buf = await (await fd.blob()).arrayBuffer();
    try { sysCache[key] = opentype.parse(buf); } catch (e) { throw new Error('Fontul „' + family + '” nu poate fi citit (format colecție .ttc). Alege alt font.'); }
    return sysCache[key];
  }

  // poziția cursorului de text pentru fiecare index din șir (coordonate locale, Y în sus): [[bază],[vârf]]
  function textCarets(t) {
    const w = t.bold ? '700' : '400';
    const fl = (t.font ? [t.font, fonts['latin-' + w], fonts['latin-ext-' + w]] : [fonts['latin-' + w], fonts['latin-ext-' + w]]).filter(Boolean);
    const src = String(t.str), lines = (t.upper ? src.toUpperCase() : src).split('\n'), lineH = t.size * (t.line || 1.2);
    const xs = [], widths = [];
    lines.forEach(line => { let x = 0; const row = [0];
      for (const ch of line) { const f = fl.find(f => f.charToGlyphIndex(ch) > 0) || fl[0]; if (!f) break; const g = f.charToGlyph(ch); const capH = (f.tables.os2 && f.tables.os2.sCapHeight) || f.unitsPerEm * 0.7; const fs = t.size * f.unitsPerEm / capH;
        x += g.advanceWidth * fs / f.unitsPerEm + (t.letter || 0); row.push(x); }
      xs.push(row); widths.push(row.length > 1 ? x - (t.letter || 0) : 0); });
    const maxW = Math.max(0, ...widths), kI = t.italic ? Math.tan(12 * Math.PI / 180) : 0;
    let dy = 0;
    if (t.alignY && t.alignY !== 'baseline') { const b = bboxPaths(textToPaths(Object.assign({}, t, { alignY: 'baseline', bend: 0, weld: false }))); if (b) dy = t.alignY === 'top' ? -b[3] : -(b[1] + b[3]) / 2; }
    const out = [];
    xs.forEach((row, li) => { const dx = t.align === 'center' ? (maxW - widths[li]) / 2 : t.align === 'right' ? maxW - widths[li] : 0; const yd = li * lineH;
      row.forEach(x => out.push([[x + dx - kI * yd, -yd + dy], [x + dx - kI * (yd - t.size * 1.15), -yd + t.size * 1.15 + dy], [x + dx - kI * (yd + t.size * 0.28), -yd - t.size * 0.28 + dy]])); });
    return { carets: out, lineH };
  }
  // t: {str,size,bold,align,letter,line,bend,font(opentype|null)}
  function textToPaths(t) {
    const w = t.bold ? '700' : '400';
    const list = t.font ? [t.font, fonts['latin-' + w], fonts['latin-ext-' + w]] : [fonts['latin-' + w], fonts['latin-ext-' + w]];
    const fl = list.filter(Boolean);
    const lines = (t.upper ? String(t.str).toUpperCase() : String(t.str)).split('\n'); let gi = 0; const lineH = t.size * (t.line || 1.2);
    const perLine = [], widths = [];
    lines.forEach((line, li) => {
      let x = 0; const cmds = [];
      for (const ch of line) {
        const f = fl.find(f => f.charToGlyphIndex(ch) > 0) || fl[0];
        const g = f.charToGlyph(ch);
        // dimensiunea: înălțimea majusculelor ≈ size
        const capH = (f.tables.os2 && f.tables.os2.sCapHeight) || f.unitsPerEm * 0.7;
        const fs = t.size * f.unitsPerEm / capH;
        cmds.push(g.getPath(x, li * lineH, fs).commands); gi++;
        x += g.advanceWidth * fs / f.unitsPerEm + (t.letter || 0);
      }
      widths.push(x - (t.letter || 0)); perLine.push(cmds);
    });
    const maxW = Math.max(0, ...widths); const all = [];
    perLine.forEach((cl, li) => {
      const dx = t.align === 'center' ? (maxW - widths[li]) / 2 : t.align === 'right' ? maxW - widths[li] : 0;
      for (const cmds of cl) {
        let nodes = null, cur = [0, 0]; const g = gi++;
        const flush = () => { if (nodes && nodes.length > 1) { if (dist(nodes[0].p, nodes[nodes.length - 1].p) < 1e-6) { const l = nodes.pop(); nodes[0].i = l.i; } if (nodes.length > 1) all.push({ nodes, closed: true, g }); } nodes = null; };
        for (const c of cmds) {
          if (c.type === 'M') { flush(); cur = [c.x + dx, c.y]; nodes = [mkNode(cur)]; }
          else if (c.type === 'L') { cur = [c.x + dx, c.y]; nodes.push(mkNode(cur)); }
          else if (c.type === 'C') { const p = [c.x + dx, c.y]; nodes[nodes.length - 1].o = [c.x1 + dx, c.y1]; nodes.push(mkNode(p, [c.x2 + dx, c.y2])); cur = p; }
          else if (c.type === 'Q') { const p = [c.x + dx, c.y], q = [c.x1 + dx, c.y1]; nodes[nodes.length - 1].o = [cur[0] + 2 / 3 * (q[0] - cur[0]), cur[1] + 2 / 3 * (q[1] - cur[1])]; nodes.push(mkNode(p, [p[0] + 2 / 3 * (q[0] - p[0]), p[1] + 2 / 3 * (q[1] - p[1])])); cur = p; }
          else if (c.type === 'Z') flush();
        }
        flush();
      }
    });
    // Y în sus, linia de bază la 0 (+ înclinare pentru italic) – transformări afine aplicate și nodurilor
    const kI = t.italic ? Math.tan(12 * Math.PI / 180) : 0;
    const af = { a: 1, b: 0, c: -kI, d: -1, e: 0, f: 0 };
    let paths = all.map(p => { const nodes = p.nodes.map(n => xfNode(n, af)); return { closed: true, g: p.g, nodes, pts: flattenNodes(nodes, true, 1) }; });
    if (t.weld && paths.length) { const groups = new Map(); paths.forEach(p => { if (!groups.has(p.g)) groups.set(p.g, []); groups.get(p.g).push(p); }); paths = boolean([...groups.values()], [], 'union'); }
    if (t.alignY && t.alignY !== 'baseline' && paths.length) { const b = bboxPaths(paths); const dy = t.alignY === 'top' ? -b[3] : -(b[1] + b[3]) / 2; paths = xfPaths(paths, M.tr(0, dy)); }
    if (t.bend) {
      const R = Math.abs(t.bend), b = bboxPaths(paths) || [0, 0, 0, 0], cx = (b[0] + b[2]) / 2;
      paths = paths.map(p => ({ closed: true, pts: p.pts.map(([x, y]) => {
        const th = (x - cx) / R;
        if (t.bend > 0) { const r = R + y; return [r * Math.sin(th), r * Math.cos(th) - R]; }
        const r = R - y; return [r * Math.sin(th), R - r * Math.cos(th)];
      }) }));
    }
    return paths;
  }

  // ---------- Trasare imagine (contururi dintr-o mască binară) ----------
  // mask: Uint8Array w*h (1 = negru). Întoarce bucle în coordonate pixel (colțuri)
  function traceMask(mask, w, h) {
    const W = w + 1; const next = new Map();
    const add = (x0, y0, x1, y1) => { const k = y0 * W + x0; const v = y1 * W + x1; const arr = next.get(k); if (arr) arr.push(v); else next.set(k, [v]); };
    const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      if (!at(x, y - 1)) add(x, y, x + 1, y);
      if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
      if (!at(x - 1, y)) add(x, y + 1, x, y);
    }
    const loops = [];
    for (const [k0] of next) {
      while (next.has(k0) && next.get(k0).length) {
        const loop = []; let k = k0, guard = 0;
        do {
          loop.push([k % W, Math.floor(k / W)]);
          const arr = next.get(k); if (!arr || !arr.length) break;
          const v = arr.pop(); if (!arr.length) next.delete(k); k = v;
        } while (k !== k0 && ++guard < 5e6);
        if (loop.length > 3) loops.push(loop);
      }
    }
    // elimină punctele coliniare
    return loops.map(l => l.filter((p, i) => { const a = l[(i - 1 + l.length) % l.length], b = l[(i + 1) % l.length]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); }));
  }

  return { textCarets, flattenNodes, mkNode, nodesPath, xfNode, ellipsePath, parsePathD, ellipsePts, rectPaths, polygonPaths, M, xfPaths, bboxPaths, flipYPaths, dedupe, clean, polyArea, pointInPoly, pathLength, splitByPattern,
    simplifyDP, chaikin, boolean, offset, loadBuiltinFonts, listSystemFonts, getFont, textToPaths, traceMask, dist };
})();
