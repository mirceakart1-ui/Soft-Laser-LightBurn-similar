// Limba interfeței: română (implicit) sau engleză. Traducerea se aplică pe tot ce apare pe ecran:
// texte, butoane, meniuri, tooltip-uri, mesaje, dialoguri și textele desenate pe canvas.
'use strict';
(() => {
  let lang = 'ro'; try { lang = JSON.parse(localStorage.getItem('lasercerc2.lang')) || 'ro'; } catch (e) { }
  window.LC_LANG = lang;
  try { window.electronFiles && window.electronFiles.setLang && window.electronFiles.setLang(lang); } catch (e) { }
  document.documentElement.lang = lang;
  if (lang !== 'en' || typeof LANG_EN === 'undefined') { window.T = s => s; return; }
  const D = Object.assign({ 'Dreptunghi': 'Rectangle', 'Dreptunghi rotunjit': 'Rounded rectangle', 'Triunghi': 'Triangle', 'Poligon': 'Polygon', 'Cerc': 'Circle' }, LANG_EN);
  const map = new Map(Object.entries(D).map(([k, v]) => [k.trim(), v]));
  // bucăți de text compuse (cu numere în ele): înlocuim frazele cunoscute, cele mai lungi întâi
  const keys = [...map.keys()].filter(k => k.length >= 6).sort((a, b) => b.length - a.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const big = new RegExp(keys.map(esc).join('|'), 'g');
  const RO = /[ăâîșțşţĂÂÎȘȚ]/;
  function tr(s) {
    if (!s || typeof s !== 'string') return s;
    const t = s.trim(); if (!t) return s;
    const hit = map.get(t); if (hit !== undefined) return s.replace(t, hit);
    const ms = t.match(/^Strat (\d+)$/); if (ms) return s.replace(t, 'Layer ' + ms[1]);
    if (!RO.test(t) && !/(Selecteaz|Laser|forme|strat|Putere|Viteza|Linie|Umplere|treceri|putere|obiect)/.test(t)) return s;
    return s.replace(big, m => map.get(m) || m);
  }
  window.T = tr;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT']);
  const ATTRS = ['title', 'placeholder', 'aria-label', 'data-why'];
  function fixEl(el) {
    if (el.nodeType !== 1) return;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') { for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const n = tr(v); if (n !== v) el.setAttribute(a, n); } } return; }
    if (SKIP.has(el.tagName)) return;
    if (el.closest && el.closest('#fontDrop, #fontList')) return;
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const n = tr(v); if (n !== v) el.setAttribute(a, n); } }
    // meniurile de sus au litera subliniată separat (<u>F</u>ișier): le traducem întregi
    if (el.classList && el.classList.contains('menu') && el.parentElement && el.parentElement.id === 'menubar') { const n = map.get(el.textContent.trim()); if (n) el.textContent = n; return; }
    for (const c of el.childNodes) { if (c.nodeType === 3) { const n = tr(c.nodeValue); if (n !== c.nodeValue) c.nodeValue = n; } else fixEl(c); }
  }
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') { const n = m.target; if (n.parentElement && !SKIP.has(n.parentElement.tagName)) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } }
      else if (m.type === 'attributes') { const el = m.target, v = el.getAttribute(m.attributeName); if (v) { const n = tr(v); if (n !== v) el.setAttribute(m.attributeName, n); } }
      else m.addedNodes.forEach(n => { if (n.nodeType === 3) { if (n.parentElement && !SKIP.has(n.parentElement.tagName)) { const v = tr(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; } } else fixEl(n); });
    }
  });
  const start = () => { fixEl(document.body); mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); };
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  // titlul ferestrei, dialogurile native și textele desenate pe canvas
  const td = Object.getOwnPropertyDescriptor(Document.prototype, 'title');
  Object.defineProperty(document, 'title', { get() { return td.get.call(this); }, set(v) { td.set.call(this, tr(v)); } });
  const oc = window.confirm, op = window.prompt, oa = window.alert;
  window.confirm = m => oc(tr(m)); window.prompt = (m, d) => op(tr(m), d); window.alert = m => oa(tr(m));
  const ft = CanvasRenderingContext2D.prototype.fillText, st = CanvasRenderingContext2D.prototype.strokeText;
  CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { return ft.call(this, tr(String(s)), ...a); };
  CanvasRenderingContext2D.prototype.strokeText = function (s, ...a) { return st.call(this, tr(String(s)), ...a); };
})();
