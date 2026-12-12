// Animații scurte pentru cardurile de ajutor (stil Tinkercad). Fiecare demo: (ctx, t, W, H), t = 0..1 în buclă
'use strict';
const TIPDEMOS = (() => {
  const BLUE = '#2f9bd1', BLUE_D = '#1c6e98', GHOST = 'rgba(236,160,70,.45)', GHOST_S = 'rgba(214,130,40,.9)', RED = '#e5383b', SEL = '#2d7ff9';
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const seg = (t, a, b) => ease(cl((t - a) / (b - a)));
  const lerp = (a, b, k) => a + (b - a) * k;
  function grid(c, W, H) {
    c.fillStyle = '#f6f7f8'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#e2e8ee'; c.lineWidth = 1; c.beginPath();
    for (let x = 0; x <= W; x += 15) { c.moveTo(x + .5, 0); c.lineTo(x + .5, H); }
    for (let y = 0; y <= H; y += 15) { c.moveTo(0, y + .5); c.lineTo(W, y + .5); } c.stroke();
  }
  function cursor(c, x, y, down) {
    c.save(); c.translate(x, y); c.fillStyle = '#111'; c.strokeStyle = '#fff'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 15); c.lineTo(4, 11); c.lineTo(7, 17); c.lineTo(9.5, 16); c.lineTo(6.5, 10); c.lineTo(11, 10); c.closePath(); c.fill(); c.stroke();
    if (down) { c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.stroke(); }
    c.restore();
  }
  function poly(c, pts, closed, fill, stroke, lw = 2, dash) {
    c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (closed) c.closePath();
    if (fill) { c.fillStyle = fill; c.fill('evenodd'); } if (stroke) { c.setLineDash(dash || []); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); c.setLineDash([]); }
  }
  function paths(c, ps, fill, stroke, lw = 2, dash) {
    c.beginPath(); ps.forEach(p => { p.pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (p.closed) c.closePath(); });
    if (fill) { c.fillStyle = fill; c.fill('evenodd'); } if (stroke) { c.setLineDash(dash || []); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); c.setLineDash([]); }
  }
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const circ = (cx, cy, r, n = 48) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos(i / n * 6.283), cy + r * Math.sin(i / n * 6.283)]);
  function handles(c, x, y, w, h) {
    c.setLineDash([4, 3]); c.strokeStyle = SEL; c.lineWidth = 1; c.strokeRect(x - 5, y - 5, w + 10, h + 10); c.setLineDash([]);
    c.fillStyle = SEL; [[x - 5, y - 5], [x + w + 5, y - 5], [x - 5, y + h + 5], [x + w + 5, y + h + 5], [x + w / 2, y - 5], [x + w / 2, y + h + 5], [x - 5, y + h / 2], [x + w + 5, y + h / 2]].forEach(([a, b]) => c.fillRect(a - 3, b - 3, 6, 6));
  }
  function label(c, txt, x, y, col = '#333') { c.fillStyle = col; c.font = '600 12px Segoe UI, Arial'; c.fillText(txt, x, y); }
  const memo = {};
  const once = (k, f) => memo[k] || (memo[k] = f());

  const D = {
    select(c, t, W, H) { grid(c, W, H);
      const k = seg(t, .45, .8), x = lerp(60, 170, k), y = lerp(70, 95, k);
      if (t > .45) poly(c, rect(60, 70, 80, 55), true, GHOST, GHOST_S, 1.5);
      poly(c, rect(x, y, 80, 55), true, BLUE, BLUE_D);
      if (t > .3) handles(c, x, y, 80, 55);
      const cx = t < .3 ? lerp(250, 100, seg(t, 0, .3)) : x + 40, cy = t < .3 ? lerp(170, 95, seg(t, 0, .3)) : y + 25;
      cursor(c, cx, cy, t > .3 && t < .85); },
    line(c, t, W, H) { grid(c, W, H);
      const P = [[60, 150], [110, 60], [180, 130], [240, 55], [60, 150]]; const n = Math.min(4, Math.floor(t * 5.5));
      const vis = P.slice(0, n + 1); poly(c, vis, false, null, BLUE_D, 2.5);
      vis.forEach(p => { c.fillStyle = '#fff'; c.strokeStyle = BLUE_D; c.fillRect(p[0] - 3, p[1] - 3, 6, 6); c.strokeRect(p[0] - 3, p[1] - 3, 6, 6); });
      const nx = P[Math.min(4, n + 1)], f = (t * 5.5) % 1; const cp = n < 4 ? [lerp(P[n][0], nx[0], ease(f)), lerp(P[n][1], nx[1], ease(f))] : P[4];
      if (n < 4) poly(c, [P[n], cp], false, null, 'rgba(28,110,152,.4)', 1.5, [4, 3]);
      if (n >= 4) poly(c, P, true, 'rgba(47,155,209,.25)', null);
      cursor(c, cp[0], cp[1], f > .85); },
    shapeTool(c, t, W, H) { grid(c, W, H);
      const a = seg(t, .05, .4), b = seg(t, .5, .85);
      if (t < .45) { const w = lerp(2, 110, a), h = lerp(2, 80, a); poly(c, rect(40, 40, w, h), true, BLUE, BLUE_D); cursor(c, 40 + w, 40 + h, true); }
      else { poly(c, rect(40, 40, 110, 80), true, BLUE, BLUE_D);
        const r = lerp(2, 45, b), pts = Array.from({ length: 10 }, (_, i) => { const ang = -Math.PI / 2 + i / 10 * 6.283, rr = i % 2 ? r * .45 : r; return [220 + rr * Math.cos(ang), 95 + rr * Math.sin(ang)]; });
        poly(c, pts, true, '#f2b632', '#b07d10'); cursor(c, 220 + r * .7, 95 + r * .7, t < .88); } },
    node(c, t, W, H) { grid(c, W, H);
      const k = seg(t, .25, .7), my = lerp(60, 25, k), mx = lerp(150, 175, k);
      const P = [[60, 150], [60, 60], [mx, my], [240, 60], [240, 150]];
      const curve = []; for (let i = 0; i <= 30; i++) { const s = i / 30; const a = [lerp(60, mx, s), lerp(60, my, s)], b = [lerp(mx, 240, s), lerp(my, 60, s)]; curve.push([lerp(a[0], b[0], s), lerp(a[1], b[1], s)]); }
      poly(c, [[60, 150], [60, 60], ...curve, [240, 60], [240, 150]], true, 'rgba(47,155,209,.3)', BLUE_D, 2.5);
      c.strokeStyle = RED; c.lineWidth = 1; c.beginPath(); c.moveTo(60, 60); c.lineTo(mx, my); c.lineTo(240, 60); c.stroke();
      P.forEach((p, i) => { const s = i === 2; c.fillStyle = s ? SEL : '#fff'; c.strokeStyle = SEL; c.lineWidth = 1.5; c.fillRect(p[0] - 4, p[1] - 4, 8, 8); c.strokeRect(p[0] - 4, p[1] - 4, 8, 8); });
      cursor(c, mx + 2, my + 2, t > .2 && t < .75); },
    trim(c, t, W, H) { grid(c, W, H);
      const cut = t > .6; const R = rect(60, 50, 160, 100);
      if (!cut) poly(c, R, true, null, BLUE_D, 2.5); else poly(c, [[140, 50], [60, 50], [60, 150], [140, 150]], false, null, BLUE_D, 2.5);
      if (cut) poly(c, [[140, 50], [220, 50], [220, 150], [140, 150]], false, null, 'rgba(28,110,152,.15)', 1, [3, 4]);
      poly(c, [[140, 25], [140, 175]], false, null, '#7b2cbf', 2.5);
      if (t > .25 && !cut) poly(c, [[140, 50], [220, 50], [220, 150], [140, 150]], false, null, RED, 5, [7, 4]);
      cursor(c, lerp(260, 222, seg(t, 0, .25)), lerp(170, 100, seg(t, 0, .25)), t > .55 && t < .65);
      if (t > .25) { c.save(); c.translate(235, 78); c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.moveTo(0, 12); c.arc(0, 12, 4, -1.6, 4.7); c.moveTo(3, 3); c.lineTo(12, 13); c.moveTo(3, 9); c.lineTo(12, -1); c.stroke(); c.restore(); } },
    text(c, t, W, H) { grid(c, W, H);
      const s = 'Salut!', n = Math.floor(cl((t - .2) / .55) * s.length + .001);
      if (t > .15) { c.fillStyle = '#fff'; c.strokeStyle = SEL; c.setLineDash([4, 3]); c.lineWidth = 1.5; c.fillRect(60, 120, 170, 30); c.strokeRect(60, 120, 170, 30); c.setLineDash([]);
        c.fillStyle = '#222'; c.font = '16px Segoe UI'; c.fillText(s.slice(0, n) + (Math.floor(t * 12) % 2 ? '|' : ''), 68, 141);
        c.fillStyle = SEL; c.beginPath(); c.arc(72, 168, 10, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '13px Segoe UI'; c.fillText('✥', 66, 173); }
      c.fillStyle = BLUE; c.strokeStyle = BLUE_D; c.lineWidth = 1.5; c.font = 'bold 46px Segoe UI, Arial'; c.fillText(s.slice(0, n), 60, 105); c.strokeText(s.slice(0, n), 60, 105);
      cursor(c, t < .15 ? lerp(240, 64, seg(t, 0, .15)) : 64, t < .15 ? lerp(180, 120, seg(t, 0, .15)) : 120, t > .1 && t < .2); },
    position(c, t, W, H) { grid(c, W, H);
      poly(c, rect(150, 60, 90, 70), true, 'rgba(47,155,209,.3)', BLUE_D);
      const k = seg(t, .35, .8), hx = lerp(50, 150, k), hy = lerp(160, 60, k);
      c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.arc(hx, hy, 8, 0, 7); c.moveTo(hx - 13, hy); c.lineTo(hx + 13, hy); c.moveTo(hx, hy - 13); c.lineTo(hx, hy + 13); c.stroke();
      if (t > .3) poly(c, [[50, 160], [150, 60]], false, null, 'rgba(229,56,59,.45)', 1.5, [4, 4]);
      cursor(c, 152, 62, t > .25 && t < .35); },
    measure(c, t, W, H) { grid(c, W, H);
      poly(c, rect(50, 110, 60, 50), true, BLUE, BLUE_D); poly(c, circ(225, 70, 28), true, BLUE, BLUE_D);
      const k = seg(t, .15, .7), x = lerp(110, 225, k), y = lerp(110, 70, k);
      if (t > .12) { poly(c, [[110, 110], [x, y]], false, null, RED, 2, [6, 3]); label(c, (Math.hypot(x - 110, y - 110) / 3).toFixed(1) + ' mm', (110 + x) / 2 - 10, (110 + y) / 2 - 10, RED); }
      c.strokeStyle = '#00b050'; c.lineWidth = 2; c.strokeRect(105, 105, 10, 10);
      cursor(c, x, y, t > .12 && t < .75); },
    offset(c, t, W, H) { grid(c, W, H);
      const base = once('off', () => Geo.polygonPaths(150, 95, 45, 5, true, .5));
      const d = lerp(0, 14, seg(t, .2, .7)); if (d > .5) paths(c, Geo.offset(base, d, 'round'), null, t > .75 ? BLUE_D : GHOST_S, 2, t > .75 ? null : [5, 3]);
      paths(c, base, BLUE, BLUE_D); },
    weld(c, t, W, H) { grid(c, W, H);
      const A = [{ closed: true, pts: circ(125, 95, 45) }], B = [{ closed: true, pts: circ(185, 95, 45) }];
      const U = once('weld', () => Geo.boolean([A, B], [], 'union')); const k = seg(t, .35, .7);
      if (k < 1) { c.globalAlpha = 1 - k; paths(c, A, 'rgba(47,155,209,.55)', BLUE_D); paths(c, B, 'rgba(47,155,209,.55)', BLUE_D); c.globalAlpha = 1; }
      if (k > 0) { c.globalAlpha = k; paths(c, U, BLUE, BLUE_D, 2.5); c.globalAlpha = 1; } },
    subtract(c, t, W, H) { grid(c, W, H);
      const A = [{ closed: true, pts: rect(70, 50, 140, 95) }], B = [{ closed: true, pts: circ(200, 95, 38) }];
      const R = once('sub', () => Geo.boolean([A], [B], 'diff')); const k = seg(t, .35, .7);
      if (k < 1) { c.globalAlpha = 1 - k; paths(c, A, BLUE, BLUE_D); paths(c, B, GHOST, GHOST_S, 2, [5, 3]); c.globalAlpha = 1; }
      if (k > 0) { c.globalAlpha = k; paths(c, R, BLUE, BLUE_D, 2.5); c.globalAlpha = 1; } },
    intersect(c, t, W, H) { grid(c, W, H);
      const A = [{ closed: true, pts: circ(130, 95, 50) }], B = [{ closed: true, pts: circ(180, 95, 50) }];
      const R = once('int', () => Geo.boolean([A], [B], 'inter')); const k = seg(t, .35, .7);
      paths(c, A, null, 'rgba(28,110,152,' + (1 - k * .8) + ')', 2, [5, 3]); paths(c, B, null, 'rgba(28,110,152,' + (1 - k * .8) + ')', 2, [5, 3]);
      paths(c, R, BLUE, BLUE_D, 2.5); },
    gridArray(c, t, W, H) { grid(c, W, H);
      const n = Math.min(12, 1 + Math.floor(seg(t, .1, .8) * 12));
      for (let i = 0; i < n; i++) { const x = 45 + (i % 4) * 55, y = 30 + Math.floor(i / 4) * 52; poly(c, rect(x, y, 40, 38), true, i ? 'rgba(47,155,209,.75)' : BLUE, BLUE_D); } },
    circArray(c, t, W, H) { grid(c, W, H);
      const n = Math.min(8, 1 + Math.floor(seg(t, .1, .8) * 8)); c.fillStyle = '#999'; c.beginPath(); c.arc(150, 95, 3, 0, 7); c.fill();
      for (let i = 0; i < n; i++) { c.save(); c.translate(150, 95); c.rotate(i / 8 * 6.283); poly(c, [[0, -18], [12, -45], [0, -72], [-12, -45]], true, i ? 'rgba(242,182,50,.85)' : '#f2b632', '#b07d10'); c.restore(); } },
    trace(c, t, W, H) { grid(c, W, H);
      c.save(); c.globalAlpha = t > .6 ? .35 : 1; c.fillStyle = '#444'; c.beginPath(); c.arc(110, 95, 42, 0, 7); c.fill(); c.fillRect(165, 55, 80, 80); c.fillStyle = '#f6f7f8'; c.beginPath(); c.arc(110, 95, 18, 0, 7); c.fill(); c.restore();
      const k = seg(t, .25, .75); c.save(); c.beginPath(); c.rect(0, 0, W * k, H); c.clip();
      poly(c, circ(110, 95, 42), true, null, RED, 2.5); poly(c, circ(110, 95, 18), true, null, RED, 2.5); poly(c, rect(165, 55, 80, 80), true, null, RED, 2.5); c.restore();
      if (k > 0 && k < 1) poly(c, [[W * k, 10], [W * k, H - 10]], false, null, 'rgba(229,56,59,.4)', 1, [3, 3]); },
    fillet(c, t, W, H) { grid(c, W, H); const r = lerp(0, 30, seg(t, .2, .7));
      paths(c, Geo.rectPaths(70, 40, 160, 110, r).map(p => ({ closed: true, pts: p.pts })), BLUE, BLUE_D, 2.5); if (r > 1) label(c, 'R ' + (r / 3).toFixed(1) + ' mm', 190, 32, BLUE_D); },
    chamfer(c, t, W, H) { grid(c, W, H); const r = lerp(0, 30, seg(t, .2, .7));
      poly(c, [[70 + r, 40], [230 - r, 40], [230, 40 + r], [230, 150 - r], [230 - r, 150], [70 + r, 150], [70, 150 - r], [70, 40 + r]], true, BLUE, BLUE_D, 2.5); },
  };

  // ---- bara de sus ----
  function doc(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); poly(c, [[0, 0], [42, 0], [56, 14], [56, 70], [0, 70]], true, '#fff', col || '#5b6b7b', 2); poly(c, [[42, 0], [42, 14], [56, 14]], false, null, col || '#5b6b7b', 2);
    c.fillStyle = '#c9d3dc'; for (let i = 0; i < 4; i++) c.fillRect(9, 26 + i * 10, 38 - (i % 2) * 12, 4); c.restore(); }
  const three = [[40, 40, 50, 35, BLUE], [130, 90, 70, 45, '#f2b632'], [215, 55, 45, 60, '#5cb85c']];
  function shapes3(c, list) { list.forEach(([x, y, w, h, col]) => poly(c, rect(x, y, w, h), true, col, 'rgba(0,0,0,.35)', 1.5)); }
  function alignDemo(f) { return (c, t, W, H) => { grid(c, W, H); const k = seg(t, .3, .7);
    const tgt = f(three); shapes3(c, three.map((s, i) => [lerp(s[0], tgt[i][0], k), lerp(s[1], tgt[i][1], k), s[2], s[3], s[4]]));
    if (k > .99) { const g = tgt.guide; if (g) poly(c, g, false, null, RED, 1.5, [5, 4]); } }; }
  const L = three.map(s => s); const minX = 40, maxR = 260, minY = 40, maxB = 135;
  Object.assign(D, {
    alignL: alignDemo(s => { const r = s.map(q => [minX, q[1]]); r.guide = [[minX, 15], [minX, 175]]; return r; }),
    alignR: alignDemo(s => { const r = s.map(q => [maxR - q[2], q[1]]); r.guide = [[maxR, 15], [maxR, 175]]; return r; }),
    alignHC: alignDemo(s => { const r = s.map(q => [150 - q[2] / 2, q[1]]); r.guide = [[150, 15], [150, 175]]; return r; }),
    alignT: alignDemo(s => { const r = s.map(q => [q[0], minY]); r.guide = [[15, minY], [285, minY]]; return r; }),
    alignB: alignDemo(s => { const r = s.map(q => [q[0], maxB - q[3]]); r.guide = [[15, maxB], [285, maxB]]; return r; }),
    alignVC: alignDemo(s => { const r = s.map(q => [q[0], 95 - q[3] / 2]); r.guide = [[15, 95], [285, 95]]; return r; }),
    alignC: alignDemo(s => s.map(q => [150 - q[2] / 2, 95 - q[3] / 2])),
    distH(c, t, W, H) { grid(c, W, H); const k = seg(t, .3, .7); const xs = [30, 70, 95, 230], ws = [40, 30, 35, 40], tx = [30, 102, 166, 230];
      xs.forEach((x, i) => poly(c, rect(lerp(x, tx[i], k), 70, ws[i], 45), true, i % 2 ? '#f2b632' : BLUE, 'rgba(0,0,0,.35)', 1.5));
      if (k > .99) for (let i = 0; i < 3; i++) { const a = tx[i] + ws[i], b = tx[i + 1]; poly(c, [[a, 140], [b, 140]], false, null, RED, 1.5); label(c, '=', (a + b) / 2 - 4, 158, RED); } },
    distV(c, t, W, H) { grid(c, W, H); const k = seg(t, .3, .7); const ys = [15, 45, 65, 140], tys = [15, 57, 99, 140];
      ys.forEach((y, i) => poly(c, rect(115, lerp(y, tys[i], k), 70, 28), true, i % 2 ? '#f2b632' : BLUE, 'rgba(0,0,0,.35)', 1.5)); },
    mirrorH(c, t, W, H) { grid(c, W, H); const k = Math.cos(seg(t, .3, .7) * Math.PI); c.save(); c.translate(150, 95); c.scale(k, 1);
      poly(c, [[-60, 50], [-60, -50], [10, -50], [10, -25], [-30, -25], [-30, -10], [0, -10], [0, 12], [-30, 12], [-30, 50]], true, BLUE, BLUE_D); c.restore(); poly(c, [[150, 20], [150, 170]], false, null, RED, 1.5, [5, 4]); },
    mirrorV(c, t, W, H) { grid(c, W, H); const k = Math.cos(seg(t, .3, .7) * Math.PI); c.save(); c.translate(150, 95); c.scale(1, k);
      poly(c, [[-60, 50], [-60, -50], [10, -50], [10, -25], [-30, -25], [-30, -10], [0, -10], [0, 12], [-30, 12], [-30, 50]], true, BLUE, BLUE_D); c.restore(); poly(c, [[60, 95], [240, 95]], false, null, RED, 1.5, [5, 4]); },
    rotR(c, t, W, H) { grid(c, W, H); c.save(); c.translate(150, 95); c.rotate(seg(t, .3, .7) * Math.PI / 2);
      poly(c, [[-50, 40], [-50, -40], [10, -40], [10, -15], [-25, -15], [-25, 40]], true, BLUE, BLUE_D); c.restore(); c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.arc(150, 95, 70, -1.3, -0.2); c.stroke(); },
    rotL(c, t, W, H) { grid(c, W, H); c.save(); c.translate(150, 95); c.rotate(-seg(t, .3, .7) * Math.PI / 2);
      poly(c, [[-50, 40], [-50, -40], [10, -40], [10, -15], [-25, -15], [-25, 40]], true, BLUE, BLUE_D); c.restore(); c.strokeStyle = RED; c.lineWidth = 2; c.beginPath(); c.arc(150, 95, 70, -2.9, -1.8); c.stroke(); },
    group(c, t, W, H) { grid(c, W, H); const k = seg(t, .35, .55), m = seg(t, .6, .9) * 60;
      poly(c, rect(70 + (k ? m : 0), 60, 50, 50), true, BLUE, BLUE_D); poly(c, circ(170 + (k ? m : 0), 85, 28), true, '#f2b632', '#b07d10');
      if (k > 0) { c.globalAlpha = k; handles(c, 70 + m, 57, 128, 56); c.globalAlpha = 1; } },
    ungroup(c, t, W, H) { grid(c, W, H); const k = seg(t, .3, .45), m = seg(t, .55, .9);
      poly(c, rect(70, 60 - m * 25, 50, 50), true, BLUE, BLUE_D); poly(c, circ(170 + m * 50, 85 + m * 25, 28), true, '#f2b632', '#b07d10');
      if (k < 1) { c.globalAlpha = 1 - k; handles(c, 70, 57, 128, 56); c.globalAlpha = 1; }
      if (m > 0) { handles(c, 70, 35, 50, 50); handles(c, 192, 82, 56, 56); } },
    pageCenter(c, t, W, H) { grid(c, W, H); poly(c, rect(20, 15, 260, 160), true, null, '#9aa7b3', 1.5, [6, 4]); poly(c, [[150, 85], [150, 105]], false, null, RED, 1); poly(c, [[140, 95], [160, 95]], false, null, RED, 1);
      const k = seg(t, .3, .7); poly(c, circ(lerp(60, 150, k), lerp(50, 95, k), 25), true, BLUE, BLUE_D); },
    zoomIn(c, t, W, H) { const s = lerp(1, 2.2, seg(t, .2, .7)); c.save(); c.translate(150, 95); c.scale(s, s); c.translate(-150, -95); grid(c, W, H); poly(c, circ(150, 95, 30), true, BLUE, BLUE_D); poly(c, rect(140, 85, 20, 20), true, '#fff', BLUE_D, 1); c.restore(); label(c, '+', 270, 25, RED); },
    zoomOut(c, t, W, H) { const s = lerp(2.2, 1, seg(t, .2, .7)); c.save(); c.translate(150, 95); c.scale(s, s); c.translate(-150, -95); grid(c, W, H); poly(c, circ(150, 95, 30), true, BLUE, BLUE_D); poly(c, rect(140, 85, 20, 20), true, '#fff', BLUE_D, 1); c.restore(); label(c, '−', 270, 25, RED); },
    zoomFit(c, t, W, H) { const s = lerp(2.5, 1, seg(t, .2, .7)); c.save(); c.translate(60, 140); c.scale(s, s); c.translate(-60, -140); grid(c, W, H); poly(c, rect(30, 20, 240, 150), true, 'rgba(255,255,255,.6)', '#5b6b7b', 2); poly(c, circ(80, 120, 20), true, BLUE, BLUE_D); c.restore(); },
    zoomSel(c, t, W, H) { const k = seg(t, .3, .75), s = lerp(1, 3, k); c.save(); c.translate(lerp(0, -(220 * 3 - 150), k), lerp(0, -(60 * 3 - 95), k)); c.scale(s, s); grid(c, W, H);
      poly(c, rect(40, 100, 50, 50), true, '#f2b632', '#b07d10'); poly(c, circ(220, 60, 15), true, BLUE, BLUE_D); handles(c, 205, 45, 30, 30); c.restore(); },
    undo(c, t, W, H) { grid(c, W, H); const k = seg(t, .45, .75); poly(c, circ(150, 95, 40), true, BLUE, BLUE_D); if (k < 1) { c.globalAlpha = 1 - k; poly(c, rect(170, 60, 70, 60), true, '#f2b632', '#b07d10'); c.globalAlpha = 1; }
      c.strokeStyle = RED; c.lineWidth = 3; c.beginPath(); c.arc(60, 60, 25, 3.5, 6.2); c.stroke(); poly(c, [[30, 46], [37, 62], [48, 50]], true, RED); },
    redo(c, t, W, H) { grid(c, W, H); const k = seg(t, .45, .75); poly(c, circ(150, 95, 40), true, BLUE, BLUE_D); if (k > 0) { c.globalAlpha = k; poly(c, rect(170, 60, 70, 60), true, '#f2b632', '#b07d10'); c.globalAlpha = 1; }
      c.strokeStyle = RED; c.lineWidth = 3; c.beginPath(); c.arc(240, 60, 25, 3.2, 5.9); c.stroke(); poly(c, [[270, 46], [263, 62], [252, 50]], true, RED); },
    copy(c, t, W, H) { grid(c, W, H); poly(c, rect(60, 60, 60, 60), true, BLUE, BLUE_D); const k = seg(t, .4, .8); if (t > .3) { poly(c, rect(lerp(60, 180, k), lerp(60, 80, k), 60, 60), true, 'rgba(47,155,209,.7)', BLUE_D, 2, k < 1 ? [5, 3] : null); } },
    paste(c, t, W, H) { grid(c, W, H); poly(c, rect(115, 20, 70, 26), true, '#e8edf2', '#9aa7b3', 1); label(c, 'memorie', 124, 38, '#5b6b7b'); const k = seg(t, .3, .7);
      poly(c, rect(130, lerp(24, 110, k), 40, lerp(18, 50, k)), true, BLUE, BLUE_D); },
    cut(c, t, W, H) { grid(c, W, H); poly(c, rect(115, 20, 70, 26), true, '#e8edf2', '#9aa7b3', 1); const k = seg(t, .3, .7);
      poly(c, rect(130, lerp(110, 24, k), 40, lerp(50, 18, k)), true, BLUE, BLUE_D); poly(c, circ(70, 130, 22), true, '#f2b632', '#b07d10'); },
    delete(c, t, W, H) { grid(c, W, H); const k = seg(t, .35, .7); poly(c, circ(80, 95, 30), true, '#f2b632', '#b07d10');
      c.save(); c.globalAlpha = 1 - k; c.translate(190, 95); c.scale(1 - k * .6, 1 - k * .6); poly(c, rect(-35, -35, 70, 70), true, BLUE, BLUE_D); handles(c, -35, -35, 70, 70); c.restore(); },
    new(c, t, W, H) { grid(c, W, H); const k = seg(t, .3, .6); c.globalAlpha = 1 - k; poly(c, circ(90, 95, 30), true, BLUE, BLUE_D); poly(c, rect(170, 60, 70, 60), true, '#f2b632', '#b07d10'); c.globalAlpha = 1;
      if (t > .6) doc(c, 122, 55, seg(t, .6, .8), BLUE_D); },
    open(c, t, W, H) { grid(c, W, H); const k = seg(t, .25, .65); doc(c, lerp(30, 122, k), lerp(110, 55, k), lerp(.6, 1, k)); if (t > .7) { c.globalAlpha = seg(t, .7, .85); label(c, 'proiect.bcs', 115, 145, BLUE_D); c.globalAlpha = 1; } },
    save(c, t, W, H) { grid(c, W, H); doc(c, 122, 40, 1); const k = seg(t, .3, .7); c.fillStyle = '#e8edf2'; c.fillRect(70, 150, 160, 10); c.fillStyle = '#5cb85c'; c.fillRect(70, 150, 160 * k, 10); if (k > .99) label(c, '✓ salvat', 125, 140, '#3b8a3b'); },
    import(c, t, W, H) { grid(c, W, H); poly(c, rect(150, 25, 130, 140), true, 'rgba(255,255,255,.6)', '#9aa7b3', 1.5, [5, 4]); const k = seg(t, .25, .65);
      c.save(); c.translate(lerp(40, 190, k), lerp(70, 70, k)); poly(c, circ(0, 0, 18), true, RED, '#a32'); poly(c, rect(15, 15, 30, 30), true, '#5cb85c', '#3b7'); c.restore();
      if (k < 1) { poly(c, [[30, 140], [120, 140]], false, null, '#5b6b7b', 3); poly(c, [[120, 140], [110, 133], [110, 147]], true, '#5b6b7b'); } },
    camTab(c, t, W, H) { c.fillStyle = '#7d6a55'; c.fillRect(0, 0, W, H); c.fillStyle = '#9c8466'; for (let i = 0; i < 12; i++) c.fillRect(0, i * 16, W, 3);
      poly(c, circ(150, 95, 35), true, null, '#2d7ff9', 2.5, [6, 4]); const k = Math.floor(t * 8) % 2; c.fillStyle = k ? RED : '#600'; c.beginPath(); c.arc(270, 20, 6, 0, 7); c.fill(); label(c, 'LIVE', 228, 25, '#fff'); },
    device(c, t, W, H) { grid(c, W, H); const w = lerp(120, 240, seg(t, .2, .6)), h = lerp(80, 150, seg(t, .2, .6)); poly(c, rect(30, 20, w, h), true, 'rgba(255,255,255,.5)', '#5b6b7b', 2);
      label(c, Math.round(w * 1.7) + ' × ' + Math.round(h * 2.7) + ' mm', 40 + w / 2 - 40, 15 + h / 2 + 8, '#5b6b7b'); c.fillStyle = RED; c.beginPath(); c.arc(30, 20 + h, 5, 0, 7); c.fill(); label(c, '0,0', 36, 14 + h, RED); },
    optimize(c, t, W, H) { grid(c, W, H); poly(c, rect(50, 30, 200, 130), true, null, BLUE_D, 2); poly(c, circ(110, 95, 25), true, null, BLUE_D, 2); poly(c, circ(190, 95, 25), true, null, BLUE_D, 2);
      const k = seg(t, .05, .9); const steps = [['in1', 0, .33], ['in2', .33, .66], ['out', .66, 1]];
      if (k > 0) { c.save(); c.beginPath(); c.arc(110, 95, 25, 0, Math.min(1, k / .33) * 6.283); c.strokeStyle = RED; c.lineWidth = 3; c.stroke(); c.restore(); label(c, '1', 105, 100, RED); }
      if (k > .33) { c.beginPath(); c.arc(190, 95, 25, 0, Math.min(1, (k - .33) / .33) * 6.283); c.strokeStyle = RED; c.lineWidth = 3; c.stroke(); label(c, '2', 185, 100, RED); }
      if (k > .66) { const f = (k - .66) / .34, P = rect(50, 30, 200, 130).concat([[50, 30]]); const L = 660 * f; let acc = 0; c.beginPath(); c.moveTo(50, 30); for (let i = 1; i < P.length; i++) { const d = Geo.dist(P[i - 1], P[i]); if (acc + d > L) { const q = (L - acc) / d; c.lineTo(lerp(P[i - 1][0], P[i][0], q), lerp(P[i - 1][1], P[i][1], q)); break; } c.lineTo(P[i][0], P[i][1]); acc += d; } c.strokeStyle = RED; c.lineWidth = 3; c.stroke(); label(c, '3', 40, 25, RED); } },
    grbl(c, t, W, H) { c.fillStyle = '#1e1e1e'; c.fillRect(0, 0, W, H); const L = ['$$', '$30=1000', '$31=0', '$32=1', '$110=6000', '$111=6000', '$130=410', '$131=410', 'ok'];
      const n = Math.floor(seg(t, .05, .8) * L.length); c.font = '13px Consolas, monospace'; L.slice(0, n).forEach((l, i) => { c.fillStyle = i ? (l === 'ok' ? '#6ee07a' : '#ddd') : '#4fc3f7'; c.fillText(l, 16, 22 + i * 18); }); },
    preview(c, t, W, H) { grid(c, W, H); const k = seg(t, .05, .9); const P = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.283; P.push([110 + 45 * Math.cos(a), 95 + 45 * Math.sin(a)]); } const R = rect(190, 50, 80, 90).concat([[190, 50]]);
      const draw = (pts, f, col, w, dash) => { const n = Math.floor(pts.length * f); if (n > 1) poly(c, pts.slice(0, n), false, null, col, w, dash); };
      draw(P, Math.min(1, k / .45), '#222', 2.5); if (k > .45) { poly(c, [[155, 95], [190, 50]], false, null, RED, 1, [3, 3]); draw(R, (k - .5) / .5, '#222', 2.5); }
      c.fillStyle = '#e8edf2'; c.fillRect(20, 172, 260, 8); c.fillStyle = '#2d7ff9'; c.fillRect(20, 172, 260 * k, 8); label(c, '0:' + String(Math.round(k * 42)).padStart(2, '0'), 250, 165, '#5b6b7b'); },
    matTest(c, t, W, H) { c.fillStyle = '#d9b98c'; c.fillRect(0, 0, W, H); const n = Math.floor(seg(t, .05, .85) * 25);
      for (let i = 0; i < n; i++) { const x = i % 5, y = Math.floor(i / 5); const v = 230 - (x * 28 + y * 14); c.fillStyle = `rgb(${v * .8},${v * .6},${v * .4})`; c.fillRect(60 + x * 38, 15 + y * 34, 30, 26); }
      label(c, 'putere →', 120, 186, '#5a3d1e'); c.save(); c.translate(40, 120); c.rotate(-Math.PI / 2); label(c, 'viteză →', 0, 0, '#5a3d1e'); c.restore(); },
  });
  return D;
})();
