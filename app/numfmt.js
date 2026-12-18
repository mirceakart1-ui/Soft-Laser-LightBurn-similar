// Câmpuri numerice ușor de citit: numerele de la 1000 în sus apar cu virgulă la mii (3,000), zecimalele rămân cu punct (12.5).
// Când dai clic în câmp, apare numărul simplu (3000) ca să-l poți scrie; codul citește mereu valoarea fără virgule.
'use strict';
(() => {
  const D = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const grp = s => { s = String(s ?? '').trim(); const n = parseFloat(s); if (!isFinite(n) || Math.abs(n) < 1000 || !/^-?\d+(\.\d+)?$/.test(s)) return null;
    const [i, d] = s.split('.'); return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d != null ? '.' + d : ''); };
  const focused = el => document.activeElement === el;
  function show(el) {
    if (focused(el)) return;
    const f = grp(el._raw);
    if (f) { if (el.type !== 'text') el.type = 'text'; D.set.call(el, f); }
    else { if (el.type !== 'number') el.type = 'number'; D.set.call(el, el._raw ?? ''); }
  }
  Object.defineProperty(HTMLInputElement.prototype, 'value', {
    configurable: true, enumerable: D.enumerable,
    get() { return this._nf && !focused(this) ? (this._raw ?? '') : D.get.call(this); },
    set(v) { if (this._nf) { this._raw = v == null ? '' : String(v); if (focused(this)) D.set.call(this, this._raw); else show(this); } else D.set.call(this, v); },
  });
  function manage(el) { if (el._nf || el.type !== 'number') return; el._raw = D.get.call(el); el._nf = true; el.classList.add('nf'); show(el); }
  document.addEventListener('focusin', e => { const el = e.target; if (!el._nf) return; if (el.type !== 'number') { el.type = 'number'; D.set.call(el, el._raw ?? ''); try { el.select(); } catch (x) {} } }, true);
  document.addEventListener('input', e => { const el = e.target; if (el._nf && focused(el)) el._raw = D.get.call(el); }, true);
  document.addEventListener('focusout', e => { const el = e.target; if (!el._nf) return; el._raw = D.get.call(el); setTimeout(() => show(el), 0); }, true);
  const scan = root => { if (root.matches && root.matches('input[type=number]')) manage(root); root.querySelectorAll && root.querySelectorAll('input[type=number]').forEach(manage); };
  scan(document);
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && scan(n)))).observe(document.body, { childList: true, subtree: true });
  LC.numFmt = { grp };
})();
