/* PDF Werkbank – Sprache (ab 2.1). Deutsch ist eingebaut; das englische Wörterbuch (js/i18n-en.js)
 * wird nur geladen, wenn Englisch gewählt ist (2.2: spart Ladezeit).
 *   WBI18n.lang / WBI18n.set('en'|'de') / WBI18n.t(text) */
(function (global) {
  'use strict';
  let lang = 'de';
  try { lang = localStorage.getItem('pdfwb.lang') || (global.WB_CONFIG && WB_CONFIG.lang) || 'de'; } catch (e) { /* egal */ }
  const set = l => { try { localStorage.setItem('pdfwb.lang', l); } catch (e) { /* egal */ } location.reload(); };
  global.WBI18n = { lang: 'de', set, t: s => s };
  // synchron nachladen, damit die Übersetzung vor dem ersten Bild greift
  if (lang === 'en' && document.readyState === 'loading') document.write('<script src="js/i18n-en.js"><\/script>');
})(window);
