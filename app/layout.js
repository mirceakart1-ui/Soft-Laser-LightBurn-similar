// Bare de unelte mutabile (trage de liniuța punctată) + resetarea aranjării ferestrelor
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const BARS = ['toolbar', 'numbar', 'tools'];
  // ce bare pot primi grupuri din ce bare (grupurile de câmpuri numerice rămân în bara lor)
  // orice grup poate merge în orice bară; doar câmpurile mari (poziție / text) nu încap în coloana îngustă din stânga
  const canDrop = (from, to) => !(from === 'numbar' && to === 'tools');
  const groups = {}; // id -> element
  const defaults = {};

  // 1) împachetează fiecare liniuță + ce urmează după ea într-un grup
  BARS.forEach(bid => {
    const bar = $(bid); if (!bar) return; defaults[bid] = [];
    const kids = [...bar.children]; let g = null, n = 0;
    for (const el of kids) {
      if (el.classList.contains('grip') || el.classList.contains('hgrip')) {
        g = document.createElement('div'); g.className = 'tgroup'; g.dataset.g = bid + '-' + n++; bar.insertBefore(g, el);
        groups[g.dataset.g] = g; defaults[bid].push(g.dataset.g);
        el.className = 'grip'; el.title = 'Trage ca să muți grupul de butoane'; g.appendChild(el); continue;
      }
      if (el.classList.contains('grow')) { g = null; continue; }
      if (g) g.appendChild(el);
    }
  });

  const home = g => g.dataset.g.split('-')[0];
  // magnet: insula se lipește de marginile zonei de lucru și de celelalte insule; pe marginile din stânga/dreapta devine verticală
  const SNAP = 22;
  function snapFloat(fb, x, y) {
    const cw = $('canvasWrap').getBoundingClientRect(); let w = fb.offsetWidth, h = fb.offsetHeight, side = null;
    const vertNow = fb.classList.contains('vert');
    // aproape de o margine sau trecut de ea = se lipește de margine
    if (x < cw.left + SNAP && x > cw.left - 200) { x = cw.left + 3; side = 'l'; }
    else if (x + w > cw.right - SNAP && x + w < cw.right + 300) { x = cw.right - w - 3; side = 'r'; }
    if (y < cw.top + SNAP && y > cw.top - 120) { y = cw.top + 3; side = side || 't'; }
    else if (y + h > cw.bottom - SNAP && y + h < cw.bottom + 200) { y = cw.bottom - h - 3; side = side || 'b'; }
    document.querySelectorAll('.floatbar').forEach(o => { if (o === fb) return; const r = o.getBoundingClientRect();
      if (Math.abs(x - r.right) < SNAP && y < r.bottom && y + h > r.top) { x = r.right + 2; side = side || 'f'; }
      if (Math.abs(x + w - r.left) < SNAP && y < r.bottom && y + h > r.top) { x = r.left - w - 2; side = side || 'f'; }
      if (Math.abs(y - r.bottom) < SNAP && x < r.right && x + w > r.left) { y = r.bottom + 2; side = side || 'f'; }
      if (Math.abs(y + h - r.top) < SNAP && x < r.right && x + w > r.left) { y = r.top - h - 2; side = side || 'f'; } });
    const vert = (side === 'l' || side === 'r') && fb.querySelector('.tgroup') && home(fb.querySelector('.tgroup')) !== 'numbar';
    if (vert !== vertNow) { fb.classList.toggle('vert', vert); w = fb.offsetWidth; h = fb.offsetHeight; }
    if (side === 'r') x = cw.right - w - 3; if (y + h > cw.bottom - 3) y = Math.max(cw.top + 3, cw.bottom - h - 3);
    return { x, y, side };
  }
  function floatGroup(g, x, y) {
    let fb = g.parentElement && g.parentElement.classList.contains('floatbar') ? g.parentElement : null;
    if (!fb) { fb = document.createElement('div'); fb.className = 'floatbar ' + (home(g) === 'numbar' ? 'fnum' : 'ftb'); document.body.appendChild(fb); fb.appendChild(g); }
    const r = fb.getBoundingClientRect(); x = Math.max(0, Math.min(innerWidth - Math.max(60, r.width), x)); y = Math.max(26, Math.min(innerHeight - Math.max(30, r.height), y));
    fb.style.left = x + 'px'; fb.style.top = y + 'px'; return fb;
  }
  const cleanFloats = () => document.querySelectorAll('.floatbar').forEach(f => { if (!f.querySelector('.tgroup')) f.remove(); });
  function place(bid, ids) {
    const bar = $(bid); const anchor = bar.querySelector(':scope > .grow, :scope > .pinBtn');
    ids.forEach(id => { const g = groups[id]; if (g) bar.insertBefore(g, anchor || null); }); cleanFloats();
  }
  function apply(lay) {
    BARS.forEach(bid => { if (lay[bid]) place(bid, lay[bid]); });
    (lay.float || []).forEach(f => { const g = groups[f.id]; if (g) { const fb = floatGroup(g, f.x, f.y); fb.classList.toggle('vert', !!f.v); } });
    // grupuri care nu apar în aranjarea salvată (versiune nouă) rămân în bara lor implicită
    const inLay = id => BARS.some(b => (lay[b] || []).includes(id)) || (lay.float || []).some(f => f.id === id);
    BARS.forEach(bid => defaults[bid].forEach(id => { if (!inLay(id)) place(bid, [id]); }));
    refreshBars();
  }
  function current() { const o = {}; BARS.forEach(bid => { o[bid] = [...$(bid).querySelectorAll(':scope > .tgroup')].map(g => g.dataset.g); });
    o.float = [...document.querySelectorAll('.floatbar')].map(f => { const g = f.querySelector('.tgroup'); return g && { id: g.dataset.g, x: parseFloat(f.style.left) || 0, y: parseFloat(f.style.top) || 0, v: f.classList.contains('vert') }; }).filter(Boolean); return o; }
  function refreshBars() { BARS.forEach(bid => $(bid).classList.toggle('empty', !$(bid).querySelector(':scope > .tgroup'))); setTimeout(() => LC.resize && LC.resize(), 0); }
  const saved = LC.store('barLayout', null); if (saved) apply(saved); else refreshBars();

  // 2) tragere
  let drag = null;
  const ind = document.createElement('div'); ind.id = 'dropInd'; ind.className = 'hidden'; document.body.appendChild(ind);
  function target(x, y, from) {
    for (const bid of BARS) {
      const bar = $(bid), r = bar.getBoundingClientRect(); if (!canDrop(from, bid)) continue;
      const pad = bid === 'tools' ? 30 : 14;
      if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) continue;
      const vert = bid === 'tools'; const gs = [...bar.querySelectorAll(':scope > .tgroup')].filter(g => g !== drag.g);
      let before = null, line = null;
      for (const g of gs) { const gr = g.getBoundingClientRect(); const mid = vert ? (gr.top + gr.bottom) / 2 : (gr.left + gr.right) / 2;
        if ((vert ? y : x) < mid) { before = g; line = vert ? { x: r.left + 2, y: gr.top - 2, w: r.width - 4, h: 3 } : { x: gr.left - 2, y: r.top + 4, w: 3, h: r.height - 8 }; break; } }
      if (!before) { const last = gs[gs.length - 1], lr = last ? last.getBoundingClientRect() : null;
        line = vert ? { x: r.left + 2, y: (lr ? lr.bottom : r.top) + 1, w: r.width - 4, h: 3 } : { x: (lr ? lr.right : r.left) + 1, y: r.top + 4, w: 3, h: r.height - 8 }; }
      return { bid, before, line };
    }
    return null;
  }
  const ghost = document.createElement('div'); ghost.id = 'barGhost'; ghost.className = 'hidden'; document.body.appendChild(ghost);
  document.addEventListener('mousedown', e => {
    const gr = e.target.closest('.tgroup > .grip'); if (!gr || e.button !== 0) return; e.preventDefault();
    const g = gr.parentElement, r = g.getBoundingClientRect(), fb = g.parentElement.classList.contains('floatbar') ? g.parentElement : null;
    drag = { g, from: home(g), fb, x0: e.clientX, y0: e.clientY, gx: e.clientX - (fb ? fb.getBoundingClientRect().left : r.left), gy: e.clientY - (fb ? fb.getBoundingClientRect().top : r.top), on: false, t: null };
  });
  let lastBar = null;
  document.addEventListener('mousemove', e => {
    if (!drag) return;
    if (!drag.on && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 4) return;
    if (!drag.on) { drag.on = true; document.body.classList.add('barDrag'); ghost.innerHTML = ''; const cl = drag.g.cloneNode(true); cl.querySelectorAll('[id]').forEach(n => n.removeAttribute('id')); ghost.appendChild(cl); if (!drag.fb) drag.g.classList.add('dragging'); }
    drag.t = target(e.clientX, e.clientY, drag.from);
    if (lastBar) lastBar.classList.remove('barTarget'); lastBar = null;
    if (drag.t) { const l = drag.t.line; Object.assign(ind.style, { left: l.x + 'px', top: l.y + 'px', width: l.w + 'px', height: l.h + 'px' }); ind.classList.remove('hidden'); lastBar = $(drag.t.bid); lastBar.classList.add('barTarget'); }
    else ind.classList.add('hidden');
    const x = e.clientX - drag.gx, y = e.clientY - drag.gy;
    if (drag.fb && !drag.t) { const sn = snapFloat(drag.fb, x, y); drag.fb.style.left = sn.x + 'px'; drag.fb.style.top = sn.y + 'px'; ghost.classList.add('hidden'); drag.fb.style.opacity = 1;
      drag.fb.classList.toggle('snapped', !!sn.side); }
    else { if (drag.fb) drag.fb.style.opacity = .3; ghost.style.left = x + 'px'; ghost.style.top = y + 'px'; ghost.classList.remove('hidden'); ghost.classList.toggle('docking', !!drag.t); }
  });
  document.addEventListener('mouseup', e => {
    if (!drag) return; const d = drag; drag = null; ind.classList.add('hidden'); ghost.classList.add('hidden'); d.g.classList.remove('dragging'); document.body.classList.remove('barDrag'); if (lastBar) lastBar.classList.remove('barTarget'); lastBar = null;
    if (d.fb) d.fb.style.opacity = '';
    if (!d.on) return;
    if (d.t) { const bar = $(d.t.bid); bar.insertBefore(d.g, d.t.before || bar.querySelector(':scope > .grow, :scope > .pinBtn') || null); cleanFloats(); }
    else { const fb = floatGroup(d.g, e.clientX - d.gx, e.clientY - d.gy); if (!d.fb) { const sn = snapFloat(fb, parseFloat(fb.style.left), parseFloat(fb.style.top)); fb.style.left = sn.x + 'px'; fb.style.top = sn.y + 'px'; } fb.classList.remove('snapped'); }
    LC.save('barLayout', current()); refreshBars(); LC.ui.updateDim && LC.ui.updateDim();
  });
  window.addEventListener('resize', () => document.querySelectorAll('.floatbar').forEach(f => { const g = f.querySelector('.tgroup'); if (g) floatGroup(g, parseFloat(f.style.left) || 0, parseFloat(f.style.top) || 0); }));

  // 3) resetare: bare, lățimea panoului din dreapta, împărțirea sus/jos, ferestre pliate, filele active
  LC.ui.resetLayout = () => {
    apply(Object.assign({ float: [] }, defaults)); cleanFloats(); localStorage.removeItem('lasercerc2.barLayout');
    ['sideW', 'topH', 'docks'].forEach(k => localStorage.removeItem('lasercerc2.' + k));
    $('side').style.width = ''; $('dockTop').style.flex = '';
    document.querySelectorAll('.dock').forEach(d => d.classList.remove('collapsed'));
    LC.ui.run('tab:cuts'); LC.ui.run('ltab:laser');
    setTimeout(() => { LC.resize && LC.resize(); LC.fit && LC.fit(); }, 0);
    LC.toast && LC.toast('Ferestrele și barele au revenit la aranjarea inițială');
  };
  LC.ui.CMD.resetLayout = LC.ui.resetLayout;
  LC.ui.barLayout = current;
})();
