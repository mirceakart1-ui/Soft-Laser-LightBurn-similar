// Comenzi indisponibile „în umbră” + butoane de format text în stil Word
'use strict';
(() => {
  const $ = id => document.getElementById(id), S = LC.S, ui = LC.ui;
  // ---- motivul pentru care o comandă nu se poate folosi acum ('' = disponibilă) ----
  function ctx() {
    const sel = LC.selObjs(), vec = sel.filter(o => o.type === 'vector').length, img = sel.filter(o => o.type === 'image').length, locked = sel.some(o => o.locked);
    return { sel, n: sel.length, vec, img, locked, con: !!(LC.grbl && LC.grbl.connected), objs: S.objects.length, txt: sel.some(o => o.text), grp: sel.some(o => o.group), anyVec: S.objects.some(o => o.type === 'vector') };
  }
  const NEED1 = 'Selectează întâi o formă', NEED2 = 'Selectează cel puțin 2 forme', NEEDV2 = 'Selectează cel puțin 2 forme vectoriale (nu imagini)', NOCON = 'Laserul nu e conectat – alege portul din panoul Laser';
  const R = {
    undo: c => S.undo.length ? '' : 'Nu ai nimic de anulat', redo: c => S.redo.length ? '' : 'Nu ai nimic de refăcut',
    cut: c => !c.n ? NEED1 : c.locked ? 'Selecția conține forme blocate' : '', copy: c => c.n ? '' : NEED1, duplicate: c => c.n ? '' : NEED1,
    delete: c => !c.n ? NEED1 : c.locked ? 'Selecția conține forme blocate' : '', pageCenter: c => c.n ? '' : NEED1, zoomSel: c => c.n ? '' : NEED1,
    group: c => c.n > 1 ? '' : NEED2, ungroup: c => c.grp ? '' : 'Selecția nu conține niciun grup',
    mirrorH: c => c.n ? '' : NEED1, mirrorV: c => c.n ? '' : NEED1, rotR: c => c.n ? '' : NEED1, rotL: c => c.n ? '' : NEED1,
    alignL: c => c.n > 1 ? '' : NEED2, alignR: c => c.n > 1 ? '' : NEED2, alignHC: c => c.n > 1 ? '' : NEED2, alignT: c => c.n > 1 ? '' : NEED2, alignB: c => c.n > 1 ? '' : NEED2, alignVC: c => c.n > 1 ? '' : NEED2, alignC: c => c.n > 1 ? '' : NEED2,
    distH: c => c.n > 2 ? '' : 'Selectează cel puțin 3 forme', distV: c => c.n > 2 ? '' : 'Selectează cel puțin 3 forme', distHC: c => c.n > 2 ? '' : 'Selectează cel puțin 3 forme', distVC: c => c.n > 2 ? '' : 'Selectează cel puțin 3 forme',
    sameW: c => c.n > 1 ? '' : NEED2, sameH: c => c.n > 1 ? '' : NEED2,
    weld: c => c.vec > 1 ? '' : NEEDV2, subtract: c => c.vec > 1 ? '' : NEEDV2, intersect: c => c.vec > 1 ? '' : NEEDV2,
    offset: c => c.vec ? '' : 'Selectează o formă vectorială', fillet: c => c.vec ? '' : 'Selectează o formă vectorială', chamfer: c => c.vec ? '' : 'Selectează o formă vectorială',
    nodesAtX: c => c.vec ? '' : 'Selectează liniile / formele vectoriale', breakApart: c => c.vec ? '' : 'Selectează o formă vectorială', combine: c => c.vec > 1 ? '' : NEEDV2, closePaths: c => c.vec ? '' : 'Selectează o formă vectorială', simplify: c => c.vec ? '' : 'Selectează o formă vectorială',
    gridArray: c => c.n ? '' : NEED1, circArray: c => c.n ? '' : NEED1, trace: c => c.img ? '' : 'Selectează o imagine (importă întâi o poză)', imgAdjust: c => c.img ? '' : 'Selectează o imagine',
    textToPath: c => c.txt || c.img ? '' : 'Selectează un text', lock: c => c.n ? '' : NEED1, unlock: c => c.locked ? '' : 'Nu ai forme blocate selectate',
    mirrorLine: c => c.n ? '' : NEED1, twoPoint: c => c.n ? '' : NEED1, dockL: c => c.n > 1 ? '' : NEED2, dockR: c => c.n > 1 ? '' : NEED2, dockU: c => c.n > 1 ? '' : NEED2, dockD: c => c.n > 1 ? '' : NEED2,
    toFront: c => c.n ? '' : NEED1, toBack: c => c.n ? '' : NEED1, breakNode: c => S.tool === 'node' ? '' : 'Funcționează doar în editarea nodurilor',
    selInside: c => c.n ? '' : NEED1, selSmaller: c => c.n ? '' : NEED1,
    preview: c => c.objs ? '' : 'Nu ai nimic desenat', exportSvg: c => c.objs ? '' : 'Nu ai nimic desenat', saveGcode: c => c.objs ? '' : 'Nu ai nimic desenat',
    grbl: c => c.con ? '' : NOCON, frame: c => !c.con ? NOCON : !c.objs ? 'Nu ai nimic desenat' : '', start: c => !c.con ? NOCON : !c.objs ? 'Nu ai nimic desenat' : '', pause: c => c.con ? '' : NOCON, stop: c => c.con ? '' : NOCON, moveTo: c => c.con ? '' : NOCON, runFile: c => c.con ? '' : NOCON,
    'tool:node': c => c.vec === 1 && c.n === 1 ? '' : 'Selectează o singură formă vectorială', 'tool:trim': c => c.anyVec ? '' : 'Nu ai linii de tăiat',
    // panoul laser
    btnFrame: c => !c.con ? NOCON : !c.objs ? 'Nu ai nimic desenat' : '', btnFrameHull: c => !c.con ? NOCON : !c.objs ? 'Nu ai nimic desenat' : '', btnPause: c => c.con ? '' : NOCON, btnStop: c => c.con ? '' : NOCON,
    btnHome: c => c.con ? '' : NOCON, btnGoOrigin: c => c.con ? '' : NOCON, btnRunFile: c => c.con ? '' : NOCON, btnSendFile: c => c.objs ? '' : 'Nu ai nimic desenat', btnStart: c => !c.con ? NOCON : !c.objs ? 'Nu ai nimic desenat' : '',
  };
  ui.cmdReason = (cmd, c) => { const f = R[cmd]; if (!f) return ''; try { return f(c || ctx()) || ''; } catch (e) { return ''; } };
  // elementele din interfață legate de comenzi
  function targets() {
    const list = [];
    document.querySelectorAll('#toolbar [data-cmd], #tools [data-cmd], .floatbar [data-cmd]').forEach(el => list.push([el, el.dataset.cmd]));
    document.querySelectorAll('[data-tool="node"], [data-tool="trim"]').forEach(el => list.push([el, 'tool:' + el.dataset.tool]));
    ['btnFrame', 'btnFrameHull', 'btnPause', 'btnStop', 'btnHome', 'btnGoOrigin', 'btnRunFile', 'btnSendFile', 'btnStart'].forEach(id => $(id) && list.push([$(id), id]));
    document.querySelectorAll('#ltab-laser .ovr button, #tab-move button').forEach(el => list.push([el, '__con']));
    return list;
  }
  R.__con = c => c.con ? '' : NOCON;
  let last = '';
  function update() {
    const c = ctx(); const sig = [c.n, c.vec, c.img, c.locked, c.con, c.objs, c.grp, c.txt, S.undo.length, S.redo.length, S.tool].join();
    if (sig === last) return; last = sig;
    targets().forEach(([el, cmd]) => { const why = R[cmd] ? (R[cmd](c) || '') : ''; const on = el.classList.contains('on');
      el.classList.toggle('dim', !!why && !on); if (why) el.dataset.why = why; else delete el.dataset.why; });
  }
  setInterval(() => { if (!document.hidden) update(); }, LC.S.lowPower ? 600 : 300); ['mouseup', 'keyup'].forEach(ev => document.addEventListener(ev, () => setTimeout(update, 0)));
  ui.updateDim = () => { last = ''; update(); };
  // clic pe o comandă indisponibilă: explică de ce, nu face nimic
  document.addEventListener('click', e => { const el = e.target.closest('.dim[data-why]'); if (!el) return; e.preventDefault(); e.stopImmediatePropagation(); LC.toast(el.dataset.why); }, true);
  document.addEventListener('mousedown', e => { const el = e.target.closest('.dim[data-why]'); if (el && el.closest('#tools, #toolbar, .floatbar')) e.stopImmediatePropagation(); }, true);

  // ---- butoane de format text în stil Word (B, I, Aa, sudat) ----
  const FMT = [['tbBold', '<b style="font-family:Georgia,\'Times New Roman\',serif;font-size:16px">B</b>', 'Îngroșat (Ctrl+B)'], ['tbItalic', '<i style="font-family:Georgia,\'Times New Roman\',serif;font-size:16px;font-weight:600">I</i>', 'Înclinat'],
    ['tbUpper', '<span style="font-family:Georgia,\'Times New Roman\',serif;font-size:14px">A<small style="font-size:11px">a</small></span>', 'Majuscule (Aa)'],
    ['tbWeld', '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 6.8A6 6 0 1 0 12 17.2 6 6 0 1 0 12 6.8z" fill="#4fa3e0" fill-opacity=".5" stroke="#4fa3e0" stroke-width="1.8"/></svg>', 'Sudat – literele lipite devin un singur contur']];
  const fbar = document.createElement('div'); fbar.className = 'fmtbar';
  FMT.forEach(([id, html, tip]) => { const cb = $(id); if (!cb) return; const b = document.createElement('button'); b.className = 'fmtBtn'; b.dataset.for = id; b.innerHTML = html; b.title = tip; b.tabIndex = -1;
    b.onmousedown = e => e.preventDefault(); b.onclick = () => { if ($('textBar').classList.contains('disabled') && !S.textDef) return; cb.checked = !cb.checked; cb.dispatchEvent(new Event('change', { bubbles: true })); sync(); };
    fbar.appendChild(b); });
  const firstChk = $('tbBold').closest('.tchk'); firstChk.parentNode.insertBefore(fbar, firstChk);
  document.querySelectorAll('#textBar .tchk').forEach(t => t.classList.add('hidden'));
  function sync() { fbar.querySelectorAll('.fmtBtn').forEach(b => b.classList.toggle('on', $(b.dataset.for).checked)); }
  setInterval(() => { if (!document.hidden) sync(); }, 300); sync();
  document.addEventListener('keydown', e => { if (!e.ctrlKey || e.shiftKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'b' && LC.selObjs().some(o => o.text)) { e.preventDefault(); fbar.querySelector('[data-for=tbBold]').click(); } });

  // ---- aliniere text și text pe arc: butoane cu iconițe în loc de liste ----
  const sv = (d, extra = '') => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${d ? `<path d="${d}"/>` : ''}${extra}</svg>`;
  const AY = y => sv('M6.5 19 12 5.5 17.5 19M8.6 14h6.8', `<path d="M2 ${y}h20" stroke="#e5534b" stroke-width="1.6"/>`);
  const SEG = {
    tbAlignX: [['left', sv('M3 5h18M3 9.5h12M3 14h18M3 18.5h10'), 'Aliniere la stânga'], ['center', sv('M3 5h18M6 9.5h12M3 14h18M7 18.5h10'), 'Centrat'], ['right', sv('M3 5h18M9 9.5h12M3 14h18M11 18.5h10'), 'Aliniere la dreapta']],
    tbAlignY: [['baseline', AY(19), 'Punctul de inserare pe linia de bază'], ['middle', AY(12.2), 'Punctul de inserare la mijlocul textului'], ['top', AY(5.5), 'Punctul de inserare sus']],
    tbMode: [['normal', sv('M2 19h20', '<text x="3.5" y="16" fill="currentColor" stroke="none" font-size="10" font-family="Georgia,serif">abc</text>'), 'Text drept'],
      ['arc', sv('M3 19Q12 2 21 19', '<g fill="currentColor" stroke="none"><circle cx="6.6" cy="12.4" r="1.6"/><circle cx="12" cy="10.4" r="1.6"/><circle cx="17.4" cy="12.4" r="1.6"/></g>'), 'Text pe arc de cerc (raza se scrie la Offset)']],
  };
  const segs = [];
  Object.entries(SEG).forEach(([id, opts]) => { const sel = $(id); if (!sel) return; const box = document.createElement('span'); box.className = 'seg';
    opts.forEach(([v, html, tip]) => { const b = document.createElement('button'); b.className = 'segBtn'; b.innerHTML = html; b.title = tip; b.dataset.v = v; b.tabIndex = -1; b.onmousedown = e => e.preventDefault();
      b.onclick = () => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); syncSeg(); }; box.appendChild(b); });
    sel.classList.add('hidden'); sel.after(box); const lb = sel.previousElementSibling; if (lb && lb.tagName === 'LABEL' && /Alin/.test(lb.textContent)) lb.classList.add('hidden'); segs.push([sel, box]); });
  function syncSeg() { segs.forEach(([sel, box]) => box.querySelectorAll('.segBtn').forEach(b => b.classList.toggle('on', b.dataset.v === sel.value))); }
  setInterval(() => { if (!document.hidden) syncSeg(); }, 300); syncSeg();
})();
