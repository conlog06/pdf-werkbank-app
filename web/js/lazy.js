/* PDF Werkbank – später laden (ab Version 2.2)
 * Selten gebrauchte Module (Vergleichen, Zitieren, E-Rechnung, Stapel, PDF/A, QR-Codes, Sync-Bibliothek …) werden erst
 * nach dem ersten Bild geladen. So ist die Seite schneller benutzbar, vor allem auf Handys.
 *   WBLazy.later([...])   Dateien vormerken (Reihenfolge bleibt)
 *   WBLazy.load(src)      eine Datei sofort laden (Promise, einmalig)
 *   WBLazy.ready          Promise: alles Vorgemerkte ist geladen; danach Ereignis „wb-lazy“ am window
 */
(function (global) {
  'use strict';
  const done = new Map(); let list = [], resolve; const ready = new Promise(r => { resolve = r; });
  function load(src) {
    if (!done.has(src)) done.set(src, new Promise(res => {
      const s = document.createElement('script'); s.src = src; s.async = false;
      s.onload = () => res(true); s.onerror = () => { console.warn('Nicht geladen:', src); res(false); };
      document.head.appendChild(s);
    }));
    return done.get(src);
  }
  const later = srcs => { list = list.concat(srcs); };
  let started = false;
  function go() {
    if (started) return; started = true;
    Promise.all(list.map(load)).then(() => { resolve(); global.dispatchEvent(new Event('wb-lazy')); });
  }
  // nach dem ersten Bild starten (spätestens nach 1,5 s, falls „load“ auf langsame Dateien wartet)
  const kick = () => requestAnimationFrame(() => setTimeout(go, 0));
  if (document.readyState === 'complete') kick(); else { global.addEventListener('load', kick, { once: true }); setTimeout(go, 1500); }
  global.WBLazy = { load, later, ready };
})(window);
