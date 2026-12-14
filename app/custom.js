// Ce funcții și ce bare se văd: bife în meniul Vizualizare + pioneză la capătul fiecărei bare
'use strict';
(() => {
  const $ = id => document.getElementById(id), ui = LC.ui;
  const BARS = [['toolbar', 'Bara de sus (fișier, editare, aliniere…)'], ['numbar', 'Bara de poziție și text (XPoz, Lățime, Font…)'], ['tools', 'Panoul de unelte din stânga'], ['side', 'Panoul din dreapta (straturi, laser)'], ['palette', 'Paleta de culori de jos'], ['statusbar', 'Bara de stare']];
  let hidden = new Set(LC.store('hiddenFns', [])), hiddenBars = new Set(LC.store('hiddenBars', []));
  const keyOf = b => b.dataset.cmd || b.dataset.tool || b.id;
  const nameOf = k => (ui.HELP[k] && ui.HELP[k][0]) || k;
  const keyHint = k => (ui.HELP[k] && ui.HELP[k][1]) || '';
  // butoanele care se pot ascunde, pe bare (inclusiv cele mutate pe insule plutitoare)
  function buttons(bar) {
    const homeOf = g => g.dataset.g.split('-')[0];
    return [...document.querySelectorAll('.tgroup')].filter(g => homeOf(g) === bar && bar !== 'numbar')
      .map(g => [...g.querySelectorAll(':scope > button')].filter(b => keyOf(b)));
  }
  function apply() {
    document.querySelectorAll('.tgroup > button').forEach(b => b.classList.toggle('fnHidden', hidden.has(keyOf(b))));
    document.querySelectorAll('.tgroup').forEach(g => { const bs = [...g.querySelectorAll(':scope > button')]; g.classList.toggle('fnHidden', bs.length > 0 && bs.every(b => b.classList.contains('fnHidden'))); });
    BARS.forEach(([id]) => { const el = $(id); if (!el) return; el.classList.toggle('barHidden', hiddenBars.has(id)); if (id === 'side') { const v = $('vsplit'); if (v) v.classList.toggle('barHidden', hiddenBars.has(id)); } });
    LC.save('hiddenFns', [...hidden]); LC.save('hiddenBars', [...hiddenBars]);
    setTimeout(() => { LC.resize && LC.resize(); }, 0);
  }
  const chk = on => `<span class="cb${on ? ' on' : ''}">${on ? '<svg viewBox="0 0 12 12" width="10" height="10"><path d="M2 6.5 5 9.2 10 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>' : ''}</span>`;
  function rowsFor(bar) {
    return buttons(bar).map(grp => grp.map(b => { const k = keyOf(b), on = !hidden.has(k);
      return `<div class="cr" data-k="${k}">${chk(on)}<span class="ci2">${icon(b.dataset.ic, 16)}</span><span class="cn">${nameOf(k)}</span><span class="ck">${keyHint(k)}</span></div>`; }).join('')).join('<hr>');
  }
  function wire(root, rerender) {
    if (!root.dataset.wired) { root.dataset.wired = 1; root.addEventListener('click', e => { if (root.id !== 'menuDrop' || root.querySelector('.vm')) e.stopPropagation(); }); }
    root.querySelectorAll('.cr[data-k]').forEach(r => r.onclick = () => { const k = r.dataset.k; hidden.has(k) ? hidden.delete(k) : hidden.add(k); apply(); rerender(); });
    root.querySelectorAll('.cr[data-bar]').forEach(r => r.onclick = () => { const k = r.dataset.bar; hiddenBars.has(k) ? hiddenBars.delete(k) : hiddenBars.add(k); apply(); rerender(); });
    root.querySelectorAll('[data-all]').forEach(b => b.onclick = () => { const bar = b.dataset.all; const ks = buttons(bar).flat().map(keyOf); const allOn = ks.every(k => !hidden.has(k)); ks.forEach(k => allOn ? hidden.add(k) : hidden.delete(k)); apply(); rerender(); });
    const zr = root.querySelector('#vmZoom'); if (zr) zr.oninput = () => { LC.S.zoomSpeed = +zr.value; LC.save('zoomSpeed', LC.S.zoomSpeed); root.querySelector('#vmZoomV').textContent = zr.value; };
    root.querySelectorAll('.cr[data-zinv]').forEach(r => r.onclick = () => { LC.S.zoomInvert = !LC.S.zoomInvert; LC.save('zoomInvert', LC.S.zoomInvert); rerender(); });
    root.querySelectorAll('.cr[data-low]').forEach(r => r.onclick = () => { setLow(!LC.S.lowPower); rerender(); });
    root.querySelectorAll('[data-showall]').forEach(b => b.onclick = () => { hidden.clear(); hiddenBars.clear(); apply(); rerender(); });
  }
  // meniul „Vizualizare” din bara de sus
  ui.renderViewMenu = d => {
    const render = () => {
      d.innerHTML = `<div class="vm"><div class="vmh">Ce se vede pe ecran</div>
        ${BARS.map(([id, n]) => `<div class="cr" data-bar="${id}">${chk(!hiddenBars.has(id))}<span class="cn">${n}</span></div>`).join('')}
        <div class="vmh">Performanță</div>
        <div class="cr" data-low="1">${chk(!!LC.S.lowPower)}<span class="cn">Mod ușor – pentru calculatoare slabe</span><span class="ck">fără animații, desen 1:1</span></div>
        <div class="vmh">Zoom cu rotița</div>
        <div class="cr zr"><span class="cn">Viteză</span><span class="ck">lent</span><input type="range" id="vmZoom" min="1" max="10" step="1" value="${LC.S.zoomSpeed || 5}"><span class="ck">rapid</span><b id="vmZoomV">${LC.S.zoomSpeed || 5}</b></div>
        <div class="cr" data-zinv="1">${chk(!!LC.S.zoomInvert)}<span class="cn">Inversează direcția rotiței</span></div>
        <div class="vmh">Butoanele din bara de sus <button class="lnk" data-all="toolbar">toate / niciunul</button></div><div class="vmcol">${rowsFor('toolbar')}</div>
        <div class="vmh">Uneltele din stânga <button class="lnk" data-all="tools">toate / niciunul</button></div><div class="vmcol">${rowsFor('tools')}</div>
        <div class="vmf"><button data-showall>Arată tot</button><button id="vmReset">Aranjarea inițială</button></div></div>`;
      wire(d, render); $('vmReset').onclick = () => { hidden.clear(); hiddenBars.clear(); apply(); ui.closeMenu(); ui.resetLayout(); };
      d.querySelectorAll('.cr[data-k]').forEach(r => { if (ui.HELP[r.dataset.k]) ui.bindTip(r, r.dataset.k); });
    };
    render();
  };
  // pioneza de la capătul barelor: alegi rapid ce butoane se văd în bara respectivă
  const pop = document.createElement('div'); pop.id = 'custPop'; pop.className = 'hidden'; document.body.appendChild(pop);
  const PIN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3.5h6l-1 5 3.5 3.5h-11L10 8.5z" fill="#e5534b" stroke="#b03a33" stroke-width="1"/><path d="M12 12v8.5" stroke="#cfd6dc" stroke-width="1.8"/></svg>';
  function openPin(bar, btn) {
    const render = () => { pop.innerHTML = `<div class="vmh">Ce butoane se văd aici <button class="lnk" data-all="${bar}">toate / niciunul</button></div><div class="vmcol">${rowsFor(bar)}</div>
      <div class="vmf"><button data-showall>Arată tot</button><button class="lnk" id="pinBarHide">Ascunde toată bara</button></div>`;
      wire(pop, render); $('pinBarHide').onclick = () => { hiddenBars.add(bar); apply(); pop.classList.add('hidden'); LC.toast('Bara e ascunsă – o arăți din meniul Vizualizare'); };
      pop.querySelectorAll('.cr[data-k]').forEach(r => { if (ui.HELP[r.dataset.k]) ui.bindTip(r, r.dataset.k); }); };
    render(); pop.classList.remove('hidden');
    const r = btn.getBoundingClientRect(), pr = pop.getBoundingClientRect();
    pop.style.left = Math.max(4, Math.min(innerWidth - pr.width - 4, bar === 'tools' ? r.right + 6 : r.right - pr.width)) + 'px';
    pop.style.top = Math.max(30, Math.min(innerHeight - pr.height - 4, bar === 'tools' ? r.bottom - pr.height : r.bottom + 4)) + 'px';
  }
  document.addEventListener('mousedown', e => { if (!pop.contains(e.target) && !e.target.closest('.pinBtn')) pop.classList.add('hidden'); });
  ['toolbar', 'tools'].forEach(bar => { const b = document.createElement('button'); b.className = 'pinBtn'; b.innerHTML = PIN; b.tabIndex = -1;
    $(bar).appendChild(b); ui.HELP['pin_' + bar] = ['Alege butoanele', '', 'Bifezi ce butoane vrei să vezi în această bară; restul se ascund, ca să ai ecranul mai aerisit.', ['Le arăți din nou oricând, de aici sau din meniul Vizualizare', 'Butoanele ascunse merg în continuare din meniuri și cu tastele']];
    ui.bindTip(b, 'pin_' + bar); b.onclick = e => { e.stopPropagation(); pop.classList.contains('hidden') ? openPin(bar, b) : pop.classList.add('hidden'); }; });
  const prevReset = ui.resetLayout; ui.resetLayout = () => { hidden.clear(); hiddenBars.clear(); apply(); prevReset(); }; ui.CMD.resetLayout = ui.resetLayout;
  // Mod ușor: rezoluție 1:1, fără animații decorative, previzualizări mai mici
  function setLow(on, silent) { LC.S.lowPower = !!on; LC.save('lowPower', !!on); document.body.classList.toggle('lowPower', !!on); LC.resize(); LC.invalidate && LC.invalidate();
    if (!silent) LC.toast(on ? 'Mod ușor pornit – aplicația folosește mai puțin procesorul' : 'Mod ușor oprit'); }
  ui.setLowPower = setLow;
  const savedLow = LC.store('lowPower', null);
  if (savedLow === null) { const weak = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory && navigator.deviceMemory <= 4);
    if (weak) { setLow(true, true); setTimeout(() => LC.toast('Calculatorul pare mai slab: am pornit „Mod ușor” (îl schimbi din Vizualizare)', 6000), 1500); } }
  else if (savedLow) setLow(true, true);
  LC.S.zoomSpeed = LC.store('zoomSpeed', 5); LC.S.zoomInvert = LC.store('zoomInvert', false);
  apply();
})();
