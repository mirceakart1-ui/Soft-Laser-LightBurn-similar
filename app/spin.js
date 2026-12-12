// Săgeți sus/jos mereu vizibile pentru câmpurile numerice din bara de sus (stil BurnCraft Studio)
'use strict';
(() => {
  const chev = up => `<svg viewBox="0 0 10 6" width="9" height="6"><path d="${up ? 'M1 5 5 1 9 5' : 'M1 1 5 5 9 1'}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function step(inp, dir, mult) {
    if (inp.disabled || inp.closest('.disabled')) return;
    const st = parseFloat(inp.step) || 1, mn = inp.min !== '' ? parseFloat(inp.min) : -Infinity, mx = inp.max !== '' ? parseFloat(inp.max) : Infinity;
    const dec = ((inp.step || '1').split('.')[1] || '').length;
    let v = parseFloat(inp.value); if (isNaN(v)) v = Math.max(mn, Math.min(mx, 0));
    v = Math.max(mn, Math.min(mx, +(v + dir * st * mult).toFixed(dec + 2)));
    inp.value = String(+v.toFixed(dec));
    inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function enhance(inp) {
    if (inp.parentElement.classList.contains('spin')) return;
    const w = document.createElement('span'); w.className = 'spin'; inp.parentNode.insertBefore(w, inp); w.appendChild(inp);
    const b = document.createElement('span'); b.className = 'spb'; b.innerHTML = `<button tabindex="-1" class="su" title="Crește (Shift = ×10)">${chev(1)}</button><button tabindex="-1" class="sd" title="Scade (Shift = ×10)">${chev(0)}</button>`; w.appendChild(b);
    b.querySelectorAll('button').forEach(bt => {
      const dir = bt.classList.contains('su') ? 1 : -1; let t1 = null, t2 = null;
      const stop = () => { clearTimeout(t1); clearInterval(t2); };
      bt.addEventListener('mousedown', e => { e.preventDefault(); if (e.button) return; const m = e.shiftKey ? 10 : 1; step(inp, dir, m);
        t1 = setTimeout(() => { t2 = setInterval(() => step(inp, dir, m), 60); }, 400); });
      bt.addEventListener('mouseup', stop); bt.addEventListener('mouseleave', stop);
    });
  }
  document.querySelectorAll('#numbar input[type=number]').forEach(enhance);
  LC.ui.enhanceSpin = enhance;
})();
