// BurnCraft Studio — interfață: meniuri, panouri, dialoguri, fișiere, laser
'use strict';
(() => {
  const { S, $ } = LC; const { M } = Geo;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const r3 = v => Math.round(v * 1000) / 1000;
  const ui = LC.ui = {};
  S.nAnchor = 'bl'; S.jobAnchor = 'bl'; S.selLayer = null;
  S.macros = LC.store('macros', [{ name: 'Home', cmds: '$H' }, { name: 'Deblocare', cmds: '$X' }, { name: 'Mod laser ON', cmds: '$32=1' }, { name: 'Info', cmds: '$I' }]);
  let userPresets = LC.store('presets', []);
  const PRESETS = [
    { name: 'Lemn – gravură contur', mode: 'line', speed: 3000, power: 25, passes: 1 },
    { name: 'Lemn – gravură umplere', mode: 'fill', speed: 6000, power: 30, passes: 1, interval: 0.1 },
    { name: 'Lemn – fotografie', mode: 'image', speed: 4000, power: 40, minPower: 0, passes: 1, dither: 'jarvis', dpi: 254 },
    { name: 'Placaj 3 mm – tăiere', mode: 'line', speed: 400, power: 100, passes: 1 },
    { name: 'Placaj 4 mm – tăiere', mode: 'line', speed: 300, power: 100, passes: 2 },
    { name: 'MDF 3 mm – tăiere', mode: 'line', speed: 300, power: 100, passes: 2 },
    { name: 'Carton 2 mm – tăiere', mode: 'line', speed: 900, power: 80, passes: 1 },
    { name: 'Hârtie – tăiere', mode: 'line', speed: 2000, power: 40, passes: 1 },
    { name: 'Acrilic negru 3 mm – tăiere', mode: 'line', speed: 200, power: 100, passes: 3 },
    { name: 'Piele naturală – gravură', mode: 'fill', speed: 5000, power: 20, passes: 1, interval: 0.1 },
    { name: 'Ardezie – gravură', mode: 'fill', speed: 4000, power: 60, passes: 1, interval: 0.08 },
    { name: 'Inox (cu spray marcare) – gravură', mode: 'fill', speed: 1500, power: 100, passes: 1, interval: 0.06 },
  ];

  // ---------------- modal ----------------
  let modalCancel = null;
  function modal(html, onReady, onCancel) {
    $('modalBox').innerHTML = html; $('modal').classList.remove('hidden');
    modalCancel = onCancel || null;
    const close = () => { $('modal').classList.add('hidden'); modalCancel = null; };
    ui.cancelModal = () => { const c = modalCancel; close(); if (c) c(); };
    $('modalBox').querySelectorAll('[data-close]').forEach(b => b.onclick = ui.cancelModal);
    onReady && onReady(close);
    const f = $('modalBox').querySelector('textarea,input:not([type=checkbox]),select'); f && f.focus();
    return close;
  }
  ui.modal = modal;
  const num = id => parseFloat($(id).value);
  const chk = id => $(id).checked;

  // ---------------- meniuri ----------------
  const MENUS = {
    file: [['Proiect nou', 'Ctrl+N', 'new'], ['Deschide proiect…', 'Ctrl+O', 'open'], ['Salvează proiect', 'Ctrl+S', 'save'], ['Salvează ca…', 'Ctrl+Shift+S', 'saveAs'], '-',
      ['Importă (SVG, DXF, LAC, imagini)…', 'Ctrl+I', 'import'], ['Exportă SVG…', '', 'exportSvg'], ['Salvează G-code…', '', 'saveGcode'], ['Rulează fișier G-code…', '', 'runFile'], '-',
      ['Setări dispozitiv…', '', 'device'], ['Setări optimizare…', '', 'optimize'], ['Setări cursor…', '', 'cursorSet'], '-', ['Asociază fișierele .bcs cu BurnCraft Studio', '', 'assoc'], ['Deschide DXF / SVG direct cu BurnCraft Studio…', '', 'defaultApps']],
    edit: [['Anulează', 'Ctrl+Z', 'undo'], ['Refă', 'Ctrl+Y', 'redo'], '-', ['Decupează', 'Ctrl+X', 'cut'], ['Copiază', 'Ctrl+C', 'copy'], ['Lipește', 'Ctrl+V', 'paste'],
      ['Lipește pe loc', 'Alt+V', 'pasteInPlace'], ['Duplică', 'Ctrl+D', 'duplicate'], ['Șterge', 'Del', 'delete'], '-', ['Selectează tot', 'Ctrl+A', 'selectAll'],
      ['Inversează selecția', 'Ctrl+Shift+I', 'invertSel'], ['Selectează tot de pe stratul curent', '', 'selLayer'], ['Selectează formele din interior', '', 'selInside'], ['Selectează formele mai mici', '', 'selSmaller'], '-', ['Șterge duplicatele', 'Alt+D', 'delDup'], ['Contopește liniile suprapuse', 'Alt+M', 'mergeOver'],
      ['Închide traseele', '', 'closePaths'], ['Unește automat traseele', 'Alt+J', 'autoJoin'], ['Optimizează forma (simplificare)', '', 'simplify'], ['Rupe la nodul selectat', 'B', 'breakNode']],
    tools: [['Selecție', 'Esc', 'tool:select'], ['Editare noduri', 'Ctrl+`', 'tool:node'], ['Linii', 'Ctrl+L', 'tool:line'], ['Dreptunghi', 'Ctrl+R', 'tool:rect'], ['Elipsă', 'Ctrl+E', 'tool:ellipse'],
      ['Poligon', '', 'tool:polygon'], ['Opțiuni poligon / stea…', '', 'polyOpts'], ['Text', 'Ctrl+T', 'tool:text'], ['Foarfecă (Trim)', 'Ctrl+Shift+T', 'tool:trim'], '-', ['Offset forme…', 'Alt+O', 'offset'], ['Sudează', 'Ctrl+W', 'weld'], ['Scade', 'Ctrl+-', 'subtract'],
      ['Intersecție', 'Ctrl+*', 'intersect'], ['Separă (break apart)', 'Alt+B', 'breakApart'], ['Combină', '', 'combine'], ['Noduri la intersecții', '', 'nodesAtX'], '-',
      ['Cod QR…', '', 'qr'], ['Rotunjește colțurile', '', 'fillet'], ['Teșește colțurile', '', 'chamfer'], ['Trasează imaginea…', 'Alt+T', 'trace'], ['Ajustări imagine…', 'Ctrl+Shift+A', 'imgAdjust'], ['Convertește în contur (text / imagine)', 'Ctrl+Shift+C', 'textToPath']],
    arrange: [['Grupează', 'Ctrl+G', 'group'], ['Degrupează', 'Ctrl+U', 'ungroup'], ['Blochează formele selectate', '', 'lock'], ['Deblochează formele selectate', '', 'unlock'], '-', ['Oglindire orizontală', 'Ctrl+Shift+H', 'mirrorH'], ['Oglindire verticală', 'Ctrl+Shift+V', 'mirrorV'],
      ['Rotește 90° în sens orar', '', 'rotR'], ['Rotește 90° antiorar', '', 'rotL'], '-',
      ['Aliniere stânga', '', 'alignL'], ['Aliniere centru orizontal', '', 'alignHC'], ['Aliniere dreapta', '', 'alignR'], ['Aliniere sus', '', 'alignT'], ['Aliniere centru vertical', '', 'alignVC'],
      ['Aliniere jos', '', 'alignB'], ['Aliniere centre', '', 'alignC'], '-', ['Distribuie orizontal (spațiere egală)', '', 'distH'], ['Distribuie vertical (spațiere egală)', '', 'distV'],
      ['Distribuie centre orizontal', '', 'distHC'], ['Distribuie centre vertical', '', 'distVC'], ['Aceeași lățime', '', 'sameW'], ['Aceeași înălțime', '', 'sameH'], '-',
      ['Oglindire față de linie', 'Ctrl+Shift+M', 'mirrorLine'], ['Rotire / scalare în 2 puncte', 'Ctrl+2', 'twoPoint'], '-',
      ['Lipește la stânga (Dock)', '', 'dockL'], ['Lipește la dreapta (Dock)', '', 'dockR'], ['Lipește sus (Dock)', '', 'dockU'], ['Lipește jos (Dock)', '', 'dockD'], ['Aranjare automată (Nest)…', '', 'nest'], '-',
      ['Mută în centrul zonei de lucru', 'P', 'pageCenter'], ['Adu în față', 'Ctrl+Shift+Up', 'toFront'], ['Trimite în spate', 'Ctrl+Shift+Down', 'toBack'], '-',
      ['Matrice în grilă…', '', 'gridArray'], ['Matrice circulară…', '', 'circArray']],
    laser: [['Test de material…', '', 'matTest'], ['Setări GRBL ($$)…', '', 'grbl'], ['Macrocomenzi…', '', 'macros'], ['Mergi la poziția…', '', 'moveTo'], '-',
      ['Previzualizare', 'Alt+P', 'preview'], ['Cadru', '', 'frame'], ['Start', 'Alt+S', 'start'], ['Pauză / Continuă', '', 'pause'], ['Stop', 'Alt+X', 'stop']],
    lang: [[(window.LC_LANG === 'en' ? '' : '✓ ') + 'Română', '', 'lang:ro'], [(window.LC_LANG === 'en' ? '✓ ' : '') + 'English', '', 'lang:en']],
    window: [['Tăieri / Straturi', '', 'tab:cuts'], ['Mișcare', '', 'tab:move'], ['Consolă', '', 'tab:console'], ['Macrocomenzi', '', 'tab:macros'], ['Cameră', '', 'tab:camera'], ['Text variabil', '', 'tab:vartext'], ['Bibliotecă materiale', '', 'ltab:matlib'], '-', ['Resetează aranjarea ferestrelor și barelor', '', 'resetLayout'], '-',['Zoom pe zona de lucru', 'F', 'zoomFit'], ['Zoom pe selecție', '', 'zoomSel'], ['Zoom +', '+', 'zoomIn'], ['Zoom −', '-', 'zoomOut'], '-',
      ['Afișează umplerea formelor', '', 'toggleFill'], ['Lipire la grilă', '', 'toggleSnap'], ['Lipire la obiecte', '', 'toggleSnapObj']],
    help: [['Scurtături de tastatură', 'F1', 'shortcuts'], ['Despre BurnCraft Studio', '', 'about']],
  };
  let openMenu = null;
  document.querySelectorAll('#menubar .menu').forEach(el => {
    el.onclick = e => { e.stopPropagation(); if (openMenu === el) return closeMenu(); showMenu(el); };
    el.onmouseenter = () => { if (openMenu && openMenu !== el) showMenu(el); };
  });
  function showMenu(el) {
    document.querySelectorAll('#menubar .menu').forEach(m => m.classList.remove('open')); el.classList.add('open'); openMenu = el;
    const d = $('menuDrop');
    if (el.dataset.menu === 'view') { d.style.left = el.offsetLeft + 'px'; d.classList.remove('hidden'); ui.renderViewMenu(d); return; }
    const micOf = c => { const b = document.querySelector(`[data-cmd="${c}"][data-ic], [data-tool="${(c || '').replace('tool:', '')}"][data-ic]`); return b ? icon(b.dataset.ic, 16) : ''; };
    d.innerHTML = MENUS[el.dataset.menu].map(it => it === '-' ? '<hr>' : `<div class="it" data-c="${it[2]}"><span class="mic">${micOf(it[2])}</span><span class="lbl">${it[0]}</span><span class="k">${it[1]}</span></div>`).join('');
    d.style.left = el.offsetLeft + 'px'; d.classList.remove('hidden');
    d.querySelectorAll('.it').forEach(it => { const why = ui.cmdReason && ui.cmdReason(it.dataset.c); if (why) { it.classList.add('dis'); it.title = why; }
      it.onclick = e => { if (why) { e.stopPropagation(); LC.toast(why); return; } closeMenu(); run(it.dataset.c); }; if (HELP[it.dataset.c]) bindTip(it, it.dataset.c); });
  }
  function closeMenu() { $('menuDrop').classList.add('hidden'); document.querySelectorAll('#menubar .menu').forEach(m => m.classList.remove('open')); openMenu = null; }
  document.addEventListener('click', closeMenu);

  // ---------------- comenzi ----------------
  const CMD = {
    new: async () => { if (S.objects.length && S.dirty && !(await ui.confirmAsk('Începi un proiect nou?', 'Modificările nesalvate se pierd.', 'Proiect nou', true))) return; LC.pushUndo(); S.objects = []; S.sel = []; S.layers = {}; S.layerOrder = []; S.fileName = 'proiect'; S.fileHandle = null; S.filePath = null; S.named = false; S.dirty = false; LC.refresh(); },
    open: async () => { const EF = window.electronFiles; if (EF && EF.openDialog) { if (S.dirty && S.objects.length && !(await ui.confirmAsk('Deschizi alt proiect?', 'Modificările nesalvate din proiectul curent se pierd.', 'Deschide', true))) return; const r = await EF.openDialog(window.LC_LANG === 'en'); if (!r) return; if (r.error) return LC.toast('Nu pot deschide: ' + r.error, 5000); if (/\.lac$/i.test(r.name)) return importFiles([new File([r.data], r.name)]); return openProject(new File([r.data], r.name), r.path); } $('fileOpen').click(); }, save: () => saveProject(false), saveAs: () => saveProject(true), import: () => $('fileImport').click(),
    exportSvg, saveGcode, runFile: () => $('fileGcode').click(), device: deviceDialog, optimize: optimizeDialog, cursorSet: cursorDialog,
    undo: LC.undo, redo: LC.redo, cut: LC.cut, copy: LC.copy, paste: () => pasteSmart(), pasteInPlace: () => LC.paste(true), duplicate: LC.duplicate, delete: LC.del,
    selectAll: LC.selectAll, invertSel: () => { S.sel = S.objects.filter(o => !S.sel.includes(o.id)).map(o => o.id); LC.refresh(); },
    selLayer: () => { S.sel = S.objects.filter(o => o.layer === S.curLayer).map(o => o.id); LC.refresh(); },
    closePaths: () => LC.closePaths(), autoJoin: () => LC.autoJoin(0.1), simplify: simplifyDialog, breakNode: () => LC.breakAtNode(),
    polyOpts: () => polyDialog(), offset: offsetDialog, weld: () => LC.bool('union'), subtract: () => LC.bool('diff'), intersect: () => LC.bool('inter'),
    breakApart: LC.breakApart, combine: LC.combine, nodesAtX: () => { if (LC.nodesAtX()) LC.setTool('node'); }, trace: traceDialog, imgAdjust: imgAdjustDialog, textToPath: () => { const s = LC.needSel(); if (!s) return; const txt = s.filter(o => o.text || o.shape), img = s.filter(o => o.type === 'image');
      if (txt.length) { LC.pushUndo(); txt.forEach(o => { delete o.text; delete o.tm; delete o.shape; }); LC.refresh(); LC.toast(txt.length + ' obiect(e) convertite în traseu (noduri editabile)'); }
      if (img.length) { S.sel = [img[0].id]; LC.refresh(); traceDialog(); return; }
      if (!txt.length) LC.toast('Formele selectate sunt deja contururi (trasee)'); },
    selInside: LC.selectInside, selSmaller: LC.selectSmaller, delDup: LC.deleteDuplicates, mergeOver: mergeDialog, mirrorLine: LC.mirrorAcrossLine, twoPoint: LC.startTwoPoint,
    dockL: () => LC.dock('left'), dockR: () => LC.dock('right'), dockU: () => LC.dock('up'), dockD: () => LC.dock('down'), qr: qrDialog,
    nest: async () => { const g = parseFloat(await ui.promptAsk('Spațiu între piese (mm):', '2')); if (!isNaN(g)) LC.nest(Math.max(0, g)); },
    defaultApps: () => askDefaultApps(true),
    assoc: async () => { if (!window.electronFiles) return LC.toast('Disponibil doar în aplicația Windows'); const r = await window.electronFiles.registerType(); LC.toast(r === 'ok' ? 'Gata: fișierele .bcs se deschid acum cu dublu clic în BurnCraft Studio' : r === 'doar Windows' ? 'Asocierea funcționează doar pe Windows' : 'Nu am putut înregistra asocierea', 5000); },
    toBitmap: () => LC.toBitmap(), lock: () => LC.lockSel(true), unlock: () => LC.lockSel(false),
    group: LC.group, ungroup: LC.ungroup, mirrorH: () => LC.mirror('h'), mirrorV: () => LC.mirror('v'), rotR: () => LC.rotateSel(-90), rotL: () => LC.rotateSel(90),
    alignL: () => LC.align('left'), alignHC: () => LC.align('hc'), alignR: () => LC.align('right'), alignT: () => LC.align('top'), alignVC: () => LC.align('vc'), alignB: () => LC.align('bottom'), alignC: () => LC.align('center'),
    distH: () => LC.distribute('h', 'gap'), distV: () => LC.distribute('v', 'gap'), distHC: () => LC.distribute('h', 'centers'), distVC: () => LC.distribute('v', 'centers'),
    sameW: () => LC.sameSize('w'), sameH: () => LC.sameSize('h'), pageCenter: LC.pageCenter, toFront: LC.toFront, toBack: LC.toBack, gridArray: gridDialog, circArray: circDialog,
    fillet: () => LC.corners(Math.max(0.05, num('cornerR') || 5), 'fillet'), chamfer: () => LC.corners(Math.max(0.05, num('cornerR') || 5), 'chamfer'), camTab: () => showTab('camera'), noop: () => {},
    matTest: matTestDialog, grbl: grblDialog, macros: macroDialog, moveTo: moveToDialog, preview: () => S.preview ? LC.clearPreview() : showPreview(),
    frame: () => frame(false), start, pause, stop,
    zoomFit: () => LC.fit(), zoomSel: () => { const b = LC.selBBox(); if (b) LC.fit([b[0] - 5, b[1] - 5, b[2] + 5, b[3] + 5]); }, zoomIn: () => zoom(1.25), zoomOut: () => zoom(0.8),
    toggleFill: () => { S.showFill = !S.showFill; LC.draw(); }, toggleSnapObj: () => { S.snapObj = !S.snapObj; $('snapObjChk').checked = S.snapObj; LC.save('snapObj', S.snapObj); LC.toast('Lipire la obiecte: ' + (S.snapObj ? 'pornită' : 'oprită')); },
    toggleSnap: () => { S.snap = !S.snap; $('snapChk').checked = S.snap; LC.save('snap', S.snap); },
    shortcuts: shortcutsDialog, about: () => modal(`<div style="text-align:center"><img src="logo.png" style="width:150px;background:#fff;border-radius:18px;padding:10px"></div><h2 style="text-align:center">BurnCraft Studio ${ui.VERSION}</h2><p>Program de proiectare și control pentru lasere cu GRBL (iKier K1 Pro, Sculpfun iCube și altele).</p><p class="muted">Realizat pentru Palatul Copiilor Timișoara.</p><div class="actions"><button data-close>OK</button></div>`),
  };
  ui.VERSION = '3.8.0';
  ui.MENUS = MENUS; ui.CMD = CMD; ui.run = c => run(c); ui.closeMenu = () => closeMenu();
  async function pasteSmart() {
    try {
      const items = await navigator.clipboard.read();
      for (const it of items) {
        const img = it.types.find(t => t.startsWith('image/'));
        if (img && !it.types.includes('text/plain')) { const blob = await it.getType(img); const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); LC.pushUndo(); await LC.addImage(url, 'clipboard'); LC.refresh(); LC.toast('Imagine lipită din clipboard'); return; }
        if (it.types.includes('text/plain')) { const t = await (await it.getType('text/plain')).text();
          if (/^\s*(<\?xml[^>]*>\s*)?<svg/i.test(t)) { LC.pushUndo(); const ls = LC.placeColored(Importers.importSVG(t), { name: 'clipboard' }); LC.refresh(); LC.toast('SVG lipit din clipboard (' + ls.length + ' straturi)'); return; }
          if (S.clip && t === S.clipTag) break; }
        if (img) { const blob = await it.getType(img); const url = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); }); if (!S.clip) { LC.pushUndo(); await LC.addImage(url, 'clipboard'); LC.refresh(); return; } }
      }
    } catch (e) {}
    LC.paste(false);
  }
  function run(c) { if (c.startsWith('lang:')) { const l = c.slice(5); if (l !== window.LC_LANG) { LC.save('lang', l); location.reload(); } return; } if (c.startsWith('tab:')) return showTab(c.slice(4)); if (c.startsWith('ltab:')) return showLTab(c.slice(5)); if (c.startsWith('tool:')) { LC.setTool(c.slice(5)); return; } const f = CMD[c]; if (f) f(); }
  ui.run = run;
  function zoom(k) { k = Math.pow(k, (S.zoomSpeed || 5) / 5); const r = $('cv').getBoundingClientRect(); const cx = r.width / 2, cy = r.height / 2, p = LC.s2w(cx, cy); S.view.scale *= k; S.view.ox = cx - p[0] * S.view.scale; S.view.oy = cy + p[1] * S.view.scale; LC.draw(); }
  document.querySelectorAll('[data-cmd]').forEach(b => b.onclick = () => run(b.dataset.cmd));
  document.querySelectorAll('[data-tool]').forEach(b => { b.onclick = () => { LC.setTool(b.dataset.tool); }; });
  // buton unic pentru forme + meniu cu dublu clic
  const SHAPES = [['rect', 'rect', 'Dreptunghi', 'Ctrl+R'], ['rrect', 'rrect', 'Dreptunghi rotunjit', ''], ['ellipse', 'ellipse', 'Elipsă / cerc', 'Ctrl+E'], ['tri', 'triangle', 'Triunghi', ''], ['poly', 'polygon', 'Poligon', ''], ['star', 'star', 'Stea', '']];
  const sPop = $('shapePop');
  function showShapePop() {
    const r = $('shapeTool').getBoundingClientRect();
    sPop.innerHTML = SHAPES.map(([k, ic, l, key]) => `<div class="sp${S.shapeKind === k ? ' cur' : ''}" data-k="${k}">${icon(ic, 18)}<span>${l}</span><span class="k">${key}</span></div>`).join('') + '<hr><div class="sp" data-k="__opt">' + icon('gear', 18) + '<span>Opțiuni poligon / stea…</span></div>';
    sPop.style.left = (r.right + 4) + 'px'; sPop.style.top = r.top + 'px'; sPop.classList.remove('hidden');
    sPop.querySelectorAll('.sp').forEach(el => el.onmousedown = ev => { ev.preventDefault(); sPop.classList.add('hidden'); if (el.dataset.k === '__opt') return polyDialog(); LC.setShapeKind(el.dataset.k); });
  }
  $('shapeTool').onclick = () => LC.setTool('shape');
  $('shapeTool').ondblclick = e => { e.preventDefault(); showShapePop(); };
  $('shapeTool').oncontextmenu = e => { e.preventDefault(); showShapePop(); };
  document.addEventListener('mousedown', e => { if (!sPop.contains(e.target) && e.target !== $('shapeTool')) sPop.classList.add('hidden'); });
  setTimeout(() => LC.setShapeKind && (() => { const k = S.shapeKind; const ic = { rect: 'rect', rrect: 'rrect', ellipse: 'ellipse', tri: 'triangle', poly: 'polygon', star: 'star' }[k]; const b = $('shapeTool'); b.querySelector('svg.ic') && b.querySelector('svg.ic').remove(); b.insertAdjacentHTML('afterbegin', icon(ic, 20)); })(), 0);

  // ---------------- bara numerică ----------------
  function anchorWidget(el, key) {
    const keys = ['tl', 'tc', 'tr', 'ml', 'c', 'mr', 'bl', 'bc', 'br'];
    el.innerHTML = keys.map(k => `<span data-k="${k}" class="${S[key] === k ? 'on' : ''}"></span>`).join('');
    el.querySelectorAll('span').forEach(s => s.onclick = () => { S[key] = s.dataset.k; anchorWidget(el, key); ui.numbars(); });
  }
  anchorWidget($('anchor'), 'nAnchor'); anchorWidget($('jobAnchor'), 'jobAnchor');
  const anchorPt = (b, k) => [k.includes('l') ? b[0] : k.includes('r') ? b[2] : (b[0] + b[2]) / 2, k[0] === 't' ? b[3] : k[0] === 'b' ? b[1] : (b[1] + b[3]) / 2];
  LC.anchorPt = anchorPt;
  let lock = true; $('nLock').onclick = () => { lock = !lock; $('nLock').classList.toggle('on', lock); $('nLock').textContent = lock ? '🔒' : '🔓'; };
  ui.lockRatio = () => lock;
  // unități: mm / inch (afișare)
  S.units = LC.store('units', 'mm'); const UF = () => S.units === 'in' ? 25.4 : 1; const rU = v => S.units === 'in' ? Math.round(v * 10000) / 10000 : r3(v);
  function applyUnits() { $('unitBtn').textContent = S.units; document.querySelectorAll('.lu').forEach(e => e.textContent = S.units); ['nX', 'nY', 'nW', 'nH'].forEach(i => $(i).step = S.units === 'in' ? 0.01 : 0.1); ui.numbars(); }
  $('unitBtn').onclick = () => { S.units = S.units === 'mm' ? 'in' : 'mm'; LC.save('units', S.units); applyUnits(); LC.toast('Unități: ' + (S.units === 'mm' ? 'milimetri' : 'inch')); };
  ui.units = () => S.units; ui.uf = UF;
  ui.numbars = () => {
    const b = LC.selBBox(); const ids = ['nX', 'nY', 'nW', 'nH'];
    if (!b) { ids.forEach(i => $(i).value = ''); return; }
    const a = anchorPt(b, S.nAnchor), f = UF();
    if (document.activeElement !== $('nX')) $('nX').value = rU(a[0] / f); if (document.activeElement !== $('nY')) $('nY').value = rU(a[1] / f);
    if (document.activeElement !== $('nW')) $('nW').value = rU((b[2] - b[0]) / f); if (document.activeElement !== $('nH')) $('nH').value = rU((b[3] - b[1]) / f);
  };
  const nb = (id, fn) => $(id).addEventListener('change', () => { const b = LC.selBBox(); if (!b || isNaN(num(id))) return ui.numbars(); if (LC.selObjs().some(o => o.locked)) { LC.toast('Selecția conține forme blocate'); return ui.numbars(); } LC.pushUndo(); const m = fn(b); LC.selObjs().forEach(o => LC.applyM(o, m)); LC.refresh(); });
  const nv = id => num(id) * UF();
  nb('nX', b => { const a = anchorPt(b, S.nAnchor); return M.tr(nv('nX') - a[0], 0); });
  nb('nY', b => { const a = anchorPt(b, S.nAnchor); return M.tr(0, nv('nY') - a[1]); });
  nb('nW', b => { const a = anchorPt(b, S.nAnchor); const k = Math.max(0.01, nv('nW')) / ((b[2] - b[0]) || 1); return M.sc(k, lock ? k : 1, a[0], a[1]); });
  nb('nH', b => { const a = anchorPt(b, S.nAnchor); const k = Math.max(0.01, nv('nH')) / ((b[3] - b[1]) || 1); return M.sc(lock ? k : 1, k, a[0], a[1]); });
  nb('nR', b => { const a = anchorPt(b, S.nAnchor); const v = num('nR'); setTimeout(() => $('nR').value = 0); return M.rot(v, a[0], a[1]); });
  nb('nPW', b => { const a = anchorPt(b, S.nAnchor); const k = num('nPW') / 100; setTimeout(() => $('nPW').value = 100); return M.sc(k, lock ? k : 1, a[0], a[1]); });
  nb('nPH', b => { const a = anchorPt(b, S.nAnchor); const k = num('nPH') / 100; setTimeout(() => $('nPH').value = 100); return M.sc(lock ? k : 1, k, a[0], a[1]); });
  // panouri: pliere + separatoare trasabile
  document.querySelectorAll('.docktitle').forEach(t => t.onclick = () => { t.parentElement.classList.toggle('collapsed'); LC.save('docks', [...document.querySelectorAll('.dock')].map(d => d.classList.contains('collapsed'))); setTimeout(LC.resize, 0); });
  LC.store('docks', []).forEach((c, i) => { if (c) document.querySelectorAll('.dock')[i].classList.add('collapsed'); });
  const sideW = LC.store('sideW', 0); if (sideW) $('side').style.width = sideW + 'px';
  const topH = LC.store('topH', 0); if (topH) $('dockTop').style.flex = `0 0 ${topH}px`;
  function splitter(el, onMove, onEnd) { el.addEventListener('mousedown', e => { e.preventDefault(); el.classList.add('drag'); const mv = ev => { onMove(ev); LC.resize(); }; const up = () => { el.classList.remove('drag'); window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); onEnd(); }; window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); }); }
  splitter($('vsplit'), ev => { const w = Math.max(360, Math.min(innerWidth - 500, innerWidth - ev.clientX)); $('side').style.width = w + 'px'; }, () => LC.save('sideW', $('side').getBoundingClientRect().width));
  splitter($('hsplit'), ev => { const top = $('side').getBoundingClientRect().top; const h = Math.max(120, Math.min($('side').clientHeight - 150, ev.clientY - top)); $('dockTop').style.flex = `0 0 ${h}px`; }, () => LC.save('topH', $('dockTop').getBoundingClientRect().height));
  $('snapObjChk').checked = S.snapObj; $('snapObjChk').onchange = () => { S.snapObj = chk('snapObjChk'); LC.save('snapObj', S.snapObj); };
  $('snapChk').checked = S.snap; $('snapChk').onchange = () => { S.snap = chk('snapChk'); LC.save('snap', S.snap); };

  // bara de text
  const VT = S.vt = Object.assign({ start: 1, end: 100, cur: 1, adv: 1, pad: 0, auto: true }, LC.store('vt', {}));
  const subVars = str => { const d = new Date(), z = n => String(n).padStart(2, '0');
    return String(str).replace(/\{N\}/gi, String(VT.cur).padStart(VT.pad || 0, '0')).replace(/\{DATA\}/gi, `${z(d.getDate())}.${z(d.getMonth() + 1)}.${d.getFullYear()}`).replace(/\{ORA\}/gi, `${z(d.getHours())}:${z(d.getMinutes())}`); };
  async function makeTextLocal(t) {
    const builtin = !t.family || t.family === 'Roboto (inclus)';
    const style = t.bold && t.italic ? 'Bold Italic' : t.bold ? 'Bold' : t.italic ? 'Italic' : 'Regular';
    const font = builtin ? null : await Geo.getFont(t.family, style);
    return Geo.textToPaths(Object.assign({}, t, { str: subVars(t.str), font, italic: t.italic && (builtin || !(await Geo.listSystemFonts())[t.family]?.some(f => /italic|oblique/i.test(f.style))) }));
  }
  ui.makeTextLocal = makeTextLocal;
  async function regenText(o) { const local = await makeTextLocal(o.text); o.paths = Geo.xfPaths(local, o.tm || M.id()); }
  ui.regenVarTexts = async () => { for (const o of S.objects) if (o.text && /\{(N|DATA|ORA)\}/i.test(o.text.str)) await regenText(o); LC.draw(); };
  let fontsLoaded = false;
  async function fillFontSelect(sel, cur) { sel.value = cur || 'Roboto (inclus)'; sel.style.fontFamily = `"${sel.value}", "Segoe UI", sans-serif`; sel.dataset.last = sel.value; }
  async function ensureFonts() { if (fontsLoaded) return; try { const f = await Geo.listSystemFonts(); fontsLoaded = Object.keys(f).length > 0; } catch (e) {} }
  S.textDef = Object.assign({ family: 'Roboto (inclus)', size: 10, letter: 0, align: 'left', bend: 0, bold: false, italic: false, upper: false, weld: false, line: 1.2, alignY: 'baseline' }, LC.store('textDef', {}));
  const curText = () => { const s = LC.selObjs(); return s.length === 1 && s[0].text ? s[0] : null; };
  function shapeBar() {
    const s = LC.selObjs(); const o = s.length === 1 && s[0].shape ? s[0] : null;
    $('shapeBar').classList.toggle('hidden', !o); if (!o) return;
    const sh = o.shape; $('shTitle').textContent = { rect: 'Dreptunghi', ellipse: 'Elipsă', polygon: sh.star ? 'Stea' : 'Poligon' }[sh.type];
    $('shRectF').classList.toggle('hidden', sh.type !== 'rect'); $('shPolyF').classList.toggle('hidden', sh.type !== 'polygon');
    if (sh.type === 'rect') $('shR').value = r3(sh.r || 0);
    if (sh.type === 'polygon') { $('shN').value = sh.n; $('shStar').checked = !!sh.star; $('shIn').value = Math.round((sh.inner || 0.45) * 100); }
  }
  ['shR', 'shN', 'shStar', 'shIn'].forEach(id => $(id).addEventListener('change', () => {
    const o = LC.selObjs()[0]; if (!o || !o.shape) return; LC.pushUndo(); const sh = o.shape;
    if (sh.type === 'rect') sh.r = Math.max(0, Math.min(num('shR') || 0, Math.min(sh.w, sh.h) / 2));
    if (sh.type === 'polygon') { sh.n = Math.max(3, Math.min(100, num('shN') | 0)); sh.star = chk('shStar'); sh.inner = Math.max(0.05, Math.min(0.95, num('shIn') / 100)); }
    LC.regenShape(o); LC.refresh(); }));
  function textBar() {
    const o = curText(), t = o ? o.text : S.textDef;
    $('textBar').classList.toggle('disabled', !o && S.tool !== 'text');
    const key = o ? 'o' + o.id : 'def'; if ($('tbFont').dataset.for !== key) { fillFontSelect($('tbFont'), t.family || 'Roboto (inclus)'); $('tbFont').dataset.for = key; }
    $('tbSize').value = t.size; $('tbLetter').value = t.letter || 0; $('tbAlignX').value = t.align || 'left'; $('tbMode').value = t.bend ? 'arc' : 'normal'; $('tbBend').value = t.bend || 0;
    $('tbBold').checked = !!t.bold; $('tbItalic').checked = !!t.italic; $('tbUpper').checked = !!t.upper; $('tbWeld').checked = !!t.weld; $('tbLine').value = t.line || 1.2; $('tbAlignY').value = t.alignY || 'baseline';
  }
  const readBar = () => { let bend = num('tbBend') || 0; if ($('tbMode').value === 'arc' && !bend) { bend = 50; $('tbBend').value = 50; } if ($('tbMode').value === 'normal') bend = 0;
    return { family: $('tbFont').value, size: Math.max(0.5, num('tbSize') || 10), letter: num('tbLetter') || 0, align: $('tbAlignX').value, bend, bold: chk('tbBold'), italic: chk('tbItalic'), upper: chk('tbUpper'), weld: chk('tbWeld'), line: num('tbLine') || 1.2, alignY: $('tbAlignY').value }; };
  // ---- listă de fonturi cu previzualizare ----
  (async () => { try { const ff = new FontFace('Roboto (inclus)', (() => { const b = atob(window.FONT_DATA['latin-400']); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; })()); await ff.load(); document.fonts.add(ff); } catch (e) {} })();
  const fIn = $('tbFont'), fDrop = $('fontDrop'); let fItems = [], fAct = -1;
  async function allFamilies() { await ensureFonts(); return ['Roboto (inclus)'].concat(Object.keys(await Geo.listSystemFonts()).sort((a, b) => a.localeCompare(b))); }
  async function openFontDrop(filter = '') {
    const fams = await allFamilies(), q = filter.trim().toLowerCase();
    const recent = LC.store('recentFonts', []).filter(f => fams.includes(f));
    const match = f => !q || f.toLowerCase().includes(q);
    const item = f => `<div class="fd-i${f === fIn.dataset.last ? ' cur' : ''}" data-f="${esc(f)}" style="font-family:&quot;${esc(f)}&quot;, 'Segoe UI', sans-serif" title="${esc(f)}">${esc(f)}</div>`;
    const r = recent.filter(match), a = fams.filter(match);
    fDrop.innerHTML = (r.length ? '<div class="fd-h">Fonturi folosite recent</div>' + r.map(item).join('') : '') +
      '<div class="fd-h">Toate fonturile</div>' + (a.length ? a.map(item).join('') : '<div class="fd-none">Niciun font găsit</div>');
    fItems = [...fDrop.querySelectorAll('.fd-i')]; fAct = q ? (fItems.length ? 0 : -1) : -1; markAct();
    fItems.forEach(el => el.onmousedown = e => { e.preventDefault(); pickFont(el.dataset.f); });
    fDrop.classList.remove('hidden');
    if (!q) { const cur = fDrop.querySelector('.fd-i.cur'); if (cur) cur.scrollIntoView({ block: 'center' }); }
  }
  function markAct() { fItems.forEach((el, i) => el.classList.toggle('act', i === fAct)); if (fItems[fAct]) fItems[fAct].scrollIntoView({ block: 'nearest' }); }
  function closeFontDrop(revert) { fDrop.classList.add('hidden'); if (revert) fillFontSelect(fIn, fIn.dataset.last); }
  function pickFont(f) {
    fillFontSelect(fIn, f); closeFontDrop(false);
    LC.save('recentFonts', [f].concat(LC.store('recentFonts', []).filter(x => x !== f)).slice(0, 6));
    fIn.dispatchEvent(new Event('change')); fIn.blur();
  }
  fIn.addEventListener('change', e => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);
  fIn.addEventListener('focus', () => { fIn.select(); openFontDrop(''); });
  fIn.addEventListener('input', () => openFontDrop(fIn.value));
  fIn.addEventListener('blur', () => setTimeout(() => closeFontDrop(true), 150));
  fIn.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') { e.preventDefault(); fAct = Math.min(fItems.length - 1, fAct + 1); markAct(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); fAct = Math.max(0, fAct - 1); markAct(); }
    else if (e.key === 'Enter') { e.preventDefault(); const el = fItems[fAct >= 0 ? fAct : 0]; if (el) pickFont(el.dataset.f); else { closeFontDrop(true); fIn.blur(); } }
    else if (e.key === 'Escape') { closeFontDrop(true); fIn.blur(); }
  });
  $('tbFontBtn').onmousedown = e => { e.preventDefault(); if (fDrop.classList.contains('hidden')) fIn.focus(); else { closeFontDrop(true); fIn.blur(); } };
  ['tbFont', 'tbSize', 'tbLetter', 'tbAlignX', 'tbMode', 'tbBold', 'tbItalic', 'tbUpper', 'tbWeld', 'tbLine', 'tbAlignY', 'tbBend'].forEach(id => $(id).addEventListener('change', async () => {
    const v = readBar(), o = curText();
    if (!o) { Object.assign(S.textDef, v); LC.save('textDef', S.textDef); return; }
    LC.pushUndo(); Object.assign(o.text, v);
    try { await regenText(o); } catch (e) { LC.toast(e.message, 5000); } LC.refresh();
  }));
  // ---------------- paleta ----------------
  function renderPalette() {
    const span = (c, i) => `<span data-i="${i}" class="${i === S.curLayer ? 'cur' : ''}${i >= 30 ? ' tool' : ''}" style="background:${c}" title="${i >= 30 ? 'Strat unealtă T' + (i - 29) + ' (nu se trimite la laser)' : 'Strat ' + String(i).padStart(2, '0')}">${i >= 30 ? 'T' + (i - 29) : String(i).padStart(2, '0')}</span>`;
    $('palette').innerHTML = LC.PALETTE.slice(0, 30).map(span).join('') + '<span class="gap" style="background:none;border:none"></span>' + LC.PALETTE.slice(30).map((c, k) => span(c, 30 + k)).join('');
    $('palette').querySelectorAll('span[data-i]').forEach(s => s.onclick = () => {
      const i = +s.dataset.i; S.curLayer = i;
      const sel = LC.selObjs(); if (sel.length) { LC.pushUndo(); LC.layer(i); sel.forEach(o => o.layer = i); if (sel.some(o => o.type === 'image')) LC.layer(i).mode = 'image'; }
      LC.refresh();
    });
  }

  // ---------------- tabel straturi ----------------
  const MODE_SHORT = { line: 'Linie', fill: 'Umplere', offset: 'Offset', fillline: 'Umpl+Lin', image: 'Imagine' };
  function renderLayers() {
    const used = LC.usedLayers();
    if (!used.some(l => l.id === S.selLayer)) S.selLayer = used.length ? used[0].id : null;
    const cb = (L, f) => `<input type="checkbox" data-f="${f}" ${L[f] !== false && L[f] ? 'checked' : ''}>`;
    $('layerTable').innerHTML = `<table><tr><th>#</th><th>Strat</th><th>Mod</th><th>Viteză / Putere</th><th>La laser</th><th>Arată</th><th>Aer</th></tr>` +
      used.map(L => `<tr data-id="${L.id}" class="${L.id === S.selLayer ? 'sel' : ''}"><td><span class="sw" style="background:${L.color}">${L.id >= 30 ? 'T' + (L.id - 29) : String(L.id).padStart(2, '0')}</span></td><td>${esc(L.name)}</td><td><select class="modeSel" data-id="${L.id}">${Object.entries(LC.MODE_RO).map(([k, v]) => `<option value="${k}" ${L.mode === k ? 'selected' : ''}>${v}</option>`).join('')}</select></td>
        <td class="sp">${LC.numFmt ? (LC.numFmt.grp(L.speed) || L.speed) : L.speed}<span class="un"> mm/m</span> <span class="sl">/</span> ${L.power}<span class="un"> %</span>${L.passes > 1 ? ' <span class="un">×</span>' + L.passes : ''}</td><td>${cb(L, 'output')}</td><td><input type="checkbox" data-f="show" ${L.show !== false ? 'checked' : ''}></td><td>${cb(L, 'air')}</td></tr>`).join('') + '</table>';
    $('layerTable').querySelectorAll('tr[data-id]').forEach(tr => {
      const id = +tr.dataset.id;
      tr.onclick = e => { if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; S.selLayer = id; S.curLayer = id; renderLayers(); renderPalette(); };
      tr.ondblclick = () => cutDialog(S.layers[id]);
      tr.querySelectorAll('input').forEach(c => c.onchange = () => { LC.pushUndo(); S.layers[id][c.dataset.f] = c.checked; LC.refresh(); });
      const ms = tr.querySelector('.modeSel'); ms.onclick = e => e.stopPropagation(); ms.onchange = () => { LC.pushUndo(); S.layers[id].mode = ms.value; S.objects.forEach(o => { if (o.layer === id) delete o._pv; }); LC.refresh(); };
    });
    const L = S.layers[S.selLayer] || null;
    $('layerQuick').innerHTML = `<div class="lq">
      <label>Culoare strat</label><div class="colorbox" style="background:${L ? L.color : 'transparent'}" title="Dublu clic pe strat pentru toate setările"></div>
      <label>Mod</label><select id="qMode" ${L ? '' : 'disabled'}>${Object.entries(LC.MODE_RO).map(([k, v]) => `<option value="${k}" ${L && L.mode === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <label>Viteză (mm/min)</label><input type="number" id="qSpeed" value="${L ? L.speed : ''}" step="100" ${L ? '' : 'disabled'}>
      <label>Număr treceri</label><input type="number" id="qPasses" value="${L ? L.passes : ''}" min="1" ${L ? '' : 'disabled'}>
      <label>Putere max (%)</label><input type="number" id="qPower" value="${L ? L.power : ''}" step="1" min="0" max="100" ${L ? '' : 'disabled'}>
      <label>Interval (mm)</label><input type="number" id="qInt" value="${L ? L.interval : ''}" step="0.01" min="0.02" ${L ? '' : 'disabled'}></div>`;
    if (L) $('qMode').onchange = () => { LC.pushUndo(); L.mode = $('qMode').value; LC.refresh(); };
    if (L) ['qSpeed', 'qPower', 'qPasses', 'qInt'].forEach(id => $(id).onchange = () => {
      LC.pushUndo(); L.speed = Math.max(1, num('qSpeed') || 1000); L.power = Math.max(0, Math.min(100, num('qPower') || 0)); L.passes = Math.max(1, num('qPasses') | 0); L.interval = Math.max(0.02, num('qInt') || 0.1); LC.refresh(); });
    $('layerQuick').querySelector('.colorbox').ondblclick = () => L && cutDialog(L);
  }
  const moveLayer = d => { const i = S.layerOrder.indexOf(S.selLayer), j = i + d; if (i < 0 || j < 0 || j >= S.layerOrder.length) return; LC.pushUndo(); [S.layerOrder[i], S.layerOrder[j]] = [S.layerOrder[j], S.layerOrder[i]]; LC.refresh(); };
  $('lyUp').onclick = () => moveLayer(-1); $('lyDown').onclick = () => moveLayer(1);
  $('lyDel').onclick = async () => { if (S.selLayer == null) return; if (!(await ui.confirmAsk('Ștergi toate obiectele de pe stratul ' + S.layers[S.selLayer].name + '?', 'Le poți aduce înapoi cu Anulează (Ctrl+Z).', 'Șterge', true))) return; LC.pushUndo(); S.objects = S.objects.filter(o => o.layer !== S.selLayer); S.sel = S.sel.filter(id => S.objects.some(o => o.id === id)); LC.refresh(); };
  let layerClip = null;
  $('lyCopy').onclick = () => { if (S.selLayer == null) return; layerClip = JSON.parse(JSON.stringify(S.layers[S.selLayer])); LC.toast('Setările stratului au fost copiate'); };
  $('lyPaste').onclick = () => { if (S.selLayer == null || !layerClip) return; LC.pushUndo(); const L = S.layers[S.selLayer]; Object.assign(L, layerClip, { id: L.id, color: L.color, name: L.name }); LC.refresh(); };

  // ---------------- dialog setări tăiere ----------------
  function cutDialog(L) {
    const all = PRESETS.concat(userPresets);
    const o = (v, t, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${t}</option>`;
    modal(`<h2><span class="sw" style="display:inline-block;width:14px;height:14px;border-radius:3px;background:${L.color}"></span> Setări tăiere – ${esc(L.name)}</h2>
      <div class="dtabs"><button data-t="g" class="on">General</button><button data-t="l">Linie</button><button data-t="f">Umplere</button><button data-t="i">Imagine</button><button data-t="m">Bibliotecă materiale</button></div>
      <div data-p="g"><div class="form two">
        <label>Nume</label><input id="cName" value="${esc(L.name)}"><label>Mod</label><select id="cMode">${Object.entries(LC.MODE_RO).map(([k, v]) => o(k, v, L.mode)).join('')}</select>
        <label>Viteză (mm/min)</label><input type="number" id="cSpeed" value="${L.speed}" step="100"><label>Treceri</label><input type="number" id="cPasses" value="${L.passes}" min="1">
        <label>Putere max (%)</label><input type="number" id="cPower" value="${L.power}" step="0.5" min="0" max="100"><label>Putere min (%)</label><input type="number" id="cMin" value="${L.minPower}" step="0.5" min="0" max="100">
        <label>Asistență aer (M8)</label><input type="checkbox" id="cAir" ${L.air ? 'checked' : ''}><label>Trimite la laser</label><input type="checkbox" id="cOut" ${L.output ? 'checked' : ''}>
        <label>Offset Z (mm)</label><input type="number" id="cZo" value="${L.zOffset}" step="0.1"><label>Coborâre Z / trecere</label><input type="number" id="cZs" value="${L.zStep}" step="0.1">
      </div>${S.machine.zEnabled ? '' : '<p class="small muted">Axa Z este dezactivată în Setări dispozitiv – valorile Z nu se trimit.</p>'}</div>
      <div data-p="l" class="hidden"><div class="form two">
        <label>Offset kerf (mm)</label><input type="number" id="cKerf" value="${L.kerf}" step="0.01"><span></span><span class="small muted">pozitiv = în afară</span>
        <label>Punți (tab-uri)</label><input type="checkbox" id="cTabs" ${L.tabs ? 'checked' : ''}><span></span><span></span>
        <label>Număr punți / formă</label><input type="number" id="cTabN" value="${L.tabCount}" min="1"><label>Lățime punte (mm)</label><input type="number" id="cTabW" value="${L.tabWidth}" step="0.1">
        <label>Perforare</label><input type="checkbox" id="cPerf" ${L.perf ? 'checked' : ''}><span></span><span></span>
        <label>Lungime tăiată (mm)</label><input type="number" id="cPerfOn" value="${L.perfOn}" step="0.1"><label>Lungime sărită (mm)</label><input type="number" id="cPerfOff" value="${L.perfOff}" step="0.1">
      </div></div>
      <div data-p="f" class="hidden"><div class="form two">
        <label>Interval linii (mm)</label><input type="number" id="cInt" value="${L.interval}" step="0.01" min="0.02"><label>Linii/inch</label><input type="number" id="cLpi" value="${Math.round(25.4 / L.interval)}" step="1">
        <label>Unghi scanare (°)</label><input type="number" id="cAng" value="${L.angle}" step="1"><label>Bidirecțional</label><input type="checkbox" id="cBidir" ${L.bidir !== false ? 'checked' : ''}>
        <label>Cross-hatch</label><input type="checkbox" id="cCross" ${L.crosshatch ? 'checked' : ''}><label>Overscan (mm)</label><input type="number" id="cOs" value="${L.overscan}" step="0.5" min="0">
        <label>Umple formele separat</label><input type="checkbox" id="cIndiv" ${L.fillIndiv ? 'checked' : ''}>
      </div></div>
      <div data-p="i" class="hidden"><div class="form two">
        <label>Mod imagine</label><select id="cDither">${[['threshold', 'Prag (threshold)'], ['ordered', 'Ordonat (Bayer)'], ['floyd', 'Floyd–Steinberg'], ['atkinson', 'Atkinson'], ['stucki', 'Stucki'], ['jarvis', 'Jarvis'], ['sierra', 'Sierra'], ['gray', 'Nuanțe de gri']].map(([k, v]) => o(k, v, L.dither)).join('')}</select>
        <label>DPI</label><input type="number" id="cDpi" value="${L.dpi}" step="10" min="25">
        <label>Negativ</label><input type="checkbox" id="cNeg" ${L.negative ? 'checked' : ''}><label>Pass-through</label><input type="checkbox" id="cPass" ${L.passThrough ? 'checked' : ''}>
      </div><p class="small muted">Interval imagine = 25,4 / DPI. Bidirecțional și overscan se iau din fila Umplere.</p></div>
      <div data-p="m" class="hidden"><div class="form"><label>Preset</label><select id="cPreset"><option value="">— alege —</option>${all.map((p, i) => `<option value="${i}">${esc(p.name)}${i >= PRESETS.length ? ' ★' : ''}</option>`).join('')}</select></div>
        <div class="row"><button id="cApplyP">Aplică presetul</button><button id="cSaveP">💾 Salvează setările curente ca preset</button><button id="cDelP">Șterge presetul ★</button></div>
        <div class="warnbox">Valorile presetate sunt doar un punct de plecare. Fă întâi un <b>Test de material</b> (Unelte laser → Test de material).</div></div>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="cOk">OK</button></div>`, close => {
      const box = $('modalBox');
      box.querySelectorAll('.dtabs button').forEach(b => b.onclick = () => { box.querySelectorAll('.dtabs button').forEach(x => x.classList.toggle('on', x === b)); box.querySelectorAll('[data-p]').forEach(p => p.classList.toggle('hidden', p.dataset.p !== b.dataset.t)); });
      $('cInt').oninput = () => $('cLpi').value = Math.round(25.4 / (num('cInt') || 0.1)); $('cLpi').oninput = () => $('cInt').value = r3(25.4 / (num('cLpi') || 254));
      const read = () => ({ name: $('cName').value || L.name, mode: $('cMode').value, speed: Math.max(1, num('cSpeed') || 1000), passes: Math.max(1, num('cPasses') | 0),
        power: Math.max(0, Math.min(100, num('cPower') || 0)), minPower: Math.max(0, Math.min(100, num('cMin') || 0)), air: chk('cAir'), output: chk('cOut'), zOffset: num('cZo') || 0, zStep: num('cZs') || 0,
        kerf: num('cKerf') || 0, tabs: chk('cTabs'), tabCount: Math.max(1, num('cTabN') | 0), tabWidth: Math.max(0.05, num('cTabW') || 0.5), perf: chk('cPerf'), perfOn: Math.max(0.05, num('cPerfOn') || 2), perfOff: Math.max(0.05, num('cPerfOff') || 1),
        interval: Math.max(0.02, num('cInt') || 0.1), angle: num('cAng') || 0, bidir: chk('cBidir'), crosshatch: chk('cCross'), overscan: Math.max(0, num('cOs') || 0), fillIndiv: chk('cIndiv'),
        dither: $('cDither').value, dpi: Math.max(25, num('cDpi') || 254), negative: chk('cNeg'), passThrough: chk('cPass') });
      const fill = p => { const set = (id, v) => { if (v === undefined) return; const el = $(id); if (el.type === 'checkbox') el.checked = !!v; else el.value = v; };
        set('cMode', p.mode); set('cSpeed', p.speed); set('cPower', p.power); set('cMin', p.minPower); set('cPasses', p.passes); set('cInt', p.interval); set('cDither', p.dither); set('cDpi', p.dpi); set('cAng', p.angle); set('cKerf', p.kerf); set('cAir', p.air); };
      $('cApplyP').onclick = () => { const p = all[+$('cPreset').value]; if (p) { fill(p); LC.toast('Preset aplicat: ' + p.name); } };
      $('cSaveP').onclick = async () => { const name = await ui.promptAsk('Numele presetului (material, grosime, operație):', ''); if (!name) return; const v = read(); delete v.name; delete v.output; userPresets.push(Object.assign({ name }, v)); LC.save('presets', userPresets); LC.toast('Preset salvat'); close(); cutDialog(L); };
      $('cDelP').onclick = () => { const i = +$('cPreset').value - PRESETS.length; if (i >= 0 && userPresets[i]) { userPresets.splice(i, 1); LC.save('presets', userPresets); close(); cutDialog(L); } };
      $('cOk').onclick = () => { LC.pushUndo(); Object.assign(L, read()); S.objects.forEach(o => { if (o.layer === L.id) delete o._pv; }); close(); LC.refresh(); };
    });
  }

  // ---------------- dialoguri de editare ----------------
  async function textDialog(existing, at) {
    const t = existing ? existing.text : Object.assign({}, S.textDef, readBar());
    modal(`<h2>${existing ? 'Editează textul' : 'Text nou'}</h2>
      <textarea id="tStr" placeholder="Scrie textul…">${esc(existing ? t.str : '')}</textarea>
      <p class="small muted">Fontul, înălțimea, alinierea și celelalte opțiuni se setează din bara de sus (Font, Înălțime, SpațiuH…). Pentru text variabil folosește {N}, {DATA}, {ORA}.</p>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="tOk">OK (Ctrl+Enter)</button></div>`, close => {
      $('tStr').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter' && e.ctrlKey) $('tOk').click(); };
      $('tOk').onclick = async () => {
        const str = $('tStr').value; if (!str.trim()) return close();
        const nt = Object.assign({}, t, { str });
        let local; try { local = await makeTextLocal(nt); } catch (e) { LC.toast(e.message, 5000); return; }
        if (!local.length) { LC.toast('Fontul ales nu conține aceste caractere'); return; }
        LC.pushUndo();
        if (existing) { existing.text = nt; existing.paths = Geo.xfPaths(local, existing.tm || M.id()); }
        else {
          const b = Geo.bboxPaths(local); const p = at || [S.machine.w / 2 - (b[2] - b[0]) / 2, S.machine.h / 2];
          const tm = M.tr(p[0] - b[0], p[1]);
          LC.addObj({ type: 'vector', layer: S.curLayer, paths: Geo.xfPaths(local, tm), text: nt, tm });
        }
        close(); LC.refresh();
      };
    });
  }
  ui.textDialog = textDialog;

  // ---------------- editare text direct pe zona de lucru ----------------
  let ted = null; const tedBox = $('textEd'), tedArea = $('textEdArea');
  function autosize() { tedArea.style.height = 'auto'; tedArea.style.height = tedArea.scrollHeight + 'px'; tedArea.style.width = 'auto'; tedArea.style.width = Math.max(180, Math.min(600, tedArea.scrollWidth + 12)) + 'px'; }
  const selMove = $('selMove');
  function posSelMove() {
    const s = LC.selObjs(); const o = !ted && !S.preview && S.tool === 'select' && s.length === 1 && s[0].text ? s[0] : null;
    if (!o) { selMove.classList.add('hidden'); return; }
    const b = LC.bbox(o); const [x, y] = LC.w2s(b[0], b[1]);
    selMove.style.left = Math.round(x - 2) + 'px'; selMove.style.top = Math.round(y + 10) + 'px'; selMove.classList.remove('hidden');
  }
  selMove.addEventListener('mousedown', e => {
    e.preventDefault(); const o = LC.selObjs()[0]; if (!o) return; LC.pushUndo(); let last = [e.clientX, e.clientY], moved = false;
    const mv = ev => { const sc = S.view.scale; const dx = (ev.clientX - last[0]) / sc, dy = -(ev.clientY - last[1]) / sc; last = [ev.clientX, ev.clientY]; moved = true; LC.applyM(o, M.tr(dx, dy)); LC.draw(); ui.numbars(); };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); if (!moved) S.undo.pop(); LC.refresh(); };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  });
  selMove.addEventListener('dblclick', () => { const o = LC.selObjs()[0]; if (o && o.text) ui.textEdit(o); });
  ui.posTextEd = () => {
    posSelMove();
    if (!ted) return;
    let x, y;
    if (ted.o && S.objects.includes(ted.o)) { const b = LC.bbox(ted.o); [x, y] = LC.w2s(b[0], b[1]); }
    else { const t = ted.t; [x, y] = LC.w2s(ted.at[0], ted.at[1] - t.size * 0.3); }
    tedBox.style.left = Math.round(x - 4) + 'px'; tedBox.style.top = Math.round(y + 10) + 'px';
    const cw = caretW(tedArea.selectionEnd); if (cw) { const [cx, cy] = LC.w2s(cw[1][0], cw[1][1]); tedArea.style.left = Math.round(cx - x + 4) + 'px'; tedArea.style.top = Math.round(cy - y - 10) + 'px'; }
  };
  let tedT = null;
  async function caretsFor(t) {
    const builtin = !t.family || t.family === 'Roboto (inclus)';
    const style = t.bold && t.italic ? 'Bold Italic' : t.bold ? 'Bold' : t.italic ? 'Italic' : 'Regular';
    let font = null; try { font = builtin ? null : await Geo.getFont(t.family, style); } catch (e) { }
    return Geo.textCarets(Object.assign({}, t, { font }));
  }
  async function tedUpdate() {
    if (!ted) return; const str = tedArea.value;
    if (!str.length) { if (ted.o) { ted.at = M.ap(ted.o.tm, [0, 0]); S.objects = S.objects.filter(o => o !== ted.o); ted.o = null; S.sel = []; } ted.car = null; LC.draw(); return; }
    const t = Object.assign({}, ted.o ? ted.o.text : ted.t, { str });
    let local; try { local = await makeTextLocal(t); } catch (e) { LC.toast(e.message, 4000); return; }
    if (!ted) return;
    if (!ted.o) { ted.o = LC.addObj({ type: 'vector', layer: S.curLayer, paths: [], text: t, tm: M.tr(ted.at[0], ted.at[1]) }); }
    ted.o.text = t; ted.o.paths = Geo.xfPaths(local, ted.o.tm); S.sel = [ted.o.id];
    ted.car = await caretsFor(t); if (!ted) return;
    LC.draw(); ui.numbars();
  }
  // cursorul de text desenat direct pe zona de lucru (fără căsuță)
  const caretW = i => { if (!ted) return null; const tm = ted.o ? ted.o.tm : M.tr(ted.at[0], ted.at[1]);
    const t = ted.o ? ted.o.text : ted.t, c = ted.car && ted.car.carets[Math.min(i, ted.car.carets.length - 1)];
    if (!c) return [M.ap(tm, [0, -t.size * 0.28]), M.ap(tm, [0, t.size * 1.15])];
    return [M.ap(tm, c[2]), M.ap(tm, c[1])]; };
  let blinkOn = true, blinkT = null;
  ui.drawTextCaret = ctx => {
    if (!ted) return;
    const s0 = tedArea.selectionStart, s1 = tedArea.selectionEnd;
    if (ted.o && S.objects.includes(ted.o)) { const b = LC.bbox(ted.o), [x0, y0] = LC.w2s(b[0], b[3]), [x1, y1] = LC.w2s(b[2], b[1]);
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(214,51,200,.55)'; ctx.lineWidth = 1; ctx.strokeRect(x0 - 6, y0 - 6, x1 - x0 + 12, y1 - y0 + 12); ctx.restore(); }
    if (s1 > s0 && ted.car) { ctx.fillStyle = 'rgba(214,51,200,.22)'; for (let i = s0; i < s1; i++) { if (tedArea.value[i] === '\n') continue; const a = caretW(i), b = caretW(i + 1); const P = [a[0], b[0], b[1], a[1]].map(q => LC.w2s(q[0], q[1]));
      ctx.beginPath(); P.forEach((q, k) => k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); } }
    if (!blinkOn && s1 === s0) return;
    const [b, t] = caretW(tedArea.selectionDirection === 'backward' ? s0 : s1).map(q => LC.w2s(q[0], q[1]));
    const ang = Math.atan2(t[1] - b[1], t[0] - b[0]), nx = Math.cos(ang + Math.PI / 2) * 3.5, ny = Math.sin(ang + Math.PI / 2) * 3.5;
    ctx.save(); ctx.strokeStyle = '#d633c8'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(t[0], t[1]);
    ctx.moveTo(b[0] - nx, b[1] - ny); ctx.lineTo(b[0] + nx, b[1] + ny); ctx.moveTo(t[0] - nx, t[1] - ny); ctx.lineTo(t[0] + nx, t[1] + ny); ctx.stroke(); ctx.restore();
  };
  const kickBlink = () => { blinkOn = true; clearInterval(blinkT); blinkT = setInterval(() => { if (!ted) { clearInterval(blinkT); return; } blinkOn = !blinkOn; LC.draw(); }, 530); LC.draw(); };
  // clic în interiorul textului în timpul editării = mută cursorul acolo
  ui.tedHit = p => {
    if (!ted || !ted.o || !S.objects.includes(ted.o) || !ted.car) return false; const b = LC.bbox(ted.o), pad = 3 / S.view.scale + 1;
    if (p[0] < b[0] - pad || p[0] > b[2] + pad || p[1] < b[1] - pad || p[1] > b[3] + pad) return false;
    let best = 0, bd = 1e9; ted.car.carets.forEach((c, i) => { const [q0, q1] = caretW(i), m = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2], d = Math.hypot(m[0] - p[0], (m[1] - p[1]) * 0.35); if (d < bd) { bd = d; best = i; } });
    tedArea.focus(); tedArea.setSelectionRange(best, best); kickBlink(); return true;
  };
  ui.textEdit = (o, at) => {
    if (ted) tedFinish();
    LC.pushUndo();
    ted = { o: o || null, at: at || null, t: Object.assign({}, S.textDef, readBar()), orig: o ? o.text.str : null, car: null };
    if (o) S.sel = [o.id];
    tedArea.value = o ? o.text.str : ''; tedBox.classList.remove('hidden'); ui.posTextEd();
    if (o) caretsFor(o.text).then(c => { if (ted && ted.o === o) { ted.car = c; LC.draw(); } });
    setTimeout(() => { tedArea.focus(); const n = tedArea.value.length; tedArea.setSelectionRange(n, n); kickBlink(); }, 0);
  };
  function tedFinish(cancel) {
    if (!ted) return; const t = ted; ted = null; clearTimeout(tedT); clearInterval(blinkT);
    tedBox.classList.add('hidden');
    if (cancel && t.orig !== null && t.o) { t.o.text.str = t.orig; regenText(t.o).then(() => LC.refresh()); return; }
    if (!t.o) S.undo.pop();   // nimic scris
    if (t.o && !t.o.text.str.trim()) S.objects = S.objects.filter(x => x !== t.o);
    LC.setTool('select'); LC.refresh();
  }
  ui.tedFinish = tedFinish;
  ui.tedActive = () => !!ted;
  tedArea.addEventListener('input', () => { kickBlink(); clearTimeout(tedT); tedT = setTimeout(tedUpdate, 15); });
  document.addEventListener('selectionchange', () => { if (ted && document.activeElement === tedArea) kickBlink(); });
  tedArea.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); tedUpdate().then(() => tedFinish()); } if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); tedUpdate().then(() => tedFinish()); } });
  tedArea.addEventListener('blur', () => setTimeout(() => { if (ted && document.activeElement !== tedArea && !ted.moving) tedUpdate().then(() => tedFinish()); }, 120));
  $('textEdMove').addEventListener('mousedown', e => {
    e.preventDefault(); if (!ted) return; ted.moving = true;
    let last = [e.clientX, e.clientY];
    const mv = ev => { const sc = S.view.scale; const dx = (ev.clientX - last[0]) / sc, dy = -(ev.clientY - last[1]) / sc; last = [ev.clientX, ev.clientY];
      if (ted.o) LC.applyM(ted.o, M.tr(dx, dy)); else ted.at = [ted.at[0] + dx, ted.at[1] + dy]; LC.draw(); ui.numbars(); };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); if (ted) { ted.moving = false; tedArea.focus(); } };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  });

  function polyDialog() {
    modal(`<h2>Opțiuni poligon / stea</h2><div class="form"><label>Laturi poligon</label><input type="number" id="gN" value="${S.poly.sides}" min="3" max="64">
      <label>Vârfuri stea</label><input type="number" id="gP" value="${S.poly.points || 5}" min="3" max="64"><label>Rază interioară stea (%)</label><input type="number" id="gIn" value="${Math.round(S.poly.inner * 100)}" min="5" max="95"></div>
      <p class="small muted">Alegi forma din butonul de forme (dublu clic), apoi tragi pe zona de lucru. Laturile se pot schimba și după desenare, din bara de sus.</p><div class="actions"><button data-close>Renunță</button><button class="accent" id="gOk">OK</button></div>`, close => {
      $('gOk').onclick = () => { S.poly = { sides: Math.max(3, num('gN') | 0), points: Math.max(3, num('gP') | 0), inner: Math.max(0.05, Math.min(0.95, num('gIn') / 100)) }; LC.save('poly', S.poly); close(); };
    });
  }
  function offsetDialog() {
    if (!LC.needSel()) return;
    modal(`<h2>Offset forme</h2><div class="form"><label>Distanță (mm)</label><input type="number" id="oD" value="2" step="0.1">
      <label>Direcție</label><select id="oDir"><option value="out">În afară</option><option value="in">Înăuntru</option><option value="both">Ambele</option></select>
      <label>Colțuri</label><select id="oJ"><option value="round">Rotunjite</option><option value="miter">Ascuțite</option><option value="square">Teșite</option></select>
      <label>Păstrează originalul</label><input type="checkbox" id="oK" checked></div>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="oOk">OK</button></div>`, close => {
      $('oOk').onclick = () => { const d = Math.abs(num('oD') || 1), dir = $('oDir').value, j = $('oJ').value, keep = chk('oK'); close();
        if (dir === 'both') { const sel = S.sel.slice(); LC.offsetSel(d, j, true); const a = S.sel.slice(); S.sel = sel; LC.offsetSel(-d, j, keep); S.sel = S.sel.concat(a); LC.refresh(); }
        else LC.offsetSel(dir === 'out' ? d : -d, j, keep); };
    });
  }
  function gridDialog() {
    const b = LC.selBBox(); if (!b) return LC.toast('Selectează mai întâi un obiect');
    modal(`<h2>Matrice în grilă</h2><div class="form two"><label>Coloane</label><input type="number" id="aC" value="3" min="1"><label>Rânduri</label><input type="number" id="aR" value="2" min="1">
      <label>Spațiu orizontal (mm)</label><input type="number" id="aSX" value="5" step="0.5"><label>Spațiu vertical (mm)</label><input type="number" id="aSY" value="5" step="0.5"></div>
      <p class="small muted">Spațiul se adaugă la dimensiunea selecției (${r3(b[2] - b[0])} × ${r3(b[3] - b[1])} mm).</p>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="aOk">OK</button></div>`, close => {
      $('aOk').onclick = () => { close(); LC.gridArray(Math.max(1, num('aC') | 0), Math.max(1, num('aR') | 0), b[2] - b[0] + (num('aSX') || 0), b[3] - b[1] + (num('aSY') || 0)); };
    });
  }
  function circDialog() {
    const b = LC.selBBox(); if (!b) return LC.toast('Selectează mai întâi un obiect');
    modal(`<h2>Matrice circulară</h2><div class="form two"><label>Număr de copii</label><input type="number" id="cN" value="6" min="2"><label>Unghi total (°)</label><input type="number" id="cT" value="360">
      <label>Centru X</label><input type="number" id="cX" value="${r3((b[0] + b[2]) / 2)}" step="0.5"><label>Centru Y</label><input type="number" id="cY" value="${r3(b[1] - 20)}" step="0.5">
      <label>Rotește copiile</label><input type="checkbox" id="cRot" checked></div>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="cOk2">OK</button></div>`, close => {
      $('cOk2').onclick = () => { close(); LC.circArray(Math.max(2, num('cN') | 0), num('cX'), num('cY'), chk('cRot'), num('cT') || 360); };
    });
  }
  function simplifyDialog() {
    if (!LC.needSel()) return;
    modal(`<h2>Optimizează forma</h2><div class="form"><label>Toleranță (mm)</label><input type="number" id="sT" value="0.05" step="0.01"></div>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="sOk">OK</button></div>`, close => {
      $('sOk').onclick = () => { const tol = num('sT') || 0.05; LC.pushUndo(); let a = 0, b = 0;
        LC.selObjs().forEach(o => { if (o.type !== 'vector') return; delete o.text; delete o.shape; delete o.tm; o.paths = o.paths.map(p => { a += p.pts.length; const pts = p.closed ? Geo.simplifyDP(p.pts.concat([p.pts[0]]), tol).slice(0, -1) : Geo.simplifyDP(p.pts, tol); b += pts.length; return { closed: p.closed, pts }; }); });
        close(); LC.refresh(); LC.toast(`Noduri: ${a} → ${b}`); };
    });
  }
  function imgAdjustDialog() {
    const o = LC.selObjs().find(x => x.type === 'image'); if (!o) return LC.toast('Selectează o imagine');
    const a = o.adj; const before = JSON.stringify(a);
    modal(`<h2>Ajustări imagine</h2><div class="form">
      <label>Luminozitate</label><input type="range" id="iBr" min="-100" max="100" value="${a.brightness}">
      <label>Contrast</label><input type="range" id="iCt" min="-100" max="200" value="${a.contrast}">
      <label>Gamma</label><input type="range" id="iGm" min="0.2" max="3" step="0.05" value="${a.gamma || 1}">
      <label>Prag (mod threshold)</label><input type="range" id="iTh" min="0" max="255" value="${a.threshold ?? 128}">
      <label>Mod imagine (strat)</label><select id="iMode">${[['threshold', 'Prag'], ['ordered', 'Ordonat'], ['floyd', 'Floyd–Steinberg'], ['atkinson', 'Atkinson'], ['stucki', 'Stucki'], ['jarvis', 'Jarvis'], ['sierra', 'Sierra'], ['gray', 'Nuanțe de gri']].map(([k, v]) => `<option value="${k}" ${S.layers[o.layer].dither === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      </div><div class="actions"><button id="iReset">Resetează</button><button id="iCancel">Renunță</button><button class="accent" id="iOk">OK</button></div>`, close => {
      const upd = () => { a.brightness = num('iBr'); a.contrast = num('iCt'); a.gamma = num('iGm'); a.threshold = num('iTh'); S.layers[o.layer].dither = $('iMode').value; delete o._pv; LC.draw(); };
      ['iBr', 'iCt', 'iGm', 'iTh', 'iMode'].forEach(id => $(id).oninput = upd);
      $('iReset').onclick = () => { $('iBr').value = 0; $('iCt').value = 0; $('iGm').value = 1; $('iTh').value = 128; upd(); };
      $('iCancel').onclick = () => ui.cancelModal();
      $('iOk').onclick = () => { const after = JSON.stringify(a); Object.assign(a, JSON.parse(before)); LC.pushUndo(); Object.assign(a, JSON.parse(after)); delete o._pv; close(); LC.refresh(); };
    }, () => { Object.assign(a, JSON.parse(before)); delete o._pv; LC.draw(); });
  }
  function traceDialog() {
    const o = LC.selObjs().find(x => x.type === 'image'); if (!o) return LC.toast('Selectează o imagine pentru trasare');
    const P = Object.assign({ lo: 0, hi: 128, ignore: 0.5, smooth: 1, tol: 0.6, fade: 0.5, points: false, del: false }, LC.store('traceOpts', {}));
    modal(`<h2>Trasează imaginea</h2>
      <div style="display:flex;gap:14px">
        <div><canvas id="trCv" width="460" height="380" style="background:#fff;border:1px solid #555"></canvas><div id="trInfo" class="small muted"></div></div>
        <div class="form" style="grid-template-columns:150px 170px;align-content:start">
          <label>Prag inferior (cutoff)</label><div><input type="range" id="trLo" min="0" max="255" value="${P.lo}"> <span id="vLo"></span></div>
          <label>Prag superior</label><div><input type="range" id="trHi" min="0" max="255" value="${P.hi}"> <span id="vHi"></span></div>
          <label>Ignoră pete sub (mm²)</label><input type="number" id="trIg" value="${P.ignore}" step="0.1" min="0">
          <label>Netezire</label><div><input type="range" id="trS" min="0" max="3" step="1" value="${P.smooth}"> <span id="vS"></span></div>
          <label>Optimizare (px)</label><div><input type="range" id="trTol" min="0.1" max="3" step="0.1" value="${P.tol}"> <span id="vT"></span></div>
          <label>Estompare imagine</label><input type="range" id="trFade" min="0" max="1" step="0.05" value="${P.fade}">
          <label>Arată punctele</label><input type="checkbox" id="trPts" ${P.points ? 'checked' : ''}>
          <label>Șterge imaginea după</label><input type="checkbox" id="trDel" ${P.del ? 'checked' : ''}>
          <label>Pune pe stratul</label><select id="trLayer">${LC.PALETTE.slice(0, 30).map((c, i) => `<option value="${i}" style="background:${c}" ${i === (S.curLayer === o.layer ? (o.layer + 1) % 30 : S.curLayer) ? 'selected' : ''}>${String(i).padStart(2, '0')}</option>`).join('')}</select>
        </div>
      </div>
      <p class="small muted">Se trasează pixelii cu luminozitatea între pragul inferior și cel superior (0 = negru, 255 = alb).</p>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="trOk">OK</button></div>`, close => {
      const cv2 = $('trCv'), c2 = cv2.getContext('2d'); let last = null, tmr = null;
      const read = () => ({ lo: Math.min(num('trLo'), num('trHi')), hi: Math.max(num('trLo'), num('trHi')), ignore: num('trIg') || 0, smooth: +$('trS').value, tol: num('trTol'), fade: num('trFade'), points: chk('trPts'), del: chk('trDel') });
      const draw = () => {
        const p = read(); $('vLo').textContent = p.lo; $('vHi').textContent = p.hi; $('vS').textContent = p.smooth; $('vT').textContent = p.tol;
        const t = LC.traceRaw(o, p); last = t;
        const sc = Math.min(cv2.width / t.r.w, cv2.height / t.r.h), ox = (cv2.width - t.r.w * sc) / 2, oy = (cv2.height - t.r.h * sc) / 2;
        c2.fillStyle = '#fff'; c2.fillRect(0, 0, cv2.width, cv2.height);
        if (!draw.imgC || draw.key !== t.r) { const ic = document.createElement('canvas'); ic.width = t.r.w; ic.height = t.r.h; const ix = ic.getContext('2d'); const id = ix.createImageData(t.r.w, t.r.h);
          for (let i = 0; i < t.r.g.length; i++) { const v = t.r.g[i]; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; } ix.putImageData(id, 0, 0); draw.imgC = ic; draw.key = t.r; }
        c2.globalAlpha = 1 - p.fade; c2.drawImage(draw.imgC, ox, oy, t.r.w * sc, t.r.h * sc); c2.globalAlpha = 1;
        c2.strokeStyle = '#e5383b'; c2.lineWidth = 1.2; c2.beginPath();
        t.loops.forEach(l => { l.forEach((q, i) => { const x = ox + q[0] * sc, y = oy + q[1] * sc; i ? c2.lineTo(x, y) : c2.moveTo(x, y); }); c2.closePath(); }); c2.stroke();
        if (p.points) { c2.fillStyle = '#2d7ff9'; t.loops.forEach(l => l.forEach(q => c2.fillRect(ox + q[0] * sc - 1.5, oy + q[1] * sc - 1.5, 3, 3))); }
        $('trInfo').textContent = `${t.loops.length} contururi · ${t.loops.reduce((a, l) => a + l.length, 0)} noduri`;
      };
      const later = () => { clearTimeout(tmr); tmr = setTimeout(draw, 60); };
      $('modalBox').querySelectorAll('input').forEach(i => i.addEventListener('input', later));
      draw();
      $('trOk').onclick = () => {
        const p = read(); LC.save('traceOpts', p); const paths = LC.traceImage(o, p); if (!paths.length) return LC.toast('Nu am găsit contururi – schimbă pragurile');
        LC.pushUndo(); if (p.del) S.objects = S.objects.filter(x => x !== o);
        const n = LC.addObj({ type: 'vector', layer: +$('trLayer').value, paths }); close(); LC.refresh(); LC.toast(paths.length + ' contururi create');
      };
    });
  }
  function moveToDialog() {
    if (!needConn()) return;
    modal(`<h2>Mergi la poziția</h2><div class="form"><label>X (mm)</label><input type="number" id="mX" value="0" step="1"><label>Y (mm)</label><input type="number" id="mY" value="0" step="1"></div>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="mOk">Mergi</button></div>`, close => {
      $('mOk').onclick = () => { grbl.send('G90'); grbl.send(`G0 X${num('mX')} Y${num('mY')}`); close(); };
    });
  }
  function shortcutsDialog() {
    const rows = Object.values(MENUS).flat().filter(i => i !== '-' && i[1]).map(i => `<tr><td>${i[0]}</td><td><code>${i[1]}</code></td></tr>`).join('');
    modal(`<h2>Scurtături de tastatură</h2><table class="grblTable">${rows}<tr><td>Mută selecția 1 mm / 10 mm</td><td><code>Săgeți / Shift+Săgeți</code></td></tr>
      <tr><td>Deplasare vedere</td><td><code>Clic dreapta/mijloc + trage</code></td></tr><tr><td>Zoom</td><td><code>Rotiță</code></td></tr>
      <tr><td>Selecție completă / atingere</td><td><code>Trage spre dreapta / stânga</code></td></tr><tr><td>Duplică prin tragere</td><td><code>Ctrl+Alt+trage</code></td></tr>
      <tr><td>Fără magnet la grilă</td><td><code>Alt</code></td></tr></table><div class="actions"><button data-close>OK</button></div>`);
  }
  function deviceDialog() {
    const m = S.machine;
    modal(`<h2>Setări dispozitiv</h2><div class="form two">
      <label>Model</label><select id="dModel">${Object.entries(LC.MACHINES).map(([k, v]) => `<option value="${k}" ${m.key === k ? 'selected' : ''}>${v.name}</option>`).join('')}</select><label>Baud rate</label><select id="dBaud">${[115200, 250000, 230400, 57600, 9600].map(b => `<option ${m.baud == b ? 'selected' : ''}>${b}</option>`).join('')}</select>
      <label>Zona de lucru X (mm)</label><input type="number" id="dW" value="${m.w}"><label>Zona de lucru Y (mm)</label><input type="number" id="dH" value="${m.h}">
      <label>S maxim ($30)</label><input type="number" id="dS" value="${m.sMax}"><label>Viteză rapidă (mm/min)</label><input type="number" id="dR" value="${m.rapid}">
      <label>Limită putere (%)</label><input type="number" id="dCap" value="${m.powerCap}" min="1" max="100"><label>Axa Z activă</label><input type="checkbox" id="dZ" ${m.zEnabled ? 'checked' : ''}>
      <label>Buton Fire activ</label><input type="checkbox" id="dFire" ${m.fireEnabled ? 'checked' : ''}><label>Putere Fire (%)</label><input type="number" id="dFireP" value="${m.firePower}" min="0.1" max="10" step="0.1">
      <label>Confirmare siguranță la Start</label><input type="checkbox" id="dSafe" ${m.safety ? 'checked' : ''}><label>Conectare automată la pornire</label><input type="checkbox" id="dAuto" ${S.autoConnect ? 'checked' : ''}>
      </div>
      <fieldset><legend>Rotativ (rolă)</legend><div class="form two"><label>Rotativ activ</label><input type="checkbox" id="dRot" ${m.rotary.on ? 'checked' : ''}><span></span><span></span>
        <label>mm pe rotație (axa Y)</label><input type="number" id="dRmm" value="${m.rotary.mmPerRot}" step="0.1"><label>Diametru obiect (mm)</label><input type="number" id="dRd" value="${m.rotary.diameter}" step="0.5"></div></fieldset>
      <fieldset><legend>G-code personalizat</legend><div class="form"><label>La început</label><textarea id="dStart">${esc(m.startGcode)}</textarea><label>La final</label><textarea id="dEnd">${esc(m.endGcode)}</textarea></div></fieldset>
      <div class="warnbox">Laserul trebuie să fie în mod laser: <code>$32=1</code>. S maxim trebuie să fie egal cu <code>$30</code> (de obicei 1000).</div>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="dOk">Salvează</button></div>`, close => {
      $('dModel').onchange = () => { const v = LC.MACHINES[$('dModel').value]; $('dW').value = v.w; $('dH').value = v.h; $('dS').value = v.sMax; $('dR').value = v.rapid; };
      $('dOk').onclick = () => {
        Object.assign(m, { key: $('dModel').value, name: LC.MACHINES[$('dModel').value].name, baud: +$('dBaud').value, w: num('dW') || 400, h: num('dH') || 400, sMax: num('dS') || 1000, rapid: num('dR') || 5000,
          powerCap: Math.max(1, Math.min(100, num('dCap') || 100)), zEnabled: chk('dZ'), fireEnabled: chk('dFire'), firePower: num('dFireP') || 1, safety: chk('dSafe'),
          rotary: { on: chk('dRot'), mmPerRot: num('dRmm') || 40, diameter: num('dRd') || 50 }, startGcode: $('dStart').value, endGcode: $('dEnd').value });
        S.autoConnect = chk('dAuto'); LC.save('autoConnect', S.autoConnect);
        LC.saveMachine(); close(); LC.fit(); LC.refresh();
      };
    });
  }
  function optimizeDialog() {
    const o = S.optimize;
    modal(`<h2>Setări optimizare</h2><div class="form">
      <label>Taie întâi formele interioare</label><input type="checkbox" id="oIn" ${o.innerFirst ? 'checked' : ''}>
      <label>Reduce deplasările (cel mai apropiat)</label><input type="checkbox" id="oNe" ${o.nearest ? 'checked' : ''}>
      <label>Alege cel mai bun punct de start</label><input type="checkbox" id="oBs" ${o.bestStart ? 'checked' : ''}>
      <label>Întoarcere la origine la final</label><input type="checkbox" id="oRh" ${o.returnHome ? 'checked' : ''}>
      </div><p class="small muted">Ordinea straturilor este cea din tabelul Tăieri/Straturi.</p><div class="actions"><button data-close>Renunță</button><button class="accent" id="oOk">OK</button></div>`, close => {
      $('oOk').onclick = () => { Object.assign(o, { innerFirst: chk('oIn'), nearest: chk('oNe'), bestStart: chk('oBs'), returnHome: chk('oRh') }); LC.save('optimize', o); close(); updateEstimate(); };
    });
  }

  // ---------------- setări cursor: stil, culoare, contur, mărime, linii de ghidaj ----------------
  function cursorDialog() {
    const old = Object.assign({}, S.cursor); let c = Object.assign({}, S.cursor);
    const PRE = [['Negru', '#000000', '#ffffff'], ['Alb', '#ffffff', '#000000'], ['Roșu', '#e5383b', '#ffffff'], ['Albastru', '#2d7ff9', '#ffffff'], ['Verde', '#18a058', '#ffffff'], ['Portocaliu', '#f28c28', '#000000'], ['Mov', '#8e44ad', '#ffffff'], ['Galben', '#ffd60a', '#000000']];
    modal(`<h2>Setări cursor</h2>
      <div class="curPrev"><div class="cpL"></div><div class="cpD"></div></div>
      <div class="form">
        <label>Stil</label><div class="seg2"><button data-st="bc">BurnCraft (vizibil pe orice fundal)</button><button data-st="win">Cursoarele Windows</button></div>
        <label>Culori gata făcute</label><div class="curSw">${PRE.map(([n, a, b], i) => `<button data-pre="${i}" title="${n}" style="background:${a};box-shadow:inset 0 0 0 3px ${b}"></button>`).join('')}</div>
        <label>Culoare cursor</label><input type="color" id="cuCol">
        <label>Culoare contur</label><input type="color" id="cuOut">
        <label>Mărime</label><div class="curSz"><input type="range" id="cuSize" min="20" max="64" step="4"><span id="cuSizeV"></span></div>
        <label>Linii de ghidaj pe toată zona</label><input type="checkbox" id="cuGd">
        <label>Culoare linii de ghidaj</label><input type="color" id="cuGdc">
      </div>
      <p class="small muted">Liniile de ghidaj urmăresc cursorul pe toată zona de lucru, ca să aliniezi ușor formele. Modificările se văd imediat.</p>
      <div class="actions"><button id="cuReset">Implicit</button><span style="flex:1"></span><button data-close>Renunță</button><button class="accent" id="cuOk">OK</button></div>`, close => {
      const sync = () => {
        document.querySelectorAll('[data-st]').forEach(b => b.classList.toggle('on', b.dataset.st === c.style));
        $('cuCol').value = c.color; $('cuOut').value = c.outline; $('cuSize').value = c.size; $('cuSizeV').textContent = c.size + ' px'; $('cuGd').checked = !!c.guides; $('cuGdc').value = c.guideColor;
        const custom = c.style !== 'win';['cuCol', 'cuOut', 'cuSize'].forEach(id => $(id).disabled = !custom); document.querySelectorAll('[data-pre]').forEach(b => b.disabled = !custom);
        const prev = custom ? ['cross', 'move', 'bend'].map(k => `<span>${LC.curSvg(k, c)}</span>`).join('') : '<span class="small">cursoarele standard Windows</span>';
        document.querySelectorAll('.curPrev > div').forEach(d => d.innerHTML = prev);
        LC.setCursorPrefs(c); };
      document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { c.style = b.dataset.st; sync(); });
      document.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => { const p = PRE[+b.dataset.pre]; c.color = p[1]; c.outline = p[2]; sync(); });
      $('cuCol').oninput = () => { c.color = $('cuCol').value; sync(); }; $('cuOut').oninput = () => { c.outline = $('cuOut').value; sync(); };
      $('cuSize').oninput = () => { c.size = +$('cuSize').value; sync(); }; $('cuGd').onchange = () => { c.guides = $('cuGd').checked; sync(); }; $('cuGdc').oninput = () => { c.guideColor = $('cuGdc').value; sync(); };
      $('cuReset').onclick = () => { c = Object.assign({}, LC.CUR_DEF); sync(); };
      $('cuOk').onclick = () => { LC.setCursorPrefs(c); close(); LC.toast('Cursor salvat'); };
      sync();
    }, () => LC.setCursorPrefs(old));
  }

  // contopire linii suprapuse: distanța maximă dintre linii (implicit ~ grosimea fasciculului)
  async function mergeDialog() {
    const pool = (S.sel.length ? LC.selObjs() : S.objects).filter(o => o.type === 'vector'); if (!pool.length) return LC.toast('Nu sunt linii de contopit');
    const v = await ui.ask({ title: 'Contopește liniile suprapuse', icon: 'q',
      text: `Liniile paralele de aceeași culoare mai apropiate decât distanța de mai jos devin o singură linie, pe mijloc. Fasciculul unui laser cu diodă are cam 0,08–0,15 mm.${S.sel.length ? '' : ' Nu ai nimic selectat: lucrez pe tot desenul.'} Distanța maximă între linii (mm):`,
      input: String(LC.store('mergeTol', 0.1)).replace('.', ','),
      buttons: [{ label: 'Renunță', value: false, cancel: true }, { label: 'Contopește', value: true, accent: true }] });
    if (v == null || v === false) return;
    const tol = Math.max(0.01, Math.min(5, parseFloat(String(v).replace(',', '.')) || 0.1)); LC.save('mergeTol', tol); LC.mergeOverlaps(tol);
  }
  // ---------------- fereastră de întrebare în stilul aplicației (în loc de confirm / prompt ale Windows) ----------------
  ui.ask = ({ title = '', text = '', icon = 'q', buttons = [{ label: 'Renunță', value: false }, { label: 'OK', value: true, accent: true }], input = null } = {}) => new Promise(res => {
    const box = document.createElement('div'); box.id = 'askBox';
    const esc2 = s => String(s).replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
    box.innerHTML = `<div class="ab"><div class="abh"><img src="${window.BC_LOGO || 'icon.png'}"><span>BurnCraft Studio</span></div>
      <div class="abb"><div class="abi ${icon}">${icon === 'warn' ? '!' : icon === 'i' ? 'i' : '?'}</div><div style="flex:1"><div class="abt">${esc2(title)}</div><div class="abd">${esc2(text)}</div>${input !== null ? `<input type="text" id="askIn" value="${esc2(input)}">` : ''}</div></div>
      <div class="abf">${buttons.map((b, i) => `<button data-i="${i}" class="${b.accent ? 'accent' : ''}${b.danger ? ' danger' : ''}">${esc2(b.label)}</button>`).join('')}</div></div>`;
    document.body.appendChild(box);
    const done = v => { box.remove(); document.removeEventListener('keydown', kd, true); res(v); };
    const cancelV = buttons.find(b => b.cancel) || buttons[0];
    const val = b => input !== null ? (b.value ? box.querySelector('#askIn').value : null) : b.value;
    box.querySelectorAll('.abf button').forEach(bt => bt.onclick = () => done(val(buttons[+bt.dataset.i])));
    const kd = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(val(cancelV)); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const def = buttons.find(b => b.accent) || buttons[buttons.length - 1]; done(val(def)); } };
    document.addEventListener('keydown', kd, true);
    setTimeout(() => { const i = box.querySelector('#askIn'); if (i) { i.focus(); i.select(); } else (box.querySelector('.abf .accent') || box.querySelector('.abf button:last-child')).focus(); }, 0);
  });
  ui.confirmAsk = (title, text, okLabel = 'OK', danger = false) => ui.ask({ title, text, icon: danger ? 'warn' : 'q', buttons: [{ label: 'Renunță', value: false, cancel: true }, { label: okLabel, value: true, accent: !danger, danger }] });
  ui.promptAsk = (title, def = '') => ui.ask({ title, icon: 'q', input: def, buttons: [{ label: 'Renunță', value: false, cancel: true }, { label: 'OK', value: true, accent: true }] });

  // ---------------- recomandare: DXF / SVG / G-code să se deschidă direct cu programul ----------------
  async function askDefaultApps(fromMenu) {
    const EF = window.electronFiles; if (!EF || !EF.openDefaultApps) { if (fromMenu) LC.toast('Disponibil doar în aplicația Windows'); return; }
    if (EF.registerType) await EF.registerType();
    const r = await ui.ask({ title: 'Deschizi desenele DXF și SVG direct cu BurnCraft Studio?', icon: 'q',
      text: 'BurnCraft Studio apare deja recomandat când dai dublu clic pe un fișier .dxf, .svg sau .gcode. Ca să se deschidă mereu direct, alege BurnCraft Studio în Setările Windows (Windows nu lasă programele să se facă singure implicite): se deschide pagina, apeși pe .dxf, apoi pe .svg, și alegi BurnCraft Studio.',
      buttons: [{ label: fromMenu ? 'Renunță' : 'Nu acum', value: false, cancel: true }, { label: 'Deschide Setările', value: true, accent: true }] });
    LC.save('defaultAppsAsked', true);
    if (r) { const ok = await EF.openDefaultApps(); if (!ok) LC.toast('Nu am putut deschide Setările – caută „Aplicații implicite” în Start', 6000); }
  }
  ui.askDefaultApps = askDefaultApps;
  // la prima pornire (o singură dată) întrebăm, după ce se încarcă programul
  setTimeout(() => { const EF = window.electronFiles; if (EF && EF.platform === 'win32' && !LC.store('defaultAppsAsked', false) && !document.getElementById('askBox')) askDefaultApps(false); }, 2500);

  // ---------------- fișiere ----------------
  async function importFiles(files) {
    for (const f of files) {
      const ext = f.name.split('.').pop().toLowerCase();
      try {
        LC.pushUndo();
        if (ext === 'dxf') { const r = LC.placeDXF(Importers.importDXF(await Importers.fileToText(f)), { name: f.name });
          let msg = `${f.name}: ${r.objects} ${r.objects === 1 ? 'obiect' : 'obiecte'}, ${r3(r.w)} × ${r3(r.h)} mm`;
          if (r.names) msg += ` · ${r.names.length} straturi: ${r.names.slice(0, 6).join(', ')}${r.names.length > 6 ? '…' : ''}`;
          if (r.big) msg += ' · ⚠ mai mare decât zona de lucru'; else if (r.moved) msg += ' · mutat în centrul zonei';
          if (r.info.skippedOff) msg += ` · ${r.info.skippedOff} elemente de pe straturi oprite nu au fost importate`;
          if (r.info.skippedText) msg += ` · ${r.info.skippedText} texte DXF ignorate (transformă-le în contur în CAD)`;
          LC.toast(msg, 7000); continue; }
        if (ext === 'lac') { const lac = await Importers.importLAC(await f.arrayBuffer()); const r = LC.placeLAC(lac); if (!r || !r.objects) throw new Error('fișierul nu conține linii de importat');
          let msg = `${lac.title || f.name}: ${r.objects} ${r.objects === 1 ? 'formă' : 'forme'}, ${r3(r.w)} × ${r3(r.h)} mm · ${lac.groups.map(g => g.name).join(', ')}`;
          if (lac.material) msg += ` · material: ${lac.material}`;
          if (r.big) msg += ' · ⚠ mai mare decât zona de lucru'; else if (r.moved) msg += ' · mutat în centrul zonei';
          if (lac.skipped) msg += ` · ${lac.skipped} elemente (imagini/text) nu au putut fi importate`;
          msg += ' · verifică viteza și puterea: sunt cele din Bambu Suite';
          LC.toast(msg, 9000); continue; }
        if (ext === 'svg') { const ps = Importers.importSVG(await Importers.fileToText(f));
          const ls = LC.placeColored(ps, { name: f.name }); if (ls.length > 1) LC.toast(`${f.name}: ${ls.length} culori → straturile ${ls.map(l => String(l).padStart(2, '0')).join(', ')}`, 4000); else { const b = LC.selBBox(); LC.toast(`Importat: ${f.name} (${r3(b[2] - b[0])} × ${r3(b[3] - b[1])} mm)`); } continue; }
        else if (ext === 'bcs' || ext === 'lcp') { S.undo.pop(); await openProject(f); continue; }
        else if (/gcode|nc|gc|ngc/.test(ext)) { S.undo.pop(); loadGcodeFile(f); continue; }
        else await LC.addImage(await Importers.fileToDataURL(f), f.name);
        const b = LC.selBBox(); LC.toast(`Importat: ${f.name} (${r3(b[2] - b[0])} × ${r3(b[3] - b[1])} mm)`);
      } catch (e) { S.undo.pop(); LC.toast('Eroare la import: ' + e.message, 6000); }
    }
    LC.refresh();
  }
  function download(name, data, type = 'text/plain') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  async function writeFile(suggested, data, type, desc, ext) {
    if (window.showSaveFilePicker) {
      try { const h = await window.showSaveFilePicker({ suggestedName: suggested, types: [{ description: desc, accept: { [type]: ['.' + ext] } }] }); const w = await h.createWritable(); await w.write(data); await w.close(); return h; }
      catch (e) { if (e.name === 'AbortError') return null; }
    }
    download(suggested, data, type); return true;
  }
  // miniatura proiectului (desenul + logo-ul în colț) – Windows o arată ca iconiță a fișierului .bcs
  const logoImg = new Image(); logoImg.src = window.BC_LOGO || 'logo.png';
  function makeThumb() {
    // arată ca zona de lucru din program: fundal gri, masa albă cu grilă, formele în culorile straturilor
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
    const m = S.machine, objs = S.objects.filter(o => { const L = S.layers[o.layer]; return !L || L.show !== false; });
    let b = [0, 0, m.w, m.h];
    if (objs.length) { b = [1e9, 1e9, -1e9, -1e9]; objs.forEach(o => { const q = LC.bbox(o); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; });
      const mg = Math.max(b[2] - b[0], b[3] - b[1]) * 0.12 + 2; b = [b[0] - mg, b[1] - mg, b[2] + mg, b[3] + mg]; }
    const k = (N - 8) / Math.max(b[2] - b[0], b[3] - b[1], 1e-3), ox = N / 2 - (b[0] + b[2]) / 2 * k, oy = N / 2 + (b[1] + b[3]) / 2 * k;
    const X = v => ox + v * k, Y = v => oy - v * k;
    x.fillStyle = '#f3f3f3'; x.fillRect(0, 0, N, N);
    x.fillStyle = '#ffffff'; x.fillRect(X(0), Y(m.h), m.w * k, m.h * k);
    const steps = [1, 2, 5, 10, 20, 50, 100], step = steps.find(s => s * k >= 7) || 100;
    x.save(); x.beginPath(); x.rect(X(0), Y(m.h), m.w * k, m.h * k); x.clip(); x.strokeStyle = '#e3e3e3'; x.lineWidth = 1; x.beginPath();
    for (let v = 0; v <= m.w + 1e-6; v += step) { const p = Math.round(X(v)) + .5; x.moveTo(p, 0); x.lineTo(p, N); }
    for (let v = 0; v <= m.h + 1e-6; v += step) { const p = Math.round(Y(v)) + .5; x.moveTo(0, p); x.lineTo(N, p); }
    x.stroke(); x.restore(); x.strokeStyle = '#8c8c8c'; x.lineWidth = 1; x.strokeRect(Math.round(X(0)) + .5, Math.round(Y(m.h)) + .5, Math.round(m.w * k), Math.round(m.h * k));
    for (const o of objs) {
      const L = S.layers[o.layer] || { color: '#000' };
      if (o.type === 'image') { const pv = LC.imagePreview(o); if (!pv) continue; x.save(); x.translate(X(o.cx), Y(o.cy)); x.rotate(-(o.rot || 0) * Math.PI / 180); x.scale(o.flipX ? -1 : 1, o.flipY ? -1 : 1); x.drawImage(pv, -o.w * k / 2, -o.h * k / 2, o.w * k, o.h * k); x.restore(); continue; }
      x.beginPath(); for (const p of o.paths || []) { p.pts.forEach((q, i) => i ? x.lineTo(X(q[0]), Y(q[1])) : x.moveTo(X(q[0]), Y(q[1]))); if (p.closed) x.closePath(); }
      if (L.mode !== 'line' && (S.showFill || L.mode === 'fill')) { x.fillStyle = L.color + '55'; x.fill('evenodd'); }
      x.strokeStyle = L.color; x.lineWidth = 1.4; x.lineJoin = 'round'; x.stroke();
    }
    // logo-ul în colțul din dreapta jos
    if (logoImg.complete && logoImg.naturalWidth) { const s = 70, mm = 6, X0 = N - s - mm, Y0 = N - s - mm;
      x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 6; x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(X0, Y0, s, s, 12) : x.rect(X0, Y0, s, s); x.fill(); x.restore();
      x.strokeStyle = '#d0d5db'; x.lineWidth = 1; x.beginPath(); x.roundRect ? x.roundRect(X0 + .5, Y0 + .5, s - 1, s - 1, 12) : x.rect(X0, Y0, s, s); x.stroke();
      x.drawImage(logoImg, X0 + 5, Y0 + 5, s - 10, s - 10); }
    return c.toDataURL('image/png');
  }
  LC.makeThumb = makeThumb;
  // Format .bcs: o imagine PNG (miniatura cu desenul și logo-ul, pe care Windows o arată ca iconiță)
  // care conține proiectul întreg într-un bloc privat „bcPr”. Proiectele vechi (JSON) se deschid în continuare.
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8, c = 0xFFFFFFFF) => { for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return c; };
  async function buildBcs(json) {
    const dataUrl = (() => { try { return makeThumb(); } catch (e) { return null; } })();
    const body = new TextEncoder().encode(json);
    if (!dataUrl) return new Blob([body]);
    const png = Uint8Array.from(atob(dataUrl.split(',')[1]), ch => ch.charCodeAt(0));
    const type = new TextEncoder().encode('bcPr'), len = body.length;
    const head = new Uint8Array(8); new DataView(head.buffer).setUint32(0, len); head.set(type, 4);
    const crc = ((crc32(body, crc32(type)) ^ 0xFFFFFFFF) >>> 0); const tail = new Uint8Array(4); new DataView(tail.buffer).setUint32(0, crc);
    const iend = png.length - 12;   // blocul IEND e mereu ultimul (12 octeți)
    return new Blob([png.subarray(0, iend), head, body, tail, png.subarray(iend)], { type: 'image/png' });
  }
  async function readBcsText(file) {
    const ab = new Uint8Array(await file.arrayBuffer());
    if (ab.length > 8 && ab[0] === 0x89 && ab[1] === 0x50 && ab[2] === 0x4E && ab[3] === 0x47) {
      const dv = new DataView(ab.buffer, ab.byteOffset); let p = 8;
      while (p + 8 <= ab.length) { const len = dv.getUint32(p), t = String.fromCharCode(ab[p + 4], ab[p + 5], ab[p + 6], ab[p + 7]);
        if (t === 'bcPr') return new TextDecoder().decode(ab.subarray(p + 8, p + 8 + len)); if (t === 'IEND') break; p += 12 + len; }
      throw new Error('imaginea nu conține un proiect BurnCraft Studio');
    }
    return new TextDecoder().decode(ab);
  }
  ui.buildBcs = buildBcs; ui.readBcsText = readBcsText;
  async function saveProject(as) {
    const used = new Set(S.objects.filter(o => o.type === 'image').map(o => o.imgId)); const imgs = {}; used.forEach(id => imgs[id] = S.imgSrc.get(id));
    const data = await buildBcs(JSON.stringify({ app: 'BurnCraft', v: 2, machineKey: S.machine.key, layers: S.layers, layerOrder: S.layerOrder, objects: S.objects.map(LC.strip), images: imgs, nextGroup: S.nextGroup }));
    const EF = window.electronFiles;
    if (EF && EF.writeFile) {
      // în aplicația Windows: Ctrl+S scrie direct peste fișierul deschis/salvat; doar prima dată (sau „Salvează ca…”) întreabă unde
      let p = !as && S.filePath && /\.bcs$/i.test(S.filePath) ? S.filePath : null;
      if (!p) { p = await EF.saveDialog((S.filePath ? S.filePath.replace(/\.(lcp|json)$/i, '.bcs') : S.fileName + '.bcs'), window.LC_LANG === 'en'); if (!p) return; if (!/\.bcs$/i.test(p)) p += '.bcs'; }
      const r = await EF.writeFile(p, new Uint8Array(await data.arrayBuffer()));
      if (!r || !r.ok) { LC.toast('Nu am putut salva: ' + (r && r.error || ''), 6000); return; }
      S.filePath = p; S.fileName = r.name.replace(/\.(bcs|lcp)$/i, ''); S.dirty = false; S.named = true; LC.toast('Salvat: ' + r.name); LC.refresh(); return;
    }
    if (S.fileHandle && !as) { try { const w = await S.fileHandle.createWritable(); await w.write(data); await w.close(); S.dirty = false; LC.toast('Salvat: ' + S.fileName); LC.refresh(); return; } catch (e) {} }
    const h = await writeFile(S.fileName + '.bcs', data, 'image/png', 'Proiect BurnCraft Studio', 'bcs');
    if (h && h.name) { S.fileHandle = h; S.fileName = h.name.replace(/\.(bcs|lcp)$/i, ''); }
    if (h) { S.dirty = false; S.named = true; LC.toast('Proiect salvat'); LC.refresh(); }
  }
  async function openProject(file, fullPath) {
    try {
      const d = JSON.parse(await readBcsText(file)); if (d.app !== 'BurnCraft Studio' && d.app !== 'BurnCraft' && d.app !== 'LaserCerc') throw new Error('nu este un proiect BurnCraft Studio');
      LC.pushUndo();
      for (const [id, src] of Object.entries(d.images || {})) { S.imgSrc.set(id, src); S.images.set(id, await Importers.loadImage(src)); }
      if (d.v === 1) { // conversie din versiunea 1
        S.layers = {}; S.layerOrder = []; S.objects = [];
        d.objects.forEach(o => { const L = d.layers.find(l => l.id === o.layer) || {}; const lid = o.layer; const NL = LC.layer(lid); Object.assign(NL, { name: L.name || NL.name, mode: L.mode || 'line', speed: L.speed || 1000, power: L.power || 20, passes: L.passes || 1, interval: L.interval || 0.1, output: L.output !== false });
          if (o.type === 'vector') { const cx = o.w0 * o.sx / 2, cy = o.h0 * o.sy / 2; const m = M.mul(M.tr(o.x + cx, o.y + cy), M.mul(M.rot(o.rot || 0), M.mul(M.tr(-cx, -cy), M.sc(o.sx, o.sy)))); LC.addObj({ type: 'vector', layer: lid, paths: Geo.xfPaths(o.paths, m) }, false); }
          else { const w = o.w0 * Math.abs(o.sx), h = o.h0 * Math.abs(o.sy); LC.addObj({ type: 'image', layer: lid, imgId: o.imgId, cx: o.x + w / 2, cy: o.y + h / 2, w, h, rot: 0, flipX: o.sx < 0, flipY: o.sy < 0, adj: { brightness: o.img.brightness || 0, contrast: o.img.contrast || 0, gamma: 1, threshold: o.img.threshold || 128 } }, false); } });
      } else { S.layers = d.layers; S.layerOrder = d.layerOrder; S.objects = d.objects; S.nextGroup = d.nextGroup || 1; }
      S.sel = []; S.nextId = Math.max(0, ...S.objects.map(o => o.id)) + 1; S.fileName = file.name.replace(/\.(bcs|lcp|json)$/i, ''); S.fileHandle = null; S.filePath = fullPath || null; S.dirty = false; S.named = true;
      LC.refresh(); LC.toast('Proiect deschis: ' + file.name);
    } catch (e) { LC.toast('Nu pot deschide: ' + e.message, 5000); }
  }
  function exportSvg() {
    const m = S.machine, objs = S.sel.length ? LC.selObjs() : S.objects;
    let body = '';
    for (const o of objs) {
      const L = S.layers[o.layer];
      if (o.type === 'vector') { const d = o.paths.map(p => 'M' + p.pts.map(q => r3(q[0]) + ',' + r3(m.h - q[1])).join(' L') + (p.closed ? ' Z' : '')).join(' ');
        body += `<path d="${d}" fill="none" stroke="${L.color}" stroke-width="0.1"/>\n`; }
      else { const src = S.imgSrc.get(o.imgId); body += `<image href="${src}" x="${r3(-o.w / 2)}" y="${r3(-o.h / 2)}" width="${r3(o.w)}" height="${r3(o.h)}" preserveAspectRatio="none" transform="translate(${r3(o.cx)},${r3(m.h - o.cy)}) rotate(${r3(-(o.rot || 0))}) scale(${o.flipX ? -1 : 1},${o.flipY ? -1 : 1})"/>\n`; }
    }
    const svg = `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${m.w}mm" height="${m.h}mm" viewBox="0 0 ${m.w} ${m.h}">\n${body}</svg>\n`;
    writeFile(S.fileName + '.svg', svg, 'image/svg+xml', 'SVG', 'svg');
  }
  async function saveGcode() {
    const lines = S.preview && S.preview.external ? S.preview.lines : (() => { const j = jobSetup(true); return j ? GCode.generate(j.project, j.off).lines : null; })();
    if (!lines) return;
    const h = await writeFile(S.fileName + '.gcode', lines.join('\n') + '\n', 'text/plain', 'G-code', 'gcode'); if (h) LC.toast('G-code salvat');
  }
  async function loadGcodeFile(f) {
    const text = await Importers.fileToText(f); const p = GCode.parse(text, S.machine.sMax);
    S.preview = { moves: p.moves, pitch: 0.1, lines: text.split(/\r?\n/), external: true, time: p.time }; S.simPos = 1; $('simSlider').value = 1000;
    $('simInfo').textContent = f.name + ' · ' + GCode.fmtTime(p.time); $('previewBar').classList.remove('hidden'); LC.draw();
    LC.toast('Fișier G-code încărcat. Apasă Start pentru a-l trimite la laser.', 4000);
  }
  // fișiere deschise din Windows (dublu clic pe .bcs / .lcp sau „Deschide cu BurnCraft Studio”)
  if (window.electronFiles) {
    window.electronFiles.onOpenFile(async f => {
      const bin = atob(f.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const ext = f.name.split('.').pop().toLowerCase();
      const mime = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' }[ext] || 'text/plain';
      const file = new File([u8], f.name, { type: mime });
      if (ext === 'bcs' || ext === 'lcp') { if (S.dirty && S.objects.length && !(await ui.confirmAsk('Deschizi „' + f.name + '”?', 'Modificările nesalvate din proiectul curent se pierd.', 'Deschide', true))) return; await openProject(file, f.path); }
      else if (/gcode|nc|gc|ngc/.test(ext)) loadGcodeFile(file);
      else importFiles([file]);
    });
    setTimeout(() => window.electronFiles.ready(), 300);
  }
  $('fileImport').onchange = e => { importFiles([...e.target.files]); e.target.value = ''; };
  $('fileOpen').onchange = e => { if (e.target.files[0]) openProject(e.target.files[0]); e.target.value = ''; };
  $('fileGcode').onchange = e => { if (e.target.files[0]) loadGcodeFile(e.target.files[0]); e.target.value = ''; };
  window.addEventListener('dragover', e => e.preventDefault());
  window.addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer.files.length) importFiles([...e.dataTransfer.files]); });

  // ---------------- job / G-code ----------------
  function jobSetup(quiet) {
    const objs = (chk('cutSel') && S.sel.length ? LC.selObjs() : S.objects).filter(o => (S.layers[o.layer] || {}).output !== false);
    if (!objs.length) { if (!quiet || true) LC.toast('Nu există nimic de trimis la laser'); return null; }
    const layers = LC.usedLayers();
    const project = { machine: S.machine, layers, objects: objs, images: S.images, optimize: S.optimize };
    const b = LC.unionBBox(chk('useSelOrigin') && S.sel.length ? LC.selObjs() : objs);
    const A = LC.anchorPt(b, S.jobAnchor), mode = $('startFrom').value;
    let off = { offsetX: 0, offsetY: 0, clamp: true };
    if (mode === 'cur') { const p = grbl.status.wpos; if (!p) { LC.toast('Conectează laserul ca să știu poziția curentă'); return null; } off = { offsetX: p[0] - A[0], offsetY: p[1] - A[1], homeX: p[0], homeY: p[1] }; }
    if (mode === 'user') off = { offsetX: -A[0], offsetY: -A[1], homeX: 0, homeY: 0 };
    return { project, off, b, mode };
  }
  function showPreview() {
    const j = jobSetup(); if (!j) return;
    const t0 = performance.now(); const g = GCode.generate(j.project, j.off);
    const pitch = Math.min(...j.project.layers.map(l => l.mode === 'image' ? 25.4 / l.dpi : l.interval));
    S.preview = { moves: g.moves, pitch, lines: g.lines, time: g.time };
    if (j.mode !== 'abs') { S.preview.moves = g.moves.map(m => [m[0] - j.off.offsetX, m[1] - j.off.offsetY, m[2] - j.off.offsetX, m[3] - j.off.offsetY, m[4]]); }
    S.simPos = 1; $('simSlider').value = 1000;
    $('simInfo').textContent = `Timp estimat: ${GCode.fmtTime(g.time)} · tăiere ${(g.cutLen / 1000).toFixed(2)} m · ${g.lines.length} linii`;
    $('previewBar').classList.remove('hidden'); LC.draw();
  }
  let playT = null;
  $('pvPlay').onclick = () => { if (playT) { clearInterval(playT); playT = null; $('pvPlay').textContent = '▶'; return; }
    if (S.simPos >= 1) S.simPos = 0; $('pvPlay').textContent = '⏸';
    const total = S.preview.time || 60; playT = setInterval(() => { S.simPos = Math.min(1, S.simPos + (+$('pvSpeed').value) * 0.05 / total); $('simSlider').value = S.simPos * 1000; LC.draw(); if (S.simPos >= 1) { clearInterval(playT); playT = null; $('pvPlay').textContent = '▶'; } }, 50); };
  $('simSlider').oninput = e => { S.simPos = e.target.value / 1000; LC.draw(); };
  $('pvTravel').onchange = () => { S.showTravel = chk('pvTravel'); LC.draw(); };
  $('btnClosePreview').onclick = () => { if (playT) clearInterval(playT); playT = null; LC.clearPreview(); };
  $('pvSave').onclick = saveGcode;
  let estT = null;
  ui.updateEstimate = () => updateEstimate();
  function updateEstimate() {
    clearTimeout(estT);
    estT = setTimeout(() => {
      LC.lastEst = null; if (!S.objects.length) { $('stEstimate').textContent = ''; return; }
      const imgArea = S.objects.filter(o => o.type === 'image').reduce((a, o) => a + o.w * o.h, 0);
      if (imgArea > 40000) { $('stEstimate').textContent = '⏱ apasă Previzualizare pentru timp'; LC.lastEst = { big: true }; return; }
      try { const g = GCode.generate({ machine: S.machine, layers: LC.usedLayers(), objects: S.objects.filter(o => (S.layers[o.layer] || {}).output !== false), images: S.images, optimize: S.optimize });
        $('stEstimate').textContent = '⏱ ' + GCode.fmtTime(g.time); LC.lastEst = { time: g.time, at: Date.now() }; } catch (e) { console.error(e); }
    }, 700);
  }

  // ---------------- laser ----------------
  const grbl = LC.grbl = new Grbl();
  function log(msg, cls = 'rx') { const c = $('console'); const d = document.createElement('div'); d.className = cls; d.textContent = msg; c.appendChild(d); while (c.childNodes.length > 600) c.removeChild(c.firstChild); c.scrollTop = c.scrollHeight; }
  grbl.onLog = log;
  const NAMES = { off: 'Deconectat', Idle: 'Pregătit', Run: 'Rulează', Hold: 'Pauză', Jog: 'Deplasare', Alarm: 'ALARMĂ – Deblochează / Home', Door: 'Ușă deschisă', Home: 'Homing', Conectare: 'Se conectează…', Check: 'Verificare', Sleep: 'Repaus' };
  let lastState = '';
  grbl.onStatus = st => {
    const name = NAMES[st.state] || st.state;
    $('machineState').textContent = grbl.connected ? (S.portName || 'Conectat') + ' – ' + name : 'Deconectat';
    ['X', 'Y', 'Z'].forEach((a, i) => $('pos' + a).textContent = st.wpos && st.wpos[i] !== undefined ? st.wpos[i].toFixed(2) : '–');
    $('stMachine').textContent = grbl.connected ? 'Laser: ' + name : '';
    $('btnStart').disabled = !grbl.connected;
    if (st.state !== lastState) { $('btnPause').innerHTML = icon(st.state === 'Hold' ? 'play' : 'pause') + (st.state === 'Hold' ? ' Continuă' : ' Pauză'); lastState = st.state; }
    if (!grbl.connected) { $('portSel').value = ''; }
    if (st.ov) { $('ovF').textContent = st.ov[0] + '%'; $('ovS').textContent = st.ov[2] + '%'; }
    if (st.wpos) LC.draw();
  };
  grbl.onJob = j => {
    if (j.done) {
      if (!j.aborted) $('jobBar').style.width = '100%'; $('jobText').textContent = j.aborted ? 'Oprit' : 'Gata în ' + GCode.fmtTime(j.seconds);
      LC.toast(j.aborted ? 'Lucrare oprită' : '✅ Lucrare terminată', 4000); setTimeout(() => $('jobProgress').classList.add('hidden'), 8000);
      if (!j.aborted && VT.auto && S.objects.some(o => o.text && /\{N\}/i.test(o.text.str))) { VT.cur = Math.min(VT.end, VT.cur + VT.adv); saveVT(); }
      return;
    }
    $('jobProgress').classList.remove('hidden'); const k = j.acked / j.total; $('jobBar').style.width = (k * 100).toFixed(1) + '%';
    $('jobText').textContent = `${(k * 100).toFixed(0)}% · ${GCode.fmtTime(j.seconds)} · rămas ~${GCode.fmtTime(k > 0.01 ? j.seconds / k - j.seconds : 0)}`;
  };
  const needConn = () => { if (!grbl.connected) { LC.toast('Conectează laserul: alege portul din lista de lângă „Dispozitive”'); return false; } return true; };
  if (window.electronSerial) window.electronSerial.onPortList(ports => {
    if (!ports.length) { window.electronSerial.choosePort(''); LC.toast('Nu am găsit niciun port serial. Verifică cablul USB și driverul CH340/CP210x.', 6000); return; }
    modal(`<h2>Alege portul laserului</h2><div class="portlist">${ports.map(p => `<button data-id="${esc(p.portId)}" data-n="${esc(p.portName || p.name)}">${esc(p.name)} ${p.portName ? '(' + esc(p.portName) + ')' : ''}</button>`).join('')}</div><div class="actions"><button id="pCancel">Renunță</button></div>`, close => {
      $('modalBox').querySelectorAll('[data-id]').forEach(b => b.onclick = () => { S.portName = b.dataset.n; window.electronSerial.choosePort(b.dataset.id); close(); });
      $('pCancel').onclick = () => { window.electronSerial.choosePort(''); close(); };
    });
  });
  function refreshPortSel() {
    const sel = $('portSel');
    sel.innerHTML = grbl.connected ? `<option value="__on">${esc(S.portName || 'Port conectat')}</option><option value="__off">Deconectează</option>` : '<option value="">(Alege portul)</option><option value="__scan">Caută port USB…</option>';
    sel.value = grbl.connected ? '__on' : '';
  }
  $('portSel').onchange = async () => {
    const v = $('portSel').value;
    if (v === '__off') { await grbl.disconnect(); refreshPortSel(); return; }
    if (v === '__scan') { try { await grbl.connect(S.machine.baud); log('Conectat la ' + S.machine.baud + ' baud', 'info'); try { const i = grbl.port.getInfo(); LC.save('lastPort', { v: i.usbVendorId, p: i.usbProductId, name: S.portName }); } catch (e) {} } catch (e) { if (!/No port selected|cancel/i.test(e.message)) LC.toast('Conectare eșuată: ' + e.message, 5000); } refreshPortSel(); }
  };
  const origCleanup = grbl.cleanup.bind(grbl); grbl.cleanup = msg => { origCleanup(msg); refreshPortSel(); };
  $('btnDevices').onclick = deviceDialog; $('btnOptim').onclick = optimizeDialog;
  $('btnLastPos').onclick = () => { S.showLast = !S.showLast; $('btnLastPos').classList.toggle('on', S.showLast); if (S.showLast && !S.lastJob) LC.toast('Nu există încă o lucrare trimisă'); LC.draw(); };

  // ---------------- text variabil ----------------
  function saveVT() { LC.save('vt', VT); ['Start', 'End', 'Cur', 'Adv', 'Pad'].forEach(k => $('vt' + k).value = VT[k.toLowerCase() === 'cur' ? 'cur' : k.toLowerCase()]); $('vtAuto').checked = VT.auto; ui.regenVarTexts(); }
  ['vtStart', 'vtEnd', 'vtCur', 'vtAdv', 'vtPad', 'vtAuto'].forEach(id => $(id).onchange = () => { Object.assign(VT, { start: num('vtStart') | 0, end: num('vtEnd') | 0, cur: num('vtCur') | 0, adv: num('vtAdv') | 0 || 1, pad: num('vtPad') | 0, auto: chk('vtAuto') }); saveVT(); });
  $('vtPrev').onclick = () => { VT.cur = Math.max(VT.start, VT.cur - VT.adv); saveVT(); };
  $('vtNext').onclick = () => { VT.cur = Math.min(VT.end, VT.cur + VT.adv); saveVT(); };
  $('vtReset').onclick = () => { VT.cur = VT.start; saveVT(); };

  // ---------------- cameră ----------------
  let camStream = null;
  async function listCams() {
    try { const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput'); const cur = $('camSel').value;
      $('camSel').innerHTML = '<option value="">(nicio cameră)</option>' + devs.map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Cameră ' + (i + 1))}</option>`).join(''); $('camSel').value = cur; } catch (e) {}
  }
  $('camStart').onclick = async () => {
    try { if (camStream) camStream.getTracks().forEach(t => t.stop());
      camStream = await navigator.mediaDevices.getUserMedia({ video: $('camSel').value ? { deviceId: { exact: $('camSel').value }, width: 1920 } : { width: 1920 } });
      $('camVideo').srcObject = camStream; listCams(); } catch (e) { LC.toast('Nu pot porni camera: ' + e.message, 5000); }
  };
  $('camCapture').onclick = () => { const v = $('camVideo'); if (!v.videoWidth) return LC.toast('Pornește mai întâi camera');
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); const im = new Image(); im.onload = () => { S.camBgImg = im; S.camBg = true; LC.draw(); }; im.src = c.toDataURL('image/jpeg', 0.85); };
  $('camClear').onclick = () => { S.camBg = false; S.camBgImg = null; LC.draw(); };
  $('camOpacity').oninput = () => { S.camOpacity = num('camOpacity'); LC.draw(); };

  // ---------------- bibliotecă materiale ----------------
  let matSel = -1;
  function renderMatLib() {
    const all = PRESETS.concat(userPresets);
    $('matList').innerHTML = all.map((p, i) => `<div data-i="${i}" class="${i === matSel ? 'sel' : ''}">${i >= PRESETS.length ? '★ ' : ''}${esc(p.name)}<small>${LC.MODE_RO[p.mode]} · ${p.speed} mm/min · ${p.power}%${p.passes > 1 ? ' · ' + p.passes + ' treceri' : ''}</small></div>`).join('');
    $('matList').querySelectorAll('div').forEach(d => { d.onclick = () => { matSel = +d.dataset.i; renderMatLib(); }; d.ondblclick = () => $('matApply').click(); });
  }
  $('matApply').onclick = () => { const p = PRESETS.concat(userPresets)[matSel]; const L = S.layers[S.selLayer]; if (!p) return LC.toast('Alege un material din listă'); if (!L) return LC.toast('Selectează un strat în Tăieri / Straturi');
    LC.pushUndo(); const c = Object.assign({}, p); delete c.name; Object.assign(L, c); LC.refresh(); LC.toast(`„${p.name}” aplicat pe ${L.name}`); };
  $('matAdd').onclick = async () => { const L = S.layers[S.selLayer]; if (!L) return LC.toast('Selectează un strat'); const name = await ui.promptAsk('Nume material (ex: Placaj 4 mm – tăiere):', ''); if (!name) return;
    const c = JSON.parse(JSON.stringify(L)); ['id', 'name', 'color', 'output', 'show'].forEach(k => delete c[k]); userPresets.push(Object.assign({ name }, c)); LC.save('presets', userPresets); renderMatLib(); };
  $('matDel').onclick = () => { const i = matSel - PRESETS.length; if (i < 0) return LC.toast('Se pot șterge doar materialele tale (★)'); userPresets.splice(i, 1); LC.save('presets', userPresets); matSel = -1; renderMatLib(); };

  // lumina laserului la cadru: 0 = stins (doar se mișcă), 1–10 % = fascicul slab, ca să vezi pe material pe unde trece
  const frameS = () => { const m = S.machine, p = m.frameLight != null ? m.frameLight : (m.fireEnabled ? m.firePower : 0); return p > 0 ? Math.max(1, Math.round(m.sMax * Math.min(10, p) / 100)) : 0; };
  const sendFrame = pts => { grbl.send('G90'); const s = frameS();
    if (s) { grbl.send(`G0 X${pts[0][0]} Y${pts[0][1]}`); grbl.send(`M3 S${s}`); pts.slice(1).forEach(q => grbl.send(`G1 X${q[0]} Y${q[1]} F3000`)); grbl.send('M5 S0'); }
    else pts.forEach(q => grbl.send(`G0 X${q[0]} Y${q[1]}`)); };
  const showFL = () => { const m = S.machine, v = m.frameLight != null ? m.frameLight : (m.fireEnabled ? Math.round(m.firePower) : 0); $('flRange').value = v; $('flVal').textContent = v ? v + ' %' : 'stins'; $('flVal').classList.toggle('on', v > 0);
    document.querySelectorAll('.mtFl').forEach(s => s.value = v); };
  ui.setFrameLight = v => { S.machine.frameLight = Math.max(0, Math.min(10, Math.round(v))); LC.save('machine', S.machine); showFL(); };
  function frame(hull) {
    if (!needConn()) return; const j = jobSetup(); if (!j) return;
    const ox = j.off.offsetX, oy = j.off.offsetY; let pts;
    if (hull) { const all = []; j.project.objects.forEach(o => { if (o.type === 'vector') o.paths.forEach(p => p.pts.forEach(q => all.push(q))); else { const b = GCode.imageBBox(o); all.push([b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]); } }); pts = convexHull(all); }
    else { const b = LC.unionBBox(j.project.objects); pts = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; }
    pts = pts.map(p => [r3(p[0] + ox), r3(p[1] + oy)]); pts.push(pts[0]);
    sendFrame(pts);
  }
  function convexHull(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    return lo.slice(0, -1).concat(up.slice(0, -1)); }
  function start(override) {
    if (!needConn()) return; if (grbl.job) return LC.toast('O lucrare rulează deja');
    if (grbl.status.state === 'Alarm') return LC.toast('Laserul este în alarmă – Deblochează sau Home', 5000);
    let lines;
    if (Array.isArray(override)) lines = override;
    else if (S.preview && S.preview.external) lines = S.preview.lines;
    else {
      const j = jobSetup(); if (!j) return;
      if (j.mode === 'abs') { const b = LC.unionBBox(j.project.objects), m = S.machine; if (b[0] < -0.01 || b[1] < -0.01 || b[2] > m.w + 0.01 || b[3] > m.h + 0.01) return LC.toast(`Desenul iese din zona de lucru (${m.w}×${m.h} mm)`, 5000); }
      lines = GCode.generate(j.project, j.off).lines;
    }
    if (!Array.isArray(override) && !(S.preview && S.preview.external)) { const j2 = jobSetup(true); if (j2) { const b = LC.unionBBox(j2.project.objects); S.lastJob = j2.mode === 'abs' ? b : [b[0] + j2.off.offsetX, b[1] + j2.off.offsetY, b[2] + j2.off.offsetX, b[3] + j2.off.offsetY]; } }
    const go = () => { grbl.runJob(lines); $('jobProgress').classList.remove('hidden'); };
    if (S.machine.safety) safety(go); else go();
  }
  function safety(go) {
    const items = ['Ochelari de protecție pentru laser purtați de toți cei din jur', 'Capac / scut montat', 'Extractor / ventilație pornit(ă)', 'Material sigur (fără PVC, vinil, piele sintetică)', 'Focus reglat, material fixat', 'Supraveghere permanentă'];
    modal(`<h2>⚠️ Verificare de siguranță</h2><div>${items.map(t => `<label style="display:block;padding:6px 0;color:#e8ecf3"><input type="checkbox" class="sc"> ${t}</label>`).join('')}</div>
      <div class="actions"><button data-close>Renunță</button><button class="go" id="sGo" disabled>▶ Start</button></div>`, close => {
      const cs = [...document.querySelectorAll('.sc')]; cs.forEach(c => c.onchange = () => $('sGo').disabled = !cs.every(x => x.checked)); $('sGo').onclick = () => { close(); go(); }; });
  }
  function pause() { if (!needConn()) return; grbl.status.state === 'Hold' ? grbl.resume() : grbl.pause(); }
  function stop() { if (!grbl.connected) return; grbl.stop(); log('STOP', 'err'); }
  $('flRange').oninput = () => ui.setFrameLight(+$('flRange').value); $('flMinus').onclick = () => ui.setFrameLight(+$('flRange').value - 1); $('flPlus').onclick = () => ui.setFrameLight(+$('flRange').value + 1); showFL();
  $('btnStart').onclick = () => start(); $('btnPause').onclick = pause; $('btnStop').onclick = stop;
  $('btnFrame').onclick = () => frame(false); $('btnFrameHull').onclick = () => frame(true);
  $('btnHome').onclick = $('btnJogHome').onclick = () => needConn() && grbl.send('$H');
  $('btnGoOrigin').onclick = () => { if (needConn()) { grbl.send('G90'); grbl.send('G0 X0 Y0'); } };
  $('btnUnlock').onclick = () => needConn() && grbl.send('$X');
  $('btnSetOrigin').onclick = () => { if (!needConn()) return; grbl.send('G10 L20 P1 X0 Y0'); S.userOrigin = grbl.status.mpos ? [grbl.status.mpos[0], grbl.status.mpos[1]] : null; $('startFrom').value = 'user'; LC.toast('Originea utilizator a fost setată în poziția curentă'); };
  $('btnClearOrigin').onclick = () => { if (!needConn()) return; grbl.send('G10 L2 P1 X0 Y0'); S.userOrigin = null; $('startFrom').value = 'abs'; LC.draw(); LC.toast('Originea utilizator a fost ștearsă'); };
  $('btnSendFile').onclick = saveGcode; $('btnRunFile').onclick = () => $('fileGcode').click(); $('btnMoveTo').onclick = moveToDialog;
  document.querySelectorAll('[data-jog]').forEach(b => b.onclick = () => { if (chk('jogCont')) return; if (!needConn()) return; const [dx, dy] = b.dataset.jog.split(',').map(Number); const s = num('jogStep') || 1; grbl.jog(r3(dx * s), r3(dy * s), num('jogSpeed') || 3000); });
  document.querySelectorAll('[data-jogz]').forEach(b => b.onclick = () => { if (!needConn()) return; grbl.send(`$J=G91 G21 Z${r3(+b.dataset.jogz * (num('jogStep') || 1))} F${Math.min(600, num('jogSpeed') || 600)}`); });
  document.querySelectorAll('[data-ov]').forEach(b => b.onclick = () => needConn() && grbl.override(+b.dataset.ov));
  const fire = $('btnFire');
  fire.onmousedown = () => { if (!needConn()) return; if (!S.machine.fireEnabled) return LC.toast('Activează butonul Fire în Setări dispozitiv'); grbl.send('$32=0'); grbl.send(`M3 S${Math.round(S.machine.sMax * S.machine.firePower / 100)}`); fire.classList.add('on'); };
  const fireOff = () => { if (!fire.classList.contains('on')) return; grbl.send('M5'); grbl.send('$32=1'); fire.classList.remove('on'); };
  fire.onmouseup = fireOff; fire.onmouseleave = fireOff;
  const hist = []; let hi = 0;
  const sendCmd = () => { const v = $('cmdInput').value.trim(); if (!v || !needConn()) return; hist.push(v); hi = hist.length; v.split(';').forEach(c => c.trim() && grbl.send(c.trim())); $('cmdInput').value = ''; };
  $('btnSend').onclick = sendCmd;
  $('cmdInput').onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') sendCmd(); if (e.key === 'ArrowUp' && hi > 0) $('cmdInput').value = hist[--hi]; if (e.key === 'ArrowDown' && hi < hist.length) $('cmdInput').value = hist[++hi] || ''; };
  $('btnClearCon').onclick = () => $('console').innerHTML = '';
  function renderMacros() { $('macros').innerHTML = S.macros.map((m, i) => `<button data-m="${i}" title="${esc(m.cmds)}">${esc(m.name)}</button>`).join('');
    $('macros').querySelectorAll('button').forEach(b => b.onclick = () => { if (!needConn()) return; S.macros[+b.dataset.m].cmds.split(/[;\n]/).forEach(c => c.trim() && grbl.send(c.trim())); }); }
  function macroDialog() {
    modal(`<h2>Macrocomenzi</h2><p class="small muted">Câte una pe rând: <code>Nume | comandă1; comandă2</code></p><textarea id="mcT" style="height:200px">${esc(S.macros.map(m => m.name + ' | ' + m.cmds).join('\n'))}</textarea>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="mcOk">Salvează</button></div>`, close => {
      $('mcOk').onclick = () => { S.macros = $('mcT').value.split('\n').map(l => l.split('|')).filter(p => p.length > 1 && p[0].trim()).map(p => ({ name: p[0].trim(), cmds: p.slice(1).join('|').trim() })); LC.save('macros', S.macros); renderMacros(); close(); };
    });
  }
  $('btnMacros').onclick = macroDialog;
  const GRBL_DESC = { 0: 'Puls pas (µs)', 1: 'Întârziere oprire motoare (ms)', 2: 'Inversare puls pas (mască)', 3: 'Inversare direcție (mască)', 4: 'Inversare enable', 5: 'Inversare limitatoare', 6: 'Inversare probe',
    10: 'Raport stare (mască)', 11: 'Deviație joncțiune (mm)', 12: 'Toleranță arc (mm)', 13: 'Raport în inch', 20: 'Limite soft', 21: 'Limite hard', 22: 'Homing activ', 23: 'Direcție homing (mască)',
    24: 'Viteză homing fină (mm/min)', 25: 'Viteză căutare homing (mm/min)', 26: 'Debounce homing (ms)', 27: 'Retragere homing (mm)', 30: 'Turație/putere maximă S', 31: 'Putere minimă S', 32: 'Mod laser',
    100: 'Pași/mm X', 101: 'Pași/mm Y', 102: 'Pași/mm Z', 110: 'Viteză max X (mm/min)', 111: 'Viteză max Y (mm/min)', 112: 'Viteză max Z (mm/min)', 120: 'Accelerație X (mm/s²)', 121: 'Accelerație Y (mm/s²)', 122: 'Accelerație Z (mm/s²)', 130: 'Cursă max X (mm)', 131: 'Cursă max Y (mm)', 132: 'Cursă max Z (mm)' };
  async function grblDialog() {
    if (!needConn()) return; if (grbl.job) return LC.toast('Nu în timpul unei lucrări');
    const lines = await grbl.readSettings(); if (!lines.length) return LC.toast('Laserul nu a răspuns la $$');
    const vals = lines.map(l => { const m = l.match(/^\$(\d+)=([^\s(]+)/); return m ? [+m[1], m[2]] : null; }).filter(Boolean);
    modal(`<h2>Setări GRBL</h2><table class="grblTable">${vals.map(([k, v]) => `<tr><td><code>$${k}</code></td><td>${GRBL_DESC[k] || ''}</td><td><input data-k="${k}" data-v="${esc(v)}" value="${esc(v)}"></td></tr>`).join('')}</table>
      <div class="warnbox">Modifică doar dacă știi ce face setarea. Valorile greșite pot face laserul să lucreze incorect.</div>
      <div class="actions"><button id="gExp">Exportă</button><button data-close>Închide</button><button class="accent" id="gWr">Scrie modificările</button></div>`, close => {
      $('gWr').onclick = () => { let n = 0; $('modalBox').querySelectorAll('input[data-k]').forEach(i => { if (i.value.trim() !== i.dataset.v) { grbl.send(`$${i.dataset.k}=${i.value.trim()}`); n++; } }); LC.toast(n + ' setări scrise'); close(); };
      $('gExp').onclick = () => download('setari-grbl.txt', lines.join('\n'));
    });
  }
  $('btnGrblSet').onclick = grblDialog;
  function showTab(t) { document.querySelectorAll('#topTabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === t)); document.querySelectorAll('.dtab').forEach(d => d.classList.toggle('hidden', d.id !== 'tab-' + t));
    $('dockTopTitle').textContent = { cuts: 'Tăieri / Straturi', move: 'Mișcare', console: 'Consolă', macros: 'Macrocomenzi', camera: 'Control cameră', vartext: 'Text variabil' }[t]; if (t === 'camera') listCams(); }
  function showLTab(t) { document.querySelectorAll('#laserTabs button').forEach(x => x.classList.toggle('on', x.dataset.ltab === t)); document.querySelectorAll('.ltab').forEach(d => d.classList.toggle('hidden', d.id !== 'ltab-' + t));
    $('dockLaserTitle').textContent = t === 'laser' ? 'Laser' : 'Bibliotecă materiale'; if (t === 'matlib') renderMatLib(); }
  document.querySelectorAll('#topTabs button').forEach(b => b.onclick = () => showTab(b.dataset.tab));
  document.querySelectorAll('#laserTabs button').forEach(b => b.onclick = () => showLTab(b.dataset.ltab));

  // ---------------- cod QR ----------------
  function qrDialog() {
    const P = LC.store('qr', { text: 'https://', size: 30, ecl: 'M', border: 0 });
    modal(`<h2>Cod QR</h2><div class="form"><label>Text / adresă</label><input id="qT" value="${esc(P.text)}" style="width:320px">
      <label>Mărime (mm)</label><input type="number" id="qS" value="${P.size}" min="5" step="1"><label>Corecție erori</label><select id="qE">${['L', 'M', 'Q', 'H'].map(k => `<option ${P.ecl === k ? 'selected' : ''}>${k}</option>`).join('')}</select>
      <label>Margine albă (module)</label><input type="number" id="qB" value="${P.border}" min="0" max="4"></div>
      <p class="small muted">Codul se pune pe stratul curent ca forme închise — setează stratul pe <b>Umplere</b> pentru gravare.</p>
      <div class="actions"><button data-close>Renunță</button><button class="accent" id="qOk">Creează</button></div>`, close => {
      $('qOk').onclick = () => { const v = { text: $('qT').value, size: Math.max(5, num('qS') || 30), ecl: $('qE').value, border: Math.max(0, num('qB') | 0) }; if (!v.text) return; LC.save('qr', v);
        let q; try { qrcode.stringToBytes = qrcode.stringToBytesFuncs ? qrcode.stringToBytesFuncs['UTF-8'] : qrcode.stringToBytes; q = qrcode(0, v.ecl); q.addData(v.text); q.make(); } catch (e) { return LC.toast('Text prea lung pentru un cod QR'); }
        const n = q.getModuleCount(), tot = n + 2 * v.border, ms = v.size / tot, x0 = S.machine.w / 2 - v.size / 2, y0 = S.machine.h / 2 + v.size / 2; const rects = [];
        for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!q.isDark(r, c)) { c++; continue; } let e2 = c; while (e2 + 1 < n && q.isDark(r, e2 + 1)) e2++;
          rects.push(Geo.rectPaths(x0 + (c + v.border) * ms, y0 - (r + 1 + v.border) * ms, (e2 - c + 1) * ms, ms)[0]); c = e2 + 1; } }
        const paths = Geo.boolean(rects.map(r => [r]), [], 'union');
        LC.pushUndo(); const L = LC.layer(S.curLayer); if (!S.objects.some(o => o.layer === S.curLayer)) L.mode = 'fill';
        LC.addObj({ type: 'vector', layer: S.curLayer, paths, name: 'QR' }); close(); LC.refresh(); LC.toast(`Cod QR ${n}×${n} module, ${v.size} mm`); };
    });
  }

  // ---------------- mută laserul la selecție / jog continuu / reconectare ----------------
  S.moveSelAnchor = 'c'; anchorWidget($('moveSelAnchor'), 'moveSelAnchor');
  $('moveSelAnchor').addEventListener('click', () => { if (!needConn()) return; const b = LC.selBBox(); if (!b) return LC.toast('Selectează mai întâi ceva'); const a = LC.anchorPt(b, S.moveSelAnchor); grbl.send('G90'); grbl.send(`G0 X${r3(a[0])} Y${r3(a[1])}`); });
  document.querySelectorAll('[data-jog]').forEach(b => {
    b.addEventListener('mousedown', () => { if (!chk('jogCont') || !needConn()) return; const [dx, dy] = b.dataset.jog.split(',').map(Number); const D = Math.max(S.machine.w, S.machine.h);
      b._cont = true; grbl.jog(dx * D, dy * D, num('jogSpeed') || 3000); });
    const stopJ = () => { if (b._cont) { b._cont = false; grbl.override(0x85); } };
    b.addEventListener('mouseup', stopJ); b.addEventListener('mouseleave', stopJ);
  });
  S.autoConnect = LC.store('autoConnect', true);
  async function autoConnect() {
    if (!S.autoConnect || !navigator.serial || !navigator.serial.getPorts) return;
    try { const last = LC.store('lastPort', null); if (!last) return; const ports = await navigator.serial.getPorts();
      const p = ports.find(p => { const i = p.getInfo ? p.getInfo() : {}; return i.usbVendorId === last.v && i.usbProductId === last.p; }); if (!p) return;
      S.portName = last.name || 'Laser'; await grbl.connect(S.machine.baud, p); log('Reconectat automat la ' + S.portName, 'info'); refreshPortSel(); } catch (e) { log('Reconectarea automată a eșuat: ' + e.message, 'err'); }
  }
  setTimeout(autoConnect, 800);

  // ---------------- test de material ----------------
  function matTestDialog() {
    const p = LC.store('matTest', { mode: 'fill', pMin: 10, pMax: 100, pN: 5, sMin: 1000, sMax: 6000, sN: 5, size: 8, gap: 3, interval: 0.1, passes: 1, labels: true, lPow: 15, lSpd: 3000 });
    modal(`<h2>Test de material</h2><div class="mtWrap"><div><div class="form two">
      <label>Mod</label><select id="mtMode"><option value="fill" ${p.mode === 'fill' ? 'selected' : ''}>Umplere</option><option value="line" ${p.mode === 'line' ? 'selected' : ''}>Linie (contur)</option></select><label>Treceri</label><input type="number" id="mtPass" value="${p.passes}" min="1">
      <label>Putere min (%)</label><input type="number" id="mtPmin" value="${p.pMin}"><label>Putere max (%)</label><input type="number" id="mtPmax" value="${p.pMax}">
      <label>Număr trepte putere (rânduri)</label><input type="number" id="mtPn" value="${p.pN}" min="1" max="20"><label>Interval umplere (mm)</label><input type="number" id="mtInt" value="${p.interval}" step="0.01">
      <label>Viteză min (mm/min)</label><input type="number" id="mtSmin" value="${p.sMin}"><label>Viteză max (mm/min)</label><input type="number" id="mtSmax" value="${p.sMax}">
      <label>Număr trepte viteză (coloane)</label><input type="number" id="mtSn" value="${p.sN}" min="1" max="20"><span></span><span></span>
      <label>Mărime pătrat (mm)</label><input type="number" id="mtSize" value="${p.size}"><label>Spațiu (mm)</label><input type="number" id="mtGap" value="${p.gap}">
      <label>Etichete</label><input type="checkbox" id="mtLab" ${p.labels ? 'checked' : ''}><label>Putere / viteză etichete</label><div><input type="number" id="mtLp" value="${p.lPow}" style="width:60px">% <input type="number" id="mtLs" value="${p.lSpd}" style="width:70px"></div>
      </div><p id="mtInfo" class="small muted"></p>
      <div class="mtPos"><div class="mtPosHead"><b>Poziție pe masă</b><span class="small muted">trage testul pe hartă sau alege mai jos</span></div>
        <canvas id="mtBed" width="380" height="200"></canvas>
        <div class="mtPosRow"><label>X</label><input type="number" id="mtPx" step="1"><label>Y</label><input type="number" id="mtPy" step="1"><span class="small muted">mm (colțul stânga-jos)</span></div>
        <div class="mtPosRow"><button id="mtPosTL">Sus-stânga</button><button id="mtPosC">Centru</button><button id="mtPosL">La laser</button><select class="mtFl" title="Lumina laserului la cadru">${[0,1,2,3,4,5,6,7,8,9,10].map(v => `<option value="${v}">${v ? v + ' %' : 'stins'}</option>`).join('')}</select><button id="mtFrame" class="accent">⛶ Cadru</button></div></div></div>
      <div class="mtPrevBox"><div class="mtPrevHead"><span>Cum va arăta pe</span><select id="mtMat"><option value="lemn">Lemn deschis</option><option value="placaj">Placaj</option><option value="mdf">MDF</option><option value="carton">Carton</option><option value="piele">Piele</option><option value="acril">Acril negru</option><option value="ardezie">Ardezie</option></select></div>
        <div id="mtSug" class="mtSug"></div>
        <canvas id="mtCv" width="400" height="400"></canvas><div id="mtHover" class="small muted">Ține mouse-ul pe un pătrat ca să vezi puterea și viteza</div></div></div>
      <div class="actions"><button data-close>Închide</button><button id="mtAdd">Adaugă în proiect</button><button id="mtPrev">Previzualizează</button><button id="mtSave">⤓ G-code</button><button class="go" id="mtRun">▶ Trimite la laser</button></div>`, close => {
      const pos = { x: p.px ?? null, y: p.py ?? null }; let lastSize = [0, 0];
      const read = () => { const v = { mode: $('mtMode').value, passes: Math.max(1, num('mtPass') | 0), pMin: num('mtPmin'), pMax: num('mtPmax'), pN: Math.max(1, num('mtPn') | 0), interval: num('mtInt') || 0.1,
        sMin: num('mtSmin'), sMax: num('mtSmax'), sN: Math.max(1, num('mtSn') | 0), size: num('mtSize') || 8, gap: num('mtGap') || 3, labels: chk('mtLab'), lPow: num('mtLp') || 15, lSpd: num('mtLs') || 3000, px: pos.x, py: pos.y }; LC.save('matTest', v); return v; };
      const build = () => {
        const v = read(), layers = [], objects = [], lab = 2.5, top = v.labels ? lab * 2 + 4 : 0, left = v.labels ? lab * 4 + 4 : 0;
        const x0 = 5 + left, yTop = S.machine.h - 5 - top;
        if (v.labels) { const L = Object.assign(LC.defaultLayer(0), { id: 999, name: 'Etichete', mode: 'line', speed: v.lSpd, power: v.lPow, air: true }); layers.push(L);
          const T = (str, x, y) => { const p = Geo.textToPaths({ str, size: lab }); const b = Geo.bboxPaths(p); return Geo.xfPaths(p, M.tr(x - b[0], y - b[1])); };
          const paths = []; paths.push(...T('mm/min', x0, yTop + lab + 2)); paths.push(...T('%', 5, yTop + lab + 2));
          for (let c = 0; c < v.sN; c++) { const sp = v.sN > 1 ? v.sMin + (v.sMax - v.sMin) * c / (v.sN - 1) : v.sMin; paths.push(...T(String(Math.round(sp)), x0 + c * (v.size + v.gap), yTop - lab + 1.5)); }
          for (let r = 0; r < v.pN; r++) { const pw = v.pN > 1 ? v.pMin + (v.pMax - v.pMin) * r / (v.pN - 1) : v.pMin; paths.push(...T(String(Math.round(pw)), 5, yTop - lab - 3 - r * (v.size + v.gap) - v.size / 2)); }
          objects.push({ type: 'vector', layer: 999, paths }); }
        let id = 1000;
        for (let r = 0; r < v.pN; r++) for (let c = 0; c < v.sN; c++) {
          const pw = v.pN > 1 ? v.pMin + (v.pMax - v.pMin) * r / (v.pN - 1) : v.pMin, sp = v.sN > 1 ? v.sMin + (v.sMax - v.sMin) * c / (v.sN - 1) : v.sMin;
          const L = Object.assign(LC.defaultLayer(0), { id, name: `P${Math.round(pw)} V${Math.round(sp)}`, mode: v.mode, speed: Math.round(sp), power: Math.round(pw * 10) / 10, passes: v.passes, interval: v.interval });
          layers.push(L); const x = x0 + c * (v.size + v.gap), y = yTop - 3 - lab - (r + 1) * v.size - r * v.gap;
          objects.push({ type: 'vector', layer: id, paths: Geo.rectPaths(x, y, v.size, v.size) }); id++;
        }
        // mutăm tot testul cu colțul stânga-jos în poziția aleasă (implicit: sus-stânga pe masă)
        const bb = LC.unionBBox(objects); lastSize = [bb[2] - bb[0], bb[3] - bb[1]];
        if (pos.x == null) { pos.x = 5; pos.y = Math.max(0, S.machine.h - 5 - lastSize[1]); }
        const Tm = M.tr(pos.x - bb[0], pos.y - bb[1]); objects.forEach(o => o.paths = Geo.xfPaths(o.paths, Tm));
        return { machine: S.machine, layers, objects, images: new Map(), optimize: S.optimize };
      };
      const gen = () => { const pr = build(); const g = GCode.generate(pr, {}); $('mtInfo').textContent = `${pr.objects.length - (chk('mtLab') ? 1 : 0)} pătrate · timp estimat ${GCode.fmtTime(g.time)}`; return g; };
      // previzualizare: cum arată tabelul ars pe material (estimare după energia pe mm²)
      const MATS = { lemn: { bg: [222, 190, 140], burn: [52, 30, 14], grain: 1 }, placaj: { bg: [214, 178, 128], burn: [45, 26, 12], grain: 1 }, mdf: { bg: [170, 128, 86], burn: [30, 18, 10], grain: 0 },
        carton: { bg: [196, 164, 120], burn: [40, 26, 16], grain: 0 }, piele: { bg: [150, 92, 54], burn: [36, 20, 12], grain: 0 }, acril: { bg: [22, 22, 24], burn: [235, 235, 235], grain: 0 }, ardezie: { bg: [58, 62, 66], burn: [205, 208, 210], grain: 0 } };
      let cells = [], view = null;
      $('mtMat').value = LC.store('mtMat', 'lemn');
      const drawPrev = () => {
        const pr = build(), v = read(), cv = $('mtCv'), c = cv.getContext('2d'), W = cv.width, H = cv.height, m = MATS[$('mtMat').value] || MATS.lemn; LC.save('mtMat', $('mtMat').value);
        let b = [1e9, 1e9, -1e9, -1e9]; pr.objects.forEach(o => { const bb = Geo.bboxPaths(o.paths); b = [Math.min(b[0], bb[0]), Math.min(b[1], bb[1]), Math.max(b[2], bb[2]), Math.max(b[3], bb[3])]; });
        const pad = 6, sc = Math.min((W - 2 * 22) / (b[2] - b[0] + 2 * pad), (H - 2 * 22) / (b[3] - b[1] + 2 * pad)), ox = W / 2 - (b[0] + b[2]) / 2 * sc, oy = H / 2 + (b[1] + b[3]) / 2 * sc;
        const X = x => ox + x * sc, Y = y => oy - y * sc; view = { X, Y, sc };
        const rgb = (k, a = 1) => `rgba(${m.bg.map((q, i) => Math.round(q + (m.burn[i] - q) * k)).join(',')},${a})`;
        // placa de material
        const bx = X(b[0] - pad), by = Y(b[3] + pad), bw = (b[2] - b[0] + 2 * pad) * sc, bh = (b[3] - b[1] + 2 * pad) * sc;
        c.fillStyle = '#2a2a2a'; c.fillRect(0, 0, W, H); c.fillStyle = rgb(0); c.fillRect(bx, by, bw, bh);
        if (m.grain) { c.save(); c.beginPath(); c.rect(bx, by, bw, bh); c.clip(); for (let i = 0; i < 60; i++) { const y = by + (i / 60) * bh + Math.sin(i * 7.3) * 3; c.strokeStyle = `rgba(120,80,40,${0.06 + 0.06 * Math.abs(Math.sin(i * 3.1))})`; c.lineWidth = 1 + Math.abs(Math.sin(i)) * 2; c.beginPath(); c.moveTo(bx, y); for (let x = 0; x <= bw; x += 20) c.lineTo(bx + x, y + Math.sin((x + i * 13) / 37) * 2.5); c.stroke(); } c.restore(); }
        // energie relativă: putere / viteză (× treceri, × 0,1 / interval pentru umplere)
        const cellL = pr.layers.filter(L => L.id >= 1000), E = L => (L.power / 100) * (1000 / L.speed) * L.passes * (L.mode === 'fill' ? Math.min(3, 0.1 / (L.interval || 0.1)) : 1);
        const eMax = Math.max(...cellL.map(E)) || 1, eRef = Math.max(eMax, 0.25);
        const dark = L => 1 - Math.exp(-2.6 * E(L) / eRef * Math.min(1, eMax / 0.05));
        cells = [];
        pr.objects.forEach(o => { const L = pr.layers.find(l => l.id === o.layer); const k = L.id === 999 ? Math.min(.9, 1 - Math.exp(-3 * (L.power / 100) * (1000 / L.speed) / 0.05)) : dark(L);
          c.beginPath(); o.paths.forEach(p => { p.pts.forEach((q, i) => i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1]))); if (p.closed) c.closePath(); });
          if (L.id !== 999 && L.mode === 'fill') { c.fillStyle = rgb(k); c.fill('evenodd');
            const bb = Geo.bboxPaths(o.paths), step = Math.max(2, (L.interval || 0.1) * sc * 4); c.save(); c.clip('evenodd'); c.strokeStyle = rgb(Math.min(1, k * 1.15), .35); c.lineWidth = 1; c.beginPath(); for (let y = Y(bb[3]); y < Y(bb[1]); y += step) { c.moveTo(X(bb[0]), y); c.lineTo(X(bb[2]), y); } c.stroke(); c.restore(); }
          else { c.strokeStyle = rgb(k); c.lineWidth = Math.max(1, sc * (L.id === 999 ? 0.18 : 0.12 + 0.25 * k)); c.stroke(); }
          if (L.id !== 999) { const bb = Geo.bboxPaths(o.paths); cells.push({ x0: X(bb[0]), x1: X(bb[2]), y0: Y(bb[3]), y1: Y(bb[1]), L, k }); } });
        // rigla de jos
        c.fillStyle = '#bbb'; c.font = '11px Segoe UI, Arial'; c.fillText(`${(b[2] - b[0] + 2 * pad).toFixed(0)} × ${(b[3] - b[1] + 2 * pad).toFixed(0)} mm`, bx, Math.min(H - 4, by + bh + 14));
      };
      $('mtCv').onmousemove = e => { const r = $('mtCv').getBoundingClientRect(), x = (e.clientX - r.left) * $('mtCv').width / r.width, y = (e.clientY - r.top) * $('mtCv').height / r.height;
        const h = cells.find(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1);
        $('mtHover').textContent = h ? `Putere ${h.L.power}% · Viteză ${h.L.speed} mm/min · ${h.L.mode === 'fill' ? 'umplere ' + h.L.interval + ' mm' : 'linie'}${h.L.passes > 1 ? ' · ' + h.L.passes + ' treceri' : ''}` : 'Ține mouse-ul pe un pătrat ca să vezi puterea și viteza'; };
      // sugestii de pornire (aproximative) după material, mod și puterea laserului
      const SUG = { fill: { lemn: [10, 50, 2000, 6000], placaj: [10, 50, 2000, 6000], mdf: [15, 60, 2000, 6000], carton: [5, 30, 3000, 6000], piele: [5, 35, 2000, 6000], acril: [20, 70, 1000, 4000], ardezie: [30, 80, 1000, 4000] },
        line: { lemn: [70, 100, 200, 1000], placaj: [70, 100, 200, 1000], mdf: [80, 100, 150, 800], carton: [30, 80, 600, 2000], piele: [50, 100, 300, 1200], acril: [80, 100, 100, 500], ardezie: [40, 90, 800, 3000] } };
      const sugFor = () => { const mk = S.machine.key || '', low = /icube/i.test(mk) || (S.machine.w <= 200 && !/ikier/i.test(mk)); const mode = $('mtMode').value === 'line' ? 'line' : 'fill';
        let [p0, p1, s0, s1] = SUG[mode][$('mtMat').value] || SUG[mode].lemn; if (low) { p0 = Math.min(90, Math.round(p0 * 2 + 20)); p1 = 100; s0 = Math.round(s0 * .35 / 50) * 50; s1 = Math.round(s1 * .4 / 50) * 50; }
        const vmax = S.machine.rapid || s1; s1 = Math.min(s1, vmax); s0 = Math.min(s0, s1); return { p0, p1, s0, s1, low, mode }; };
      const showSug = () => { const g = sugFor(); $('mtSug').innerHTML = `<span>Sugestie ${g.mode === 'line' ? 'tăiere / linie' : 'gravare'} (${g.low ? 'laser mic, ~5 W' : 'laser puternic, ~20 W'}): <b>putere ${g.p0}–${g.p1} %</b>, <b>viteză ${g.s0}–${g.s1} mm/min</b></span><button id="mtSugOk">Aplică</button>`;
        $('mtSugOk').onclick = () => { const g = sugFor(); $('mtPmin').value = g.p0; $('mtPmax').value = g.p1; $('mtSmin').value = g.s0; $('mtSmax').value = g.s1; upd(); LC.toast('Am pus valorile sugerate – ajustează după rezultatul testului'); }; };
      // harta mesei: unde se arde testul; se poate trage cu mouse-ul
      const bedView = () => { const cv = $('mtBed'), m = S.machine; { const H = Math.round(Math.min(170, 364 * m.h / m.w) + 16); if (cv.height !== H) cv.height = H; } const k = Math.min((cv.width - 16) / m.w, (cv.height - 16) / m.h); return { cv, m, k, ox: (cv.width - m.w * k) / 2, oy: (cv.height + m.h * k) / 2 }; };
      const drawBed = () => { const { cv, m, k, ox, oy } = bedView(), c = cv.getContext('2d'); c.fillStyle = '#2a2a2a'; c.fillRect(0, 0, cv.width, cv.height);
        c.fillStyle = '#f4f4f4'; c.fillRect(ox, oy - m.h * k, m.w * k, m.h * k); c.strokeStyle = '#ddd'; c.lineWidth = 1; c.beginPath();
        for (let x = 0; x <= m.w; x += 50) { c.moveTo(ox + x * k + .5, oy - m.h * k); c.lineTo(ox + x * k + .5, oy); } for (let y = 0; y <= m.h; y += 50) { c.moveTo(ox, oy - y * k + .5); c.lineTo(ox + m.w * k, oy - y * k + .5); } c.stroke();
        const out = pos.x < 0 || pos.y < 0 || pos.x + lastSize[0] > m.w || pos.y + lastSize[1] > m.h;
        c.fillStyle = out ? 'rgba(229,56,59,.35)' : 'rgba(45,127,249,.3)'; c.strokeStyle = out ? '#e5383b' : '#2d7ff9'; c.lineWidth = 2;
        c.fillRect(ox + pos.x * k, oy - (pos.y + lastSize[1]) * k, lastSize[0] * k, lastSize[1] * k); c.strokeRect(ox + pos.x * k, oy - (pos.y + lastSize[1]) * k, lastSize[0] * k, lastSize[1] * k);
        const st = grbl.status; if (grbl.connected && st && st.wpos) { const x = ox + st.wpos[0] * k, y = oy - st.wpos[1] * k; c.strokeStyle = '#e5383b'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke(); }
        c.fillStyle = '#999'; c.font = '10px Segoe UI, Arial'; c.fillText('0,0', ox + 2, oy - 3);
        $('mtPx').value = Math.round(pos.x * 10) / 10; $('mtPy').value = Math.round(pos.y * 10) / 10;
        $('mtFrame').title = out ? 'Testul iese din zona de lucru' : ''; };
      const setPos = (x, y) => { const m = S.machine; pos.x = Math.round(Math.max(0, Math.min(m.w - lastSize[0], x)) * 10) / 10; pos.y = Math.round(Math.max(0, Math.min(m.h - lastSize[1], y)) * 10) / 10; upd(); };
      let bedDrag = null;
      $('mtBed').onmousedown = e => { const { cv, k, ox, oy } = bedView(), r = cv.getBoundingClientRect(), mx = (e.clientX - r.left) * cv.width / r.width, my = (e.clientY - r.top) * cv.height / r.height;
        const wx = (mx - ox) / k, wy = (oy - my) / k, inside = wx >= pos.x && wx <= pos.x + lastSize[0] && wy >= pos.y && wy <= pos.y + lastSize[1];
        bedDrag = inside ? { dx: wx - pos.x, dy: wy - pos.y } : { dx: lastSize[0] / 2, dy: lastSize[1] / 2 }; if (!inside) setPos(wx - bedDrag.dx, wy - bedDrag.dy);
        const mv = ev => { const mx2 = (ev.clientX - r.left) * cv.width / r.width, my2 = (ev.clientY - r.top) * cv.height / r.height; setPos((mx2 - ox) / k - bedDrag.dx, (oy - my2) / k - bedDrag.dy); };
        const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); bedDrag = null; };
        window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up); };
      $('mtBed').onmousemove = e => { const { cv, k, ox, oy } = bedView(), r = cv.getBoundingClientRect(), wx = ((e.clientX - r.left) * cv.width / r.width - ox) / k, wy = (oy - (e.clientY - r.top) * cv.height / r.height) / k;
        cv.style.cursor = wx >= pos.x && wx <= pos.x + lastSize[0] && wy >= pos.y && wy <= pos.y + lastSize[1] ? 'move' : 'crosshair'; };
      $('mtPosTL').onclick = () => setPos(5, S.machine.h - 5 - lastSize[1]);
      $('mtPosC').onclick = () => setPos((S.machine.w - lastSize[0]) / 2, (S.machine.h - lastSize[1]) / 2);
      $('mtPosL').onclick = () => { const st = grbl.status; if (!grbl.connected || !st || !st.wpos) return LC.toast('Conectează laserul ca să iau poziția lui'); setPos(st.wpos[0], st.wpos[1]); LC.toast('Testul începe din poziția laserului (colțul stânga-jos)'); };
      $('mtPx').onchange = () => setPos(num('mtPx'), pos.y); $('mtPy').onchange = () => setPos(pos.x, num('mtPy'));
      // cadru: laserul parcurge conturul testului (cu fasciculul slab dacă e activat în Setări dispozitiv), fără să închidă fereastra
      $('mtFrame').onclick = () => { if (!needConn()) return; if (grbl.job) return LC.toast('O lucrare rulează deja');
        const x0 = r3(pos.x), y0 = r3(pos.y), x1 = r3(pos.x + lastSize[0]), y1 = r3(pos.y + lastSize[1]), pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
        sendFrame(pts);
        LC.toast(`Cadru test: ${r3(lastSize[0])} × ${r3(lastSize[1])} mm de la X${x0} Y${y0}`); };
      document.querySelector('.mtFl').value = $('flRange').value; document.querySelector('.mtFl').onchange = e => ui.setFrameLight(+e.target.value);
      const upd = () => { gen(); drawPrev(); showSug(); drawBed(); };
      upd(); $('modalBox').querySelectorAll('input,select').forEach(i => { if (i.id === 'mtPx' || i.id === 'mtPy') return; i.onchange = upd; if (i.type === 'number') i.oninput = upd; });
      $('mtPrev').onclick = () => { const g = gen(); S.preview = { moves: g.moves, pitch: num('mtInt') || 0.1, lines: g.lines, external: true, time: g.time }; S.simPos = 1; $('simSlider').value = 1000; $('simInfo').textContent = 'Test de material · ' + GCode.fmtTime(g.time); $('previewBar').classList.remove('hidden'); close(); LC.draw(); };
      $('mtSave').onclick = () => writeFile('test-material.gcode', gen().lines.join('\n') + '\n', 'text/plain', 'G-code', 'gcode');
      $('mtRun').onclick = () => { if (!needConn()) return; const g = gen(); close(); start(g.lines); };
      $('mtAdd').onclick = () => { const pr = build(); LC.pushUndo(); const free = []; for (let i = 0; i < 30 && free.length < pr.layers.length; i++) if (!S.objects.some(o => o.layer === i)) free.push(i);
        if (free.length < pr.layers.length) { LC.toast(`Prea multe celule pentru straturile libere (${free.length}). Folosește „Trimite la laser”.`, 5000); S.undo.pop(); return; }
        const map = {}; pr.layers.forEach((L, i) => { map[L.id] = free[i]; const NL = LC.layer(free[i]); Object.assign(NL, L, { id: free[i], color: LC.PALETTE[free[i]] }); });
        pr.objects.forEach(o => LC.addObj(Object.assign(o, { layer: map[o.layer] }), false)); close(); LC.refresh(); };
    });
  }

  // ---------------- meniu clic dreapta ----------------
  const ctx = document.createElement('div'); ctx.id = 'ctxMenu'; ctx.className = 'hidden'; document.body.appendChild(ctx);
  const CTXHELP = { 'Noduri la intersecții': 'nodesAtX', 'Contopește liniile suprapuse': 'mergeOver', 'Decupează': 'cut', 'Copiază': 'copy', 'Lipește': 'paste', 'Duplică': 'duplicate', 'Șterge': 'delete', 'Selectează tot': 'selectAll', 'Grupează': 'group', 'Degrupează': 'ungroup',
    'Blochează formele selectate': 'lock', 'Deblochează formele selectate': 'unlock', 'Editează nodurile': 'node', 'Oglindire orizontală': 'mirrorH', 'Oglindire verticală': 'mirrorV',
    'Convertește în contur': 'textToPath', 'Convertește în bitmap': 'toBitmap', 'Trasează imaginea (Image Trace)': 'trace', 'Previzualizare': 'preview', 'Arată proprietățile (setări strat)': 'props' };
  const DISWHY = { 'Decupează': 'Selectează întâi o formă (care nu e blocată)', 'Copiază': 'Selectează întâi o formă', 'Duplică': 'Selectează întâi o formă', 'Șterge': 'Selectează întâi o formă (care nu e blocată)',
    'Grupează': 'Selectează cel puțin 2 forme', 'Degrupează': 'Selecția nu conține niciun grup', 'Editează nodurile': 'Selectează o formă vectorială', 'Noduri la intersecții': 'Selectează liniile / formele vectoriale', 'Convertește în bitmap': 'Selectează o formă vectorială',
    'Trasează imaginea (Image Trace)': 'Selectează o imagine', 'Arată proprietățile (setări strat)': 'Selectează întâi o formă' };
  const NODEHELP = { 'Colț drept (fără rotunjire)': 'nSharp', 'Rotunjit (nod neted)': 'nSmooth', 'Colț cu mânere libere': 'nCorner', 'Rupe conturul aici': 'nBreak', 'Șterge nodul': 'nDel',
    'Fă segmentul linie dreaptă': 'sLine', 'Fă segmentul curbă': 'sCurve', 'Inserează nod aici': 'sIns', 'Inserează nod la mijloc': 'sMid', 'Șterge segmentul': 'sDel' };
  ui.ctxMenu = (x, y, hit) => {
    const sel = LC.selObjs(), has = sel.length > 0, anyLocked = sel.some(o => o.locked), hasText = sel.some(o => o.text), hasVec = sel.some(o => o.type === 'vector'), hasImg = sel.some(o => o.type === 'image');
    const it = (ic, label, key, fn, en = true) => ({ ic, label, key, fn, en });
    const items = [
      { sub: 'Ferestre', items: [['Tăieri / Straturi', 'tab:cuts'], ['Mișcare', 'tab:move'], ['Consolă', 'tab:console'], ['Macro', 'tab:macros'], ['Cameră', 'tab:camera'], ['Text variabil', 'tab:vartext'], ['Bibliotecă materiale', 'ltab:matlib']] }, '-',
      it('cut', 'Decupează', 'Ctrl+X', LC.cut, has && !anyLocked), it('copy', 'Copiază', 'Ctrl+C', LC.copy, has), it('paste', 'Lipește', 'Ctrl+V', () => pasteSmart(), true),
      it('copy', 'Duplică', 'Ctrl+D', LC.duplicate, has), '-', it('trash', 'Șterge', 'Del', LC.del, has && !anyLocked), '-',
      it('zoomSel', 'Selectează tot', 'Ctrl+A', LC.selectAll), it('group', 'Grupează', 'Ctrl+G', LC.group, sel.length > 1), it('ungroup', 'Degrupează', 'Ctrl+U', LC.ungroup, sel.some(o => o.group)),
      anyLocked ? it('unlock', 'Deblochează formele selectate', '', () => LC.lockSel(false), has) : it('lock', 'Blochează formele selectate', '', () => LC.lockSel(true), has), '-',
      it('node', 'Editează nodurile', 'Ctrl+`', () => LC.setTool('node'), hasVec), it('node', 'Noduri la intersecții', '', () => run('nodesAtX'), hasVec), it('node', 'Contopește liniile suprapuse', 'Alt+M', () => run('mergeOver'), hasVec), it('mirrorH', 'Oglindire orizontală', 'Ctrl+Shift+H', () => LC.mirror('h'), has && !anyLocked), it('mirrorV', 'Oglindire verticală', 'Ctrl+Shift+V', () => LC.mirror('v'), has && !anyLocked),
      it('text', 'Convertește în contur', 'Ctrl+Shift+C', () => run('textToPath'), has), it('trace', 'Convertește în bitmap', 'Ctrl+Shift+B', () => LC.toBitmap(), hasVec), it('trace', 'Trasează imaginea (Image Trace)', 'Alt+T', () => run('trace'), hasImg), '-',
      it('preview', 'Previzualizare', 'Alt+P', () => run('preview')), '-',
      it('gear', 'Arată proprietățile (setări strat)', '', () => { const o = sel[0]; if (o) cutDialog(LC.layer(o.layer)); }, has),
    ];
    const html = list => list.map(i => i === '-' ? '<hr>' : i.sub ? `<div class="ci sub"><span class="cic"></span><span>${i.sub}</span><span class="k">▸</span><div class="subm">${i.items.map(([l, c]) => `<div class="ci" data-run="${c}"><span class="cic"></span><span>${l}</span><span class="k"></span></div>`).join('')}</div></div>`
      : `<div class="ci${i.en ? '' : ' dis'}" data-i="${items.indexOf(i)}"><span class="cic">${icon(i.ic, 16)}</span><span>${i.label}</span><span class="k">${i.key}</span></div>`).join('');
    ctx.innerHTML = html(items); ctx.classList.remove('hidden');
    ctx.querySelectorAll('.ci[data-i]').forEach(el => { const i = items[+el.dataset.i]; const k = CTXHELP[i.label]; if (!i.en) el.title = DISWHY[i.label] || 'Nu se poate folosi acum'; if (k) bindTip(el, k); });
    const r = ctx.getBoundingClientRect(); ctx.style.left = Math.min(x, innerWidth - r.width - 4) + 'px'; ctx.style.top = Math.min(y, innerHeight - r.height - 4) + 'px';
    ctx.querySelectorAll('.ci[data-i]').forEach(el => el.onmousedown = ev => { ev.preventDefault(); const i = items[+el.dataset.i]; if (!i.en) return; hideCtx(); i.fn(); });
    ctx.querySelectorAll('.ci[data-run]').forEach(el => el.onmousedown = ev => { ev.preventDefault(); hideCtx(); run(el.dataset.run); });
  };
  // meniu pentru noduri (unealta Noduri, clic dreapta pe nod sau pe segment)
  ui.nodeMenu = (x, y, h) => {
    const A = k => () => LC.nodeApply(h, k);
    const chk = on => on ? '✓' : '';
    const items = h.t === 'node' ? [
      { ic: 'node', label: 'Colț drept (fără rotunjire)', key: 'R', fn: A('r'), mark: h.state === 'sharp' },
      { ic: 'fillet', label: 'Rotunjit (nod neted)', key: 'S', fn: A('s'), mark: h.state === 'smooth' },
      { ic: 'chamfer', label: 'Colț cu mânere libere', key: 'C', fn: A('c'), mark: h.state === 'corner', en: h.state !== 'sharp' }, '-',
      { ic: 'scissors', label: 'Rupe conturul aici', key: 'B', fn: A('b'), en: !h.end }, { ic: 'trash', label: 'Șterge nodul', key: 'D', fn: A('d') },
    ] : [
      { ic: 'line', label: 'Fă segmentul linie dreaptă', key: 'L', fn: A('l'), mark: h.state === 'line' },
      { ic: 'fillet', label: 'Fă segmentul curbă', key: 'S', fn: A('s'), mark: h.state === 'curve' }, '-',
      { ic: 'pin', label: 'Inserează nod aici', key: 'I', fn: A('i') }, { ic: 'pin', label: 'Inserează nod la mijloc', key: 'M', fn: A('m') }, '-',
      { ic: 'trash', label: 'Șterge segmentul', key: 'D', fn: A('d') },
    ];
    ctx.innerHTML = `<div class="ch2">${h.t === 'node' ? 'Nod' : 'Segment'}</div>` + items.map((i, n) => i === '-' ? '<hr>' : `<div class="ci${i.en === false ? ' dis' : ''}" data-n="${n}"><span class="cic">${i.mark ? '<b style="color:#4fc3f7">✓</b>' : icon(i.ic, 16)}</span><span>${i.label}</span><span class="k">${i.key}</span></div>`).join('');
    ctx.classList.remove('hidden');
    ctx.querySelectorAll('.ci[data-n]').forEach(el => { const i = items[+el.dataset.n]; const k = NODEHELP[i.label]; if (k) bindTip(el, k); });
    const r = ctx.getBoundingClientRect(); ctx.style.left = Math.min(x, innerWidth - r.width - 4) + 'px'; ctx.style.top = Math.min(y, innerHeight - r.height - 4) + 'px';
    ctx.querySelectorAll('.ci[data-n]').forEach(el => el.onmousedown = ev => { ev.preventDefault(); const i = items[+el.dataset.n]; if (i.en === false) return; hideCtx(); i.fn(); });
  };
  const hideCtx = () => ctx.classList.add('hidden');
  document.addEventListener('mousedown', e => { if (!ctx.contains(e.target)) hideCtx(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') hideCtx(); }, true);
  window.addEventListener('blur', hideCtx);


  // ---------------- tooltip-uri în stil Tinkercad (1 s = nume + tastă, încă 2 s = explicație) ----------------
  const HELP = {
    new: ['Proiect nou', 'Ctrl+N', 'Golește zona de lucru și începe un proiect nou.', ['Dacă ai modificări nesalvate, te întreabă înainte', 'Straturile revin la setările implicite']],
    open: ['Deschide proiect', 'Ctrl+O', 'Deschide un proiect BurnCraft Studio salvat (.bcs; merg și proiectele vechi .lcp).', ['Proiectul păstrează formele, straturile și setările de tăiere', 'Poți deschide și cu dublu clic pe fișierul .bcs din Windows']],
    save: ['Salvează proiectul', 'Ctrl+S', 'Salvează tot proiectul într-un fișier .bcs.', ['Prima dată te întreabă numele fișierului', 'Ctrl+Shift+S = Salvează ca… (alt nume)', 'Numele proiectului apare în bara de titlu']],
    import: ['Importă', 'Ctrl+I', 'Aduce în proiect desene (SVG, DXF) și imagini (PNG, JPG, BMP).', ['SVG-urile colorate ajung pe straturi diferite, după culoare', 'Imaginile se pot grava sau se pot trasa (Image Trace)', 'Poți și trage fișierul direct pe zona de lucru']],
    undo: ['Anulează', 'Ctrl+Z', 'Întoarce ultima modificare.', ['Poți apăsa de mai multe ori ca să mergi mai mult înapoi', 'Ctrl+Y = Refă']],
    redo: ['Refă', 'Ctrl+Y', 'Refă modificarea pe care tocmai ai anulat-o.', ['Funcționează doar imediat după Anulează']],
    cut: ['Decupează', 'Ctrl+X', 'Scoate formele selectate și le ține în memorie.', ['Apoi le pui în altă parte cu Lipește (Ctrl+V)']],
    copy: ['Copiază', 'Ctrl+C', 'Ține o copie a formelor selectate în memorie.', ['Ctrl+V lipește copia', 'Ctrl+D = duplică direct, fără memorie']],
    paste: ['Lipește', 'Ctrl+V', 'Pune pe zona de lucru ce ai copiat sau decupat.', ['Alt+V = lipește exact în același loc', 'Lipește și imagini sau SVG copiate din alte programe']],
    delete: ['Șterge', 'Del', 'Șterge formele selectate.', ['Formele blocate nu se pot șterge', 'Ctrl+Z le aduce înapoi']],
    pageCenter: ['Mută în centru', 'P', 'Mută selecția exact în centrul zonei de lucru.', ['Util înainte de tăiere, ca piesa să fie pe mijlocul plăcii']],
    zoomFit: ['Zoom pe zona de lucru', 'F', 'Arată toată zona de lucru a laserului pe ecran.', ['Rotița mouse-ului = zoom', 'Butonul din mijloc sau dreapta = mută imaginea']],
    zoomIn: ['Zoom +', 'Rotița în sus', 'Mărește imaginea ca să vezi detaliile.', ['Rotița mouse-ului face zoom în punctul unde e cursorul']],
    zoomOut: ['Zoom −', 'Rotița în jos', 'Micșorează imaginea ca să vezi mai mult din zonă.', ['F = revii la toată zona de lucru']],
    zoomSel: ['Zoom pe selecție', '', 'Mărește exact pe formele selectate.', ['Util când lucrezi la o piesă mică']],
    camTab: ['Cameră', '', 'Deschide fereastra camerei, ca să vezi materialul de pe masa laserului.', ['Ai nevoie de o cameră USB montată deasupra laserului']],
    device: ['Setări dispozitiv', '', 'Spui programului ce laser ai: mărimea zonei, viteza maximă, puterea maximă.', ['Alege profilul: iKier K1 Pro sau Sculpfun iCube', 'Pentru alt laser GRBL scrii dimensiunile mesei', 'Aici setezi și unde e originea (colțul 0,0)']],
    mergeOver: ['Contopește liniile suprapuse', 'Alt+M', 'Liniile de aceeași culoare care stau una peste alta devin o singură linie, ca laserul să nu taie de două ori în același loc.', ['Fără selecție: lucrează pe tot desenul', 'Liniile de culori diferite nu se amestecă']],
    cursorSet: ['Setări cursor', '', 'Alegi cum arată cursorul pe zona de lucru: culoare, contur, mărime și linii de ghidaj.', ['Contur de altă culoare = se vede și pe alb, și pe negru', 'Liniile de ghidaj te ajută să aliniezi forme']],
    optimize: ['Setări optimizare', '', 'Stabilește ordinea în care laserul taie formele.', ['Întâi interiorul, apoi exteriorul, ca piesa să nu cadă înainte', 'Cel mai apropiat drum = timp mai scurt', 'Poți alege punctul de start cel mai bun']],
    grbl: ['Setări GRBL ($$)', '', 'Citește și modifică setările interne ale plăcii laserului.', ['Laserul trebuie să fie conectat', 'Schimbă doar dacă știi ce face fiecare setare', '$30 = puterea maximă, $32 = modul laser']],
    group: ['Grupează', 'Ctrl+G', 'Leagă formele selectate, ca să se miște împreună.', ['Clic pe o formă din grup selectează tot grupul', 'Alt + clic = o singură formă din grup']],
    ungroup: ['Degrupează', 'Ctrl+U', 'Desparte grupul în formele lui.', ['Fiecare formă se poate mișca apoi separat']],
    mirrorH: ['Oglindire orizontală', 'Ctrl+Shift+H', 'Întoarce selecția stânga ↔ dreapta.', ['Util la gravarea pe sticlă, pe spate', 'Textul apare scris în oglindă']],
    mirrorV: ['Oglindire verticală', 'Ctrl+Shift+V', 'Întoarce selecția sus ↔ jos.', ['Forma rămâne pe loc, doar se răstoarnă']],
    rotR: ['Rotește 90° orar', '.', 'Rotește selecția un sfert de tură, în sensul acelor de ceasornic.', ['Pentru alt unghi scrii valoarea în câmpul „Rotire”']],
    rotL: ['Rotește 90° antiorar', ',', 'Rotește selecția un sfert de tură, invers acelor de ceasornic.', ['Pentru alt unghi scrii valoarea în câmpul „Rotire”']],
    alignC: ['Aliniere centre', '', 'Pune centrele formelor selectate unul peste altul.', ['Formele se aliniază după ultima formă selectată', 'Util pentru cercuri concentrice sau rame']],
    alignL: ['Aliniere stânga', '', 'Aliniază formele la marginea din stânga.', ['Se aliniază după ultima formă selectată']],
    alignHC: ['Centrare orizontală', '', 'Pune formele pe aceeași linie verticală de mijloc.', ['Se aliniază după ultima formă selectată']],
    alignR: ['Aliniere dreapta', '', 'Aliniază formele la marginea din dreapta.', ['Se aliniază după ultima formă selectată']],
    alignT: ['Aliniere sus', '', 'Aliniază formele la marginea de sus.', ['Se aliniază după ultima formă selectată']],
    alignVC: ['Centrare verticală', '', 'Pune formele pe aceeași linie orizontală de mijloc.', ['Se aliniază după ultima formă selectată']],
    alignB: ['Aliniere jos', '', 'Aliniază formele la marginea de jos.', ['Se aliniază după ultima formă selectată']],
    distH: ['Distribuie orizontal', '', 'Pune spații egale între forme, de la stânga la dreapta.', ['Ai nevoie de cel puțin 3 forme selectate', 'Formele de la capete rămân pe loc']],
    distV: ['Distribuie vertical', '', 'Pune spații egale între forme, de sus în jos.', ['Ai nevoie de cel puțin 3 forme selectate', 'Formele de la capete rămân pe loc']],
    preview: ['Previzualizare', 'Alt+P', 'Arată exact drumul pe care îl va face laserul și cât durează.', ['Liniile roșii subțiri = deplasări cu laserul oprit', 'Glisorul arată tăierea pas cu pas', 'Verifică mereu înainte de Start']],
    matTest: ['Test de material', '', 'Gravează un tabel de pătrate cu viteze și puteri diferite.', ['Alegi intervalul de viteză și de putere', 'Vezi pe material care pătrat arată cel mai bine', 'Salvezi setarea câștigătoare în biblioteca de materiale']],
    select: ['Selecție', 'Esc', 'Clic pe o formă o selectează; tragi de ea ca s-o muți.', ['Shift + clic adaugă la selecție, Ctrl + clic scoate / adaugă', 'Trage o casetă spre dreapta = doar ce e cuprins complet; spre stânga = tot ce atinge', 'Pătratele din colțuri redimensionează, săgețile curbe rotesc, pătratele mici înclină', 'Alt + clic selectează o singură linie dintr-un grup']],
    line: ['Linii', 'Ctrl+L', 'Desenează linii drepte punct cu punct.', ['Clic pentru fiecare punct', 'Dublu clic sau Enter = termini linia', 'Clic pe primul punct = închizi forma', 'Shift = unghiuri de 45°']],
    shapeTool: ['Forme geometrice', 'Ctrl+R / Ctrl+E', 'Desenează dreptunghi, cerc, triunghi, poligon sau stea.', ['Trage pe zona de lucru pentru a desena', 'Shift = pătrat / cerc perfect', 'Dublu clic pe buton = alegi forma', 'După desenare schimbi raza colțurilor sau numărul de laturi din bara de sus']],
    nodesAtX: ['Noduri la intersecții', '', 'Unește liniile selectate și pune câte un nod la fiecare loc unde se intersectează. Nodurile comune se mută împreună, iar liniile dintre ele le poți ondula.', ['Trage de mijlocul unei linii = o ondulezi', 'Alt + trage nodul = mută doar linia aceea']],
    node: ['Editare noduri', 'Ctrl+`', 'Modifici forma punct cu punct, inclusiv curbele. Cu mai multe linii selectate, le unește și pune noduri la intersecții.', ['Trage un nod, un mâner roșu sau direct o linie (o ondulează)', 'Nodurile de la intersecții se mută împreună · Alt = doar unul', 'D șterge · I inserează · M nod la mijloc', 'C colț · S neted / curbă · L linie dreaptă · B rupe', 'Dublu clic pe nod îl șterge, pe linie adaugă unul']],
    trim: ['Foarfecă (Trim)', 'Ctrl+Shift+T', 'Taie bucata de linie dintre două intersecții.', ['Ține mouse-ul pe o linie: partea care va fi tăiată apare cu roșu', 'Clic = o elimini', 'Dacă linia nu se intersectează cu nimic, se șterge toată', 'Util pentru a curăța forme suprapuse înainte de tăiere']],
    text: ['Text', 'Ctrl+T', 'Scrii text direct pe zona de lucru.', ['Clic unde vrei textul, apoi scrie în căsuță', 'Iconița albastră de sub căsuță mută textul', 'Fontul, înălțimea și alinierea le schimbi din bara de sus', '{N} = număr de serie, {DATA}, {ORA} pentru text variabil']],
    position: ['Poziționează laserul', '', 'Mută capul laserului acolo unde dai clic.', ['Laserul trebuie să fie conectat', 'Mișcarea se face cu laserul oprit', 'Util ca să vezi unde va începe lucrarea pe material']],
    measure: ['Măsoară', '', 'Afli distanța și unghiul dintre două puncte.', ['Trage de la un punct la altul', 'Se lipește de colțurile și centrele formelor', 'Arată lungimea, unghiul și diferențele pe X și Y']],
    offset: ['Offset forme', 'Alt+O', 'Creează un contur paralel, la o distanță aleasă.', ['Spre exterior = o ramă în jurul formei', 'Spre interior = o formă mai mică în interior', 'Colțuri rotunjite, ascuțite sau teșite']],
    weld: ['Sudează', 'Ctrl+W', 'Unește formele suprapuse într-un singur contur.', ['Selectează formele care se suprapun', 'Liniile din interiorul suprapunerii dispar', 'Perfect pentru litere lipite sau forme compuse']],
    subtract: ['Scade', 'Ctrl+-', 'Decupează din prima formă selectată celelalte forme.', ['Selectează întâi forma de bază, apoi formele care „mușcă” din ea', 'Rezultatul este o singură formă']],
    intersect: ['Intersecție', 'Ctrl+*', 'Păstrează doar partea comună a formelor.', ['Selectează formele care se suprapun', 'Rămâne doar zona în care se suprapun toate']],
    gridArray: ['Matrice în grilă', '', 'Copiază selecția pe rânduri și coloane.', ['Alegi numărul de coloane și rânduri', 'Alegi spațiul dintre copii', 'Ideal pentru mai multe piese identice (brelocuri, ecusoane)']],
    circArray: ['Matrice circulară', '', 'Copiază selecția în jurul unui centru.', ['Alegi numărul de copii și centrul', 'Copiile se pot roti spre centru', 'Pentru rozete, petale, roți dințate']],
    trace: ['Trasează imaginea', 'Alt+T', 'Transformă o imagine (desen, logo) în contururi pentru tăiere.', ['Selectează imaginea', 'Reglezi pragurile și vezi rezultatul imediat', 'Elimini petele mici și netezești conturul']],
    fillet: ['Rotunjește colțurile', '', 'Rotunjește toate colțurile formei selectate.', ['Raza se setează în câmpul „Rază” de jos', 'Funcționează pe colțurile din interior și din exterior']],
    chamfer: ['Teșește colțurile', '', 'Taie colțurile formei în unghi (teșitură).', ['Mărimea teșiturii = câmpul „Rază” de jos']],
  };
  // eticheta mică (1 s) + cardul cu animație (încă 2 s)
  const tip = document.createElement('div'); tip.id = 'tip'; tip.className = 'hidden'; document.body.appendChild(tip);
  const card = document.createElement('div'); card.id = 'tipCard'; card.className = 'hidden'; document.body.appendChild(card);
  let tipT1 = null, tipT2 = null, anim = null, paused = false;
  const keysHtml = k => k ? k.split(' / ').map(x => `<span class="kb">${x}</span>`).join(' ') : '';
  function place(el, box, side) {
    const r = el.getBoundingClientRect(); const bw = box.offsetWidth, bh = box.offsetHeight;
    if (side === 'right') { box.style.left = (r.right + 10) + 'px'; box.style.top = Math.max(6, Math.min(innerHeight - bh - 6, r.top + r.height / 2 - (box === card ? 40 : bh / 2))) + 'px'; box.style.setProperty('--ay', (r.top + r.height / 2 - parseFloat(box.style.top)) + 'px'); }
    else { box.style.left = Math.max(6, Math.min(innerWidth - bw - 6, r.left + r.width / 2 - bw / 2)) + 'px'; box.style.top = (r.bottom + 10) + 'px'; box.style.setProperty('--ax', (r.left + r.width / 2 - parseFloat(box.style.left)) + 'px'); }
    if (side === 'left') { box.style.left = Math.max(6, r.left - box.offsetWidth - 10) + 'px'; box.style.top = Math.max(6, Math.min(innerHeight - bh - 6, r.top + r.height / 2 - (box === card ? 40 : bh / 2))) + 'px'; box.style.setProperty('--ay', (r.top + r.height / 2 - parseFloat(box.style.top)) + 'px'); }
    box.dataset.side = side;
  }
  function hideTip() { clearTimeout(tipT1); clearTimeout(tipT2); tip.classList.add('hidden'); }
  function closeCard() { card.classList.add('hidden'); cancelAnimationFrame(anim); anim = null; }
  function showCard(el, key, h) {
    paused = false;
    card.innerHTML = `<div class="ch"><span>${h[0]}</span><button class="cx" title="Închide">✕</button></div>
      <div class="cv"><canvas width="300" height="190"></canvas><button class="cp" title="Pauză">❚❚</button></div>
      ${h[1] ? `<div class="ck">${keysHtml(h[1])}</div>` : ''}<p class="cd">${h[2]}</p><div class="cf"><button class="cm">Află mai multe…</button></div>`;
    if (!TIPDEMOS[key]) card.querySelector('.cv').remove();
    card.classList.remove('hidden'); place(el, card, sideOf(el));
    const cvs = card.querySelector('canvas') || document.createElement('canvas'), c2 = cvs.getContext('2d'), demo = TIPDEMOS[key]; let t0 = performance.now(), tAcc = 0;
    let lastF = 0; const loop = now => { anim = requestAnimationFrame(loop); if (now - lastF < (S.lowPower ? 80 : 33)) return; lastF = now; if (!paused) tAcc += now - t0; t0 = now; const per = (demo && demo.period) || 4200, t = (tAcc % per) / per; c2.setTransform(1, 0, 0, 1, 0, 0); if (demo) demo(c2, t, 300, 190); };
    cancelAnimationFrame(anim); anim = requestAnimationFrame(loop);
    card.querySelector('.cx').onclick = closeCard;
    if (card.querySelector('.cp')) card.querySelector('.cp').onclick = e => { paused = !paused; e.currentTarget.textContent = paused ? '▶' : '❚❚'; };
    card.querySelector('.cm').onclick = () => { closeCard(); modal(`<h2>${h[0]} ${keysHtml(h[1])}</h2><p>${h[2]}</p><ul>${h[3].map(x => `<li style="margin:5px 0">${x}</li>`).join('')}</ul><div class="actions"><button class="accent" data-close>Am înțeles</button></div>`); };
  }
  document.addEventListener('mousedown', e => { if (!card.contains(e.target) && !e.target.closest('#tools, #toolbar, [data-tipb]')) closeCard(); });
  const sideOf = el => el.closest('#tools, #ctxMenu, #menuDrop, #custPop') ? 'right' : el.closest('#side') ? 'left' : 'below';
  function bindTip(el, key) {
    const h = HELP[key];
    let name, sk; if (h) { name = h[0]; sk = h[1]; } else { const m = (el.title || '').match(/^(.*?)\s*\(([^)]*)\)\s*$/); name = m ? m[1] : el.title; sk = m ? m[2] : ''; }
    if (!name || el.dataset.tipb) return; el.dataset.tipb = 1; el.removeAttribute('title');
    el.addEventListener('mouseenter', () => { hideTip(); if (document.body.classList.contains('barDrag')) return; ui.onTipHover && ui.onTipHover(key, true);
      tipT1 = setTimeout(() => { if (!el.isConnected || !el.offsetParent) return; tip.innerHTML = `<b>${name}</b>${sk ? `<span class="sk">${sk}</span>` : ''}${h ? '<i class="pb"><i></i></i>' : ''}`; tip.classList.remove('hidden'); place(el, tip, sideOf(el));
        if (h) tipT2 = setTimeout(() => { hideTip(); if (el.isConnected && el.offsetParent) showCard(el, key, h); }, 2000); }, 1000); });
    el.addEventListener('mouseleave', () => { hideTip(); ui.onTipHover && ui.onTipHover(key, false); }); el.addEventListener('mousedown', () => { hideTip(); closeCard(); });
  }
  document.querySelectorAll('#tools [data-tool], #tools [data-cmd], #tools #shapeTool, #toolbar button').forEach(el => bindTip(el, el.dataset.tool || el.dataset.cmd || el.id));
  ui.HELP = HELP; ui.bindTip = bindTip;
  Object.assign(HELP, {
    duplicate: ['Duplică', 'Ctrl+D', 'Face o copie a selecției, puțin decalată, fără să treacă prin memorie.', ['Copia apare selectată, gata de mutat']],
    selectAll: ['Selectează tot', 'Ctrl+A', 'Selectează toate formele din proiect.', ['Formele blocate sau de pe straturi ascunse nu se selectează']],
    lock: ['Blochează', '', 'Formele blocate nu se mai pot muta, mări sau șterge din greșeală.', ['Se pot selecta în continuare', 'Deblochezi din același meniu']],
    unlock: ['Deblochează', '', 'Formele selectate se pot muta și modifica din nou.', ['']],
    textToPath: ['Convertește în contur', 'Ctrl+Shift+C', 'Transformă textul în forme obișnuite (noduri).', ['După conversie nu mai poți schimba textul sau fontul', 'Poți edita literele nod cu nod']],
    toBitmap: ['Convertește în bitmap', 'Ctrl+Shift+B', 'Transformă formele vectoriale într-o imagine.', ['Util pentru gravare cu umbre (dithering)', 'Imaginea nu se mai poate edita pe noduri']],
    props: ['Proprietăți strat', '', 'Deschide setările de tăiere pentru stratul formei: viteză, putere, treceri, mod.', ['Schimbarea se aplică tuturor formelor de pe acel strat']],
    nSharp: ['Colț drept', 'R', 'Scoate mânerele nodului: laturile de lângă el devin drepte și colțul ascuțit.', ['Folosit pentru forme cu colțuri, ca un triunghi']],
    nSmooth: ['Nod rotunjit', 'S', 'Curba trece lin prin nod; mânerele rămân pe aceeași linie.', ['Tragi de un mâner și se mișcă și celălalt']],
    nCorner: ['Colț cu mânere libere', 'C', 'Păstrează curbele, dar fiecare mâner se mișcă separat.', ['Faci un vârf între două curbe, ca la o inimă']],
    nBreak: ['Rupe conturul', 'B', 'Desparte conturul în acest nod; forma devine deschisă.', ['Capetele se pot trage separat', 'Le unești din nou trăgând un capăt peste celălalt']],
    nDel: ['Șterge nodul', 'D / dublu clic', 'Scoate nodul; segmentele vecine se unesc.', ['Forma se simplifică']],
    sLine: ['Segment drept', 'L', 'Transformă bucata dintre două noduri într-o linie dreaptă.', ['']], sCurve: ['Segment curbă', 'S', 'Transformă bucata dintre două noduri într-o curbă pe care o poți trage.', ['Tragi de mijlocul segmentului ca să-l curbezi']],
    sIns: ['Inserează nod', 'I / dublu clic', 'Pune un nod nou exact unde ai dat clic.', ['Nodul nou e drept (colț)']], sMid: ['Nod la mijloc', 'M', 'Pune un nod nou exact la jumătatea segmentului.', ['']], sDel: ['Șterge segmentul', 'D', 'Scoate bucata dintre două noduri; forma devine deschisă.', ['']],
  });

  // ---------------- tastatură ----------------
  window.addEventListener('keydown', e => {
    if (!$('modal').classList.contains('hidden')) { if (e.key === 'Escape') ui.cancelModal(); return; }
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { if (e.key === 'Enter') document.activeElement.blur(); return; }
    const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (S.tool === 'node' && !c && !e.altKey && /^[dimcslbr]$/i.test(e.key)) { if (LC.nodeKey(e.key)) { e.preventDefault(); return; } }
    const map = c && e.shiftKey ? { t: 'tool:trim', m: 'mirrorLine', c: 'textToPath', b: 'toBitmap', s: 'saveAs', h: 'mirrorH', v: 'mirrorV', i: 'invertSel', a: 'imgAdjust', arrowup: 'toFront', arrowdown: 'toBack' }
      : c ? { '2': 'twoPoint', n: 'new', o: 'open', s: 'save', i: 'import', z: 'undo', y: 'redo', c: 'copy', v: 'paste', x: 'cut', d: 'duplicate', a: 'selectAll', g: 'group', u: 'ungroup', w: 'weld', '-': 'subtract', '*': 'intersect',
        l: 'tool:line', r: 'tool:rect', e: 'tool:ellipse', t: 'tool:text', '`': 'tool:node' }
      : e.altKey ? { m: 'mergeOver', d: 'delDup', p: 'preview', o: 'offset', t: 'trace', v: 'pasteInPlace', b: 'breakApart', j: 'autoJoin', s: 'start', x: 'stop' }
      : { delete: 'delete', backspace: 'delete', f: 'zoomFit', p: 'pageCenter', f1: 'shortcuts', '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut', b: 'breakNode' };
    if (map[k]) { e.preventDefault(); run(map[k]); return; }
    const rot = { '.': c ? -45 : -90, ',': c ? 45 : 90, '>': -1.5, '<': 1.5 }[e.key];
    if (rot !== undefined && S.sel.length && !e.altKey) { e.preventDefault(); LC.rotateSel(rot); return; }
    if (e.key === 'Escape' && (LC.tprCancel() || LC.cancelDrag())) return;
    if (e.key === 'Escape') { if (S.tool === 'line' && LC.penActive && LC.penActive()) { LC.finishPen(false); LC.toast('Linia a rămas desenată – Esc din nou pentru Selecție'); return; } if (S.preview) LC.clearPreview(); LC.setTool('select'); S.sel = []; LC.refresh(); return; }
    if (e.key === 'Enter' && S.tool === 'line') { LC.finishPen(false); return; }
    if (e.key.startsWith('Arrow') && S.sel.length) { e.preventDefault(); const st = e.shiftKey ? 10 : e.ctrlKey ? 0.1 : 1; const d = { arrowleft: [-st, 0], arrowright: [st, 0], arrowup: [0, st], arrowdown: [0, -st] }[k]; LC.transformSel(M.tr(d[0], d[1])); }
  });
  document.addEventListener('change', e => { const t = e.target; if ((t.tagName === 'SELECT' || t.type === 'checkbox') && !t.closest('#modal')) setTimeout(() => t.blur(), 0); });
  window.addEventListener('beforeunload', e => { if (window.electronFiles && window.electronFiles.onCloseRequest) return; if (S.dirty && S.objects.length) { e.preventDefault(); e.returnValue = ''; } });
  // butonul X din Windows: întrebăm în fereastra programului (nu în fereastra albă a Windows)
  if (window.electronFiles && window.electronFiles.onCloseRequest) window.electronFiles.onCloseRequest(async () => {
    if (!(S.dirty && S.objects.length)) return window.electronFiles.forceClose();
    if (document.getElementById('askBox')) return;
    const r = await ui.ask({ title: 'Proiectul are modificări nesalvate.', text: 'Vrei să le salvezi înainte să închizi programul?', icon: 'warn',
      buttons: [{ label: 'Renunță', value: 'cancel', cancel: true }, { label: 'Ieși fără salvare', value: 'quit', danger: true }, { label: 'Salvează', value: 'save', accent: true }] });
    if (r === 'quit') window.electronFiles.forceClose();
    else if (r === 'save') { await saveProject(); if (!S.dirty) window.electronFiles.forceClose(); }
  });

  // ---------------- refresh ----------------
  ui.refresh = () => {
    renderLayers(); renderPalette(); ui.numbars(); textBar(); shapeBar(); updateEstimate();
    document.title = (S.named ? S.fileName : '<fără titlu>') + (S.dirty ? ' *' : '') + ' - GRBL - BurnCraft Studio ' + ui.VERSION;
    const s = LC.selObjs(); $('stSel').textContent = s.length ? `${s.length} obiect(e) selectat(e)` : '';
  };
  window.addEventListener('resize', LC.resize);
  $('verLabel').innerHTML = '<img src="icon.png" style="width:16px;height:16px;vertical-align:-3px;margin-right:6px;border-radius:3px">BurnCraft Studio v' + ui.VERSION; applyUnits();
  Geo.loadBuiltinFonts(); renderMacros(); applyIcons(); refreshPortSel(); $('btnStart').disabled = true; saveVT();
  document.title = '<fără titlu> - GRBL - BurnCraft Studio';
  LC.resize(); LC.fit(); LC.refresh();
})();
