(() => {
'use strict';
const PDFJS = window.pdfjsLib;
const PL = window.PDFLib;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const SVGNS = 'http://www.w3.org/2000/svg';
const LH = 1.2;
const A4 = [595.28, 841.89];

/* Schriften: die drei PDF-Standardschriften plus mitgelieferte Google Fonts (fonts/*.ttf, Open Font License),
   die beim Speichern als Teilmenge in die PDF eingebettet werden. bl = Grundlinie bei Zeilenhöhe 1,2 */
const FONTS = {
  Helvetica: { css: 'Helvetica, Arial, "Liberation Sans", sans-serif', bl: 0.947, std: ['Helvetica', 'HelveticaBold'], g: 'Standard' },
  Times: { css: '"Times New Roman", Times, "Liberation Serif", serif', bl: 0.937, std: ['TimesRoman', 'TimesRomanBold'], g: 'Standard' },
  Courier: { css: '"Courier New", Courier, "Liberation Mono", monospace', bl: 0.866, std: ['Courier', 'CourierBold'], g: 'Standard' },
};
[['Roboto', 'Roboto', 0.942, 'Serifenlos'], ['OpenSans', 'Open Sans', 0.988, 'Serifenlos'], ['Inter', 'Inter', 0.964, 'Serifenlos'], ['Montserrat', 'Montserrat', 0.959, 'Serifenlos'], ['Nunito', 'Nunito', 0.929, 'Serifenlos'],
  ['Merriweather', 'Merriweather', 0.955, 'Serif'], ['Lora', 'Lora', 0.966, 'Serif'], ['PlayfairDisplay', 'Playfair Display', 1.015, 'Serif'],
  ['JetBrainsMono', 'JetBrains Mono', 0.96, 'Schreibmaschine'],
  ['Caveat', 'Caveat', 0.93, 'Handschrift'], ['DancingScript', 'Dancing Script', 0.92, 'Handschrift'], ['PatrickHand', 'Patrick Hand', 0.965, 'Handschrift', true], ['PermanentMarker', 'Permanent Marker', 0.996, 'Handschrift', true],
].forEach(([key, label, bl, g, noBold]) => { FONTS[key] = { css: `"WB ${label}", "${label}", ${g === 'Serif' ? 'serif' : g === 'Handschrift' ? 'cursive' : g === 'Schreibmaschine' ? 'monospace' : 'sans-serif'}`, family: 'WB ' + label, label, bl, file: key, noBold: !!noBold, g }; });
const FONT = name => FONTS[name] || FONTS.Helvetica;
const fw = a => (a.bold && !FONT(a.font).noBold ? 700 : 400);
/* eigene Schrift fürs Anzeigen laden, danach neu messen und zeichnen */
const fontLoads = new Map();
function ensureFont(name, bold) {
  const f = FONTS[name]; if (!f || !f.file || !document.fonts) return Promise.resolve(true);
  const k = name + (bold && !f.noBold ? 'b' : '');
  if (!fontLoads.has(k)) fontLoads.set(k, document.fonts.load(`${bold && !f.noBold ? 700 : 400} 16px "${f.family}"`).then(r => r.length > 0).catch(() => false));
  return fontLoads.get(k);
}
async function ensureFontsOf(pages) {
  const need = new Set();
  for (const p of pages) for (const a of p.annots) if (a.t === 'text' && FONT(a.font) && FONT(a.font).file) need.add(a.font + '|' + (a.bold ? 1 : 0));
  if (!need.size) return;
  await Promise.all([...need].map(k => { const [n, b] = k.split('|'); return ensureFont(n, b === '1'); }));
  for (const p of pages) if (p.annots.some(a => a.t === 'text' && FONT(a.font) && FONT(a.font).file)) drawAnnots(p);
}
/* fontkit (zum Einbetten eigener Schriften) erst laden, wenn er gebraucht wird */
let fontkitP = null;
function loadFontkit() {
  if (window.fontkit) return Promise.resolve(window.fontkit);
  if (!fontkitP) fontkitP = new Promise((res, rej) => {
    const urls = ['js/vendor/fontkit.umd.min.js', 'https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js'];
    const next = () => {
      const u = urls.shift(); if (!u) { fontkitP = null; rej(new Error('Schrift-Modul konnte nicht geladen werden (offline?).')); return; }
      const sc = document.createElement('script'); sc.src = u; sc.onload = () => (window.fontkit ? res(window.fontkit) : next()); sc.onerror = () => { sc.remove(); next(); };
      document.head.appendChild(sc);
    };
    next();
  });
  return fontkitP;
}
const fontBytes = new Map();
function fontFile(name, bold) {
  const f = FONT(name), file = `fonts/${f.file}-${bold && !f.noBold ? 'Bold' : 'Regular'}.ttf`;
  if (!fontBytes.has(file)) fontBytes.set(file, fetch(file).then(r => { if (!r.ok) throw new Error('Schrift fehlt: ' + file); return r.arrayBuffer(); }).catch(e => { fontBytes.delete(file); throw e; }));
  return fontBytes.get(file);
}

const ICONS = {
  open: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  add: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9 14h6',
  save: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  zin: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM20 20l-4-4M8 11h6M11 8v6',
  zout: 'M11 4a7 7 0 1 1 0 14a7 7 0 0 1 0-14zM20 20l-4-4M8 11h6',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  search: 'M11 5a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM20 20l-4.5-4.5',
  up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  sidebar: 'M4 5h16v14H4zM9 5v14',
  select: 'M6 3l12 7.5-5.5 1.5-2.5 5.5z',
  text: 'M5 7V5h14v2M12 5v14M9 19h6',
  edittext: 'M3 7V5h11v2M8.5 5v12M6.5 17h4M14 20l6.5-6.5-2-2L12 18v2z',
  objects: 'M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4M9 9l7 3-3 1-1 3z',
  white: 'M4 16l8.5-8.5 5 5L13 17H8zM15 5l2-2 4 4-2 2M9 20h11',
  pen: 'M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16zM14 7l3 3',
  hl: 'M4 20h16M7 16l1.5-5L16 3.5l4 4L12.5 15z',
  rect: 'M4 6h16v12H4z',
  ellipse: 'M12 6c4.4 0 8 2.7 8 6s-3.6 6-8 6-8-2.7-8-6 3.6-6 8-6z',
  line: 'M5 19L19 5',
  arrow: 'M5 19L19 5M10 5h9v9',
  check: 'M5 12.5l4.5 4.5L19 7',
  cross: 'M6 6l12 12M18 6L6 18',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 8.5h.01',
  sign: 'M3 16c3-1 4-9 6-9s-1 9 1 9 3-4 4-4 1 3 3 3 2-1 4-1M3 20.5h18',
  rotl: 'M4.5 13a7.5 7.5 0 1 0 2.2-6.3L4 9M4 4v5h5',
  rotr: 'M19.5 13a7.5 7.5 0 1 1-2.2-6.3L20 9M20 4v5h-5',
  blank: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9 14h6',
  extract: 'M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M13 3l5 5v3M13 3v5h5M15 17h7M19 14l3 3-3 3',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  copy: 'M8 8h11v12H8zM5 16V4h11',
  more: 'M5 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM19 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z',
  stamp: 'M9 4h6l-1 7h4a2 2 0 0 1 2 2v2H4v-2a2 2 0 0 1 2-2h4zM5 19h14',
  note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M8 9h8M8 12h5',
  ul: 'M7 4v7a5 5 0 0 0 10 0V4M5 20h14',
  so: 'M5 12h14M16 6.5C15 5 13.6 4.5 12 4.5c-2.5 0-4 1.3-4 3 0 1.5 1 2.3 3 3M8 17c1 1.6 2.4 2.5 4.3 2.5 2.6 0 4.2-1.4 4.2-3.3 0-.9-.3-1.6-.9-2.2',
  close: 'M6 6l12 12M18 6L6 18',
  front: 'M8 8h12v12H8zM4 16V4h12',
  under: 'M12 3L2 8l10 5 10-5zM2 12.5l10 5 10-5M2 17l10 5 10-5',
  mark: 'M3 6h18v5H3zM3 15h12M3 19h8',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6z',
  eyeoff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  back: 'M4 4h12v12H4zM8 20h12V8',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6zM12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1',
  comment: 'M4 5h16v11H9l-5 4z',
  paste: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4',
  dup: 'M9 9h11v11H9zM5 15V4h11M14.5 12v5M12 14.5h5',
  calc: 'M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14h.01M12 14h.01M15 14h.01M9 17h.01M12 17h.01M15 17h.01',
  eraser: 'M8 20h12M5.5 14.5l9-9a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 18H8.5l-3-3a.7.7 0 0 1 0-.5zM9 11l5 5',
  redact: 'M4 6h16v5H4zM4 15h9M4 19h12',
  measure: 'M3 15l12-12 6 6-12 12zM7 11l2 2M10 8l2 2M13 5l2 2',
  book: 'M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1zM20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z',
  library: 'M4 4h4v16H4zM10 4h4v16h-4zM16.5 4.5l3.8 1-3.9 14.5-3.8-1z',
  laser: 'M4 20l8.5-8.5M14.5 9.5a2 2 0 1 0 0-.01M14.5 3v2M20.5 9.5h-2M18.7 5.3l-1.4 1.4M18.7 13.7l-1.4-1.4M10.3 5.3l1.4 1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  pages: 'M7 3h10v7H7zM7 14h10v7H7z',
  bookmark: 'M7 3h10v18l-5-4-5 4z',
  pencil: 'M4 20l3-1 12-12-2-2L5 17zM15 5l2-2 2 2-2 2',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z',
  restart: 'M4 12a8 8 0 1 0 2.4-5.7L4 9M4 4v5h5', send: 'M4 12l16-8-6 16-2.4-6.6z',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .7-2 1.5-2.6A6 6 0 0 0 12 3z',
  cards: 'M8 4h12v12H8zM4 8v12h12', quiz: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01',
  checks: 'M4 7l2 2 4-4M4 17l2 2 4-4M13 7h7M13 17h7', translate: 'M4 5h8M8 3v2M5.5 5c.5 3 2.5 5.5 5.5 7M11 5c-.5 3-3 6.5-6.5 8M13 21l4-10 4 10M14.5 17.5h5',
  hand: 'M3 17c2.5-3 4-9 6-9s-1 9 1.5 9 3-5 5-5 1 3 3 3 2-1 2.5-1.5',
  sliders: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  aleft: 'M4 6h16M4 10h10M4 14h16M4 18h10', acenter: 'M4 6h16M7 10h10M4 14h16M7 18h10', aright: 'M4 6h16M10 10h10M4 14h16M10 18h10',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6', play: 'M8 5l11 7-11 7z', pause: 'M8 5v14M16 5v14',
  cards: 'M7 4h11a2 2 0 0 1 2 2v9M4 8h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM7 13h5M7 16h3', tasks: 'M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9',
  split: 'M3 5h18v14H3zM12 5v14', sig: 'M4 17c3-1 4-7 6-7s1 6 3 6 2-3 4-3 2 2 3 2M4 21h16', warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  convert: 'M4 7h12l-3-3M20 17H8l3 3', template: 'M5 3h14v18H5zM8 7h8M8 11h8M8 15h5', toc: 'M4 6h2M9 6h11M4 12h2M11 12h9M4 18h2M11 18h9', hf: 'M4 3h16v18H4zM4 7h16M4 17h16',
  quote: 'M7 7h4v4c0 3-1.5 5-4 6M15 7h4v4c0 3-1.5 5-4 6', exam: 'M6 3h9l4 4v14H6zM9 9h6M9 13h6M9 17h3M15 3v4h4', mindmap: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 5h4v3H4zM16 5h4v3h-4zM4 16h4v3H4zM16 16h4v3h-4zM8 7l2 3M16 7l-2 3M8 17l2-3M16 17l-2-3',
  chart: 'M4 20h16M7 16v-5M12 16V7M17 16v-8', sigma: 'M18 5H6l6 7-6 7h12', receipt: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h3', mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5', archive: 'M3 4h18v4H3zM5 8v12h14V8M10 12h4', access: 'M12 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM5 9l7 1.5L19 9M12 10.5V15l-3 5M12 15l3 5', xml: 'M6 3h9l4 4v14H6zM10 12l-2 2 2 2M14 12l2 2-2 2M15 3v4h4', timer: 'M12 7a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 10v4l2 2M9 3h6',
  calendar: 'M4 5h16v15H4zM4 9h16M8 3v4M16 3v4', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 9h10M7 12h10M7 15h6',
  compress: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', compare: 'M4 4h7v16H4zM13 4h7v16h-7zM6.5 8h2M15.5 8h2M6.5 12h2M15.5 12h2',
  field: 'M3 7h18v10H3zM7 10v4M6 10h2M6 14h2', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2M18 14h2',
  cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z', users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2 .7 3 2.8 3 6',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', insert: 'M12 5v14M5 12h14', chev: 'M9 6l6 6-6 6',
  lsolid: 'M3 12h18', ldash: 'M3 12h4M10 12h4M17 12h4', ldot: 'M4 12h.01M8 12h.01M12 12h.01M16 12h.01M20 12h.01',
};

const TOOL_NAMES = { laser: 'Laserpointer', mark: 'Textmarkierung', select: 'Auswählen', objects: 'Inhalte', text: 'Text', edittext: 'Text ändern', pen: 'Stift', eraser: 'Radierer', hl: 'Markieren', ul: 'Unterstreichen', so: 'Durchstreichen', rect: 'Rechteck', ellipse: 'Ellipse', line: 'Linie', arrow: 'Pfeil', measure: 'Messen', white: 'Abdecken', redact: 'Schwärzen', check: 'Haken', cross: 'Kreuz', img: 'Bild', graph: 'Live-Graph', table: 'Tabelle', field: 'Formularfeld', stamp: 'Stempel', note: 'Notiz', wm: 'Wasserzeichen' };
const PROPS_OF = { multi: ['color'], mark: ['color', 'opacity'], text: ['color', 'font', 'align'], pen: ['penkind', 'color', 'stroke', 'opacity'], eraser: ['esize'], hl: ['color', 'opacity'], ul: ['color'], so: ['color'], rect: ['color', 'stroke', 'fill', 'dash'], ellipse: ['color', 'stroke', 'fill', 'dash'], line: ['color', 'stroke', 'dash'], arrow: ['color', 'stroke', 'dash'], measure: ['color', 'scale'], check: ['color', 'stroke'], cross: ['color', 'stroke'], white: [], redact: [], img: [], graph: [], table: ['color'], field: [], stamp: ['color', 'stamp'], note: ['color'], wm: ['color', 'opacity'] };
const DRAW_TOOLS = new Set(['laser', 'pen', 'eraser', 'hl', 'ul', 'so', 'rect', 'ellipse', 'line', 'arrow', 'measure', 'white', 'redact', 'check', 'cross', 'objects']);
const SNAP_TOOLS = new Set(['hl', 'ul', 'so']);
const KEYS = { j: 'laser', v: 'select', m: 'objects', t: 'text', e: 'edittext', p: 'pen', g: 'eraser', h: 'hl', n: 'ul', d: 'so', r: 'rect', o: 'ellipse', l: 'line', a: 'arrow', q: 'measure', w: 'white', b: 'redact', k: 'check', x: 'cross', s: 'stamp', c: 'note' };
const STAMPS = [['GENEHMIGT', '#1e8a4c'], ['ERLEDIGT', '#1e8a4c'], ['BEZAHLT', '#1e8a4c'], ['ENTWURF', '#1f4fd8'], ['KOPIE', '#1f4fd8'], ['VERTRAULICH', '#d0342c'], ['ABGELEHNT', '#d0342c'], ['DRINGEND', '#e07b00'], ['{datum}', '#1b2130']];
const COARSE = matchMedia('(pointer: coarse)').matches || matchMedia('(any-pointer: coarse)').matches;
/* Stiftarten: jede Art merkt sich eigene Stärke, Deckkraft und Farbe */
const PEN_KINDS = {
  fount: { sw: 2, op: 100, color: '#1b2a6b' },
  ball: { sw: 1.25, op: 100, color: '#1f4fd8' },
  marker: { sw: 12, op: 40, color: '#ffd400' },
};
const today = () => new Date().toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
const SWATCHES = ['#1b2130', '#1f4fd8', '#d0342c', '#1e8a4c', '#e07b00', '#7a3fd0', '#ffd400', '#ffffff'];
const HINTS = {
  select: 'Element anklicken zum Verschieben · Ecke ziehen zum Skalieren · Doppelklick auf Text zum Bearbeiten',
  edittext: 'Auf vorhandenen Text klicken und direkt in der PDF ändern · leer lassen entfernt die Zeile',
  objects: 'Element der PDF antippen oder Rahmen aufziehen, dann ziehen zum Verschieben · Doppelklick auf Text bearbeitet ihn',
  white: 'Bereich aufziehen, um Inhalte mit Weiß abzudecken',
  text: '', img: 'Bild ausgewählt · Ecke ziehen zum Skalieren',
  hl: 'Auf eine Textzeile tippen oder einen Bereich aufziehen',
  ul: 'Auf eine Textzeile tippen oder eine Linie ziehen',
  so: 'Auf eine Textzeile tippen oder eine Linie ziehen',
  note: 'Auf die Seite tippen, um eine Notiz anzuheften · wird als echter PDF-Kommentar gespeichert',
  stamp: 'Stempel wählen und auf die Seite tippen',
  eraser: 'Über eigene Striche und Elemente wischen, um sie zu löschen',
  redact: 'Bereich aufziehen: Text und Grafik darunter werden dauerhaft aus der PDF entfernt',
  measure: 'Linie ziehen, um die Strecke in mm zu messen · Umschalt rastet auf 45° ein',
  pen: 'Strich am Ende kurz halten: wird zu gerader Linie, Rechteck oder Ellipse',
};
const TOUCH_HINT = 'Zwei Finger scrollen und zoomen · zwei Finger tippen = rückgängig';
if (COARSE) for (const k of ['pen', 'eraser', 'rect', 'ellipse', 'line', 'arrow', 'measure', 'white', 'redact', 'check', 'cross', 'objects']) HINTS[k] = (HINTS[k] ? HINTS[k] + ' · ' : '') + TOUCH_HINT;

const TP = {
  text: { color: '#1b2130', size: 12, font: 'Helvetica', bold: false, bg: '', align: 'left' },
  pen: { kind: 'fount', color: '#1b2a6b', sw: 2, op: 100, shapes: true },
  eraser: { size: 12 },
  measure: { color: '#d0342c', sw: 1, scale: 1, unit: 'mm' },
  hl: { color: '#ffd400', op: 40 },
  rect: { color: '#d0342c', sw: 2, fill: '', dash: '' }, ellipse: { color: '#d0342c', sw: 2, fill: '', dash: '' },
  line: { color: '#1b2130', sw: 2, dash: '' }, arrow: { color: '#d0342c', sw: 2, dash: '' },
  check: { color: '#1b2130', sw: 2 }, cross: { color: '#1b2130', sw: 2 },
  ul: { color: '#1f4fd8' }, so: { color: '#d0342c' },
  stamp: { color: '#1e8a4c', text: 'GENEHMIGT' }, note: { color: '#ffd400' },
};

const S = {
  decrypted: new Set(),
  sources: new Map(), proxies: new Map(), images: new Map(), textCache: new Map(),
  pages: [], zoom: 1, tool: 'select', sel: null, cur: 0, selPages: new Set(),
  docName: 'Beispiel-Dokument.pdf', sample: true, dirty: false,
  hist: [], fut: [], clip: null, find: null, editing: null, busy: false, blankSrc: null, propEdit: false,
  libDocs: new Map(), analysis: new Map(), derived: new Map(), csel: null, hover: null, cedit: null,
  meta: { title: '', author: '', subject: '', keywords: '' }, touchDrag: false,
  pencil: { seen: false, only: false }, forms: new Map(), formVals: {}, formTouched: new Set(), bookmarks: [], paperSrc: new Map(),
  sideTab: 'pages', reading: false, night: false, msel: null, prefs: null,
  recs: [], audio: new Map(), cards: [], player: null,
  cite: null, exams: [], receipts: [], einv: null,
};
/* Einheiten fürs Messen: Faktor von PDF-Punkt (1/72 Zoll) */
const UNITS = { mm: [25.4 / 72, 'mm', 'Millimeter'], cm: [2.54 / 72, 'cm', 'Zentimeter'], m: [0.0254 / 72, 'm', 'Meter'], in: [1 / 72, 'in', 'Zoll'], ft: [1 / 864, 'ft', 'Fuß'], pt: [1, 'pt', 'Punkt'] };
const PREF_DEFAULTS = { author: '', unit: 'mm', decimals: 1, scale: 1, exportMarks: 'annots', askComment: false, snap: true, showMarks: true, hlColor: '#ffd400', ulColor: '#1f4fd8', soColor: '#d0342c' };
const ENG = PL && window.createContentEngine ? window.createContentEngine(PL) : null;
const els = new Map(), tels = new Map();
let uidN = 1;
// Kennungen je Sitzung eindeutig (gemeinsames Bearbeiten: zwei Geräte dürfen nie dieselbe ID vergeben)
const UIDTAG = Math.random().toString(36).slice(2, 6);
const uid = (p = 'a') => p + UIDTAG + (uidN++).toString(36);

const pagesEl = $('#pages'), viewer = $('#viewer'), thumbsEl = $('#thumbs'), work = $('#work'), propbar = $('#propbar');

/* ---------- Hilfsfunktionen ---------- */
const r2 = n => Math.round(n * 100) / 100;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const pageById = id => S.pages.find(p => p.id === id);
const hasCE = p => !!(p && p.ce && ((p.ce.del && p.ce.del.length) || (p.ce.rep && Object.keys(p.ce.rep).length) || (p.ce.tf && Object.keys(p.ce.tf).length) || (p.ce.red && p.ce.red.length) || (p.ce.dup && p.ce.dup.length) || (p.ce.zf && p.ce.zf.length) || (p.ce.zb && p.ce.zb.length)));
function ceKey(p) {
  if (!hasCE(p)) return '';
  const s = JSON.stringify(p.ce); let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36) + '.' + s.length;
}
const pkey = p => p.src + ':' + p.idx + (hasCE(p) ? '#' + ceKey(p) : '');
const proxyOf = p => {
  if (hasCE(p)) { const d = S.derived.get(pkey(p)); if (d) return d.page; }
  return S.proxies.get(p.src + ':' + p.idx);
};
const rotOf = p => ((p.baseRot + p.rot) % 360 + 360) % 360;
const dims = p => (p.rot % 180 ? [p.h0, p.w0] : [p.w0, p.h0]);
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* nicht verfügbar */ } };
S.prefs = (() => { try { return { ...PREF_DEFAULTS, ...JSON.parse(lsGet('pdfwb.prefs') || '{}') }; } catch (e) { return { ...PREF_DEFAULTS }; } })();
const savePrefs = () => lsSet('pdfwb.prefs', JSON.stringify(S.prefs));
/* Hell, dunkel oder wie das System (gilt für Editor und Bibliothek) */
function setTheme(v) {
  if (v === 'light' || v === 'dark') { document.documentElement.dataset.theme = v; lsSet('pdfwb.theme', v); }
  else { delete document.documentElement.dataset.theme; try { localStorage.removeItem('pdfwb.theme'); } catch (e) { /* egal */ } }
}
setTheme(lsGet('pdfwb.theme'));
TP.measure.unit = S.prefs.unit; TP.measure.scale = S.prefs.scale;
TP.hl.color = S.prefs.hlColor; TP.ul.color = S.prefs.ulColor; TP.so.color = S.prefs.soColor;
/* Länge in PDF-Punkt in der gewählten Einheit, deutsch formatiert */
function fmtLen(pt, unit, scale = 1, dec = S.prefs.decimals) {
  const u = UNITS[unit] || UNITS.mm, v = pt * u[0] * scale;
  return v.toFixed(dec).replace('.', ',') + ' ' + u[1];
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const icon = name => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name] || ''}"/></svg>`;
function hex2rgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
  const n = m ? parseInt(m[1], 16) : 0;
  return PL.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3200); }
function setMsg(msg, spin) { $('#stMsg').innerHTML = (spin ? '<span class="spin"></span>' : '') + esc(msg || ''); }
function busy(on, msg) { S.busy = on; $('#btnSave').disabled = on; setMsg(on ? msg : '', on); document.body.style.cursor = on ? 'progress' : ''; }

const mctx = document.createElement('canvas').getContext('2d');
function measure(str, a) { mctx.font = `${fw(a)} ${a.size}px ${FONT(a.font).css}`; return mctx.measureText(str).width; }
function textWidth(a) { return Math.max(4, ...a.text.split('\n').map(l => measure(l || ' ', a))); }
/* Textausrichtung: linker Rand je Zeile innerhalb der Textbox */
function lineX(a, ln, W) {
  if (!a.align || a.align === 'left') return a.x;
  const w = measure(ln || ' ', a);
  W = W == null ? textWidth(a) : W;
  return a.x + (a.align === 'center' ? (W - w) / 2 : W - w);
}
/* Linienstil und Füllung für Formen */
const dashOf = a => (a.dash === 'dash' ? [a.sw * 3, a.sw * 2] : a.dash === 'dot' ? [0.01, a.sw * 2] : null);
const FILL_OP = { soft: 0.22, solid: 1 };
const NOTE = 20;
function stampGeom(a) {
  const tw = measure(a.text, { bold: true, size: a.size, font: 'Helvetica' });
  const pad = a.size * 0.65;
  return { w: tw + 2 * pad, h: a.size * 1.75, pad, base: a.size * 1.75 / 2 + a.size * 0.36, sw: Math.max(1, a.size * 0.12) };
}

/* ---------- Geometrie der Elemente ---------- */
function bbox(a) {
  switch (a.t) {
    case 'pen': {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const [x, y] of a.pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      return { x: x0, y: y0, w: Math.max(x1 - x0, 1), h: Math.max(y1 - y0, 1) };
    }
    case 'line': case 'arrow':
      return { x: Math.min(a.x1, a.x2), y: Math.min(a.y1, a.y2), w: Math.max(Math.abs(a.x2 - a.x1), 1), h: Math.max(Math.abs(a.y2 - a.y1), 1) };
    case 'measure': {
      const m = 9;
      return { x: Math.min(a.x1, a.x2) - m, y: Math.min(a.y1, a.y2) - m, w: Math.abs(a.x2 - a.x1) + 2 * m, h: Math.abs(a.y2 - a.y1) + 2 * m };
    }
    case 'text': return { x: a.x, y: a.y, w: textWidth(a), h: a.text.split('\n').length * LH * a.size };
    case 'check': case 'cross': return { x: a.x, y: a.y, w: a.s, h: a.s };
    case 'mark': {
      const x = Math.min(...a.rects.map(r => r.x)), y = Math.min(...a.rects.map(r => r.y));
      return { x, y, w: Math.max(...a.rects.map(r => r.x + r.w)) - x, h: Math.max(...a.rects.map(r => r.y + r.h)) - y };
    }
    case 'stamp': { const g = stampGeom(a); return { x: a.x, y: a.y, w: g.w, h: g.h }; }
    case 'note': return { x: a.x, y: a.y, w: NOTE, h: NOTE };
    case 'wm': {
      const w = measure(a.text, { bold: true, size: a.size, font: 'Helvetica' }), h = a.size * 0.75;
      const c = Math.cos(a.ang * Math.PI / 180), s = Math.sin(a.ang * Math.PI / 180);
      const bw = Math.abs(w * c) + Math.abs(h * s), bh = Math.abs(w * s) + Math.abs(h * c);
      return { x: a.x - bw / 2, y: a.y - bh / 2, w: bw, h: bh };
    }
    default: return { x: a.x, y: a.y, w: a.w, h: a.h };
  }
}
function segs(a) {
  const { x, y, w, h } = a;
  switch (a.t) {
    case 'pen': {
      if (a.pts.length === 1) return [['M', a.pts[0][0], a.pts[0][1]], ['L', a.pts[0][0] + 0.01, a.pts[0][1]]];
      return a.pts.map((p, i) => [i ? 'L' : 'M', p[0], p[1]]);
    }
    case 'rect': case 'hl': case 'white': case 'redact':
      return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
    case 'measure': {
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1), nx = -Math.sin(ang) * 5, ny = Math.cos(ang) * 5;
      return [['M', a.x1, a.y1], ['L', a.x2, a.y2], ['M', a.x1 - nx, a.y1 - ny], ['L', a.x1 + nx, a.y1 + ny], ['M', a.x2 - nx, a.y2 - ny], ['L', a.x2 + nx, a.y2 + ny]];
    }
    case 'ellipse': {
      const k = 0.5523, rx = w / 2, ry = h / 2, cx = x + rx, cy = y + ry;
      return [['M', cx + rx, cy], ['C', cx + rx, cy + k * ry, cx + k * rx, cy + ry, cx, cy + ry], ['C', cx - k * rx, cy + ry, cx - rx, cy + k * ry, cx - rx, cy],
        ['C', cx - rx, cy - k * ry, cx - k * rx, cy - ry, cx, cy - ry], ['C', cx + k * rx, cy - ry, cx + rx, cy - k * ry, cx + rx, cy], ['Z']];
    }
    case 'line': return [['M', a.x1, a.y1], ['L', a.x2, a.y2]];
    case 'arrow': {
      const ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1), L = Math.max(9, a.sw * 4.5);
      const h1 = [a.x2 - L * Math.cos(ang - 0.45), a.y2 - L * Math.sin(ang - 0.45)];
      const h2 = [a.x2 - L * Math.cos(ang + 0.45), a.y2 - L * Math.sin(ang + 0.45)];
      return [['M', a.x1, a.y1], ['L', a.x2, a.y2], ['M', h1[0], h1[1]], ['L', a.x2, a.y2], ['L', h2[0], h2[1]]];
    }
    case 'check': { const s = a.s; return [['M', x + 0.15 * s, y + 0.55 * s], ['L', x + 0.4 * s, y + 0.8 * s], ['L', x + 0.85 * s, y + 0.2 * s]]; }
    case 'cross': { const s = a.s; return [['M', x + 0.2 * s, y + 0.2 * s], ['L', x + 0.8 * s, y + 0.8 * s], ['M', x + 0.8 * s, y + 0.2 * s], ['L', x + 0.2 * s, y + 0.8 * s]]; }
  }
  return [];
}
function dOf(sg, map) {
  return sg.map(s => {
    if (s[0] === 'Z') return 'Z';
    const out = [s[0]];
    for (let i = 1; i < s.length; i += 2) { const pt = map ? map(s[i], s[i + 1]) : [s[i], s[i + 1]]; out.push(r2(pt[0]), r2(pt[1])); }
    return out.join(' ');
  }).join(' ');
}
/* Füller: Umriss aus Mittellinie und Druck (0–1) je Punkt, als geschlossene Fläche */
function penOutline(a) {
  const n = a.pts.length, pr = q => (q[2] == null ? 0.5 : q[2]);
  const P = n > 2 ? a.pts.map((q, i) => (i === 0 || i === n - 1 ? q : [(a.pts[i - 1][0] + 2 * q[0] + a.pts[i + 1][0]) / 4, (a.pts[i - 1][1] + 2 * q[1] + a.pts[i + 1][1]) / 4, (pr(a.pts[i - 1]) + 2 * pr(q) + pr(a.pts[i + 1])) / 4])) : a.pts;
  const rad = P.map(q => Math.max(0.15, a.sw * (0.28 + 1.05 * pr(q)) / 2));
  if (n === 1 || (n === 2 && Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) < 0.3)) {
    const [cx, cy] = P[0], r = rad[0], k = 0.5523 * r;
    return [['M', cx + r, cy], ['C', cx + r, cy + k, cx + k, cy + r, cx, cy + r], ['C', cx - k, cy + r, cx - r, cy + k, cx - r, cy], ['C', cx - r, cy - k, cx - k, cy - r, cx, cy - r], ['C', cx + k, cy - r, cx + r, cy - k, cx + r, cy], ['Z']];
  }
  const L = [], R = [];
  let nxp = 0, nyp = 1;
  for (let i = 0; i < n; i++) {
    const a0 = P[Math.max(0, i - 1)], a1 = P[Math.min(n - 1, i + 1)];
    let dx = a1[0] - a0[0], dy = a1[1] - a0[1];
    const l = Math.hypot(dx, dy);
    if (l > 1e-6) { dx /= l; dy /= l; nxp = -dy; nyp = dx; }
    L.push([P[i][0] + nxp * rad[i], P[i][1] + nyp * rad[i]]);
    R.push([P[i][0] - nxp * rad[i], P[i][1] - nyp * rad[i]]);
  }
  const cap = (c, r, from) => {
    const out = [];
    for (let k = 1; k < 6; k++) { const t = from - Math.PI * k / 6; out.push(['L', c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]); }
    return out;
  };
  const angOf = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
  const end = P[n - 1], start = P[0];
  return [['M', L[0][0], L[0][1]], ...L.slice(1).map(q => ['L', q[0], q[1]]),
    ...cap(end, rad[n - 1], angOf(end, L[n - 1])),
    ...R.slice().reverse().map(q => ['L', q[0], q[1]]),
    ...cap(start, rad[0], angOf(start, R[0])), ['Z']];
}
const penKind = a => a.kind || 'ball';
/* Textmarkierung: je Zeile ein Rechteck; Unter- und Durchstreichen als Linie (bei gedrehter Seite senkrecht) */
function markSegs(a) {
  return a.rects.map(r => {
    const rect = [['M', r.x, r.y], ['L', r.x + r.w, r.y], ['L', r.x + r.w, r.y + r.h], ['L', r.x, r.y + r.h], ['Z']];
    if (a.kind === 'hl') return ['fill', rect];
    const v = !!a.vert, size = v ? r.w : r.h, w = Math.max(0.8, size * 0.075);
    const f = a.kind === 'ul' ? 0.9 : 0.55;
    if (!v) { const y = r.y + r.h * f; return ['line', { d: [['M', r.x, y], ['L', r.x + r.w, y]], w }]; }
    const x = r.x + r.w * (1 - f);
    return ['line', { d: [['M', x, r.y], ['L', x, r.y + r.h]], w }];
  });
}
function measureLabel(a) {
  return fmtLen(Math.hypot(a.x2 - a.x1, a.y2 - a.y1), a.unit || S.prefs.unit, a.scale || 1, a.dec != null ? a.dec : S.prefs.decimals);
}
function measureGeom(a) {
  let ang = Math.atan2(a.y2 - a.y1, a.x2 - a.x1) * 180 / Math.PI;
  if (ang > 90) ang -= 180; else if (ang < -90) ang += 180;
  const label = measureLabel(a), size = 8, w = measure(label, { bold: false, size, font: 'Helvetica' });
  return { ang, label, size, w, mx: (a.x1 + a.x2) / 2, my: (a.y1 + a.y2) / 2 };
}
function annotSVG(a) {
  const c = a.color;
  switch (a.t) {
    case 'pen': {
      const k = penKind(a);
      if (k === 'fount') return `<path d="${dOf(penOutline(a))}" fill="${c}" fill-opacity="${a.op / 100}"/>`;
      return `<path d="${dOf(segs(a))}" fill="none" stroke="${c}" stroke-width="${a.sw}" stroke-linecap="round" stroke-linejoin="round" ${k === 'marker' ? `stroke-opacity="${a.op / 100}"` : `opacity="${a.op / 100}"`}/>`;
    }
    case 'measure': {
      const g = measureGeom(a);
      return `<g><path d="${dOf(segs(a))}" fill="none" stroke="${c}" stroke-width="${a.sw}" stroke-linecap="round"/>` +
        `<g transform="translate(${r2(g.mx)} ${r2(g.my)}) rotate(${r2(g.ang)})"><rect x="${r2(-g.w / 2 - 2)}" y="${-g.size - 4}" width="${r2(g.w + 4)}" height="${g.size + 3}" rx="1.5" fill="#ffffff" fill-opacity="0.85"/>` +
        `<text x="0" y="-4" text-anchor="middle" font-family='${FONTS.Helvetica.css}' font-size="${g.size}" fill="${c}">${esc(g.label)}</text></g></g>`;
    }
    case 'redact': return `<path d="${dOf(segs(a))}" fill="#000000"/>`;
    case 'mark': return markSegs(a).map(([k, q]) => k === 'fill'
      ? `<path d="${dOf(q)}" fill="${c}" fill-opacity="${(a.op || 40) / 100}"/>`
      : `<path d="${dOf(q.d)}" fill="none" stroke="${c}" stroke-width="${r2(q.w)}" stroke-linecap="butt"/>`).join('');
    case 'hl': return `<path d="${dOf(segs(a))}" fill="${c}" fill-opacity="${a.op / 100}"/>`;
    case 'white': return `<path d="${dOf(segs(a))}" fill="#ffffff"/>`;
    case 'rect': case 'ellipse': {
      const da = dashOf(a), fo = FILL_OP[a.fill];
      return `<path d="${dOf(segs(a))}" fill="${fo ? c : 'none'}"${fo ? ` fill-opacity="${fo}"` : ''} stroke="${c}" stroke-width="${a.sw}"${da ? ` stroke-dasharray="${da.map(r2).join(' ')}"${a.dash === 'dot' ? ' stroke-linecap="round"' : ''}` : ''}/>`;
    }
    case 'line': case 'arrow': {
      const da = dashOf(a);
      if (da && a.t === 'arrow') { const sg = segs(a); return `<path d="${dOf(sg.slice(0, 2))}" fill="none" stroke="${c}" stroke-width="${a.sw}" stroke-linecap="round" stroke-dasharray="${da.map(r2).join(' ')}"/><path d="${dOf(sg.slice(2))}" fill="none" stroke="${c}" stroke-width="${a.sw}" stroke-linecap="round" stroke-linejoin="round"/>`; }
      return `<path d="${dOf(segs(a))}" fill="none" stroke="${c}" stroke-width="${a.sw}" stroke-linecap="round" stroke-linejoin="round"${da ? ` stroke-dasharray="${da.map(r2).join(' ')}"` : ''}/>`;
    }
    case 'check': case 'cross':
      return `<path d="${dOf(segs(a))}" fill="none" stroke="${c}" stroke-width="${a.sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
    case 'text': {
      const f = FONT(a.font);
      const lines = a.text.split('\n'), W = a.align && a.align !== 'left' ? textWidth(a) : 0;
      const bgr = a.bg ? (() => { const b = bbox(a), pd = a.size * 0.18; return `<rect x="${r2(b.x - pd)}" y="${r2(b.y - pd * 0.4)}" width="${r2(b.w + 2 * pd)}" height="${r2(b.h + pd * 0.8)}" fill="${a.bg}"/>`; })() : '';
      return bgr + `<text font-family='${f.css}' font-size="${a.size}" font-weight="${fw(a)}" fill="${c}" xml:space="preserve">` +
        lines.map((ln, i) => `<tspan x="${r2(lineX(a, ln, W))}" y="${r2(a.y + f.bl * a.size + i * LH * a.size)}">${esc(ln) || ' '}</tspan>`).join('') + '</text>';
    }
    case 'stamp': {
      const g = stampGeom(a);
      return `<g><rect x="${r2(a.x + g.sw / 2)}" y="${r2(a.y + g.sw / 2)}" width="${r2(g.w - g.sw)}" height="${r2(g.h - g.sw)}" rx="${r2(a.size * 0.22)}" fill="${c}" fill-opacity="0.07" stroke="${c}" stroke-width="${r2(g.sw)}"/>` +
        `<text x="${r2(a.x + g.pad)}" y="${r2(a.y + g.base)}" font-family='${FONTS.Helvetica.css}' font-size="${a.size}" font-weight="700" fill="${c}">${esc(a.text)}</text></g>`;
    }
    case 'note':
      return `<g><title>${esc(a.text || 'Notiz')}</title><path d="M${r2(a.x)} ${r2(a.y)}h${NOTE}v${NOTE * 0.68}l-${NOTE * 0.32} ${NOTE * 0.32}H${r2(a.x)}z" fill="${c}" stroke="#7a5c00" stroke-width="0.8" stroke-linejoin="round"/>` +
        `<path d="M${r2(a.x + NOTE * 0.22)} ${r2(a.y + NOTE * 0.3)}h${NOTE * 0.56}M${r2(a.x + NOTE * 0.22)} ${r2(a.y + NOTE * 0.5)}h${NOTE * 0.4}" stroke="#7a5c00" stroke-width="1" stroke-linecap="round"/></g>`;
    case 'wm':
      return `<text x="${r2(a.x)}" y="${r2(a.y + a.size * 0.35)}" text-anchor="middle" transform="rotate(${-a.ang} ${r2(a.x)} ${r2(a.y)})" font-family='${FONTS.Helvetica.css}' font-size="${a.size}" font-weight="700" fill="${c}" fill-opacity="${a.op / 100}">${esc(a.text)}</text>`;
    case 'graph': return graphSVG(a);
    case 'table': return tableSVG(a);
    case 'field': return fieldSVG(a);
    case 'img': {
      const im = S.images.get(a.img);
      return im ? `<image href="${im.url}" x="${r2(a.x)}" y="${r2(a.y)}" width="${r2(a.w)}" height="${r2(a.h)}" preserveAspectRatio="none"/>` : '';
    }
  }
  return '';
}
function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = clamp(t, 0, 1);
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}
function hitsAnnot(a, pt, tol) {
  if (a.t === 'mark') return a.rects.some(r => pt[0] >= r.x - tol && pt[0] <= r.x + r.w + tol && pt[1] >= r.y - tol && pt[1] <= r.y + r.h + tol);
  const b = bbox(a);
  const inBox = pt[0] >= b.x - tol && pt[0] <= b.x + b.w + tol && pt[1] >= b.y - tol && pt[1] <= b.y + b.h + tol;
  if (a.t === 'pen' || a.t === 'line' || a.t === 'arrow' || a.t === 'measure') {
    if (!inBox && a.t !== 'arrow') return false;
    const t = tol + (a.sw || 1) / 2 * (a.t === 'pen' && penKind(a) === 'fount' ? 1.4 : 1);
    let prev = null;
    for (const s of segs(a)) {
      if (s[0] === 'M') prev = [s[1], s[2]];
      else if (s[0] === 'L') { const q = [s[1], s[2]]; if (distSeg(pt, prev, q) <= t) return true; prev = q; }
    }
    return false;
  }
  return inBox;
}
function hitTest(p, pt, type) {
  const tol = (COARSE ? 10 : 4) / S.zoom;
  for (let i = p.annots.length - 1; i >= 0; i--) {
    const a = p.annots[i];
    if (type && a.t !== type) continue;
    if (S.editing && S.editing.a.id === a.id) continue;
    if (hitsAnnot(a, pt, tol)) return a;
  }
  return null;
}
function translated(o, dx, dy) {
  const a = clone(o);
  if (a.pts) a.pts = a.pts.map(([x, y, p]) => (p == null ? [r2(x + dx), r2(y + dy)] : [r2(x + dx), r2(y + dy), p]));
  else if ('x1' in a) { a.x1 += dx; a.x2 += dx; a.y1 += dy; a.y2 += dy; }
  else if (a.rects) a.rects = a.rects.map(r => ({ ...r, x: r.x + dx, y: r.y + dy }));
  else { a.x += dx; a.y += dy; }
  return a;
}
function scaled(o, ob, fx, fy) {
  const a = clone(o);
  const sx = x => ob.x + (x - ob.x) * fx, sy = y => ob.y + (y - ob.y) * fy;
  if (a.pts) { a.pts = a.pts.map(([x, y, p]) => (p == null ? [r2(sx(x)), r2(sy(y))] : [r2(sx(x)), r2(sy(y)), p])); if (a.t === 'pen') a.sw = Math.max(0.25, r2(a.sw * Math.sqrt(fx * fy))); }
  else if ('x1' in a) { a.x1 = sx(a.x1); a.x2 = sx(a.x2); a.y1 = sy(a.y1); a.y2 = sy(a.y2); }
  else if (a.rects) a.rects = a.rects.map(r => ({ x: sx(r.x), y: sy(r.y), w: r.w * fx, h: r.h * fy }));
  else if (a.t === 'text') a.size = Math.max(4, Math.round(a.size * fx * 2) / 2);
  else if (a.t === 'check' || a.t === 'cross') a.s = Math.max(4, a.s * fx);
  else if (a.t === 'stamp' || a.t === 'wm') a.size = Math.max(4, Math.round(a.size * fx * 2) / 2);
  else if (a.t === 'note') { /* feste Größe */ }
  else { a.w = Math.max(2, a.w * fx); a.h = Math.max(2, a.h * fy); }
  return a;
}
function rotAnnot(o, W, H, d) {
  const f = d > 0 ? ([x, y]) => [H - y, x] : ([x, y]) => [y, W - x];
  const a = clone(o);
  if (a.pts) { a.pts = a.pts.map(p => (p[2] == null ? f(p).map(r2) : [...f(p).map(r2), p[2]])); return a; }
  if ('x1' in a) { [a.x1, a.y1] = f([a.x1, a.y1]); [a.x2, a.y2] = f([a.x2, a.y2]); return a; }
  if (a.rects) {
    a.rects = a.rects.map(r => { const p1 = f([r.x, r.y]), p2 = f([r.x + r.w, r.y + r.h]); return { x: Math.min(p1[0], p2[0]), y: Math.min(p1[1], p2[1]), w: Math.abs(p2[0] - p1[0]), h: Math.abs(p2[1] - p1[1]) }; });
    a.vert = !a.vert;
    return a;
  }
  if (['rect', 'hl', 'white', 'ellipse', 'redact'].includes(a.t)) {
    const p1 = f([a.x, a.y]), p2 = f([a.x + a.w, a.y + a.h]);
    a.x = Math.min(p1[0], p2[0]); a.y = Math.min(p1[1], p2[1]); a.w = Math.abs(p2[0] - p1[0]); a.h = Math.abs(p2[1] - p1[1]);
    return a;
  }
  const b = bbox(a), c = [b.x + b.w / 2, b.y + b.h / 2], n = f(c);
  a.x += n[0] - c[0]; a.y += n[1] - c[1];
  return a;
}

/* ---------- Verlauf ---------- */
const snap = () => JSON.stringify(S.pages);
const structKey = pages => pages.map(p => p.id + ':' + p.rot).join('|');
function pushHist() { S.hist.push(snap()); if (S.hist.length > 150) S.hist.shift(); S.fut.length = 0; updateUndo(); }
async function restore(json) {
  const old = structKey(S.pages);
  const oldCE = new Map(S.pages.map(p => [p.id, ceKey(p)]));
  const next = JSON.parse(json);
  S.sel = null; S.csel = null; S.hover = null;
  const need = next.filter(p => hasCE(p) && !S.derived.has(pkey(p)));
  if (need.length) {
    busy(true, 'Seite wird neu aufgebaut …');
    try { await Promise.all(need.map(ensureDerived)); } catch (e) { console.error(e); }
    busy(false);
  }
  S.pages = next;
  S.cur = Math.min(S.cur, S.pages.length - 1);
  if (structKey(S.pages) !== old) buildViewer();
  else S.pages.forEach(p => { if (oldCE.get(p.id) !== ceKey(p)) refreshPage(p); else drawAnnots(p); });
  markDirty(); renderProps(); updateUndo();
  if (S.find) runFind(S.find.q);
}
let restoring = false;
async function undo() { commitEdit(); if (!S.hist.length || restoring) return; restoring = true; S.fut.push(snap()); try { await restore(S.hist.pop()); } finally { restoring = false; } }
async function redo() { commitEdit(); if (!S.fut.length || restoring) return; restoring = true; S.hist.push(snap()); try { await restore(S.fut.pop()); } finally { restoring = false; } }
function updateUndo() { $('#btnUndo').disabled = !S.hist.length; $('#btnRedo').disabled = !S.fut.length; }
function markDirty() { if (REC.mr) recStamp(); if (S.shareSess) mentionScan(); const was = S.dirty; S.dirty = true; updateTitle(); scheduleAutosave(); if (!was && S.file) fileState(); }
function updateTitle() {
  const n = $('#docName');
  n.textContent = S.docName + (S.sample ? ' · Beispiel' : '') + (S.dirty && !S.sample ? ' ●' : '');
  n.title = S.docName;
}

/* ---------- Quellen laden ---------- */
const SIG_NOTED = new Set();
async function addSource(bytes, name, fixedId) {
  const id = fixedId || uid('s');
  if (window.WBSign && !S.renderMode && !SIG_NOTED.has(id) && WBSign.hasSignatures(bytes) && SIG_NOTED.add(id)) setTimeout(() => toast(`„${name}“ ist digital signiert · prüfen unter ⋯ › Datei › Signaturen prüfen`), 900);
  // mit Besitzer-Passwort geschützte PDFs entschlüsseln, sonst lassen sie sich nicht bearbeiten und speichern
  if (window.WBDecrypt && window.WBDecrypt.isEncrypted(bytes)) {
    const r = await window.WBDecrypt.plain(bytes);
    if (r.changed) { bytes = r.bytes; S.decrypted.add(id); setMsg(`„${name}“ war geschützt und wurde zum Bearbeiten entschlüsselt`); }
  }
  const pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  S.sources.set(id, { id, name, bytes, pdf });
  const out = [], n = pdf.numPages;
  // Seiten in Blöcken parallel laden: große PDFs (Hunderte Seiten) öffnen deutlich schneller
  const pgs = new Array(n);
  for (let i0 = 0; i0 < n; i0 += 24) await Promise.all(Array.from({ length: Math.min(24, n - i0) }, (_, k) => pdf.getPage(i0 + k + 1).then(pg => { pgs[i0 + k] = pg; })));
  for (let i = 0; i < n; i++) {
    const pg = pgs[i];
    S.proxies.set(id + ':' + i, pg);
    const vp = pg.getViewport({ scale: 1 });
    out.push({ id: uid('p'), src: id, idx: i, baseRot: pg.rotate || 0, rot: 0, w0: vp.width, h0: vp.height, annots: [] });
  }
  return out;
}
function dropSource(id) {
  const s = S.sources.get(id); if (!s) return;
  try { s.pdf.destroy(); } catch (e) { /* egal */ }
  S.sources.delete(id);
  for (const k of [...S.proxies.keys()]) if (k.startsWith(id + ':')) S.proxies.delete(k);
  for (const k of [...S.textCache.keys()]) if (k.startsWith(id + ':')) S.textCache.delete(k);
  for (const k of [...S.analysis.keys()]) if (k.startsWith(id + ':')) S.analysis.delete(k);
  for (const [k, d] of [...S.derived]) if (k.startsWith(id + ':')) { try { d.pdf.destroy(); } catch (e) { /* egal */ } S.derived.delete(k); }
  for (const k of [...S.forms.keys()]) if (k.startsWith(id + ':')) S.forms.delete(k);
  S.libDocs.delete(id);
}

/* ---------- Inhalte der PDF direkt bearbeiten ---------- */
async function libDocOf(src) {
  if (!S.libDocs.has(src)) S.libDocs.set(src, PL.PDFDocument.load(S.sources.get(src).bytes, { updateMetadata: false }));
  return S.libDocs.get(src);
}
const anPending = new Map();
function analysisOf(p) {
  const k = p.src + ':' + p.idx;
  if (S.analysis.has(k)) { const a = S.analysis.get(k); return a === 'error' ? Promise.reject(new Error('analyse')) : Promise.resolve(a); }
  if (!anPending.has(k)) {
    anPending.set(k, (async () => {
      try {
        if (!ENG) throw new Error('engine');
        const ld = await libDocOf(p.src);
        const an = ENG.analysePage(ld.getPage(p.idx));
        S.analysis.set(k, an); return an;
      } catch (e) { console.warn('Analyse fehlgeschlagen', e); S.analysis.set(k, 'error'); throw e; }
      finally { anPending.delete(k); }
    })());
  }
  return anPending.get(k);
}
async function ensureDerived(p) {
  if (!hasCE(p)) return;
  const k = pkey(p);
  if (S.derived.has(k)) return;
  const ld = await libDocOf(p.src), an = await analysisOf(p);
  const out = await PL.PDFDocument.create();
  const [pg] = await out.copyPages(ld, [p.idx]);
  out.addPage(pg);
  ENG.editPage(out, pg, an, p.ce);
  const bytes = await out.save();
  const pdf = await PDFJS.getDocument({ data: bytes, isEvalSupported: false }).promise;
  S.derived.set(k, { pdf, page: await pdf.getPage(1) });
  if (S.derived.size > 60) {
    const live = new Set(S.pages.map(pkey));
    for (const [dk, d] of S.derived) { if (S.derived.size <= 40) break; if (!live.has(dk)) { try { d.pdf.destroy(); } catch (e) { /* egal */ } S.derived.delete(dk); } }
  }
}
function newCE(p) { const c = p.ce || {}; return { del: [...(c.del || [])], rep: { ...(c.rep || {}) }, tf: { ...(c.tf || {}) }, red: (c.red || []).map(r => r.slice()), dup: (c.dup || []).map(d => ({ id: d.id, back: d.back, items: d.items.map(([i, A]) => [i, A.slice()]) })), zf: [...(c.zf || [])], zb: [...(c.zb || [])] }; }
async function applyCE(p) {
  busy(true, 'Seite wird neu aufgebaut …');
  try { await ensureDerived(p); }
  catch (e) { console.error(e); toast('Diese Seite konnte nicht verändert werden.'); }
  finally { busy(false); }
  refreshPage(p); markDirty(); renderProps();
  if (S.find) runFind(S.find.q);
}
const citemCache = new Map();
function cItems(p) {
  const an = S.analysis.get(p.src + ':' + p.idx);
  if (!an) { analysisOf(p).then(() => drawCUI(p), () => {}); return null; }
  if (an === 'error') return [];
  const k = p.id + '|' + ceKey(p) + '|' + rotOf(p);
  if (citemCache.has(k)) return citemCache.get(k);
  const proxy = proxyOf(p); if (!proxy) return [];
  const del = new Set((p.ce && p.ce.del) || []), rep = (p.ce && p.ce.rep) || {}, tf = (p.ce && p.ce.tf) || {}, red = (p.ce && p.ce.red) || [];
  // durch Schwärzen entfernte Objekte gelten als gelöscht, teilweise geschwärzter Text verliert die Zeichen
  const masked = new Map();
  if (red.length) for (const o of an.objects) {
    if (del.has(o.i)) continue;
    const info = ENG.redactInfo(o, tf[o.i], red);
    if (info === 'all') del.add(o.i);
    else if (info && o.kind === 'text') {
      const chars = Array.from(o.text);
      const t = chars.length === info.length ? chars.map((ch, k) => (info[k] ? ' ' : ch)).join('') : '';
      if (!t.trim()) del.add(o.i); else masked.set(o.i, t);
    }
  }
  const X = (b, i) => ENG.xbox(b, tf[i]);
  const tpt = (m, q) => (m ? [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]] : q);
  const vp = proxy.getViewport({ scale: 1, rotation: rotOf(p) });
  const db = b => {
    const pts = [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].map(q => vp.convertToViewportPoint(q[0], q[1]));
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  const union = objs => [Math.min(...objs.map(o => o.bbox[0])), Math.min(...objs.map(o => o.bbox[1])), Math.max(...objs.map(o => o.bbox[2])), Math.max(...objs.map(o => o.bbox[3]))];
  const items = [];
  for (const g of an.groups) {
    const first = g.first, rt = rep[first.i], A = tf[first.i];
    const alive = g.objs.filter(o => !del.has(o.i));
    let text, ub;
    if (rt !== undefined) {
      text = rt;
      const w = measure(rt, { bold: false, size: first.fs, font: 'Helvetica' });
      ub = first.dir[0] > 0 && Math.abs(first.dir[1]) < 1e-6 ? [first.bbox[0], first.bbox[1], Math.max(first.bbox[2], first.base[0] + w), first.bbox[3]] : first.bbox;
    } else {
      if (!alive.some(o => !o.blank)) continue;
      text = ENG.joinText(alive.map(o => (masked.has(o.i) ? { ...o, text: masked.get(o.i) } : o))).replace(/\s{2,}/g, ' ').trim(); ub = union(alive);
    }
    const scale = A ? Math.sqrt(Math.abs(A[0] * A[3] - A[1] * A[2])) : 1;
    items.push({ kind: 'text', ids: g.objs.map(o => o.i), firstId: first.i, text: text.trimEnd(), box: db(ENG.xbox(ub, A)), fs: first.fs * scale, font: first.font, fill: first.fill, base: tpt(A, first.base), dir: first.dir, redacted: g.objs.some(o => masked.has(o.i) || (red.length && del.has(o.i) && !(p.ce.del || []).includes(o.i))) });
  }
  for (const o of an.objects) if (o.kind !== 'text' && !del.has(o.i)) items.push({ kind: o.kind, ids: [o.i], box: db(X(o.bbox, o.i)) });
  // eingefügte Kopien von PDF-Inhalten als eigene Elemente
  const byI = new Map(an.objects.map(o => [o.i, o]));
  for (const d of (p.ce && p.ce.dup) || []) {
    const bs = d.items.map(([i, A]) => byI.get(i) && ENG.xbox(byI.get(i).bbox, A)).filter(Boolean);
    if (!bs.length) continue;
    const ub = [Math.min(...bs.map(b => b[0])), Math.min(...bs.map(b => b[1])), Math.max(...bs.map(b => b[2])), Math.max(...bs.map(b => b[3]))];
    const txt = d.items.map(([i]) => byI.get(i)).filter(o => o && o.kind === 'text').map(o => o.text).join('').replace(/\s+/g, ' ').trim();
    items.push({ kind: 'copy', ids: [d.id], box: db(ub), text: txt });
  }
  citemCache.set(k, items);
  return items;
}
function itemAt(p, pt, kind) {
  const items = cItems(p); if (!items) return null;
  const tol = (COARSE ? 6 : 2) / S.zoom;
  let best = null;
  for (const it of items) {
    if (kind && it.kind !== kind) continue;
    const b = it.box;
    if (pt[0] >= b.x - tol && pt[0] <= b.x + b.w + tol && pt[1] >= b.y - tol && pt[1] <= b.y + b.h + tol) {
      const area = Math.max(b.w, 0.5) * Math.max(b.h, 0.5) * (it.kind === 'text' ? 0.5 : 1);
      if (!best || area < best.area) best = { it, area };
    }
  }
  return best ? best.it : null;
}
const KIND_NAMES = { text: 'Text', path: 'Fläche', image: 'Bild', form: 'Grafik', copy: 'Kopie' };
function cuiSVG(p) {
  let out = '';
  const box = (b, cls) => `<rect class="${cls}" x="${r2(b.x)}" y="${r2(b.y)}" width="${r2(Math.max(b.w, 1))}" height="${r2(Math.max(b.h, 1))}"/>`;
  if (S.csel && S.csel.pid === p.id) {
    for (const it of S.csel.items) out += box(it.box, 'csel');
    const u = cselBox(), pad = 4 / S.zoom, hs = (COARSE ? 16 : 9) / S.zoom;
    if (S.csel.items.length > 1) out += box({ x: u.x - pad, y: u.y - pad, w: u.w + 2 * pad, h: u.h + 2 * pad }, 'cunion');
    out += `<rect class="handle" x="${r2(u.x + u.w + pad - hs / 2)}" y="${r2(u.y + u.h + pad - hs / 2)}" width="${r2(hs)}" height="${r2(hs)}"/>`;
  }
  if (S.hover && S.hover.pid === p.id && !(S.csel && S.csel.items.includes(S.hover.it))) out += box(S.hover.it.box, 'chov');
  return out;
}
function cselBox(items) {
  items = items || (S.csel ? S.csel.items : []);
  const x = Math.min(...items.map(i => i.box.x)), y = Math.min(...items.map(i => i.box.y));
  return { x, y, w: Math.max(...items.map(i => i.box.x + i.box.w)) - x, h: Math.max(...items.map(i => i.box.y + i.box.h)) - y };
}
function onCselHandle(pt) {
  if (!S.csel) return false;
  const u = cselBox(), pad = 4 / S.zoom, hs = (COARSE ? 22 : 11) / S.zoom;
  return Math.abs(pt[0] - (u.x + u.w + pad)) <= hs && Math.abs(pt[1] - (u.y + u.h + pad)) <= hs;
}
function inCsel(pt) {
  if (!S.csel) return false;
  const tol = (COARSE ? 6 : 2) / S.zoom;
  return S.csel.items.some(it => pt[0] >= it.box.x - tol && pt[0] <= it.box.x + it.box.w + tol && pt[1] >= it.box.y - tol && pt[1] <= it.box.y + it.box.h + tol);
}

/* Transformation der ausgewählten PDF-Inhalte (Matrix im PDF-Koordinatensystem) */
function d2u(p) { const vp = proxyOf(p).getViewport({ scale: 1, rotation: rotOf(p) }); return (x, y) => vp.convertToPdfPoint(x, y); }
async function transformContent(p, items, M, msg) {
  if (!items.length || ENG.isId(M)) return;
  pushHist();
  const ce = newCE(p), ids = new Set(items.flatMap(it => it.ids));
  for (const i of ids) {
    const d = typeof i === 'string' && ce.dup.find(x => x.id === i);
    if (d) d.items = d.items.map(([j, A]) => [j, ENG.mul(A, M)]);
    else ce.tf[i] = ENG.mul(ce.tf[i] || [1, 0, 0, 1, 0, 0], M);
  }
  p.ce = ce;
  S.hover = null;
  await applyCE(p);
  const fresh = cItems(p) || [];
  setCsel(p.id, fresh.filter(it => it.ids.some(i => ids.has(i))));
  if (msg) toast(msg);
}
function moveMatrix(p, dx, dy, from) {
  const f = d2u(p), a = f(from[0], from[1]), b = f(from[0] + dx, from[1] + dy);
  return [1, 0, 0, 1, b[0] - a[0], b[1] - a[1]];
}
function scaleMatrix(p, k, anchor) {
  const [ax, ay] = d2u(p)(anchor[0], anchor[1]);
  return [k, 0, 0, k, ax * (1 - k), ay * (1 - k)];
}
function rotateContent(dir) {
  const cs = S.csel; if (!cs) return;
  const p = pageById(cs.pid), u = cselBox();
  const [cx, cy] = d2u(p)(u.x + u.w / 2, u.y + u.h / 2);
  const t = -dir * Math.PI / 2, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t));
  transformContent(p, cs.items, [c, s, -s, c, cx - cx * c + cy * s, cy - cx * s - cy * c]);
}
/* Ebenen der PDF-Inhalte: ganz nach vorne oder ganz nach hinten.
   Ein seitenfüllender Hintergrund (Bild oder Fläche) bleibt dabei ganz hinten, sonst würde er alles verdecken. */
async function zContent(front) {
  const cs = S.csel; if (!cs) return;
  const p = pageById(cs.pid), ids = cs.items.flatMap(it => it.ids);
  const num = ids.filter(i => typeof i === 'number').sort((a, b) => a - b), strs = new Set(ids.filter(i => typeof i === 'string'));
  pushHist();
  const ce = newCE(p);
  ce.zf = ce.zf.filter(i => !num.includes(i)); ce.zb = ce.zb.filter(i => !num.includes(i));
  if (front) ce.zf.push(...num);
  else {
    const [W, H] = dims(p), first = num.length ? num[0] : Infinity;
    const bg = (cItems(p) || []).filter(it => it.kind !== 'text' && it.kind !== 'copy' && it.ids[0] < first && it.box.w * it.box.h >= 0.8 * W * H).map(it => it.ids[0]);
    ce.zb = bg.sort((a, b) => a - b).concat(num, ce.zb.filter(i => !bg.includes(i)));
  }
  for (const d of ce.dup) if (strs.has(d.id)) { if (front) delete d.back; else d.back = true; }
  if (front && strs.size) ce.dup = ce.dup.filter(d => !strs.has(d.id)).concat(ce.dup.filter(d => strs.has(d.id)));
  p.ce = ce; S.hover = null;
  await applyCE(p);
  const set = new Set(ids);
  setCsel(p.id, (cItems(p) || []).filter(it => it.ids.some(i => set.has(i))));
  toast(front ? 'In den Vordergrund gebracht' : 'In den Hintergrund gelegt');
}
/* Ausgewählte PDF-Inhalte hervorheben: Textmarkierung über den Elementen, mit deren Text */
function markContent() {
  const cs = S.csel; if (!cs) return;
  const p = pageById(cs.pid), tp = TP.hl;
  const rects = cs.items.map(it => ({ x: r2(it.box.x - 1), y: r2(it.box.y - 1), w: r2(it.box.w + 2), h: r2(it.box.h + 2) }));
  const text = cs.items.map(it => it.text || '').filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  const a = { id: uid(), t: 'mark', kind: 'hl', rects, text, color: tp.color, op: tp.op };
  if (rotOf(p) % 180) a.vert = true;
  pushHist(); p.annots.push(a); markDirty(); drawAnnots(p);
  setCsel(null, []);
  setMsg(text ? `Hervorgehoben: „${text.length > 60 ? text.slice(0, 59) + '…' : text}“` : 'Hervorgehoben');
  if (S.prefs.askComment) editComment(p, a);
}
let nudge = null;
function nudgeContent(dx, dy) {
  const cs = S.csel; if (!cs) return;
  const p = pageById(cs.pid);
  if (!nudge) nudge = { dx: 0, dy: 0, p, items: cs.items };
  nudge.dx += dx; nudge.dy += dy;
  showGhost(p, cs.items, nudge.dx, nudge.dy, 1);
  clearTimeout(nudge.t);
  nudge.t = setTimeout(() => {
    const n = nudge; nudge = null; hideGhost();
    transformContent(n.p, n.items, moveMatrix(n.p, n.dx, n.dy, [cselBox(n.items).x, cselBox(n.items).y]));
  }, 450);
}

/* Vorschau beim Ziehen: Ausschnitt der gerenderten Seite folgt dem Finger */
function showGhost(p, items, dx, dy, k) {
  const e = els.get(p.id); if (!e || !e.cv || e.cv.width < 2) return;
  const [W] = dims(p), z = S.zoom, s = e.cv.width / W, u = cselBox(items);
  let g = e.ghost;
  if (!g || g.dataset.key !== JSON.stringify(u)) {
    if (g) g.remove();
    g = document.createElement('canvas'); g.className = 'ghost'; g.dataset.key = JSON.stringify(u);
    g.width = Math.max(1, Math.round(u.w * s)); g.height = Math.max(1, Math.round(u.h * s));
    const ctx = g.getContext('2d');
    for (const it of items) {
      const b = it.box;
      ctx.drawImage(e.cv, b.x * s, b.y * s, b.w * s, b.h * s, (b.x - u.x) * s, (b.y - u.y) * s, b.w * s, b.h * s);
    }
    Object.assign(g.style, { left: u.x * z + 'px', top: u.y * z + 'px', width: u.w * z + 'px', height: u.h * z + 'px' });
    e.wrap.append(g); e.ghost = g;
  }
  g.style.transform = `translate(${dx * z}px, ${dy * z}px) scale(${k})`;
}
function hideGhost() { for (const e of els.values()) if (e.ghost) { e.ghost.remove(); e.ghost = null; } }

/* Ausrichtungshilfen: Kanten und Mitten von Seite, Kommentaren und PDF-Inhalten */
function snapLines(p, skipIds, skipAnnot, skipAnnotIds) {
  const [W, H] = dims(p), xs = [0, W / 2, W], ys = [0, H / 2, H];
  for (const a of p.annots) if (a !== skipAnnot && !(skipAnnotIds && skipAnnotIds.has(a.id))) { const b = bbox(a); xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h); }
  const items = S.analysis.get(p.src + ':' + p.idx) ? cItems(p) || [] : [];
  for (const it of items) {
    if (skipIds && it.ids.some(i => skipIds.has(i))) continue;
    const b = it.box; if (b.w * b.h > W * H * 0.6) continue;
    xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { xs, ys, W, H };
}
function snapBox(lines, b, noSnap) {
  if (noSnap || !S.prefs.snap) return { dx: 0, dy: 0, svg: '' };
  const tol = 5 / S.zoom;
  const pick = (cands, vals) => {
    let best = null;
    for (const v of vals) for (const c of cands) { const d = c - v; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: c }; }
    return best;
  };
  const bx = pick(lines.xs, [b.x, b.x + b.w / 2, b.x + b.w]), by = pick(lines.ys, [b.y, b.y + b.h / 2, b.y + b.h]);
  let svg = '';
  if (bx) svg += `<line class="guide" x1="${r2(bx.at)}" y1="0" x2="${r2(bx.at)}" y2="${r2(lines.H)}"/>`;
  if (by) svg += `<line class="guide" x1="0" y1="${r2(by.at)}" x2="${r2(lines.W)}" y2="${r2(by.at)}"/>`;
  return { dx: bx ? bx.d : 0, dy: by ? by.d : 0, svg };
}
function drawCUI(p) { const e = p && els.get(p.id); if (e) { const g = $('.cui', e.svg); if (g) g.innerHTML = cuiSVG(p); } }
function setCsel(pid, items) {
  const prev = S.csel ? pageById(S.csel.pid) : null;
  S.csel = pid && items.length ? { pid, items } : null;
  if (prev) drawCUI(prev);
  if (pid) drawCUI(pageById(pid));
  renderProps();
}
function deleteContent() {
  const cs = S.csel; if (!cs || !cs.items.length) return;
  const p = pageById(cs.pid); if (!p) return;
  pushHist();
  const ce = newCE(p);
  for (const it of cs.items) for (const i of it.ids) {
    if (typeof i === 'string') { ce.dup = ce.dup.filter(d => d.id !== i); continue; }
    if (!ce.del.includes(i)) ce.del.push(i); delete ce.rep[i]; delete ce.tf[i];
  }
  p.ce = ce;
  const n = cs.items.length;
  S.csel = null; S.hover = null;
  applyCE(p).then(() => toast(n === 1 ? 'Element aus der PDF entfernt' : `${n} Elemente aus der PDF entfernt`));
}
function fontGuess(p, it) {
  const an = S.analysis.get(p.src + ':' + p.idx);
  const f = an && an !== 'error' ? an.fonts.get(it.font) : null;
  const b = ((f && f.base) || '').replace(/^[A-Z]{6}\+/, '');
  return { name: /mono|courier|consol/i.test(b) ? 'Courier' : /times|serif|garamond|georgia|minion|cambria|book/i.test(b) && !/sans/i.test(b) ? 'Times' : 'Helvetica', bold: /bold|black|heavy|semibold/i.test(b), base: b };
}
const toHex = c => '#' + (c || [0, 0, 0]).map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
function editContentText(p, it) {
  commitEdit();
  const el = els.get(p.id); if (!el || !it || it.kind !== 'text') return;
  const fg = fontGuess(p, it);
  const ta = document.createElement('textarea');
  ta.className = 'ted ced'; ta.value = it.text; ta.spellcheck = false; ta.rows = 1;
  ta.setAttribute('aria-label', 'Text in der PDF bearbeiten');
  const z = S.zoom, size = it.fs;
  const fit = () => {
    const w = Math.max(it.box.w, measure(ta.value || ' ', { bold: fg.bold, size, font: fg.name }) + size);
    ta.style.width = (w + 6) * z + 'px';
  };
  Object.assign(ta.style, { left: (it.box.x - 3) * z + 'px', top: it.box.y * z + 'px', height: it.box.h * z + 'px', font: `${fg.bold ? 700 : 400} ${size * z}px/${it.box.h / size} ${FONT(fg.name).css}`, paddingLeft: 3 * z + 'px' });
  fit();
  el.wrap.append(ta);
  S.cedit = { p, it, ta };
  setCsel(null, []);
  requestAnimationFrame(() => { ta.focus(); ta.select(); });
  ta.addEventListener('input', fit);
  ta.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' || ev.key === 'Escape') { ev.preventDefault(); if (ev.key === 'Escape') ta.value = it.text; commitEdit(); }
    ev.stopPropagation();
  });
  ta.addEventListener('blur', () => setTimeout(() => { if (S.cedit && S.cedit.ta === ta && document.activeElement !== ta) commitEdit(); }, 0));
  renderProps();
}
function commitCEdit() {
  const ed = S.cedit; if (!ed) return;
  S.cedit = null;
  const { p, it, ta } = ed;
  const txt = ta.value.replace(/\s*\n\s*/g, ' ').replace(/\s+$/, '');
  ta.remove();
  if (txt === it.text) { renderProps(); return; }
  const an = S.analysis.get(p.src + ':' + p.idx);
  if (!an || an === 'error') return;
  pushHist();
  const ce = newCE(p);
  const delAll = () => { for (const i of it.ids) { if (!ce.del.includes(i)) ce.del.push(i); delete ce.rep[i]; } };
  const first = an.objects.find(o => o.i === it.firstId);
  let fallback = false;
  if (!txt.trim()) delAll();
  else if (first && !it.redacted && ENG.canEncode(an, first, txt)) {
    for (const i of it.ids) if (i !== it.firstId) { if (!ce.del.includes(i)) ce.del.push(i); delete ce.rep[i]; }
    ce.del = ce.del.filter(i => i !== it.firstId);
    ce.rep[it.firstId] = txt;
  } else {
    delAll(); fallback = true;
    const fg = fontGuess(p, it), vp = proxyOf(p).getViewport({ scale: 1, rotation: rotOf(p) });
    const [bx, by] = vp.convertToViewportPoint(it.base[0], it.base[1]);
    const size = Math.max(4, Math.round(it.fs * 2) / 2);
    p.annots.push({ id: uid(), t: 'text', x: bx, y: by - FONT(fg.name).bl * size, text: txt, color: toHex(it.fill), size, font: fg.name, bold: fg.bold });
  }
  p.ce = ce;
  applyCE(p).then(() => {
    if (fallback) toast('Die Originalschrift enthält nicht alle Zeichen. Der Text wurde in Helvetica neu gesetzt.');
    else if (!txt.trim()) toast('Textzeile aus der PDF entfernt');
  });
}
async function openFiles(files, mode, noAsk) {
  const xmlf = [...files].find(f => /\.xml$/i.test(f.name));
  if (xmlf && window.WBEInvoice && ![...files].some(f => /\.pdf$/i.test(f.name))) { await openEInvoiceXml(xmlf); return; }
  const wbf = [...files].find(f => /\.werkbank$/i.test(f.name));
  if (wbf && window.WBFile) { await openWerkbank(wbf, mode, noAsk); return; }
  const pdfs = [...files].filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!pdfs.length) { toast('Bitte eine PDF-Datei wählen.'); return; }
  if (S.busy) return;
  commitEdit();
  if (mode === 'replace' && S.lib && LIB) { await openIntoLibrary(pdfs); return; }
  if (mode === 'replace' && S.dirty && !S.sample && !noAsk) {
    if (!await ask('Ungespeicherte Änderungen verwerfen?', `Wenn du „${pdfs[0].name}“ öffnest, gehen die Änderungen an „${S.docName}“ verloren.`)) return;
  }
  busy(true, 'PDF wird geladen …');
  const oldIds = [...S.sources.keys()];
  const newIds = [];
  try {
    const added = [];
    for (const f of pdfs) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const before = new Set(S.sources.keys());
      added.push(...await addSource(bytes, f.name));
      for (const k of S.sources.keys()) if (!before.has(k)) newIds.push(k);
    }
    // Inhaltsverzeichnis der geöffneten Dateien als Lesezeichen übernehmen
    const marks = [];
    for (const id of newIds) marks.push(...await importOutline(id, added.filter(p => p.src === id)));
    if (mode === 'replace') {
      oldIds.forEach(dropSource);
      S.blankSrc = null; S.paperSrc.clear();
      S.bookmarks = marks; S.formVals = {}; S.formTouched.clear(); S.recs = []; S.cards = []; S.audio = new Map(); if (S.player) closePlayer(); S.slides = null; S.cite = null; S.exams = []; S.receipts = []; S.einv = null;
      S.pages = added; S.docName = pdfs[0].name; S.sample = false;
      S.hist = []; S.fut = []; S.dirty = false; S.cur = 0; S.sel = null; S.selPages.clear(); S.find = null;
      $('#findInput').value = ''; $('#findCount').textContent = '';
      S.zoom = initialZoom();
      S.meta = { title: '', author: '', subject: '', keywords: '' };
      try {
        const info = (await S.sources.get(added[0].src).pdf.getMetadata()).info || {};
        S.meta = { title: info.Title || '', author: info.Author || '', subject: info.Subject || '', keywords: info.Keywords || '' };
      } catch (e) { /* keine Metadaten */ }
      buildViewer(); viewer.scrollTop = 0;
      scheduleAutosave(); setTimeout(einvoiceCheck, 400);
    } else {
      pushHist();
      const at = S.pages.length;
      S.pages.push(...added);
      S.bookmarks.push(...marks);
      markDirty(); buildViewer(); scrollToPage(at);
      toast(`${added.length} Seite${added.length === 1 ? '' : 'n'} angehängt`);
    }
    updateTitle(); updateUndo();
  } catch (err) {
    console.error(err);
    newIds.forEach(dropSource);
    toast(err && err.name === 'PasswordException' ? 'Diese PDF ist passwortgeschützt und kann hier nicht geöffnet werden.' : 'Die Datei konnte nicht als PDF gelesen werden.');
  } finally { busy(false); }
}

/* ---------- Ansicht ---------- */
/* Seiten nahe am Sichtbereich merken; gerendert wird über eine Warteschlange mit begrenzter Parallelität,
   damit schnelles Scrollen durch große PDFs nicht Dutzende Leinwände gleichzeitig erzeugt (Speicher, iPad) */
const nearSet = new Set();
const io = new IntersectionObserver(entries => {
  for (const en of entries) {
    const p = pageById(en.target.dataset.id); if (!p) continue;
    if (en.isIntersecting) { nearSet.add(p.id); renderPage(p); } else { nearSet.delete(p.id); releasePage(p); }
  }
}, { root: viewer, rootMargin: '1200px 0px' });
const RQ = { queue: [], running: 0, max: COARSE ? 2 : 3 };
function rqDistance(id) {
  const e = els.get(id); if (!e) return 1e9;
  const r = e.wrap.getBoundingClientRect(), v = viewer.getBoundingClientRect();
  return r.bottom < v.top ? v.top - r.bottom : r.top > v.bottom ? r.top - v.bottom : 0;
}
const SCR = { t: 0, top: 0, v: 0 };
viewer.addEventListener('scroll', () => { const now = performance.now(), dt = now - SCR.t; if (dt > 0) SCR.v = dt > 200 ? 0 : Math.abs(viewer.scrollTop - SCR.top) / dt * 0.6 + SCR.v * 0.4; SCR.t = now; SCR.top = viewer.scrollTop; }, { passive: true });
function rqPump() {
  // beim schnellen Durchscrollen nicht jede vorbeifliegende Seite zeichnen, sondern kurz warten
  if (SCR.v > 2.5 && performance.now() - SCR.t < 140) { clearTimeout(rqPump.t); rqPump.t = setTimeout(rqPump, 150); return; }
  while (RQ.running < RQ.max && RQ.queue.length) {
    // zuerst die Seite, die dem Sichtbereich am nächsten ist
    let bi = 0, bd = Infinity;
    for (let i = 0; i < RQ.queue.length; i++) { const d = rqDistance(RQ.queue[i].id); if (d < bd) { bd = d; bi = i; } }
    const job = RQ.queue.splice(bi, 1)[0];
    RQ.running++;
    job.run().catch(err => console.error(err)).finally(() => { RQ.running--; rqPump(); });
  }
}

function sizePageEl(p, e) {
  const [W, H] = dims(p);
  e.wrap.style.width = W * S.zoom + 'px';
  e.wrap.style.height = H * S.zoom + 'px';
  e.wrap.style.setProperty('--z', S.zoom);
  e.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  if (e.under) e.under.setAttribute('viewBox', `0 0 ${W} ${H}`);
}
function buildViewer() {
  io.disconnect();
  for (const e of els.values()) if (e.task) try { e.task.cancel(); } catch (x) { /* egal */ }
  els.clear(); pagesEl.textContent = ''; S.csel = null; S.hover = null;
  S.pages.forEach((p, i) => {
    const wrap = document.createElement('div'); wrap.className = 'page'; wrap.dataset.id = p.id;
    const cv = document.createElement('canvas'); cv.className = 'pcv'; cv.width = 1; cv.height = 1;
    const svg = document.createElementNS(SVGNS, 'svg'); svg.classList.add('ov');
    const under = document.createElementNS(SVGNS, 'svg'); under.classList.add('ov', 'un'); // eigene Elemente hinter dem PDF-Inhalt
    const num = document.createElement('div'); num.className = 'pnum'; num.textContent = i + 1;
    const hbl = document.createElement('div'); hbl.className = 'hbl';
    const forml = document.createElement('div'); forml.className = 'forml';
    wrap.append(under, cv, svg, hbl, forml, num);
    pagesEl.append(wrap);
    const e = { wrap, cv, svg, under, hbl, forml, key: null, task: null };
    els.set(p.id, e); sizePageEl(p, e); drawAnnots(p); io.observe(wrap);
    buildFormLayer(p);
  });
  S.cur = clamp(S.cur, 0, S.pages.length - 1);
  buildThumbs(); updateStatus(); renderProps(); updateSideLater();
  ensureFontsOf(S.pages);
}
function renderPage(p) {
  const e = els.get(p.id); if (!e) return;
  const R = rotOf(p), key = S.zoom + '|' + R + '|' + ceKey(p);
  if (e.key === key) return;
  e.key = key;
  if (e.task) { try { e.task.cancel(); } catch (x) { /* egal */ } e.task = null; }
  RQ.queue = RQ.queue.filter(j => j.id !== p.id);
  RQ.queue.push({ id: p.id, run: () => (e.key === key && els.get(p.id) === e ? drawPage(p, e, key, R) : Promise.resolve()) });
  rqPump();
}
async function drawPage(p, e, key, R) {
  const proxy = proxyOf(p); if (!proxy) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const base = proxy.getViewport({ scale: 1, rotation: R });
  let scale = S.zoom * dpr;
  const maxPx = COARSE ? 9e6 : 16e6; // Tablets: weniger Grafikspeicher je Seite
  if (base.width * base.height * scale * scale > maxPx) scale = Math.sqrt(maxPx / (base.width * base.height));
  const vp = proxy.getViewport({ scale, rotation: R });
  const c = document.createElement('canvas'); c.className = 'pcv';
  c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
  // Formularfelder zeichnet die Werkbank selbst als bearbeitbare Felder darüber
  const task = proxy.render({ canvasContext: c.getContext('2d'), viewport: vp, annotationMode: PDFJS.AnnotationMode ? PDFJS.AnnotationMode.ENABLE_FORMS : undefined, background: 'rgba(0,0,0,0)' });
  e.task = task;
  try { await task.promise; } catch (err) { if (err && err.name !== 'RenderingCancelledException') console.error(err); return; }
  if (e.key !== key || els.get(p.id) !== e) { c.width = c.height = 0; return; }
  e.task = null; const old = e.cv; e.cv.replaceWith(c); e.cv = c; old.width = old.height = 0; // Speicher sofort freigeben
}
function releasePage(p) {
  RQ.queue = RQ.queue.filter(j => j.id !== p.id);
  const e = els.get(p.id); if (!e || !e.key) return;
  if (e.task) { try { e.task.cancel(); } catch (x) { /* egal */ } e.task = null; }
  e.key = null; e.cv.width = 1; e.cv.height = 1;
}
function nearView(el) { const r = el.getBoundingClientRect(), v = viewer.getBoundingClientRect(); return r.bottom > v.top - 1200 && r.top < v.bottom + 1200; }
function renderVisible() {
  // nur die vom IntersectionObserver gemeldeten Seiten prüfen statt alle (große Dokumente)
  const ids = nearSet.size ? [...nearSet] : S.pages.map(p => p.id);
  for (const id of ids) { const p = pageById(id), e = p && els.get(id); if (e && nearView(e.wrap)) renderPage(p); }
}
function refreshPage(p) {
  const e = els.get(p.id);
  if (e) { sizePageEl(p, e); e.key = null; if (nearView(e.wrap)) renderPage(p); else releasePage(p); drawAnnots(p); buildFormLayer(p); }
  const t = tels.get(p.id);
  if (t) { sizeThumb(p); t.key = null; renderThumb(p); }
}
function selUI(a) {
  const b = bbox(a), z = S.zoom, pad = 3 / z, hs = (COARSE ? 16 : 9) / z;
  if (a.t === 'note') return `<rect class="selbox" x="${r2(b.x - pad)}" y="${r2(b.y - pad)}" width="${r2(b.w + 2 * pad)}" height="${r2(b.h + 2 * pad)}"/>`;
  return `<rect class="selbox" x="${r2(b.x - pad)}" y="${r2(b.y - pad)}" width="${r2(b.w + 2 * pad)}" height="${r2(b.h + 2 * pad)}"/>` +
    `<rect class="handle" x="${r2(b.x + b.w + pad - hs / 2)}" y="${r2(b.y + b.h + pad - hs / 2)}" width="${r2(hs)}" height="${r2(hs)}"/>`;
}
function drawAnnots(p) {
  if (!p) return;
  const e = els.get(p.id); if (!e) return;
  // neues Element bei ausgeblendeten Markierungen: wieder einblenden, sonst wirkt es, als sei nichts passiert
  if (e.nAnn != null && p.annots.length > e.nAnn && !S.prefs.showMarks) {
    S.prefs.showMarks = true; savePrefs(); pagesEl.classList.remove('hidemarks'); updateSideLater();
    toast('Markierungen und Kommentare werden wieder angezeigt (war in den Einstellungen ausgeschaltet)');
  }
  e.nAnn = p.annots.length;
  const editId = S.editing ? S.editing.a.id : null;
  const vis = p.annots.filter(a => a.id !== editId);
  const ann = vis.filter(a => !a.under).map(a => (S.player && playFuture(a) ? `<g opacity="0.16">${annotSVG(a)}</g>` : annotSVG(a))).join('') + vis.filter(a => a.comment && a.t !== 'note').map(a => {
    const b = bbox(a);
    return `<g class="cmk" transform="translate(${r2(b.x + b.w + 1)} ${r2(b.y - 1)})"><title>${esc(a.comment)}</title><path d="M0 -10h11a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H5l-3.5 3v-3H0a1.5 1.5 0 0 1-1.5-1.5v-5A1.5 1.5 0 0 1 0 -10z"/></g>`;
  }).join('');
  // Griffflächen als HTML, damit touch-action greift: ein Finger auf einem Element verschiebt es statt zu scrollen
  if (e.hbl) {
    const [W, H] = dims(p), tol = COARSE ? 8 : 2;
    e.hbl.innerHTML = vis.map(a => {
      const b = bbox(a);
      return `<div style="left:${(b.x - tol) / W * 100}%;top:${(b.y - tol) / H * 100}%;width:${(b.w + 2 * tol) / W * 100}%;height:${(b.h + 2 * tol) / H * 100}%"></div>`;
    }).join('');
  }
  const a = selAnnot();
  let ui = a && S.sel.pid === p.id ? selUI(a) : '';
  if (S.msel && S.msel.pid === p.id) {
    const list = p.annots.filter(x => S.msel.ids.includes(x.id)), pad = 3 / S.zoom;
    if (list.length) {
      const u = unionBox(list);
      ui = list.map(x => { const b = bbox(x); return `<rect class="msel" x="${r2(b.x)}" y="${r2(b.y)}" width="${r2(b.w)}" height="${r2(b.h)}"/>`; }).join('') +
        `<rect class="selbox" x="${r2(u.x - pad)}" y="${r2(u.y - pad)}" width="${r2(u.w + 2 * pad)}" height="${r2(u.h + 2 * pad)}"/>`;
    }
  }
  if (e.under) e.under.innerHTML = `<g class="ann">${vis.filter(a => a.under).map(annotSVG).join('')}</g>`;
  e.svg.innerHTML = `<g class="ann">${ann}</g><g class="hits">${hitsSVG(p)}</g><g class="cui">${cuiSVG(p)}</g><g class="draft"></g><g class="ui">${ui}</g>`;
  drawQbar(p, e);
  queueThumb(p);
  updateSideLater();
}
function drawDraft(p, a) { const e = els.get(p.id); if (e) $('.draft', e.svg).innerHTML = a ? annotSVG(a) : ''; }

/* ---------- Miniaturen ---------- */
const tio = new IntersectionObserver(entries => {
  for (const en of entries) if (en.isIntersecting) { const p = pageById(en.target.dataset.id); if (p) renderThumb(p); }
}, { root: thumbsEl, rootMargin: '400px 0px' });
function buildThumbs() {
  tio.disconnect(); tels.clear(); thumbsEl.textContent = '';
  S.pages.forEach((p, i) => {
    const t = document.createElement('div'); t.className = 'thumb'; t.dataset.id = p.id; t.draggable = true;
    t.title = `Seite ${i + 1} · ziehen zum Umsortieren`;
    const box = document.createElement('div'); box.className = 'tbox';
    const cv = document.createElement('canvas'); cv.width = 1; cv.height = 1;
    const svg = document.createElementNS(SVGNS, 'svg');
    box.append(cv, svg);
    const n = document.createElement('span'); n.className = 'tn'; n.textContent = i + 1;
    t.append(box, n); thumbsEl.append(t);
    tels.set(p.id, { t, box, cv, svg, key: null, s: 1 });
    sizeThumb(p); updThumbSvg(p); tio.observe(t);
  });
  markThumbSel();
}
function sizeThumb(p) {
  const e = tels.get(p.id); if (!e) return;
  const [W, H] = dims(p), s = Math.min(112 / W, 148 / H);
  e.s = s; e.box.style.width = W * s + 'px'; e.box.style.height = H * s + 'px';
  e.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
}
async function renderThumb(p) {
  const e = tels.get(p.id); if (!e) return;
  const R = rotOf(p), key = R + '|' + ceKey(p);
  if (e.key === key) return;
  e.key = key;
  const proxy = proxyOf(p); if (!proxy) return;
  const vp = proxy.getViewport({ scale: e.s * Math.min(window.devicePixelRatio || 1, 2), rotation: R });
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.floor(vp.width)); c.height = Math.max(1, Math.floor(vp.height));
  try { await proxy.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } catch (err) { return; }
  if (e.key !== key || tels.get(p.id) !== e) return;
  e.cv.replaceWith(c); e.cv = c;
}
function updThumbSvg(p) { const e = tels.get(p.id); if (e) e.svg.innerHTML = p.annots.map(annotSVG).join(''); }
const thumbQ = new Set(); let thumbRaf = 0;
function queueThumb(p) {
  thumbQ.add(p.id);
  if (!thumbRaf) thumbRaf = requestAnimationFrame(() => { thumbRaf = 0; for (const id of thumbQ) { const q = pageById(id); if (q) updThumbSvg(q); } thumbQ.clear(); });
}
function markThumbSel() {
  S.pages.forEach((p, i) => {
    const e = tels.get(p.id); if (!e) return;
    e.t.classList.toggle('cur', i === S.cur);
    e.t.classList.toggle('sel', S.selPages.size > 1 && S.selPages.has(p.id));
  });
}

/* ---------- Seite, Zoom, Status ---------- */
function setCurrent(i, fromScroll) {
  if (i !== S.cur) setTimeout(slidesFromNotes, 0);
  if (i < 0 || i >= S.pages.length) return;
  const changed = i !== S.cur;
  S.cur = i;
  if (fromScroll && S.selPages.size <= 1) S.selPages.clear();
  markThumbSel(); updateStatus();
  if (changed) rememberPos();
  if (changed && S.shareSess) { clearTimeout(setCurrent.t); setCurrent.t = setTimeout(() => S.shareSess && S.shareSess.setPage(S.cur), 600); }
  if (changed && fromScroll) { clearTimeout(setCurrent.tt); setCurrent.tt = setTimeout(() => { const e = S.pages[S.cur] && tels.get(S.pages[S.cur].id); if (e && !work.classList.contains('nothumbs')) e.t.scrollIntoView({ block: 'nearest' }); }, 160); }
}
function scrollToPage(i) {
  const p = S.pages[i]; if (!p) return;
  const e = els.get(p.id);
  viewer.scrollTo({ top: e.wrap.offsetTop - 16, behavior: reduceMotion ? 'auto' : 'smooth' });
  setCurrent(i);
}
let scrollRaf = 0;
viewer.addEventListener('scroll', () => {
  if (scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = 0;
    const v = viewer.getBoundingClientRect(), line = v.top + v.height * 0.35;
    // Seiten liegen untereinander: binär suchen statt alle Seiten auszumessen (große Dokumente)
    let lo = 0, hi = S.pages.length - 1, hit = hi;
    while (lo <= hi) { const mid = (lo + hi) >> 1, e = els.get(S.pages[mid].id); if (!e) break; if (e.wrap.getBoundingClientRect().bottom >= line) { hit = mid; hi = mid - 1; } else lo = mid + 1; }
    if (S.pages.length && hit !== S.cur) setCurrent(hit, true);
  });
}, { passive: true });

function paperLabel(W, H) {
  const mw = Math.round(W * 25.4 / 72), mh = Math.round(H * 25.4 / 72);
  const a = Math.min(mw, mh), b = Math.max(mw, mh);
  const known = [['A3', 297, 420], ['A4', 210, 297], ['A5', 148, 210], ['A6', 105, 148], ['Letter', 216, 279], ['Legal', 216, 356]];
  const k = known.find(([, x, y]) => Math.abs(a - x) <= 3 && Math.abs(b - y) <= 3);
  return (k ? `${k[0]} ${mw > mh ? 'quer' : 'hoch'} · ` : '') + `${mw} × ${mh} mm`;
}
function updateStatus() {
  const p = S.pages[S.cur];
  $('#stPage').textContent = p ? `Seite ${S.cur + 1} / ${S.pages.length}` : '–';
  $('#stSize').textContent = p ? paperLabel(...dims(p)) : '';
  const z = Math.round(S.zoom * 100) + ' %';
  $('#stZoom').textContent = 'Zoom ' + z; $('#zoomLbl').textContent = z;
  $('#readPage').textContent = p ? `${S.cur + 1} / ${S.pages.length}` : '';
}
function fitZoom() {
  const maxW = Math.max(...S.pages.map(p => dims(p)[0]), 100);
  return clamp((viewer.clientWidth - (innerWidth <= 760 ? 24 : 48)) / maxW, 0.25, ZMAX);
}
/* Startzoom: auf Tablets und Handys immer Seitenbreite, am Rechner höchstens 125 % */
function initialZoom() {
  const f = fitZoom();
  if (COARSE) { S.fitMode = true; return clamp(f, 0.3, 3); }
  S.fitMode = f <= 1.25;
  return clamp(Math.min(f, 1.25), 0.3, 1.25);
}
const ZMAX = 6;
let zoomT;
function setZoom(z, anchor, fit) {
  commitEdit();
  if (S.live) { S.live = null; pagesEl.style.transform = ''; pagesEl.style.transformOrigin = ''; pagesEl.classList.remove('live'); }
  S.fitMode = !!fit;
  z = clamp(z, 0.25, ZMAX);
  if (Math.abs(z - S.zoom) < 0.001) return;
  const vr = viewer.getBoundingClientRect();
  const cx = vr.left + (anchor ? anchor.x : vr.width / 2), cy = vr.top + (anchor ? anchor.y : vr.height * 0.35);
  let ref = null, rx = 0.5, ry = 0;
  for (const p of S.pages) {
    const r = els.get(p.id).wrap.getBoundingClientRect();
    if (r.bottom >= cy) { ref = p; rx = (cx - r.left) / r.width; ry = (cy - r.top) / r.height; break; }
  }
  S.zoom = z;
  for (const p of S.pages) sizePageEl(p, els.get(p.id));
  if (ref) {
    const r = els.get(ref.id).wrap.getBoundingClientRect();
    viewer.scrollTop += (r.top + ry * r.height) - cy;
    viewer.scrollLeft += (r.left + rx * r.width) - cx;
  }
  if (S.sel || S.msel) drawAnnots(pageById((S.sel || S.msel).pid));
  updateStatus();
  clearTimeout(zoomT); zoomT = setTimeout(renderVisible, 140);
}
const fitWidth = () => setZoom(fitZoom(), null, true);
/* Flüssiges Zoomen: während der Geste nur per GPU skalieren (CSS-Transform), erst am Ende neu setzen und rendern */
function liveStart(cx, cy) {
  const r = pagesEl.getBoundingClientRect();
  S.live = { z0: S.zoom, z: S.zoom, ox: cx, oy: cy, cx, cy };
  pagesEl.style.transformOrigin = `${cx - r.left}px ${cy - r.top}px`;
  pagesEl.classList.add('live');
}
function liveMove(z, cx, cy) {
  const L = S.live; if (!L) return;
  L.z = clamp(z, 0.25, ZMAX); L.cx = cx; L.cy = cy;
  pagesEl.style.transform = `translate(${cx - L.ox}px, ${cy - L.oy}px) scale(${L.z / L.z0})`;
  $('#zoomLbl').textContent = Math.round(L.z * 100) + ' %';
}
function liveEnd() {
  const L = S.live; if (!L) return;
  S.live = null;
  pagesEl.style.transform = ''; pagesEl.style.transformOrigin = ''; pagesEl.classList.remove('live');
  const vr = viewer.getBoundingClientRect();
  // auf Seitenbreite einrasten, wenn knapp daneben
  const f = fitZoom(), snapFit = Math.abs(L.z / f - 1) < 0.06;
  setZoom(snapFit ? f : L.z, { x: L.ox - vr.left, y: L.oy - vr.top }, snapFit);
  viewer.scrollLeft -= L.cx - L.ox; viewer.scrollTop -= L.cy - L.oy;
  updateStatus();
}
const ZSTEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6];
const zoomStep = d => setZoom(d > 0 ? (ZSTEPS.find(s => s > S.zoom + 0.01) || ZMAX) : ([...ZSTEPS].reverse().find(s => s < S.zoom - 0.01) || 0.25));
/* Strg/⌘ + Mausrad bzw. Trackpad-Pinch: live skalieren, nach kurzer Pause festschreiben */
let wheelT = 0;
viewer.addEventListener('wheel', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  e.preventDefault();
  if (!S.live) liveStart(e.clientX, e.clientY);
  liveMove(S.live.z * Math.exp(-e.deltaY * 0.0022), e.clientX, e.clientY);
  clearTimeout(wheelT); wheelT = setTimeout(liveEnd, 160);
}, { passive: false });
// Safari am Mac: Trackpad-Pinch kommt als Gesture-Event (auf iPad übernehmen das die Touch-Events)
if (!window.TouchEvent) {
  let g0 = 1;
  document.addEventListener('gesturestart', e => { if (!viewer.contains(e.target)) return; e.preventDefault(); liveStart(e.clientX, e.clientY); g0 = S.zoom; }, { passive: false });
  document.addEventListener('gesturechange', e => { if (!S.live) return; e.preventDefault(); liveMove(g0 * e.scale, e.clientX, e.clientY); }, { passive: false });
  document.addEventListener('gestureend', e => { if (!S.live) return; e.preventDefault(); liveEnd(); }, { passive: false });
}
/* Seitenbreite bleibt beim Drehen des Tablets oder Ändern der Fenstergröße erhalten */
let fitRO = 0;
new ResizeObserver(() => { clearTimeout(fitRO); fitRO = setTimeout(() => { if (S.fitMode && S.pages.length && !S.live) setZoom(fitZoom(), null, true); }, 120); }).observe(viewer);

/* Touch: zwei Finger zoomen und verschieben, ein Finger zieht ausgewählte Elemente.
   Der Apple Pencil (touchType „stylus“) zählt nicht als Finger und scrollt nie. */
const tdist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const tmid = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
const fingers = list => Array.from(list).filter(t => t.touchType !== 'stylus');
let tap = null, lastTap = null;
/* Doppeltipp mit einem Finger: zwischen Seitenbreite und Vergrößerung wechseln (nur wo der Finger nicht zeichnet) */
function fingerIsFree(target) {
  if (target && target.closest && target.closest('.hbl div, .forml, textarea, .cmk')) return false;
  return S.reading || S.tool === 'select' || S.tool === 'laser' || (S.pencil.only && PENCIL_TOOLS.has(S.tool));
}
function doubleTapZoom(x, y) {
  const vr = viewer.getBoundingClientRect(), f = fitZoom();
  if (S.zoom > f * 1.15) setZoom(f, { x: x - vr.left, y: y - vr.top }, true);
  else setZoom(Math.min(ZMAX, Math.max(f * 2, 1.5)), { x: x - vr.left, y: y - vr.top });
}
viewer.addEventListener('touchstart', e => {
  const stylus = Array.from(e.changedTouches).some(t => t.touchType === 'stylus');
  if (stylus) {
    notePencil();
    const onField = e.target && e.target.closest && e.target.closest('.forml .ff, textarea');
    if (!onField && (PENCIL_TOOLS.has(S.tool) || S.tool === 'objects' || S.tool === 'select')) e.preventDefault();
    return;
  }
  const f = fingers(e.touches), now = performance.now();
  // Mehrfinger-Tippen erkennen: zwei Finger = rückgängig, drei = wiederholen
  if (!tap || f.length === 1) tap = { t0: now, n: f.length, start: new Map(), moved: false, z0: S.zoom, target: e.target };
  tap.n = Math.max(tap.n, f.length);
  for (const t of e.changedTouches) tap.start.set(t.identifier, [t.clientX, t.clientY]);
  if (f.length === 2) {
    e.preventDefault();
    if (!(drag && drag.ptype === 'pen')) cancelDrag();
    commitEdit();
    const [a, b] = f, m = tmid(a, b);
    S.pinch = { d0: Math.max(10, tdist(a, b)) };
    liveStart(m.x, m.y);
  } else if (f.length > 2) e.preventDefault();
}, { passive: false });
viewer.addEventListener('touchmove', e => {
  if (tap) for (const t of e.changedTouches) {
    const s = tap.start.get(t.identifier);
    if (s && Math.hypot(t.clientX - s[0], t.clientY - s[1]) > 12) tap.moved = true;
  }
  const f = fingers(e.touches);
  if (S.pinch && f.length === 2 && S.live) {
    e.preventDefault();
    const [a, b] = f, m = tmid(a, b);
    liveMove(S.live.z0 * tdist(a, b) / S.pinch.d0, m.x, m.y);
    return;
  }
  if (Array.from(e.touches).some(t => t.touchType === 'stylus') && e.cancelable) { e.preventDefault(); return; }
  if (S.touchDrag && e.cancelable) e.preventDefault();
}, { passive: false });
const endPinch = e => {
  const f = fingers(e.touches);
  if (f.length < 2 && S.pinch) { S.pinch = null; liveEnd(); }
  if (tap && f.length === 0) {
    const t = tap; tap = null;
    const quick = e.type === 'touchend' && !t.moved && performance.now() - t.t0 < 350 && Math.abs(S.zoom / t.z0 - 1) < 0.03;
    if (quick) {
      if (t.n === 2) { undo(); setMsg('Rückgängig (zwei Finger)'); }
      else if (t.n === 3) { redo(); setMsg('Wiederholt (drei Finger)'); }
      else if (t.n === 1) {
        const pt = [...t.start.values()][0], now = performance.now();
        if (lastTap && now - lastTap.t < 320 && Math.hypot(pt[0] - lastTap.x, pt[1] - lastTap.y) < 40 && fingerIsFree(t.target)) {
          lastTap = null; if (e.cancelable) e.preventDefault(); doubleTapZoom(pt[0], pt[1]);
        } else lastTap = { t: now, x: pt[0], y: pt[1] };
      }
    }
    if (!quick || t.n !== 1) lastTap = null;
  }
};
viewer.addEventListener('touchend', endPinch);
viewer.addEventListener('touchcancel', endPinch);
// Safari: Seiten-Zoom des Browsers unterdrücken, die App zoomt selbst
if (window.TouchEvent) for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });

/* ---------- Auswahl, Werkzeuge, Eigenschaften ---------- */
function selAnnot() {
  if (!S.sel) return null;
  const p = pageById(S.sel.pid);
  return (p && p.annots.find(a => a.id === S.sel.aid)) || null;
}
function select(pid, aid) {
  const prev = S.sel ? pageById(S.sel.pid) : S.msel ? pageById(S.msel.pid) : null;
  S.msel = null;
  S.sel = pid ? { pid, aid } : null;
  if (prev) drawAnnots(prev);
  if (pid && (!prev || prev.id !== pid)) drawAnnots(pageById(pid));
  renderProps();
}
function setTool(t) {
  commitEdit();
  if (S.qbar) { const qp = pageById(S.qbar.pid); S.qbar = null; if (qp) setTimeout(() => drawAnnots(qp), 0); }
  S.tool = t;
  if (t !== 'select' && (S.sel || S.msel)) setMulti(null, []);
  if (t !== 'objects' && (S.csel || S.hover)) { const hp = S.hover && pageById(S.hover.pid); S.hover = null; setCsel(null, []); if (hp) drawCUI(hp); }
  if ((t === 'objects' || t === 'edittext') && S.pages[S.cur]) analysisOf(S.pages[S.cur]).catch(() => toast('Die Inhalte dieser PDF lassen sich nicht auslesen (z. B. verschlüsselt).'));
  if (SNAP_TOOLS.has(t) && S.pages[S.cur]) analysisOf(S.pages[S.cur]).catch(() => {});
  if (tbCompact && TB_DEFAULT) { const g = groupOf(t), el = g && tbEl(t); if (el && el.classList.contains('gh')) { lsSet('pdfwb.tbrep.' + g, t); applyToolbar(); } }
  $$('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t)));
  pagesEl.dataset.tool = t;
  if (DRAW_TOOLS.has(t)) pagesEl.dataset.draw = ''; else delete pagesEl.dataset.draw;
  renderProps();
}
function propTarget() {
  if (S.editing) return { obj: S.editing.a, type: 'text', editing: true };
  if (S.msel) { const s = selectedAnnots(); if (s && s.list.length) return { obj: s.list.find(a => a.color) || s.list[0], objs: s.list, type: 'multi', isAnnot: true, multi: true }; }
  const a = selAnnot();
  if (a) return { obj: a, type: a.t, isAnnot: true };
  if (TP[S.tool]) return { obj: TP[S.tool], type: S.tool };
  return null;
}
function renderProps() {
  const cs = S.csel && S.tool === 'objects' ? S.csel.items : null;
  const oneText = cs && cs.length === 1 && cs[0].kind === 'text';
  $('#cEditBtn').hidden = !oneText;
  $('#cRotL').hidden = $('#cRotR').hidden = !cs;
  const selA = !cs && !S.cedit ? selAnnot() : null;
  $('#zFront').hidden = $('#zBack').hidden = !(selA || cs);
  $('#zUnder').hidden = !selA || selA.t === 'note';
  if (selA) $('#zUnder').setAttribute('aria-pressed', String(!!selA.under));
  $('#cMark').hidden = !cs;
  $('#cmtBtn').hidden = !selA;
  $('#copyBtn').hidden = !(selA || S.msel || cs);
  $('#pasteBtn').hidden = !S.clip;
  $('#cmtBtn').setAttribute('aria-pressed', String(!!(selA && (selA.comment || (selA.t === 'note' && selA.text)))));
  if (cs || S.cedit) {
    $$('[data-for]', propbar).forEach(el => { el.hidden = true; });
    $('#dupBtn').hidden = true; $('#delBtn').hidden = !cs;
    if (S.cedit) { $('#pTarget').textContent = 'PDF-Text bearbeiten'; $('#pHint').textContent = 'Enter übernimmt · Esc bricht ab · leer lassen entfernt die Zeile'; return; }
    const kinds = {};
    cs.forEach(it => { kinds[it.kind] = (kinds[it.kind] || 0) + 1; });
    $('#pTarget').textContent = cs.length === 1 ? 'Auswahl · ' + KIND_NAMES[cs[0].kind] : `Auswahl · ${cs.length} Elemente`;
    $('#pHint').textContent = (oneText ? `„${cs[0].text.slice(0, 50)}“ · Doppelklick bearbeitet` : Object.entries(kinds).map(([k, n]) => `${n}× ${KIND_NAMES[k]}`).join(' · ')) + ' · Ziehen verschiebt, Ecke skaliert, Entf entfernt';
    return;
  }
  const tg = propTarget();
  const type = tg ? tg.type : S.tool;
  const show = new Set(PROPS_OF[type] || []);
  $$('[data-for]', propbar).forEach(el => { el.hidden = !show.has(el.dataset.for); });
  const sel = !!selAnnot() || !!S.msel;
  $('#delBtn').hidden = !sel; $('#dupBtn').hidden = !sel;
  $('#pTarget').textContent = tg && tg.multi ? `Auswahl · ${tg.objs.length} Elemente` : tg && (tg.isAnnot || tg.editing) ? 'Auswahl · ' + (TOOL_NAMES[type] || type) + (type === 'mark' ? ' (' + { hl: 'Markieren', ul: 'Unterstreichen', so: 'Durchstreichen' }[tg.obj.kind] + ')' : '') : (TOOL_NAMES[S.tool] || '');
  let hint = '';
  if (tg && tg.multi) hint = 'Ziehen verschiebt alle · Strg+C kopiert · Entf löscht · Umschalt+Klick ändert die Auswahl';
  else if (tg && tg.isAnnot && type === 'mark') hint = tg.obj.text ? `„${tg.obj.text.length > 80 ? tg.obj.text.slice(0, 79) + '…' : tg.obj.text}“` + (tg.obj.comment ? ' · ' + tg.obj.comment.slice(0, 60) : '') : '';
  else if (tg && tg.isAnnot && type === 'img') hint = HINTS.img;
  else if (S.tool === 'text' && !(tg && tg.editing)) hint = 'Auf die Seite klicken, um Text zu schreiben · Strg+Enter oder Esc zum Abschließen';
  else if (!tg || !(tg.isAnnot || tg.editing)) hint = HINTS[S.tool] || '';
  $('#pHint').textContent = hint;
  if (!tg) return;
  const o = tg.obj;
  if (type === 'pen') {
    const k = o.kind || 'ball';
    $$('#penKind button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    $('#shapeChk').checked = !!TP.pen.shapes;
    $('#shapeChk').closest('label').hidden = !!tg.isAnnot;
  }
  if (type === 'eraser') { $('#eraseIn').value = o.size; $('#eraseOut').textContent = o.size + ' pt'; }
  if (type === 'measure') { $('#scaleSel').value = String(o.scale || 1); $('#unitSel').value = o.unit || S.prefs.unit; }
  if (o.color) {
    $$('.sw', $('#swatches')).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c.toLowerCase() === o.color.toLowerCase())));
    $('#colorPick').value = o.color;
  }
  if ('sw' in o) { $('#strokeIn').value = o.sw; $('#strokeOut').textContent = o.sw + ' pt'; }
  if ('op' in o) { $('#opIn').value = o.op; $('#opOut').textContent = o.op + ' %'; }
  if (type === 'stamp') $('#stampSel').value = STAMPS.some(s => s[0] === o.text) ? o.text : (o.text === today() ? '{datum}' : '');
  if ('font' in o) $('#bgSel').value = o.bg || '';
  if ('font' in o) { $('#fontSel').value = FONTS[o.font] ? o.font : 'Helvetica'; if (document.activeElement !== $('#sizeIn')) $('#sizeIn').value = o.size; $('#boldBtn').setAttribute('aria-pressed', String(!!o.bold)); $('#boldBtn').disabled = !!FONT(o.font).noBold; }
  const seg = (sel, v) => $$(sel + ' button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === (v || ''))));
  if (show.has('align')) seg('#alignSeg', o.align || 'left');
  if (show.has('fill')) seg('#fillSeg', o.fill);
  if (show.has('dash')) seg('#dashSeg', o.dash);
  if (type === 'pen') renderPenFavs(o);
}
function setProp(k, v, continuous) {
  const tg = propTarget(); if (!tg) return;
  if (tg.editing) {
    tg.obj[k] = v; S.editing.styled = true; TP.text[k] = v; styleTA();
  } else if (tg.multi) {
    if (!(continuous && S.propEdit)) pushHist();
    S.propEdit = !!continuous;
    tg.objs.forEach(o => { if (k in o) o[k] = v; });
    drawAnnots(pageById(S.msel.pid)); markDirty();
  } else if (tg.isAnnot) {
    if (!(continuous && S.propEdit)) pushHist();
    S.propEdit = !!continuous;
    tg.obj[k] = v;
    if (TP[tg.type] && k in TP[tg.type]) TP[tg.type][k] = v;
    drawAnnots(pageById(S.sel.pid)); markDirty();
  } else tg.obj[k] = v;
  renderProps();
}
/* ---------- Auswahl mehrerer eigener Elemente ---------- */
function selectedAnnots() {
  if (S.msel) { const p = pageById(S.msel.pid); return p ? { p, list: p.annots.filter(a => S.msel.ids.includes(a.id)) } : null; }
  const a = selAnnot(); return a ? { p: pageById(S.sel.pid), list: [a] } : null;
}
function setMulti(pid, ids) {
  const prevP = (S.msel && pageById(S.msel.pid)) || (S.sel && pageById(S.sel.pid));
  S.sel = null; S.msel = null;
  if (ids.length === 1) S.sel = { pid, aid: ids[0] };
  else if (ids.length > 1) S.msel = { pid, ids };
  if (prevP) drawAnnots(prevP);
  if (pid && (!prevP || prevP.id !== pid)) drawAnnots(pageById(pid));
  renderProps();
}
const unionBox = list => { const bs = list.map(bbox), x = Math.min(...bs.map(b => b.x)), y = Math.min(...bs.map(b => b.y)); return { x, y, w: Math.max(...bs.map(b => b.x + b.w)) - x, h: Math.max(...bs.map(b => b.y + b.h)) - y }; };
function restoreMulti(d) { d.orig.forEach(o => { const a = d.p.annots.find(x => x.id === o.id); if (a) Object.assign(a, clone(o)); }); if (S.hist.length) S.hist.pop(); updateUndo(); drawAnnots(d.p); }
function deleteSel() {
  const s = selectedAnnots(); if (!s) return;
  const ids = new Set(s.list.map(a => a.id));
  pushHist(); s.p.annots = s.p.annots.filter(x => !ids.has(x.id)); S.sel = null; S.msel = null;
  drawAnnots(s.p); markDirty(); renderProps();
  if (ids.size > 1) toast(`${ids.size} Elemente gelöscht`);
}

/* ---------- Kopieren und Einfügen ---------- */
async function writeSysClip(text) {
  if (!text) return false;
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
}
function copySelection(cut) {
  commitEdit();
  if (S.csel && S.tool === 'objects') { copyContent(); return true; }
  const s = selectedAnnots(); if (!s) return false;
  const text = s.list.map(a => (a.t === 'mark' ? a.text : a.text) || a.comment || '').filter(Boolean).join('\n');
  S.clip = { type: 'annots', pid: s.p.id, items: s.list.map(clone), n: 0, sysText: text, stale: false };
  writeSysClip(text);
  if (cut) deleteSel();
  const n = s.list.length;
  toast(cut ? (n === 1 ? 'Element ausgeschnitten' : `${n} Elemente ausgeschnitten`) : (n === 1 ? 'Element kopiert' : `${n} Elemente kopiert`) + (text ? ' (Text auch in der Zwischenablage)' : ''));
  renderProps();
  return true;
}
function pasteClip() {
  const c = S.clip, p = S.pages[S.cur]; if (!c || !p) return false;
  commitEdit();
  if (c.type === 'content') { pasteContent(c, p); return true; }
  c.n = (c.n || 0) + 1;
  const same = p.id === c.pid, off = same ? 12 * c.n : 0, [W, H] = dims(p);
  const items = c.items.map(o => { const a = translated(o, off, off); a.id = uid(); return a; });
  // auf kleineren Seiten in den sichtbaren Bereich schieben
  const u = unionBox(items), dx = Math.min(0, W - (u.x + u.w)) - Math.min(0, u.x), dy = Math.min(0, H - (u.y + u.h)) - Math.min(0, u.y);
  const placed = dx || dy ? items.map(a => ({ ...translated(a, dx, dy), id: a.id })) : items;
  pushHist(); p.annots.push(...placed); markDirty();
  if (S.tool !== 'select') setTool('select');
  setMulti(p.id, placed.map(a => a.id)); drawAnnots(p);
  toast(placed.length === 1 ? 'Eingefügt' : `${placed.length} Elemente eingefügt`);
  return true;
}
function duplicateSel() {
  const s = selectedAnnots(); if (!s) return;
  const items = s.list.map(o => { const a = translated(o, 12, 12); a.id = uid(); return a; });
  pushHist(); s.p.annots.push(...items); markDirty();
  setMulti(s.p.id, items.map(a => a.id));
}
/* PDF-Inhalte kopieren: auf derselben Seite als echte Vektor-Kopie, auf anderen Seiten als Bild */
async function copyContent() {
  const cs = S.csel; if (!cs) return;
  const p = pageById(cs.pid), u = cselBox(cs.items);
  const text = cs.items.filter(i => i.text).map(i => i.text).join('\n');
  const ids = cs.items.flatMap(i => i.ids);
  S.clip = { type: 'content', pid: p.id, ids, box: u, n: 0, sysText: text, stale: false, png: null };
  const clip = S.clip;
  writeSysClip(text);
  toast(`${cs.items.length === 1 ? 'Element' : cs.items.length + ' Elemente'} kopiert` + (text ? ' (Text auch in der Zwischenablage)' : ''));
  renderProps();
  try { clip.png = await renderObjects(p, ids, u, 3); } catch (e) { console.warn('Bild der Auswahl nicht erstellt', e); }
}
async function renderObjects(p, ids, box, scale) {
  const an = await analysisOf(p), keep = new Set(ids);
  const ce = newCE(p);
  ce.del = [...new Set([...ce.del, ...an.objects.filter(o => !keep.has(o.i)).map(o => o.i)])];
  ce.dup = ce.dup.filter(d => keep.has(d.id));
  const ld = await libDocOf(p.src), out = await PL.PDFDocument.create(), [pg] = await out.copyPages(ld, [p.idx]);
  out.addPage(pg); ENG.editPage(out, pg, an, ce); pg.node.delete(PL.PDFName.of('Annots'));
  const pdf = await PDFJS.getDocument({ data: await out.save(), isEvalSupported: false }).promise;
  try {
    const page = await pdf.getPage(1), vp = page.getViewport({ scale, rotation: rotOf(p), offsetX: -box.x * scale, offsetY: -box.y * scale });
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(box.w * scale)); c.height = Math.max(1, Math.ceil(box.h * scale));
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp, background: 'rgba(0,0,0,0)' }).promise;
    return { url: c.toDataURL('image/png'), w: c.width, h: c.height };
  } finally { pdf.destroy(); }
}
async function pasteContent(c, p) {
  c.n = (c.n || 0) + 1;
  if (p.id === c.pid) {
    const src = pageById(c.pid), T = moveMatrix(p, 12 * c.n, 12 * c.n, [c.box.x, c.box.y]);
    const ce = newCE(p), items = [];
    for (const i of c.ids) {
      const d = typeof i === 'string' && ce.dup.find(x => x.id === i);
      if (d) d.items.forEach(([j, A]) => items.push([j, ENG.mul(A, T)]));
      else if (typeof i === 'number') items.push([i, ENG.mul((src.ce && src.ce.tf && src.ce.tf[i]) || [1, 0, 0, 1, 0, 0], T)]);
    }
    if (!items.length) return;
    const id = uid('d');
    pushHist(); ce.dup.push({ id, items }); p.ce = ce;
    await applyCE(p);
    if (S.tool !== 'objects') setTool('objects');
    const fresh = cItems(p) || [];
    setCsel(p.id, fresh.filter(it => it.ids.includes(id)));
    toast('Kopie eingefügt · ziehen zum Verschieben');
    return;
  }
  if (!c.png) { toast('Die Kopie wird noch vorbereitet. Bitte gleich noch einmal einfügen.'); c.n--; return; }
  const id = registerImage(c.png.url, 'png', c.png.w, c.png.h), [W, H] = dims(p);
  const a = { id: uid(), t: 'img', img: id, x: clamp(c.box.x, 0, Math.max(0, W - c.box.w)), y: clamp(c.box.y, 0, Math.max(0, H - c.box.h)), w: c.box.w, h: c.box.h };
  pushHist(); p.annots.push(a); markDirty(); setTool('select'); setMulti(p.id, [a.id]);
  toast('Als Bild eingefügt (PDF-Inhalte lassen sich nur auf derselben Seite als Vektor kopieren)');
}
/* Zeichen, die die PDF-Standardschriften nicht kennen, lesbar ersetzen (für Rechenergebnisse) */
function winAnsiSafe(t) {
  const SUPD = '⁰¹²³⁴⁵⁶⁷⁸⁹', SUBD = '₀₁₂₃₄₅₆₇₈₉';
  return t.replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt').replace(/π/g, 'pi').replace(/≈/g, '~').replace(/≠/g, '!=').replace(/∞/g, 'unendlich')
    .replace(/[⁰⁴-⁹⁻]+/g, m => '^' + m.split('').map(c => (c === '⁻' ? '-' : SUPD.indexOf(c))).join(''))
    .replace(/[₀-₉]/g, c => SUBD.indexOf(c));
}
/* Text oder Bilder aus anderen Programmen einfügen */
function viewCenter(p) {
  const e = els.get(p.id), r = e.wrap.getBoundingClientRect(), v = viewer.getBoundingClientRect(), [W, H] = dims(p);
  const top = Math.max(r.top, v.top), bot = Math.min(r.bottom, v.bottom), left = Math.max(r.left, v.left), right = Math.min(r.right, v.right);
  return [bot > top && right > left ? ((left + right) / 2 - r.left) / S.zoom : W / 2, bot > top ? ((top + bot) / 2 - r.top) / S.zoom : H / 2];
}
function insertTextAnnot(text, p = S.pages[S.cur]) {
  if (!p || !text) return;
  const tp = TP.text, [cx, cy] = viewCenter(p), [W] = dims(p);
  const a = { id: uid(), t: 'text', x: 0, y: 0, text: text.replace(/\r/g, '').slice(0, 5000), color: tp.color, size: tp.size, font: tp.font, bold: tp.bold, bg: tp.bg || '' };
  const b = bbox(a); a.x = clamp(cx - b.w / 2, 4, Math.max(4, W - b.w - 4)); a.y = cy - b.h / 2;
  pushHist(); p.annots.push(a); markDirty(); setTool('select'); setMulti(p.id, [a.id]);
}

/* ---------- Zeiger ---------- */
function ptIn(e, el) { const r = el.svg.getBoundingClientRect(); return [(e.clientX - r.left) / S.zoom, (e.clientY - r.top) / S.zoom]; }
let drag = null;
/* Werkzeuge, die im Modus „Nur Pencil zeichnet“ nicht auf Finger reagieren */
const PENCIL_TOOLS = new Set(['laser', 'pen', 'eraser', 'hl', 'ul', 'so', 'rect', 'ellipse', 'line', 'arrow', 'measure', 'white', 'redact', 'check', 'cross', 'text', 'note', 'stamp']);
const pressureOf = e => (e.pointerType === 'pen' ? clamp(e.pressure || 0.5, 0.05, 1) : 0.5);
function notePencil() {
  if (S.pencil.seen) return;
  S.pencil.seen = true;
  const pref = lsGet('pdfwb.pencilOnly');
  setPencilOnly(pref == null ? true : pref === '1', true);
  $('#pencilChip').hidden = false;
  if (S.pencil.only) toast('Apple Pencil erkannt: Der Pencil zeichnet, Finger scrollen und zoomen');
}
function setPencilOnly(on, silent) {
  S.pencil.only = on;
  lsSet('pdfwb.pencilOnly', on ? '1' : '0');
  if (on) pagesEl.dataset.pencil = ''; else delete pagesEl.dataset.pencil;
  $('#mPencil').textContent = (on ? '✓ ' : '') + 'Nur Apple Pencil zeichnet';
  $('#pencilLbl').textContent = on ? 'Nur Pencil' : 'Pencil + Finger';
  $('#pencilChip').setAttribute('aria-pressed', String(on));
  if (!silent) toast(on ? 'Nur der Pencil zeichnet, Finger scrollen und zoomen' : 'Pencil und Finger zeichnen');
}
function hoverRing(p, pt, r) {
  for (const [id, e] of els) { const g = e.svg.querySelector('.draft'); if (g && (!p || id !== p.id) && g.firstChild && g.firstChild.classList && g.firstChild.classList.contains('hov')) g.innerHTML = ''; }
  if (!p) return;
  const e = els.get(p.id); if (!e) return;
  $('.draft', e.svg).innerHTML = `<circle class="hov" cx="${r2(pt[0])}" cy="${r2(pt[1])}" r="${r2(Math.max(r, 1.5))}"/>`;
}
/* ---------- Laserpointer: leuchtende Spur, die nach einer knappen Sekunde verblasst (nichts wird gespeichert) ---------- */
const laser = { cv: null, pts: [], dot: null, raf: 0, down: false };
function laserCanvas() {
  if (!laser.cv) {
    laser.cv = document.createElement('canvas');
    laser.cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:60';
    document.body.appendChild(laser.cv);
  }
  const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (laser.cv.width !== w || laser.cv.height !== h) { laser.cv.width = w; laser.cv.height = h; }
  return laser.cv;
}
function laserAdd(e, pressed) {
  const now = performance.now();
  const evs = pressed && e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  for (const ce of evs.length ? evs : [e]) { const q = [ce.clientX, ce.clientY, now]; if (pressed) laser.pts.push(q); laser.dot = q; }
  if (!laser.raf) laser.raf = requestAnimationFrame(laserDraw);
}
function laserDraw() {
  laser.raf = 0;
  const cv = laserCanvas(), ctx = cv.getContext('2d'), dpr = cv.width / innerWidth, now = performance.now(), LIFE = 850;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  laser.pts = laser.pts.filter(q => now - q[2] < LIFE);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 1; i < laser.pts.length; i++) {
    const a = laser.pts[i - 1], b = laser.pts[i];
    if (b[2] - a[2] > 120) continue; // neue Spur
    const k = 1 - (now - b[2]) / LIFE;
    ctx.strokeStyle = `rgba(255,40,60,${(k * 0.9).toFixed(3)})`; ctx.shadowColor = 'rgba(255,30,50,.9)'; ctx.shadowBlur = 14 * k;
    ctx.lineWidth = 2 + 4 * k;
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  const d = laser.dot;
  if (d && (laser.down || now - d[2] < 1200)) {
    ctx.shadowColor = 'rgba(255,30,50,.95)'; ctx.shadowBlur = 18;
    ctx.fillStyle = '#ff2b44'; ctx.beginPath(); ctx.arc(d[0], d[1], laser.down ? 7 : 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(d[0], d[1], 2.2, 0, Math.PI * 2); ctx.fill();
  }
  if (laser.pts.length || (d && now - d[2] < 1200) || laser.down) laser.raf = requestAnimationFrame(laserDraw);
  else ctx.clearRect(0, 0, innerWidth, innerHeight);
}
pagesEl.addEventListener('pointerdown', e => {
  if (S.viewonly && S.tool !== 'laser') return; // nur ansehen
  if (S.tool === 'laser' && e.button === 0 && !S.pinch && !(e.pointerType === 'touch' && (!e.isPrimary || S.pencil.only))) {
    e.preventDefault(); if (drag) endDrag();
    drag = { mode: 'laser', pointerId: e.pointerId }; laser.down = true; laserAdd(e, true);
    return;
  }
  const stylusErase = e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32));
  if ((e.button !== 0 && !stylusErase) || e.target.closest('textarea') || e.target.closest('.forml .ff')) return;
  if (e.pointerType === 'pen') notePencil();
  if (drag && drag.pointerId !== e.pointerId) return;
  if (drag) endDrag();
  if ((e.pointerType === 'touch' && !e.isPrimary) || S.pinch) return;
  // Handballen-Erkennung: Finger zeichnen nicht, wenn nur der Pencil zeichnen soll
  if (S.pencil.only && e.pointerType === 'touch' && PENCIL_TOOLS.has(S.tool)) return;
  const wrap = e.target.closest('.page');
  if (!wrap) { if (S.editing) commitEdit(); else if (S.tool === 'select') select(null); return; }
  const p = pageById(wrap.dataset.id), el = els.get(p.id), pt = ptIn(e, el);
  hoverRing(null);
  setCurrent(S.pages.indexOf(p));
  if (S.cedit) { commitEdit(); return; }
  if (S.editing) { commitEdit(); if (S.tool === 'text') return; }
  const t = stylusErase ? 'eraser' : S.tool;
  if (t === 'eraser') {
    e.preventDefault();
    drag = { mode: 'erase', p, pointerId: e.pointerId, last: pt, removed: 0 };
    eraseAt(drag, pt);
    return;
  }
  if (t === 'objects') {
    e.preventDefault();
    if (S.csel && S.csel.pid === p.id && onCselHandle(pt)) {
      drag = { mode: 'cresize', p, pointerId: e.pointerId, start: pt, u: cselBox(), items: S.csel.items, k: 1 };
      S.touchDrag = e.pointerType === 'touch';
      return;
    }
    const startMove = items => {
      drag = { mode: 'cmove', p, pointerId: e.pointerId, start: pt, items, dx: 0, dy: 0, moved: false, lines: snapLines(p, new Set(items.flatMap(i => i.ids))) };
      S.touchDrag = e.pointerType === 'touch';
    };
    // Innerhalb der Auswahl ziehen verschiebt, sonst Rahmen aufziehen (Antippen wählt ein Element)
    if (S.csel && S.csel.pid === p.id && inCsel(pt) && !e.shiftKey) { startMove(S.csel.items); return; }
    drag = { mode: 'marquee', p, pointerId: e.pointerId, start: pt, shift: e.shiftKey, moved: false, r: null };
    return;
  }
  if (t === 'select') {
    const a = selAnnot();
    if (a && S.sel.pid === p.id) {
      const b = bbox(a), pad = 3 / S.zoom, hs = (COARSE ? 20 : 10) / S.zoom;
      if (a.t !== 'note' && Math.abs(pt[0] - (b.x + b.w + pad)) <= hs && Math.abs(pt[1] - (b.y + b.h + pad)) <= hs) {
        drag = { mode: 'resize', p, pointerId: e.pointerId, a, orig: clone(a), ob: b, start: pt, moved: false }; S.touchDrag = e.pointerType === 'touch'; e.preventDefault(); return;
      }
    }
    // Mehrfachauswahl: in die Auswahl tippen und ziehen verschiebt alle
    if (S.msel && S.msel.pid === p.id && !e.shiftKey) {
      const list = p.annots.filter(x => S.msel.ids.includes(x.id)), u = unionBox(list), tol = 4 / S.zoom;
      if (pt[0] >= u.x - tol && pt[0] <= u.x + u.w + tol && pt[1] >= u.y - tol && pt[1] <= u.y + u.h + tol) {
        drag = { mode: 'mmove', p, pointerId: e.pointerId, list, orig: list.map(clone), start: pt, moved: false, lines: snapLines(p, null, null, new Set(S.msel.ids)) };
        S.touchDrag = e.pointerType === 'touch'; e.preventDefault(); return;
      }
    }
    const hit = hitTest(p, pt);
    if (hit && (e.shiftKey || e.metaKey || e.ctrlKey)) {
      const cur = S.msel && S.msel.pid === p.id ? S.msel.ids.slice() : S.sel && S.sel.pid === p.id ? [S.sel.aid] : [];
      const k = cur.indexOf(hit.id); if (k >= 0) cur.splice(k, 1); else cur.push(hit.id);
      setMulti(p.id, cur); e.preventDefault(); return;
    }
    if (hit) {
      const was = S.sel && S.sel.aid === hit.id;
      if (S.msel) S.msel = null;
      select(p.id, hit.id); drag = { mode: 'move', p, pointerId: e.pointerId, a: hit, orig: clone(hit), start: pt, moved: false, tapNote: hit.t === 'note' && was, lines: snapLines(p, null, hit) };
      S.touchDrag = e.pointerType === 'touch'; e.preventDefault();
    } else if (e.pointerType !== 'touch') {
      // Rahmen aufziehen wählt mehrere Elemente
      e.preventDefault();
      drag = { mode: 'amarq', p, pointerId: e.pointerId, start: pt, moved: false, r: null, add: e.shiftKey };
    } else setMulti(null, []);
    return;
  }
  if (t === 'note') {
    e.preventDefault();
    const hit = hitTest(p, pt, 'note');
    if (hit) { editNote(p, hit); return; }
    const a = { id: uid(), t: 'note', x: pt[0] - NOTE / 2, y: pt[1] - NOTE / 2, text: '', color: TP.note.color };
    editNote(p, a, true);
    return;
  }
  if (t === 'stamp') {
    e.preventDefault();
    const tp = TP.stamp, a = { id: uid(), t: 'stamp', x: 0, y: 0, text: tp.text === '{datum}' ? today() : tp.text, color: tp.color, size: 14 };
    const g = stampGeom(a); a.x = pt[0] - g.w / 2; a.y = pt[1] - g.h / 2;
    pushHist(); p.annots.push(a); markDirty(); setTool('select'); select(p.id, a.id); drawAnnots(p);
    return;
  }
  e.preventDefault();
  if (t === 'text') {
    const hit = hitTest(p, pt, 'text');
    if (hit) editText(p, hit, false);
    else { const tp = TP.text; editText(p, { id: uid(), t: 'text', x: pt[0], y: pt[1] - tp.size * 0.65, text: '', color: tp.color, size: tp.size, font: tp.font, bold: tp.bold, bg: tp.bg || '' }, true); }
    return;
  }
  if (t === 'edittext') {
    analysisOf(p).then(() => {
      const it = itemAt(p, pt, 'text');
      if (it) editContentText(p, it); else toast('An dieser Stelle wurde kein Text gefunden.');
    }, () => replaceTextAt(p, pt));
    return;
  }
  if (t === 'check' || t === 'cross') {
    const tp = TP[t], s = 14;
    pushHist(); p.annots.push({ id: uid(), t, x: pt[0] - s / 2, y: pt[1] - s / 2, s, color: tp.color, sw: tp.sw });
    drawAnnots(p); markDirty(); return;
  }
  // Markieren, Unterstreichen, Durchstreichen: auf Text beginnen = Text auswählen wie in Acrobat
  if (SNAP_TOOLS.has(t)) {
    // Finger und Pencil treffen nicht so genau wie die Maus: größere Toleranz
    const ch = charsOf(p), i = ch ? charAt(ch, pt, (e.pointerType === 'mouse' ? 3 : 9) / S.zoom) : -1;
    if (i >= 0) { drag = { mode: 'tsel', p, pointerId: e.pointerId, tool: t, ch, i0: i, i1: i, start: pt, moved: false, ptype: e.pointerType }; return; }
  }
  const tp = TP[t] || {};
  let a;
  if (t === 'pen') a = { id: uid(), t, kind: tp.kind, pts: [[r2(pt[0]), r2(pt[1]), r2(pressureOf(e))]], color: tp.color, sw: tp.sw, op: tp.op };
  else if (t === 'line' || t === 'arrow') a = { id: uid(), t, x1: pt[0], y1: pt[1], x2: pt[0], y2: pt[1], color: tp.color, sw: tp.sw, ...(tp.dash ? { dash: tp.dash } : {}) };
  else if (t === 'measure') a = { id: uid(), t, x1: pt[0], y1: pt[1], x2: pt[0], y2: pt[1], color: tp.color, sw: tp.sw, scale: tp.scale, unit: tp.unit };
  else if (t === 'ul' || t === 'so') a = { id: uid(), t: 'line', x1: pt[0], y1: pt[1], x2: pt[0], y2: pt[1], color: tp.color, sw: 1.5 };
  else if (t === 'hl') a = { id: uid(), t, x: pt[0], y: pt[1], w: 0, h: 0, color: tp.color, op: tp.op };
  else if (t === 'white' || t === 'redact') a = { id: uid(), t, x: pt[0], y: pt[1], w: 0, h: 0 };
  else a = { id: uid(), t, x: pt[0], y: pt[1], w: 0, h: 0, color: tp.color, sw: tp.sw, ...(tp.fill ? { fill: tp.fill } : {}), ...(tp.dash ? { dash: tp.dash } : {}) };
  drag = { mode: 'draw', p, pointerId: e.pointerId, a, start: pt, tool: t, horiz: t === 'ul' || t === 'so', ptype: e.pointerType };
  if (SNAP_TOOLS.has(t)) analysisOf(p).catch(() => {});
  if (t === 'redact') analysisOf(p).catch(() => {});
});

/* Radierer: entfernt eigene Elemente, die er berührt (auch zwischen zwei Bewegungspunkten) */
function eraseAt(d, pt) {
  const p = d.p, r = TP.eraser.size / 2;
  const steps = Math.max(1, Math.ceil(Math.hypot(pt[0] - d.last[0], pt[1] - d.last[1]) / Math.max(r / 2, 1)));
  const hitIds = new Set();
  for (let s = 1; s <= steps; s++) {
    const q = [d.last[0] + (pt[0] - d.last[0]) * s / steps, d.last[1] + (pt[1] - d.last[1]) * s / steps];
    for (const a of p.annots) if (!hitIds.has(a.id) && hitsAnnot(a, q, r)) hitIds.add(a.id);
  }
  d.last = pt;
  if (hitIds.size) {
    if (!d.removed) pushHist();
    d.removed += hitIds.size;
    p.annots = p.annots.filter(a => !hitIds.has(a.id));
    if (S.sel && hitIds.has(S.sel.aid)) S.sel = null;
    drawAnnots(p); markDirty();
  }
  const e = els.get(p.id);
  if (e) $('.draft', e.svg).innerHTML = `<circle class="hov" cx="${r2(pt[0])}" cy="${r2(pt[1])}" r="${r2(r)}"/>`;
}

/* Formerkennung: Strich kurz halten → gerade Linie, Rechteck oder Ellipse */
function recognizeShape(a) {
  // Punkte ausdünnen und das Zittern am Ende (beim Halten) abschneiden, sonst wirkt der Strich krumm und zu lang
  const step = 3 / Math.max(S.zoom, 0.5), P = [];
  for (const q of a.pts) { const l = P[P.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) >= step) P.push(q); }
  const last = a.pts[a.pts.length - 1], tail = 7 / Math.max(S.zoom, 0.5);
  while (P.length > 2 && Math.hypot(P[P.length - 1][0] - last[0], P[P.length - 1][1] - last[1]) < tail) P.pop();
  P.push(last);
  if (P.length < 3) return null;
  let len = 0;
  for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const b = bbox(a), size = Math.max(b.w, b.h);
  if (size < 12 / Math.max(S.zoom, 0.5)) return null;
  const f = P[0], l = P[P.length - 1], chord = Math.hypot(l[0] - f[0], l[1] - f[1]);
  const avgP = P.reduce((s, q) => s + (q[2] == null ? 0.5 : q[2]), 0) / P.length;
  if (chord / len > 0.88) {
    const dev = Math.max(...P.map(q => distSeg(q, f, l)));
    if (dev < Math.max(3, chord * 0.09)) return { ...a, pts: [[f[0], f[1], r2(avgP)], [l[0], l[1], r2(avgP)]] };
  }
  if (penKind(a) === 'marker' || chord > 0.25 * size || b.w < 10 || b.h < 10) return null;
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w / 2, ry = b.h / 2;
  let ee = 0, re = 0;
  for (const [x, y] of P) {
    ee += Math.abs(Math.hypot((x - cx) / rx, (y - cy) / ry) - 1);
    re += Math.min(Math.abs(x - b.x), Math.abs(x - b.x - b.w), Math.abs(y - b.y), Math.abs(y - b.y - b.h)) / Math.min(b.w, b.h);
  }
  ee /= P.length; re /= P.length;
  const se = ee / 0.11, sr = re / 0.055;
  if (Math.min(se, sr) > 1) return null;
  const sw = penKind(a) === 'fount' ? Math.max(0.5, r2(a.sw * 0.8)) : a.sw;
  return { id: a.id, t: sr < se ? 'rect' : 'ellipse', x: b.x, y: b.y, w: b.w, h: b.h, color: a.color, sw };
}
function tryShape(d) {
  if (drag !== d || d.shaped || !TP.pen.shapes) return;
  const s = recognizeShape(d.a);
  if (!s) return;
  d.a = s; d.shaped = true;
  drawDraft(d.p, s);
  if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* egal */ }
  setMsg(s.t === 'pen' ? 'Gerade Linie erkannt' : s.t === 'rect' ? 'Rechteck erkannt' : 'Ellipse erkannt');
}
window.addEventListener('pointermove', e => {
  if (drag && drag.pointerId != null && e.pointerId !== drag.pointerId) return;
  // verlorenes pointerup (Stift oder Maus schon abgehoben): Ziehen sauber beenden
  if (drag && e.buttons === 0 && (e.pointerType === 'mouse' || (e.pointerType === 'pen' && !e.pressure))) { S.touchDrag = false; endDrag(); return; }
  if (!drag) {
    if (S.tool === 'laser' && (e.pointerType === 'mouse' || (e.pointerType === 'pen' && !e.buttons)) && e.target.closest && e.target.closest('#pages')) laserAdd(e, false);
    const w = e.target && e.target.closest ? e.target.closest('.page') : null;
    let hov = null;
    if (w) {
      const p = pageById(w.dataset.id), pt = ptIn(e, els.get(w.dataset.id));
      $('#stCursor').textContent = `x ${fmtLen(pt[0], S.prefs.unit, 1, 0)} · y ${fmtLen(pt[1], S.prefs.unit, 1, 0)}`;
      if (p && !S.cedit && (S.tool === 'objects' || S.tool === 'edittext')) { const it = itemAt(p, pt, S.tool === 'edittext' ? 'text' : null); if (it) hov = { pid: p.id, it }; }
      // Pencil-Hover (iPad mit Hover-Unterstützung): Vorschau der Spitze
      if (e.pointerType === 'pen' && !e.buttons && p) {
        const r = S.tool === 'eraser' ? TP.eraser.size / 2 : S.tool === 'pen' ? TP.pen.sw / 2 : S.tool === 'hl' ? 4 : 0;
        if (r) hoverRing(p, pt, r); else hoverRing(null);
      }
    } else { $('#stCursor').textContent = ''; if (e.pointerType === 'pen') hoverRing(null); }
    const prevHov = S.hover;
    if ((prevHov && prevHov.it) !== (hov && hov.it)) {
      S.hover = hov;
      if (prevHov) drawCUI(pageById(prevHov.pid));
      if (hov && (!prevHov || prevHov.pid !== hov.pid)) drawCUI(pageById(hov.pid));
    }
    return;
  }
  if (drag.mode === 'laser') { laserAdd(e, true); return; }
  const el = els.get(drag.p.id); if (!el) return;
  const pt = ptIn(e, el), a = drag.a;
  if (drag.mode === 'erase') {
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ce of evs.length ? evs : [e]) eraseAt(drag, ptIn(ce, el));
    return;
  }
  if (drag.mode === 'amarq') {
    const x = Math.min(pt[0], drag.start[0]), y = Math.min(pt[1], drag.start[1]), w = Math.abs(pt[0] - drag.start[0]), h = Math.abs(pt[1] - drag.start[1]);
    if (!drag.moved && Math.hypot(w, h) * S.zoom < 4) return;
    drag.moved = true; drag.r = { x, y, w, h };
    $('.draft', el.svg).innerHTML = `<rect class="marq" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"/>`;
    return;
  }
  if (drag.mode === 'mmove') {
    let dx = pt[0] - drag.start[0], dy = pt[1] - drag.start[1];
    if (!drag.moved) { if (Math.hypot(dx, dy) * S.zoom < 2) return; pushHist(); drag.moved = true; }
    const u = unionBox(drag.orig), sn = snapBox(drag.lines, { x: u.x + dx, y: u.y + dy, w: u.w, h: u.h }, e.altKey);
    dx += sn.dx; dy += sn.dy;
    drag.orig.forEach((o, k) => Object.assign(drag.list[k], translated(o, dx, dy)));
    drawAnnots(drag.p);
    if (sn.svg) $('.draft', el.svg).innerHTML = sn.svg;
    return;
  }
  if (drag.mode === 'tsel') {
    if (!drag.moved && Math.hypot(pt[0] - drag.start[0], pt[1] - drag.start[1]) * S.zoom < 4) return;
    drag.moved = true;
    const j = nearestChar(drag.ch, pt); if (j >= 0) drag.i1 = j;
    const m = markFromChars(drag.ch, drag.i0, drag.i1), tp = TP[drag.tool];
    $('.draft', el.svg).innerHTML = m ? annotSVG({ t: 'mark', kind: drag.tool, rects: m.rects, color: tp.color, op: tp.op || 40, vert: rotOf(drag.p) % 180 !== 0 }) : '';
    if (m) $('#stMsg').textContent = `„${m.text.length > 70 ? m.text.slice(0, 69) + '…' : m.text}“`;
    return;
  }
  if (drag.mode === 'cmove') {
    let dx = pt[0] - drag.start[0], dy = pt[1] - drag.start[1];
    if (!drag.moved && Math.hypot(dx, dy) * S.zoom < 4) return;
    drag.moved = true;
    const u = cselBox(drag.items), sn = snapBox(drag.lines, { x: u.x + dx, y: u.y + dy, w: u.w, h: u.h }, e.altKey);
    dx += sn.dx; dy += sn.dy; drag.dx = dx; drag.dy = dy;
    showGhost(drag.p, drag.items, dx, dy, 1);
    $('.draft', el.svg).innerHTML = sn.svg;
    $('#stCursor').textContent = `Δ ${Math.round(dx * 25.4 / 72)} · ${Math.round(dy * 25.4 / 72)} mm`;
    return;
  }
  if (drag.mode === 'cresize') {
    const u = drag.u;
    drag.k = clamp(Math.max((pt[0] - u.x) / Math.max(u.w, 1), (pt[1] - u.y) / Math.max(u.h, 1)), 0.1, 10);
    showGhost(drag.p, drag.items, 0, 0, drag.k);
    $('#stCursor').textContent = `${Math.round(drag.k * 100)} %`;
    return;
  }
  if (drag.mode === 'marquee') {
    const x = Math.min(pt[0], drag.start[0]), y = Math.min(pt[1], drag.start[1]), w = Math.abs(pt[0] - drag.start[0]), h = Math.abs(pt[1] - drag.start[1]);
    if (!drag.moved && Math.hypot(w, h) * S.zoom < 4) return;
    drag.moved = true; drag.r = { x, y, w, h };
    $('.draft', el.svg).innerHTML = `<rect class="marq" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"/>`;
    return;
  }
  if (drag.mode === 'draw') {
    if (drag.shaped) {
      // nach der Formerkennung: gerade Linie folgt noch dem Stift, Rechteck und Ellipse bleiben
      if (a.t === 'pen' && a.pts.length === 2) { a.pts[1] = [r2(pt[0]), r2(pt[1]), a.pts[1][2]]; drawDraft(drag.p, a); }
      return;
    }
    if (a.t === 'pen') {
      // alle Zwischenpunkte des Pencil (bis 240 Hz) für glatte Linien
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      let movedFar = false;
      for (const ce of evs.length ? evs : [e]) {
        const q = ptIn(ce, el), l = a.pts[a.pts.length - 1], dist = Math.hypot(q[0] - l[0], q[1] - l[1]);
        if (dist > 0.5 / S.zoom) a.pts.push([r2(q[0]), r2(q[1]), r2(pressureOf(ce))]);
        // Halten erkennen: der Pencil zittert beim Stillhalten um 1–3 px, erst echte Bewegung startet die Zeit neu
        if (!drag.anchor || Math.hypot(q[0] - drag.anchor[0], q[1] - drag.anchor[1]) * S.zoom > 6) { drag.anchor = q; movedFar = true; }
      }
      if (movedFar || !drag.hold) {
        clearTimeout(drag.hold);
        const d = drag;
        if (TP.pen.shapes) d.hold = setTimeout(() => tryShape(d), 500);
      }
      drawDraft(drag.p, a);
      return;
    } else if (a.t === 'line' || a.t === 'arrow' || a.t === 'measure') {
      let [x, y] = pt;
      if (drag.horiz) y = a.y1;
      else if (e.shiftKey) {
        const dx = x - a.x1, dy = y - a.y1, ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4), len = Math.hypot(dx, dy);
        x = a.x1 + len * Math.cos(ang); y = a.y1 + len * Math.sin(ang);
      }
      a.x2 = x; a.y2 = y;
    } else {
      let w = pt[0] - drag.start[0], h = pt[1] - drag.start[1];
      if (e.shiftKey && a.t !== 'hl') { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m; }
      a.x = Math.min(drag.start[0], drag.start[0] + w); a.y = Math.min(drag.start[1], drag.start[1] + h);
      a.w = Math.abs(w); a.h = Math.abs(h);
    }
    drawDraft(drag.p, a);
    return;
  }
  const dx = pt[0] - drag.start[0], dy = pt[1] - drag.start[1];
  if (!drag.moved) { if (Math.hypot(dx, dy) * S.zoom < 2) return; pushHist(); drag.moved = true; }
  let next, guides = '';
  if (drag.mode === 'move') {
    next = translated(drag.orig, dx, dy);
    if (drag.lines) {
      const sn = snapBox(drag.lines, bbox(next), e.altKey);
      if (sn.dx || sn.dy) next = translated(drag.orig, dx + sn.dx, dy + sn.dy);
      guides = sn.svg;
    }
  } else {
    const ob = drag.ob;
    let nw = Math.max(4, ob.w + dx), nh = Math.max(4, ob.h + dy);
    if (['text', 'img', 'check', 'cross', 'stamp', 'wm', 'note'].includes(a.t) || e.shiftKey) { const f = Math.max(nw / ob.w, nh / ob.h); nw = ob.w * f; nh = ob.h * f; }
    next = scaled(drag.orig, ob, nw / ob.w, nh / ob.h);
  }
  Object.assign(a, next);
  drawAnnots(drag.p);
  if (guides) $('.draft', el.svg).innerHTML = guides;
});
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  clearTimeout(d.hold);
  if (d.mode === 'laser') { laser.down = false; if (!laser.raf) laser.raf = requestAnimationFrame(laserDraw); return; }
  if (d.mode === 'amarq') {
    drawDraft(d.p, null);
    if (!d.moved) { setMulti(null, []); return; }
    const r = d.r, cur = d.add && S.msel && S.msel.pid === d.p.id ? S.msel.ids.slice() : d.add && S.sel && S.sel.pid === d.p.id ? [S.sel.aid] : [];
    for (const a of d.p.annots) {
      const b = bbox(a), ix = Math.max(0, Math.min(b.x + b.w, r.x + r.w) - Math.max(b.x, r.x)), iy = Math.max(0, Math.min(b.y + b.h, r.y + r.h) - Math.max(b.y, r.y));
      if (ix * iy >= 0.5 * Math.max(b.w, 1) * Math.max(b.h, 1) && !cur.includes(a.id)) cur.push(a.id);
    }
    setMulti(d.p.id, cur);
    if (!cur.length) toast('Im Rahmen liegt kein eigenes Element.');
    return;
  }
  if (d.mode === 'mmove') { drawDraft(d.p, null); if (d.moved) markDirty(); return; }
  if (d.mode === 'tsel') {
    drawDraft(d.p, null);
    if (d.moved) createMark(d.p, d.ch, d.i0, d.i1, d.tool); else snapToText(d.p, d.start, d.tool);
    return;
  }
  if (d.mode === 'erase') {
    drawDraft(d.p, null);
    if (d.removed) setMsg(d.removed === 1 ? '1 Element gelöscht' : `${d.removed} Elemente gelöscht`);
    return;
  }
  if (d.mode === 'draw' && d.a.t === 'redact') {
    drawDraft(d.p, null);
    if (d.a.w > 2 && d.a.h > 2) applyRedaction(d.p, d.a);
    return;
  }
  if (d.mode === 'cmove') {
    drawDraft(d.p, null);
    if (!d.moved) { const it = itemAt(d.p, d.start); if (it && d.items.length > 1) setCsel(d.p.id, [it]); return; }
    transformContent(d.p, d.items, moveMatrix(d.p, d.dx, d.dy, d.start)).finally(hideGhost);
    return;
  }
  if (d.mode === 'cresize') {
    if (Math.abs(d.k - 1) < 0.01) { hideGhost(); return; }
    transformContent(d.p, d.items, scaleMatrix(d.p, d.k, [d.u.x, d.u.y])).finally(hideGhost);
    return;
  }
  if (d.mode === 'marquee') {
    drawDraft(d.p, null);
    const items = cItems(d.p);
    if (!items) { toast('Die Seite wird noch analysiert. Bitte gleich noch einmal klicken.'); return; }
    const cur = S.csel && S.csel.pid === d.p.id && d.shift ? S.csel.items.slice() : [];
    if (!d.moved) {
      const it = itemAt(d.p, d.start);
      if (!it) { if (!d.shift) setCsel(null, []); return; }
      const k = cur.indexOf(it);
      if (d.shift) { if (k >= 0) cur.splice(k, 1); else cur.push(it); setCsel(d.p.id, cur); }
      else setCsel(d.p.id, [it]);
      return;
    }
    const r = d.r;
    const picked = items.filter(it => {
      const b = it.box, ix = Math.max(0, Math.min(b.x + b.w, r.x + r.w) - Math.max(b.x, r.x)), iy = Math.max(0, Math.min(b.y + b.h, r.y + r.h) - Math.max(b.y, r.y));
      const area = Math.max(b.w, 0.5) * Math.max(b.h, 0.5);
      return (Math.max(ix, 0.5) * Math.max(iy, 0.5)) / area >= 0.7 && ix > 0 && iy > 0;
    });
    for (const it of picked) if (!cur.includes(it)) cur.push(it);
    setCsel(d.p.id, cur);
    if (!picked.length) toast('Im Rahmen liegt kein Element vollständig.');
    return;
  }
  if (d.mode === 'draw') {
    drawDraft(d.p, null);
    const a = d.a;
    // mit dem Markier-Werkzeug über Text gezogen: Markierung rastet auf die Zeichen ein
    if (SNAP_TOOLS.has(d.tool) && markRegion(d.p, a, d.tool)) return;
    const ok = a.t === 'pen' ? a.pts.length >= 1 : (a.t === 'line' || a.t === 'arrow' || a.t === 'measure') ? Math.hypot(a.x2 - a.x1, a.y2 - a.y1) > 2 : a.w > 2 && a.h > 2;
    if (ok) { pushHist(); d.p.annots.push(a); markDirty(); drawAnnots(d.p); }
    else if (SNAP_TOOLS.has(d.tool)) snapToText(d.p, d.start, d.tool);
  } else if (d.moved) { drawDraft(d.p, null); markDirty(); renderProps(); }
  else if (d.tapNote) editNote(d.p, d.a);
}
function cancelDrag(e) {
  if (e && e.pointerId != null && drag && drag.pointerId != null && e.pointerId !== drag.pointerId) return;
  S.touchDrag = false;
  if (!drag) return;
  const d = drag; drag = null;
  clearTimeout(d.hold);
  if (d.mode === 'laser') { laser.down = false; return; }
  if (d.mode === 'erase') { drawDraft(d.p, null); return; }
  // ein Pencil-Strich, den Safari abbricht, bleibt erhalten
  if (d.mode === 'draw' && d.ptype === 'pen' && d.a.t === 'pen' && d.a.pts.length > 2) { drag = d; endDrag(); return; }
  // eine begonnene Textauswahl wird trotzdem markiert
  if (d.mode === 'tsel' && d.moved) { drag = d; endDrag(); return; }
  if (['draw', 'marquee', 'cmove', 'cresize', 'tsel', 'amarq', 'mmove'].includes(d.mode)) { drawDraft(d.p, null); hideGhost(); if (d.mode === 'mmove' && d.moved) restoreMulti(d); }
  else if (d.moved) { Object.assign(d.a, d.orig); if (S.hist.length) S.hist.pop(); updateUndo(); drawAnnots(d.p); }
}
window.addEventListener('pointerup', e => {
  if (drag && drag.pointerId != null && e.pointerId !== drag.pointerId) return;
  S.touchDrag = false; endDrag();
});
window.addEventListener('pointercancel', cancelDrag);
pagesEl.addEventListener('pointerleave', e => { if (e.pointerType === 'pen' && !drag) hoverRing(null); });

/* Schwärzen: schwarzer Balken plus dauerhaftes Entfernen der Inhalte darunter */
async function applyRedaction(p, a) {
  const f = d2u(p), c1 = f(a.x, a.y), c2 = f(a.x + a.w, a.y + a.h);
  const rect = [Math.min(c1[0], c2[0]), Math.min(c1[1], c2[1]), Math.max(c1[0], c2[0]), Math.max(c1[1], c2[1])].map(r2);
  pushHist();
  p.annots.push(a);
  const ce = newCE(p); ce.red.push(rect); p.ce = ce;
  drawAnnots(p);
  await applyCE(p);
  toast('Geschwärzt: Der Inhalt darunter ist aus der PDF entfernt');
}

/* Rahmen oder Strich über Text → Textmarkierung der getroffenen Zeichen */
function markRegion(p, a, tool) {
  const ch = charsOf(p); if (!ch || !ch.flat.length) return false;
  const r = a.t === 'line' ? { x: Math.min(a.x1, a.x2), y: Math.min(a.y1, a.y2), w: Math.abs(a.x2 - a.x1), h: Math.abs(a.y2 - a.y1) } : { x: a.x, y: a.y, w: a.w, h: a.h };
  if (r.w < 3 && r.h < 3) return false;
  let hit = [];
  ch.flat.forEach((c, k) => {
    if (!c.ch.trim()) return;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2, pad = Math.max(2, c.h * 0.45);
    if (cx >= r.x && cx <= r.x + r.w && cy >= r.y - pad && cy <= r.y + r.h + pad) hit.push(k);
  });
  if (!hit.length) return false;
  const hs = hit.map(k => ch.flat[k].h).sort((x, y) => x - y), med = hs[hs.length >> 1];
  if (a.t === 'hl' && r.h > med * 3.2) return false; // großer Rahmen bleibt Flächenmarkierung
  if (r.h < med * 1.6) {
    // dünner Strich: nur die Zeile, durch die er am ehesten geht
    const my = r.y + r.h / 2, byLine = new Map();
    for (const k of hit) { const c = ch.flat[k], d = Math.abs(c.y + c.h / 2 - my); if (!byLine.has(c.line) || d < byLine.get(c.line)) byLine.set(c.line, d); }
    const best = [...byLine].sort((x, y) => x[1] - y[1])[0][0];
    hit = hit.filter(k => ch.flat[k].line === best);
  }
  return !!createMark(p, ch, Math.min(...hit), Math.max(...hit), tool);
}
/* Markieren, Unterstreichen und Durchstreichen rasten auf Textzeilen ein */
function snapToText(p, pt, tool) {
  const ch = charsOf(p), i = ch ? charAt(ch, pt, 8 / S.zoom) : -1;
  if (i < 0) { toast(tool === 'hl' ? 'Auf Text tippen und ziehen oder einen Bereich aufziehen.' : 'Auf Text tippen und ziehen oder eine Linie ziehen.'); return; }
  const line = ch.flat[i].line, idx = ch.flat.map((c, k) => (c.line === line ? k : -1)).filter(k => k >= 0);
  createMark(p, ch, idx[0], idx[idx.length - 1], tool);
}

/* ---------- Zeichenindex für Textmarkierungen ----------
   Jedes Zeichen der Seite mit Box (Ansichtskoordinaten) in Reihenfolge des Inhaltsstroms,
   berücksichtigt verschobene, gelöschte und geschwärzte Inhalte. */
const charCache = new Map();
function charsOf(p) {
  const an = S.analysis.get(p.src + ':' + p.idx);
  if (!an) { analysisOf(p).catch(() => {}); return null; }
  if (an === 'error') return null;
  const key = p.id + '|' + ceKey(p) + '|' + rotOf(p);
  if (charCache.has(key)) return charCache.get(key);
  const proxy = proxyOf(p); if (!proxy) return null;
  const vp = proxy.getViewport({ scale: 1, rotation: rotOf(p) });
  const ce = p.ce || {}, del = new Set(ce.del || []), tf = ce.tf || {}, red = ce.red || [], rep = ce.rep || {};
  const box = (M, x0, x1, y0, y1) => {
    const q = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => vp.convertToViewportPoint(M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]));
    const xs = q.map(v => v[0]), ys = q.map(v => v[1]), x = Math.min(...xs), y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  const flat = [];
  let line = 0;
  for (const g of an.groups) {
    const start = flat.length;
    for (const o of g.objs) {
      if (del.has(o.i) || rep[o.i] !== undefined || !o.M) continue;
      const A = tf[o.i], M = A ? ENG.mul(o.M, A) : o.M;
      const info = red.length ? ENG.redactInfo(o, A, red) : null;
      if (info === 'all') continue;
      const txt = Array.from(o.text), [y0, y1] = o.gy;
      if (txt.length === o.glyphs.length) o.glyphs.forEach(([gx, adv], k) => { if (!(info && info[k])) flat.push({ ch: txt[k], line, ...box(M, gx, gx + adv, y0, y1) }); });
      else if (txt.length && !info) flat.push({ ch: o.text, line, ...box(M, 0, o.adv, y0, y1) });
    }
    if (flat.slice(start).some(c => c.ch.trim())) line++;
    else flat.length = start;
  }
  const res = { flat };
  charCache.set(key, res);
  if (charCache.size > 80) charCache.delete(charCache.keys().next().value);
  return res;
}
function charAt(ch, pt, tol) {
  let best = -1, bd = Infinity;
  ch.flat.forEach((c, k) => {
    const dx = Math.max(c.x - pt[0], 0, pt[0] - c.x - c.w), dy = Math.max(c.y - pt[1], 0, pt[1] - c.y - c.h), d = Math.hypot(dx, dy);
    if (d <= tol && d < bd) { bd = d; best = k; }
  });
  return best;
}
function nearestChar(ch, pt) {
  let best = -1, bd = Infinity;
  ch.flat.forEach((c, k) => {
    const dx = Math.max(c.x - pt[0], 0, pt[0] - c.x - c.w), dy = Math.max(c.y - pt[1], 0, pt[1] - c.y - c.h), d = dx + dy * 3;
    if (d < bd) { bd = d; best = k; }
  });
  return best;
}
/* Zeichen i0..i1 → je Zeile ein Rechteck plus der markierte Text */
function markFromChars(ch, i0, i1) {
  const [a, b] = i0 <= i1 ? [i0, i1] : [i1, i0];
  const sel = ch.flat.slice(a, b + 1);
  while (sel.length && !sel[0].ch.trim()) sel.shift();
  while (sel.length && !sel[sel.length - 1].ch.trim()) sel.pop();
  if (!sel.length) return null;
  const rects = [], parts = [];
  let cur = null, txt = '', prev = null;
  for (const c of sel) {
    if (!cur || c.line !== cur.line) {
      if (cur) { rects.push(cur.r); parts.push(txt.trim()); }
      cur = { line: c.line, r: { x: c.x, y: c.y, w: c.w, h: c.h } }; txt = ''; prev = null;
    } else {
      const r = cur.r, x1 = Math.max(r.x + r.w, c.x + c.w), y1 = Math.max(r.y + r.h, c.y + c.h);
      r.x = Math.min(r.x, c.x); r.y = Math.min(r.y, c.y); r.w = x1 - r.x; r.h = y1 - r.y;
    }
    if (prev && !/\s$/.test(txt) && c.ch.trim() && c.x - (prev.x + prev.w) > Math.min(c.h, prev.h) * 0.22) txt += ' ';
    txt += c.ch; prev = c;
  }
  rects.push(cur.r); parts.push(txt.trim());
  return { rects: rects.map(r => ({ x: r2(r.x), y: r2(r.y), w: r2(r.w), h: r2(r.h) })), text: parts.join(' ').replace(/-\s(?=[a-zäöüß])/g, '').replace(/\s+/g, ' ').trim() };
}
function createMark(p, ch, i0, i1, tool) {
  const m = markFromChars(ch, i0, i1); if (!m) return null;
  const tp = TP[tool], a = { id: uid(), t: 'mark', kind: tool, rects: m.rects, text: m.text, color: tp.color };
  if (tool === 'hl') a.op = tp.op;
  if (rotOf(p) % 180) a.vert = true;
  pushHist(); p.annots.push(a); markDirty(); S.qbar = { pid: p.id, aid: a.id }; drawAnnots(p); setTimeout(() => { if (S.qbar && S.qbar.aid === a.id) drawAnnots(p); }, 0);
  setMsg(`Markiert: „${m.text.length > 60 ? m.text.slice(0, 59) + '…' : m.text}“`);
  if (S.prefs.askComment) editComment(p, a);
  return a;
}

/* Kommentar zu einem beliebigen Element */
function editComment(p, a) {
  commitEdit();
  const m = $('#noteModal'), ta = $('#noteText');
  $('#noteTitle').textContent = 'Kommentar';
  $('#noteInfo').textContent = a.t === 'mark' && a.text ? `Zu „${a.text.length > 90 ? a.text.slice(0, 89) + '…' : a.text}“` : `Zu: ${TOOL_NAMES[a.t] || 'Element'}`;
  ta.value = a.comment || '';
  $('#noteDelete').hidden = !a.comment;
  m.hidden = false;
  setTimeout(() => ta.focus(), 30);
  const close = () => { m.hidden = true; $('#noteTitle').textContent = 'Notiz'; $('#noteInfo').textContent = NOTE_INFO; $('#noteOk').onclick = $('#noteCancel').onclick = $('#noteDelete').onclick = null; };
  $('#noteCancel').onclick = close;
  $('#noteDelete').onclick = () => { close(); pushHist(); delete a.comment; drawAnnots(p); markDirty(); renderProps(); };
  $('#noteOk').onclick = () => {
    const txt = ta.value.trim(); close();
    if (txt === (a.comment || '')) return;
    pushHist(); if (txt) a.comment = txt; else delete a.comment;
    drawAnnots(p); markDirty(); renderProps();
  };
}
const NOTE_INFO = 'Wird als Kommentar in der PDF gespeichert und in Acrobat, Vorschau und Browsern angezeigt.';

/* Notizen */
function editNote(p, a, isNew) {
  commitEdit();
  const m = $('#noteModal'), ta = $('#noteText');
  ta.value = a.text || '';
  $('#noteDelete').hidden = !!isNew;
  m.hidden = false;
  setTimeout(() => ta.focus(), 30);
  const close = () => { m.hidden = true; $('#noteOk').onclick = $('#noteCancel').onclick = $('#noteDelete').onclick = null; };
  $('#noteCancel').onclick = close;
  $('#noteDelete').onclick = () => { close(); pushHist(); p.annots = p.annots.filter(x => x.id !== a.id); S.sel = null; drawAnnots(p); markDirty(); renderProps(); };
  $('#noteOk').onclick = () => {
    const txt = ta.value.trim(); close();
    if (isNew) { if (!txt) return; pushHist(); a.text = txt; p.annots.push(a); setTool('select'); select(p.id, a.id); }
    else if (txt !== a.text) { pushHist(); a.text = txt; }
    drawAnnots(p); markDirty();
  };
}
/* Doppelklick/-tipp auf Graph, Tabelle oder Notiz – eigene Erkennung, weil das Neuzeichnen beim
   ersten Klick das Zielelement austauscht und der Browser dann kein dblclick meldet */
{
  let last = null;
  pagesEl.addEventListener('pointerdown', e => {
    if (S.tool !== 'select' || e.button !== 0 || S.viewonly) { last = null; return; }
    const wrap = e.target.closest('.page'); if (!wrap) { last = null; return; }
    const p = pageById(wrap.dataset.id), pt = ptIn(e, els.get(p.id)), now = performance.now();
    const a = hitTest(p, pt, 'table') || hitTest(p, pt, 'graph') || hitTest(p, pt, 'field');
    if (a && last && last.id === a.id && now - last.t < 450 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 12) {
      last = null; e.preventDefault(); e.stopImmediatePropagation();
      if (drag) endDrag();
      if (a.t === 'table') tableDialog(p, a); else if (a.t === 'field') fieldDialog(p, a); else editGraph(p, a);
      return;
    }
    last = a ? { id: a.id, t: now, x: e.clientX, y: e.clientY } : null;
  }, true);
}
pagesEl.addEventListener('dblclick', e => {
  const wrap = e.target.closest('.page'); if (!wrap) return;
  if (S.tool === 'select') {
    const p = pageById(wrap.dataset.id), n = hitTest(p, ptIn(e, els.get(p.id)), 'note');
    if (n) { editNote(p, n); return; }
    const gr = hitTest(p, ptIn(e, els.get(p.id)), 'graph');
    if (gr) { editGraph(p, gr); return; }
    const tb = hitTest(p, ptIn(e, els.get(p.id)), 'table');
    if (tb) { tableDialog(p, tb); return; }
    const fd = hitTest(p, ptIn(e, els.get(p.id)), 'field');
    if (fd) { fieldDialog(p, fd); return; }
  }
  if (S.tool === 'objects') {
    const p = pageById(wrap.dataset.id), it = itemAt(p, ptIn(e, els.get(p.id)), 'text');
    if (it) editContentText(p, it);
    return;
  }
  if (S.tool !== 'select') return;
  const p = pageById(wrap.dataset.id), hit = hitTest(p, ptIn(e, els.get(p.id)), 'text');
  if (hit) { select(null); editText(p, hit, false); }
});

/* ---------- Textbearbeitung ---------- */
function editText(p, a, isNew, before, extra) {
  if (S.editing) commitEdit();
  const el = els.get(p.id); if (!el) return;
  const ta = document.createElement('textarea');
  ta.className = 'ted'; ta.value = a.text; ta.spellcheck = false; ta.setAttribute('aria-label', 'Text bearbeiten');
  S.editing = { p, a, ta, isNew, before: before || snap(), orig: a.text, extra: !!extra, styled: false };
  styleTA();
  el.wrap.append(ta);
  drawAnnots(p); renderProps();
  requestAnimationFrame(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); });
  ta.addEventListener('input', () => { a.text = ta.value; styleTA(); });
  ta.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' || (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault(); commitEdit(); }
    ev.stopPropagation();
  });
  ta.addEventListener('blur', ev => {
    if (ev.relatedTarget && propbar.contains(ev.relatedTarget)) return;
    setTimeout(() => { if (S.editing && S.editing.ta === ta && document.activeElement !== ta && !propbar.contains(document.activeElement)) commitEdit(); }, 0);
  });
}
function styleTA() {
  const ed = S.editing; if (!ed) return;
  const { a, ta } = ed, z = S.zoom, f = FONT(a.font);
  const lines = (ta.value || ' ').split('\n');
  ta.style.left = a.x * z + 'px'; ta.style.top = a.y * z + 'px';
  ta.style.font = `${fw(a)} ${a.size * z}px/${LH} ${f.css}`;
  ta.style.color = a.color; ta.style.textAlign = a.align || 'left';
  ta.style.width = (Math.max(...lines.map(l => measure(l || ' ', a))) + a.size) * z + 'px';
  ta.style.height = lines.length * LH * a.size * z + 'px';
}
function commitEdit() {
  commitCEdit();
  const ed = S.editing; if (!ed) return;
  S.editing = null;
  const { p, a, ta, isNew, before } = ed;
  const txt = ta.value.replace(/\s+$/, '');
  ta.remove();
  a.text = txt;
  const has = !!txt.trim();
  let changed = false;
  if (isNew) {
    if (has) { p.annots.push(a); changed = true; }
    else if (ed.extra) changed = true;
  } else if (!has) { p.annots = p.annots.filter(x => x !== a); changed = true; }
  else if (txt !== ed.orig || ed.styled) changed = true;
  if (changed) { S.hist.push(before); S.fut.length = 0; markDirty(); }
  else if (ed.extra) { /* nichts */ }
  drawAnnots(p); updateUndo(); renderProps();
}

/* ---------- Text in der PDF finden ---------- */
async function textContent(p) {
  const key = pkey(p);
  let tc = S.textCache.get(key);
  if (!tc) { tc = await proxyOf(p).getTextContent(); S.textCache.set(key, tc); }
  return tc;
}
function itemGeom(vp, it, s0 = 0, s1 = 1) {
  const tx = PDFJS.Util.transform(vp.transform, it.transform);
  const fh = Math.hypot(tx[2], tx[3]) || 1, ux = tx[2] / fh, uy = tx[3] / fh;
  const dl = Math.hypot(tx[0], tx[1]) || 1, dx = tx[0] / dl, dy = tx[1] / dl;
  const w = it.width || 0;
  const bx = tx[4] + dx * w * s0, by = tx[5] + dy * w * s0, L = w * (s1 - s0);
  const pts = [];
  for (const k of [-0.24, 0.92]) for (const m of [0, L]) pts.push([bx + dx * m + ux * k * fh, by + dy * m + uy * k * fh]);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, fh };
}
async function replaceTextAt(p, pt) {
  let tc;
  try { tc = await textContent(p); } catch (e) { toast('Der Text dieser Seite konnte nicht gelesen werden.'); return; }
  const vp = proxyOf(p).getViewport({ scale: 1, rotation: rotOf(p) });
  let best = null;
  for (const it of tc.items) {
    if (!it.str || !it.str.trim() || !it.width) continue;
    const g = itemGeom(vp, it), pad = 1.5;
    if (pt[0] >= g.x - pad && pt[0] <= g.x + g.w + pad && pt[1] >= g.y - pad && pt[1] <= g.y + g.h + pad) {
      if (!best || g.w * g.h < best.g.w * best.g.h) best = { it, g };
    }
  }
  if (!best) { toast('An dieser Stelle wurde kein Text gefunden.'); return; }
  const before = snap(), g = best.g;
  const famRaw = ((tc.styles[best.it.fontName] || {}).fontFamily || '').toLowerCase();
  const font = famRaw.includes('mono') ? 'Courier' : famRaw.includes('serif') && !famRaw.includes('sans') ? 'Times' : 'Helvetica';
  const size = Math.max(4, Math.round(g.fh * 2) / 2);
  p.annots.push({ id: uid(), t: 'white', x: g.x - 1, y: g.y - 1, w: g.w + 2, h: g.h + 2 });
  const a = { id: uid(), t: 'text', x: g.x, y: g.y + 0.92 * g.fh - FONT(font).bl * size, text: best.it.str, color: '#000000', size, font, bold: /bold|black|heavy/i.test(best.it.fontName + famRaw) };
  editText(p, a, true, before, true);
  if (S.editing) S.editing.ta.select();
}

/* ---------- Suche ---------- */
let findTok = 0, findT;
/* Suche 2.0: findet Treffer über Zeilen- und Textgrenzen, trennt Silbentrennung, durchsucht eigene Notizen und Textfelder */
const FIND_OPT = (() => { try { return JSON.parse(lsGet('pdfwb.findopt') || '{}'); } catch (e) { return {}; } })();
const foldAcc = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
function pageFlat(tc) {
  // Text der Seite als ein String mit Zuordnung Zeichen → Textstück
  let s = ''; const map = [];
  const items = tc.items.filter(it => typeof it.str === 'string');
  items.forEach((it, k) => {
    const str = it.str;
    if (s && !/\s$/.test(s) && str && !/^\s/.test(str)) {
      const prev = items[k - 1], hyph = /[A-Za-zÄÖÜäöüß]-$/.test(s) && prev && (prev.hasEOL || Math.abs(prev.transform[5] - it.transform[5]) > 2);
      if (hyph) { s = s.slice(0, -1); map.pop(); }
      else if (prev && (prev.hasEOL || Math.abs(prev.transform[5] - it.transform[5]) > 2 || it.transform[4] - (prev.transform[4] + (prev.width || 0)) > 1.5)) { s += ' '; map.push(null); }
    }
    for (let j = 0; j < str.length; j++) { s += str[j]; map.push([it, j, str.length]); }
    if (it.hasEOL && !/\s$/.test(s) && !/[A-Za-zÄÖÜäöüß]-$/.test(s)) { s += ' '; map.push(null); }
  });
  return { s, map };
}
function findRx(q) {
  let src = foldAcc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  if (FIND_OPT.word) src = '(?<![\\p{L}\\p{N}])' + src + '(?![\\p{L}\\p{N}])';
  return new RegExp(src, 'gu' + (FIND_OPT.case ? '' : 'i'));
}
async function runFind(q) {
  const tok = ++findTok;
  q = q.trim();
  const qk = q.toLowerCase() + (FIND_OPT.case ? '|c' : '') + (FIND_OPT.word ? '|w' : '');
  if (q.length < 2) { S.find = null; S.pages.forEach(drawHits); $('#findCount').textContent = ''; findList(false); return; }
  $('#findCount').textContent = '…';
  const rx = findRx(q), hits = [];
  for (const p of S.pages) {
    let tc; try { tc = await textContent(p); } catch (e) { continue; }
    if (tok !== findTok) return;
    const { s, map } = pageFlat(tc), fs = foldAcc(s);
    // foldAcc kann die Länge ändern (ß → ss); dann Zuordnung über Zeichenweise Faltung
    let idx = null;
    if (fs.length !== s.length) { idx = []; for (let i = 0; i < s.length; i++) { const f = foldAcc(s[i]); for (let k = 0; k < f.length; k++) idx.push(i); } }
    rx.lastIndex = 0; let m;
    while ((m = rx.exec(fs))) {
      if (!m[0].length) { rx.lastIndex++; continue; }
      const a = idx ? idx[m.index] : m.index, b = idx ? idx[m.index + m[0].length - 1] + 1 : m.index + m[0].length;
      const parts = []; let cur = null;
      for (let i = a; i < b; i++) {
        const c = map[i]; if (!c) continue;
        if (cur && cur.it === c[0] && cur.e === c[1]) cur.e++;
        else { cur = { it: c[0], b: c[1], e: c[1] + 1, n: c[2] }; parts.push(cur); }
      }
      if (!parts.length) continue;
      hits.push({ pid: p.id, parts: parts.map(x => ({ it: x.it, s0: x.b / x.n, s1: x.e / x.n })), it: parts[0].it, s0: parts[0].b / parts[0].n, s1: parts[0].e / parts[0].n, ctx: [s.slice(Math.max(0, a - 40), a), s.slice(a, b), s.slice(b, b + 50)] });
      if (hits.length > 5000) break;
    }
    // eigene Notizen, Textfelder, Kommentare
    for (const an of p.annots) {
      const t = [an.text, an.comment, an.ink].filter(Boolean).join(' '); if (!t) continue;
      const ft = foldAcc(t); rx.lastIndex = 0; const mm = rx.exec(ft); if (!mm) continue;
      hits.push({ pid: p.id, aid: an.id, ctx: [t.slice(Math.max(0, mm.index - 30), mm.index), t.slice(mm.index, mm.index + mm[0].length), t.slice(mm.index + mm[0].length, mm.index + mm[0].length + 50)], own: an.t });
    }
  }
  for (const r of S.recs || []) for (const sg of r.tx || []) {
    const ft = foldAcc(sg.text); rx.lastIndex = 0; const mm = rx.exec(ft); if (!mm) continue;
    hits.push({ rid: r.id, t: sg.t, ctx: [sg.text.slice(Math.max(0, mm.index - 30), mm.index), sg.text.slice(mm.index, mm.index + mm[0].length), sg.text.slice(mm.index + mm[0].length, mm.index + mm[0].length + 50)] });
  }
  S.find = { q: q.toLowerCase(), key: qk, hits, i: hits.length ? 0 : -1 };
  S.pages.forEach(drawHits);
  findList(document.activeElement === $('#findInput') || !$('#findList').hidden ? true : undefined);
  if (hits.length) goHit(0); else $('#findCount').textContent = 'Keine';
}
function hitsSVG(p) {
  if (!S.find || !S.find.hits.length) return '';
  const vp = proxyOf(p) ? proxyOf(p).getViewport({ scale: 1, rotation: rotOf(p) }) : null;
  if (!vp) return '';
  return S.find.hits.map((h, i) => {
    if (h.pid !== p.id || !h.parts) return '';
    return h.parts.map(pt => { const g = itemGeom(vp, pt.it, pt.s0, pt.s1); return `<rect class="hit${i === S.find.i ? ' on' : ''}" x="${r2(g.x)}" y="${r2(g.y)}" width="${r2(g.w)}" height="${r2(g.h)}" rx="1.5"/>`; }).join('');
  }).join('');
}
function drawHits(p) { const e = els.get(p.id); if (e) { const g = $('.hits', e.svg); if (g) g.innerHTML = hitsSVG(p); } }
function goHit(i) {
  const f = S.find; if (!f || !f.hits.length) return;
  const prev = f.hits[f.i];
  f.i = (i + f.hits.length) % f.hits.length;
  const h = f.hits[f.i];
  if (h.rid) { $('#findCount').textContent = `${f.i + 1}/${f.hits.length}`; openPlayer(h.rid, h.t); return; }
  const p = pageById(h.pid);
  if (prev && prev.pid && prev.pid !== h.pid) drawHits(pageById(prev.pid));
  drawHits(p);
  $('#findCount').textContent = `${f.i + 1}/${f.hits.length}`;
  const lst = $('#findList'); if (lst && !lst.hidden) { $$('.fl-on', lst).forEach(x => x.classList.remove('fl-on')); const r = $(`[data-h="${f.i}"]`, lst); if (r) { r.classList.add('fl-on'); r.scrollIntoView({ block: 'nearest' }); } }
  if (h.aid) { setCurrent(S.pages.indexOf(p)); gotoAnnot(h.aid); return; }
  const e = els.get(p.id), g = itemGeom(proxyOf(p).getViewport({ scale: 1, rotation: rotOf(p) }), h.it, h.s0, h.s1);
  viewer.scrollTo({ top: e.wrap.offsetTop + g.y * S.zoom - viewer.clientHeight * 0.35, left: Math.max(0, e.wrap.offsetLeft + g.x * S.zoom - viewer.clientWidth / 2), behavior: reduceMotion ? 'auto' : 'smooth' });
  setCurrent(S.pages.indexOf(p));
}
function openFind() { const f = $('.find'), fi = $('#findInput'); f.classList.add('open'); fi.focus(); fi.select(); if (S.find) findList(true); }
/* Liste zu; im schmalen Fenster das Feld nur einklappen, wenn nichts gesucht wird */
function closeFind(soft) {
  findList(false);
  const fi = $('#findInput');
  if (!soft || !fi.value.trim()) $('.find').classList.remove('open');
  if (!soft) fi.blur();
}
/* Trefferliste unter dem Suchfeld */
function findList(show) {
  const box = $('#findList'); if (!box) return;
  const f = S.find;
  if (show === false || !f) { box.hidden = true; if (!f) box.innerHTML = ''; return; }
  const per = new Map(); f.hits.forEach(h => { if (h.pid) per.set(h.pid, (per.get(h.pid) || 0) + 1); });
  box.innerHTML = `<div class="fl-h"><span>${f.hits.length ? `${f.hits.length} ${f.hits.length === 1 ? 'Treffer' : 'Treffer'} auf ${per.size} ${per.size === 1 ? 'Seite' : 'Seiten'}` : 'Keine Treffer'}</span>
    <label title="Groß- und Kleinschreibung beachten"><input type="checkbox" data-fo="case" ${FIND_OPT.case ? 'checked' : ''}>Aa</label><label title="Nur ganze Wörter"><input type="checkbox" data-fo="word" ${FIND_OPT.word ? 'checked' : ''}>Wort</label></div>
    <div class="fl-l">${f.hits.slice(0, 300).map((h, i) => `<button type="button" class="fl-r${i === f.i ? ' fl-on' : ''}" data-h="${i}"><span class="fl-p">${h.rid ? `${icon('mic')} ${fmtDur(h.t)}` : `S. ${pageNo(h.pid)}`}${h.aid ? ' · ' + ({ note: 'Notiz', text: 'Text', mark: 'Markierung', pen: 'Handschrift' }[h.own] || 'Element') : ''}</span><span class="fl-c">${h.ctx[0] ? '…' + esc(h.ctx[0].replace(/\s+/g, ' ')) : ''}<mark>${esc(h.ctx[1])}</mark>${esc(h.ctx[2].replace(/\s+/g, ' '))}…</span></button>`).join('')}${f.hits.length > 300 ? `<p class="note" style="padding:6px 10px">… und ${f.hits.length - 300} weitere</p>` : ''}</div>
    ${LIB && window.WBSearch ? `<button type="button" class="fl-lib" data-fl="lib">${icon('search')}„${esc(f.q)}“ in der ganzen Bibliothek suchen</button>` : ''}`;
  if (show === true) box.hidden = false;
}

/* ---------- Seiten verwalten ---------- */
function targetPages() {
  if (S.selPages.size > 1) return S.pages.filter(p => S.selPages.has(p.id));
  return S.pages[S.cur] ? [S.pages[S.cur]] : [];
}
function rotatePages(d) {
  commitEdit();
  const ps = targetPages(); if (!ps.length) return;
  pushHist();
  for (const p of ps) { const [W, H] = dims(p); p.annots = p.annots.map(a => rotAnnot(a, W, H, d)); p.rot = (p.rot + d + 360) % 360; }
  if (S.sel) S.sel = null;
  ps.forEach(refreshPage); markDirty(); updateStatus(); renderProps();
}
function deletePages() {
  commitEdit();
  const ps = targetPages(); if (!ps.length) return;
  if (ps.length >= S.pages.length) { toast('Mindestens eine Seite muss im Dokument bleiben.'); return; }
  pushHist();
  const ids = new Set(ps.map(p => p.id));
  const first = S.pages.findIndex(p => ids.has(p.id));
  S.pages = S.pages.filter(p => !ids.has(p.id));
  S.selPages.clear(); S.sel = null; S.cur = clamp(first, 0, S.pages.length - 1);
  markDirty(); buildViewer(); scrollToPage(S.cur);
  toast(ps.length === 1 ? 'Seite gelöscht' : `${ps.length} Seiten gelöscht`);
}
/* ---------- Notizpapier ---------- */
const PAPERS = { blank: 'Leer', lined: 'Liniert', grid: 'Kariert', dots: 'Punktiert' };
const FORMATS = { a4p: ['A4 hoch', [595.28, 841.89]], a4l: ['A4 quer', [841.89, 595.28]], a5p: ['A5 hoch', [419.53, 595.28]], letter: ['US Letter', [612, 792]] };
async function makePaper(kind, size, count = 1) {
  const d = await PL.PDFDocument.create(), [W, H] = size, mm = 72 / 25.4, c = PL.rgb(0.68, 0.76, 0.89);
  for (let n = 0; n < count; n++) {
    const pg = d.addPage(size);
    if (kind === 'lined') {
      for (let y = H - 28 * mm; y > 14 * mm; y -= 8 * mm) pg.drawLine({ start: { x: 12 * mm, y }, end: { x: W - 12 * mm, y }, thickness: 0.5, color: c });
      pg.drawLine({ start: { x: 25 * mm, y: H - 10 * mm }, end: { x: 25 * mm, y: 10 * mm }, thickness: 0.6, color: PL.rgb(0.92, 0.6, 0.6) });
    } else if (kind === 'grid' || kind === 'dots') {
      const st = 5 * mm, nx = Math.floor((W - 20 * mm) / st), ny = Math.floor((H - 20 * mm) / st);
      const x0 = (W - nx * st) / 2, y0 = (H - ny * st) / 2;
      if (kind === 'grid') {
        for (let i = 0; i <= nx; i++) pg.drawLine({ start: { x: x0 + i * st, y: y0 }, end: { x: x0 + i * st, y: y0 + ny * st }, thickness: 0.35, color: c });
        for (let j = 0; j <= ny; j++) pg.drawLine({ start: { x: x0, y: y0 + j * st }, end: { x: x0 + nx * st, y: y0 + j * st }, thickness: 0.35, color: c });
      } else {
        for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) pg.drawCircle({ x: x0 + i * st, y: y0 + j * st, size: 0.55, color: c });
      }
    }
  }
  return new Uint8Array(await d.save());
}
function paperDialog(mode) {
  const cur = S.pages[S.cur], curDims = cur ? dims(cur) : A4;
  const fmtOpts = (mode === 'insert' && cur ? `<option value="cur">Wie aktuelle Seite</option>` : '') + Object.entries(FORMATS).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('');
  dialog(mode === 'new' ? 'Neues Dokument' : 'Neue Seite einfügen', `
    <div class="frow">
      <label class="fld"><span>Papier</span><select class="field" id="ppKind">${Object.entries(PAPERS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      <label class="fld"><span>Format</span><select class="field" id="ppFmt">${fmtOpts}</select></label>
      <label class="fld"><span>Anzahl</span><input class="field num" type="number" id="ppCount" value="1" min="1" max="50"></label>
    </div>
    <p class="note">Liniert 8 mm, kariert und punktiert 5 mm. Ideal für Notizen mit dem Pencil.</p>`, mode === 'new' ? 'Erstellen' : 'Einfügen', b => {
    const kind = $('#ppKind', b).value, f = $('#ppFmt', b).value, count = clamp(Math.round(+$('#ppCount', b).value || 1), 1, 50);
    const size = f === 'cur' ? curDims : FORMATS[f][1];
    (mode === 'new' ? newDocument(kind, size, count) : insertPaper(kind, size, count)).catch(e => { console.error(e); toast('Die Seite konnte nicht erstellt werden.'); });
  });
}
async function insertPaper(kind, size, count) {
  commitEdit();
  const key = kind + ':' + size.map(Math.round).join('x');
  let src = S.paperSrc.get(key);
  if (!src || !S.sources.has(src)) {
    const before = new Set(S.sources.keys());
    await addSource(await makePaper(kind, size), PAPERS[kind] + ' ' + key);
    src = [...S.sources.keys()].find(k => !before.has(k));
    S.paperSrc.set(key, src);
  }
  const vp = S.proxies.get(src + ':0').getViewport({ scale: 1 });
  pushHist();
  const at = Math.min(S.cur + 1, S.pages.length);
  for (let n = 0; n < count; n++) S.pages.splice(at + n, 0, { id: uid('p'), src, idx: 0, baseRot: 0, rot: 0, w0: vp.width, h0: vp.height, annots: [] });
  S.selPages.clear(); markDirty(); buildViewer(); scrollToPage(at);
  toast(count === 1 ? `${PAPERS[kind]}e Seite eingefügt` : `${count} Seiten eingefügt`);
}
const insertBlank = () => paperDialog('insert');
function movePage(id, toIdx) {
  const from = S.pages.findIndex(p => p.id === id);
  if (from < 0 || toIdx === from || toIdx === from + 1) return;
  pushHist();
  const [p] = S.pages.splice(from, 1);
  S.pages.splice(toIdx > from ? toIdx - 1 : toIdx, 0, p);
  S.cur = S.pages.indexOf(p); S.selPages.clear();
  markDirty(); buildViewer(); scrollToPage(S.cur);
}

/* ---------- Bilder und Unterschrift ---------- */
function registerImage(url, fmt, w, h) { const id = uid('i'); S.images.set(id, { url, fmt, w, h }); return id; }
function placeImage(imgId, targetW, p, at) {
  p = p || S.pages[S.cur]; if (!p) return;
  const im = S.images.get(imgId), [W, H] = dims(p);
  let w = Math.min(targetW, W * 0.6), h = w * im.h / im.w;
  if (h > H * 0.6) { h = H * 0.6; w = h * im.w / im.h; }
  let cx = W / 2, cy = H / 2;
  if (at) { cx = at[0]; cy = at[1]; }
  else {
    const e = els.get(p.id), r = e.wrap.getBoundingClientRect(), v = viewer.getBoundingClientRect();
    const top = Math.max(r.top, v.top), bot = Math.min(r.bottom, v.bottom);
    if (bot > top) cy = ((top + bot) / 2 - r.top) / S.zoom;
  }
  const a = { id: uid(), t: 'img', img: imgId, x: clamp(cx - w / 2, 0, Math.max(0, W - w)), y: clamp(cy - h / 2, 0, Math.max(0, H - h)), w, h };
  pushHist(); p.annots.push(a); markDirty();
  setTool('select'); select(p.id, a.id); drawAnnots(p);
}
function loadImageFile(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = () => rej(new Error('lesen'));
    fr.onload = () => {
      const img = new Image();
      img.onerror = () => rej(new Error('bild'));
      img.onload = () => {
        const jpg = /jpe?g/i.test(file.type);
        let w = img.naturalWidth, h = img.naturalHeight;
        if (jpg) { res(registerImage(fr.result, 'jpg', w, h)); return; }
        const s = Math.min(1, 2400 / Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(registerImage(c.toDataURL('image/png'), 'png', c.width, c.height));
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function insertImages(files, p, at) {
  for (const f of files) {
    try { const id = await loadImageFile(f); placeImage(id, 220, p, at); } catch (e) { toast(`„${f.name}“ konnte nicht als Bild gelesen werden.`); }
  }
}

const sig = { mode: 'draw', ctx: null, down: false, last: null, w: 2.6, color: '#1b2a6b', has: false, forSign: null }; // forSign: Rückruf, wenn für die digitale Signatur gezeichnet wird
const sigCanvas = $('#sigCanvas');
function openSig() {
  commitEdit();
  $('#sigModal').hidden = false;
  $('#sigSaved').hidden = !lsGet('pdfwb.signature');
  requestAnimationFrame(() => { sizeSig(); setSigMode('draw'); });
}
function closeSig() { $('#sigModal').hidden = true; if (sig.forSign) { const cb = sig.forSign; sig.forSign = null; cb(null); } }
function sizeSig() {
  const r = sigCanvas.getBoundingClientRect();
  sigCanvas.width = Math.max(300, Math.round(r.width * 2)); sigCanvas.height = Math.max(100, Math.round(r.height * 2));
  sig.ctx = sigCanvas.getContext('2d'); sig.ctx.setTransform(2, 0, 0, 2, 0, 0);
  sig.ctx.lineCap = 'round'; sig.ctx.lineJoin = 'round'; sig.has = false;
}
function clearSig() { sig.ctx.save(); sig.ctx.setTransform(1, 0, 0, 1, 0, 0); sig.ctx.clearRect(0, 0, sigCanvas.width, sigCanvas.height); sig.ctx.restore(); sig.has = false; }
function setSigMode(m) {
  sig.mode = m;
  $('#sigTabDraw').setAttribute('aria-pressed', String(m === 'draw'));
  $('#sigTabType').setAttribute('aria-pressed', String(m === 'type'));
  $('#sigText').hidden = m !== 'type';
  sigCanvas.style.pointerEvents = m === 'draw' ? '' : 'none';
  clearSig();
  if (m === 'type') { $('#sigText').focus(); drawTypedSig(); }
}
async function drawTypedSig() {
  clearSig();
  const txt = $('#sigText').value.trim(); if (!txt) return;
  try { await document.fonts.load('64px Caveat'); } catch (e) { /* Fallback */ }
  if (sig.mode !== 'type') return;
  clearSig();
  const W = sigCanvas.width / 2, H = sigCanvas.height / 2, ctx = sig.ctx;
  let size = H * 0.55;
  ctx.font = `500 ${size}px Caveat, "Segoe Script", cursive`;
  const mw = ctx.measureText(txt).width;
  if (mw > W * 0.86) size *= (W * 0.86) / mw;
  ctx.font = `500 ${size}px Caveat, "Segoe Script", cursive`;
  ctx.fillStyle = sig.color; ctx.textBaseline = 'alphabetic';
  ctx.fillText(txt, W * 0.09, H * 0.7);
  sig.has = true;
}
sigCanvas.addEventListener('pointerdown', e => {
  if (sig.mode !== 'draw') return;
  sigCanvas.setPointerCapture(e.pointerId);
  const r = sigCanvas.getBoundingClientRect();
  sig.down = true; sig.last = [e.clientX - r.left, e.clientY - r.top, performance.now()]; sig.w = 2.6;
  sig.ctx.fillStyle = sig.color; sig.ctx.beginPath(); sig.ctx.arc(sig.last[0], sig.last[1], 1.2, 0, Math.PI * 2); sig.ctx.fill();
  sig.has = true;
});
sigCanvas.addEventListener('pointermove', e => {
  if (!sig.down) return;
  const r = sigCanvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, t = performance.now();
  const [lx, ly, lt] = sig.last, v = Math.hypot(x - lx, y - ly) / Math.max(1, t - lt);
  sig.w = sig.w * 0.7 + clamp(3.4 - v * 1.4, 1.2, 3.4) * 0.3;
  const ctx = sig.ctx; ctx.strokeStyle = sig.color; ctx.lineWidth = sig.w;
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
  sig.last = [x, y, t];
});
const sigUp = () => { sig.down = false; };
sigCanvas.addEventListener('pointerup', sigUp); sigCanvas.addEventListener('pointercancel', sigUp);
function trimSig() {
  const c = sigCanvas, d = sig.ctx.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    if (d[(y * c.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return { url: o.toDataURL('image/png'), w: o.width, h: o.height };
}
function useSignature(t) {
  if (sig.forSign) { const cb = sig.forSign; sig.forSign = null; closeSig(); cb(t); return; }
  const id = registerImage(t.url, 'png', t.w, t.h);
  closeSig(); placeImage(id, 150);
}
function sigOk() {
  const t = sig.has ? trimSig() : null;
  if (!t) { toast(sig.mode === 'type' ? 'Bitte zuerst deinen Namen eingeben.' : 'Bitte zuerst im Feld unterschreiben.'); return; }
  if ($('#sigRemember').checked) lsSet('pdfwb.signature', JSON.stringify(t));
  useSignature(t);
}

/* ---------- Bestätigungsdialog ---------- */
function ask(title, text, yes = 'Verwerfen', no = 'Abbrechen', danger = true) {
  return new Promise(res => {
    $('#askTitle').textContent = title; $('#askText').textContent = text;
    $('#askYes').textContent = yes; $('#askNo').textContent = no; $('#askYes').className = 'btn ' + (danger ? 'danger' : 'primary');
    const m = $('#askModal'); m.hidden = false; $('#askNo').focus();
    const done = v => { m.hidden = true; $('#askYes').onclick = $('#askNo').onclick = null; res(v); };
    $('#askYes').onclick = () => done(true); $('#askNo').onclick = () => done(false);
  });
}

/* ---------- Dialoge und Menü ---------- */
function dialog(title, html, okLabel, onOk) {
  commitEdit(); closeMenu();
  $('#dlgTitle').textContent = title; $('#dlgBody').innerHTML = html; $('#dlgOk').textContent = okLabel; $('#dlgCancel').hidden = false; $('#dlgOk').disabled = false; $('#dlgCancel').textContent = 'Abbrechen'; $('#dlg .card').classList.remove('wide');
  $('#dlgBody').onclick = $('#dlgBody').onchange = $('#dlgBody').oninput = null;
  const m = $('#dlg'); m.hidden = false;
  const first = $('input:not([type=checkbox]):not([type=color]),select', $('#dlgBody'));
  if (first && !COARSE) setTimeout(() => first.focus(), 30);
  const close = () => { m.hidden = true; $('#dlgOk').onclick = $('#dlgCancel').onclick = null; };
  $('#dlgCancel').onclick = close;
  $('#dlgOk').onclick = () => { if (onOk($('#dlgBody')) !== false) close(); };
}
function openMenu() { const m = $('#menu'); m.hidden = false; $('#btnMore').setAttribute('aria-expanded', 'true'); const f = $('button', m); if (f && !COARSE) f.focus(); }
function closeMenu() { const m = $('#menu'); if (m.hidden) return; m.hidden = true; $('#btnMore').setAttribute('aria-expanded', 'false'); }

function watermarkDialog() {
  dialog('Wasserzeichen', `
    <label class="fld"><span>Text</span><input class="field" id="wmText" value="ENTWURF" maxlength="60"></label>
    <div class="frow">
      <label class="fld"><span>Farbe</span><input type="color" id="wmColor" value="#d0342c"></label>
      <label class="fld"><span>Deckkraft</span><input type="range" id="wmOp" min="5" max="60" value="18"></label>
      <label class="fld"><span>Ausrichtung</span><select class="field" id="wmAng"><option value="45">Diagonal</option><option value="0">Waagerecht</option><option value="90">Senkrecht</option></select></label>
    </div>
    <label class="fld"><span>Seiten</span><select class="field" id="wmPages"><option value="all">Alle Seiten</option><option value="cur">Nur aktuelle Seite</option></select></label>`, 'Einfügen', b => {
    const text = $('#wmText', b).value.trim();
    if (!text) { toast('Bitte einen Text eingeben.'); return false; }
    const ang = +$('#wmAng', b).value, ps = $('#wmPages', b).value === 'all' ? S.pages : [S.pages[S.cur]];
    pushHist();
    for (const p of ps) {
      const [W, H] = dims(p), w72 = measure(text, { bold: true, size: 72, font: 'Helvetica' });
      const span = ang === 45 ? Math.hypot(W, H) * 0.62 : (ang === 0 ? W : H) * 0.78;
      const size = Math.round(clamp(72 * span / w72, 16, 160));
      p.annots.push({ id: uid(), t: 'wm', x: W / 2, y: H / 2, text, size, color: $('#wmColor', b).value, op: +$('#wmOp', b).value, ang });
      drawAnnots(p);
    }
    markDirty(); toast(ps.length === 1 ? 'Wasserzeichen eingefügt' : `Wasserzeichen auf ${ps.length} Seiten eingefügt`);
  });
}
function pageNumberDialog() {
  dialog('Seitenzahlen', `
    <label class="fld"><span>Format</span><select class="field" id="pnFmt"><option value="Seite {n} von {N}">Seite 1 von 5</option><option value="{n} / {N}">1 / 5</option><option value="{n}">1</option><option value="– {n} –">– 1 –</option></select></label>
    <div class="frow">
      <label class="fld"><span>Position</span><select class="field" id="pnPos"><option value="bc">Unten mittig</option><option value="br">Unten rechts</option><option value="bl">Unten links</option><option value="tc">Oben mittig</option><option value="tr">Oben rechts</option></select></label>
      <label class="fld"><span>Größe (pt)</span><input class="field num" type="number" id="pnSize" value="9" min="6" max="24"></label>
      <label class="fld"><span>Beginnt bei</span><input class="field num" type="number" id="pnStart" value="1" min="0" max="9999"></label>
    </div>
    <label class="chk"><input type="checkbox" id="pnSkip"> Erste Seite ohne Nummer (Deckblatt)</label>
    <p class="note">Bereits eingefügte Seitenzahlen werden ersetzt.</p>`, 'Einfügen', b => {
    const fmt = $('#pnFmt', b).value, pos = $('#pnPos', b).value, size = clamp(+$('#pnSize', b).value || 9, 6, 24);
    const start = Math.max(0, Math.round(+$('#pnStart', b).value || 1)), skip = $('#pnSkip', b).checked;
    const last = S.pages.length - (skip ? 1 : 0) + start - 1;
    pushHist();
    S.pages.forEach((p, i) => {
      p.annots = p.annots.filter(a => !a.pn);
      if (!(skip && i === 0)) {
        const n = i + start - (skip ? 1 : 0), text = fmt.replace('{n}', n).replace('{N}', last);
        const a = { id: uid(), t: 'text', text, size, font: 'Helvetica', bold: false, color: '#1b2130', pn: true };
        const w = measure(text, a), [W, H] = dims(p), m = 30;
        a.x = pos[1] === 'c' ? (W - w) / 2 : pos[1] === 'r' ? W - m - w : m;
        a.y = pos[0] === 'b' ? H - m * 0.75 - LH * size : m * 0.75;
        p.annots.push(a);
      }
      drawAnnots(p);
    });
    markDirty(); toast('Seitenzahlen eingefügt');
  });
}
/* ---------- Dokumenteinstellungen (Reiter: Dokument, Kommentare, Messen, Ansicht) ---------- */
function settingsDialog(tab = 'doc') {
  const m = S.meta, P = S.prefs;
  const f = (id, label, v, ph = '') => `<label class="fld"><span>${label}</span><input class="field" id="${id}" value="${esc(v || '')}" placeholder="${esc(ph)}"></label>`;
  const chk = (id, label, on, note = '') => `<label class="chk big"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span>${label}${note ? `<small>${note}</small>` : ''}</span></label>`;
  const opt = (v, l, cur) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${l}</option>`;
  const tabs = [['doc', 'Dokument'], ['cmt', 'Kommentare'], ['meas', 'Messen'], ['view', 'Ansicht'], ...(AIX ? [['ai', 'KI']] : [])];
  const nMarks = S.pages.reduce((s, p) => s + p.annots.filter(a => !a.pn).length, 0);
  dialog('Einstellungen', `
    <div class="seg stab" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-st="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>
    <div class="spage" data-sp="doc">
      ${f('mTitle', 'Titel', m.title)}${f('mAuthor', 'Autor des Dokuments', m.author)}
      <div class="frow">${f('mSubject', 'Betreff', m.subject)}${f('mKeys', 'Stichwörter (mit Komma getrennt)', m.keywords)}</div>
      <label class="fld"><span>Beim Öffnen in anderen Programmen anzeigen</span><select class="field" id="mMode">${opt('', 'Nur die Seiten', m.pageMode || '')}${opt('UseOutlines', 'Seiten und Lesezeichen', m.pageMode || '')}${opt('UseThumbs', 'Seiten und Miniaturen', m.pageMode || '')}</select></label>
      <p class="note">${S.pages.length} Seiten · ${nMarks} Kommentare und Markierungen · ${S.bookmarks.length} Lesezeichen</p>
    </div>
    <div class="spage" data-sp="cmt" hidden>
      ${f('pAuthor', 'Dein Name für Kommentare', P.author, 'z. B. ' + (m.author || 'Max Mustermann'))}
      <div class="fld"><span>Markierungen und Kommentare beim Speichern</span>
        <label class="chk big"><input type="radio" name="pExp" value="annots"${P.exportMarks === 'annots' ? ' checked' : ''}><span>Als bearbeitbare PDF-Kommentare<small>Markieren, Unterstreichen, Durchstreichen, Stift, Formen, Textfelder und Stempel bleiben in Acrobat, Vorschau und im Browser als Kommentare mit Autor und Text erhalten.</small></span></label>
        <label class="chk big"><input type="radio" name="pExp" value="flatten"${P.exportMarks === 'flatten' ? ' checked' : ''}><span>Fest in die Seite einbetten<small>Sieht überall gleich aus, lässt sich aber nicht mehr als Kommentar bearbeiten.</small></span></label>
      </div>
      ${chk('pAsk', 'Nach dem Markieren nach einem Kommentar fragen', P.askComment)}
      ${chk('pShow', 'Markierungen und Kommentare anzeigen', P.showMarks, 'Ausschalten zeigt die Seiten ohne eigene Elemente. Gespeichert wird trotzdem alles.')}
      <div class="frow">
        <label class="fld"><span>Farbe Markieren</span><input type="color" id="pHl" value="${P.hlColor}"></label>
        <label class="fld"><span>Farbe Unterstreichen</span><input type="color" id="pUl" value="${P.ulColor}"></label>
        <label class="fld"><span>Farbe Durchstreichen</span><input type="color" id="pSo" value="${P.soColor}"></label>
      </div>
    </div>
    <div class="spage" data-sp="meas" hidden>
      <div class="frow">
        <label class="fld"><span>Einheit</span><select class="field" id="pUnit">${Object.entries(UNITS).map(([k, u]) => opt(k, `${u[2]} (${u[1]})`, P.unit)).join('')}</select></label>
        <label class="fld"><span>Nachkommastellen</span><select class="field" id="pDec">${[0, 1, 2, 3, 4].map(d => opt(d, d, P.decimals)).join('')}</select></label>
        <label class="fld"><span>Maßstab</span><select class="field" id="pScale">${SCALES.map(s => opt(s, '1 : ' + s, P.scale)).join('')}</select></label>
      </div>
      ${chk('pAll', 'Vorhandene Messungen ebenfalls umstellen', true)}
      <p class="note">Beispiel: 100 pt entsprechen <b id="pEx">${fmtLen(100, P.unit, P.scale, P.decimals)}</b>.</p>
    </div>
    <div class="spage" data-sp="view" hidden>
      <label class="fld"><span>Darstellung</span><select class="field" id="pTheme">${opt('', 'Wie das System', lsGet('pdfwb.theme') || '')}${opt('light', 'Hell', lsGet('pdfwb.theme') || '')}${opt('dark', 'Dunkel', lsGet('pdfwb.theme') || '')}</select></label>
      ${chk('pGroup', 'Werkzeuge gruppieren', tbCompact, 'Ähnliche Werkzeuge (Formen, Markieren, Stempel …) teilen sich einen Knopf mit Ausklapp-Menü.')}
      <p class="note" style="margin:-4px 0 10px"><button type="button" class="btn" id="pTb">${icon('sliders')}Werkzeugleiste anpassen …</button></p>
      ${chk('pSnap', 'Hilfslinien beim Verschieben', P.snap, 'Elemente rasten an Seitenrand, Mitte und anderen Elementen ein.')}
      ${chk('pShape', 'Formen beim Zeichnen erkennen', TP.pen.shapes, 'Strich am Ende kurz halten: Linie, Rechteck oder Ellipse.')}
      ${chk('pNight', 'Nachtmodus für Seiten', S.night)}
      ${COARSE ? chk('pPencil', 'Nur Apple Pencil zeichnet', S.pencil.only, 'Finger scrollen und zoomen, der Handballen malt nicht mit.') : ''}
    </div>
    ${AIX ? '<div class="spage" data-sp="ai" hidden><div id="stAI"></div></div>' : ''}`, 'Übernehmen', b => {
    S.meta = { title: $('#mTitle', b).value.trim(), author: $('#mAuthor', b).value.trim(), subject: $('#mSubject', b).value.trim(), keywords: $('#mKeys', b).value.trim(), pageMode: $('#mMode', b).value };
    const unit = $('#pUnit', b).value, dec = +$('#pDec', b).value, scale = +$('#pScale', b).value;
    Object.assign(S.prefs, {
      author: $('#pAuthor', b).value.trim(), exportMarks: $('input[name=pExp]:checked', b).value, askComment: $('#pAsk', b).checked,
      showMarks: $('#pShow', b).checked, hlColor: $('#pHl', b).value, ulColor: $('#pUl', b).value, soColor: $('#pSo', b).value,
      unit, decimals: dec, scale, snap: $('#pSnap', b).checked,
    });
    savePrefs();
    TP.hl.color = S.prefs.hlColor; TP.ul.color = S.prefs.ulColor; TP.so.color = S.prefs.soColor;
    TP.measure.unit = unit; TP.measure.scale = scale; TP.pen.shapes = $('#pShape', b).checked;
    if ($('#pAll', b).checked) for (const p of S.pages) for (const a of p.annots) if (a.t === 'measure') { a.unit = unit; a.scale = scale; delete a.dec; }
    setNight($('#pNight', b).checked);
    setTheme($('#pTheme', b).value);
    if ($('#pGroup', b).checked !== tbCompact) { tbCompact = $('#pGroup', b).checked; lsSet('pdfwb.tbcompact', tbCompact ? '1' : '0'); applyToolbar(); }
    if ($('#pPencil', b)) setPencilOnly($('#pPencil', b).checked, true);
    pagesEl.classList.toggle('hidemarks', !S.prefs.showMarks); updateSideLater();
    S.pages.forEach(drawAnnots); markDirty(); renderProps();
    toast('Einstellungen übernommen');
  });
  const body = $('#dlgBody');
  body.querySelector('.stab').addEventListener('click', e => {
    const t = e.target.closest('[data-st]'); if (!t) return;
    $$('[data-st]', body).forEach(x => x.setAttribute('aria-pressed', String(x === t)));
    $$('[data-sp]', body).forEach(x => { x.hidden = x.dataset.sp !== t.dataset.st; });
  });
  $$('[data-sp]', body).forEach(x => { x.hidden = x.dataset.sp !== tab; });
  $('#pTb', body).onclick = () => { $('#dlgCancel').click(); setTimeout(toolbarDialog, 30); };
  $('#pTheme', body).onchange = e => setTheme(e.target.value);
  if (AIX) AIX.renderSetup($('#stAI', body), { onChange: () => aiUpdateHead() });
  const ex = () => { $('#pEx', body).textContent = fmtLen(100, $('#pUnit', body).value, +$('#pScale', body).value, +$('#pDec', body).value); };
  ['#pUnit', '#pDec', '#pScale'].forEach(s => $(s, body).addEventListener('change', ex));
}
const metaDialog = () => settingsDialog('doc');
const SCALES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
function duplicatePage() {
  commitEdit();
  const p = S.pages[S.cur]; if (!p) return;
  pushHist();
  const c = clone(p); c.id = uid('p'); c.annots = c.annots.map(a => ({ ...a, id: uid() }));
  S.pages.splice(S.cur + 1, 0, c);
  S.selPages.clear(); markDirty(); buildViewer(); scrollToPage(S.cur + 1);
  toast('Seite dupliziert');
}
async function exportPagePng() {
  commitEdit();
  const p = S.pages[S.cur]; if (!p || S.busy) return;
  busy(true, 'Bild wird erstellt …');
  try {
    const proxy = proxyOf(p), vp = proxy.getViewport({ scale: 2.5, rotation: rotOf(p) });
    const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    await proxy.render({ canvasContext: ctx, viewport: vp }).promise;
    if (p.annots.length) {
      const [W, H] = dims(p);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${W} ${H}">${p.annots.map(annotSVG).join('')}</svg>`;
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
      ctx.drawImage(img, 0, 0, c.width, c.height);
    }
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    busy(false);
    await saveBytes(blob, `${baseName()}-Seite-${S.cur + 1}.png`);
  } catch (e) { console.error(e); busy(false); toast('Das Bild konnte nicht erstellt werden.'); }
}
async function exportText() {
  commitEdit(); if (S.busy) return;
  busy(true, 'Text wird gelesen …');
  try {
    const parts = [];
    for (const [i, p] of S.pages.entries()) {
      const tc = await textContent(p), lines = [];
      let line = '', lastY = null;
      for (const it of tc.items) {
        const y = it.transform[5];
        if (lastY !== null && Math.abs(y - lastY) > 2 && line) { lines.push(line); line = ''; }
        line += it.str; lastY = y;
        if (it.hasEOL) { lines.push(line); line = ''; }
      }
      if (line) lines.push(line);
      const own = p.annots.filter(a => (a.t === 'text' || a.t === 'note') && a.text).map(a => (a.t === 'note' ? 'Notiz: ' : '') + a.text);
      parts.push(`--- Seite ${i + 1} ---\n` + lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + (own.length ? '\n\n' + own.join('\n') : ''));
    }
    busy(false);
    await saveBytes(new Blob(['﻿' + parts.join('\n\n') + '\n'], { type: 'text/plain;charset=utf-8' }), baseName() + '.txt');
  } catch (e) { console.error(e); busy(false); toast('Der Text konnte nicht gelesen werden.'); }
}
async function newDocument(kind = 'blank', size = A4, count = 1) {
  const bytes = await makePaper(kind, size, count);
  await openFiles([new File([bytes], kind === 'blank' ? 'Neues Dokument.pdf' : `Notizen ${PAPERS[kind].toLowerCase()}.pdf`, { type: 'application/pdf' })], 'replace', true);
}

/* ---------- Seitenleiste: Lesezeichen und Kommentare ---------- */
function setSideTab(t) {
  S.sideTab = t;
  $$('.stabs [data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  thumbsEl.hidden = t !== 'pages'; $('#marksPanel').hidden = t !== 'marks'; $('#notesPanel').hidden = t !== 'notes'; $('#tasksPanel').hidden = t !== 'tasks'; $('#learnPanel').hidden = t !== 'learn';
  if (t === 'marks') renderMarks();
  if (t === 'notes') renderNotes();
  if (t === 'tasks') renderTasks();
  if (t === 'learn') renderLearn();
  if (t === 'pages') markThumbSel();
}
function openSide(t) {
  if (innerWidth <= 760) work.classList.add('thumbs-open'); else work.classList.remove('nothumbs');
  $('#btnThumbs').setAttribute('aria-pressed', 'true');
  setSideTab(t);
}
let sideT = 0;
function updateSideLater() { clearTimeout(sideT); sideT = setTimeout(() => { updateNoteBadge(); if (S.sideTab === 'notes') renderNotes(); if (S.sideTab === 'marks') renderMarks(); if (S.sideTab === 'tasks') renderTasks(); if (S.sideTab === 'learn') renderLearn(); taskBadge(); }, 220); }
const pageNo = pid => { const i = S.pages.findIndex(p => p.id === pid); return i < 0 ? null : i + 1; };

async function importOutline(srcId, pages) {
  const s = S.sources.get(srcId); if (!s) return [];
  let ol = null;
  try { ol = await s.pdf.getOutline(); } catch (e) { return []; }
  if (!ol || !ol.length) return [];
  const byIdx = new Map(pages.map(p => [p.idx, p.id]));
  let budget = 400;
  const conv = async (items, depth) => {
    const out = [];
    for (const it of items) {
      if (--budget < 0) break;
      let pid = null;
      try {
        let dest = it.dest;
        if (typeof dest === 'string') dest = await s.pdf.getDestination(dest);
        if (Array.isArray(dest) && dest[0] != null) {
          const ix = typeof dest[0] === 'object' ? await s.pdf.getPageIndex(dest[0]) : Number.isInteger(dest[0]) ? dest[0] : null;
          if (ix != null) pid = byIdx.get(ix) || null;
        }
      } catch (e) { pid = null; }
      const kids = depth < 6 && it.items && it.items.length ? await conv(it.items, depth + 1) : [];
      if (pid || kids.length) out.push({ id: uid('b'), title: (it.title || 'Ohne Titel').trim(), pid: pid || kids[0].pid, kids });
    }
    return out;
  };
  return conv(ol, 0);
}
function findMark(id, list = S.bookmarks, parent = null) {
  for (const b of list) { if (b.id === id) return { b, list, parent }; const r = findMark(id, b.kids, b); if (r) return r; }
  return null;
}
function addBookmark() {
  const p = S.pages[S.cur]; if (!p) return;
  const b = { id: uid('b'), title: `Seite ${S.cur + 1}`, pid: p.id, kids: [] };
  // nach Seitenreihenfolge einsortieren
  const i = S.bookmarks.findIndex(x => (pageNo(x.pid) || 1e9) > S.cur + 1);
  if (i < 0) S.bookmarks.push(b); else S.bookmarks.splice(i, 0, b);
  markDirty(); openSide('marks'); renameMark(b.id);
}
function renameMark(id) {
  const row = $(`#marksPanel [data-bid="${id}"]`); if (!row) return;
  const f = findMark(id); if (!f) return;
  const tx = $('.tx', row), inp = document.createElement('input');
  inp.value = f.b.title; inp.setAttribute('aria-label', 'Name des Lesezeichens');
  tx.replaceWith(inp); inp.focus(); inp.select();
  const done = save => { if (save && inp.value.trim()) { f.b.title = inp.value.trim(); markDirty(); } renderMarks(); };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
  inp.addEventListener('blur', () => done(true));
  inp.addEventListener('click', e => e.stopPropagation());
}
function renderMarks() {
  const el = $('#marksPanel');
  const rows = [];
  const walk = (list, depth) => {
    for (const b of list) {
      const n = pageNo(b.pid);
      rows.push(`<div class="sitem" role="button" tabindex="0" data-bid="${b.id}" style="padding-left:${8 + depth * 14}px" title="Doppelklick zum Umbenennen">
        <i data-i="bookmark"></i><span class="tx">${esc(b.title)}</span><span class="pg">${n || '–'}</span><button class="x" data-del="${b.id}" aria-label="Lesezeichen löschen" title="Löschen">×</button></div>`);
      walk(b.kids, depth + 1);
    }
  };
  walk(S.bookmarks, 0);
  el.innerHTML = `<div class="sphead"><span>Lesezeichen</span><button class="btn" id="bmAdd" title="Lesezeichen für die aktuelle Seite">+ Seite ${S.cur + 1}</button></div>` +
    (rows.length ? rows.join('') : '<p class="sempty">Noch keine Lesezeichen. Sie werden beim Speichern als Inhaltsverzeichnis in die PDF geschrieben und in jedem PDF-Programm angezeigt.</p>');
  $$('[data-i]', el).forEach(i => { i.outerHTML = icon(i.dataset.i); });
}
/* Kommentarliste: Art, markierter Text, Kommentar, Seite; filterbar und exportierbar */
const NOTE_FILTERS = [['all', 'Alle'], ['cmt', 'Mit Kommentar'], ['mark', 'Textmarkierungen'], ['note', 'Notizen'], ['draw', 'Zeichnungen und Formen'], ['other', 'Sonstiges']];
const noteGroup = a => (a.t === 'note' ? 'note' : a.t === 'mark' || a.t === 'hl' ? 'mark' : ['pen', 'rect', 'ellipse', 'line', 'arrow', 'check', 'cross'].includes(a.t) ? 'draw' : 'other');
function noteEntry(a) {
  let title = TOOL_NAMES[a.t] || a.t, quote = '', body = '';
  if (a.t === 'note') { title = 'Notiz'; body = a.text || 'Leere Notiz'; }
  else if (a.t === 'mark') { title = { hl: 'Markierung', ul: 'Unterstreichung', so: 'Durchstreichung' }[a.kind]; quote = a.text || ''; }
  else if (a.t === 'text') { title = 'Text'; quote = a.text.split('\n')[0]; }
  else if (a.t === 'stamp' || a.t === 'wm') quote = a.text;
  else if (a.t === 'measure') body = measureLabel(a) + ((a.scale || 1) > 1 ? ` (1 : ${a.scale})` : '');
  else if (a.t === 'pen') title = { fount: 'Füller', ball: 'Kugelschreiber', marker: 'Textmarker' }[penKind(a)] || 'Stift';
  if (a.comment) body = a.comment;
  return { title, quote, body };
}
function renderNotes() {
  const el = $('#notesPanel'), rows = [], f = S.noteFilter || 'all';
  let total = 0;
  S.pages.forEach((p, i) => {
    for (const a of p.annots) {
      if (a.pn) continue;
      total++;
      if (f === 'cmt' ? !(a.comment || (a.t === 'note' && a.text)) : f !== 'all' && noteGroup(a) !== f) continue;
      const { title, quote, body } = noteEntry(a);
      const col = a.t === 'redact' ? '#000000' : a.t === 'white' ? '#ffffff' : a.t === 'img' ? '#9aa1ad' : a.color || '#1b2130';
      rows.push(`<button class="sitem" data-pid="${p.id}" data-aid="${a.id}"><span class="dot" style="background:${col}"></span><span class="tx"><small>${esc(title)}</small>${quote ? `<q>${esc(quote.length > 140 ? quote.slice(0, 139) + '…' : quote)}</q>` : ''}${body ? `<span class="cb">${esc(body)}</span>` : ''}</span><span class="pg">${i + 1}</span></button>`);
    }
  });
  el.innerHTML = `<div class="sphead"><span>Kommentare</span><span>${rows.length === total ? total : rows.length + ' / ' + total}</span></div>
    <div class="nfbar"><select class="field" id="noteFilter" aria-label="Kommentare filtern">${NOTE_FILTERS.map(([k, l]) => `<option value="${k}"${k === f ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <button class="ibtn" id="noteExport" title="Kommentare als Textdatei speichern" aria-label="Kommentare exportieren"${total ? '' : ' disabled'}>${icon('save')}</button>
    <button class="ibtn" id="noteEye" title="${S.prefs.showMarks ? 'Markierungen auf den Seiten ausblenden' : 'Markierungen sind ausgeblendet – einblenden'}" aria-label="Markierungen ein- oder ausblenden" aria-pressed="${!S.prefs.showMarks}">${icon(S.prefs.showMarks ? 'eye' : 'eyeoff')}</button>
    <button class="ibtn" id="noteSettings" title="Einstellungen für Kommentare" aria-label="Einstellungen für Kommentare">${icon('gear')}</button></div>` +
    (rows.length ? rows.join('') : `<p class="sempty">${total ? 'Keine Einträge für diesen Filter.' : 'Noch keine Kommentare. Notizen, Markierungen, Stempel und Zeichnungen erscheinen hier, geordnet nach Seiten. Jedes Element kann über die Sprechblase einen eigenen Kommentar bekommen.'}</p>`);
}
async function exportNotes() {
  const lines = [`Kommentare zu ${S.docName}`, `Erstellt am ${new Date().toLocaleString('de-DE')} von ${commentAuthor()}`, ''];
  S.pages.forEach((p, i) => {
    const list = p.annots.filter(a => !a.pn);
    if (!list.length) return;
    lines.push(`--- Seite ${i + 1} ---`);
    for (const a of list) {
      const { title, quote, body } = noteEntry(a);
      lines.push(`• ${title}${quote ? `: „${quote}“` : ''}`);
      if (body) lines.push(`  ${body.replace(/\n/g, '\n  ')}`);
    }
    lines.push('');
  });
  await saveBytes(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/plain;charset=utf-8' }), baseName() + '-Kommentare.txt');
}
function updateNoteBadge() {
  let n = 0;
  for (const p of S.pages) for (const a of p.annots) if (!a.pn) n++;
  const b = $('#noteBadge'); b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
}
function gotoAnnot(pid, aid) {
  const p = pageById(pid); if (!p) return;
  const a = p.annots.find(x => x.id === aid); if (!a) return;
  setTool('select'); select(p.id, a.id);
  const e = els.get(p.id), b = bbox(a);
  viewer.scrollTo({ top: e.wrap.offsetTop + b.y * S.zoom - viewer.clientHeight * 0.3, left: Math.max(0, e.wrap.offsetLeft + b.x * S.zoom - viewer.clientWidth / 3), behavior: reduceMotion ? 'auto' : 'smooth' });
  setCurrent(S.pages.indexOf(p));
  if (innerWidth <= 760) { work.classList.remove('thumbs-open'); $('#btnThumbs').setAttribute('aria-pressed', 'false'); }
}
/* Lesezeichen als PDF-Gliederung schreiben */
function writeOutline(out, pageList) {
  if (!S.bookmarks.length) return;
  const idx = new Map(pageList.map((p, i) => [p.id, i])), pages = out.getPages(), ctx = out.context;
  const { PDFName, PDFHexString, PDFNumber } = PL;
  const valid = list => list.flatMap(b => {
    const kids = valid(b.kids);
    if (!idx.has(b.pid)) return kids;   // Seite gelöscht: Unterpunkte rücken auf
    return [{ title: b.title, page: pages[idx.get(b.pid)], kids }];
  });
  const items = valid(S.bookmarks);
  if (!items.length) return;
  const count = list => list.reduce((s, b) => s + 1 + count(b.kids), 0);
  const build = (list, parentRef) => {
    const refs = list.map(() => ctx.nextRef());
    list.forEach((b, i) => {
      const d = ctx.obj({ Title: PDFHexString.fromText(b.title), Parent: parentRef, Dest: [b.page.ref, PDFName.of('Fit')] });
      if (i > 0) d.set(PDFName.of('Prev'), refs[i - 1]);
      if (i < list.length - 1) d.set(PDFName.of('Next'), refs[i + 1]);
      if (b.kids.length) {
        const kr = build(b.kids, refs[i]);
        d.set(PDFName.of('First'), kr[0]); d.set(PDFName.of('Last'), kr[kr.length - 1]);
        d.set(PDFName.of('Count'), PDFNumber.of(-count(b.kids)));
      }
      ctx.assign(refs[i], d);
    });
    return refs;
  };
  const rootRef = ctx.nextRef(), top = build(items, rootRef);
  ctx.assign(rootRef, ctx.obj({ Type: 'Outlines', First: top[0], Last: top[top.length - 1], Count: PDFNumber.of(count(items)) }));
  out.catalog.set(PDFName.of('Outlines'), rootRef);
  if (!S.meta.pageMode) out.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
}

/* ---------- Formularfelder (AcroForm) ausfüllen ---------- */
const formKey = (src, name) => src + '|' + name;
const formPending = new Map();
function formsOf(p) {
  const k = p.src + ':' + p.idx;
  if (S.forms.has(k)) return Promise.resolve(S.forms.get(k));
  if (!formPending.has(k)) formPending.set(k, (async () => {
    let list = [];
    try {
      const anns = await S.proxies.get(k).getAnnotations({ intent: 'display' });
      list = anns.filter(a => a.subtype === 'Widget' && a.fieldName && ['Tx', 'Btn', 'Ch'].includes(a.fieldType) && !a.pushButton && !a.hidden).map(a => ({
        name: a.fieldName, type: a.fieldType === 'Tx' ? 'text' : a.fieldType === 'Ch' ? 'choice' : a.radioButton ? 'radio' : 'check',
        rect: a.rect, multi: !!a.multiLine, ro: !!a.readOnly, max: a.maxLen || 0,
        options: (a.options || []).map(o => [o.exportValue, o.displayValue]),
        on: a.radioButton ? a.buttonValue : a.exportValue || 'Yes',
        init: a.fieldValue, fs: (a.defaultAppearanceData && a.defaultAppearanceData.fontSize) || 0,
        bc: a.borderColor && a.borderColor.length === 3 ? Array.from(a.borderColor) : null,
        bw: a.borderStyle && a.borderStyle.width != null ? a.borderStyle.width : 1,
      }));
    } catch (e) { list = []; }
    S.forms.set(k, list); formPending.delete(k);
    return list;
  })());
  return formPending.get(k);
}
function formValue(p, f) {
  const k = formKey(p.src, f.name);
  if (k in S.formVals) return S.formVals[k];
  if (f.type === 'check') return f.init != null && f.init !== 'Off' && (f.init === f.on || f.init === true);
  if (f.type === 'radio') return f.init && f.init !== 'Off' ? String(f.init) : '';
  return Array.isArray(f.init) ? f.init.join(', ') : f.init == null ? '' : String(f.init);
}
function setFormValue(p, f, v) {
  S.formVals[formKey(p.src, f.name)] = v;
  S.formTouched.add(p.src);
  // gleiche Felder auf anderen Seiten mitziehen
  for (const q of S.pages) if (q.src === p.src) { const e = els.get(q.id); if (e && e.forml) syncFormLayer(q); }
  markDirty();
}
async function buildFormLayer(p) {
  const e = els.get(p.id); if (!e) return;
  const list = await formsOf(p);
  if (!list.length || els.get(p.id) !== e) return;
  const [W, H] = dims(p), vp = S.proxies.get(p.src + ':' + p.idx).getViewport({ scale: 1, rotation: rotOf(p) });
  e.forml.innerHTML = '';
  list.forEach((f, i) => {
    const r = vp.convertToViewportRectangle(f.rect), x = Math.min(r[0], r[2]), y = Math.min(r[1], r[3]), w = Math.abs(r[2] - r[0]), h = Math.abs(r[3] - r[1]);
    let el;
    if (f.type === 'text') { el = document.createElement(f.multi ? 'textarea' : 'input'); if (!f.multi) el.type = 'text'; if (f.max) el.maxLength = f.max; }
    else if (f.type === 'choice') { el = document.createElement('select'); el.innerHTML = '<option value=""></option>' + f.options.map(([v, d]) => `<option value="${esc(v)}">${esc(d)}</option>`).join(''); }
    else { el = document.createElement('button'); el.type = 'button'; el.setAttribute('role', f.type === 'radio' ? 'radio' : 'checkbox'); }
    el.className = 'ff'; el.dataset.fi = i; el.title = f.name; el.setAttribute('aria-label', f.name);
    if (f.ro) el.disabled = true;
    const fs = f.fs || clamp((f.multi ? 10 : h * 0.62), 6, 12);
    Object.assign(el.style, { left: x / W * 100 + '%', top: y / H * 100 + '%', width: w / W * 100 + '%', height: h / H * 100 + '%' });
    el.style.setProperty('--fs', fs + 'px');
    if (f.bc && f.bw > 0) el.style.setProperty('--fbc', `rgb(${f.bc.join(',')})`);
    if (f.type === 'radio') el.style.borderRadius = '50%';
    el.addEventListener('pointerdown', ev => ev.stopPropagation());
    if (f.type === 'text') el.addEventListener('input', () => setFormValue(p, f, el.value));
    else if (f.type === 'choice') el.addEventListener('change', () => setFormValue(p, f, el.value));
    else el.addEventListener('click', () => {
      if (f.type === 'check') setFormValue(p, f, !formValue(p, f));
      else setFormValue(p, f, formValue(p, f) === f.on ? '' : f.on);
    });
    el.addEventListener('keydown', ev => ev.stopPropagation());
    e.forml.append(el);
  });
  syncFormLayer(p);
}
function syncFormLayer(p) {
  const e = els.get(p.id), list = S.forms.get(p.src + ':' + p.idx);
  if (!e || !e.forml || !list) return;
  for (const el of e.forml.children) {
    const f = list[+el.dataset.fi], v = formValue(p, f);
    if (f.type === 'check' || f.type === 'radio') { const on = f.type === 'check' ? !!v : v === f.on; el.textContent = on ? (f.type === 'radio' ? '●' : '✓') : ''; el.setAttribute('aria-checked', String(on)); }
    else if (document.activeElement !== el) el.value = v;
  }
}
/* Beim Speichern: Werte als Seiteninhalt einzeichnen, die ausgefüllten Felder werden dabei eingebettet */
async function drawFormValues(pg, p, getFont, clean) {
  if (!S.formTouched.has(p.src)) return;
  const list = await formsOf(p); if (!list.length) return;
  const font = await getFont('Helvetica', false), black = PL.rgb(0.07, 0.07, 0.1);
  for (const f of list) {
    const v = formValue(p, f), [x0, y0, x1, y1] = [Math.min(f.rect[0], f.rect[2]), Math.min(f.rect[1], f.rect[3]), Math.max(f.rect[0], f.rect[2]), Math.max(f.rect[1], f.rect[3])];
    const w = x1 - x0, h = y1 - y0;
    // Rahmen des Feldes bleibt sichtbar, auch wenn das Feld selbst eingebettet wird
    if (f.bc && f.bw > 0) {
      const bc = PL.rgb(f.bc[0] / 255, f.bc[1] / 255, f.bc[2] / 255);
      if (f.type === 'radio') pg.drawCircle({ x: x0 + w / 2, y: y0 + h / 2, size: Math.min(w, h) / 2 - f.bw / 2, borderColor: bc, borderWidth: f.bw });
      else pg.drawRectangle({ x: x0 + f.bw / 2, y: y0 + f.bw / 2, width: w - f.bw, height: h - f.bw, borderColor: bc, borderWidth: f.bw });
    }
    if (f.type === 'check' && v) {
      const s = Math.min(w, h) * 0.8, cx = x0 + w / 2, cy = y0 + h / 2;
      pg.drawSvgPath(`M ${cx - s * 0.35} ${-(cy + 0.02 * s)} L ${cx - s * 0.08} ${-(cy - 0.28 * s)} L ${cx + s * 0.4} ${-(cy + 0.32 * s)}`, { x: 0, y: 0, borderColor: black, borderWidth: Math.max(0.8, s * 0.12), borderLineCap: PL.LineCapStyle.Round });
    } else if (f.type === 'radio' && v === f.on) {
      pg.drawCircle({ x: x0 + w / 2, y: y0 + h / 2, size: Math.min(w, h) * 0.25, color: black });
    } else if ((f.type === 'text' || f.type === 'choice') && v) {
      const label = f.type === 'choice' ? ((f.options.find(o => o[0] === v) || [v, v])[1]) : v;
      const size = f.fs || clamp(f.multi ? 10 : h * 0.62, 6, 12);
      const lines = f.multi ? String(label).split('\n') : [String(label).replace(/\n/g, ' ')];
      lines.forEach((ln, i) => {
        const y = f.multi ? y1 - 2 - size * 0.9 - i * size * 1.15 : y0 + (h - size * 0.7) / 2;
        if (y < y0 - 1) return;
        pg.drawText(clean(font, ln), { x: x0 + 2, y, size, font, color: black });
      });
    }
  }
  // Widgets der Felder entfernen, die Werte stehen jetzt fest im Seiteninhalt
  const annots = pg.node.Annots(); if (!annots) return;
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1);
  const keep = [];
  for (let i = 0; i < annots.size(); i++) {
    const ref = annots.get(i), d = annots.lookup(i);
    const st = d && d.lookup ? d.lookup(PL.PDFName.of('Subtype')) : null, rect = d && d.lookup ? d.lookup(PL.PDFName.of('Rect')) : null;
    const r = rect && rect.asArray ? rect.asArray().map(n => n.asNumber ? n.asNumber() : 0) : null;
    const isField = st && st.toString() === '/Widget' && r && list.some(f => near([Math.min(f.rect[0], f.rect[2]), Math.min(f.rect[1], f.rect[3]), Math.max(f.rect[0], f.rect[2]), Math.max(f.rect[1], f.rect[3])], [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]));
    if (!isField) keep.push(ref);
  }
  pg.node.set(PL.PDFName.of('Annots'), pg.doc.context.obj(keep));
}

/* ---------- Lesemodus und Nachtmodus ---------- */
function setReading(on) {
  commitEdit();
  S.reading = on;
  document.body.classList.toggle('reading', on);
  $('#readbar').hidden = !on;
  if (on) {
    if (S.tool !== 'select') setTool('select');
    const el = document.documentElement, r = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null;
    if (r && r.catch) r.catch(() => {});
  } else if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  setTimeout(fitWidth, 60);
  updateStatus();
}
function setNight(on) {
  S.night = on; if (on && S.sepia) setSepia(false);
  pagesEl.classList.toggle('night', on);
  lsSet('pdfwb.night', on ? '1' : '0');
  $('#readNight').setAttribute('aria-pressed', String(on));
  $('#mNight').textContent = (on ? '✓ ' : '') + 'Nachtmodus für Seiten';
}

/* ---------- Teilen (iPad/iPhone: Teilen-Menü) ---------- */
function canShareFiles() {
  try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] })); } catch (e) { return false; }
}
async function sharePdf() {
  commitEdit(); if (S.busy) return;
  busy(true, 'PDF wird für das Teilen erstellt …');
  let file;
  try { file = new File([await buildPdf(S.pages)], baseName() + '-bearbeitet.pdf', { type: 'application/pdf' }); }
  catch (e) { console.error(e); busy(false); toast('Die PDF konnte nicht erstellt werden.'); return; }
  busy(false);
  // Teilen braucht eine frische Nutzeraktion, deshalb noch ein Tippen
  if (!await ask('PDF ist bereit', `„${file.name}“ über das Teilen-Menü senden, speichern oder in einer anderen App öffnen.`, 'Teilen', 'Abbrechen', false)) return;
  try { await navigator.share({ files: [file], title: file.name }); }
  catch (e) { if (!e || e.name !== 'AbortError') toast('Teilen ist hier nicht möglich. Bitte „Speichern“ verwenden.'); }
}

/* ---------- Automatisch zwischenspeichern (IndexedDB) ---------- */
let idbP = null;
function idb() {
  if (!idbP) idbP = new Promise((res, rej) => {
    try { const r = indexedDB.open('pdf-werkbank', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }
    catch (e) { rej(e); }
  });
  return idbP;
}
function idbReq(mode, fn) {
  return idb().then(db => new Promise((res, rej) => {
    const tx = db.transaction('kv', mode), r = fn(tx.objectStore('kv'));
    tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
  }));
}
const idbGet = k => idbReq('readonly', s => s.get(k));
const idbSet = (k, v) => idbReq('readwrite', s => s.put(v, k));
const idbDel = k => idbReq('readwrite', s => s.delete(k));
const idbKeys = () => idbReq('readonly', s => s.getAllKeys());
const savedSrc = new Set();
let autoT = 0;
function scheduleAutosave() {
  if (S.sample || !S.pages.length) return;
  if (S.shareSess) { S.shareSess.changed(); if (!S.lib) return; }
  clearTimeout(autoT);
  if (S.lib) { libState('pending'); autoT = setTimeout(libSave, 1200); return; }
  autoT = setTimeout(autosave, 1500);
}
/* kompletter Bearbeitungsstand (Seiten, Elemente, Lesezeichen, Formulare); Quellen-PDFs separat */
function docState(imgIds) {
  if (!imgIds) { imgIds = new Set(); for (const p of S.pages) for (const a of p.annots) if (a.img) imgIds.add(a.img); }
  return {
    v: 1, savedAt: Date.now(), docName: S.docName, meta: S.meta, pages: S.pages, srcIds: [...S.sources.keys()],
    images: [...S.images].filter(([id]) => imgIds.has(id)), uidN, blankSrc: S.blankSrc, dirty: S.dirty,
    bookmarks: S.bookmarks, formVals: S.formVals, formTouched: [...S.formTouched], paperSrc: [...S.paperSrc],
    recs: S.recs || [], cards: S.cards || [], cite: S.cite || null, exams: S.exams || [], receipts: S.receipts || [], slides: S.slides || null,
  };
}
/* gespeicherten Stand in den Editor laden (Sitzung oder Bibliothek) */
async function applyState(sess, sourceOf) {
  uidN = Math.max(uidN, sess.uidN || 0) + 1;
  for (const id of sess.srcIds) {
    if (S.sources.has(id)) continue;
    const src = await sourceOf(id);
    if (!src) throw new Error('Quelle fehlt');
    await addSource(src.bytes, src.name, id);
  }
  S.images = new Map(sess.images || []);
  S.pages = sess.pages; S.docName = sess.docName; S.meta = sess.meta || S.meta; S.blankSrc = sess.blankSrc || null;
  S.recs = sess.recs || []; S.cards = sess.cards || []; S.audio = new Map(); savedAud.clear();
  S.slides = sess.slides || null; S.cite = sess.cite || null; S.exams = sess.exams || []; S.receipts = sess.receipts || []; S.einv = null;
  S.bookmarks = sess.bookmarks || []; S.formVals = sess.formVals || {}; S.formTouched = new Set(sess.formTouched || []); S.paperSrc = new Map(sess.paperSrc || []);
  S.sample = false; S.dirty = !!sess.dirty; S.hist = []; S.fut = []; S.cur = 0;
  await Promise.all(S.pages.filter(hasCE).map(ensureDerived));
  S.zoom = initialZoom(); buildViewer(); updateTitle(); updateUndo();
}
async function autosave() {
  try {
    for (const s of S.sources.values()) if (!savedSrc.has(s.id)) { await idbSet('src:' + s.id, { name: s.name, bytes: s.bytes }); savedSrc.add(s.id); }
    const imgIds = new Set();
    for (const p of S.pages) for (const a of p.annots) if (a.img) imgIds.add(a.img);
    await idbSet(sessKey(), docState(imgIds));
    await persistAudio();
    // Quellen behalten, die irgendeine gespeicherte Sitzung braucht (mehrere Fenster der Desktop-App)
    const keys = await idbKeys(), keep = new Set([...S.sources.keys()].map(k => 'src:' + k));
    for (const k of keys) if (String(k).startsWith('session') && k !== sessKey()) { try { const o = await idbGet(k); for (const id of (o && o.srcIds) || []) keep.add('src:' + id); } catch (e) { /* egal */ } }
    for (const k of keys) if (String(k).startsWith('src:') && !keep.has(k)) { await idbDel(k); savedSrc.delete(String(k).slice(4)); }
  } catch (e) { /* Zwischenspeicher nicht verfügbar */ }
}
async function restoreSession() {
  let sess;
  try { sess = await idbGet('session'); } catch (e) { return false; }
  if (!sess || !sess.pages || !sess.pages.length) return false;
  const when = new Date(sess.savedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
  if (!await ask('Letzte Sitzung fortsetzen?', `„${sess.docName}“ vom ${when}, mit allen Änderungen.`, 'Fortsetzen', 'Neu starten', false)) {
    try { await idbDel('session'); } catch (e) { /* egal */ }
    return false;
  }
  busy(true, 'Sitzung wird wiederhergestellt …');
  try {
    await applyState(sess, async id => { const s = await idbGet('src:' + id); if (s) savedSrc.add(id); return s; });
    busy(false); setMsg('Sitzung wiederhergestellt');
    return true;
  } catch (e) {
    console.error(e); busy(false);
    for (const id of [...S.sources.keys()]) dropSource(id);
    S.pages = [];
    toast('Die letzte Sitzung konnte nicht wiederhergestellt werden.');
    return false;
  }
}

/* ---------- Markierungen als echte PDF-Kommentare ---------- */
const EXPORTABLE = new Set(['mark', 'hl', 'pen', 'rect', 'ellipse', 'line', 'arrow', 'text', 'stamp']);
const PDF_MARK = { hl: 'Highlight', ul: 'Underline', so: 'StrikeOut' };
const commentAuthor = () => S.prefs.author || S.meta.author || 'PDF Werkbank';
function addTextNote(out, pg, [x, y], text, color) {
  const c = hex2rgb(color), ctx = out.context;
  const ann = ctx.obj({
    Type: 'Annot', Subtype: 'Text', F: 4, Name: 'Comment', Open: false, Rect: [x, y - 16, x + 16, y],
    Contents: PL.PDFHexString.fromText(text), T: PL.PDFHexString.fromText(commentAuthor()), M: PL.PDFString.fromDate(new Date()), C: [c.red, c.green, c.blue],
  });
  pg.node.addAnnot(ctx.register(ann));
}
async function exportAnnot(out, pg, a, T, R, getFont) {
  const { PDFName, PDFHexString, PDFString } = PL, ctx = out.context;
  const col = hex2rgb(a.color || '#000000'), C = [col.red, col.green, col.blue];
  const n = v => Math.round(v * 1000) / 1000;
  const rgbOp = op => `${n(C[0])} ${n(C[1])} ${n(C[2])} ${op}`;
  const pathOps = sg => sg.map(sx => {
    if (sx[0] === 'Z') return 'h';
    const pts = [];
    for (let i = 1; i < sx.length; i += 2) { const q = T(sx[i], sx[i + 1]); pts.push(n(q[0]), n(q[1])); }
    return pts.join(' ') + ' ' + { M: 'm', L: 'l', C: 'c' }[sx[0]];
  }).join(' ');
  const vb = bbox(a), pad = (a.sw || 1) + 2;
  const cs = [[vb.x - pad, vb.y - pad], [vb.x + vb.w + pad, vb.y - pad], [vb.x - pad, vb.y + vb.h + pad], [vb.x + vb.w + pad, vb.y + vb.h + pad]].map(([x, y]) => T(x, y));
  const rect = [Math.min(...cs.map(q => q[0])), Math.min(...cs.map(q => q[1])), Math.max(...cs.map(q => q[0])), Math.max(...cs.map(q => q[1]))].map(n);
  const extra = {}, res = {};
  let subtype, ops = '', contents = a.comment || '';
  const useGS = gs => { res.ExtGState = { G0: { Type: 'ExtGState', ...gs } }; ops = '/G0 gs ' + ops; };
  const textOps = async (font, fname, size, color, lines) => {
    const th = R * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
    res.Font = { ...(res.Font || {}), [fname]: font.ref };
    return lines.map(([str, x, y]) => {
      if (!str) return '';
      const [px, py] = T(x, y), enc = font.encodeText(Array.from(str).map(ch => { try { font.encodeText(ch); return ch; } catch (e) { return '?'; } }).join(''));
      return `BT /${fname} ${n(size)} Tf ${color} ${n(c)} ${n(s)} ${n(-s)} ${n(c)} ${n(px)} ${n(py)} Tm ${enc.toString()} Tj ET`;
    }).join(' ');
  };
  switch (a.t) {
    case 'mark': case 'hl': {
      const rects = a.t === 'mark' ? a.rects : [{ x: a.x, y: a.y, w: a.w, h: a.h }], kind = a.t === 'hl' ? 'hl' : a.kind;
      subtype = PDF_MARK[kind];
      extra.QuadPoints = rects.flatMap(r => [T(r.x, r.y), T(r.x + r.w, r.y), T(r.x, r.y + r.h), T(r.x + r.w, r.y + r.h)].flat()).map(n);
      if (kind === 'hl') {
        const op = (a.op || 40) / 100;
        ops = rgbOp('rg') + ' ' + rects.map(r => pathOps([['M', r.x, r.y], ['L', r.x + r.w, r.y], ['L', r.x + r.w, r.y + r.h], ['L', r.x, r.y + r.h], ['Z']]) + ' f').join(' ');
        useGS({ ca: op, CA: op, BM: 'Multiply' }); extra.CA = op;
      } else ops = rgbOp('RG') + ' ' + markSegs({ ...a, kind, rects }).map(([, q]) => `${n(q.w)} w ` + pathOps(q.d) + ' S').join(' ');
      // wie in Acrobat: markierter Text im Kommentar, eigener Kommentar hat Vorrang
      if (a.text) contents = a.comment ? `${a.comment}\n\n„${a.text}“` : a.text;
      break;
    }
    case 'pen': {
      subtype = 'Ink';
      extra.InkList = [a.pts.flatMap(q => T(q[0], q[1]).map(n))];
      extra.BS = { W: a.sw };
      ops = penKind(a) === 'fount' ? rgbOp('rg') + ' ' + pathOps(penOutline(a)) + ' f' : `${n(a.sw)} w 1 J 1 j ` + rgbOp('RG') + ' ' + pathOps(segs(a)) + ' S';
      const op = (a.op == null ? 100 : a.op) / 100;
      if (op < 1 || penKind(a) === 'marker') { useGS({ ca: op, CA: op, ...(penKind(a) === 'marker' ? { BM: 'Multiply' } : {}) }); extra.CA = op; }
      break;
    }
    case 'rect': case 'ellipse':
      subtype = a.t === 'rect' ? 'Square' : 'Circle'; extra.BS = { W: a.sw };
      {
        const da = dashOf(a), fo = FILL_OP[a.fill];
        if (da) { extra.BS = { W: a.sw, S: PDFName.of('D'), D: da.map(n) }; }
        const dop = da ? `[${da.map(n).join(' ')}] 0 d ${a.dash === 'dot' ? '1 J ' : ''}` : '';
        if (fo) {
          extra.IC = C;
          ops = rgbOp('rg') + ' ' + pathOps(segs(a)) + ' f ';
          if (fo < 1) { res.ExtGState = { G0: { Type: 'ExtGState', ca: fo }, G1: { Type: 'ExtGState', ca: 1 } }; ops = '/G0 gs ' + ops + '/G1 gs '; }
        }
        ops += `${n(a.sw)} w ${dop}` + rgbOp('RG') + ' ' + pathOps(segs(a)) + ' S';
      }
      break;
    case 'line': case 'arrow':
      subtype = 'Line'; extra.L = [...T(a.x1, a.y1), ...T(a.x2, a.y2)].map(n); extra.BS = { W: a.sw };
      if (a.t === 'arrow') extra.LE = [PDFName.of('None'), PDFName.of('OpenArrow')];
      {
        const da = dashOf(a), sg = segs(a);
        if (da) { extra.BS = { W: a.sw, S: PDFName.of('D'), D: da.map(n) }; ops = `${n(a.sw)} w 1 J 1 j [${da.map(n).join(' ')}] 0 d ` + rgbOp('RG') + ' ' + pathOps(sg.slice(0, 2)) + ' S' + (sg.length > 2 ? ' [] 0 d ' + pathOps(sg.slice(2)) + ' S' : ''); }
        else ops = `${n(a.sw)} w 1 J 1 j ` + rgbOp('RG') + ' ' + pathOps(sg) + ' S';
      }
      break;
    case 'text': {
      subtype = 'FreeText';
      const font = await getFont(a.font, a.bold), f = FONT(a.font);
      const W = textWidth(a), lines = a.text.split('\n').map((ln, i) => [ln, lineX(a, ln, W), a.y + f.bl * a.size + i * LH * a.size]);
      if (a.bg) { const bc = hex2rgb(a.bg), b = bbox(a), pd = a.size * 0.18; ops += `${n(bc.red)} ${n(bc.green)} ${n(bc.blue)} rg ` + pathOps([['M', b.x - pd, b.y - pd * 0.4], ['L', b.x + b.w + pd, b.y - pd * 0.4], ['L', b.x + b.w + pd, b.y + b.h + pd * 0.4], ['L', b.x - pd, b.y + b.h + pd * 0.4], ['Z']]) + ' f '; }
      ops += await textOps(font, 'F0', a.size, rgbOp('rg'), lines);
      extra.DA = PDFString.of(`/Helv ${n(a.size)} Tf ${rgbOp('rg')}`);
      contents = a.text + (a.comment ? '\n\n' + a.comment : '');
      break;
    }
    case 'stamp': {
      subtype = 'Stamp'; extra.Name = PDFName.of('Approved');
      const g = stampGeom(a), font = await getFont('Helvetica', true);
      const x = a.x + g.sw / 2, y = a.y + g.sw / 2, w = g.w - g.sw, h = g.h - g.sw;
      ops = `${n(g.sw)} w ` + rgbOp('RG') + ' ' + pathOps([['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']]) + ' S ';
      ops += await textOps(font, 'F0', a.size, rgbOp('rg'), [[a.text, a.x + g.pad, a.y + g.base]]);
      contents = a.comment || a.text;
      break;
    }
    default: return false;
  }
  const ap = ctx.register(ctx.flateStream(ops, { Type: 'XObject', Subtype: 'Form', FormType: 1, BBox: rect, Resources: res }));
  const dict = ctx.obj({
    Type: 'Annot', Subtype: subtype, Rect: rect, F: 4, C, NM: PDFHexString.fromText(a.id),
    T: PDFHexString.fromText(commentAuthor()), M: PDFString.fromDate(new Date()), Contents: PDFHexString.fromText(contents), AP: { N: ap }, ...extra,
  });
  pg.node.addAnnot(ctx.register(dict));
  return true;
}

/* ---------- PDF erzeugen und speichern ---------- */
/* zuletzt gezeichneten Inhaltsstrom von pdf-lib an den Anfang der Seite stellen (= unter den Seiteninhalt) */
function sinkStream(pg) {
  const ref = pg.contentStreamRef; if (!ref) return;
  const arr = pg.node.Contents(), i = arr && typeof arr.indexOf === 'function' ? arr.indexOf(ref) : null;
  if (i == null) return;
  arr.remove(i); arr.insert(0, ref);
  pg.contentStream = undefined; pg.contentStreamRef = undefined;
}
async function buildPdf(pageList) {
  const conv = await pagesForExport(pageList);
  try { return await buildPdfInner(conv.pages); } finally { for (const id of conv.temp) S.images.delete(id); }
}
async function buildPdfInner(pageList) {
  const { PDFDocument, StandardFonts, degrees, LineCapStyle, BlendMode, rgb } = PL;
  await ensureFontsOf(pageList); // Textbreiten (Ausrichtung, Hintergrund) mit der echten Schrift messen
  const out = await PDFDocument.create();
  const libDocs = new Map(), fontCache = new Map(), imgCache = new Map();
  let fkReady = false;
  const getFont = async (name, bold) => {
    const f = FONT(name);
    if (f.file) {
      const key = f.file + (bold && !f.noBold ? 'B' : '');
      if (!fontCache.has(key)) {
        try {
          if (!fkReady) { out.registerFontkit(await loadFontkit()); fkReady = true; }
          fontCache.set(key, await out.embedFont(await fontFile(name, bold), { subset: true }));
        } catch (e) { console.warn('Schrift', name, e); toast('Schrift „' + f.label + '“ nicht verfügbar, ersatzweise Helvetica'); fontCache.set(key, await getFont('Helvetica', bold)); }
      }
      return fontCache.get(key);
    }
    const key = f.std[bold ? 1 : 0];
    if (!fontCache.has(key)) fontCache.set(key, await out.embedFont(StandardFonts[key]));
    return fontCache.get(key);
  };
  const clean = (font, str) => Array.from(str.replace(/\t/g, '    ')).map(ch => { try { font.encodeText(ch); return ch; } catch (e) { return '?'; } }).join('');
  const usedFields = new Set();
  for (const p of pageList) {
    let ld = libDocs.get(p.src);
    if (!ld) {
      try { ld = await PDFDocument.load(S.sources.get(p.src).bytes, { updateMetadata: false }); }
      catch (e) {
        if (e && /encrypt/i.test(e.message || e.name)) throw new Error(`„${S.sources.get(p.src).name}“ ist verschlüsselt. Mit Änderungen speichern ist dafür hier nicht möglich.`);
        throw e;
      }
      libDocs.set(p.src, ld);
    }
    const [pg] = await out.copyPages(ld, [p.idx]);
    out.addPage(pg);
    if (hasCE(p)) ENG.editPage(out, pg, await analysisOf(p), p.ce);
    const R = rotOf(p);
    pg.setRotation(degrees(R));
    const vp = proxyOf(p).getViewport({ scale: 1, rotation: R });
    const T = (x, y) => vp.convertToPdfPoint(x, y);
    const svgMap = (x, y) => { const q = T(x, y); return [q[0], -q[1]]; };
    // Elemente „hinter dem PDF-Inhalt“ kommen zuerst in einen eigenen Inhaltsstrom, der vor den Seiteninhalt gestellt wird
    const unders = p.annots.filter(a => a.under && a.t !== 'note');
    let sunk = !unders.length;
    for (const a of unders.concat(p.annots.filter(a => !(a.under && a.t !== 'note')))) {
      if (!sunk && !a.under) { sinkStream(pg); sunk = true; }
      // erkannte Handschrift als unsichtbarer Text darüber: In jedem PDF-Programm durchsuchbar und kopierbar
      if (a.ink && a.inkIds) {
        try {
          const ids = new Set(a.inkIds.split(',')), bs = p.annots.filter(x => ids.has(x.id)).map(bbox);
          if (bs.length) {
            const x0 = Math.min(...bs.map(b => b.x)), y0 = Math.min(...bs.map(b => b.y)), y1 = Math.max(...bs.map(b => b.y + b.h));
            const font = await getFont('Helvetica', false), lines = a.ink.split('\n').filter(l => l.trim()), lh = (y1 - y0) / Math.max(1, lines.length), sz = clamp(lh * 0.75, 4, 48);
            lines.forEach((ln, i) => { const [x, y] = T(x0, y0 + (i + 0.8) * lh); pg.drawText(clean(font, ln), { x, y, size: sz, font, opacity: 0, rotate: degrees(R) }); });
          }
        } catch (e) { console.warn('Handschrift-Text', e); }
      }
      // als bearbeitbarer PDF-Kommentar speichern (mit eigener Darstellung)
      if (S.prefs.exportMarks === 'annots' && EXPORTABLE.has(a.t) && !a.under) {
        try { if (await exportAnnot(out, pg, a, T, R, getFont)) continue; } catch (e) { console.warn('Kommentar wird eingebettet', e); }
      }
      if (a.t === 'mark') {
        for (const [k, q] of markSegs(a)) {
          if (k === 'fill') pg.drawSvgPath(dOf(q, svgMap), { x: 0, y: 0, color: hex2rgb(a.color), opacity: (a.op || 40) / 100, blendMode: BlendMode.Multiply });
          else pg.drawSvgPath(dOf(q.d, svgMap), { x: 0, y: 0, borderColor: hex2rgb(a.color), borderWidth: q.w });
        }
      } else if (a.t === 'text') {
        const font = await getFont(a.font, a.bold), f = FONT(a.font);
        if (a.bg) {
          const b = bbox(a), pd = a.size * 0.18, x = b.x - pd, y = b.y - pd * 0.4, w = b.w + 2 * pd, h = b.h + pd * 0.8;
          pg.drawSvgPath(dOf([['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']], svgMap), { x: 0, y: 0, color: hex2rgb(a.bg) });
        }
        const W = textWidth(a);
        a.text.split('\n').forEach((ln, i) => {
          if (!ln) return;
          const [x, y] = T(lineX(a, ln, W), a.y + f.bl * a.size + i * LH * a.size);
          pg.drawText(clean(font, ln), { x, y, size: a.size, font, color: hex2rgb(a.color), rotate: degrees(R) });
        });
      } else if (a.t === 'img') {
        const im = S.images.get(a.img); if (!im) continue;
        let emb = imgCache.get(a.img);
        if (!emb) { emb = im.fmt === 'jpg' ? await out.embedJpg(im.url) : await out.embedPng(im.url); imgCache.set(a.img, emb); }
        const [x, y] = T(a.x, a.y + a.h);
        pg.drawImage(emb, { x, y, width: a.w, height: a.h, rotate: degrees(R) });
      } else if (a.t === 'stamp') {
        const g = stampGeom(a), font = await getFont('Helvetica', true), col = hex2rgb(a.color);
        const x = a.x + g.sw / 2, y = a.y + g.sw / 2, w = g.w - g.sw, h = g.h - g.sw, r = Math.min(a.size * 0.22, w / 2, h / 2), k = 0.5523 * r;
        const rr = [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - r + k, y, x + w, y + r - k, x + w, y + r], ['L', x + w, y + h - r], ['C', x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h],
          ['L', x + r, y + h], ['C', x + r - k, y + h, x, y + h - r + k, x, y + h - r], ['L', x, y + r], ['C', x, y + r - k, x + r - k, y, x + r, y], ['Z']];
        pg.drawSvgPath(dOf(rr, svgMap), { x: 0, y: 0, color: col, opacity: 0.07, borderColor: col, borderWidth: g.sw, borderOpacity: 1 });
        const [tx, ty] = T(a.x + g.pad, a.y + g.base);
        pg.drawText(clean(font, a.text), { x: tx, y: ty, size: a.size, font, color: col, rotate: degrees(R) });
      } else if (a.t === 'wm') {
        const font = await getFont('Helvetica', true), txt = clean(font, a.text), w = font.widthOfTextAtSize(txt, a.size);
        const al = a.ang * Math.PI / 180, dx = -w / 2, dy = a.size * 0.35;
        const px = a.x + dx * Math.cos(al) + dy * Math.sin(al), py = a.y - dx * Math.sin(al) + dy * Math.cos(al);
        const [tx, ty] = T(px, py);
        pg.drawText(txt, { x: tx, y: ty, size: a.size, font, color: hex2rgb(a.color), opacity: a.op / 100, rotate: degrees(R + a.ang) });
      } else if (a.t === 'field') {
        try { await exportField(out, pg, a, T, R, usedFields); } catch (e) { console.warn('Formularfeld', e); }
        continue;
      } else if (a.t === 'note') {
        const p1 = T(a.x, a.y + NOTE), p2 = T(a.x + NOTE, a.y), c = hex2rgb(a.color);
        const ann = out.context.obj({
          Type: 'Annot', Subtype: 'Text', F: 4, Name: 'Comment', Open: false,
          Rect: [Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1]), Math.max(p1[0], p2[0]), Math.max(p1[1], p2[1])],
          Contents: PL.PDFHexString.fromText(a.text || ''), T: PL.PDFHexString.fromText(S.meta.author || 'PDF Werkbank'),
          M: PL.PDFString.fromDate(new Date()), C: [c.red, c.green, c.blue],
        });
        pg.node.addAnnot(out.context.register(ann));
      } else if (a.t === 'pen' && penKind(a) === 'fount') {
        pg.drawSvgPath(dOf(penOutline(a), svgMap), { x: 0, y: 0, color: hex2rgb(a.color), opacity: a.op / 100 });
      } else if (a.t === 'measure') {
        const col = hex2rgb(a.color), g = measureGeom(a), font = await getFont('Helvetica', false);
        pg.drawSvgPath(dOf(segs(a), svgMap), { x: 0, y: 0, borderColor: col, borderWidth: a.sw, borderLineCap: LineCapStyle.Round });
        const th = g.ang * Math.PI / 180, loc = (u, v) => [g.mx + u * Math.cos(th) - v * Math.sin(th), g.my + u * Math.sin(th) + v * Math.cos(th)];
        const w = font.widthOfTextAtSize(g.label, g.size), x0 = -w / 2 - 2, y0 = -g.size - 4, x1 = w / 2 + 2, y1 = -1;
        const box = [loc(x0, y0), loc(x1, y0), loc(x1, y1), loc(x0, y1)];
        pg.drawSvgPath(dOf([['M', ...box[0]], ['L', ...box[1]], ['L', ...box[2]], ['L', ...box[3]], ['Z']], svgMap), { x: 0, y: 0, color: rgb(1, 1, 1), opacity: 0.85 });
        const [tx, ty] = T(...loc(-w / 2, -4));
        pg.drawText(g.label, { x: tx, y: ty, size: g.size, font, color: col, rotate: degrees(R - g.ang) });
      } else {
        const d = dOf(segs(a), svgMap), o = { x: 0, y: 0 };
        if (a.t === 'hl') Object.assign(o, { color: hex2rgb(a.color), opacity: a.op / 100, blendMode: BlendMode.Multiply });
        else if (a.t === 'white') Object.assign(o, { color: rgb(1, 1, 1) });
        else if (a.t === 'redact') Object.assign(o, { color: rgb(0, 0, 0) });
        else {
          Object.assign(o, { borderColor: hex2rgb(a.color), borderWidth: a.sw });
          if (a.t !== 'rect' && a.t !== 'ellipse') o.borderLineCap = LineCapStyle.Round;
          const da = (a.t === 'rect' || a.t === 'ellipse' || a.t === 'line') && dashOf(a);
          if (da) { o.borderDashArray = da; if (a.dash === 'dot') o.borderLineCap = LineCapStyle.Round; }
          if ((a.t === 'rect' || a.t === 'ellipse') && FILL_OP[a.fill]) Object.assign(o, { color: hex2rgb(a.color), opacity: FILL_OP[a.fill] });
          if (a.t === 'arrow' && dashOf(a)) {
            const sg = segs(a);
            pg.drawSvgPath(dOf(sg.slice(0, 2), svgMap), { ...o, borderDashArray: dashOf(a) });
            pg.drawSvgPath(dOf(sg.slice(2), svgMap), o);
            o.done = true;
          }
          if (a.t === 'pen' && a.op < 100) o.borderOpacity = a.op / 100;
          if (a.t === 'pen' && penKind(a) === 'marker') o.blendMode = BlendMode.Multiply;
        }
        if (!o.done) pg.drawSvgPath(d, o);
      }
      // Kommentar eines eingebetteten Elements bleibt als Notiz erhalten
      if (a.comment && a.t !== 'note') { const b = bbox(a); addTextNote(out, pg, T(b.x + b.w, b.y), a.comment, a.color || '#ffd400'); }
    }
    if (!sunk) sinkStream(pg);
    await drawFormValues(pg, p, getFont, clean);
  }
  writeOutline(out, pageList);
  out.setProducer('PDF Werkbank'); out.setCreator('PDF Werkbank'); out.setModificationDate(new Date());
  const m = S.meta;
  if (m.title) out.setTitle(m.title, { showInWindowTitleBar: true });
  if (m.lang) out.catalog.set(PL.PDFName.of('Lang'), PL.PDFString.of(m.lang));
  if (m.author) out.setAuthor(m.author);
  if (m.subject) out.setSubject(m.subject);
  if (m.keywords) out.setKeywords(m.keywords.split(/[,;]\s*/).filter(Boolean));
  if (m.pageMode) out.catalog.set(PL.PDFName.of('PageMode'), PL.PDFName.of(m.pageMode));
  return out.save();
}
async function saveBytes(bytes, filename) {
  const ext = (filename.split('.').pop() || '').toLowerCase();
  const blob = bytes instanceof Blob ? bytes : new Blob([bytes], { type: { pdf: 'application/pdf', png: 'image/png', txt: 'text/plain;charset=utf-8' }[ext] || 'application/octet-stream' });
  let dl = null;
  if (window.claude && typeof window.claude.use === 'function') { try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; } }
  if (dl) {
    try { await dl.save({ filename, data: blob }); toast(`Gespeichert: ${filename}`); return true; }
    catch (e) {
      if (e && e.code === 'declined') toast('Speichern abgebrochen');
      else if (e && e.code === 'rate_limited') toast('Ein Speichern-Dialog ist bereits offen.');
      else toast('Speichern ist in dieser Ansicht nicht möglich.');
      return false;
    }
  }
  // Desktop-App: echter Speichern-Dialog des Systems
  if (window.wbDesktop && window.wbDesktop.saveFile) {
    try {
      const r = await window.wbDesktop.saveFile(filename, new Uint8Array(await blob.arrayBuffer()));
      if (r && r.path) { toast(`Gespeichert: ${r.path}`); return true; }
      toast('Speichern abgebrochen'); return false;
    } catch (e) { toast('Speichern fehlgeschlagen: ' + (e.message || e)); return false; }
  }
  // als App auf dem Home-Bildschirm (iPad, iPhone, Android): über das Teilen-Menü in „Dateien“ sichern
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare({ files: [file] })) {
        // Teilen braucht eine frische Berührung; nach dem Erzeugen der PDF ist die oft abgelaufen
        if (navigator.userActivation && !navigator.userActivation.isActive && !await ask('Datei ist bereit', `„${filename}“ über das Teilen-Menü in „Dateien“ sichern oder an eine App senden.`, 'Teilen', 'Abbrechen', false)) return false;
        await navigator.share({ files: [file], title: filename }); return true;
      }
    } catch (e) { if (e && e.name === 'AbortError') { toast('Speichern abgebrochen'); return false; } }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast(`Gespeichert: ${filename}`);
  return true;
}
const baseName = () => S.docName.replace(/\.pdf$/i, '').replace(/-bearbeitet$/, '');
async function savePdf() {
  commitEdit(); if (S.busy || !S.pages.length) return;
  busy(true, 'PDF wird erstellt …');
  try {
    const bytes = await buildPdf(S.pages);
    busy(false);
    if (await saveBytes(bytes, baseName() + '-bearbeitet.pdf')) { S.dirty = false; updateTitle(); }
  } catch (e) { console.error(e); busy(false); toast(e && e.message && /„/.test(e.message) ? e.message : 'Die PDF konnte nicht erstellt werden.'); }
}
async function extractPages() {
  commitEdit(); if (S.busy) return;
  const ps = targetPages(); if (!ps.length) return;
  busy(true, 'Seiten werden extrahiert …');
  try {
    const bytes = await buildPdf(ps);
    busy(false);
    const nums = ps.map(p => S.pages.indexOf(p) + 1);
    await saveBytes(bytes, `${baseName()}-${nums.length === 1 ? 'Seite-' + nums[0] : 'Seiten-' + nums[0] + '-' + nums[nums.length - 1]}.pdf`);
  } catch (e) { console.error(e); busy(false); toast(e && e.message && /„/.test(e.message) ? e.message : 'Die Seiten konnten nicht extrahiert werden.'); }
}

/* ---------- Beispieldokument ---------- */
async function makeSample() {
  const { PDFDocument, StandardFonts, rgb } = PL;
  const d = await PDFDocument.create();
  d.setTitle('Beispiel-Dokument'); d.setProducer('PDF Werkbank');
  const f = await d.embedFont(StandardFonts.Helvetica), fb = await d.embedFont(StandardFonts.HelveticaBold), fm = await d.embedFont(StandardFonts.Courier);
  const ink = rgb(0.106, 0.129, 0.188), muted = rgb(0.38, 0.41, 0.48), blue = rgb(0.12, 0.31, 0.85), rule = rgb(0.82, 0.84, 0.87);
  const H = A4[1], M = 56, CW = A4[0] - 2 * M;
  const wrapT = (txt, font, size, maxW) => {
    const out = []; let ln = '';
    for (const w of txt.split(' ')) { const t = ln ? ln + ' ' + w : w; if (font.widthOfTextAtSize(t, size) > maxW && ln) { out.push(ln); ln = w; } else ln = t; }
    if (ln) out.push(ln); return out;
  };
  const p1 = d.addPage(A4);
  let y = H - 64;
  p1.drawText('BEISPIEL-DOKUMENT', { x: M, y, size: 8.5, font: fb, color: blue }); y -= 30;
  p1.drawText('Willkommen in der PDF Werkbank', { x: M, y, size: 24, font: fb, color: ink }); y -= 22;
  for (const l of wrapT('Dieses Dokument dient zum Ausprobieren. Öffne oben links dein eigenes PDF oder ziehe eine Datei einfach in das Fenster.', f, 11, CW)) { p1.drawText(l, { x: M, y, size: 11, font: f, color: muted }); y -= 15; }
  y -= 10; p1.drawLine({ start: { x: M, y }, end: { x: M + CW, y }, thickness: 0.8, color: rule }); y -= 30;
  p1.drawText('Was du hier tun kannst', { x: M, y, size: 14, font: fb, color: ink }); y -= 22;
  const bullets = [
    'Vorhandene Texte direkt in der PDF ändern, Inhalte verschieben, entfernen oder dauerhaft schwärzen.',
    'Mit Füller, Kugelschreiber oder Textmarker schreiben, auf dem iPad mit Apple Pencil und Druckstärke.',
    'Strich kurz halten: Linien, Rechtecke und Ellipsen werden automatisch begradigt.',
    'Formulare ausfüllen (Seite 2 hat echte Formularfelder), Bilder einfügen und unterschreiben.',
    'Strecken in mm messen, Stempel, Notizen, Lesezeichen und eine Kommentarliste nutzen.',
    'Seiten drehen, sortieren, Notizpapier einfügen, PDFs anhängen und alles als neue PDF speichern.',
  ];
  for (const b of bullets) {
    p1.drawText('•', { x: M + 2, y, size: 11, font: fb, color: blue });
    for (const l of wrapT(b, f, 11, CW - 18)) { p1.drawText(l, { x: M + 16, y, size: 11, font: f, color: ink }); y -= 16; }
    y -= 4;
  }
  y -= 18;
  const markY = y;
  p1.drawText('Tastenkürzel', { x: M, y, size: 14, font: fb, color: ink }); y -= 24;
  const keys = [['V', 'Auswählen'], ['M', 'PDF-Inhalte'], ['E', 'Text ändern'], ['T', 'Neuer Text'], ['B', 'Schwärzen'], ['P', 'Stift'], ['G', 'Radierer'], ['H', 'Markieren'], ['Q', 'Messen'],
    ['R', 'Rechteck'], ['A', 'Pfeil'], ['S', 'Stempel'], ['C', 'Notiz'], ['U', 'Unterschrift'], ['F', 'Lesemodus'], ['Entf', 'Löschen'], ['Strg+Z', 'Rückgängig'], ['Strg+S', 'Speichern']];
  const half = Math.ceil(keys.length / 2);
  keys.forEach(([k, v], i) => {
    const col = i < half ? 0 : 1, row = i % half, x = M + col * (CW / 2), yy = y - row * 17;
    p1.drawText(k, { x, y: yy, size: 10, font: fm, color: blue });
    p1.drawText(v, { x: x + 74, y: yy, size: 10.5, font: f, color: ink });
  });
  y -= half * 17 + 20;
  p1.drawText('Datenschutz', { x: M, y, size: 14, font: fb, color: ink }); y -= 20;
  for (const l of wrapT('Die Bearbeitung findet vollständig in deinem Browser statt. Deine Datei wird nicht hochgeladen, sondern nur beim Speichern als neue PDF erzeugt.', f, 11, CW)) { p1.drawText(l, { x: M, y, size: 11, font: f, color: ink }); y -= 16; }
  p1.drawText('PDF Werkbank · Beispielseite 1 von 2', { x: M, y: 36, size: 8, font: f, color: muted });

  const p2 = d.addPage(A4);
  y = H - 64;
  p2.drawText('FORMULAR', { x: M, y, size: 8.5, font: fb, color: blue }); y -= 30;
  p2.drawText('Teilnahmebestätigung', { x: M, y, size: 22, font: fb, color: ink }); y -= 20;
  p2.drawText('Beispielformular zum Ausfüllen und Unterschreiben.', { x: M, y, size: 11, font: f, color: muted }); y -= 46;
  // echte Formularfelder (AcroForm), damit das Ausfüllen direkt ausprobiert werden kann
  const form = d.getForm();
  const field = (label, x, yy, w, name) => {
    p2.drawText(label, { x, y: yy + 22, size: 8.5, font: fb, color: muted });
    p2.drawLine({ start: { x, y: yy }, end: { x: x + w, y: yy }, thickness: 0.8, color: rgb(0.55, 0.58, 0.64) });
    if (name) { const tf = form.createTextField(name); tf.addToPage(p2, { x, y: yy + 1, width: w, height: 17, borderWidth: 0 }); tf.setFontSize(11); }
  };
  const gap = 20, hw = (CW - gap) / 2;
  field('NAME', M, y, hw, 'Name'); field('VORNAME', M + hw + gap, y, hw, 'Vorname'); y -= 58;
  field('STRASSE UND HAUSNUMMER', M, y, CW, 'Strasse'); y -= 58;
  field('PLZ', M, y, 110, 'PLZ'); field('ORT', M + 130, y, CW - 130, 'Ort'); y -= 58;
  field('E-MAIL', M, y, CW, 'E-Mail'); y -= 52;
  [['Ich habe die Teilnahmebedingungen gelesen und akzeptiere sie.', 'Bedingungen'], ['Ich möchte über künftige Termine informiert werden.', 'Newsletter']].forEach(([t, name]) => {
    form.createCheckBox(name).addToPage(p2, { x: M, y: y - 2, width: 12, height: 12, borderWidth: 0.9, borderColor: rgb(0.45, 0.48, 0.54) });
    p2.drawText(t, { x: M + 22, y, size: 11, font: f, color: ink }); y -= 26;
  });
  y = 170;
  field('ORT, DATUM', M, y, hw, 'Ort_Datum'); field('UNTERSCHRIFT', M + hw + gap, y, hw);
  p2.drawText('PDF Werkbank · Beispielseite 2 von 2', { x: M, y: 36, size: 8, font: f, color: muted });

  const hw1 = fb.widthOfTextAtSize('Tastenkürzel', 14);
  return { bytes: await d.save(), mark: { x: M, y: H - markY, w: hw1 } };
}

/* ---------- Werkzeugleiste anpassen: Werkzeuge ein- und ausblenden, Reihenfolge ändern ---------- */
const TB_EXTRA = { btnImg: ['img', 'Bild einfügen', 'image'], btnSig: ['sig', 'Unterschreiben', 'sign'], btnCalc: ['calc', 'Rechner', 'calc'] };
const TB_PRESETS = {
  all: ['Alles anzeigen', []],
  write: ['Schreiben und Lernen', ['objects', 'edittext', 'white', 'redact', 'measure', 'check', 'cross', 'stamp', 'calc']],
  edit: ['PDF bearbeiten', ['laser', 'measure', 'calc', 'eraser']],
  forms: ['Formulare und Verträge', ['objects', 'edittext', 'eraser', 'hl', 'ul', 'so', 'rect', 'ellipse', 'line', 'arrow', 'measure', 'laser', 'calc', 'redact']],
};
let TB_DEFAULT = null;
/* Gruppen: ein Knopf je Gruppe, die übrigen Werkzeuge im Ausklapp-Menü */
const TB_GROUPS = { edit: ['objects', 'edittext', 'white', 'redact'], marks: ['hl', 'ul', 'so'], shapes: ['rect', 'ellipse', 'line', 'arrow', 'measure'], stamps: ['check', 'cross', 'stamp', 'note'], insert: ['img', 'sig'] };
const TB_GROUP_NAMES = { edit: 'PDF bearbeiten', marks: 'Markieren', shapes: 'Formen und Messen', stamps: 'Haken, Stempel, Notiz', insert: 'Bild und Unterschrift' };
const groupOf = k => Object.keys(TB_GROUPS).find(g => TB_GROUPS[g].includes(k));
let tbCompact = lsGet('pdfwb.tbcompact') !== '0';
const tbEl = k => (k === 'img' ? $('#btnImg') : k === 'sig' ? $('#btnSig') : $(`.toolbar [data-tool="${k}"]`));
const tbKey = el => el.dataset.tool || (TB_EXTRA[el.id] || [])[0] || (el.classList.contains('vsep') ? 'sep' : null);
function tbItems() {
  const out = [];
  for (const el of $('.toolbar').children) {
    if (el.id === 'btnThumbs' || el.id === 'btnTbCfg') continue;
    if (el.classList.contains('grow')) break;
    const k = tbKey(el); if (k === 'sep' && !out.length) continue; // Trennlinie hinter der Seitenleisten-Taste bleibt fest
    if (k) out.push({ key: k, el });
  }
  return out;
}
const tbLabel = k => (k === 'sep' ? 'Trennlinie' : TB_EXTRA['btn' + k[0].toUpperCase() + k.slice(1)] ? TB_EXTRA['btn' + k[0].toUpperCase() + k.slice(1)][1] : TOOL_NAMES[k] || k);
const tbIcon = k => (k === 'sep' ? '' : icon(k === 'img' ? 'image' : k === 'sig' ? 'sign' : k));
function tbLoad() { try { const c = JSON.parse(lsGet('pdfwb.toolbar') || 'null'); return c && Array.isArray(c.order) ? c : null; } catch (e) { return null; } }
/* gespeicherte Reihenfolge plus Werkzeuge, die in einer neueren Version dazugekommen sind */
function tbOrder(cfg) {
  if (!cfg) return TB_DEFAULT.slice();
  const order = cfg.order.filter(k => k === 'sep' || TB_DEFAULT.includes(k));
  TB_DEFAULT.forEach((k, i) => {
    if (k === 'sep' || order.includes(k)) return;
    const prev = TB_DEFAULT.slice(0, i).reverse().find(x => x !== 'sep' && order.includes(x));
    order.splice(prev ? order.indexOf(prev) + 1 : 0, 0, k);
  });
  return order;
}
function applyToolbar(cfg = tbLoad()) {
  const nav = $('.toolbar'), items = tbItems();
  if (!TB_DEFAULT) TB_DEFAULT = items.map(i => i.key);
  const byKey = new Map(items.filter(i => i.key !== 'sep').map(i => [i.key, i.el]));
  const seps = items.filter(i => i.key === 'sep').map(i => i.el);
  const hidden = new Set((cfg && cfg.hidden) || []), anchor = $('#btnTbCfg');
  let si = 0;
  const placed = [];
  for (const k of tbOrder(cfg)) {
    let el;
    if (k === 'sep') { el = seps[si++]; if (!el) { el = document.createElement('span'); el.className = 'vsep'; } }
    else el = byKey.get(k);
    if (!el) continue;
    nav.insertBefore(el, anchor);
    el.hidden = k !== 'sep' && hidden.has(k);
    placed.push({ k, el });
  }
  seps.slice(si).forEach(el => el.remove());
  // Gruppen bilden: nur ein Vertreter je Gruppe bleibt sichtbar
  for (const [g, list] of Object.entries(TB_GROUPS)) {
    const vis = list.filter(k => byKey.get(k) && !byKey.get(k).hidden);
    let rep = vis.includes(S.tool) ? S.tool : vis.includes(lsGet('pdfwb.tbrep.' + g)) ? lsGet('pdfwb.tbrep.' + g) : vis[0];
    for (const k of list) {
      const el = byKey.get(k); if (!el) continue;
      const grouped = tbCompact && vis.length > 1;
      el.classList.toggle('gh', grouped && k !== rep);
      el.classList.toggle('grep', grouped && k === rep);
      if (grouped && k === rep) { el.dataset.group = g; if (!$('.gchev', el)) el.insertAdjacentHTML('beforeend', '<span class="gchev" aria-hidden="true"></span>'); }
      else { delete el.dataset.group; const c = $('.gchev', el); if (c) c.remove(); }
    }
  }
  const off = el => el.hidden || el.classList.contains('gh');
  // doppelte und überzählige Trennlinien ausblenden
  let lastVis = 'sep';
  placed.forEach(({ k, el }) => { if (k === 'sep') { el.hidden = lastVis === 'sep'; if (!el.hidden) lastVis = 'sep'; } else if (!off(el)) lastVis = k; });
  for (let i = placed.length - 1; i >= 0; i--) { const { k, el } = placed[i]; if (off(el)) continue; if (k === 'sep') el.hidden = true; break; }
}
/* Ausklapp-Menü einer Werkzeuggruppe */
function openGroupMenu(btn) {
  closeGroupMenu();
  const g = btn.dataset.group; if (!g) return;
  const hidden = new Set((tbLoad() || {}).hidden || []);
  const items = TB_GROUPS[g].filter(k => tbEl(k) && !hidden.has(k));
  const keyOf = t => Object.keys(KEYS).find(k => KEYS[k] === t) || (t === 'img' ? 'i' : t === 'sig' ? 'u' : '');
  const m = document.createElement('div'); m.className = 'tbfly'; m.setAttribute('role', 'menu');
  m.innerHTML = `<div class="mh">${esc(TB_GROUP_NAMES[g])}</div>` + items.map(k => `<button role="menuitem" data-k="${k}" aria-pressed="${S.tool === k}">${tbIcon(k)}<span>${esc(tbLabel(k))}</span>${keyOf(k) ? `<kbd>${keyOf(k).toUpperCase()}</kbd>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = btn.getBoundingClientRect(), mh = m.offsetHeight, below = innerHeight - r.bottom > mh + 12;
  m.style.left = clamp(r.left, 8, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = (below ? r.bottom + 6 : r.top - mh - 6) + 'px';
  m.onclick = e => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k; closeGroupMenu();
    lsSet('pdfwb.tbrep.' + g, k);
    if (k === 'img' || k === 'sig') { applyToolbar(); tbEl(k).click(); } else setTool(k);
  };
  setTimeout(() => document.addEventListener('pointerdown', groupMenuAway, true), 0);
}
function groupMenuAway(e) { if (!e.target.closest('.tbfly')) closeGroupMenu(); }
function closeGroupMenu() { const m = $('.tbfly'); if (m) m.remove(); document.removeEventListener('pointerdown', groupMenuAway, true); }
function bindGroups() {
  const nav = $('.toolbar');
  let lp = 0, lpFired = false;
  nav.addEventListener('pointerdown', e => {
    const b = e.target.closest('.grep'); lpFired = false; if (!b) return;
    clearTimeout(lp); lp = setTimeout(() => { lpFired = true; openGroupMenu(b); }, 450);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) nav.addEventListener(ev, () => clearTimeout(lp));
  // Ecke antippen, langes Drücken oder erneutes Tippen auf das aktive Werkzeug öffnet die Gruppe
  nav.addEventListener('click', e => {
    const b = e.target.closest('.grep'); if (!b) return;
    if (lpFired || e.target.closest('.gchev') || (b.dataset.tool && b.dataset.tool === S.tool)) { e.preventDefault(); e.stopImmediatePropagation(); if (!lpFired) openGroupMenu(b); lpFired = false; }
  }, true);
  nav.addEventListener('contextmenu', e => { const b = e.target.closest('.grep'); if (b) { e.preventDefault(); openGroupMenu(b); } });
}
function toolbarDialog() {
  let order = tbOrder(tbLoad()), hidden = new Set((tbLoad() || {}).hidden || []);
  const rows = () => order.map((k, i) => `<div class="tbrow${k === 'sep' ? ' sep' : ''}" data-i="${i}">
      ${k === 'sep' ? '<span style="width:18px"></span>' : `<input type="checkbox" data-vis ${hidden.has(k) ? '' : 'checked'} aria-label="${esc(tbLabel(k))} anzeigen">`}
      ${tbIcon(k)}<span class="nm">${esc(tbLabel(k))}${k !== 'sep' && Object.entries(KEYS).find(([, t]) => t === k) ? ` <small style="color:var(--muted)">(${Object.entries(KEYS).find(([, t]) => t === k)[0].toUpperCase()})</small>` : ''}</span>
      ${k === 'sep' ? '<button class="mv" data-del title="Trennlinie entfernen" aria-label="Trennlinie entfernen">✕</button>' : ''}
      <button class="mv" data-up title="Nach vorne" aria-label="Nach vorne">▲</button><button class="mv" data-down title="Nach hinten" aria-label="Nach hinten">▼</button></div>`).join('');
  dialog('Werkzeugleiste anpassen', `<p class="note" style="margin:0">Häkchen blendet ein oder aus, Pfeile ändern die Reihenfolge. Ausgeblendete Werkzeuge bleiben über Tastenkürzel und die Befehlssuche (Strg/⌘ K) erreichbar.</p>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:10px">${Object.entries(TB_PRESETS).map(([k, [l]]) => `<button class="btn" data-preset="${k}" type="button">${esc(l)}</button>`).join('')}<button class="btn" data-addsep type="button">+ Trennlinie</button></div>
    <label class="chk" style="margin-top:10px"><input type="checkbox" id="tbGroup" ${tbCompact ? 'checked' : ''}> Ähnliche Werkzeuge gruppieren (kompakt)</label>
    <div class="tblist" id="tbList">${rows()}</div>`, 'Übernehmen', () => {
    lsSet('pdfwb.toolbar', JSON.stringify({ order, hidden: [...hidden] }));
    lsSet('pdfwb.tbcompact', tbCompact ? '1' : '0');
    applyToolbar(); toast('Werkzeugleiste angepasst');
  });
  const b = $('#dlgBody'), list = $('#tbList', b);
  const redraw = () => { list.innerHTML = rows(); applyToolbar({ order, hidden: [...hidden] }); };
  b.onclick = e => {
    const pr = e.target.closest('[data-preset]');
    if (pr) { order = TB_DEFAULT.slice(); hidden = new Set(TB_PRESETS[pr.dataset.preset][1]); redraw(); return; }
    if (e.target.closest('[data-addsep]')) { order.push('sep'); redraw(); list.scrollTop = list.scrollHeight; return; }
    const row = e.target.closest('.tbrow'); if (!row) return;
    const i = +row.dataset.i;
    if (e.target.closest('[data-up]') && i > 0) { [order[i - 1], order[i]] = [order[i], order[i - 1]]; redraw(); }
    else if (e.target.closest('[data-down]') && i < order.length - 1) { [order[i + 1], order[i]] = [order[i], order[i + 1]]; redraw(); }
    else if (e.target.closest('[data-del]')) { order.splice(i, 1); redraw(); }
  };
  const g0 = tbCompact;
  $('#tbGroup', b).onchange = e => { tbCompact = e.target.checked; applyToolbar({ order, hidden: [...hidden] }); };
  $('#dlgCancel').addEventListener('click', () => { tbCompact = g0; }, { once: true });
  b.onchange = e => { if (e.target.id === 'tbGroup') return; const row = e.target.closest('.tbrow'); if (!row || !e.target.matches('[data-vis]')) return; const k = order[+row.dataset.i]; if (e.target.checked) hidden.delete(k); else hidden.add(k); applyToolbar({ order, hidden: [...hidden] }); };
  $('#dlgCancel').addEventListener('click', () => applyToolbar(), { once: true });
}

/* ---------- Stift-Favoriten: Stiftart, Farbe, Stärke und Deckkraft mit einem Tipp ---------- */
const PEN_FAV_DEFAULT = [{ kind: 'fount', color: '#1b2a6b', sw: 2, op: 100 }, { kind: 'ball', color: '#d0342c', sw: 1.25, op: 100 }, { kind: 'ball', color: '#1e8a4c', sw: 1.25, op: 100 }, { kind: 'marker', color: '#ffd400', sw: 12, op: 40 }];
let penFavs = (() => { try { const v = JSON.parse(lsGet('pdfwb.penfavs') || 'null'); return Array.isArray(v) ? v : PEN_FAV_DEFAULT.slice(); } catch (e) { return PEN_FAV_DEFAULT.slice(); } })();
const savePenFavs = () => lsSet('pdfwb.penfavs', JSON.stringify(penFavs));
const sameFav = (f, o) => f.kind === (o.kind || 'ball') && f.color.toLowerCase() === (o.color || '').toLowerCase() && Math.abs(f.sw - o.sw) < 0.01 && f.op === o.op;
const KIND_LABEL = { fount: 'Füller', ball: 'Kuli', marker: 'Marker' };
function renderPenFavs(o) {
  const el = $('#penFavs'); if (!el) return;
  el.innerHTML = penFavs.map((f, i) => {
    const d = clamp(f.sw * (f.kind === 'marker' ? 1 : 2.2), 4, 16);
    return `<button class="fav" data-fav="${i}" style="--c:${f.color}" aria-pressed="${!!o && sameFav(f, o)}" title="${KIND_LABEL[f.kind]} · ${f.sw} pt${f.op < 100 ? ' · ' + f.op + ' %' : ''} (gedrückt halten oder Rechtsklick: entfernen)"><i style="width:${d}px;height:${d}px;opacity:${Math.max(0.35, f.op / 100)}${f.kind === 'marker' ? ';border-radius:2px' : ''}"></i></button>`;
  }).join('') + (penFavs.length < 10 ? '<button class="fav add" data-favadd title="Aktuellen Stift als Favorit merken" aria-label="Favorit hinzufügen">+</button>' : '') + '<span class="vsep"></span>';
}
function applyPenFav(f) {
  const tg = propTarget();
  if (tg && tg.isAnnot && tg.type === 'pen') {
    pushHist(); Object.assign(tg.obj, { kind: f.kind, color: f.color, sw: f.sw, op: f.op });
    drawAnnots(pageById(S.sel.pid)); markDirty();
  }
  PEN_KINDS[TP.pen.kind] = { sw: TP.pen.sw, op: TP.pen.op, color: TP.pen.color };
  Object.assign(TP.pen, { kind: f.kind, color: f.color, sw: f.sw, op: f.op });
  PEN_KINDS[f.kind] = { sw: f.sw, op: f.op, color: f.color };
  if (S.tool !== 'pen' && !(tg && tg.isAnnot)) setTool('pen'); else renderProps();
}
function bindPenFavs() {
  const el = $('#penFavs'); if (!el) return;
  let lp = 0, lpDone = false;
  const remove = i => { const f = penFavs[i]; if (!f) return; penFavs.splice(i, 1); savePenFavs(); renderProps(); toast(`Favorit entfernt (${KIND_LABEL[f.kind]})`); };
  el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-fav]'); lpDone = false; if (!b) return; clearTimeout(lp); lp = setTimeout(() => { lpDone = true; remove(+b.dataset.fav); }, 650); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, () => clearTimeout(lp));
  el.addEventListener('contextmenu', e => { const b = e.target.closest('[data-fav]'); if (!b) return; e.preventDefault(); clearTimeout(lp); if (!lpDone) remove(+b.dataset.fav); lpDone = true; });
  el.addEventListener('click', e => {
    if (lpDone) { lpDone = false; return; }
    if (e.target.closest('[data-favadd]')) {
      const tg = propTarget(), o = tg && tg.type === 'pen' ? tg.obj : TP.pen;
      const f = { kind: o.kind || 'ball', color: o.color, sw: o.sw, op: o.op };
      if (penFavs.some(x => sameFav(x, f))) { toast('Diesen Stift gibt es schon als Favorit'); return; }
      penFavs.push(f); savePenFavs(); renderProps(); toast('Stift als Favorit gemerkt');
      return;
    }
    const b = e.target.closest('[data-fav]'); if (b) applyPenFav(penFavs[+b.dataset.fav]);
  });
}

/* ---------- Tastenkürzel und Gesten ---------- */
function shortcutsDialog() {
  const mac = /Mac|iPad|iPhone/.test(navigator.platform), M = mac ? '⌘' : 'Strg', kb = s => s.split(' ').map(x => `<kbd>${esc(x)}</kbd>`).join(' ');
  const tools = Object.entries(KEYS).map(([k, t]) => [TOOL_NAMES[t] || t, k.toUpperCase()]);
  const groups = [
    ['Werkzeuge', tools.concat([['Bild einfügen', 'I'], ['Unterschreiben', 'U'], ['Rechner', 'Z']])],
    ['Dokument', [['Befehle und Suche', M + ' K'], ['In Bibliothek sichern / Speichern', M + ' S'], ['Als PDF exportieren', M + ' ⇧ S'], ['Öffnen', M + ' O'], ['Im Dokument suchen', M + ' F'], ['Rückgängig', M + ' Z'], ['Wiederholen', M + ' ⇧ Z']]],
    ['Bearbeiten', [['Kopieren / Ausschneiden', M + ' C'], ['Einfügen', M + ' V'], ['Duplizieren', M + ' D'], ['Alles auf der Seite auswählen', M + ' A'], ['Löschen', 'Entf'], ['Verschieben (1 pt / 10 pt)', '← → ↑ ↓'], ['Auswahl aufheben', 'Esc']]],
    ['Ansicht', [['Vergrößern / Verkleinern', M + ' + −'], ['Seitenbreite', M + ' 0'], ['Lesemodus', 'F'], ['Blättern im Lesemodus', '← →'], ['Diese Übersicht', '?']]],
    ['Tablet und Touch', [['Zoomen', 'zwei Finger spreizen'], ['Seitenbreite / Vergrößern', 'Doppeltipp'], ['Rückgängig', 'zwei Finger tippen'], ['Wiederholen', 'drei Finger tippen'], ['Radieren', 'Pencil-Taste'], ['Form gerade ziehen', 'Strich halten']]],
  ];
  dialog('Tastenkürzel und Gesten', `<div class="keys">${groups.map(([h, rows]) => `<h3>${esc(h)}</h3>` + rows.map(([l, k]) => `<div><span>${esc(l)}</span><span>${h === 'Tablet und Touch' ? `<span style="color:var(--muted)">${esc(k)}</span>` : kb(k)}</span></div>`).join('')).join('')}</div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true;
}

/* ---------- Seiten einfügen: aus PDF-Bytes nach der aktuellen Seite ---------- */
async function insertPdfBytes(bytes, name, pick) {
  commitEdit();
  const pages = await addSource(bytes, name);
  const list = pick ? pages.filter((p, i) => pick.includes(i)) : pages;
  if (!list.length) return 0;
  pushHist();
  const at = Math.min(S.cur + 1, S.pages.length);
  S.pages.splice(at, 0, ...list);
  S.selPages.clear(); markDirty(); buildViewer(); scrollToPage(at);
  return list.length;
}
/* Fotos und Scans: Kamera oder Fotomediathek, je Bild eine Seite */
let photoMode = lsGet('pdfwb.photomode') || 'scan';
function photosDialog() {
  dialog('Fotos oder Scans einfügen', `<p class="note" style="margin:0 0 10px">Jedes Bild wird eine eigene Seite hinter der aktuellen. Auf Tablet und Handy kannst du direkt die Kamera nehmen.</p>
    <div class="seg" id="phMode" role="group">${[['scan', 'Scan (S/W)'], ['scancolor', 'Scan farbig'], ['photo', 'Foto']].map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === photoMode}">${l}</button>`).join('')}</div>
    <p class="note">Scan hellt das Papier auf und verstärkt die Schrift, ideal für Arbeitsblätter und Notizen.</p>${window.WBScan ? `<label class="chkrow"><input type="checkbox" id="phCrop" ${lsGet('pdfwb.photocrop') !== '0' ? 'checked' : ''}> Blatt automatisch erkennen, zuschneiden und gerade rücken</label>` : ''}`, 'Bilder wählen …', () => { $('#filePhotos').click(); });
  $('#dlgBody').onchange = e => { if (e.target.id === 'phCrop') lsSet('pdfwb.photocrop', e.target.checked ? '1' : '0'); };
  $('#phMode').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; photoMode = b.dataset.k; lsSet('pdfwb.photomode', photoMode); $$('#phMode button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
}
async function insertPhotos(files) {
  if (!files.length || !window.WBPhotos) return;
  busy(true, 'Bilder werden aufbereitet …');
  try {
    const bytes = await window.WBPhotos.toPdf(files, { mode: photoMode, crop: lsGet('pdfwb.photocrop') !== '0', onProgress: (n, t) => setMsg(`Bild ${n} von ${t} …`, true) });
    busy(false);
    const n = await insertPdfBytes(bytes, files.length === 1 ? files[0].name.replace(/\.\w+$/, '') + '.pdf' : 'Fotos.pdf');
    toast(n === 1 ? 'Foto als Seite eingefügt' : `${n} Fotos als Seiten eingefügt`);
  } catch (e) { busy(false); console.error(e); toast(e.message || 'Die Bilder konnten nicht eingefügt werden.'); }
}
/* Seitenangabe wie „1-3, 5“ → Indizes (0-basiert) */
function parseRange(str, n) {
  const out = new Set();
  for (const part of String(str || '').split(/[,;\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:\s*[-–]\s*(\d+)?)?$/.exec(part); if (!m) continue;
    const a = +m[1], b = m[2] ? +m[2] : (/[-–]$/.test(part) ? n : a);
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (i >= 1 && i <= n) out.add(i - 1);
  }
  return [...out].sort((x, y) => x - y);
}
/* Seiten aus einem anderen Dokument der Bibliothek einfügen */
async function libPagesDialog() {
  if (!S.lib || !LIB) return;
  const docs = (await LIB.all()).filter(i => i.kind === 'doc' && !i.trashed && !i.deleted && !i.missing && i.id !== S.lib.id).sort((a, b) => (b.openedAt || b.updatedAt || 0) - (a.openedAt || a.updatedAt || 0));
  if (!docs.length) { toast('In der Bibliothek gibt es noch kein anderes Dokument.'); return; }
  let pick = docs[0].id;
  dialog('Seiten aus der Bibliothek einfügen', `<input class="field" id="lpQ" placeholder="Dokument suchen …" style="width:100%">
    <div class="libpick" id="lpList">${docs.slice(0, 120).map((d, i) => `<button type="button" data-id="${d.id}" aria-pressed="${i === 0}" title="${esc(d.name)}"><div class="ph" data-th="${d.id}"></div><span class="nm">${esc(d.name)}</span><small style="color:var(--muted)">${d.pages || '?'} S.</small></button>`).join('')}</div>
    <label class="fld"><span>Seiten</span><input class="field" id="lpRange" placeholder="alle, oder z. B. 1-3, 5"></label>`, 'Einfügen', b => {
    const it = docs.find(d => d.id === pick); if (!it) return false;
    const range = $('#lpRange', b).value.trim();
    (async () => {
      busy(true, `„${it.name}“ wird vorbereitet …`);
      try {
        const bytes = window.WBDrive && window.WBDrive.pdfOf ? await window.WBDrive.pdfOf(it) : (await LIB.loadDoc(it.id)).sources[0].bytes;
        let src = bytes;
        if (window.WBDecrypt && window.WBDecrypt.isEncrypted(src)) src = (await window.WBDecrypt.plain(src)).bytes;
        const n0 = (await PDFJS.getDocument({ data: src.slice(), isEvalSupported: false }).promise).numPages;
        let sel = range && !/^alle$/i.test(range) ? parseRange(range, n0) : null;
        if (sel && !sel.length) { busy(false); toast('Keine gültigen Seiten angegeben.'); return; }
        // nur die gewählten Seiten übernehmen, damit das Dokument klein bleibt
        if (sel && sel.length < n0) {
          try {
            const from = await PL.PDFDocument.load(src, { updateMetadata: false }), to = await PL.PDFDocument.create();
            (await to.copyPages(from, sel)).forEach(pg => to.addPage(pg));
            src = new Uint8Array(await to.save()); sel = null;
          } catch (e) { console.warn('Seiten kopieren', e); }
        }
        busy(false);
        const n = await insertPdfBytes(src, it.name + '.pdf', sel);
        toast(`${n} ${n === 1 ? 'Seite' : 'Seiten'} aus „${it.name}“ eingefügt`);
      } catch (e) { busy(false); console.error(e); toast('Einfügen fehlgeschlagen: ' + (e.message || e)); }
    })();
  });
  const b = $('#dlgBody');
  $('#lpList', b).onclick = e => { const x = e.target.closest('[data-id]'); if (!x) return; pick = x.dataset.id; $$('#lpList [data-id]', b).forEach(y => y.setAttribute('aria-pressed', String(y === x))); };
  $('#lpList', b).ondblclick = e => { if (e.target.closest('[data-id]')) $('#dlgOk').click(); };
  $('#lpQ', b).oninput = e => { const q = e.target.value.toLowerCase(); $$('#lpList [data-id]', b).forEach(x => { x.hidden = q && !x.title.toLowerCase().includes(q); }); };
  for (const d of docs.slice(0, 120)) LIB.getBlob('thumb:' + d.id).then(t => { const ph = $(`[data-th="${d.id}"]`, b); if (t && ph) { const im = document.createElement('img'); im.className = 'ph'; im.src = URL.createObjectURL(t); ph.replaceWith(im); } }).catch(() => {});
}

/* ---------- Mit Passwort speichern ---------- */
function secureDialog() {
  if (!window.WBDecrypt || !window.WBDecrypt.encrypt) { toast('Verschlüsseln ist hier nicht verfügbar.'); return; }
  dialog('Mit Passwort speichern', `<p class="note" style="margin:0 0 10px">Die PDF lässt sich danach nur mit diesem Passwort öffnen (AES-256, in Acrobat, Vorschau und Browsern).</p>
    <label class="fld"><span>Passwort</span><input class="field" id="sPw" type="password" autocomplete="new-password" minlength="4"></label>
    <label class="fld"><span>Wiederholen</span><input class="field" id="sPw2" type="password" autocomplete="new-password"></label>
    <label class="chk"><input type="checkbox" id="sPrint" checked> Drucken erlauben</label>
    <label class="chk"><input type="checkbox" id="sCopy" checked> Text kopieren erlauben</label>
    <label class="chk"><input type="checkbox" id="sEdit"> Bearbeiten und Kommentieren erlauben</label>
    <p class="err" id="sErr" style="color:var(--danger)"></p>`, 'Speichern', b => {
    const pw = $('#sPw', b).value, err = $('#sErr', b);
    if (pw.length < 4) { err.textContent = 'Bitte mindestens 4 Zeichen.'; return false; }
    if (pw !== $('#sPw2', b).value) { err.textContent = 'Die Passwörter stimmen nicht überein.'; return false; }
    const perms = { print: $('#sPrint', b).checked, copy: $('#sCopy', b).checked, edit: $('#sEdit', b).checked };
    (async () => {
      busy(true, 'PDF wird verschlüsselt …');
      try {
        const enc = await window.WBDecrypt.encrypt(await buildPdf(S.pages), pw, perms);
        busy(false);
        await saveBytes(enc, baseName() + '-geschützt.pdf');
      } catch (e) { busy(false); console.error(e); toast('Verschlüsseln fehlgeschlagen: ' + (e.message || e)); }
    })();
  });
}

/* ---------- Weiterlesen: letzte Seite je Dokument merken ---------- */
let posT = 0;
function rememberPos() {
  if (!S.lib || S.renderMode) return;
  clearTimeout(posT);
  posT = setTimeout(() => lsSet('pdfwb.pos.' + S.lib.id, JSON.stringify({ p: S.cur, n: S.pages.length, t: Date.now() })), 400);
}
function resumePos() {
  try {
    const v = JSON.parse(lsGet('pdfwb.pos.' + S.lib.id) || 'null');
    if (v && v.p > 0 && v.p < S.pages.length) { setTimeout(() => { viewer.scrollTop = els.get(S.pages[v.p].id).wrap.offsetTop - 16; setCurrent(v.p); toast(`Weiter auf Seite ${v.p + 1} von ${S.pages.length}`); }, 120); }
  } catch (e) { /* egal */ }
}

/* ---------- Schriftauswahl ---------- */
function fontUI() {
  if (!$('#wbFontCss')) {
    const st = document.createElement('style'); st.id = 'wbFontCss';
    st.textContent = Object.values(FONTS).filter(f => f.file).map(f => `@font-face{font-family:"${f.family}";src:url("fonts/${f.file}-Regular.ttf") format("truetype");font-weight:400;font-display:swap}` +
      (f.noBold ? '' : `@font-face{font-family:"${f.family}";src:url("fonts/${f.file}-Bold.ttf") format("truetype");font-weight:700;font-display:swap}`)).join('\n');
    document.head.appendChild(st);
  }
  const groups = {};
  for (const [k, f] of Object.entries(FONTS)) (groups[f.g] = groups[f.g] || []).push([k, f]);
  $('#fontSel').innerHTML = Object.entries(groups).map(([g, list]) => `<optgroup label="${g}">${list.map(([k, f]) => `<option value="${k}" style="font-family:${esc(f.css)}">${esc(f.label || k)}</option>`).join('')}</optgroup>`).join('');
}

/* ---------- KI-Assistent: Fragen zum Dokument, Zusammenfassen, Lernkarten, Handschrift erkennen ---------- */
const AIX = window.WBAI || null;
const ai = { scope: 'doc', msgs: [], ctxKey: '', busy: null, sel: null, setup: false };
const AI_INSTR = 'Du bist der KI-Assistent in der PDF Werkbank, einem PDF-Editor. Antworte auf Deutsch (außer wenn ausdrücklich übersetzt werden soll), klar, freundlich und knapp. Nutze einfaches Markdown: #### für Zwischenüberschriften, „- “ für Stichpunkte, **fett** für Schlüsselbegriffe. Stütze dich auf den mitgelieferten Inhalt; steht etwas nicht darin, sag das offen. Verweise auf Seiten im Format [S. 3].';
const scopeName = s => (s === 'sel' ? 'die markierte Stelle' : s === 'page' ? 'diese Seite' : 'das Dokument');
const AI_ACTIONS = [
  { k: 'sum', l: 'Zusammenfassen', i: 'list', p: s => `Fasse ${scopeName(s)} zusammen: ein Satz zum Thema, danach die wichtigsten Punkte als Stichpunkte mit Seitenangabe.` },
  { k: 'explain', l: 'Einfach erklären', i: 'bulb', p: s => `Erkläre ${scopeName(s)} so, dass man es ohne Vorwissen versteht, mit einem kurzen Beispiel.` },
  { k: 'cards', l: 'Lernkarten', i: 'cards', p: s => `Erstelle 8 bis 12 Lernkarten zu ${scopeName(s)}. Je Karte: eine Zeile „**F:** Frage“ und darunter „**A:** knappe Antwort [S. n]“.` },
  { k: 'quiz', l: 'Quiz', i: 'quiz', p: s => `Stelle mir 5 Multiple-Choice-Fragen zu ${scopeName(s)} mit je vier Antworten a) bis d). Die Lösungen mit kurzer Begründung erst ganz am Ende unter „#### Lösungen“.` },
  { k: 'todo', l: 'Aufgaben & Termine', i: 'checks', p: s => `Liste alle Aufgaben, To-dos, Termine und Fristen aus ${scopeName(s)} auf, mit Datum falls vorhanden und Seitenangabe. Gibt es keine, sag das in einem Satz.` },
  { k: 'translate', l: 'Übersetzen', i: 'translate', p: s => `Übersetze ${scopeName(s)} ins Deutsche; ist der Text schon Deutsch, dann ins Englische. Gib nur die Übersetzung aus und behalte die Gliederung bei.` },
  { k: 'ocr', l: 'Handschrift → Text', i: 'hand', img: true, p: s => `Schreibe den gesamten Inhalt ${s === 'doc' ? 'dieser Seiten' : 'dieser Seite'} als sauberen, gegliederten Text ab, auch Handschrift. Formeln in einfacher Schreibweise (z. B. x^2). Nichts hinzuerfinden; Unleserliches als [?].` },
];
/* Text einer Seite in Lesereihenfolge, plus eigene Texte und Notizen */
async function pageText(p) {
  const tc = await textContent(p), lines = [];
  let line = '', lastY = null;
  for (const it of tc.items) {
    const y = it.transform[5];
    if (lastY !== null && Math.abs(y - lastY) > 2 && line) { lines.push(line); line = ''; }
    line += it.str; lastY = y;
    if (it.hasEOL) { lines.push(line); line = ''; }
  }
  if (line) lines.push(line);
  const own = p.annots.filter(a => (a.t === 'text' || a.t === 'note') && a.text).map(a => (a.t === 'note' ? 'Notiz: ' : '') + a.text)
    .concat(p.annots.filter(a => a.comment).map(a => 'Kommentar: ' + a.comment))
    .concat(p.annots.filter(a => a.ink).map(a => 'Handschrift: ' + a.ink));
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(), own };
}
/* Seite mit allen eigenen Elementen als JPEG (für Handschrift und Bilder) */
async function pageImage(p, maxSide = 1600) {
  const proxy = proxyOf(p), v1 = proxy.getViewport({ scale: 1, rotation: rotOf(p) });
  const k = Math.min(2.5, maxSide / Math.max(v1.width, v1.height)), vp = proxy.getViewport({ scale: k, rotation: rotOf(p) });
  const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
  await proxy.render({ canvasContext: ctx, viewport: vp }).promise;
  if (p.annots.length) {
    const [W, H] = dims(p), img = new Image();
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${W} ${H}">${p.annots.map(annotSVG).join('')}</svg>`;
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    ctx.drawImage(img, 0, 0, c.width, c.height);
  }
  return c.toDataURL('image/jpeg', 0.82);
}
const MAX_CTX = 90000, MAX_IMGS = 6;
async function aiContext(scope, wantImg) {
  const head = `Dokument: „${S.docName.replace(/\.pdf$/i, '')}“, ${S.pages.length} ${S.pages.length === 1 ? 'Seite' : 'Seiten'}.`;
  if (scope === 'sel' && ai.sel) return { head: head + ` Markierte Stelle auf Seite ${ai.sel.page}:`, text: ai.sel.text, images: [] };
  const list = scope === 'page' ? [S.cur] : S.pages.map((p, i) => i);
  const parts = [], images = [];
  let total = 0, cut = false, thin = 0;
  for (const i of list) {
    const p = S.pages[i], t = await pageText(p);
    const block = `[Seite ${i + 1}]\n${t.text}${t.own.length ? '\n' + t.own.join('\n') : ''}`;
    if (t.text.length < 120) thin++;
    if (total + block.length > MAX_CTX) { cut = true; break; }
    parts.push(block); total += block.length;
  }
  // Seiten ohne Text (Handschrift, Scans): Bilder mitschicken
  const needImg = wantImg || thin > list.length / 2 || (scope === 'page' && S.pages[S.cur].annots.some(a => a.t === 'pen'));
  if (needImg) {
    const order = scope === 'page' ? [S.cur] : [S.cur, ...list.filter(i => i !== S.cur)];
    for (const i of order.slice(0, MAX_IMGS)) images.push(await pageImage(S.pages[i]));
  }
  return { head: head + (cut ? ` (Text nach ${parts.length} Seiten gekürzt)` : '') + (images.length ? ` Dazu ${images.length === 1 ? 'ein Bild der Seite' : images.length + ' Seitenbilder'} (S. ${(scope === 'page' ? [S.cur] : [S.cur, ...list.filter(i => i !== S.cur)]).slice(0, MAX_IMGS).map(i => i + 1).join(', ')}).` : ''), text: parts.join('\n\n'), images };
}
/* Markdown light → HTML, Seitenverweise als Knöpfe */
function aiMd(t) {
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[(?:S\.|Seite)\s*(\d+)(?:\s*[–-]\s*\d+)?\]/g, (m, n) => `<button class="pg" data-pg="${n}" title="Zu Seite ${n}">S. ${n}</button>`);
  const out = []; let list = null;
  const close = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of esc(t).split('\n')) {
    const line = raw.trimEnd(), m = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(line), h = /^#{1,6}\s+(.*)$/.exec(line);
    if (h) { close(); out.push(`<h4>${inline(h[1])}</h4>`); }
    else if (m) { const tag = m[1] ? 'ol' : 'ul'; if (list !== tag) { close(); out.push(`<${tag}>`); list = tag; } out.push(`<li>${inline(m[2])}</li>`); }
    else if (!line.trim()) close();
    else { close(); out.push(`<p>${inline(line)}</p>`); }
  }
  close();
  return out.join('');
}
const aiPlain = t => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^#{1,6}\s+/gm, '').replace(/^\s*[-*]\s+/gm, '• ').replace(/\[(?:S\.|Seite)\s*(\d+)\]/g, '(S. $1)').trim();
/* lange Zeilen für Textfelder umbrechen */
function wrapFor(text, a, maxW) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? line + ' ' + w : w;
      if (line && measure(t, a) > maxW) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out.join('\n');
}
function aiAddMsg(kind, html) {
  const log = $('#aiLog'), em = $('.empty', log); if (em) em.remove();
  const d = document.createElement('div'); d.className = 'am ' + kind; d.innerHTML = html;
  log.appendChild(d); log.scrollTop = log.scrollHeight;
  return d;
}
function aiRender(el, text, streaming) {
  el.innerHTML = `<div class="tx">${aiMd(text)}${streaming ? '<span class="cursor"></span>' : ''}</div>` + (streaming ? '' : `<div class="acts">
    <button data-aa="copy">${icon('copy')}Kopieren</button><button data-aa="note">${icon('note')}Als Notiz</button><button data-aa="text">${icon('text')}Als Text</button><button data-aa="page">${icon('blank')}Als Seite</button></div>`);
  el.dataset.raw = text;
  const log = $('#aiLog'); if (log.scrollHeight - log.scrollTop - log.clientHeight < 140) log.scrollTop = log.scrollHeight;
}
function aiEmpty() {
  const I = AIX ? AIX.info() : null;
  $('#aiLog').innerHTML = `<div class="empty">${I && I.ready ? 'Wähle oben eine Aktion oder stell eine Frage zum Dokument, zum Beispiel „Worum geht es auf Seite 3?“' : 'Richte zuerst einen KI-Dienst ein (Zahnrad oben).'}</div>`;
}
function aiUpdateHead() {
  const I = AIX && AIX.info();
  $('#aiWho').textContent = I && I.ready ? `${I.name}${I.model ? ' · ' + I.model : ''}` : 'nicht eingerichtet';
  $('#aiSend').disabled = false;
  $('#aiSend').innerHTML = ai.busy ? icon('close') : icon('send');
  $('#aiSend').title = ai.busy ? 'Stopp' : 'Senden (Enter)';
}
async function aiShowSetup(on) {
  ai.setup = on;
  $('#aiSetup').hidden = !on; $('#aiMain').hidden = on;
  $('#aiCfg').setAttribute('aria-pressed', String(on));
  if (on) await AIX.renderSetup($('#aiSetup'), { onChange: I => { aiUpdateHead(); if (I.ready && ai.setup && !ai.keepSetup) aiShowSetup(false); aiEmpty(); } });
}
function aiSetScope(s) {
  ai.scope = s;
  $$('#aiScope button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === s)));
}
function toggleAI(on = $('#aiPanel').hidden, opts = {}) {
  if (!AIX) { toast('Die KI ist in dieser Fassung nicht verfügbar.'); return; }
  $('#aiPanel').hidden = !on; $('#btnAI').setAttribute('aria-pressed', String(on));
  $('#app').classList.toggle('aiopen', on && innerWidth > 1100);
  if (!on) { if (ai.busy) ai.busy.abort(); return; }
  if (!$('#calc').hidden && window.toggleCalc) window.toggleCalc(false);
  if (innerWidth > 760) $('#aiPanel').style.top = (propbar.getBoundingClientRect().bottom + 8) + 'px';
  aiUpdateHead();
  if (!AIX.info().ready) aiShowSetup(true); else if (ai.setup) aiShowSetup(false);
  if (!$('#aiLog').children.length) aiEmpty();
  if (!COARSE && !ai.setup) setTimeout(() => $('#aiInput').focus(), 30);
}
async function aiRun(question, opts = {}) {
  if (!AIX) return;
  if (!AIX.info().ready) { toggleAI(true); aiShowSetup(true); return; }
  if (ai.busy) return;
  if ($('#aiPanel').hidden) toggleAI(true);
  if (opts.scope) aiSetScope(opts.scope);
  const scope = ai.scope;
  if (scope === 'sel' && !ai.sel) aiSetScope('page');
  const key = scope + ':' + (scope === 'page' ? S.pages[S.cur].id : scope === 'sel' ? ai.sel.id : S.pages.length) + (opts.img ? ':img' : '');
  const first = ai.ctxKey !== key || !ai.msgs.length;
  if (first && ai.msgs.length) aiAddMsg('u', `<small>Neuer Bezug: ${esc(scope === 'sel' ? 'Auswahl' : scope === 'page' ? 'Seite ' + (S.cur + 1) : 'ganzes Dokument')}</small>`);
  if (first) { ai.msgs = []; ai.ctxKey = key; }
  aiAddMsg('u', esc(opts.label || question));
  const el = aiAddMsg('a', '<div class="tx"><span class="cursor"></span></div>');
  const ctrl = new AbortController(); ai.busy = ctrl; aiUpdateHead();
  const m = { role: 'user', text: question };
  try {
    if (first) {
      const c = await aiContext(scope, opts.img);
      if (!c.text.trim() && !c.images.length) throw new Error('Auf ' + (scope === 'page' ? 'dieser Seite' : 'den Seiten') + ' ist kein Text zu finden. Versuch „Handschrift → Text“.');
      m.text = `${c.head}\n\n<inhalt>\n${c.text}\n</inhalt>\n\n${question}`; m.images = c.images;
    }
    ai.msgs.push(m);
    const out = await AIX.ask({ instructions: AI_INSTR, messages: ai.msgs, signal: ctrl.signal, onDelta: (d, all) => aiRender(el, all, true) });
    ai.msgs.push({ role: 'assistant', text: out });
    aiRender(el, out || '(keine Antwort)', false);
  } catch (e) {
    if (ai.msgs[ai.msgs.length - 1] === m) ai.msgs.pop();
    if (ctrl.signal.aborted || (e && e.name === 'AbortError')) { const raw = el.querySelector('.tx') ? el.dataset.raw || '' : ''; if (raw) aiRender(el, raw + '\n\n_(abgebrochen)_', false); else el.remove(); }
    else { el.classList.add('err'); el.innerHTML = `<div class="tx">${esc(e.message || String(e))}</div>${e.auth || e.setup ? '<div class="acts"><button data-aa="setup">' + icon('gear') + 'KI einrichten</button></div>' : ''}`; }
  } finally { ai.busy = null; aiUpdateHead(); }
}
/* Antwort weiterverwenden */
async function aiAnswerAction(k, raw) {
  const p = S.pages[S.cur]; if (!p) return;
  const txt = aiPlain(raw);
  if (k === 'copy') { toast(await writeSysClip(txt) ? 'Antwort kopiert' : 'Kopieren nicht möglich'); return; }
  if (k === 'note') {
    const [W] = dims(p), [, cy] = viewCenter(p);
    pushHist(); const a = { id: uid(), t: 'note', x: W - NOTE - 18, y: Math.max(18, cy - 40), color: '#ffd400', text: txt.slice(0, 20000) };
    p.annots.push(a); drawAnnots(p); markDirty(); toast('Als Notiz auf Seite ' + (S.cur + 1) + ' angeheftet'); return;
  }
  if (k === 'text') {
    const [W] = dims(p), tp = TP.text;
    insertTextAnnot(wrapFor(txt, { size: tp.size, font: tp.font, bold: tp.bold }, W * 0.8), p); toast('Als Text eingefügt'); return;
  }
  if (k === 'page') {
    busy(true, 'Seite wird erstellt …');
    try { await insertPdfBytes(await aiPagePdf(raw), 'KI-Notiz.pdf'); busy(false); toast('Als neue Seite eingefügt'); }
    catch (e) { busy(false); console.error(e); toast('Seite konnte nicht erstellt werden.'); }
  }
}
/* Antwort als eigene A4-Seite (Inter, mit Überschriften und Stichpunkten) */
async function aiPagePdf(raw) {
  const out = await PL.PDFDocument.create();
  out.registerFontkit(await loadFontkit());
  const reg = await out.embedFont(await fontFile('Inter', false), { subset: true }), bold = await out.embedFont(await fontFile('Inter', true), { subset: true });
  const [W, H] = A4, M = 56, ink = PL.rgb(0.106, 0.129, 0.188), mut = PL.rgb(0.35, 0.39, 0.45);
  let pg = out.addPage([W, H]), y = H - M;
  const newPage = () => { pg = out.addPage([W, H]); y = H - M; };
  const draw = (text, font, size, x, color = ink) => {
    const words = text.split(/\s+/); let line = '';
    const flush = () => { if (y < M + size) newPage(); pg.drawText(line, { x, y: y - size, size, font, color }); y -= size * 1.45; line = ''; };
    for (const w of words) { const t = line ? line + ' ' + w : w; if (line && font.widthOfTextAtSize(t, size) > W - M - x) flush(); line = line ? line + ' ' + w : w; }
    if (line) flush();
  };
  draw('KI-Notiz · ' + S.docName.replace(/\.pdf$/i, ''), reg, 9, M, mut); y -= 6;
  for (const rawLine of raw.split('\n')) {
    const l = rawLine.replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[(?:S\.|Seite)\s*(\d+)\]/g, '(S. $1)');
    if (!l.trim()) { y -= 6; continue; }
    const h = /^#{1,6}\s+(.*)$/.exec(l), li = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/.exec(l);
    if (h) { y -= 6; draw(h[1], bold, 14, M); }
    else if (li) { if (y < M + 12) newPage(); pg.drawText(li[1] ? li[1] + '.' : '•', { x: M + 4, y: y - 11, size: 11, font: reg, color: ink }); draw(li[2], reg, 11, M + 20); }
    else draw(l, reg, 11, M);
  }
  return new Uint8Array(await out.save());
}
function bindAI() {
  if (!AIX) { $('#btnAI').hidden = true; return; }
  $('#aiQuick').innerHTML = AI_ACTIONS.map(a => `<button type="button" data-q="${a.k}">${icon(a.i)}${esc(a.l)}</button>`).join('');
  $('#btnAI').onclick = () => toggleAI();
  $('#aiClose').onclick = () => toggleAI(false);
  $('#aiCfg').onclick = () => { ai.keepSetup = !ai.setup; aiShowSetup(!ai.setup); };
  $('#aiNew').onclick = () => { if (ai.busy) ai.busy.abort(); ai.msgs = []; ai.ctxKey = ''; $('#aiLog').innerHTML = ''; aiEmpty(); };
  $('#aiScope').onclick = e => { const b = e.target.closest('[data-v]'); if (b) aiSetScope(b.dataset.v); };
  $('#aiQuick').onclick = e => { const b = e.target.closest('[data-q]'); if (!b) return; const a = AI_ACTIONS.find(x => x.k === b.dataset.q); aiRun(a.p(ai.scope), { label: a.l + ' · ' + (ai.scope === 'sel' ? 'Auswahl' : ai.scope === 'page' ? 'Seite ' + (S.cur + 1) : 'Dokument'), img: a.img }); };
  $('#aiForm').onsubmit = e => { e.preventDefault(); if (ai.busy) { ai.busy.abort(); return; } const q = $('#aiInput').value.trim(); if (!q) return; $('#aiInput').value = ''; aiRun(q); };
  $('#aiInput').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#aiForm').requestSubmit(); } if (e.key === 'Escape') toggleAI(false); });
  $('#aiLog').onclick = e => {
    const pgb = e.target.closest('[data-pg]'); if (pgb) { const n = +pgb.dataset.pg; if (n >= 1 && n <= S.pages.length) scrollToPage(n - 1); return; }
    const b = e.target.closest('[data-aa]'); if (!b) return;
    if (b.dataset.aa === 'setup') { aiShowSetup(true); return; }
    aiAnswerAction(b.dataset.aa, b.closest('.am').dataset.raw || '');
  };
  AIX.onChange(() => aiUpdateHead());
}
/* aus der Schnellleiste: KI zu einer Markierung oder einem eigenen Text */
function aiForAnnot(p, a, kind) {
  const text = a.t === 'mark' ? a.text : a.text;
  if (!text) { toast('Hier ist kein Text zum Auswerten.'); return; }
  ai.sel = { id: a.id, text, page: S.pages.indexOf(p) + 1 };
  $('#aiScope [data-v=sel]').hidden = false;
  const act = AI_ACTIONS.find(x => x.k === kind);
  aiRun(act.p('sel'), { scope: 'sel', label: act.l + ' · „' + (text.length > 40 ? text.slice(0, 39) + '…' : text) + '“' });
}
/* Rechtschreibung eines eigenen Textfelds direkt verbessern */
async function aiFixText(p, a) {
  if (!AIX || !AIX.info().ready) { toggleAI(true); return; }
  setMsg('KI korrigiert den Text …', true);
  try {
    const out = (await AIX.ask({ instructions: 'Korrigiere Rechtschreibung, Grammatik und Zeichensetzung des Textes. Behalte Sprache, Inhalt, Zeilenumbrüche und Ton bei. Antworte ausschließlich mit dem korrigierten Text.', messages: [{ role: 'user', text: a.text }], maxTokens: 2000 })).trim();
    setMsg('');
    if (!out || out === a.text) { toast('Keine Fehler gefunden'); return; }
    pushHist(); a.text = out; drawAnnots(p); markDirty(); toast('Text korrigiert · Strg+Z macht es rückgängig');
  } catch (e) { setMsg(''); toast(e.message || String(e)); }
}

/* ---------- Schnellleiste an markiertem Text und eigenen Textfeldern ---------- */
const QCOLORS = ['#ffd400', '#7ee081', '#ff8fb1', '#8ecbff'];
function qbarFor(p) {
  if (S.tool !== 'select' && !(S.qbar && S.qbar.pid === p.id)) return null;
  const a = S.qbar && S.qbar.pid === p.id ? p.annots.find(x => x.id === S.qbar.aid) : (S.sel && S.sel.pid === p.id && !S.editing ? selAnnot() : null);
  if (!a || !(a.t === 'mark' || (a.t === 'text' && a.text))) return null;
  return a;
}
function drawQbar(p, e) {
  const old = $('.qbar', e.wrap); if (old) old.remove();
  const a = qbarFor(p); if (!a || drag) return;
  const b = bbox(a), z = S.zoom, q = document.createElement('div'); q.className = 'qbar'; q.dataset.aid = a.id;
  q.style.left = clamp((b.x + b.w / 2) * z, 120, e.wrap.clientWidth - 120) + 'px';
  q.style.top = Math.max(44, b.y * z) + 'px';
  const kiBtns = AIX ? `<span class="qs"></span><button data-qa="explain" title="Mit KI erklären">${icon('spark')}Erklären</button><button data-qa="translate" title="Mit KI übersetzen">${icon('translate')}</button>` : '';
  q.innerHTML = a.t === 'mark'
    ? QCOLORS.map(c => `<button class="qc" data-qc="${c}" style="background:${c}" title="Farbe" aria-label="Farbe ${c}"></button>`).join('') + `<span class="qs"></span><button data-qa="comment" title="Kommentar">${icon('comment')}</button><button data-qa="copy" title="Text kopieren">${icon('copy')}</button>${window.WBCite ? `<button data-qa="cite" title="Zitieren (mit Quelle und Seite)">${icon('quote')}</button>` : ''}${kiBtns}<span class="qs"></span><button data-qa="del" title="Entfernen">${icon('trash')}</button>`
    : `<button data-qa="copy" title="Text kopieren">${icon('copy')}</button>${AIX ? `<button data-qa="fix" title="Rechtschreibung mit KI korrigieren">${icon('spark')}Korrigieren</button><button data-qa="translate" title="Mit KI übersetzen">${icon('translate')}</button>` : ''}<span class="qs"></span><button data-qa="del" title="Löschen">${icon('trash')}</button>`;
  e.wrap.appendChild(q);
}
function bindQbar() {
  pagesEl.addEventListener('pointerdown', e => {
    if (e.target.closest('.qbar')) { e.stopPropagation(); return; }
    if (S.qbar) { const p = pageById(S.qbar.pid); S.qbar = null; if (p) setTimeout(() => drawAnnots(p), 0); }
  }, true);
  pagesEl.addEventListener('click', e => {
    const q = e.target.closest('.qbar'); if (!q) return;
    const wrap = q.closest('.page'), p = pageById(wrap.dataset.id), a = p && p.annots.find(x => x.id === q.dataset.aid); if (!a) return;
    const c = e.target.closest('[data-qc]');
    if (c) { pushHist(); a.color = c.dataset.qc; if (a.kind === 'hl' && !a.op) a.op = 40; drawAnnots(p); markDirty(); return; }
    const b = e.target.closest('[data-qa]'); if (!b) return;
    const k = b.dataset.qa;
    if (k === 'copy') writeSysClip(a.text).then(ok => toast(ok ? 'Text kopiert' : 'Kopieren nicht möglich'));
    else if (k === 'comment') editComment(p, a);
    else if (k === 'del') { pushHist(); p.annots = p.annots.filter(x => x.id !== a.id); if (S.sel && S.sel.aid === a.id) S.sel = null; S.qbar = null; drawAnnots(p); markDirty(); renderProps(); }
    else if (k === 'fix') aiFixText(p, a);
    else if (k === 'cite') citeQuote(p, a);
    else aiForAnnot(p, a, k);
  });
}

/* ---------- Desktop: PDF direkt aus dem System bearbeiten (Standard-PDF-Programm) ----------
   Doppelklick auf eine PDF öffnet ein eigenes Fenster; Strg/⌘+S schreibt zurück in dieselbe Datei. */
const DESKF = window.wbDesktop || null;
const FILE_MODE = !!(DESKF && DESKF.onOpenPath && /[?&]file=1/.test(location.search));
const sessKey = () => (S.file ? 'session:file:' + S.file.path : 'session');
function fileUI() {
  document.body.classList.toggle('filemode', !!S.file);
  const sv = $('#btnSave'); if (!sv || !S.file) return;
  sv.title = 'In „' + S.file.name + '“ speichern (Strg/⌘+S)';
  const l = sv.querySelector('.lbl'); if (l) l.textContent = 'Speichern';
  const m = $('#mToLib'); if (m) m.hidden = !LIB;
}
function fileState() {
  if (!S.file || !DESKF.docState) return;
  DESKF.docState({ dirty: !!S.dirty, title: S.file.name + (S.dirty ? ' ●' : '') + ' – PDF Werkbank' });
}
let fileSaving = null;
async function saveToFile(as) {
  if (!S.file) return savePdf();
  commitEdit(); if (S.busy || !S.pages.length) return false;
  if (fileSaving) return fileSaving;
  fileSaving = (async () => {
    busy(true, as ? 'PDF wird erstellt …' : 'Wird gespeichert …');
    try {
      const isWb = /\.werkbank$/i.test(S.file.name);
      const bytes = isWb ? new Uint8Array(await (await werkbankBlob()).arrayBuffer()) : await buildPdf(S.pages);
      const r = as ? await DESKF.fileSaveAs(bytes, S.file.name) : await DESKF.fileWrite(bytes);
      busy(false);
      if (!r || !r.path) { toast('Speichern abgebrochen'); return false; }
      if (as) { S.file = { path: r.path, name: r.path.split(/[\\/]/).pop() }; S.docName = S.file.name; fileUI(); }
      S.dirty = false; updateTitle(); fileState();
      try { await idbDel(sessKey()); } catch (e) { /* egal */ }
      toast(as ? 'Gespeichert unter ' + r.path : 'Gespeichert' + (r.backup ? ' · Sicherheitskopie des Originals angelegt' : ''));
      return true;
    } catch (e) {
      busy(false); console.error(e);
      const msg = e && e.message || String(e);
      if (/schreibgeschützt|geöffnet|EPERM|EACCES|EBUSY/i.test(msg) && await ask('Datei lässt sich nicht überschreiben', msg + ' Stattdessen unter neuem Namen speichern?', 'Speichern unter …', 'Abbrechen')) return saveToFile(true);
      toast('Speichern fehlgeschlagen: ' + msg);
      return false;
    } finally { fileSaving = null; }
  })();
  return fileSaving;
}
async function openPathFile(f) {
  busy(false);
  const bytes = new Uint8Array(f.bytes);
  S.file = { path: f.path, name: f.name };
  // ungesicherte Änderungen nach einem Absturz?
  let sess = null;
  try { sess = await idbGet('session:file:' + f.path); } catch (e) { sess = null; }
  if (sess && sess.dirty && sess.pages && sess.pages.length && (!f.mtime || sess.savedAt > f.mtime)) {
    const when = new Date(sess.savedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' });
    if (await ask('Ungesicherte Änderungen wiederherstellen?', `„${f.name}“ wurde am ${when} nicht gespeichert (z. B. nach einem Absturz). Änderungen zurückholen?`, 'Wiederherstellen', 'Verwerfen', false)) {
      busy(true, 'Wird wiederhergestellt …');
      try {
        await applyState(sess, async id => { const s = await idbGet('src:' + id); if (s) savedSrc.add(id); return s; });
        S.docName = f.name; busy(false); updateTitle(); fileUI(); fileState(); setMsg('Änderungen wiederhergestellt · Strg/⌘+S speichert in die Datei');
        return;
      } catch (e) { busy(false); console.error(e); for (const id of [...S.sources.keys()]) dropSource(id); S.pages = []; }
    }
    try { await idbDel('session:file:' + f.path); } catch (e) { /* egal */ }
  }
  await openFiles([new File([bytes], f.name, { type: /\.werkbank$/i.test(f.name) ? 'application/x-pdf-werkbank' : 'application/pdf' })], 'replace', true);
  S.docName = f.name; S.dirty = false; S.sample = false; updateTitle(); fileUI(); fileState();
  setMsg('„' + f.name + '“ geöffnet · Strg/⌘+S speichert direkt in die Datei');
}
function bindFileMode() {
  if (!FILE_MODE) return false;
  DESKF.onOpenPath(f => { openPathFile(f).catch(e => { console.error(e); toast('Öffnen fehlgeschlagen: ' + (e.message || e)); }); });
  DESKF.onMenu && DESKF.onMenu(async k => {
    if (k === 'save-close') { if (await saveToFile()) DESKF.closeWindow(); }
    else if (k === 'save') saveToFile();
    else if (k === 'save-as') saveToFile(true);
  });
  $('#btnLib').hidden = false; $('#btnLib').title = 'Bibliothek öffnen';
  $('#btnLib').onclick = e => { e.preventDefault(); e.stopImmediatePropagation(); DESKF.openLibrary(); };
  const ob = $('#btnOpen'); if (ob) ob.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); DESKF.openDialog(); }, true);
  busy(true, 'PDF wird geöffnet …');
  setTimeout(() => DESKF.ready(), 0);
  return true;
}

/* ---------- Live-Graphen: Funktionsgraph als bearbeitbares Objekt auf der Seite ----------
   { t: 'graph', x, y, w, h, src: 'a = 1\nf(x) = a·x²', view: { x0, x1, y0, y1 }, deg } – Formeln, Regler und Ausschnitt
   bleiben bearbeitbar (Doppelklick), beim Export wird der Graph scharf als Bild eingebettet. */
const GCOL = ['#1f5fd6', '#d0342c', '#1e8a4c', '#8a3ffc', '#e07b00', '#0f8b8d'];
function graphEval(a) {
  if (!window.WBCalc) return { plots: [], vars: [], err: 'Rechner fehlt' };
  const st = { deg: !!a.deg, vars: new Map(), funcs: new Map() };
  const res = window.WBCalc.runAll(a.src || '', st, true);
  const plots = res.filter(r => r.plot).map(r => r.plot);
  const vars = res.filter(r => r.kind === 'assign' && /^\s*[A-Za-z]\w*\s*=\s*-?[\d.,]+\s*$/.test(r.src)).map(r => ({ name: r.src.split('=')[0].trim(), value: r.value }));
  const err = res.find(r => r.kind === 'error');
  return { plots, vars, err: err ? err.src + ': ' + err.text : '' };
}
function gStep(range, n) { const raw = range / n, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; }
const gTick = (v, st) => { const d = Math.max(0, -Math.floor(Math.log10(st))); return (Math.abs(v) < st / 1e6 ? 0 : v).toFixed(Math.min(d, 6)).replace('.', ',').replace('-', '−'); };
function graphSVG(a, forExport) {
  const { x, y, w, h } = a, v = a.view, ev = graphEval(a);
  const X = t => x + (t - v.x0) / (v.x1 - v.x0) * w, Y = t => y + h - (t - v.y0) / (v.y1 - v.y0) * h;
  const fs = Math.max(5.5, Math.min(9, Math.min(w, h) / 26)), cid = 'gc' + a.id;
  let out = `<g class="graph"><defs><clipPath id="${cid}"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"/></clipPath></defs>`;
  out += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="#ffffff" stroke="#c9ced8" stroke-width="0.8" rx="2"/>`;
  out += `<g clip-path="url(#${cid})">`;
  const sx = gStep(v.x1 - v.x0, Math.max(3, w / 55)), sy = gStep(v.y1 - v.y0, Math.max(3, h / 45));
  let grid = '', labels = '';
  const ax = v.y0 <= 0 && v.y1 >= 0 ? Y(0) : y + h - 1, ay = v.x0 <= 0 && v.x1 >= 0 ? X(0) : x + 1;
  for (let t = Math.ceil(v.x0 / sx) * sx; t <= v.x1 + 1e-9; t += sx) {
    const px = X(t); grid += `M${r2(px)} ${r2(y)}V${r2(y + h)}`;
    if (Math.abs(t) > sx / 1e6) labels += `<text x="${r2(px)}" y="${r2(Math.min(y + h - 2, ax + fs + 1))}" text-anchor="middle">${gTick(t, sx)}</text>`;
  }
  for (let t = Math.ceil(v.y0 / sy) * sy; t <= v.y1 + 1e-9; t += sy) {
    const py = Y(t); grid += `M${r2(x)} ${r2(py)}H${r2(x + w)}`;
    if (Math.abs(t) > sy / 1e6) labels += `<text x="${r2(Math.max(x + 2, ay - 2))}" y="${r2(py + fs * 0.35)}" text-anchor="${ay - 2 < x + 2 + fs ? 'start' : 'end'}">${gTick(t, sy)}</text>`;
  }
  out += `<path d="${grid}" stroke="#e6e9ef" stroke-width="0.5" fill="none"/>`;
  out += `<path d="M${r2(x)} ${r2(ax)}H${r2(x + w)}M${r2(ay)} ${r2(y)}V${r2(y + h)}" stroke="#5a6374" stroke-width="0.8" fill="none"/>`;
  out += `<g font-family='${FONTS.Helvetica.css}' font-size="${r2(fs)}" fill="#5a6374">${labels}</g>`;
  const n = Math.round(clamp(w * (forExport ? 3 : 1.4), 80, 1400));
  ev.plots.forEach((pl, i) => {
    let d = '', pen = false, prevY = null;
    for (let k = 0; k <= n; k++) {
      const t = v.x0 + (v.x1 - v.x0) * k / n;
      let yv; try { yv = pl.f(t); } catch (e) { yv = NaN; }
      if (!isFinite(yv) || (prevY !== null && Math.abs(yv - prevY) > (v.y1 - v.y0) * 4)) { pen = false; prevY = isFinite(yv) ? yv : null; continue; }
      const py = clamp(Y(yv), y - h * 2, y + h * 3);
      d += (pen ? 'L' : 'M') + r2(X(t)) + ' ' + r2(py); pen = true; prevY = yv;
    }
    if (d) out += `<path d="${d}" stroke="${GCOL[i % GCOL.length]}" stroke-width="${r2(Math.max(1, Math.min(w, h) / 160))}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`;
  });
  out += '</g>';
  // Legende
  const leg = ev.plots.map((pl, i) => `<tspan fill="${GCOL[i % GCOL.length]}" x="${r2(x + 5)}" dy="${i ? r2(fs * 1.25) : 0}">${esc((pl.src || pl.name || '').replace(/\*/g, '·').slice(0, 40))}</tspan>`).join('');
  if (leg) out += `<text x="${r2(x + 5)}" y="${r2(y + fs + 3)}" font-family='${FONTS.Helvetica.css}' font-size="${r2(fs)}" font-weight="600">${leg}</text>`;
  if (ev.vars.length) out += `<text x="${r2(x + w - 5)}" y="${r2(y + fs + 3)}" text-anchor="end" font-family='${FONTS.Helvetica.css}' font-size="${r2(fs)}" fill="#5a6374">${esc(ev.vars.map(q => q.name + ' = ' + window.WBCalc.fmt(q.value, 4)).join('   '))}</text>`;
  if (ev.err && !forExport) out += `<text x="${r2(x + 5)}" y="${r2(y + h - 5)}" font-family='${FONTS.Helvetica.css}' font-size="${r2(fs)}" fill="#d0342c">${esc(ev.err.slice(0, 80))}</text>`;
  return out + '</g>';
}
/* Graph als PNG (für den PDF-Export) */
async function graphPNG(a, scale = 4) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(a.w * scale)}" height="${Math.round(a.h * scale)}" viewBox="${a.x} ${a.y} ${a.w} ${a.h}">${graphSVG(a, true)}</svg>`;
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
  const c = document.createElement('canvas'); c.width = Math.round(a.w * scale); c.height = Math.round(a.h * scale);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/png');
}
/* vor dem Export: Live-Graphen in Bilder umwandeln (auf Kopien der Seiten) */
async function pagesForExport(list) {
  const special = a => a.t === 'graph' || a.t === 'table';
  if (!list.some(p => p.annots.some(special))) return { pages: list, temp: [] };
  const temp = [];
  const pages = await Promise.all(list.map(async p => {
    if (!p.annots.some(special)) return p;
    const annots = await Promise.all(p.annots.map(async a => {
      if (a.t === 'table') return tableParts(a);
      if (a.t !== 'graph') return a;
      const id = registerImage(await graphPNG(a), 'png', a.w * 4, a.h * 4); temp.push(id);
      return { id: a.id, t: 'img', img: id, x: a.x, y: a.y, w: a.w, h: a.h };
    }));
    return { ...p, annots: annots.flat() };
  }));
  return { pages, temp };
}
function insertGraph(src, view, deg) {
  const p = S.pages[S.cur]; if (!p) return;
  const [W] = dims(p), [cx, cy] = viewCenter(p), w = Math.min(320, W * 0.6), h = w * 0.68;
  const v = view && isFinite(view.x0) ? { x0: view.x0, x1: view.x1, y0: view.y0, y1: view.y1 } : { x0: -5, x1: 5, y0: -4, y1: 4 };
  pushHist();
  const a = { id: uid(), t: 'graph', x: clamp(cx - w / 2, 0, W - w), y: Math.max(10, cy - h / 2), w, h, src, view: v, deg: !!deg };
  p.annots.push(a); drawAnnots(p); markDirty();
  setTool('select'); S.sel = { pid: p.id, aid: a.id }; drawAnnots(p); renderProps();
  toast('Live-Graph eingefügt · Doppelklick zum Bearbeiten');
  setTimeout(() => editGraph(p, a), 80);
}
/* Bearbeiten: Formeln, Regler für Variablen (a = 1 …) und Ausschnitt, Änderungen erscheinen sofort */
function editGraph(p, a) {
  closeGraphEditor();
  pushHist();
  const box = document.createElement('section'); box.className = 'gedit'; box.setAttribute('aria-label', 'Live-Graph bearbeiten');
  const num = v => window.WBCalc.fmt(v, 6);
  const render = () => {
    const ev = graphEval(a);
    $('.gsl', box).innerHTML = ev.vars.map(q => {
      const span = Math.max(1, Math.abs(q.value) * 2, 5);
      const min = q.lo != null ? q.lo : -span, max = q.hi != null ? q.hi : span;
      return `<label class="gsrow"><b>${esc(q.name)}</b><input type="range" min="${Math.min(min, q.value)}" max="${Math.max(max, q.value)}" step="${gStep(max - min, 100) / 2}" value="${q.value}" data-var="${esc(q.name)}"><output>${esc(num(q.value))}</output></label>`;
    }).join('') || '<p class="note" style="margin:0">Tipp: „a = 1“ als Zeile anlegen und in der Formel verwenden – dann erscheint hier ein Regler.</p>';
    $('.gerr', box).textContent = ev.err || '';
  };
  const redraw = () => { drawAnnots(p); markDirty(); };
  box.innerHTML = `<header><i data-i="calc"></i><b>Live-Graph</b><span class="grow"></span><button class="ibtn" data-g="close" aria-label="Fertig">${icon('close')}</button></header>
    <textarea class="field gsrc" rows="4" spellcheck="false" aria-label="Formeln, eine je Zeile">${esc(a.src)}</textarea>
    <p class="gerr"></p><div class="gsl"></div>
    <div class="grange"><label>x von <input class="field" data-r="x0" value="${num(a.view.x0)}"></label><label>bis <input class="field" data-r="x1" value="${num(a.view.x1)}"></label>
      <label>y von <input class="field" data-r="y0" value="${num(a.view.y0)}"></label><label>bis <input class="field" data-r="y1" value="${num(a.view.y1)}"></label></div>
    <div class="row" style="gap:6px;flex-wrap:wrap"><button class="btn" data-g="auto">y automatisch</button><button class="btn" data-g="std">Standard-Ausschnitt</button><button class="btn" data-g="deg" aria-pressed="${!!a.deg}">${a.deg ? 'Grad' : 'Bogenmaß'}</button><span class="grow"></span><button class="btn primary" data-g="close">Fertig</button></div>`;
  document.body.appendChild(box);
  box.querySelector('[data-i]').outerHTML = icon('calc');
  const r = els.get(p.id).wrap.getBoundingClientRect(), z = S.zoom;
  if (innerWidth > 760) { box.style.left = clamp(r.left + (a.x + a.w) * z + 12, 8, innerWidth - 340) + 'px'; box.style.top = clamp(r.top + a.y * z, 70, innerHeight - 420) + 'px'; }
  render();
  let t = 0;
  $('.gsrc', box).addEventListener('input', e => { a.src = e.target.value; clearTimeout(t); t = setTimeout(() => { render(); redraw(); }, 120); });
  $('.gsrc', box).addEventListener('keydown', e => e.stopPropagation());
  box.addEventListener('input', e => {
    const s = e.target.closest('[data-var]');
    if (s) {
      const name = s.dataset.var, val = +s.value;
      a.src = a.src.split('\n').map(l => (new RegExp('^\\s*' + name + '\\s*=\\s*-?[\\d.,]+\\s*$').test(l) ? `${name} = ${num(val)}` : l)).join('\n');
      $('.gsrc', box).value = a.src; s.nextElementSibling.textContent = num(val);
      redraw(); return;
    }
    const rr = e.target.closest('[data-r]');
    if (rr) { const v = parseFloat(rr.value.replace(',', '.').replace('−', '-')); if (isFinite(v)) { a.view[rr.dataset.r] = v; if (a.view.x1 > a.view.x0 && a.view.y1 > a.view.y0) redraw(); } }
  });
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') closeGraphEditor(); });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return;
    const k = b.dataset.g;
    if (k === 'close') { closeGraphEditor(); return; }
    if (k === 'std') Object.assign(a.view, { x0: -5, x1: 5, y0: -4, y1: 4 });
    if (k === 'deg') { a.deg = !a.deg; b.textContent = a.deg ? 'Grad' : 'Bogenmaß'; b.setAttribute('aria-pressed', String(a.deg)); }
    if (k === 'auto') {
      const ev = graphEval(a); let lo = Infinity, hi = -Infinity;
      for (const pl of ev.plots) for (let i = 0; i <= 300; i++) { const xv = a.view.x0 + (a.view.x1 - a.view.x0) * i / 300; let yv; try { yv = pl.f(xv); } catch (er) { yv = NaN; } if (isFinite(yv) && Math.abs(yv) < 1e6) { lo = Math.min(lo, yv); hi = Math.max(hi, yv); } }
      if (isFinite(lo)) { const pad = (hi - lo || 2) * 0.12; a.view.y0 = lo - pad; a.view.y1 = hi + pad; }
    }
    $$('[data-r]', box).forEach(i => { i.value = num(a.view[i.dataset.r]); });
    redraw();
  });
  S.gedit = { box, p, a };
  if (!COARSE) setTimeout(() => $('.gsrc', box).focus(), 30);
}
function closeGraphEditor() {
  if (!S.gedit) return;
  S.gedit.box.remove(); S.gedit = null; updateUndo();
}

/* ---------- Eigenes Format „.werkbank“: alles bleibt bearbeitbar, auch nach dem Verschicken ---------- */
async function werkbankBlob() {
  const imgIds = new Set(); for (const p of S.pages) for (const a of p.annots) if (a.img) imgIds.add(a.img);
  const state = docState(imgIds); state.dirty = false;
  const audio = [];
  for (const r of S.recs || []) { const b = await audioOf(r.id); if (b) audio.push({ id: r.id, mime: r.mime, bytes: new Uint8Array(await b.arrayBuffer()) }); }
  return window.WBFile.pack({ name: baseName(), state, sources: [...S.sources.values()].map(x => ({ id: x.id, name: x.name, bytes: x.bytes })), audio });
}
async function saveWerkbank() {
  commitEdit(); if (!S.pages.length || !window.WBFile) return;
  busy(true, 'Werkbank-Datei wird erstellt …');
  try { const blob = await werkbankBlob(); busy(false); await saveBytes(blob, baseName() + '.werkbank'); }
  catch (e) { busy(false); console.error(e); toast('Speichern fehlgeschlagen: ' + (e.message || e)); }
}
async function openWerkbank(file, mode, noAsk) {
  if (S.busy) return;
  commitEdit();
  const bytes = file.bytes ? new Uint8Array(file.bytes) : new Uint8Array(await file.arrayBuffer());
  if (mode === 'replace' && S.lib && LIB && LIB.importWerkbank) {
    busy(true, 'Wird in die Bibliothek übernommen …');
    try { const doc = await LIB.importWerkbank(bytes, null); busy(false); location.href = 'index.html?doc=' + encodeURIComponent(doc.id); }
    catch (e) { busy(false); toast(e.message || String(e)); }
    return;
  }
  if (mode !== 'replace') { toast('Werkbank-Dateien lassen sich nur öffnen, nicht anhängen.'); return; }
  if (S.dirty && !S.sample && !noAsk && !await ask('Ungespeicherte Änderungen verwerfen?', `Wenn du „${file.name}“ öffnest, gehen die Änderungen an „${S.docName}“ verloren.`)) return;
  busy(true, 'Werkbank-Datei wird geöffnet …');
  try {
    const wb = await window.WBFile.unpack(bytes);
    const oldIds = [...S.sources.keys()];
    if (!wb.state) {
      const first = [...wb.sources.values()][0]; if (!first) throw new Error('Die Datei enthält keine Seiten.');
      busy(false); await openFiles([new File([first.bytes], first.name, { type: 'application/pdf' })], 'replace', true); return;
    }
    oldIds.forEach(dropSource);
    await applyState(wb.state, async id => wb.sources.get(id) || null);
    S.docName = (wb.manifest.name || file.name.replace(/\.werkbank$/i, '')) + '.pdf';
    S.dirty = false; busy(false); updateTitle(); viewer.scrollTop = 0;
    scheduleAutosave();
    setMsg(`„${file.name}“ geöffnet · alle Markierungen, Stifte und Live-Graphen sind bearbeitbar`);
  } catch (e) { busy(false); console.error(e); toast('Öffnen fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- Gemeinsam bearbeiten: Link-Sitzung im Editor ---------- */
const SHARE_TOKEN = new URLSearchParams(location.search).get('share');
function shareHooks() {
  return {
    getState: () => { const st = docState(); st.dirty = false; return JSON.parse(JSON.stringify(st)); },
    getSource: id => { const x = S.sources.get(id); return x && { id, name: x.name, bytes: x.bytes }; },
    hasSource: id => S.sources.has(id),
    addSource: async (id, src) => { if (!S.sources.has(id)) await addSource(src.bytes, src.name, id); },
    apply: (st, structural) => applyRemote(st, structural),
    busy: () => !!(S.editing || drag),
    onStatus: shareStatus, onPeers: sharePeers, onCursor: showCursor, onMention,
  };
}
/* Stand der anderen übernehmen, ohne Zoom und Position zu verlieren */
async function applyRemote(st, structural) {
  st = JSON.parse(JSON.stringify(st)); // nie Objekte mit der Sitzung teilen (sonst ändert jeder Strich auch deren Basisstand)
  const top = viewer.scrollTop;
  S.images = new Map(st.images || []); S.bookmarks = st.bookmarks || []; S.formVals = st.formVals || {}; S.paperSrc = new Map(st.paperSrc || []);
  if (st.meta) S.meta = st.meta;
  uidN = Math.max(uidN, st.uidN || 0) + 1;
  const sel = S.sel;
  if (structural || st.pages.length !== S.pages.length || st.pages.some((p, i) => p.id !== S.pages[i].id)) {
    S.pages = st.pages; await Promise.all(S.pages.filter(hasCE).map(ensureDerived));
    buildViewer(); viewer.scrollTop = top;
  } else {
    for (let i = 0; i < S.pages.length; i++) {
      const p = S.pages[i], q = st.pages[i];
      if (JSON.stringify(p) === JSON.stringify(q)) continue;
      const ce = ceKey(p);
      Object.assign(p, q);
      if (ceKey(p) !== ce) { await ensureDerived(p); const e = els.get(p.id); if (e) e.key = null; renderPage(p); }
      drawAnnots(p);
    }
    updateSideLater();
  }
  if (sel && !(pageById(sel.pid) || { annots: [] }).annots.some(a => a.id === sel.aid)) S.sel = null;
  renderProps();
  if (S.lib) { libState('pending'); clearTimeout(autoT); autoT = setTimeout(libSave, 1200); }
}
function shareStatus(i) {
  const el = $('#shareBar'); if (!el) return;
  el.hidden = false;
  el.dataset.s = i.status;
  const t = $('.st', el);
  if (t) t.textContent = { saving: 'Speichert …', saved: 'Live', synced: 'Live', error: 'Offline', ended: 'Beendet' }[i.status] || 'Live';
  if (i.status === 'ended') toast('Der Besitzer hat die Freigabe beendet.');
  if (S.lib && (i.status === 'saved' || i.status === 'synced')) lsSet('pdfwb.sharerev.' + S.lib.id, String(i.rev));
}
function sharePeers(list) {
  const el = $('#sharePeers'); if (!el) return;
  el.innerHTML = list.slice(0, 5).map(p => `<span class="peer" style="--c:${esc(p.color || '#888')}" title="${esc(p.name || 'Gast')}${p.page != null ? ' · Seite ' + (p.page + 1) : ''}">${esc((p.name || 'G').trim().slice(0, 1).toUpperCase())}</span>`).join('') + (list.length > 5 ? `<span class="peer more">+${list.length - 5}</span>` : '');
  const t = $('#shareBar .st'); if (t && list.length) t.textContent = 'Live · ' + (list.length === 1 ? list[0].name || 'Gast' : list.length + ' weitere');
}
async function askName() {
  if (!window.WBShare || window.WBShare.me.name) return;
  return new Promise(res => {
    dialog('Wie heißt du?', `<p class="note" style="margin:0 0 10px">Damit die anderen sehen, wer mitarbeitet. Nur für dieses Dokument, kein Konto nötig.</p><input class="field" id="shName" maxlength="40" placeholder="Vorname" style="width:100%">`, 'Weiter', b => { window.WBShare.setName($('#shName', b).value.trim() || 'Gast'); res(); return true; });
    $('#dlgCancel').addEventListener('click', () => { window.WBShare.setName('Gast'); res(); }, { once: true });
    setTimeout(() => $('#shName').focus(), 30);
  });
}
async function openShared(tok) {
  if (!window.WBShare) { toast('Gemeinsames Bearbeiten ist hier nicht verfügbar.'); return false; }
  busy(true, 'Geteiltes Dokument wird geladen …');
  try {
    const sess = await window.WBShare.connect(tok, shareHooks());
    const row = sess.row;
    if (!row.state || !row.state.pages) {
      // Besitzer hat ein unbearbeitetes PDF geteilt: Quelle als Dokument öffnen
      const sid = (row.src_ids || [])[0]; if (!sid) throw new Error('Das geteilte Dokument ist noch leer. Bitte in einem Moment neu laden.');
      const src = await sess.sourceOf(sid);
      await addSource(src.bytes, row.name + '.pdf', sid);
      S.pages = [...S.proxies.keys()].filter(k => k.startsWith(sid + ':')).map((k, i) => { const pg = S.proxies.get(k), vp = pg.getViewport({ scale: 1 }); return { id: 'p' + sid + i, src: sid, idx: i, baseRot: pg.rotate || 0, rot: 0, w0: vp.width, h0: vp.height, annots: [] }; });
      S.docName = row.name + '.pdf'; S.sample = false; S.zoom = initialZoom(); buildViewer();
    } else {
      await applyState(JSON.parse(JSON.stringify(row.state)), sid => sess.sourceOf(sid));
      S.docName = row.name + '.pdf';
    }
    S.dirty = false; S.share = { token: tok }; S.shareSess = sess;
    busy(false); updateTitle(); libUI();
    const base = shareHooks().getState();
    sess.start(row.rev, row.state && row.state.pages ? row.state : base);
    if (!(row.state && row.state.pages)) sess.flush();
    const inf = sess.info();
    if (!sess.canEdit()) { S.viewonly = true; document.body.classList.add('viewonly'); setTool('select'); setMsg('Nur ansehen · Änderungen des Besitzers erscheinen live'); }
    else setMsg('Gemeinsam bearbeiten · Änderungen erscheinen bei allen in Sekunden');
    shareStatus({ status: 'synced', rev: inf.rev });
    askName().then(() => sess.setPage(S.cur || 0));
    return true;
  } catch (e) {
    busy(false); console.error(e);
    $('#pages').innerHTML = `<div class="share-err"><h2>Link lässt sich nicht öffnen</h2><p>${esc(e.message || String(e))}</p></div>`;
    return true;
  }
}
/* Besitzer öffnet ein geteiltes Dokument aus der Bibliothek: Änderungen der Gäste holen und live bleiben */
async function attachShareForLib() {
  if (!window.WBShare || !S.lib || S.renderMode) return;
  const libId = S.lib.id, tok = await window.WBShare.tokenForDoc(libId);
  if (S.shareSess) { S.shareSess.close(); S.shareSess = null; S.share = null; }
  if (!tok || !S.lib || S.lib.id !== libId) { const sb = $('#shareBar'); if (sb && !tok) sb.hidden = true; return; }
  try {
    const sess = await window.WBShare.connect(tok, shareHooks()), row = sess.row;
    const seen = +lsGet('pdfwb.sharerev.' + S.lib.id) || 0;
    S.share = { token: tok }; S.shareSess = sess;
    if (row.state && row.state.pages && row.rev > seen) {
      // Gäste haben inzwischen gearbeitet: deren Stand mit dem lokalen zusammenführen
      const merged = row.state; // offline beim Besitzer nichts geändert: Stand der Gäste gilt
      for (const sid of merged.srcIds || []) if (!S.sources.has(sid)) { const src = await sess.sourceOf(sid); await addSource(src.bytes, src.name, sid); }
      await applyRemote(merged, true);
      sess.start(row.rev, row.state);
      toast('Änderungen aus dem geteilten Link übernommen');
    } else { sess.start(row.rev, row.state && row.state.pages ? row.state : null); if (S.dirty || row.rev <= seen) sess.flush(); }
    shareStatus({ status: 'synced', rev: row.rev });
  } catch (e) { console.warn('Freigabe verbinden', e); }
}
function collabDialog() {
  if (!window.WBShare) { toast('Gemeinsames Bearbeiten ist hier nicht verfügbar.'); return; }
  if (S.share && !S.lib) {
    const url = window.WBShare.linkOf(S.share.token);
    dialog('Gemeinsam bearbeiten', `<div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap"><div style="border:1px solid var(--line);border-radius:12px;overflow:hidden;line-height:0">${window.WBShare.qrSVG(url, 150)}</div><div style="flex:1;min-width:220px"><p class="note" style="margin-top:0">Diesen Link an weitere Personen schicken:</p><input class="field" readonly value="${esc(url)}" style="width:100%" id="shUrl"></div></div>`, 'Link kopieren', () => { navigator.clipboard.writeText(url).then(() => toast('Link kopiert'), () => {}); return true; });
    return;
  }
  if (!S.lib) { toast('Zum Teilen das Dokument zuerst in die Bibliothek übernehmen (⋯ › In die Bibliothek übernehmen).'); return; }
  libSave().finally(() => window.WBShare.ownerDialog({ id: S.lib.id, name: S.lib.name }, { toast, busy: (m) => (m ? busy(true, m) : busy(false)) }).then(() => attachShareForLib()));
}

/* ==================== Version 1.6: weitere Werkzeuge ==================== */
const pill = (() => {
  let el = null;
  return (html, onClick) => {
    if (el) { el.remove(); el = null; }
    if (!html) return;
    el = document.createElement('div'); el.className = 'xpill'; el.innerHTML = html; document.body.appendChild(el);
    el.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) onClick(b.dataset.x, b); });
    return el;
  };
})();

/* ---------- Präsentation: eine Seite pro Bildschirm, Pfeiltasten, Laser, B = schwarz ---------- */
const pres = { on: false, black: '', prevZoom: 1, prevFit: false, hint: null };
function presFit() {
  const p = S.pages[S.cur]; if (!p) return;
  const [W, H] = dims(p), vw = viewer.clientWidth - 24, vh = viewer.clientHeight - 24;
  setZoom(Math.min(vw / W, vh / H), null, false);
  requestAnimationFrame(() => presGo(S.cur, true));
}
function presGo(i, instant) {
  i = clamp(i, 0, S.pages.length - 1);
  const e = els.get(S.pages[i].id); if (!e) return;
  viewer.scrollTo({ top: e.wrap.offsetTop - Math.max(0, (viewer.clientHeight - e.wrap.offsetHeight) / 2), behavior: 'auto' });
  setCurrent(i);
  const c = $('#presNum'); if (c) { c.textContent = `${i + 1} / ${S.pages.length}`; c.classList.add('show'); clearTimeout(pres.hint); pres.hint = setTimeout(() => c.classList.remove('show'), 1400); }
}
function presBlack(k) { pres.black = pres.black === k ? '' : k; const o = $('#presBlack'); o.hidden = !pres.black; o.style.background = pres.black === 'w' ? '#fff' : '#000'; }
function setPresent(on) {
  if (on === pres.on) return;
  commitEdit();
  pres.on = on;
  if (on) {
    pres.prevZoom = S.zoom; pres.prevFit = S.fitMode;
    if (!S.reading) setReading(true);
    document.body.classList.add('present');
    if (!$('#presBlack')) {
      document.body.insertAdjacentHTML('beforeend', '<div id="presBlack" hidden></div><div id="presNum"></div>');
      $('#presBlack').addEventListener('click', () => presBlack(pres.black));
    }
    setTool('select');
    setTimeout(presFit, 120);
    toast('Präsentation · ← → blättern · L Laser · B schwarz · W weiß · Esc beenden');
  } else {
    document.body.classList.remove('present'); presBlack(''); if ($('#presBlack')) $('#presBlack').hidden = true;
    if (S.tool === 'laser') setTool('select');
    if (S.reading) setReading(false);
    setTimeout(() => (pres.prevFit ? fitWidth() : setZoom(pres.prevZoom)), 80);
  }
}
window.addEventListener('keydown', e => {
  if (!pres.on || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key, n = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ' ': 1, Enter: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1, Backspace: -1 }[k];
  let used = true;
  if (n) presGo(S.cur + (e.shiftKey && k === ' ' ? -1 : n));
  else if (k === 'Home') presGo(0); else if (k === 'End') presGo(S.pages.length - 1);
  else if (k === 'b' || k === 'B' || k === '.') presBlack('b');
  else if (k === 'w' || k === 'W' || k === ',') presBlack('w');
  else if (k === 'l' || k === 'L' || k === 'j') setTool(S.tool === 'laser' ? 'select' : 'laser');
  else if (k === 'Escape') setPresent(false);
  else used = false;
  if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
viewer.addEventListener('click', e => { if (pres.on && S.tool !== 'laser' && !e.target.closest('a,.forml')) presGo(S.cur + (e.clientX < innerWidth * 0.25 ? -1 : 1)); });
addEventListener('resize', () => { if (pres.on) { clearTimeout(pres.rt); pres.rt = setTimeout(presFit, 150); } });
document.addEventListener('fullscreenchange', () => { if (pres.on && !document.fullscreenElement) setPresent(false); });

/* ---------- Vorlesen (Sprachausgabe des Systems) ---------- */
const tts = { on: false, rate: +(lsGet('pdfwb.ttsrate') || 1), gen: 0 };
function ttsStop() { tts.on = false; tts.gen++; try { speechSynthesis.cancel(); } catch (e) { /* egal */ } pill(null); }
function ttsVoice(lang) {
  const vs = speechSynthesis.getVoices(), l = lang.slice(0, 2);
  return vs.find(v => v.lang === lang && /natural|neural|premium|enhanced/i.test(v.name)) || vs.find(v => v.lang === lang) || vs.find(v => v.lang && v.lang.slice(0, 2) === l) || null;
}
async function speakDoc(from = S.cur) {
  if (!('speechSynthesis' in window)) { toast('Vorlesen wird von diesem Browser nicht unterstützt.'); return; }
  if (tts.on) { ttsStop(); return; }
  tts.on = true; const gen = ++tts.gen;
  const bar = () => pill(`<span class="dot"></span><span>Vorlesen · Seite <b id="ttsPg">${S.cur + 1}</b></span><button data-x="rate" title="Tempo">${tts.rate}×</button><button data-x="next" title="Nächste Seite">⏭</button><button data-x="stop" title="Stopp">■</button>`, (k, b) => {
    if (k === 'stop') ttsStop();
    else if (k === 'next') { const nx = S.cur + 1; ttsStop(); if (nx < S.pages.length) speakDoc(nx); }
    else if (k === 'rate') { tts.rate = { 1: 1.25, 1.25: 1.5, 1.5: 0.85, 0.85: 1 }[tts.rate] || 1; lsSet('pdfwb.ttsrate', String(tts.rate)); b.textContent = tts.rate + '×'; const c = S.cur; ttsStop(); speakDoc(c); }
  });
  bar();
  for (let i = from; i < S.pages.length && tts.on && gen === tts.gen; i++) {
    const { text, own } = await pageText(S.pages[i]);
    const all = [text, ...own].join('\n').replace(/-\n(?=[a-zäöü])/g, '').replace(/\s*\n\s*/g, ' ').trim();
    if (!all) continue;
    if (i !== S.cur) scrollToPage(i);
    const pg = $('#ttsPg'); if (pg) pg.textContent = i + 1;
    const lang = /\b(the|and|of|to|is)\b/i.test(all.slice(0, 400)) && !/\b(der|die|und|das|ist)\b/i.test(all.slice(0, 400)) ? 'en-US' : 'de-DE', voice = ttsVoice(lang);
    const chunks = all.match(/[^.!?…]{1,220}(?:[.!?…]+|$)|\S{221,}/g) || [all];
    for (const ch of chunks) {
      if (!tts.on || gen !== tts.gen) return;
      await new Promise(res => {
        const u = new SpeechSynthesisUtterance(ch.trim()); u.lang = lang; u.rate = tts.rate; if (voice) u.voice = voice;
        u.onend = u.onerror = () => res(); speechSynthesis.speak(u);
        // Sicherheitsnetz: manche Systeme melden das Ende nicht
        setTimeout(res, 2500 + ch.length * 160 / tts.rate);
      });
    }
  }
  if (gen === tts.gen) { tts.on = false; pill(null); }
}

/* ---------- Diktieren in ein Textfeld ---------- */
const dict = { rec: null, a: null, p: null, base: '' };
function dictateStop() {
  const r = dict.rec; dict.rec = null;
  if (r) { try { r.stop(); } catch (e) { /* egal */ } }
  pill(null);
  if (dict.a && dict.p) {
    if (!dict.a.text.trim()) { dict.p.annots = dict.p.annots.filter(x => x !== dict.a); drawAnnots(dict.p); }
    else { markDirty(); S.sel = { pid: dict.p.id, aid: dict.a.id }; drawAnnots(dict.p); renderProps(); }
  }
  dict.a = dict.p = null;
}
function dictate() {
  if (dict.rec) { dictateStop(); return; }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR || DESKF) { toast(DESKF ? 'In der Desktop-App diktierst du mit der Diktierfunktion des Systems: am Mac zweimal Fn, unter Windows Win + H – dann in ein Textfeld sprechen.' : 'Diktieren geht in diesem Browser nicht. Chrome, Edge oder Safari verwenden – oder die Diktierfunktion der Tastatur.'); return; }
  commitEdit();
  const p = S.pages[S.cur]; if (!p) return;
  let a = S.sel && S.sel.pid === p.id && p.annots.find(x => x.id === S.sel.aid && x.t === 'text');
  if (!a) {
    const [cx, cy] = viewCenter(p), [W] = dims(p), tp = TP.text;
    a = { id: uid(), t: 'text', x: clamp(cx - 120, 10, W - 60), y: cy, text: '', color: tp.color, size: tp.size, font: tp.font, bold: tp.bold, bg: tp.bg || '' };
    pushHist(); p.annots.push(a);
  } else pushHist();
  dict.a = a; dict.p = p; dict.base = a.text ? a.text.replace(/\s*$/, ' ') : '';
  const rec = new SR(); dict.rec = rec;
  rec.lang = navigator.language && /^en/.test(navigator.language) ? navigator.language : 'de-DE'; rec.continuous = true; rec.interimResults = true;
  rec.onresult = ev => {
    let fin = '', tmp = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) (ev.results[i].isFinal ? (fin += ev.results[i][0].transcript) : (tmp += ev.results[i][0].transcript));
    if (fin) dict.base += fin.trim().replace(/\s*(neue Zeile|new line)\s*/gi, '\n').replace(/\s*(Punkt)$/i, '.').replace(/\s*(Komma)$/i, ',') + ' ';
    a.text = (dict.base + tmp).replace(/^\s+/, ''); drawAnnots(p);
  };
  rec.onerror = ev => { if (ev.error === 'not-allowed') toast('Bitte den Zugriff aufs Mikrofon erlauben.'); else if (ev.error === 'network') toast('Diktieren braucht hier eine Internetverbindung. Alternativ: Diktierfunktion des Systems (Mac: 2× Fn, Windows: Win + H).'); else if (ev.error !== 'no-speech' && ev.error !== 'aborted') toast('Diktieren: ' + ev.error); };
  rec.onend = () => { if (dict.rec === rec) dictateStop(); };
  try { rec.start(); } catch (e) { toast('Diktieren ließ sich nicht starten.'); dict.rec = null; return; }
  pill('<span class="dot rec"></span><span>Diktat läuft · „neue Zeile“ für Umbruch</span><button data-x="stop">Fertig</button>', k => { if (k === 'stop') dictateStop(); });
}

/* ---------- Tabellen als bearbeitbares Objekt ---------- */
const TBL_PAD = 3;
function tableGeom(a) {
  const rows = a.rows.length || 1, cols = Math.max(1, ...a.rows.map(r => r.length));
  const cw = a.cw && a.cw.length === cols ? a.cw : Array(cols).fill(1), sum = cw.reduce((s, x) => s + x, 0);
  const xs = [a.x]; for (const c of cw) xs.push(xs[xs.length - 1] + a.w * c / sum);
  const rh = a.h / rows, ys = Array.from({ length: rows + 1 }, (_, i) => a.y + i * rh);
  return { rows, cols, xs, ys, rh };
}
function tableFit(a) { const g = tableGeom(a); return Math.min(a.size || 10, g.rh * 0.62); }
function cellText(s, w, size) { const max = Math.max(1, Math.floor((w - 2 * TBL_PAD) / (size * 0.5))); s = String(s == null ? '' : s); return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s; }
function tableSVG(a) {
  const g = tableGeom(a), c = a.color || '#1b2130', fs = tableFit(a), num = s => /^[-+−]?[\d.,\s]+%?$|^[-+−]?[\d.,]+\s?(€|\$|EUR)$/.test(String(s).trim());
  let o = `<g class="table"><rect x="${r2(a.x)}" y="${r2(a.y)}" width="${r2(a.w)}" height="${r2(a.h)}" fill="#ffffff"/>`;
  if (a.head) o += `<rect x="${r2(a.x)}" y="${r2(a.y)}" width="${r2(a.w)}" height="${r2(g.rh)}" fill="#3e63dd" fill-opacity="0.12"/>`;
  if (a.zebra) for (let r = a.head ? 2 : 1; r < g.rows; r += 2) o += `<rect x="${r2(a.x)}" y="${r2(g.ys[r])}" width="${r2(a.w)}" height="${r2(g.rh)}" fill="#000" fill-opacity="0.045"/>`;
  o += `<rect x="${r2(a.x)}" y="${r2(a.y)}" width="${r2(a.w)}" height="${r2(a.h)}" fill="none" stroke="${c}" stroke-width="0.9"/>`;
  for (let i = 1; i < g.cols; i++) o += `<line x1="${r2(g.xs[i])}" y1="${r2(a.y)}" x2="${r2(g.xs[i])}" y2="${r2(a.y + a.h)}" stroke="${c}" stroke-width="0.5"/>`;
  for (let i = 1; i < g.rows; i++) o += `<line x1="${r2(a.x)}" y1="${r2(g.ys[i])}" x2="${r2(a.x + a.w)}" y2="${r2(g.ys[i])}" stroke="${c}" stroke-width="${i === 1 && a.head ? 0.9 : 0.5}"/>`;
  a.rows.forEach((row, r) => row.forEach((s, ci) => {
    if (s == null || s === '') return;
    const w = g.xs[ci + 1] - g.xs[ci], right = num(s) && !(a.head && r === 0);
    const tx = right ? g.xs[ci + 1] - TBL_PAD : g.xs[ci] + TBL_PAD, ty = g.ys[r] + g.rh / 2 + fs * 0.35;
    o += `<text x="${r2(tx)}" y="${r2(ty)}" font-family='${FONTS.Helvetica.css}' font-size="${r2(fs)}"${a.head && r === 0 ? ' font-weight="700"' : ''}${right ? ' text-anchor="end"' : ''} fill="${c}">${esc(cellText(s, w, fs))}</text>`;
  }));
  return o + '</g>';
}
/* für den Export: Tabelle in Linien, Flächen und Texte zerlegen (bleibt Vektor und durchsuchbar) */
function tableParts(a) {
  const g = tableGeom(a), c = a.color || '#1b2130', fs = tableFit(a), out = [], num = s => /^[-+−]?[\d.,\s]+%?$|^[-+−]?[\d.,]+\s?(€|\$|EUR)$/.test(String(s).trim());
  out.push({ id: a.id + 'w', t: 'white', x: a.x, y: a.y, w: a.w, h: a.h });
  if (a.head) out.push({ id: a.id + 'h', t: 'hl', x: a.x, y: a.y, w: a.w, h: g.rh, color: '#3e63dd', op: 12 });
  if (a.zebra) for (let r = a.head ? 2 : 1; r < g.rows; r += 2) out.push({ id: a.id + 'z' + r, t: 'hl', x: a.x, y: g.ys[r], w: a.w, h: g.rh, color: '#000000', op: 4.5 });
  out.push({ id: a.id + 'b', t: 'rect', x: a.x, y: a.y, w: a.w, h: a.h, color: c, sw: 0.9 });
  for (let i = 1; i < g.cols; i++) out.push({ id: a.id + 'c' + i, t: 'line', x1: g.xs[i], y1: a.y, x2: g.xs[i], y2: a.y + a.h, color: c, sw: 0.5 });
  for (let i = 1; i < g.rows; i++) out.push({ id: a.id + 'r' + i, t: 'line', x1: a.x, y1: g.ys[i], x2: a.x + a.w, y2: g.ys[i], color: c, sw: i === 1 && a.head ? 0.9 : 0.5 });
  a.rows.forEach((row, r) => row.forEach((s, ci) => {
    if (s == null || s === '') return;
    const w = g.xs[ci + 1] - g.xs[ci], txt = cellText(s, w, fs), right = num(s) && !(a.head && r === 0), bold = !!(a.head && r === 0);
    const tw = measure(txt, { size: fs, font: 'Helvetica', bold });
    out.push({ id: a.id + 't' + r + '_' + ci, t: 'text', x: right ? g.xs[ci + 1] - TBL_PAD - tw : g.xs[ci] + TBL_PAD, y: g.ys[r] + g.rh / 2 + fs * 0.35 - FONT('Helvetica').bl * fs, text: txt, color: c, size: fs, font: 'Helvetica', bold });
  }));
  return out;
}
function parseTable(src) {
  const lines = String(src).replace(/\r/g, '').split('\n'); while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const sep = lines.some(l => l.includes('\t')) ? '\t' : lines.some(l => l.includes('|')) ? '|' : ';';
  return lines.map(l => (sep === '|' ? l.replace(/^\s*\|/, '').replace(/\|\s*$/, '') : l).split(sep).map(x => x.trim()));
}
function tableDialog(p, a) {
  const isNew = !a;
  const src = a ? a.rows.map(r => r.join(' | ')).join('\n') : 'Spalte A | Spalte B | Spalte C\n | | \n | | ';
  dialog(isNew ? 'Tabelle einfügen' : 'Tabelle bearbeiten', `
    <p class="note" style="margin:0 0 8px">Eine Zeile pro Tabellenzeile, Zellen mit <b>|</b> trennen. Aus Excel oder Numbers kopierte Zellen einfach einfügen.</p>
    <textarea class="field" id="tbSrc" rows="8" style="width:100%;font:13px/1.5 var(--f-mono);white-space:pre">${esc(src)}</textarea>
    <div class="frow" style="margin-top:8px;gap:14px;flex-wrap:wrap">
      <label class="chk"><input type="checkbox" id="tbHead"${!a || a.head ? ' checked' : ''}> Erste Zeile als Kopf</label>
      <label class="chk"><input type="checkbox" id="tbZebra"${a && a.zebra ? ' checked' : ''}> Zeilen abwechselnd tönen</label>
      <label class="fld" style="margin:0"><span>Schriftgröße</span><input class="field" id="tbSize" type="number" min="5" max="24" value="${a ? a.size || 10 : 10}" style="width:70px"></label>
    </div>`, isNew ? 'Einfügen' : 'Übernehmen', b => {
    const rows = parseTable($('#tbSrc', b).value); if (!rows.length) return false;
    const cols = Math.max(...rows.map(r => r.length)); for (const r of rows) while (r.length < cols) r.push('');
    const size = clamp(+$('#tbSize', b).value || 10, 5, 24), head = $('#tbHead', b).checked, zebra = $('#tbZebra', b).checked;
    pushHist();
    if (isNew) {
      p = p || S.pages[S.cur]; const [W] = dims(p), [cx, cy] = viewCenter(p);
      const w = Math.min(W - 40, Math.max(160, cols * 90)), h = rows.length * size * 1.9;
      a = { id: uid(), t: 'table', x: clamp(cx - w / 2, 10, W - w - 10), y: Math.max(10, cy - h / 2), w, h, rows, head, zebra, size, color: '#1b2130' };
      p.annots.push(a); setTool('select'); S.sel = { pid: p.id, aid: a.id };
    } else {
      const rh = a.h / a.rows.length; Object.assign(a, { rows, head, zebra, size }); a.h = Math.max(rh, size * 1.4) * rows.length;
      if (a.cw && a.cw.length !== cols) delete a.cw;
    }
    markDirty(); drawAnnots(p); renderProps();
    if (isNew) toast('Tabelle eingefügt · Doppelklick zum Bearbeiten');
  });
}

/* ---------- QR-Code als Bild ---------- */
function qrDialog() {
  if (!window.qrcode) { toast('QR-Codes sind hier nicht verfügbar.'); return; }
  const def = S.share && window.WBShare ? window.WBShare.linkOf(S.share.token) : '';
  dialog('QR-Code einfügen', `<label class="fld"><span>Link oder Text</span><input class="field" id="qrText" value="${esc(def)}" placeholder="https://…" style="width:100%"></label>
    <div id="qrPrev" style="display:grid;place-items:center;min-height:170px;margin-top:6px"></div>`, 'Einfügen', b => {
    const t = $('#qrText', b).value.trim(); if (!t) return false;
    let q; try { q = window.qrcode(0, 'M'); q.addData(t); q.make(); } catch (e) { toast('Der Text ist zu lang für einen QR-Code.'); return false; }
    const n = q.getModuleCount(), m = 3, k = 12, c = document.createElement('canvas'); c.width = c.height = (n + 2 * m) * k;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (q.isDark(r, col)) ctx.fillRect((col + m) * k, (r + m) * k, k, k);
    placeImage(registerImage(c.toDataURL('image/png'), 'png', c.width, c.height), 110);
  });
  const prev = () => { const t = $('#qrText').value.trim(), el = $('#qrPrev'); if (!t) { el.innerHTML = '<span class="note">Vorschau</span>'; return; } try { const q = window.qrcode(0, 'M'); q.addData(t); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c2 = 0; c2 < n; c2++) if (q.isDark(r, c2)) d += `M${c2 + 2} ${r + 2}h1v1h-1z`; el.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" width="160" height="160" style="background:#fff;border-radius:8px"><path d="${d}"/></svg>`; } catch (e) { el.innerHTML = '<span class="note">Zu lang</span>'; } };
  $('#qrText').addEventListener('input', prev); prev();
}

/* ---------- Versionsverlauf (Bibliothek): automatische Zwischenstände ---------- */
const VER_MAX = 15, VER_GAP = 10 * 60e3;
async function versionList(id) {
  const keys = (await idbKeys()).map(String).filter(k => k.startsWith('ver:' + id + ':'));
  return keys.map(k => +k.split(':').pop()).sort((a, b) => b - a);
}
async function snapshotVersion(force, label) {
  if (!S.lib || !S.pages.length) return;
  try {
    const id = S.lib.id, list = await versionList(id);
    if (!force && list.length && Date.now() - list[0] < VER_GAP) return;
    const st = docState(); st.dirty = false;
    for (const sid of st.srcIds) if (!(await idbGet(`vsrc:${id}:${sid}`))) { const s = S.sources.get(sid); if (s) await idbSet(`vsrc:${id}:${sid}`, { name: s.name, bytes: s.bytes }); }
    const notes = S.pages.reduce((n, p) => n + p.annots.length, 0);
    await idbSet(`ver:${id}:${Date.now()}`, { state: st, pages: S.pages.length, notes, label: label || '' });
    const all = await versionList(id);
    // benannte Versionen bleiben (bis 30), automatische nur die letzten VER_MAX
    let auto = 0, named = 0;
    for (const ts of all) { const v = await idbGet(`ver:${id}:${ts}`); if (v && v.label) { if (++named > 30) await idbDel(`ver:${id}:${ts}`); } else if (++auto > VER_MAX) await idbDel(`ver:${id}:${ts}`); }
    // Quellen aufräumen, die keine Version mehr braucht
    const need = new Set();
    for (const ts of await versionList(id)) { const v = await idbGet(`ver:${id}:${ts}`); for (const sid of (v && v.state.srcIds) || []) need.add(sid); }
    for (const k of (await idbKeys()).map(String)) if (k.startsWith(`vsrc:${id}:`) && !need.has(k.split(':').pop())) await idbDel(k);
  } catch (e) { console.warn('Version sichern', e); }
}
async function versionsDialog() {
  if (!S.lib) { toast('Den Versionsverlauf gibt es für Dokumente in der Bibliothek.'); return; }
  await snapshotVersion(false);
  const id = S.lib.id, list = await versionList(id);
  const metas = await Promise.all(list.map(async ts => { const v = await idbGet(`ver:${id}:${ts}`); return { ts, pages: v ? v.pages : 0, notes: v ? v.notes : 0, label: (v && v.label) || '' }; }));
  const fmt = ts => new Date(ts).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  dialog('Versionsverlauf', metas.length ? `<p class="note" style="margin:0 0 10px">Beim Arbeiten wird höchstens alle 10 Minuten ein Zwischenstand auf diesem Gerät gesichert (die letzten ${VER_MAX}).</p>
    <div class="verlist">${metas.map((m, i) => `<div class="ver${m.label ? ' named' : ''}"><div style="flex:1;min-width:0"><b>${m.label ? esc(m.label) + ' · ' : ''}${fmt(m.ts)}</b>${i === 0 ? ' <span class="note">· neuester</span>' : ''}<div class="note">${m.pages} ${m.pages === 1 ? 'Seite' : 'Seiten'} · ${m.notes} eigene Elemente</div><div class="vdiff" data-vd="${m.ts}" hidden></div></div><button class="btn" data-cmp="${m.ts}">Vergleichen</button><button class="btn" data-ver="${m.ts}">Wiederherstellen</button></div>`).join('')}</div>
    <div class="row2"><button class="btn" data-vsave="1">${icon('save')}Jetzt Version mit Namen speichern …</button></div>`
    : '<p class="note">Noch keine Versionen. Sie entstehen automatisch beim Bearbeiten.</p>', 'Schließen', () => true);
  $('#dlgCancel').hidden = true;
  $('#dlgBody').onclick = async e => {
    if (e.target.closest('[data-vsave]')) { closeDlg(); await saveNamedVersion(); versionsDialog(); return; }
    const cmp = e.target.closest('[data-cmp]');
    if (cmp) {
      const box = $(`[data-vd="${cmp.dataset.cmp}"]`); if (!box.hidden) { box.hidden = true; return; }
      const v = await idbGet(`ver:${id}:${cmp.dataset.cmp}`); if (!v) return;
      const d = versionDiff(v.state, docState());
      const parts = [d.added && `${d.added} neu`, d.changed && `${d.changed} geändert`, d.removed && `${d.removed} entfernt`, d.pagesAdded && `${d.pagesAdded} Seiten dazu`, d.pagesRemoved && `${d.pagesRemoved} Seiten weg`].filter(Boolean);
      box.innerHTML = parts.length ? `<b>Seitdem:</b> ${parts.join(' · ')}${d.per.length ? `<br>${d.per.slice(0, 12).map(x => `<button class="lnk" data-vpg="${x.n}">S. ${x.n}</button> ${[x.ad && '+' + x.ad, x.ch && '~' + x.ch, x.rm && '−' + x.rm].filter(Boolean).join(' ')}`).join(' · ')}` : ''}` : 'Keine Unterschiede zum aktuellen Stand.';
      box.hidden = false; return;
    }
    const vp = e.target.closest('[data-vpg]'); if (vp) { closeDlg(); scrollToPage(+vp.dataset.vpg - 1); return; }
    const b = e.target.closest('[data-ver]'); if (!b) return;
    const v = await idbGet(`ver:${id}:${b.dataset.ver}`); if (!v) return;
    $('#dlgOk').click();
    await snapshotVersion(true);
    busy(true, 'Version wird wiederhergestellt …');
    try {
      await applyState(JSON.parse(JSON.stringify(v.state)), async sid => S.sources.get(sid) || await idbGet(`vsrc:${id}:${sid}`));
      busy(false); markDirty(); toast('Version vom ' + fmt(+b.dataset.ver) + ' wiederhergestellt · der vorherige Stand liegt als neueste Version bereit');
    } catch (er) { busy(false); toast('Wiederherstellen fehlgeschlagen: ' + (er.message || er)); }
  };
}

/* ---------- Sepia (augenschonend) ---------- */
function setSepia(on) {
  S.sepia = on; pagesEl.classList.toggle('sepia', on); lsSet('pdfwb.sepia', on ? '1' : '0');
  if (on && S.night) setNight(false);
  const m = $('#mSepia'); if (m) m.textContent = (on ? '✓ ' : '') + 'Sepia-Lesefarbe';
}

/* ---------- Dokument-Statistik ---------- */
async function statsDialog() {
  busy(true, 'Dokument wird gezählt …');
  try {
    let words = 0, chars = 0, empty = 0;
    const kinds = {};
    for (const p of S.pages) {
      const { text } = await pageText(p);
      const w = text.split(/\s+/).filter(x => /[\p{L}\p{N}]/u.test(x)).length; words += w; chars += text.replace(/\s/g, '').length; if (!w) empty++;
      for (const a of p.annots) { const k = a.t === 'mark' ? 'mark' : noteGroup(a) === 'draw' ? 'draw' : a.t; kinds[k] = (kinds[k] || 0) + 1; }
    }
    const bytes = [...S.sources.values()].reduce((s, x) => s + x.bytes.byteLength, 0);
    const label = { mark: 'Textmarkierungen', draw: 'Zeichnungen', text: 'Textfelder', note: 'Notizen', img: 'Bilder', hl: 'Flächenmarkierungen', graph: 'Live-Graphen', table: 'Tabellen', stamp: 'Stempel', white: 'Abdeckungen', redact: 'Schwärzungen', measure: 'Maße' };
    const rows = [['Seiten', S.pages.length], ['Wörter', words.toLocaleString('de-DE')], ['Zeichen (ohne Leerzeichen)', chars.toLocaleString('de-DE')], ['Lesezeit', words ? '≈ ' + Math.max(1, Math.round(words / 230)) + ' Min.' : '–'], ['Seiten ohne Text (Scan/Handschrift)', empty], ['Lesezeichen', S.bookmarks.length], ['Original-PDFs', S.sources.size + ' · ' + (bytes / 1048576).toFixed(1).replace('.', ',') + ' MB']]
      .concat(Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => [label[k] || TOOL_NAMES[k] || k, n]));
    busy(false);
    dialog('Dokument-Statistik', `<table class="stattbl">${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(String(v))}</td></tr>`).join('')}</table>`, 'Schließen', () => true);
    $('#dlgCancel').hidden = true;
  } catch (e) { busy(false); toast('Statistik fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- Markierungen und Kommentare als Text ---------- */
function exportMarks() {
  const out = [];
  S.pages.forEach((p, i) => {
    const items = p.annots.filter(a => (a.t === 'mark' && a.text) || a.comment || (a.t === 'note' && a.text))
      .sort((a, b) => (a.rects ? a.rects[0].y : a.y || 0) - (b.rects ? b.rects[0].y : b.y || 0));
    for (const a of items) {
      const kind = a.t === 'note' ? 'Notiz' : a.t === 'mark' ? { hl: 'Markiert', ul: 'Unterstrichen', so: 'Durchgestrichen' }[a.kind] || 'Markiert' : TOOL_NAMES[a.t] || a.t;
      let line = `S. ${i + 1} · ${kind}: ${(a.t === 'mark' ? '„' + a.text.trim().replace(/\s+/g, ' ') + '“' : (a.text || '').trim())}`;
      if (a.comment) line += `\n    Kommentar${a.author ? ' (' + a.author + ')' : ''}: ${a.comment}`;
      out.push(line);
    }
  });
  if (!out.length) { toast('Keine Textmarkierungen, Notizen oder Kommentare im Dokument.'); return; }
  const name = S.docName.replace(/\.pdf$/i, ''), txt = `Markierungen aus „${name}“\n${'='.repeat(20)}\n\n` + out.join('\n\n') + '\n';
  dialog('Markierungen', `<p class="note" style="margin:0 0 8px">${out.length} Einträge mit Seitenzahl.</p><textarea class="field" readonly rows="12" style="width:100%;font:12.5px/1.5 var(--f-mono)">${esc(txt)}</textarea>`, 'Als TXT speichern', () => { saveBytes(new TextEncoder().encode(txt), name + ' – Markierungen.txt'); });
  const c = document.createElement('button'); c.className = 'btn'; c.textContent = 'Kopieren'; c.style.marginRight = 'auto';
  c.onclick = () => navigator.clipboard.writeText(txt).then(() => toast('In die Zwischenablage kopiert'), () => {});
  const acts = $('#dlgOk').parentElement; acts.insertBefore(c, acts.firstChild);
  const done = () => { c.remove(); $('#dlg').removeEventListener('click', clean, true); };
  const clean = e => { if (e.target.closest('#dlgOk,#dlgCancel')) setTimeout(done, 0); };
  $('#dlg').addEventListener('click', clean, true);
}

/* ===================== Version 1.7 ===================== */
const closeDlg = () => { $('#dlg').hidden = true; $('#dlgOk').onclick = $('#dlgCancel').onclick = null; $('#dlgOk').disabled = false; $('#dlgCancel').hidden = false; };
/* Quelle austauschen (Texterkennung, Verkleinern): gleiche Seiten, gleiche Lage – Markierungen bleiben gültig.
   Die neue Fassung bekommt eine eigene Kennung (Bibliothek und Sync speichern sie so sicher neu, Rückgängig zeigt wieder die alte). */
async function replaceSource(id, bytes) {
  const s = S.sources.get(id); if (!s) return id;
  const pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  if (pdf.numPages !== s.pdf.numPages) { pdf.destroy(); throw new Error('Seitenzahl hat sich verändert'); }
  const nid = uid('s');
  S.sources.set(nid, { id: nid, name: s.name, bytes, pdf });
  for (let i = 0; i < pdf.numPages; i++) S.proxies.set(nid + ':' + i, await pdf.getPage(i + 1));
  for (const p of S.pages) if (p.src === id) p.src = nid;
  for (const [k, v] of [...S.paperSrc]) if (v === id) S.paperSrc.set(k, nid);
  if (S.decrypted.has(id)) S.decrypted.add(nid);
  charCache.clear(); citemCache.clear();
  for (const p of S.pages) if (p.src === nid && hasCE(p)) await ensureDerived(p).catch(() => {});
  return nid;
}
const usedSources = () => [...new Set(S.pages.map(p => p.src))].filter(id => S.sources.has(id));

/* ---------- Texterkennung (OCR) ---------- */
function ocrDialog() {
  if (!window.WBTools) { toast('Die Texterkennung ist hier nicht verfügbar.'); return; }
  dialog('Texterkennung (OCR)', `<p class="note" style="margin:0">Macht eingescannte Seiten und Fotos durchsuchbar: Text lässt sich danach suchen, markieren, kopieren und vorlesen. Die Erkennung läuft auf diesem Gerät, nichts wird hochgeladen.</p>
    <div class="frow"><label class="fld"><span>Sprache</span><select class="field" id="ocrLang">${Object.entries(WBTools.LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
    <label class="fld"><span>Seiten</span><select class="field" id="ocrPages"><option value="auto">Alle Seiten ohne Text</option><option value="cur">Nur diese Seite</option><option value="all">Alle Seiten neu erkennen</option></select></label></div>
    <p class="note" style="margin:0">Beim ersten Mal werden etwa 6 MB Erkennungsdaten geladen.</p>`, 'Text erkennen', b => {
    const langs = $('#ocrLang', b).value, sel = $('#ocrPages', b).value;
    closeDlg(); runOcr(langs, sel); return false;
  });
}
async function runOcr(langs, sel) {
  commitEdit(); if (S.busy) return;
  const cur = S.pages[S.cur];
  const plan = new Map();
  for (const p of sel === 'cur' ? [cur] : S.pages) { if (!plan.has(p.src)) plan.set(p.src, new Set()); plan.get(p.src).add(p.idx); }
  let words = 0, pagesDone = 0, stop = false;
  const total = [...plan.values()].reduce((n, s) => n + s.size, 0);
  const pl = pill(`<span class="spin"></span><span id="ocrMsg">Texterkennung startet …</span><button class="btn" data-x="stop">Abbrechen</button>`, k => { if (k === 'stop') { stop = true; WBTools.stopOcr(); } });
  busy(true, 'Texterkennung läuft …');
  pushHist();
  try {
    for (const [sid, idxs] of plan) {
      if (stop) break;
      const s = S.sources.get(sid); if (!s) continue;
      const r = await WBTools.ocr(s.bytes, {
        langs, mode: sel === 'all' || sel === 'cur' ? 'all' : 'auto', pages: [...idxs],
        onProgress: (d, t, m) => { const el = pl && pl.querySelector('#ocrMsg'); if (el) el.textContent = `${m} (${Math.min(total, pagesDone + d)}/${total})`; },
      });
      pagesDone += idxs.size;
      if (r.bytes) { await replaceSource(sid, r.bytes); words += r.words; }
    }
    busy(false); pill(null);
    if (stop) { toast('Texterkennung abgebrochen'); }
    if (words) { buildViewer(); scrollToPage(S.cur); markDirty(); toast(`${words} Wörter erkannt · Text ist jetzt durchsuchbar`); }
    else if (!stop) toast(sel === 'auto' ? 'Alle Seiten haben schon Text – nichts zu erkennen.' : 'Auf der Seite wurde kein Text erkannt.');
  } catch (e) { console.error(e); busy(false); pill(null); toast(stop ? 'Texterkennung abgebrochen' : 'Texterkennung fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- PDF verkleinern ---------- */
function compressDialog() {
  if (!window.WBTools) return;
  const size = usedSources().reduce((n, id) => n + S.sources.get(id).bytes.length, 0);
  dialog('PDF verkleinern', `<p class="note" style="margin:0">Aktuelle Größe der Original-PDFs: <b>${WBTools.fmtMB(size)}</b>. Fotos und Scans werden verkleinert und neu komprimiert, ungenutzte Reste entfernt. Text, Schriften, Vektorgrafiken und deine Markierungen bleiben unverändert.</p>
    <div class="radios">${Object.entries(WBTools.LEVELS).map(([k, v]) => `<label class="chkrow"><input type="radio" name="clv" value="${k}" ${k === 'medium' ? 'checked' : ''}> ${v.label}</label>`).join('')}</div>`, 'Verkleinern', b => {
    const level = $('[name=clv]:checked', b).value; closeDlg(); runCompress(level); return false;
  });
}
async function runCompress(level) {
  commitEdit(); if (S.busy) return;
  busy(true, 'PDF wird verkleinert …');
  let before = 0, after = 0, imgs = 0;
  pushHist();
  try {
    for (const sid of usedSources()) {
      const s = S.sources.get(sid);
      const r = await WBTools.compress(s.bytes, { level, onProgress: (d, t, m) => setMsg(`Verkleinern: ${m}`, true) });
      before += r.before;
      if (r.after < r.before * 0.97) { await replaceSource(sid, r.bytes); after += r.after; imgs += r.images; } else after += r.before;
    }
    busy(false);
    if (after < before * 0.97) { buildViewer(); scrollToPage(S.cur); markDirty(); toast(`Verkleinert: ${WBTools.fmtMB(before)} → ${WBTools.fmtMB(after)} (−${Math.round((1 - after / before) * 100)} %)`); }
    else toast(`Die PDF ist schon gut komprimiert (${WBTools.fmtMB(before)}).`);
  } catch (e) { console.error(e); busy(false); toast('Verkleinern fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- Suchen und schwärzen ---------- */
const RX = {
  email: ['E-Mail-Adressen', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  phone: ['Telefonnummern', /(?:\+|\b0)\d[\d /()–-]{5,}\d\b/g],
  iban: ['IBAN', /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,4})?\b/g],
  money: ['Geldbeträge', /(?:€|EUR)\s?\d[\d.,]*\d|\b\d[\d.]*(?:,\d{1,2})?\s?(?:€|EUR\b|Euro\b)/g],
  date: ['Datumsangaben', /\b\d{1,2}\.\s?\d{1,2}\.\s?(?:\d{4}|\d{2})\b/g],
};
function pageString(p) {
  const ch = charsOf(p); if (!ch) return null;
  let s = ''; const map = [];
  ch.flat.forEach((c, i) => {
    const prev = ch.flat[i - 1];
    if (prev) {
      if (prev.line !== c.line) { s += '\n'; map.push(-1); }
      else if (c.x - (prev.x + prev.w) > Math.max(prev.h, c.h) * 0.22 && prev.ch !== ' ' && c.ch !== ' ') { s += ' '; map.push(-1); }
    }
    for (const _ of c.ch) { s += _; map.push(i); }
  });
  return { s, map, flat: ch.flat };
}
async function findRedactions(terms, kinds, opt) {
  const res = [];
  const rxs = kinds.map(k => RX[k][1]);
  for (const t of terms) {
    let src = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    if (opt.word) src = '(?<![\\p{L}\\p{N}])' + src + '(?![\\p{L}\\p{N}])';
    rxs.push(new RegExp(src, 'gu' + (opt.cs ? '' : 'i')));
  }
  for (const p of S.pages) {
    try { await analysisOf(p); } catch (e) { continue; }
    const ps = pageString(p); if (!ps) continue;
    for (const rx of rxs) {
      rx.lastIndex = 0; let m;
      while ((m = rx.exec(ps.s))) {
        if (!m[0]) { rx.lastIndex++; continue; }
        const idx = []; for (let k = m.index; k < m.index + m[0].length; k++) if (ps.map[k] >= 0) idx.push(ps.map[k]);
        const lines = new Map();
        for (const i of idx) { const c = ps.flat[i]; if (!c.ch.trim()) continue; const b = lines.get(c.line); if (!b) lines.set(c.line, { x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h }); else { b.x0 = Math.min(b.x0, c.x); b.y0 = Math.min(b.y0, c.y); b.x1 = Math.max(b.x1, c.x + c.w); b.y1 = Math.max(b.y1, c.y + c.h); } }
        for (const b of lines.values()) res.push({ p, text: m[0], x: b.x0 - 1, y: b.y0 - 1, w: b.x1 - b.x0 + 2, h: b.y1 - b.y0 + 2 });
      }
    }
  }
  return res;
}
function redactSearchDialog() {
  let found = null;
  dialog('Suchen und schwärzen', `<p class="note" style="margin:0">Findet Begriffe oder persönliche Daten im ganzen Dokument und schwärzt alle Treffer. Der Text darunter wird endgültig aus der PDF gelöscht.</p>
    <label class="fld"><span>Begriffe (mehrere mit Komma trennen)</span><input class="field" id="rsTerms" placeholder="z. B. Max Mustermann, Musterstraße 5"></label>
    <div class="chkgrid">${Object.entries(RX).map(([k, [l]]) => `<label class="chkrow"><input type="checkbox" name="rsk" value="${k}"> ${l}</label>`).join('')}</div>
    <div class="chkgrid"><label class="chkrow"><input type="checkbox" id="rsWord" checked> Nur ganze Wörter</label><label class="chkrow"><input type="checkbox" id="rsCs"> Groß-/Kleinschreibung</label></div>
    <div class="row"><button type="button" class="btn" id="rsFind">Treffer suchen</button><span class="note" id="rsInfo"></span></div>`, 'Alle schwärzen', () => {
    (async () => {
      if (!found) await doFind();
      if (!found || !found.length) return;
      const list = found; closeDlg(); await applyRedactions(list);
    })();
    return false;
  });
  const b = $('#dlgBody');
  const read = () => ({ terms: $('#rsTerms', b).value.split(/[,;\n]/).map(x => x.trim()).filter(x => x.length >= 2), kinds: $$('[name=rsk]:checked', b).map(x => x.value), opt: { word: $('#rsWord', b).checked, cs: $('#rsCs', b).checked } });
  async function doFind() {
    const q = read();
    if (!q.terms.length && !q.kinds.length) { $('#rsInfo', b).textContent = 'Bitte einen Begriff eingeben oder eine Art wählen.'; found = null; return; }
    $('#rsInfo', b).textContent = 'Suche …';
    found = await findRedactions(q.terms, q.kinds, q.opt);
    const pages = new Set(found.map(f => f.p.id)).size;
    $('#rsInfo', b).textContent = found.length ? `${found.length} ${found.length === 1 ? 'Treffer' : 'Treffer'} auf ${pages} ${pages === 1 ? 'Seite' : 'Seiten'}: ${[...new Set(found.map(f => f.text))].slice(0, 4).join(', ')}${found.length > 4 ? ' …' : ''}` : 'Keine Treffer.';
  }
  b.onclick = e => { if (e.target.closest('#rsFind')) doFind(); };
  b.onchange = b.oninput = () => { found = null; };
}
async function applyRedactions(list) {
  busy(true, 'Wird geschwärzt …');
  pushHist();
  const by = new Map(); for (const r of list) { if (!by.has(r.p)) by.set(r.p, []); by.get(r.p).push(r); }
  try {
    for (const [p, rs] of by) {
      const f = d2u(p), ce = newCE(p);
      for (const r of rs) {
        p.annots.push({ id: uid(), t: 'redact', x: r2(r.x), y: r2(r.y), w: r2(r.w), h: r2(r.h) });
        const c1 = f(r.x, r.y), c2 = f(r.x + r.w, r.y + r.h);
        ce.red.push([Math.min(c1[0], c2[0]), Math.min(c1[1], c2[1]), Math.max(c1[0], c2[0]), Math.max(c1[1], c2[1])].map(r2));
      }
      p.ce = ce;
      await ensureDerived(p).catch(e => console.warn(e));
      drawAnnots(p); refreshPage(p);
    }
    busy(false); markDirty(); if (S.find) runFind(S.find.q);
    toast(`${list.length} Stellen auf ${by.size} ${by.size === 1 ? 'Seite' : 'Seiten'} geschwärzt · Text ist aus der PDF entfernt`);
  } catch (e) { console.error(e); busy(false); toast('Schwärzen fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- Formularfelder erstellen ---------- */
const FIELD_KINDS = { text: 'Textfeld', multi: 'Mehrzeiliges Textfeld', check: 'Kontrollkästchen', choice: 'Auswahlliste', date: 'Datum', sig: 'Unterschriftsfeld' };
const FIELD_SIZE = { text: [180, 20], multi: [260, 70], check: [13, 13], choice: [160, 20], date: [100, 20], sig: [200, 42] };
function fieldSVG(a) {
  const c = a.color || '#3e63dd', x = r2(a.x), y = r2(a.y), w = r2(a.w), h = r2(a.h);
  let o = `<g class="field"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" fill-opacity="0.08" stroke="${c}" stroke-width="0.8" stroke-dasharray="${a.kind === 'check' ? '' : '3 2'}" rx="${a.kind === 'check' ? 1.5 : 2}"/>`;
  const fs = Math.min(11, Math.max(6, h * 0.55)), ty = r2(a.y + Math.min(h, fs * 1.55) / 2 + fs * 0.36);
  const T = (s, col, extra = '') => `<text x="${r2(a.x + 3)}" y="${ty}" font-family='${FONTS.Helvetica.css}' font-size="${r2(fs)}" fill="${col}" ${extra}>${esc(s)}</text>`;
  if (a.kind === 'check') { if (a.value) o += `<path d="M${x + w * 0.2} ${y + h * 0.55}l${w * 0.22} ${h * 0.22} ${w * 0.4}-${h * 0.5}" fill="none" stroke="${c}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`; }
  else if (a.kind === 'sig') o += `<line x1="${r2(a.x + 6)}" y1="${r2(a.y + h - 8)}" x2="${r2(a.x + w - 6)}" y2="${r2(a.y + h - 8)}" stroke="${c}" stroke-width="0.6"/><text x="${r2(a.x + 6)}" y="${r2(a.y + h - 2)}" font-family='${FONTS.Helvetica.css}' font-size="5.5" fill="${c}">Unterschrift · ${esc(a.name || '')}</text>`;
  else {
    o += a.value ? T(cellText(a.value, a.w - 14, fs), '#1b2130') : T(cellText(a.kind === 'date' ? 'TT.MM.JJJJ' : a.name || '', a.w - 14, fs), c, 'fill-opacity="0.55"');
    if (a.kind === 'choice') o += `<path d="M${r2(a.x + w - 10)} ${r2(a.y + h / 2 - 1.5)}l3 3 3-3" fill="none" stroke="${c}" stroke-width="1"/>`;
  }
  if (a.req) o += `<text x="${r2(a.x + w - 2)}" y="${r2(a.y + 6)}" text-anchor="end" font-size="7" fill="#c4352b">*</text>`;
  return o + '</g>';
}
function uniqueFieldName(base, skip) {
  const names = new Set(S.pages.flatMap(p => p.annots.filter(a => a.t === 'field' && a !== skip).map(a => a.name)));
  let n = base || 'Feld', k = 2; while (names.has(n)) n = (base || 'Feld') + ' ' + k++;
  return n;
}
function fieldDialog(p, a) {
  const isNew = !a;
  const cur = a || { kind: 'text', name: '', value: '', options: [], req: false };
  dialog(isNew ? 'Formularfeld einfügen' : 'Formularfeld', `<div class="frow"><label class="fld"><span>Art</span><select class="field" id="ffKind">${Object.entries(FIELD_KINDS).map(([k, v]) => `<option value="${k}" ${k === cur.kind ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld"><span>Name</span><input class="field" id="ffName" value="${esc(cur.name)}" placeholder="z. B. Vorname"></label></div>
    <label class="fld" id="ffOptW"><span>Auswahlmöglichkeiten (eine pro Zeile)</span><textarea class="field area" id="ffOpts" rows="4">${esc((cur.options || []).join('\n'))}</textarea></label>
    <label class="fld" id="ffValW"><span>Vorausgefüllt</span><input class="field" id="ffVal" value="${esc(cur.kind === 'check' ? '' : cur.value || '')}"></label>
    <label class="chkrow" id="ffChkW"><input type="checkbox" id="ffChk" ${cur.kind === 'check' && cur.value ? 'checked' : ''}> Angekreuzt</label>
    <label class="chkrow"><input type="checkbox" id="ffReq" ${cur.req ? 'checked' : ''}> Pflichtfeld</label>
    <p class="note" style="margin:0">Wird als echtes PDF-Formularfeld gespeichert, das man in Acrobat, Vorschau, Browsern und Apps ausfüllen kann. Größe und Lage änderst du wie bei jedem Element.</p>`, isNew ? 'Einfügen' : 'Übernehmen', b => {
    const kind = $('#ffKind', b).value, name = $('#ffName', b).value.trim() || FIELD_KINDS[kind];
    const options = $('#ffOpts', b).value.split('\n').map(s => s.trim()).filter(Boolean);
    if (kind === 'choice' && !options.length) { toast('Bitte mindestens eine Auswahlmöglichkeit eintragen.'); return false; }
    const value = kind === 'check' ? $('#ffChk', b).checked : $('#ffVal', b).value;
    pushHist();
    if (isNew) {
      p = S.pages[S.cur]; const [W, H] = dims(p), [w, h] = FIELD_SIZE[kind], [cx, cy] = viewCenter(p);
      a = { id: uid(), t: 'field', kind, x: r2(clamp(cx - w / 2, 8, W - w - 8)), y: r2(clamp(cy - h / 2, 8, H - h - 8)), w, h, color: '#3e63dd' };
      p.annots.push(a);
    } else if (a.kind !== kind) { const [w, h] = FIELD_SIZE[kind]; if (kind === 'check' || a.kind === 'check') { a.w = w; a.h = h; } }
    Object.assign(a, { kind, name: uniqueFieldName(name, a), options, value: kind === 'choice' && value && !options.includes(value) ? '' : value, req: $('#ffReq', b).checked });
    drawAnnots(p); markDirty(); if (isNew) select(p.id, a.id);
    toast(isNew ? `${FIELD_KINDS[kind]} „${a.name}“ eingefügt` : 'Formularfeld geändert');
  });
  const b = $('#dlgBody');
  const sync = () => { const k = $('#ffKind', b).value; $('#ffOptW', b).hidden = k !== 'choice'; $('#ffValW', b).hidden = k === 'check' || k === 'sig'; $('#ffChkW', b).hidden = k !== 'check'; };
  b.onchange = sync; sync();
}
/* vorhandene Formularlinien (_____ oder ……) und Kästchen (☐) als Felder erkennen */
async function detectFields() {
  commitEdit();
  busy(true, 'Formular wird erkannt …');
  const add = [];
  for (const p of S.pages) {
    try { await analysisOf(p); } catch (e) { continue; }
    const ps = pageString(p); if (!ps) continue;
    const have = p.annots.filter(a => a.t === 'field');
    const free = b => !have.some(f => f.x < b.x + b.w && b.x < f.x + f.w && f.y < b.y + b.h && b.y < f.y + f.h);
    const rx = /(_{5,}|\.{8,}|…{3,})|([☐□❑▢◻])/g; let m;
    while ((m = rx.exec(ps.s))) {
      const idx = []; for (let k = m.index; k < m.index + m[0].length; k++) if (ps.map[k] >= 0) idx.push(ps.map[k]);
      if (!idx.length) continue;
      const cs = idx.map(i => ps.flat[i]), x0 = Math.min(...cs.map(c => c.x)), x1 = Math.max(...cs.map(c => c.x + c.w)), y1 = Math.max(...cs.map(c => c.y + c.h)), hh = Math.max(...cs.map(c => c.h));
      // Beschriftung: Text davor in derselben Zeile
      const lineStart = ps.s.lastIndexOf('\n', m.index - 1) + 1;
      let label = ps.s.slice(lineStart, m.index).replace(/[_.…☐□❑▢◻]+/g, ' ').trim().split(/\s{2,}/).pop() || '';
      label = label.replace(/[:\s]+$/, '').slice(-40);
      let f;
      if (m[2]) { const s = Math.max(8, Math.min(16, hh)); f = { kind: 'check', x: x0, y: y1 - s, w: s, h: s }; const after = ps.s.slice(m.index + 1, (ps.s.indexOf('\n', m.index) + 1 || ps.s.length + 1) - 1).trim().split(/\s{2,}|[☐□❑▢◻]/)[0]; label = (after || label).slice(0, 40); }
      else { const h = Math.max(12, Math.min(20, hh * 1.4)); f = { kind: 'text', x: x0, y: y1 - h + 1, w: Math.max(30, x1 - x0), h }; }
      if (!free(f)) continue;
      have.push(f);
      add.push({ p, a: { id: uid(), t: 'field', ...Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'number' ? r2(v) : v])), name: label || (f.kind === 'check' ? 'Auswahl' : 'Feld'), value: f.kind === 'check' ? false : '', options: [], req: false, color: '#3e63dd' } });
    }
  }
  busy(false);
  if (!add.length) { toast('Keine Formularlinien oder Kästchen gefunden. Felder lassen sich über ⋯ › Einfügen › Formularfeld setzen.'); return; }
  pushHist();
  for (const { p, a } of add) { a.name = uniqueFieldName(a.name); p.annots.push(a); }
  new Set(add.map(x => x.p)).forEach(drawAnnots); markDirty();
  toast(`${add.length} Formularfelder erkannt · Doppelklick ändert Name und Art`);
}
/* Export: echte AcroForm-Felder */
async function exportField(out, pg, a, T, R, used) {
  const { rgb, PDFName, PDFHexString } = PL;
  const form = out.getForm();
  let name = String(a.name || 'Feld').replace(/\./g, '_').trim() || 'Feld', k = 2; const base = name;
  while (used.has(name)) name = base + ' ' + k++;
  used.add(name);
  const c1 = T(a.x, a.y), c2 = T(a.x + a.w, a.y + a.h);
  const x = Math.min(c1[0], c2[0]), y = Math.min(c1[1], c2[1]), w = Math.abs(c2[0] - c1[0]), h = Math.abs(c2[1] - c1[1]);
  const vert = R % 180 !== 0;
  const o = { x, y, width: w, height: h, borderColor: rgb(0.55, 0.6, 0.72), borderWidth: 0.6, backgroundColor: rgb(0.94, 0.96, 1) };
  if (a.kind === 'check') { const f = form.createCheckBox(name); f.addToPage(pg, { ...o, backgroundColor: rgb(1, 1, 1) }); if (a.value) f.check(); if (a.req) f.enableRequired(); return; }
  if (a.kind === 'choice') { const f = form.createDropdown(name); f.setOptions(a.options || []); if (a.value) f.select(a.value); f.addToPage(pg, o); if (a.req) f.enableRequired(); return; }
  if (a.kind === 'sig') {
    const ctx = out.context;
    const ref = ctx.register(ctx.obj({ Type: 'Annot', Subtype: 'Widget', FT: 'Sig', T: PDFHexString.fromText(name), F: 4, P: pg.ref, Rect: [x, y, x + w, y + h], MK: { BG: [0.94, 0.96, 1], BC: [0.55, 0.6, 0.72] } }));
    pg.node.addAnnot(ref); form.acroForm.addField(ref);
    if (a.req) ctx.lookup(ref).set(PDFName.of('Ff'), ctx.obj(2));
    return;
  }
  const f = form.createTextField(name);
  if (a.kind === 'multi') f.enableMultiline();
  if (a.kind === 'date') { try { f.setMaxLength(10); } catch (e) { /* egal */ } }
  if (a.value) f.setText(winAnsiSafe(String(a.value)));
  f.addToPage(pg, o);
  if (a.kind !== 'multi') f.setFontSize(Math.max(6, Math.min(12, (vert ? w : h) * 0.6)));
  if (a.req) f.enableRequired();
}

/* ---------- Seitenübersicht: alle Seiten im Raster sortieren, drehen, löschen ---------- */
const org = { el: null, sel: new Set(), last: null };
function organizer(on = true) {
  if (!on) { if (org.el) { org.el.remove(); org.el = null; document.removeEventListener('keydown', orgKey, true); buildViewer(); scrollToPage(S.cur); } return; }
  commitEdit(); closeMenu();
  org.sel = new Set(S.selPages.size > 1 ? S.selPages : S.pages[S.cur] ? [S.pages[S.cur].id] : []);
  const el = document.createElement('div'); el.className = 'orgv';
  el.innerHTML = `<header><b>Seitenübersicht</b><span class="note" id="orgInfo"></span><span class="grow"></span>
    <button class="btn" data-o="all">Alle</button><button class="ibtn" data-o="rotl" title="Links drehen">${icon('rotl')}</button><button class="ibtn" data-o="rotr" title="Rechts drehen">${icon('rotr')}</button>
    <button class="ibtn" data-o="left" title="Nach vorn">${icon('up').replace('M6 15l6-6 6 6', 'M15 6l-6 6 6 6')}</button><button class="ibtn" data-o="right" title="Nach hinten">${icon('up').replace('M6 15l6-6 6 6', 'M9 6l6 6-6 6')}</button>
    <button class="ibtn" data-o="dup" title="Duplizieren">${icon('dup')}</button><button class="ibtn" data-o="blank" title="Leere Seite dahinter">${icon('blank')}</button><button class="ibtn" data-o="extract" title="Als eigene PDF speichern">${icon('extract')}</button><button class="ibtn" data-o="del" title="Löschen">${icon('trash')}</button>
    <button class="btn primary" data-o="close">Fertig</button></header><div class="orggrid"></div>`;
  document.body.appendChild(el); org.el = el;
  document.addEventListener('keydown', orgKey, true);
  orgRender();
  el.addEventListener('click', orgClick);
  // Ziehen zum Umsortieren (Maus und Finger)
  let dragId = null, ghost = null, over = null;
  el.addEventListener('pointerdown', e => {
    const t = e.target.closest('.orgt'); if (!t || e.button > 0) return;
    const start = { x: e.clientX, y: e.clientY, id: t.dataset.id, timer: 0, moved: false };
    const begin = () => { dragId = start.id; t.classList.add('drag'); ghost = t.cloneNode(true); ghost.className = 'orgt ghost'; ghost.style.width = t.offsetWidth + 'px'; document.body.appendChild(ghost); };
    if (e.pointerType !== 'mouse') start.timer = setTimeout(begin, 350);
    const move = ev => {
      const d = Math.hypot(ev.clientX - start.x, ev.clientY - start.y);
      if (!dragId && e.pointerType === 'mouse' && d > 6) begin();
      if (!dragId) { if (d > 10) clearTimeout(start.timer); return; }
      ev.preventDefault(); start.moved = true;
      ghost.style.left = ev.clientX - ghost.offsetWidth / 2 + 'px'; ghost.style.top = ev.clientY - 40 + 'px';
      const h = document.elementFromPoint(ev.clientX, ev.clientY), ot = h && h.closest('.orgt:not(.ghost)');
      $$('.orgt.before,.orgt.after', el).forEach(x => x.classList.remove('before', 'after'));
      over = null;
      if (ot && ot.dataset.id !== dragId) { const r = ot.getBoundingClientRect(), after = ev.clientX > r.left + r.width / 2; ot.classList.add(after ? 'after' : 'before'); over = { id: ot.dataset.id, after }; }
    };
    const up = () => {
      clearTimeout(start.timer); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true);
      if (!dragId) return;
      if (ghost) ghost.remove(); ghost = null;
      const ids = org.sel.has(dragId) ? S.pages.filter(p => org.sel.has(p.id)).map(p => p.id) : [dragId];
      if (over && !ids.includes(over.id)) orgMove(ids, over.id, over.after);
      dragId = null; over = null; orgRender();
      el.dataset.noclick = '1'; setTimeout(() => { delete el.dataset.noclick; }, 50);
    };
    addEventListener('pointermove', move, { capture: true, passive: false }); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  });
}
function orgKey(e) {
  if (!org.el) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); organizer(false); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && !e.target.closest('input')) { e.preventDefault(); e.stopPropagation(); orgAct('del'); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); e.stopPropagation(); orgAct('all'); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.stopPropagation(); (e.shiftKey ? redo() : undo()).then(() => orgRender()); }
}
function orgMove(ids, targetId, after) {
  pushHist();
  const moving = S.pages.filter(p => ids.includes(p.id)), rest = S.pages.filter(p => !ids.includes(p.id));
  let at = rest.findIndex(p => p.id === targetId); if (at < 0) return; if (after) at++;
  rest.splice(at, 0, ...moving); S.pages = rest; S.cur = S.pages.indexOf(moving[0]); markDirty();
}
const orgThumbs = new Map();
function orgRender() {
  const g = $('.orggrid', org.el); if (!g) return;
  const sz = innerWidth < 600 ? 110 : 150;
  g.innerHTML = S.pages.map((p, i) => { const [W, H] = dims(p); return `<div class="orgt${org.sel.has(p.id) ? ' on' : ''}" data-id="${p.id}"><div class="orgc" style="aspect-ratio:${W}/${H};width:${sz}px"><canvas></canvas><svg viewBox="0 0 ${W} ${H}">${p.annots.map(annotSVG).join('')}</svg></div><span>${i + 1}</span></div>`; }).join('');
  $('#orgInfo', org.el).textContent = `${S.pages.length} Seiten${org.sel.size ? ' · ' + org.sel.size + ' ausgewählt' : ''} · Ziehen zum Sortieren`;
  const io = new IntersectionObserver(ents => ents.forEach(en => { if (!en.isIntersecting) return; io.unobserve(en.target); orgPaint(en.target); }), { root: g, rootMargin: '300px' });
  $$('.orgt', g).forEach(t => io.observe(t));
}
async function orgPaint(t) {
  const p = pageById(t.dataset.id); if (!p) return;
  const cv = $('canvas', t), w = $('.orgc', t).clientWidth, key = pkey(p) + '|' + rotOf(p) + '|' + w;
  const hit = orgThumbs.get(p.id);
  if (hit && hit.key === key) { cv.width = hit.c.width; cv.height = hit.c.height; cv.getContext('2d').drawImage(hit.c, 0, 0); return; }
  try {
    await ensureDerived(p);
    const pr = proxyOf(p), base = pr.getViewport({ scale: 1, rotation: rotOf(p) }), vp = pr.getViewport({ scale: w * Math.min(2, devicePixelRatio || 1) / base.width, rotation: rotOf(p) });
    cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    await pr.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0);
    orgThumbs.set(p.id, { key, c }); if (orgThumbs.size > 120) orgThumbs.delete(orgThumbs.keys().next().value);
  } catch (e) { /* Vorschau egal */ }
}
function orgClick(e) {
  if (org.el.dataset.noclick) return;
  const b = e.target.closest('[data-o]'); if (b) { orgAct(b.dataset.o); return; }
  const t = e.target.closest('.orgt'); if (!t) return;
  const id = t.dataset.id;
  if (e.shiftKey && org.last) { const a = S.pages.findIndex(p => p.id === org.last), z = S.pages.findIndex(p => p.id === id); S.pages.slice(Math.min(a, z), Math.max(a, z) + 1).forEach(p => org.sel.add(p.id)); }
  else if (e.ctrlKey || e.metaKey || COARSE || org.sel.size > 1 && !e.detail) { if (org.sel.has(id)) org.sel.delete(id); else org.sel.add(id); }
  else if (e.detail >= 2) { S.cur = S.pages.findIndex(p => p.id === id); organizer(false); return; }
  else org.sel = new Set([id]);
  org.last = id;
  $$('.orgt', org.el).forEach(x => x.classList.toggle('on', org.sel.has(x.dataset.id)));
  $('#orgInfo', org.el).textContent = `${S.pages.length} Seiten${org.sel.size ? ' · ' + org.sel.size + ' ausgewählt' : ''}${COARSE ? ' · lange drücken und ziehen zum Sortieren' : ' · Doppelklick öffnet die Seite'}`;
}
async function orgAct(k) {
  const sel = S.pages.filter(p => org.sel.has(p.id));
  if (k === 'close') { if (sel.length) S.cur = S.pages.indexOf(sel[0]); organizer(false); return; }
  if (k === 'all') { org.sel = org.sel.size === S.pages.length ? new Set() : new Set(S.pages.map(p => p.id)); orgRender(); return; }
  if (!sel.length) { toast('Erst Seiten antippen'); return; }
  if (k === 'rotl' || k === 'rotr') { const d = k === 'rotl' ? -90 : 90; pushHist(); for (const p of sel) { const [W, H] = dims(p); p.annots = p.annots.map(a => rotAnnot(a, W, H, d)); p.rot = (p.rot + d + 360) % 360; } markDirty(); }
  else if (k === 'del') { if (sel.length >= S.pages.length) { toast('Mindestens eine Seite muss bleiben.'); return; } pushHist(); S.pages = S.pages.filter(p => !org.sel.has(p.id)); org.sel.clear(); S.cur = clamp(S.cur, 0, S.pages.length - 1); markDirty(); toast(sel.length === 1 ? 'Seite gelöscht' : `${sel.length} Seiten gelöscht`); }
  else if (k === 'dup') { pushHist(); const last = S.pages.indexOf(sel[sel.length - 1]); const copies = sel.map(p => { const c = clone(p); c.id = uid('p'); c.annots = c.annots.map(a => ({ ...a, id: uid() })); return c; }); S.pages.splice(last + 1, 0, ...copies); org.sel = new Set(copies.map(c => c.id)); markDirty(); }
  else if (k === 'left' || k === 'right') {
    const idx = S.pages.indexOf(sel[0]), end = S.pages.indexOf(sel[sel.length - 1]);
    if (k === 'left' && idx > 0) orgMove(sel.map(p => p.id), S.pages[idx - 1].id, false);
    else if (k === 'right' && end < S.pages.length - 1) orgMove(sel.map(p => p.id), S.pages[end + 1].id, true);
  }
  else if (k === 'blank') {
    const p0 = sel[sel.length - 1], [W, H] = dims(p0);
    S.cur = S.pages.indexOf(p0);
    await insertPaper('blank', [W, H], 1);
    org.sel = new Set([S.pages[S.cur + 1] ? S.pages[S.cur + 1].id : p0.id]);
  }
  else if (k === 'extract') { S.selPages = new Set(sel.map(p => p.id)); if (sel.length === 1) S.cur = S.pages.indexOf(sel[0]); await extractPages(); S.selPages.clear(); return; }
  orgRender();
}

/* ---------- Vergleichen ---------- */
async function compareDialog() {
  if (!window.WBCompare) { toast('Vergleichen ist hier nicht verfügbar.'); return; }
  commitEdit();
  const first = S.sources.get(S.pages[0] && S.pages[0].src);
  const opts = [['orig', 'Mit dem Original (vor meinen Änderungen)'], ['file', 'Mit einer PDF vom Gerät …']];
  if (window.WBCloud && WBCloud.anyEnabled()) opts.push(['cloud', 'Mit einer PDF aus der Cloud …']);
  if (LIB && window.WBDrive && window.WBDrive.pdfOf) opts.push(['lib', 'Mit einem Dokument aus der Bibliothek …']);
  dialog('Vergleichen', `<p class="note" style="margin:0">Zeigt beide Fassungen nebeneinander. Entfernter Text ist rot, neuer grün markiert, mit Liste aller Änderungen.</p>
    <div class="radios">${opts.map(([k, l], i) => `<label class="chkrow"><input type="radio" name="cmpw" value="${k}" ${i === (S.dirty || hasAnyCE() ? 0 : 1) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <label class="fld" id="cmpLibW" hidden><span>Dokument</span><select class="field" id="cmpLib"></select></label>`, 'Vergleichen', b => {
    const w = $('[name=cmpw]:checked', b).value;
    if (w === 'file') { closeDlg(); const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,.pdf'; inp.onchange = async () => { const f = inp.files[0]; if (f) runCompare({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }, true); }; inp.click(); return false; }
    closeDlg();
    (async () => {
      if (w === 'orig') { if (!first) return; runCompare({ name: 'Original', bytes: first.bytes }, true, S.pages.filter(p => p.src === first.id)); }
      else if (w === 'cloud') { const f = await WBCloud.pick({ mode: 'open', accept: ['pdf'] }); if (f && f[0]) runCompare({ name: f[0].name, bytes: f[0].bytes }, true); }
      else if (w === 'lib') { const id = $('#cmpLib', b).value, it = await LIB.get(id); busy(true, 'Dokument wird geladen …'); try { const bytes = await window.WBDrive.pdfOf(it); busy(false); runCompare({ name: it.name, bytes }, true); } catch (e) { busy(false); toast('Laden fehlgeschlagen: ' + (e.message || e)); } }
    })();
    return false;
  });
  const b = $('#dlgBody');
  if (LIB && opts.some(o => o[0] === 'lib')) {
    const items = (await LIB.all()).filter(i => i.kind === 'doc' && !i.trashed && !i.deleted && (!S.lib || i.id !== S.lib.id)).sort((x, y) => (y.updated || 0) - (x.updated || 0));
    $('#cmpLib', b).innerHTML = items.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  }
  b.onchange = () => { $('#cmpLibW', b).hidden = $('[name=cmpw]:checked', b).value !== 'lib'; };
}
const hasAnyCE = () => S.pages.some(p => hasCE(p) || p.annots.length);
/* other = ältere/andere Fassung (links), aktuelles Dokument rechts */
async function runCompare(other, mineRight, pages = S.pages) {
  busy(true, 'Vergleich wird vorbereitet …');
  try {
    const mine = await buildPdf(pages);
    busy(false);
    await WBCompare.open(mineRight ? { a: other, b: { name: S.docName.replace(/\.pdf$/i, '') + ' (aktuell)', bytes: mine } } : { a: { name: S.docName, bytes: mine }, b: other });
  } catch (e) { console.error(e); busy(false); toast('Vergleichen fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- Cloud: öffnen und speichern ---------- */
async function cloudOpen() {
  if (!window.WBCloud) return;
  const f = await WBCloud.pick({ mode: 'open', accept: ['pdf', 'werkbank'] });
  if (!f || !f[0]) return;
  await openFiles([new File([f[0].bytes], f[0].name, { type: /\.pdf$/i.test(f[0].name) ? 'application/pdf' : 'application/octet-stream' })], 'replace');
}
async function cloudSaveDoc() {
  if (!window.WBCloud) return;
  if (!WBCloud.anyEnabled()) { if (LIB) { if (await ask('Noch kein Cloud-Dienst verbunden', 'Dropbox, iCloud Drive oder Nextcloud verbindest du in der Bibliothek unten links unter „Cloud-Dienste“.', 'Zur Bibliothek', 'Abbrechen', false)) goLibrary(); } else toast('Noch kein Cloud-Dienst verbunden.'); return; }
  commitEdit();
  const r = await WBCloud.pick({ mode: 'save', name: baseName() + '.pdf', ext: '.pdf', make: () => buildPdf(S.pages) });
  if (r) toast(`In ${r.label} gespeichert: ${r.path.join(' › ')}`);
}

/* ---------- Alle Werkzeuge (Übersicht wie in Acrobat) ---------- */
const HUB = [
  ['Bearbeiten', [['objects', 'Inhalte bearbeiten', 'Texte, Bilder und Flächen der PDF verschieben, löschen, ändern', 'objects', 'tool'], ['edittext', 'Text ändern', 'Vorhandenen Text direkt umschreiben', 'edittext', 'tool'], ['redact', 'Schwärzen', 'Bereich schwärzen, Text wird gelöscht', 'redact', 'tool'], ['redactsearch', 'Suchen und schwärzen', 'Namen, E-Mails, IBANs im ganzen Dokument', 'redact'], ['wm', 'Wasserzeichen', 'Text quer über die Seiten', 'stamp'], ['pn', 'Seitenzahlen', 'Nummerieren in vielen Formaten', 'list']]],
  ['Einfügen', [['field', 'Formularfeld', 'Textfeld, Kästchen, Auswahl, Unterschrift', 'field'], ['detectfields', 'Formular erkennen', 'Linien und Kästchen werden zu Feldern', 'field'], ['table', 'Tabelle', 'Aus Excel einfügen oder eintippen', 'grid'], ['calc', 'Rechner und Live-Graphen', 'Formeln, Funktionen, Statistik', 'calc'], ['qr', 'QR-Code', 'Link oder Text als QR-Code', 'qr'], ['photos', 'Fotos oder Scans', 'Bilder als neue Seiten', 'image']]],
  ['Seiten', [['organize', 'Seitenübersicht', 'Alle Seiten sortieren, drehen, löschen', 'grid'], ['blank', 'Neue Seite / Notizpapier', 'Leer, liniert, kariert, punktiert', 'blank'], ['merge', 'PDF anhängen', 'Weitere PDF ans Ende', 'add'], ['extract', 'Seiten extrahieren', 'Auswahl als eigene PDF', 'extract']]],
  ['Lernen und Uni', [['record', 'Vorlesung aufnehmen', 'Ton mit deinen Notizen verknüpft', 'mic'], ['slides', 'Folien koppeln', 'Folien neben der Mitschrift, blättern gemeinsam', 'split'], ['learn', 'Lernkarten und Quiz', 'Aus Markierungen oder mit KI', 'cards'], ['tasks', 'Aufgaben', 'Aus Kommentaren, mit Fristen', 'tasks'], ['searchlib', 'In allen Dokumenten suchen', 'Ein Begriff, alle Skripte', 'search'], ['split', 'Zweites Dokument daneben', 'Skript neben Übungsblatt', 'split'], ['hw2text', 'Handschrift in Text', 'Geschriebenes wird tippbar', 'text'], ['cite', 'Zitieren', 'Quelle mit Seitenzahl, BibTeX', 'quote'], ['exam', 'Probeklausur', 'KI stellt und korrigiert', 'exam'], ['mindmap', 'Mindmap', 'Kapitel und Markierungen', 'mindmap'], ['studystats', 'Lernstatistik', 'Zeit, Serie, Pomodoro', 'chart'], ['formula', 'Formel als LaTeX', 'Für Word, Notion, LaTeX', 'sigma'], ['transcript', 'Transkript', 'Vorlesung als Text, durchsuchbar', 'mic'], ['asklib', 'Bibliothek fragen', 'KI-Antworten aus allen Skripten', 'spark'], ['cardsx', 'Anki und Lerngruppe', 'Karten austauschen', 'cards']]],
  ['Büro', [['template', 'Neu aus Vorlage', 'Rechnung, Angebot, Planer', 'template'], ['sign', 'Digital signieren', 'Mit Zertifikat, prüfbar', 'sig'], ['verifysig', 'Signaturen prüfen', 'Wer, wann, unverändert?', 'check'], ['convert', 'Umwandeln', 'Word, Excel, Bilder, Text', 'convert'], ['autotoc', 'Inhaltsverzeichnis', 'Aus Überschriften, als Lesezeichen', 'toc'], ['headfoot', 'Kopf- und Fußzeilen', 'Titel, Datum, Seitenzahlen', 'hf'], ['einvoice', 'E-Rechnung ansehen', 'ZUGFeRD und XRechnung lesen', 'xml'], ['receipts', 'Belege scannen', 'Kassenbons erfassen, CSV', 'receipt'], ['mailmerge', 'Serienbrief', 'Platzhalter plus Tabelle', 'mail'], ['batch', 'Stapelverarbeitung', 'Viele PDFs auf einmal', 'layers'], ['pdfa', 'PDF/A speichern', 'Archivformat für Behörden', 'archive'], ['a11y', 'Barrierefreiheit', 'Prüfen und verbessern', 'access'], ['contract', 'Vertrag auswerten', 'Fristen, Kosten, Klauseln', 'sig'], ['ledger', 'Rechnungen und Mahnungen', 'Offene Posten, EÜR', 'receipt']]],
  ['Werkzeuge', [['ocr', 'Texterkennung (OCR)', 'Scans durchsuchbar machen', 'scan'], ['compress', 'PDF verkleinern', 'Fotos und Scans komprimieren', 'compress'], ['compare', 'Vergleichen', 'Zwei Fassungen Wort für Wort', 'compare'], ['stats', 'Dokument-Statistik', 'Wörter, Lesezeit, Elemente', 'list'], ['dictate', 'Diktieren', 'Sprache in ein Textfeld', 'comment'], ['speak', 'Vorlesen', 'Ab dieser Seite vorlesen', 'book']]],
  ['Speichern und teilen', [['cloudsave', 'In der Cloud speichern', 'Dropbox, iCloud, Nextcloud, Ordner', 'cloud'], ['cloudopen', 'Aus der Cloud öffnen', 'PDF aus deinem Cloud-Speicher', 'cloud'], ['collab', 'Gemeinsam bearbeiten', 'Link für Live-Zusammenarbeit', 'users'], ['werkbank', 'Werkbank-Datei', 'Bearbeitbar weitergeben (.werkbank)', 'save'], ['secure', 'Mit Passwort', 'AES-256 verschlüsselt speichern', 'lock'], ['marks', 'Kommentare als Text', 'Alle Markierungen mit Seitenzahl', 'note']]],
];
function toolsHub() {
  commitEdit(); closeMenu();
  const can = k => { const m = $(`#menu [data-act="${k}"]`); if (!m) return true; const h = m.closest('[hidden]'); return !(m.hidden || (h && h.id !== 'menu')); };
  dialog('Alle Werkzeuge', `<input class="field" id="hubQ" type="search" placeholder="Werkzeug suchen …" autocomplete="off" style="height:36px">
    <div class="hub">${HUB.map(([g, list]) => `<section><h4>${g}</h4><div class="hubg">${list.filter(([k, , , , kind]) => kind === 'tool' ? !!$(`[data-tool="${k}"]`) || TOOL_NAMES[k] : (ACTS_REF[k] || k === 'organize') && can(k)).map(([k, l, d, ic, kind]) => `<button type="button" class="hubt" data-h="${k}" data-kind="${kind || ''}" data-s="${esc((l + ' ' + d + ' ' + g).toLowerCase())}"><span class="hi">${icon(ic)}</span><span><b>${l}</b><small>${d}</small></span></button>`).join('')}</div></section>`).join('')}</div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true;
  const b = $('#dlgBody'); $('#dlg .card').classList.add('wide');
  const q = $('#hubQ', b); if (!COARSE) setTimeout(() => q.focus(), 40);
  q.oninput = () => { const s = q.value.trim().toLowerCase(); $$('.hubt', b).forEach(t => { t.hidden = !!s && !t.dataset.s.includes(s); }); $$('.hub section', b).forEach(sec => { sec.hidden = !$$('.hubt', sec).some(t => !t.hidden); }); };
  q.onkeydown = e => { if (e.key === 'Enter') { const t = $$('.hubt', b).find(x => !x.hidden); if (t) t.click(); } };
  b.onclick = e => {
    const t = e.target.closest('[data-h]'); if (!t) return;
    closeDlg(); $('#dlg .card').classList.remove('wide');
    if (t.dataset.kind === 'tool') setTool(t.dataset.h); else ACTS_REF[t.dataset.h]();
  };
  $('#dlgOk').addEventListener('click', () => $('#dlg .card').classList.remove('wide'), { once: true });
}
let ACTS_REF = {};

/* ===================== Version 1.8 ===================== */
const DAYMS = 864e5;
const fmtDur = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const allAnnots = () => S.pages.flatMap((p, i) => p.annots.map(a => ({ p, i, a })));
const findAnnot = aid => { for (const p of S.pages) { const a = p.annots.find(x => x.id === aid); if (a) return { p, a }; } return null; };
function gotoAnnot(aid) { const f = findAnnot(aid); if (!f) return; scrollToPage(S.pages.indexOf(f.p)); setTimeout(() => select(f.p.id, f.a.id), 120); }

/* ---------- 1. Vorlesung aufnehmen: Ton mit Notizen verknüpft (wie Notability) ---------- */
const REC = { mr: null, stream: null, id: null, t0: 0, paused: 0, pauseAt: 0, chunks: [], known: null, mime: '', bar: null, timer: 0 };
const recOk = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
const recNow = () => (REC.mr ? (REC.pauseAt || performance.now()) - REC.t0 - REC.paused : 0);
const savedAud = new Set();
async function recStart() {
  if (REC.mr) return;
  if (!recOk()) { toast('Aufnehmen wird von diesem Browser nicht unterstützt.'); return; }
  if (S.sample) { toast('Bitte zuerst ein eigenes Dokument öffnen oder anlegen.'); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { toast(e && e.name === 'NotAllowedError' ? 'Kein Zugriff aufs Mikrofon. Bitte in den Einstellungen des Browsers bzw. des Systems erlauben.' : 'Kein Mikrofon gefunden.'); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  const mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 40000 } : {});
  REC.lec = window.WBUni ? WBUni.now() : null; // laufende Vorlesung aus dem Stundenplan
  Object.assign(REC, { mr, stream, id: uid('r'), t0: performance.now(), paused: 0, pauseAt: 0, chunks: [], mime: mr.mimeType || mime || 'audio/webm', known: new Set(allAnnots().map(x => x.a.id)) });
  mr.ondataavailable = e => { if (e.data && e.data.size) REC.chunks.push(e.data); };
  mr.onstop = recFinish;
  mr.start(1000);
  if (S.player) closePlayer();
  recBar(); txLiveStart(); if (S2.link) slidesCue();
  $('#btnRec') && $('#btnRec').setAttribute('aria-pressed', 'true');
  toast('Aufnahme läuft · alles, was du jetzt schreibst, wird mit der Stelle in der Aufnahme verknüpft');
}
function recBar() {
  if (REC.bar) REC.bar.remove();
  const b = document.createElement('div'); b.className = 'recbar';
  b.innerHTML = `<span class="dot rec"></span><b class="rt">0:00</b><span class="rtx" aria-live="off"></span><button class="btn" data-r="pause">Pause</button><button class="btn primary" data-r="stop">Beenden</button>`;
  document.body.appendChild(b); REC.bar = b;
  b.addEventListener('click', e => { const k = e.target.closest('[data-r]'); if (!k) return; if (k.dataset.r === 'stop') recStop(); else recPause(); });
  clearInterval(REC.timer); REC.timer = setInterval(() => { const t = $('.rt', b); if (t) t.textContent = fmtDur(recNow()); }, 500);
}
function recPause() {
  if (!REC.mr) return;
  const btn = $('[data-r=pause]', REC.bar);
  if (REC.mr.state === 'recording') { REC.mr.pause(); REC.pauseAt = performance.now(); btn.textContent = 'Weiter'; REC.bar.classList.add('paused'); if (TX.sr) try { TX.sr.stop(); } catch (e) { /* egal */ } }
  else { REC.paused += performance.now() - REC.pauseAt; REC.pauseAt = 0; REC.mr.resume(); btn.textContent = 'Pause'; REC.bar.classList.remove('paused'); if (TX.sr && TX.on) try { TX.sr.start(); } catch (e) { /* läuft */ } }
}
function recStop() { if (!REC.mr) return; recStamp(); REC.dur = recNow(); REC.mr.stop(); REC.stream.getTracks().forEach(t => t.stop()); }
function recFinish() {
  clearInterval(REC.timer);
  const blob = new Blob(REC.chunks, { type: REC.mime }), id = REC.id, n = (S.recs || []).length + 1;
  S.recs = S.recs || [];
  const lec = REC.lec; REC.lec = null;
  S.recs.push({ id, name: `${lec ? lec.ev.title : 'Aufnahme ' + n} · ${new Date().toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`, mime: REC.mime, dur: Math.round(REC.dur || 0), at: Date.now() });
  S.audio.set(id, blob); txLiveStop(id);
  if (REC.bar) REC.bar.remove();
  Object.assign(REC, { mr: null, stream: null, bar: null, chunks: [], known: null });
  $('#btnRec') && $('#btnRec').setAttribute('aria-pressed', 'false');
  markDirty(); persistAudio();
  const linked = allAnnots().filter(x => x.a.rec === id).length;
  toast(`Aufnahme gespeichert (${fmtDur(S.recs[S.recs.length - 1].dur)}) · ${linked} ${linked === 1 ? 'Notiz' : 'Notizen'} verknüpft`);
  // Dokument liegt noch lose in der Bibliothek: in den Ordner des Moduls legen
  if (lec && lec.mod && lec.mod.folder && S.lib && LIB) LIB.all().then(all => { const it = all.find(i => i.id === S.lib.id); if (it && !it.folder) return LIB.move([it.id], lec.mod.folder).then(() => toast(`Im Ordner „${lec.mod.name}“ abgelegt`)); }).catch(() => {});
}
/* neue Elemente bekommen die Stelle in der Aufnahme (wird bei jeder Änderung aufgerufen) */
function recStamp() {
  if (!REC.mr || !REC.known) return;
  const t = Math.round(recNow());
  for (const p of S.pages) for (const a of p.annots) if (!REC.known.has(a.id)) { REC.known.add(a.id); if (!a.rec && !a.pn && !a.hf) { a.rec = REC.id; a.rt = t; } }
}
async function audioOf(id) {
  if (S.audio.has(id)) return S.audio.get(id);
  let r = null;
  try { if (S.lib && LIB) r = await LIB.getBlob(`aud:${S.lib.id}:${id}`); } catch (e) { /* weiter */ }
  if (!r) try { r = await idbGet('aud:' + id); } catch (e) { /* weiter */ }
  if (!r && S.lib && window.WBSync && WBSync.fetchDoc) { /* Aufnahme kommt mit dem nächsten Abgleich */ }
  if (r && r.blob) { S.audio.set(id, r.blob); return r.blob; }
  return null;
}
async function persistAudio() {
  for (const r of S.recs || []) {
    const blob = S.audio.get(r.id); if (!blob || savedAud.has(r.id)) continue;
    try {
      if (S.lib && LIB) await LIB.putBlob(`aud:${S.lib.id}:${r.id}`, { blob, mime: r.mime });
      else await idbSet('aud:' + r.id, { blob, mime: r.mime });
      savedAud.add(r.id);
    } catch (e) { console.warn('Aufnahme sichern', e); }
  }
}
/* Abspielen: Notizen erscheinen in der Reihenfolge, in der sie geschrieben wurden */
async function openPlayer(rid, at) {
  const r = (S.recs || []).find(x => x.id === rid) || (S.recs || [])[0];
  if (!r) { toast('Noch keine Aufnahme. Über ⋯ › Werkzeuge › Vorlesung aufnehmen starten.'); return; }
  const blob = await audioOf(r.id);
  if (!blob) { toast('Die Aufnahme ist auf diesem Gerät noch nicht vorhanden (wird mit dem Sync geladen).'); return; }
  if (S.player && S.player.rid === r.id) { if (at != null) { S.player.au.currentTime = at / 1000; S.player.au.play(); } return; }
  closePlayer();
  const au = new Audio(URL.createObjectURL(blob)); au.preload = 'auto';
  const bar = document.createElement('div'); bar.className = 'playbar';
  bar.innerHTML = `<button class="ibtn" data-p="back" title="15 s zurück">−15</button><button class="ibtn pbig" data-p="play" title="Abspielen (Leertaste)">${icon('play')}</button><button class="ibtn" data-p="fwd" title="15 s vor">+15</button>
    <span class="pt">0:00</span><input type="range" min="0" max="${Math.max(1, Math.round(r.dur / 1000))}" value="0" step="0.1" aria-label="Position"><span class="pt pd">${fmtDur(r.dur)}</span>
    <button class="btn" data-p="speed" title="Geschwindigkeit">1×</button>${S.recs.length > 1 ? `<select class="field" data-p="pick">${S.recs.map(x => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>` : `<span class="pn" title="${esc(r.name)}">${esc(r.name)}</span>`}
    <button class="btn" data-p="tx" title="Transkript anzeigen">Text</button><button class="ibtn" data-p="dl" title="Aufnahme speichern">${icon('save')}</button><button class="ibtn" data-p="del" title="Aufnahme löschen">${icon('trash')}</button><button class="ibtn" data-p="close" title="Schließen">✕</button>`;
  document.body.appendChild(bar);
  S.player = { rid: r.id, au, bar, t: 0, raf: 0 };
  const range = $('input[type=range]', bar);
  const tick = () => {
    const t = au.currentTime * 1000, prev = S.player.t;
    $('.pt', bar).textContent = fmtDur(t); if (!range.matches(':active')) range.value = au.currentTime;
    slidesAtTime(r.id, t);
    if (Math.abs(t - prev) > 1) {
      const lo = Math.min(t, prev), hi = Math.max(t, prev);
      S.player.t = t;
      for (const p of S.pages) if (p.annots.some(a => a.rec === r.id && a.rt > lo && a.rt <= hi)) drawAnnots(p);
    }
    if (!au.paused) S.player.raf = requestAnimationFrame(tick);
  };
  au.onplay = () => { $('[data-p=play]', bar).innerHTML = icon('pause'); tick(); };
  au.onpause = () => { $('[data-p=play]', bar).innerHTML = icon('play'); cancelAnimationFrame(S.player.raf); };
  au.onended = au.onpause;
  au.onseeked = tick; au.ontimeupdate = () => { if (au.paused) tick(); };
  au.onloadedmetadata = () => { if (isFinite(au.duration)) { range.max = au.duration; $('.pd', bar).textContent = fmtDur(au.duration * 1000); } };
  range.oninput = () => { au.currentTime = +range.value; };
  // Zu Beginn alles „zukünftig“: nur Notizen bis zur aktuellen Stelle sind voll sichtbar
  S.player.t = at != null ? at : 0; S.pages.forEach(p => { if (p.annots.some(a => a.rec === r.id)) drawAnnots(p); });
  bar.addEventListener('click', async e => {
    const b = e.target.closest('[data-p]'); if (!b || b.tagName === 'SELECT') return;
    const k = b.dataset.p;
    if (k === 'play') au.paused ? au.play() : au.pause();
    else if (k === 'back') au.currentTime = Math.max(0, au.currentTime - 15);
    else if (k === 'fwd') au.currentTime = Math.min(au.duration || 1e9, au.currentTime + 15);
    else if (k === 'speed') { const sp = [1, 1.25, 1.5, 2, 0.75], i = (sp.indexOf(au.playbackRate) + 1) % sp.length; au.playbackRate = sp[i]; b.textContent = String(sp[i]).replace('.', ',') + '×'; }
    else if (k === 'dl') { const ext = /mp4/.test(r.mime) ? 'm4a' : /ogg/.test(r.mime) ? 'ogg' : 'webm'; await saveBytes(blob, `${baseName()} – ${r.name.replace(/[\\/:*?"<>|·]/g, '-')}.${ext}`); }
    else if (k === 'del') {
      if (!await ask('Aufnahme löschen?', `„${r.name}“ wird entfernt. Die Notizen bleiben, nur die Verknüpfung zur Aufnahme geht verloren.`, 'Löschen')) return;
      closePlayer(); S.recs = S.recs.filter(x => x.id !== r.id); S.audio.delete(r.id);
      for (const { a } of allAnnots()) if (a.rec === r.id) { delete a.rec; delete a.rt; }
      try { if (S.lib && LIB) await LIB.delBlob(`aud:${S.lib.id}:${r.id}`); else await idbDel('aud:' + r.id); } catch (er) { /* egal */ }
      markDirty(); S.pages.forEach(drawAnnots); toast('Aufnahme gelöscht');
    }
    else if (k === 'close') closePlayer();
    else if (k === 'tx') transcriptDialog(r.id);
  });
  $('[data-p=pick]', bar) && ($('[data-p=pick]', bar).onchange = e => openPlayer(e.target.value));
  if (at != null) { au.currentTime = at / 1000; }
  au.play().catch(() => {});
}
function closePlayer() {
  if (!S.player) return;
  const { au, bar, rid } = S.player;
  au.pause(); URL.revokeObjectURL(au.src); bar.remove(); cancelAnimationFrame(S.player.raf);
  S.player = null;
  S.pages.forEach(p => { if (p.annots.some(a => a.rec === rid)) drawAnnots(p); });
}
const playFuture = a => !!(S.player && a.rec === S.player.rid && a.rt > S.player.t);
function recordingsDialog() {
  const list = S.recs || [];
  if (!list.length) { dialog('Aufnahmen', `<p class="note" style="margin:0">Noch keine Aufnahme in diesem Dokument. Starte eine mit dem Mikrofon oben oder über ⋯ › Werkzeuge › <b>Vorlesung aufnehmen</b>. Alles, was du währenddessen schreibst, markierst oder zeichnest, wird mit der Stelle in der Aufnahme verknüpft: später auf eine Notiz tippen, und die Aufnahme springt genau dorthin.</p>`, 'Aufnahme starten', () => { recStart(); }); return; }
  dialog('Aufnahmen', `<div class="verlist">${list.map(r => `<div class="ver"><span><b>${esc(r.name)}</b><br><small class="note">${fmtDur(r.dur)} · ${allAnnots().filter(x => x.a.rec === r.id).length} verknüpfte Notizen</small></span><button class="btn" data-play="${r.id}">${icon('play')}Abspielen</button></div>`).join('')}</div>`, 'Neue Aufnahme', () => { recStart(); });
  $('#dlgBody').onclick = e => { const b = e.target.closest('[data-play]'); if (b) { closeDlg(); openPlayer(b.dataset.play); } };
}

/* ---------- 2. Lernkarten und Quiz ---------- */
const startDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
const cardsDue = () => (S.cards || []).filter(c => (c.due || 0) <= Date.now());
function srs(c, q) {
  // vereinfachtes SM-2: 1 Nochmal, 2 Schwer, 3 Gut, 4 Leicht
  const n = { ...c, ef: c.ef || 2.5, ivl: c.ivl || 0, reps: c.reps || 0, lapses: c.lapses || 0 };
  if (q === 1) { n.reps = 0; n.ivl = 0; n.lapses++; n.ef = Math.max(1.3, n.ef - 0.2); n.due = Date.now() + 10 * 60000; return n; }
  n.reps++;
  n.ivl = n.reps === 1 ? (q === 4 ? 3 : 1) : n.reps === 2 ? (q === 2 ? 2 : q === 3 ? 3 : 6) : Math.round(n.ivl * n.ef * (q === 2 ? 0.75 : q === 4 ? 1.3 : 1));
  n.ef = Math.max(1.3, n.ef + (q === 2 ? -0.15 : q === 4 ? 0.15 : 0));
  n.due = startDay() + n.ivl * DAYMS + 4 * 3600e3;
  return n;
}
const ivlLabel = (c, q) => { const n = srs(c, q); return q === 1 ? '10 min' : n.ivl === 1 ? '1 Tag' : n.ivl + ' Tage'; };
async function cardsFromMarks() {
  commitEdit();
  const have = new Set((S.cards || []).map(c => c.src));
  const add = [];
  for (const p of S.pages) {
    const marks = p.annots.filter(a => a.t === 'mark' && a.text && a.text.trim().length > 1 && !have.has(a.id));
    if (!marks.length) continue;
    let ps = null; try { await analysisOf(p); ps = pageString(p); } catch (e) { /* ohne Zusammenhang */ }
    // Zeilen ohne Satzzeichen am Ende (Überschriften, Kopfzeilen) beenden einen Satz
    const flat = ps ? ps.s.split('\n').map(l => l.trim()).map((l, k, arr) => (l && k < arr.length - 1 && !/[.,;:!?\-–]$/.test(l) && l.length < 60 ? l + '.' : l)).join(' ').replace(/\s+/g, ' ') : '';
    for (const a of marks) {
      let t = a.text.replace(/\s+/g, ' ').trim();
      // angeschnittene Wörter vervollständigen
      { const i0 = flat.indexOf(t); if (i0 >= 0) { let s1 = i0, e1 = i0 + t.length; while (s1 > 0 && /[\p{L}\p{N}]/u.test(flat[s1 - 1])) s1--; while (e1 < flat.length && /[\p{L}\p{N}]/u.test(flat[e1])) e1++; t = flat.slice(s1, e1); } }
      let front = '', back = t;
      if (a.comment && a.comment.trim()) { front = a.comment.trim(); }
      else {
        const i = flat.indexOf(t);
        if (i >= 0) {
          let s0 = Math.max(flat.lastIndexOf('. ', i), flat.lastIndexOf('? ', i), flat.lastIndexOf('! ', i), flat.lastIndexOf(': ', i));
          s0 = s0 < 0 || i - s0 > 260 ? Math.max(0, i - 120) : s0 + 2;
          let e0 = flat.slice(i + t.length).search(/[.!?](\s|$)/); e0 = e0 < 0 || e0 > 220 ? Math.min(flat.length, i + t.length + 100) : i + t.length + e0 + 1;
          const sent = flat.slice(s0, e0).trim();
          if (sent.length > t.length + 12) front = sent.replace(t, '_____');
        }
        if (!front) front = `Erkläre: ${t.length > 90 ? t.slice(0, 88) + ' …' : t}`;
        if (/^Erkläre/.test(front)) back = t;
      }
      add.push({ id: uid('c'), front, back, pid: p.id, src: a.id, due: Date.now(), created: Date.now() });
    }
  }
  if (!add.length) { toast((S.cards || []).length ? 'Alle Markierungen sind schon Lernkarten.' : 'Keine Textmarkierungen gefunden. Markiere zuerst Text mit dem Textmarker.'); return 0; }
  pushHist(); S.cards = [...(S.cards || []), ...add]; markDirty(); renderLearn();
  toast(`${add.length} Lernkarten aus Markierungen erstellt`);
  return add.length;
}
async function cardsWithAI() {
  if (!AIX || !AIX.info().ready) { toast('Dafür zuerst den KI-Assistenten einrichten (Funken-Symbol oben).'); return; }
  dialog('Lernkarten mit KI', `<p class="note" style="margin:0">Die KI liest den Text und schreibt Fragen mit Antworten. Prüfe die Karten danach kurz.</p>
    <label class="fld"><span>Aus</span><select class="field" id="aiScope"><option value="doc">dem ganzen Dokument</option><option value="page">dieser Seite</option><option value="marks">meinen Markierungen</option></select></label>
    <label class="fld"><span>Anzahl</span><select class="field" id="aiN"><option>8</option><option selected>12</option><option>20</option></select></label>`, 'Erstellen', b => {
    const scope = $('#aiScope', b).value, n = +$('#aiN', b).value; closeDlg();
    (async () => {
      busy(true, 'KI schreibt Lernkarten …');
      try {
        let text = '';
        const pages = scope === 'page' ? [S.pages[S.cur]] : S.pages;
        for (const p of pages) {
          const i = S.pages.indexOf(p);
          if (scope === 'marks') { const m = p.annots.filter(a => a.t === 'mark' && a.text).map(a => a.text.trim()); if (m.length) text += `\n[Seite ${i + 1}]\n` + m.join('\n'); continue; }
          try { await analysisOf(p); const ps = pageString(p); if (ps && ps.s.trim()) text += `\n[Seite ${i + 1}]\n` + ps.s; } catch (e) { /* weiter */ }
          if (text.length > 24000) break;
        }
        if (!text.trim()) throw new Error(scope === 'marks' ? 'Keine Markierungen gefunden.' : 'Kein Text gefunden (bei Scans zuerst die Texterkennung ausführen).');
        const out = await AIX.ask({ instructions: `Du erstellst Lernkarten für Studierende auf Deutsch. Antworte NUR mit einem JSON-Array, ohne Erklärung, ohne Codeblock: [{"q":"Frage","a":"kurze, präzise Antwort","s":Seitenzahl}]. Genau ${n} Karten, je Antwort höchstens 2 Sätze. Nur Inhalte aus dem Text, prüfungsrelevante Begriffe, Definitionen, Zusammenhänge.`, messages: [{ role: 'user', text: text.slice(0, 26000) }], maxTokens: 3000 });
        const json = JSON.parse((out.match(/\[[\s\S]*\]/) || ['[]'])[0]);
        const add = json.filter(x => x && x.q && x.a).map(x => { const pg = S.pages[(+x.s || 1) - 1]; return { id: uid('c'), front: String(x.q).trim(), back: String(x.a).trim(), pid: pg ? pg.id : null, ai: true, due: Date.now(), created: Date.now() }; });
        busy(false);
        if (!add.length) throw new Error('Die KI hat keine Karten geliefert.');
        pushHist(); S.cards = [...(S.cards || []), ...add]; markDirty(); openSide('learn'); toast(`${add.length} Lernkarten von der KI erstellt`);
      } catch (e) { busy(false); toast(e.setup ? 'Bitte zuerst den KI-Assistenten einrichten.' : 'Lernkarten fehlgeschlagen: ' + (e.message || e)); }
    })();
    return false;
  });
}
function cardDialog(c) {
  const isNew = !c;
  dialog(isNew ? 'Lernkarte hinzufügen' : 'Lernkarte', `<label class="fld"><span>Vorderseite (Frage)</span><textarea class="field area" id="cFront" rows="3">${esc(c ? c.front : '')}</textarea></label>
    <label class="fld"><span>Rückseite (Antwort)</span><textarea class="field area" id="cBack" rows="3">${esc(c ? c.back : '')}</textarea></label>
    ${isNew ? '' : `<p class="note" style="margin:0">${c.reps ? `${c.reps}× gewusst · nächste Wiederholung ${new Date(c.due).toLocaleDateString('de-DE')}` : 'Noch nicht gelernt'}</p>`}`, isNew ? 'Hinzufügen' : 'Speichern', b => {
    const front = $('#cFront', b).value.trim(), back = $('#cBack', b).value.trim();
    if (!front || !back) { toast('Bitte beide Seiten ausfüllen.'); return false; }
    pushHist();
    if (isNew) { S.cards = [...(S.cards || []), { id: uid('c'), front, back, pid: S.pages[S.cur] && S.pages[S.cur].id, due: Date.now(), created: Date.now() }]; }
    else Object.assign(c, { front, back });
    markDirty(); renderLearn();
  });
  if (!isNew) { $('#dlgCancel').textContent = 'Löschen'; $('#dlgCancel').onclick = () => { pushHist(); S.cards = S.cards.filter(x => x.id !== c.id); markDirty(); renderLearn(); closeDlg(); }; }
}
function renderLearn() {
  const el = $('#learnPanel'); if (!el) return;
  const cards = S.cards || [], due = cardsDue();
  const pg = c => { const n = c.pid ? pageNo(c.pid) : null; return n ? `<span class="pg">${n}</span>` : ''; };
  el.innerHTML = `<div class="sphead"><span>Lernkarten</span><span>${cards.length ? `${due.length} fällig · ${cards.length}` : ''}</span></div>
    <div class="lacts"><button class="btn primary" data-l="study" ${due.length ? '' : 'disabled'}>${icon('cards')}Lernen${due.length ? ` (${due.length})` : ''}</button><button class="btn" data-l="quiz" ${cards.length >= 4 ? '' : 'disabled'} title="${cards.length >= 4 ? 'Quiz mit Auswahlantworten' : 'Ab 4 Karten'}">Quiz</button></div>
    <div class="lacts"><button class="btn" data-l="marks">${icon('hl')}Aus Markierungen</button>${AIX ? `<button class="btn" data-l="ai">${icon('spark')}Mit KI</button>` : ''}<button class="ibtn" data-l="add" title="Karte hinzufügen">${icon('add')}</button>${window.WBAnki ? `<button class="ibtn" data-l="x" title="Anki und Lerngruppe">${icon('send')}</button>` : ''}</div>` +
    (cards.length ? cards.map(c => `<button class="sitem" data-card="${c.id}"><span class="dot" style="background:${(c.due || 0) <= Date.now() ? 'var(--accent)' : c.reps >= 3 ? '#1f9d55' : '#c9ced8'}"></span><span class="tx">${esc(c.front.length > 110 ? c.front.slice(0, 108) + '…' : c.front)}<small>${(c.due || 0) <= Date.now() ? 'fällig' : 'in ' + Math.max(1, Math.round((c.due - Date.now()) / DAYMS)) + ' Tagen'}${c.ai ? ' · KI' : ''}</small></span>${pg(c)}</button>`).join('')
      : `<p class="sempty">Markiere wichtige Stellen mit dem Textmarker und tippe auf <b>Aus Markierungen</b>: Daraus werden Lückentexte. Ein Kommentar an der Markierung wird zur Frage. Gelernt wird mit Wiederholung im passenden Abstand.</p>`);
}
const cardWeak = c => (c.lapses || 0) >= 2 || ((c.reps || c.lapses) && (c.ef || 2.5) < 2.1);
/* Kapitel zu einer Seite (letztes Lesezeichen davor), für die Auswertung nach Themen */
function chapterName(pid) {
  const n = pid ? S.pages.findIndex(p => p.id === pid) : -1; if (n < 0) return '';
  let best = '', bi = -1;
  const walk = l => l.forEach(b => { const i = S.pages.findIndex(p => p.id === b.pid); if (i >= 0 && i <= n && i >= bi) { bi = i; best = b.title; } walk(b.kids || []); });
  walk(S.bookmarks || []);
  return /^Seite \d+$/.test(best) ? '' : best;
}
/* mode: learn | quiz; pick: due (fällige) | weak (oft falsche) | all */
function studyOverlay(mode = 'learn', which = 'due') {
  const all = S.cards || [];
  let queue = mode === 'learn' && which !== 'due' ? all.filter(c => which === 'all' || cardWeak(c)).sort((a, b) => (a.ef || 2.5) - (b.ef || 2.5)) : mode === 'quiz' ? [...all].sort(() => Math.random() - 0.5).slice(0, 10) : cardsDue().sort((a, b) => (a.due || 0) - (b.due || 0));
  if (!queue.length) { toast(mode === 'quiz' ? 'Für ein Quiz braucht es mindestens 4 Lernkarten.' : 'Heute ist nichts mehr fällig. 🎉'); return; }
  if (mode === 'quiz' && all.length < 4) { toast('Für ein Quiz braucht es mindestens 4 Lernkarten.'); return; }
  const el = document.createElement('div'); el.className = 'study';
  document.body.appendChild(el);
  let i = 0, shown = false, right = 0, again = 0, pick = null;
  const total = queue.length;
  const close = () => { el.remove(); document.removeEventListener('keydown', key, true); renderLearn(); };
  const opts = c => { const others = all.filter(x => x.id !== c.id && x.back !== c.back).sort(() => Math.random() - 0.5).slice(0, 3).map(x => x.back); return [...others, c.back].sort(() => Math.random() - 0.5); };
  let curOpts = null;
  const render = () => {
    if (i >= queue.length) {
      el.innerHTML = `<div class="sbox"><header><b>${mode === 'quiz' ? 'Quiz' : 'Lernen'}</b><span class="grow"></span><button class="ibtn" data-s="close">✕</button></header><div class="sdone"><h2>${mode === 'quiz' ? `${right} von ${total} richtig` : 'Geschafft!'}</h2><p class="note">${mode === 'quiz' ? (right === total ? 'Alles richtig. Stark!' : 'Falsche Antworten kommen gleich wieder in die Wiederholung.') : `${total} Karten wiederholt${again ? `, ${again}× „Nochmal“` : ''}. Die nächsten kommen, wenn sie fällig sind.`}</p><button class="btn primary" data-s="close">Fertig</button></div></div>`;
      return;
    }
    const c = queue[i], n = c.pid ? pageNo(c.pid) : null;
    if (mode === 'quiz' && !curOpts) curOpts = opts(c);
    el.innerHTML = `<div class="sbox"><header><b>${mode === 'quiz' ? 'Quiz' : 'Lernen'}</b><span class="note">${i + 1} / ${queue.length}</span><span class="grow"></span>${n ? `<button class="btn" data-s="page">Seite ${n}</button>` : ''}${queue[i].rec && (S.recs || []).some(x => x.id === queue[i].rec) ? `<button class="btn" data-s="hear" title="Die Stelle in der Aufnahme anhören">${icon('play')}Anhören</button>` : ''}<button class="ibtn" data-s="edit" title="Karte bearbeiten">${icon('edittext')}</button><button class="ibtn" data-s="close" title="Beenden (Esc)">✕</button></header>
      <div class="sprog"><i style="width:${i / queue.length * 100}%"></i></div>
      <div class="scard"><div class="sq">${esc(c.front)}</div>${mode === 'quiz'
        ? `<div class="sopts">${curOpts.map((o, k) => `<button class="sopt${pick != null ? (o === c.back ? ' ok' : k === pick ? ' bad' : '') : ''}" data-o="${k}" ${pick != null ? 'disabled' : ''}><kbd>${k + 1}</kbd>${esc(o)}</button>`).join('')}</div>${pick != null ? '<button class="btn primary snext" data-s="next">Weiter (Leertaste)</button>' : ''}`
        : shown ? `<div class="sa">${esc(c.back)}</div>` : ''}</div>
      ${mode === 'learn' ? (shown ? `<div class="srate">${[[1, 'Nochmal'], [2, 'Schwer'], [3, 'Gut'], [4, 'Leicht']].map(([q, l]) => `<button class="btn${q === 3 ? ' primary' : ''}" data-q="${q}"><b>${l}</b><small>${ivlLabel(c, q)}</small></button>`).join('')}</div>` : `<div class="srate"><button class="btn primary sshow" data-s="show">Antwort zeigen <kbd>Leertaste</kbd></button></div>`) : ''}</div>`;
  };
  const rate = q => {
    const c = queue[i], idx = S.cards.findIndex(x => x.id === c.id);
    if (idx >= 0) { S.cards[idx] = srs(S.cards[idx], q); markDirty(); }
    if (window.WBStats) WBStats.card(q > 1);
    if (q === 1) { again++; queue.push(c); }
    i++; shown = false; render();
  };
  const choose = k => {
    if (pick != null) return;
    const c = queue[i]; pick = k;
    const ok = curOpts[k] === c.back; if (ok) right++;
    const idx = S.cards.findIndex(x => x.id === c.id);
    if (idx >= 0) { S.cards[idx] = ok ? { ...S.cards[idx], quizOk: (S.cards[idx].quizOk || 0) + 1 } : srs(S.cards[idx], 1); markDirty(); }
    if (window.WBStats) WBStats.card(ok);
    render();
  };
  const next = () => { i++; pick = null; curOpts = null; render(); };
  const key = e => {
    if (e.target.closest && e.target.closest('input,textarea')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (i >= queue.length) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(); } return; }
    if (mode === 'learn') {
      if (!shown && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); shown = true; render(); }
      else if (shown && /^[1-4]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); rate(+e.key); }
      else if (shown && e.key === ' ') { e.preventDefault(); e.stopPropagation(); rate(3); }
    } else {
      if (pick == null && /^[1-4]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); choose(+e.key - 1); }
      else if (pick != null && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); next(); }
    }
  };
  document.addEventListener('keydown', key, true);
  el.addEventListener('click', e => {
    if (e.target === el) return;
    const s = e.target.closest('[data-s]'), q = e.target.closest('[data-q]'), o = e.target.closest('[data-o]');
    if (q) { rate(+q.dataset.q); return; }
    if (o) { choose(+o.dataset.o); return; }
    if (!s) { if (mode === 'learn' && !shown && e.target.closest('.scard')) { shown = true; render(); } return; }
    if (s.dataset.s === 'close') close();
    else if (s.dataset.s === 'show') { shown = true; render(); }
    else if (s.dataset.s === 'next') next();
    else if (s.dataset.s === 'page') { const c = queue[i]; close(); scrollToPage(pageNo(c.pid) - 1); if (c.src) setTimeout(() => gotoAnnot(c.src), 150); }
    else if (s.dataset.s === 'edit') { const c = S.cards.find(x => x.id === queue[i].id); if (c) { close(); cardDialog(c); } }
    else if (s.dataset.s === 'hear') { const c = queue[i]; openPlayer(c.rec, c.recT || 0); }
  });
  render();
}

/* ---------- 3. In allen Dokumenten suchen (Bibliothek) ---------- */
function libSearchDialog() {
  if (!LIB || !window.WBSearch) { toast('Die Suche über alle Dokumente gibt es in der Bibliothek.'); return; }
  dialog('In allen Dokumenten suchen', `<input class="field" id="lsQ" type="search" placeholder="Begriff in allen Skripten und Dokumenten …" autocomplete="off" style="height:36px;width:100%">
    <p class="note" id="lsInfo" style="margin:0"></p><div class="lsres" id="lsRes"></div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true; $('#dlg .card').classList.add('wide');
  const b = $('#dlgBody'), q = $('#lsQ', b); setTimeout(() => q.focus(), 40);
  if (S.find && S.find.q) q.value = S.find.q;
  let tok = 0, t = 0;
  const run = async () => {
    const my = ++tok, v = q.value.trim();
    if (v.length < 2) { $('#lsRes', b).innerHTML = ''; $('#lsInfo', b).textContent = 'Mindestens zwei Zeichen.'; return; }
    $('#lsInfo', b).textContent = 'Sucht …';
    const items = (await LIB.all()).filter(i => i.kind === 'doc' && !i.trashed && !i.deleted);
    const res = await WBSearch.search(v, items);
    if (my !== tok) return;
    const pr = WBSearch.progress(), total = res.reduce((n, r) => n + r.total, 0);
    $('#lsInfo', b).textContent = (res.length ? `${total} Treffer in ${res.length} ${res.length === 1 ? 'Dokument' : 'Dokumenten'}` : 'Nichts gefunden.') + (pr.running && pr.total ? ` · Index wird aufgebaut (${pr.done}/${pr.total})` : '');
    $('#lsRes', b).innerHTML = res.slice(0, 30).map(r => `<div class="lsdoc"><b>${esc(r.doc.name)}${S.lib && r.doc.id === S.lib.id ? ' <span class="note">(dieses)</span>' : ''}</b>${r.hits.map(h => `<button class="lshit" data-doc="${r.doc.id}" data-page="${h.n}"><span class="pg">S. ${h.n}</span><span>${esc(h.pre)}<mark>${esc(h.hit)}</mark>${esc(h.post)}</span></button>`).join('')}</div>`).join('');
  };
  q.oninput = () => { clearTimeout(t); t = setTimeout(run, 220); };
  if (q.value) run();
  b.onclick = e => {
    const h = e.target.closest('[data-doc]'); if (!h) return;
    const id = h.dataset.doc, pg = +h.dataset.page, v = q.value.trim();
    closeDlg(); $('#dlg .card').classList.remove('wide');
    if (S.lib && id === S.lib.id) { scrollToPage(pg - 1); $('#findInput').value = v; runFind(v); return; }
    libSave().then(() => { location.href = 'index.html?doc=' + encodeURIComponent(id) + '&page=' + pg + '&q=' + encodeURIComponent(v); });
  };
  WBSearch.schedule && WBSearch.schedule(200);
}

/* ---------- 4. Zweites Dokument daneben ---------- */
const S2 = { el: null, pdf: null, name: '', scale: 1, io: null, w: 0 };
async function splitDialog(coupleNow = false) {
  if (coupleNow && (!LIB || !S.lib)) { toast('Zum Koppeln muss die Mitschrift in der Bibliothek liegen (Menü › Datei).'); return; }
  const opts = coupleNow ? [] : [['file', 'PDF vom Gerät …'], ['self', 'Dieses Dokument (andere Stelle)']];
  if (LIB) opts.push(['lib', 'Aus der Bibliothek …']);
  if (!coupleNow && window.WBCloud && WBCloud.anyEnabled()) opts.push(['cloud', 'Aus der Cloud …']);
  dialog(coupleNow ? 'Folien mit der Mitschrift koppeln' : 'Zweites Dokument daneben', `<p class="note" style="margin:0">${coupleNow ? 'Die Folien stehen neben deiner Mitschrift. Die Werkbank merkt sich, auf welcher Seite du zu welcher Folie geschrieben hast. Beim Blättern folgt die andere Seite, beim Abspielen der Aufnahme blättern die Folien mit.' : 'Öffnet ein zweites PDF rechts neben deinem Dokument, z. B. das Skript neben dem Übungsblatt. Zum Lesen, Blättern und Text kopieren.'}</p>
    <div class="radios">${opts.map(([k, l], i) => `<label class="chkrow"><input type="radio" name="s2" value="${k}" ${k === (LIB ? 'lib' : 'file') ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <label class="fld" id="s2LibW"${LIB ? '' : ' hidden'}><span>Dokument</span><select class="field" id="s2Lib"></select></label>`, 'Öffnen', b => {
    const w = $('[name=s2]:checked', b).value;
    closeDlg();
    (async () => {
      if (w === 'file') { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/pdf,.pdf'; inp.onchange = async () => { const f = inp.files[0]; if (f) splitOpen(new Uint8Array(await f.arrayBuffer()), f.name); }; inp.click(); }
      else if (w === 'self') { busy(true, 'Wird vorbereitet …'); try { const by = await buildPdf(S.pages); busy(false); splitOpen(by, S.docName, S.cur); } catch (e) { busy(false); toast(e.message || String(e)); } }
      else if (w === 'cloud') { const f = await WBCloud.pick({ mode: 'open', accept: ['pdf'] }); if (f && f[0]) splitOpen(f[0].bytes, f[0].name); }
      else if (w === 'lib') {
        const id = $('#s2Lib', b).value; if (!id) return;
        busy(true, 'Dokument wird geladen …');
        try { const it = await LIB.get(id); const by = window.WBDrive && window.WBDrive.pdfOf ? await window.WBDrive.pdfOf(it) : (await LIB.loadDoc(id)).sources[0].bytes; busy(false); await splitOpen(by, it.name, 0, id); if (coupleNow) slidesToggle(true); }
        catch (e) { busy(false); toast('Laden fehlgeschlagen: ' + (e.message || e)); }
      }
    })();
    return false;
  });
  const b = $('#dlgBody');
  if (LIB) {
    const myF = S.lib ? ((await LIB.get(S.lib.id)) || {}).folder || null : null; // Folien liegen meist im selben Ordner
    const items = (await LIB.all()).filter(i => i.kind === 'doc' && !i.trashed && !i.deleted && (!S.lib || i.id !== S.lib.id)).sort((x, y) => (coupleNow ? (y.folder === myF) - (x.folder === myF) : 0) || (y.openedAt || y.updatedAt || 0) - (x.openedAt || x.updatedAt || 0));
    $('#s2Lib', b).innerHTML = items.map(i => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('');
  }
  b.onchange = () => { const w = $('[name=s2]:checked', b).value; $('#s2LibW', b).hidden = w !== 'lib'; };
}
async function splitOpen(bytes, name, page = 0, libId = null) {
  splitClose(); S2.libId = libId; S2.link = false;
  let pdf;
  try { pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise; }
  catch (e) { toast('Die PDF lässt sich nicht öffnen' + (/password/i.test(e.name || e.message) ? ' (passwortgeschützt).' : '.')); return; }
  const el = document.createElement('aside'); el.className = 'split2';
  S2.w = +lsGet('pdfwb.split.w') || Math.round(Math.min(640, innerWidth * 0.42));
  el.style.setProperty('--s2w', S2.w + 'px');
  el.innerHTML = `<div class="s2grip" title="Breite ändern"></div><header><b title="${esc(name)}">${esc(name.replace(/\.pdf$/i, ''))}</b><span class="note s2pg"></span><span class="grow"></span>
    <button class="btn sm s2link" data-s2="link" aria-pressed="false" title="Mitschrift und Aufnahme folgen beim Blättern" hidden>Koppeln</button><button class="ibtn" data-s2="hear" title="Aufnahme zu dieser Folie abspielen" hidden>${icon('play')}</button><button class="ibtn" data-s2="zout" title="Kleiner">${icon('zout')}</button><button class="ibtn" data-s2="zin" title="Größer">${icon('zin')}</button>
    <button class="ibtn" data-s2="copy" title="Text dieser Seite kopieren">${icon('copy')}</button><button class="ibtn" data-s2="swap" title="Als Hauptdokument öffnen">${icon('open')}</button><button class="ibtn" data-s2="close" title="Schließen">✕</button></header><div class="s2body"></div>`;
  document.body.appendChild(el);
  Object.assign(S2, { el, pdf, name, scale: 1, bytes });
  $('#app').classList.add('split2open'); document.documentElement.style.setProperty('--s2w', S2.w + 'px'); document.documentElement.style.setProperty('--s2top', Math.round($('.work').getBoundingClientRect().top) + 'px');
  await splitLayout();
  if (page) setTimeout(() => { const pg = $$('.s2p', el)[page]; if (pg) $('.s2body', el).scrollTop = pg.offsetTop - 8; }, 60);
  const body = $('.s2body', el);
  body.addEventListener('scroll', () => { const ps = $$('.s2p', el); let k = 0; for (let j = 0; j < ps.length; j++) if (ps[j].offsetTop - body.scrollTop < body.clientHeight / 3) k = j; $('.s2pg', el).textContent = `Seite ${k + 1} / ${pdf.numPages}`; if (k !== S2.cur) { S2.cur = k; slidesTurned(); } }, { passive: true });
  $('.s2pg', el).textContent = `Seite 1 / ${pdf.numPages}`; S2.cur = 0;
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-s2]'); if (!b) return;
    const k = b.dataset.s2;
    if (k === 'close') { if (S.slides && S.slides.open && S2.link) { S.slides.open = false; markDirtyQuiet(); } splitClose(); }
    else if (k === 'link') slidesToggle();
    else if (k === 'hear') slidesHear();
    else if (k === 'zin' || k === 'zout') { S2.scale = clamp(S2.scale * (k === 'zin' ? 1.2 : 1 / 1.2), 0.5, 3); const keep = S2.cur || 0; await splitLayout(); const pg = $$('.s2p', el)[keep]; if (pg) body.scrollTop = pg.offsetTop - 8; }
    else if (k === 'copy') { const pg = await pdf.getPage((S2.cur || 0) + 1), tc = await pg.getTextContent(); const ok = await writeSysClip(tc.items.map(i => i.str + (i.hasEOL ? '\n' : '')).join('').replace(/[ \t]+\n/g, '\n')); toast(ok ? `Text von Seite ${(S2.cur || 0) + 1} kopiert` : 'Kopieren nicht möglich'); }
    else if (k === 'swap') { const by = S2.bytes, nm = S2.name; splitClose(); await openFiles([new File([by], nm.endsWith('.pdf') ? nm : nm + '.pdf', { type: 'application/pdf' })], 'replace'); }
  });
  // Breite ziehen
  $('.s2grip', el).addEventListener('pointerdown', e => {
    e.preventDefault(); const x0 = e.clientX, w0 = S2.w;
    const mv = ev => { S2.w = clamp(w0 + (x0 - ev.clientX), 260, innerWidth - 320); el.style.setProperty('--s2w', S2.w + 'px'); document.documentElement.style.setProperty('--s2w', S2.w + 'px'); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); lsSet('pdfwb.split.w', String(S2.w)); splitLayout(); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  });
}
async function splitLayout() {
  const el = S2.el; if (!el) return;
  const body = $('.s2body', el), W = Math.max(200, (body.clientWidth || S2.w) - 24) * S2.scale;
  if (S2.io) S2.io.disconnect();
  body.innerHTML = '';
  for (let i = 1; i <= S2.pdf.numPages; i++) {
    const pg = await S2.pdf.getPage(i), vp = pg.getViewport({ scale: 1 });
    const d = document.createElement('div'); d.className = 's2p'; d.dataset.n = i; d.style.width = W + 'px'; d.style.height = Math.round(W * vp.height / vp.width) + 'px';
    d.innerHTML = `<span class="pnum">${i}</span>`; body.appendChild(d);
  }
  S2.io = new IntersectionObserver(ents => ents.forEach(async en => {
    if (!en.isIntersecting || en.target.dataset.done) return;
    en.target.dataset.done = '1';
    const pg = await S2.pdf.getPage(+en.target.dataset.n), base = pg.getViewport({ scale: 1 }), dpr = Math.min(2, devicePixelRatio || 1);
    const vp = pg.getViewport({ scale: en.target.clientWidth / base.width * dpr }), c = document.createElement('canvas');
    c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.catch(() => {});
    en.target.prepend(c);
  }), { root: body, rootMargin: '500px' });
  $$('.s2p', body).forEach(x => S2.io.observe(x));
}
function splitClose() {
  if (!S2.el) return;
  if (S2.io) S2.io.disconnect();
  try { S2.pdf.destroy(); } catch (e) { /* egal */ }
  S2.el.remove(); S2.el = null; S2.pdf = null;
  $('#app').classList.remove('split2open');
}

/* ---------- 5. Handschrift in Text ---------- */
async function inkCanvas(strokes) {
  const bb = strokes.map(bbox).reduce((u, b) => ({ x0: Math.min(u.x0, b.x), y0: Math.min(u.y0, b.y), x1: Math.max(u.x1, b.x + b.w), y1: Math.max(u.y1, b.y + b.h) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
  const pad = 8, w = bb.x1 - bb.x0 + 2 * pad, h = bb.y1 - bb.y0 + 2 * pad, k = clamp(1400 / Math.max(w, h), 2, 6);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * k)}" height="${Math.round(h * k)}" viewBox="${bb.x0 - pad} ${bb.y0 - pad} ${w} ${h}"><rect x="${bb.x0 - pad}" y="${bb.y0 - pad}" width="${w}" height="${h}" fill="#fff"/>${strokes.map(a => annotSVG({ ...a, color: '#000000', op: 100 })).join('')}</svg>`;
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(img, 0, 0);
  return { c, bb };
}
async function hwToText() {
  commitEdit();
  const p = S.pages[S.cur];
  let pg = p, strokes = [];
  if (S.msel) { pg = pageById(S.msel.pid); strokes = pg.annots.filter(a => S.msel.ids.includes(a.id) && a.t === 'pen'); }
  else if (S.sel) { pg = pageById(S.sel.pid); const a = selAnnot(); if (a && a.t === 'pen') strokes = [a]; }
  if (!strokes.length) { pg = p; strokes = p.annots.filter(a => a.t === 'pen' && penKind(a) !== 'marker'); }
  if (!strokes.length) { toast('Keine Handschrift gefunden. Striche mit dem Auswahlwerkzeug markieren oder auf dieser Seite schreiben.'); return; }
  busy(true, 'Handschrift wird gelesen …');
  let text = '', via = '';
  try {
    const { c, bb } = await inkCanvas(strokes);
    if (AIX && AIX.info().ready) {
      via = 'KI';
      text = await AIX.ask({ instructions: 'Du transkribierst Handschrift. Gib NUR den geschriebenen Text zurück, mit Zeilenumbrüchen wie im Bild, ohne Kommentar. Formeln in normaler Schreibweise (x^2, √, ≤). Unleserliches als [?].', messages: [{ role: 'user', text: 'Was steht hier?', images: [c.toDataURL('image/jpeg', 0.9)] }], maxTokens: 1200 });
    } else if (window.WBTools) {
      via = 'Texterkennung';
      text = (await WBTools.recognizeImage(c)).text;
    } else throw new Error('Keine Erkennung verfügbar.');
    busy(false);
    text = String(text || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
    const lines = Math.max(1, text.split('\n').length), size = r2(clamp((bb.y1 - bb.y0) / lines / 1.3, 7, 40));
    const col = strokes[0].color && !/^#f/i.test(strokes[0].color) ? strokes[0].color : '#1b2130';
    dialog('Handschrift in Text', `<p class="note" style="margin:0">Erkannt mit ${via}${via === 'Texterkennung' ? ' (für Handschrift ist die KI deutlich besser; Funken-Symbol oben)' : ''}. Bitte prüfen und bei Bedarf korrigieren.</p>
      <textarea class="field area" id="hwText" rows="${Math.min(10, lines + 2)}">${esc(text)}</textarea>
      <label class="chkrow"><input type="checkbox" id="hwKeep"> Handschrift behalten (Text darunter einfügen)</label>`, 'Übernehmen', b => {
      const t = $('#hwText', b).value.trim(); if (!t) return false;
      const keep = $('#hwKeep', b).checked;
      pushHist();
      const ids = new Set(strokes.map(a => a.id));
      if (!keep) pg.annots = pg.annots.filter(a => !ids.has(a.id));
      else inkStore(strokes, t);
      const a = { id: uid(), t: 'text', text: t, size, font: 'Helvetica', bold: false, color: col, x: r2(bb.x0), y: r2(keep ? bb.y1 + 6 : bb.y0) };
      pg.annots.push(a); S.msel = null; drawAnnots(pg); markDirty(); select(pg.id, a.id);
      toast(keep ? 'Text unter der Handschrift eingefügt' : `${strokes.length} ${strokes.length === 1 ? 'Strich' : 'Striche'} in Text umgewandelt`);
    });
  } catch (e) { busy(false); console.error(e); toast('Erkennen fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- 6. Digitale Signatur ---------- */
/* Signiert wird möglichst die Originaldatei (inkrementell): Dann bleiben vorhandene Signaturen gültig und leere
 * Signaturfelder lassen sich nutzen. Nur wenn Seiten in der Werkbank geändert wurden, wird zuerst neu gebaut. */
function signPlan() {
  const used = usedSources(), s = used.length === 1 ? S.sources.get(used[0]) : null;
  const pristine = !!s && S.pages.length === s.pdf.numPages && S.pages.every((p, i) => p.src === s.id && p.idx === i && !p.rot && !p.annots.length && !hasCE(p));
  const signed = used.some(id => WBSign.hasSignatures(S.sources.get(id).bytes));
  const formValues = {};
  if (s && S.formTouched.has(s.id)) for (const [k, v] of Object.entries(S.formVals)) if (k.startsWith(s.id + '|')) formValues[k.slice(s.id.length + 1)] = v;
  return { s, pristine, signed, formValues };
}
async function signDialog(drawn) {
  if (!window.WBSign) { toast('Signieren ist hier nicht verfügbar.'); return; }
  // gezeichnete Unterschrift: frisch gezeichnet oder die gemerkte
  let hand = drawn && drawn.url ? drawn : null;
  if (!hand) try { hand = JSON.parse(lsGet('pdfwb.signature') || 'null'); } catch (e) { hand = null; }
  const I = WBSign.info();
  if (!I) { certDialog(); return; }
  commitEdit();
  const fmtD = t => new Date(t).toLocaleDateString('de-DE');
  const plan = signPlan();
  const fields = plan.s ? (await WBSign.sigFields(plan.s.bytes)).filter(f => !f.signed && f.page >= 0) : [];
  const choose = !plan.pristine && plan.signed && plan.s; // Änderungen vorhanden, aber Original ist schon signiert
  const fieldOpts = fields.map(f => `<option value="f:${esc(f.name)}">Feld „${esc(f.name)}“ (Seite ${f.page + 1})</option>`).join('');
  dialog('Digital signieren', `<div class="certcard">${icon('sig')}<span><b>${esc(I.name)}</b><small>${I.selfSigned ? 'Selbst erstelltes Zertifikat' : 'Ausgestellt von ' + esc(I.issuer)} · gültig bis ${fmtD(I.to)}</small></span><button type="button" class="btn" id="sgCert">Ändern</button></div>
    <div class="frow"><label class="fld"><span>Grund</span><select class="field" id="sgReason"><option>Ich bin der Verfasser dieses Dokuments</option><option>Ich stimme diesem Dokument zu</option><option>Geprüft und freigegeben</option><option value="">Ohne Angabe</option></select></label>
    <label class="fld"><span>Ort</span><input class="field" id="sgLoc" value="${esc(lsGet('pdfwb.sign.loc') || '')}" placeholder="z. B. Bielefeld"></label></div>
    <div class="frow"><label class="fld"><span>Unterschreiben in</span><select class="field" id="sgVis">${fieldOpts ? `<optgroup label="Signaturfelder im Dokument">${fieldOpts}</optgroup><optgroup label="Neuer Stempel">` : ''}<option value="last">Unten rechts auf der letzten Seite</option><option value="cur">Unten rechts auf dieser Seite</option><option value="first">Unten rechts auf der ersten Seite</option><option value="none">Unsichtbar</option>${fieldOpts ? '</optgroup>' : ''}</select></label>
    <label class="fld"><span>Zertifikats-Passwort</span><input class="field" id="sgPw" type="password" autocomplete="current-password"></label></div>
    <div class="row" style="align-items:center;gap:10px"><label class="chk" style="margin:0"><input type="checkbox" id="sgHw" ${hand ? 'checked' : 'disabled'}> Gezeichnete Unterschrift einfügen</label>${hand ? `<img src="${hand.url}" alt="Deine Unterschrift" style="max-height:34px;max-width:140px;background:#fff;border-radius:6px;padding:2px 6px">` : ''}<button type="button" class="btn" id="sgDraw">${hand ? 'Neu zeichnen' : 'Unterschrift zeichnen'}</button></div>
    ${choose ? `<label class="chk"><input type="checkbox" id="sgOrig" checked> Originaldatei signieren – vorhandene Signaturen bleiben gültig, deine Änderungen an den Seiten werden dabei nicht übernommen</label>` : ''}
    <p class="note" style="margin:0">Die Werkbank speichert eine signierte Kopie als PDF. Die Signatur wird angehängt, frühere Signaturen bleiben gültig, so können mehrere Personen nacheinander unterschreiben. Jede spätere Änderung an dieser Datei macht die Signatur ungültig.${!plan.pristine && plan.signed && !choose ? ' <b>Achtung:</b> Das Dokument besteht aus mehreren Dateien; vorhandene Signaturen werden beim Neubauen ungültig.' : ''}${I.selfSigned ? ' Bei selbst erstellten Zertifikaten zeigt Acrobat „Identität unbekannt“, die Unversehrtheit des Dokuments ist trotzdem prüfbar.' : ''}</p><p class="note" id="sgErr" style="color:var(--danger);margin:0"></p>`, 'Signieren und speichern', b => {
    const pw = $('#sgPw', b).value, vis = $('#sgVis', b).value;
    if (!pw) { $('#sgErr', b).textContent = 'Bitte das Passwort eingeben.'; return false; }
    const ok = $('#dlgOk'); ok.disabled = true; ok.textContent = 'Signiert …';
    (async () => {
      try {
        lsSet('pdfwb.sign.loc', $('#sgLoc', b).value.trim());
        const orig = plan.pristine || (choose && $('#sgOrig', b).checked);
        const bytes = orig ? plan.s.bytes : await buildPdf(S.pages);
        const o = { password: pw, reason: $('#sgReason', b).value, location: $('#sgLoc', b).value.trim() };
        if (orig && Object.keys(plan.formValues).length) o.formValues = plan.formValues;
        const withHand = hand && $('#sgHw', b).checked;
        if (withHand) o.handwriting = { png: Uint8Array.from(atob(hand.url.split(',')[1]), ch => ch.charCodeAt(0)) };
        if (orig && vis.startsWith('f:')) o.field = vis.slice(2);
        else if (vis !== 'none') {
          const pdf = await PL.PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true }), pages = pdf.getPages();
          const v = vis.startsWith('f:') ? 'last' : vis; // Feld nur in der Originaldatei vorhanden
          const pi = v === 'first' ? 0 : v === 'cur' ? Math.min(S.cur, pages.length - 1) : pages.length - 1, { width: W } = pages[pi].getSize();
          o.visible = { page: pi, rect: [W - 36 - 200, 34, 200, withHand ? 66 : 52] };
        }
        const r = await WBSign.sign(bytes, o);
        closeDlg();
        await saveBytes(r.bytes, baseName() + ' (signiert).pdf');
        toast(`Signiert von ${r.meta.name} · ${r.time.toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })}`);
      } catch (e) { ok.disabled = false; ok.textContent = 'Signieren und speichern'; $('#sgErr', b).textContent = e.message || String(e); }
    })();
    return false;
  });
  $('#sgCert').onclick = () => { closeDlg(); certDialog(); };
  $('#sgDraw').onclick = () => { closeDlg(); sig.forSign = t => { $('#sigOk').textContent = 'Einfügen'; signDialog(t); }; openSig(); $('#sigOk').textContent = 'Übernehmen'; };
  setTimeout(() => { const f = $('#sgPw'); if (f && !COARSE) f.focus(); }, 50);
}
function certDialog() {
  const I = WBSign.info();
  dialog('Zertifikat für Signaturen', `${I ? `<div class="certcard">${icon('sig')}<span><b>${esc(I.name)}</b><small>${esc(I.email || '')} · ${I.selfSigned ? 'selbst erstellt' : esc(I.issuer)} · bis ${new Date(I.to).toLocaleDateString('de-DE')}<br>${esc(I.fingerprint)}</small></span></div>
      <div class="row"><button type="button" class="btn" id="ctExport">${icon('save')}Sichern (.p12)</button><button type="button" class="btn" id="ctDel">${icon('trash')}Entfernen</button></div><hr>` : ''}
    <div class="seg" role="tablist"><button type="button" data-ct="import" aria-pressed="true">Datei importieren</button><button type="button" data-ct="new" aria-pressed="false">Eigenes erstellen</button></div>
    <div id="ctImport" class="form"><p class="note" style="margin:0">Zertifikat als <b>.p12</b> oder <b>.pfx</b>, z. B. von der Hochschule, dem Arbeitgeber oder einem Anbieter (D-Trust, SwissSign …). Es bleibt nur auf diesem Gerät.</p>
      <input type="file" id="ctFile" accept=".p12,.pfx,application/x-pkcs12"><label class="fld"><span>Passwort der Datei</span><input class="field" id="ctPw" type="password"></label></div>
    <div id="ctNew" class="form" hidden><p class="note" style="margin:0">Für Angebote, Rechnungen und interne Freigaben reicht oft ein eigenes Zertifikat. Andere sehen deinen Namen und dass das Dokument unverändert ist; als „vertrauenswürdig“ gilt es erst, wenn sie es einmal bestätigen.</p>
      <div class="frow"><label class="fld"><span>Name</span><input class="field" id="ctName" value="${esc(S.prefs.author || '')}"></label><label class="fld"><span>E-Mail</span><input class="field" id="ctMail" type="email"></label></div>
      <label class="fld"><span>Firma (optional)</span><input class="field" id="ctOrg"></label>
      <div class="frow"><label class="fld"><span>Passwort (mind. 6 Zeichen)</span><input class="field" id="ctP1" type="password" autocomplete="new-password"></label><label class="fld"><span>Wiederholen</span><input class="field" id="ctP2" type="password" autocomplete="new-password"></label></div></div>
    <p class="note" id="ctErr" style="color:var(--danger);margin:0"></p>`, 'Übernehmen', b => {
    const mode = $('[data-ct][aria-pressed=true]', b).dataset.ct, err = m => { $('#ctErr', b).textContent = m; };
    const ok = $('#dlgOk'); ok.disabled = true; ok.textContent = 'Einen Moment …';
    (async () => {
      try {
        let meta;
        if (mode === 'import') {
          const f = $('#ctFile', b).files[0]; if (!f) throw new Error('Bitte eine .p12- oder .pfx-Datei wählen.');
          meta = await WBSign.importP12(new Uint8Array(await f.arrayBuffer()), $('#ctPw', b).value);
        } else {
          if ($('#ctP1', b).value !== $('#ctP2', b).value) throw new Error('Die Passwörter stimmen nicht überein.');
          meta = await WBSign.createSelfSigned({ name: $('#ctName', b).value.trim(), email: $('#ctMail', b).value.trim(), org: $('#ctOrg', b).value.trim(), password: $('#ctP1', b).value });
        }
        closeDlg(); toast(`Zertifikat von ${meta.name} eingerichtet`); signDialog();
      } catch (e) { ok.disabled = false; ok.textContent = 'Übernehmen'; err(e.message || String(e)); }
    })();
    return false;
  });
  const b = $('#dlgBody');
  b.onclick = async e => {
    const t = e.target.closest('[data-ct]');
    if (t) { $$('[data-ct]', b).forEach(x => x.setAttribute('aria-pressed', String(x === t))); $('#ctImport', b).hidden = t.dataset.ct !== 'import'; $('#ctNew', b).hidden = t.dataset.ct !== 'new'; return; }
    if (e.target.closest('#ctExport')) { await saveBytes(new Blob([WBSign.exportP12()], { type: 'application/x-pkcs12' }), `Zertifikat ${I.name}.p12`); toast('Gesichert – mit deinem Passwort geschützt. Gut aufbewahren!'); }
    if (e.target.closest('#ctDel') && await ask('Zertifikat entfernen?', 'Ohne Sicherung lässt es sich nicht wiederherstellen. Bereits signierte PDFs bleiben gültig.', 'Entfernen')) { WBSign.remove(); closeDlg(); toast('Zertifikat entfernt'); }
  };
}
async function verifyDialog() {
  if (!window.WBSign) return;
  const srcs = usedSources().map(id => S.sources.get(id)).filter(s => WBSign.hasSignatures(s.bytes));
  if (!srcs.length) { dialog('Signaturen prüfen', '<p class="note" style="margin:0">Dieses Dokument enthält keine digitale Signatur. Zum Signieren: ⋯ › Datei › <b>Digital signieren</b>.</p>', 'OK', () => true); $('#dlgCancel').hidden = true; return; }
  busy(true, 'Signaturen werden geprüft …');
  try {
    const rows = [];
    for (const s of srcs) {
      const list = await WBSign.verify(s.bytes);
      // die letzte Signatur deckt die ganze Datei ab und ist gültig → frühere Signaturen wurden nur durch weitere Unterschriften ergänzt
      const last = list[list.length - 1], chainOk = !!last && last.valid && last.intact && last.coversAll;
      list.forEach(r => rows.push({ ...r, file: s.name, laterSigned: !r.coversAll && chainOk }));
    }
    busy(false);
    const changed = S.pages.some(p => p.annots.length || hasCE(p));
    dialog('Signaturen prüfen', `<div class="siglist">${rows.map(r => {
      const good = r.valid && r.intact && (r.coversAll || r.laterSigned);
      const state = r.error ? r.error : !r.valid || !r.intact ? 'Ungültig – die Signatur passt nicht zum Inhalt.' : r.laterSigned ? 'Gültig – danach wurde die Datei ergänzt und erneut signiert (z. B. weitere Unterschrift).' : !r.coversAll ? 'Gültig, aber das Dokument wurde nach dem Signieren ergänzt.' : 'Gültig – seit dem Signieren unverändert.';
      return `<div class="sigrow ${good ? 'ok' : 'bad'}">${icon(good ? 'check' : 'warn')}<span><b>${esc(r.name || 'Unbekannt')}</b>${r.email ? ` <small>${esc(r.email)}</small>` : ''}<br>${esc(state)}<small>${r.time ? 'Signiert am ' + new Date(r.time).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' }) : ''}${r.reason ? ' · ' + esc(r.reason) : ''}${r.location ? ' · ' + esc(r.location) : ''}<br>${r.selfSigned ? 'Selbst ausgestelltes Zertifikat' : r.issuer ? 'Aussteller: ' + esc(r.issuer) : ''}${r.expired ? ' · Zertifikat war beim Signieren abgelaufen' : ''}</small></span></div>`;
    }).join('')}</div><p class="note" style="margin:0">Geprüft wird, ob die Datei seit dem Signieren unverändert ist und die Signatur zum Zertifikat passt. Ob der Aussteller vertrauenswürdig ist, zeigen Programme mit Vertrauensliste (z. B. Acrobat).${changed ? ' <b>Hinweis:</b> Deine Änderungen in der Werkbank sind nicht signiert; beim Speichern entsteht eine neue, unsignierte PDF.' : ''}</p>`, 'OK', () => true);
    $('#dlgCancel').hidden = true;
  } catch (e) { busy(false); toast('Prüfen fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- 7. Umwandeln: Word, Excel, Bilder, Text ---------- */
function convertDialog() {
  if (!window.WBConvert) return;
  dialog('Umwandeln', `<div class="convgrid">${[['docx', 'Word (.docx)', 'Absätze, Überschriften und Tabellen zum Weiterschreiben', 'file'], ['xlsx', 'Excel (.xlsx)', 'Ein Blatt pro Seite, Spalten und Zahlen erkannt', 'grid'], ['png', 'Bilder (PNG)', 'Jede Seite als Bild, als ZIP', 'image'], ['jpg', 'Bilder (JPG)', 'Kleiner, für Fotos und Scans', 'image'], ['txt', 'Text (.txt)', 'Nur der Text', 'text']].map(([k, l, d, ic], i) => `<label class="convopt"><input type="radio" name="cv" value="${k}" ${i ? '' : 'checked'}>${icon(ic)}<span><b>${l}</b><small>${d}</small></span></label>`).join('')}</div>
    <label class="fld" id="cvDpiW" hidden><span>Auflösung</span><select class="field" id="cvDpi"><option value="96">96 dpi (Bildschirm)</option><option value="150" selected>150 dpi</option><option value="300">300 dpi (Druck)</option></select></label>
    <p class="note" style="margin:0">Mit allen Markierungen und Änderungen. Bei Scans vorher die Texterkennung ausführen, sonst landen sie als Bild in Word.</p>`, 'Umwandeln', b => {
    const k = $('[name=cv]:checked', b).value, dpi = +$('#cvDpi', b).value; closeDlg();
    (async () => {
      busy(true, 'Wird umgewandelt …');
      try {
        const bytes = await buildPdf(S.pages), prog = (d, t) => setMsg(`Umwandeln: Seite ${Math.min(t, d + 1)} von ${t}`, true);
        let blob, ext = k;
        if (k === 'docx') blob = await WBConvert.toDocx(bytes, { title: baseName(), onProgress: prog });
        else if (k === 'xlsx') blob = await WBConvert.toXlsx(bytes, { onProgress: prog });
        else if (k === 'txt') blob = new Blob([await WBConvert.toText(bytes)], { type: 'text/plain;charset=utf-8' });
        else { blob = await WBConvert.toImages(bytes, { format: k === 'jpg' ? 'jpeg' : 'png', dpi, name: baseName(), onProgress: prog }); ext = 'zip'; }
        busy(false);
        await saveBytes(blob, baseName() + (ext === 'zip' ? ` (${k.toUpperCase()})` : '') + '.' + ext);
      } catch (e) { busy(false); console.error(e); toast('Umwandeln fehlgeschlagen: ' + (e.message || e)); }
    })();
    return false;
  });
  const b = $('#dlgBody');
  b.onchange = () => { const k = $('[name=cv]:checked', b).value; $('#cvDpiW', b).hidden = !(k === 'png' || k === 'jpg'); };
}

/* ---------- 8. Neu aus Vorlage ---------- */
async function templateNew() {
  if (!window.WBTemplates) return;
  if (!S.lib && S.dirty && !S.sample && !await ask('Ungespeicherte Änderungen verwerfen?', `Die Änderungen an „${S.docName}“ gehen verloren.`)) return;
  const r = await WBTemplates.pick(); if (!r) return;
  if (S.lib && LIB) {
    busy(true, 'Wird angelegt …');
    try { await libSave(); const doc = await LIB.importPdf(r.bytes, r.name, S.lib.folder || null, {}); busy(false); location.href = 'index.html?doc=' + encodeURIComponent(doc.id); }
    catch (e) { busy(false); toast(e.message || String(e)); }
    return;
  }
  await openFiles([new File([r.bytes], r.name + '.pdf', { type: 'application/pdf' })], 'replace', true);
}

/* ---------- 9. Inhaltsverzeichnis und Kopf-/Fußzeilen ---------- */
async function findHeadings() {
  const lines = [];
  for (let i = 0; i < S.pages.length; i++) {
    const p = S.pages[i];
    try { const r = await WBConvert._linesOf(proxyOf(p)); for (const l of r.lines) lines.push({ i, pid: p.id, size: Math.round(l.size * 2) / 2, text: l.text.replace(/\t/g, ' ').replace(/\s+/g, ' ').trim(), y: l.y, bold: l.bold }); } catch (e) { /* Seite ohne Text */ }
  }
  if (!lines.length) return [];
  const sizes = lines.map(l => l.size).sort((a, b) => a - b), body = sizes[Math.floor(sizes.length / 2)];
  // wiederkehrende Kopfzeilen weglassen
  const freq = new Map(); lines.forEach(l => freq.set(l.text, (freq.get(l.text) || 0) + 1));
  const many = Math.max(3, S.pages.length * 0.3);
  const num = /^((\d{1,2}(\.\d{1,2}){0,3})\.?|[IVX]{1,5}\.|Kapitel\s+\d+|Teil\s+\d+)\s+\S/;
  const cand = lines.filter(l => l.text.length >= 3 && l.text.length <= 90 && !/^[\d\s.,/–-]+$/.test(l.text) && (freq.get(l.text) || 0) < many && ((l.size >= body * 1.18) || (num.test(l.text) && (l.bold || l.size > body * 1.05))));
  const big = [...new Set(cand.map(l => l.size))].sort((a, b) => b - a).slice(0, 3);
  return cand.map(l => {
    const m = num.exec(l.text), lvl = m && /^\d/.test(m[1]) ? Math.min(3, m[1].replace(/\.$/, '').split('.').length) : Math.max(1, big.indexOf(l.size) + 1 || 3);
    return { ...l, lvl };
  }).filter((l, k, arr) => !(k && arr[k - 1].i === l.i && arr[k - 1].lvl === l.lvl && Math.abs(arr[k - 1].y - l.y) < l.size * 1.6 && (arr[k - 1].text += ' ' + l.text)));
}
async function autoTocDialog() {
  commitEdit();
  if (!window.WBConvert) return;
  busy(true, 'Überschriften werden gesucht …');
  const hs = await findHeadings(); busy(false);
  if (!hs.length) { toast('Keine Überschriften erkannt (bei Scans zuerst die Texterkennung ausführen).'); return; }
  dialog('Inhaltsverzeichnis erstellen', `<p class="note" style="margin:0">${hs.length} Überschriften gefunden. Sie werden als Lesezeichen angelegt (in jedem PDF-Programm in der Seitenleiste sichtbar).</p>
    <div class="tocprev">${hs.slice(0, 60).map(h => `<div style="padding-left:${(h.lvl - 1) * 16}px"><span>${esc(h.text)}</span><span class="pg">${h.i + 1}</span></div>`).join('')}${hs.length > 60 ? `<div class="note">… und ${hs.length - 60} weitere</div>` : ''}</div>
    <label class="chkrow"><input type="checkbox" id="tocPage" checked> Zusätzlich eine Seite „Inhalt“ vorne einfügen</label>
    ${S.bookmarks.length ? '<label class="chkrow"><input type="checkbox" id="tocReplace" checked> Vorhandene Lesezeichen ersetzen</label>' : ''}`, 'Erstellen', b => {
    const page = $('#tocPage', b).checked, replace = !$('#tocReplace', b) || $('#tocReplace', b).checked;
    closeDlg(); makeToc(hs, page, replace); return false;
  });
}
async function makeToc(hs, withPage, replace) {
  pushHist();
  const tree = [], stack = [];
  for (const h of hs) {
    const b = { id: uid('b'), title: h.text.length > 120 ? h.text.slice(0, 118) + '…' : h.text, pid: h.pid, kids: [] };
    while (stack.length && stack[stack.length - 1].lvl >= h.lvl) stack.pop();
    (stack.length ? stack[stack.length - 1].b.kids : tree).push(b);
    stack.push({ lvl: h.lvl, b });
  }
  S.bookmarks = replace ? tree : [...S.bookmarks, ...tree];
  if (withPage) {
    const { PDFDocument, StandardFonts, rgb } = PL;
    const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), fb = await d.embedFont(StandardFonts.HelveticaBold);
    const [W, H] = dims(S.pages[0]).map(Number), per = Math.floor((H - 150) / 20), nPages = Math.ceil(hs.length / per);
    const safe = s => Array.from(s).map(ch => { try { f.encodeText(ch); return ch; } catch (e) { return '?'; } }).join('');
    for (let k = 0; k < nPages; k++) {
      const pg = d.addPage([W, H]); let y = H - 72;
      if (!k) { pg.drawText('Inhalt', { x: 60, y, size: 22, font: fb, color: rgb(0.11, 0.13, 0.19) }); y -= 40; }
      for (const h of hs.slice(k * per, (k + 1) * per)) {
        const font = h.lvl === 1 ? fb : f, size = h.lvl === 1 ? 11 : 10, x = 60 + (h.lvl - 1) * 16, num = String(h.i + 1 + nPages);
        let t = safe(h.text); while (t.length > 3 && font.widthOfTextAtSize(t, size) > W - x - 110) t = t.slice(0, -2) + '…';
        pg.drawText(t, { x, y, size, font, color: rgb(0.11, 0.13, 0.19) });
        const tw = font.widthOfTextAtSize(t, size), nw = f.widthOfTextAtSize(num, size);
        for (let dx = x + tw + 6; dx < W - 60 - nw - 6; dx += 4) pg.drawText('.', { x: dx, y, size: 9, font: f, color: rgb(0.6, 0.62, 0.68) });
        pg.drawText(num, { x: W - 60 - nw, y, size, font: f, color: rgb(0.11, 0.13, 0.19) });
        y -= 20;
      }
    }
    const before = new Set(S.sources.keys());
    await addSource(await d.save(), 'Inhalt.pdf');
    const id = [...S.sources.keys()].find(k => !before.has(k));
    const pages = Array.from({ length: nPages }, (_, i) => { const vp = S.proxies.get(id + ':' + i).getViewport({ scale: 1 }); return { id: uid('p'), src: id, idx: i, baseRot: 0, rot: 0, w0: vp.width, h0: vp.height, annots: [] }; });
    S.pages.unshift(...pages);
    buildViewer(); scrollToPage(0);
  }
  markDirty(); openSide('marks');
  toast(`Inhaltsverzeichnis mit ${hs.length} Einträgen erstellt`);
}
function headFootDialog() {
  const prev = lsGet('pdfwb.hf') ? JSON.parse(lsGet('pdfwb.hf')) : { tl: '{titel}', tc: '', tr: '{datum}', bl: '{autor}', bc: '', br: 'Seite {seite} von {seiten}', size: 9, line: true, skip: false };
  const inp = (k, ph) => `<input class="field" data-hf="${k}" value="${esc(prev[k] || '')}" placeholder="${ph}">`;
  dialog('Kopf- und Fußzeilen', `<div class="hfgrid"><span class="note">Oben</span>${inp('tl', 'links')}${inp('tc', 'mittig')}${inp('tr', 'rechts')}<span class="note">Unten</span>${inp('bl', 'links')}${inp('bc', 'mittig')}${inp('br', 'rechts')}</div>
    <p class="note" style="margin:0">Platzhalter: <code>{seite}</code> <code>{seiten}</code> <code>{datum}</code> <code>{titel}</code> <code>{autor}</code> <code>{datei}</code></p>
    <div class="frow"><label class="fld"><span>Größe (pt)</span><input class="field num" type="number" id="hfSize" value="${prev.size}" min="6" max="16"></label><label class="fld"><span>Farbe</span><input type="color" id="hfColor" value="${prev.color || '#5a6374'}"></label></div>
    <label class="chkrow"><input type="checkbox" id="hfLine" ${prev.line ? 'checked' : ''}> Trennlinie</label><label class="chkrow"><input type="checkbox" id="hfSkip" ${prev.skip ? 'checked' : ''}> Erste Seite auslassen (Deckblatt)</label>
    <p class="note" style="margin:0">Vorhandene Kopf- und Fußzeilen werden ersetzt. Leere Felder entfernen sie.</p>`, 'Übernehmen', b => {
    const o = { size: clamp(+$('#hfSize', b).value || 9, 6, 16), color: $('#hfColor', b).value, line: $('#hfLine', b).checked, skip: $('#hfSkip', b).checked };
    $$('[data-hf]', b).forEach(i => { o[i.dataset.hf] = i.value; });
    lsSet('pdfwb.hf', JSON.stringify(o));
    pushHist();
    const n = S.pages.length - (o.skip ? 1 : 0), date = new Date().toLocaleDateString('de-DE'), title = S.meta.title || baseName(), author = S.meta.author || S.prefs.author || '';
    S.pages.forEach((p, i) => {
      p.annots = p.annots.filter(a => !a.hf);
      if (!(o.skip && i === 0)) {
        const [W, H] = dims(p), m = 32, no = i + 1 - (o.skip ? 1 : 0);
        const fill = s => s.replace(/\{seite\}/g, no).replace(/\{seiten\}/g, n).replace(/\{datum\}/g, date).replace(/\{titel\}/g, title).replace(/\{autor\}/g, author).replace(/\{datei\}/g, S.docName);
        let topUsed = false, botUsed = false;
        for (const k of ['tl', 'tc', 'tr', 'bl', 'bc', 'br']) {
          const text = fill(o[k] || '').trim(); if (!text) continue;
          const a = { id: uid(), t: 'text', text, size: o.size, font: 'Helvetica', bold: false, color: o.color, hf: true };
          const w = measure(text, a);
          a.x = r2(k[1] === 'l' ? m : k[1] === 'c' ? (W - w) / 2 : W - m - w);
          a.y = r2(k[0] === 't' ? m * 0.62 : H - m * 0.62 - LH * o.size);
          p.annots.push(a); if (k[0] === 't') topUsed = true; else botUsed = true;
        }
        if (o.line && topUsed) p.annots.push({ id: uid(), t: 'line', x1: m, y1: r2(m * 0.62 + LH * o.size + 3), x2: W - m, y2: r2(m * 0.62 + LH * o.size + 3), color: o.color, sw: 0.5, hf: true });
        if (o.line && botUsed) p.annots.push({ id: uid(), t: 'line', x1: m, y1: r2(H - m * 0.62 - LH * o.size - 3), x2: W - m, y2: r2(H - m * 0.62 - LH * o.size - 3), color: o.color, sw: 0.5, hf: true });
      }
      drawAnnots(p);
    });
    markDirty(); toast('Kopf- und Fußzeilen eingefügt');
  });
}

/* ---------- 10. Aufgaben aus Kommentaren ---------- */
const tasksNow = () => window.WBTasks ? WBTasks.fromState({ pages: S.pages }) : [];
function renderTasks() {
  const el = $('#tasksPanel'); if (!el || !window.WBTasks) return;
  const all = tasksNow(), open = all.filter(t => !t.done), done = all.filter(t => t.done);
  const grp = { late: [], today: [], soon: [], later: [], none: [] };
  open.sort((a, b) => (a.due == null) - (b.due == null) || (a.due || 0) - (b.due || 0)).forEach(t => grp[WBTasks.urgency(t.due)].push(t));
  const row = t => `<div class="trow${t.done ? ' done' : ''}" data-aid="${t.aid}" data-line="${t.line}"><input type="checkbox" ${t.done ? 'checked' : ''} aria-label="Erledigt"><button class="tx" data-go="${t.aid}">${esc(t.text)}<small class="u-${WBTasks.urgency(t.due)}">${t.due != null ? WBTasks.fmtDue(t.due) : ''}</small></button><span class="pg">${t.page}</span></div>`;
  const sec = (k, l) => grp[k].length ? `<div class="tsec">${l}</div>` + grp[k].map(row).join('') : '';
  el.innerHTML = `<div class="sphead"><span>Aufgaben</span><span>${open.length ? open.length + ' offen' : ''}</span></div>
    <div class="lacts"><button class="btn primary" data-t="add">${icon('add')}Aufgabe</button><button class="ibtn" data-t="ics" title="Fristen in den Kalender (.ics)" ${all.some(t => t.due != null && !t.done) ? '' : 'disabled'}>${icon('calendar')}</button><button class="ibtn" data-t="bell" title="Erinnerungen einschalten" aria-pressed="${'Notification' in window && Notification.permission === 'granted'}">${icon('bell')}</button></div>` +
    (all.length ? sec('late', 'Überfällig') + sec('today', 'Heute') + sec('soon', 'Bald') + sec('later', 'Später') + sec('none', 'Ohne Frist') + (done.length ? `<details class="tdone"><summary>Erledigt (${done.length})</summary>${done.map(row).join('')}</details>` : '')
      : `<p class="sempty">Aufgaben entstehen aus Kommentaren und Notizen: <code>[ ] Folien wiederholen bis Freitag</code>, <code>TODO: …</code> oder einfach „Abgabe bis 24.11.“. Fristen wie „morgen“, „bis Freitag“ oder „in 3 Tagen“ werden erkannt.</p>`);
}
function bindTasks() {
  const el = $('#tasksPanel'); if (!el) return;
  el.addEventListener('change', e => {
    const r = e.target.closest('.trow'); if (!r || e.target.type !== 'checkbox') return;
    const f = findAnnot(r.dataset.aid); if (!f) return;
    pushHist(); WBTasks.toggle(f.a, +r.dataset.line, e.target.checked); drawAnnots(f.p); markDirty(); renderTasks();
  });
  el.addEventListener('click', async e => {
    const g = e.target.closest('[data-go]'); if (g) { gotoAnnot(g.dataset.go); if (innerWidth <= 760) work.classList.remove('thumbs-open'); return; }
    const b = e.target.closest('[data-t]'); if (!b) return;
    const k = b.dataset.t;
    if (k === 'add') {
      const p = S.pages[S.cur], [W] = dims(p), [, cy] = viewCenter(p);
      const a = { id: uid(), t: 'note', x: r2(W - 40), y: r2(clamp(cy - 60, 20, dims(p)[1] - 40)), text: '[ ] ', color: '#ffd84d', ts: Date.now() };
      editNote(p, a, true); setTimeout(() => { const ta = $('#noteText'); if (ta) ta.setSelectionRange(ta.value.length, ta.value.length); }, 60);
    } else if (k === 'ics') { await saveBytes(WBTasks.ics(tasksNow().filter(t => !t.done).map(t => ({ ...t, doc: baseName() })), baseName()), baseName() + ' – Aufgaben.ics'); toast('Kalenderdatei gespeichert – öffnen, um die Fristen zu übernehmen'); }
    else if (k === 'bell') {
      if (!('Notification' in window)) { toast('Dieser Browser kann keine Erinnerungen anzeigen.'); return; }
      const r = await Notification.requestPermission();
      toast(r === 'granted' ? 'Erinnerungen an: Fällige Aufgaben werden einmal am Tag gemeldet, solange die Werkbank offen ist.' : 'Erinnerungen wurden nicht erlaubt.');
      renderTasks(); if (r === 'granted') { try { localStorage.removeItem('pdfwb.tasks.reminded'); } catch (er) { /* egal */ } WBTasks.remind(tasksNow(), () => openSide('tasks')); }
    }
  });
}
function bindLearn() {
  const el = $('#learnPanel'); if (!el) return;
  el.addEventListener('click', e => {
    const c = e.target.closest('[data-card]');
    if (c) { const card = (S.cards || []).find(x => x.id === c.dataset.card); if (card) cardDialog(card); return; }
    const b = e.target.closest('[data-l]'); if (!b || b.disabled) return;
    const k = b.dataset.l;
    if (k === 'x') { cardsExchangeDialog(); return; }
    if (k === 'study') studyOverlay('learn'); else if (k === 'quiz') studyOverlay('quiz'); else if (k === 'marks') cardsFromMarks(); else if (k === 'ai') cardsWithAI(); else if (k === 'add') cardDialog();
  });
}
function taskBadge() {
  const b = $('#taskBadge'); if (!b || !window.WBTasks) return;
  const n = tasksNow().filter(t => !t.done && t.due != null && WBTasks.urgency(t.due) !== 'later' && WBTasks.urgency(t.due) !== 'soon').length;
  b.hidden = !n; b.textContent = n;
  const c = $('#learnBadge'); if (c) { const k = cardsDue().length; c.hidden = !k; c.textContent = k; }
}
/* beim Abspielen: auf eine verknüpfte Notiz tippen = an diese Stelle springen */
function bindPlayerSeek() {
  pagesEl.addEventListener('pointerdown', e => {
    if (!S.player || S.tool !== 'select') return;
    const w = e.target.closest('.page'); if (!w) return;
    const p = pageById(w.dataset.id), el = els.get(p.id); if (!p || !el) return;
    const pt = ptIn(e, el);
    for (let i = p.annots.length - 1; i >= 0; i--) {
      const a = p.annots[i];
      if (a.rec !== S.player.rid || a.rt == null) continue;
      if (hitTest(p, pt) === a || (() => { const b = bbox(a); return pt[0] >= b.x - 4 && pt[0] <= b.x + b.w + 4 && pt[1] >= b.y - 4 && pt[1] <= b.y + b.h + 4; })()) {
        S.player.au.currentTime = Math.max(0, a.rt / 1000 - 2); S.player.au.play().catch(() => {});
        toast('Aufnahme springt zu ' + fmtDur(a.rt)); return;
      }
    }
  }, true);
}

/* ======================= Version 1.9 ======================= */
const dlTo = (bytes, name, type = 'application/octet-stream') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); };
const cleanFile = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90);
async function docText(pages = S.pages, max = 26000) {
  let text = '';
  for (const p of pages) {
    const i = S.pages.indexOf(p);
    try { await analysisOf(p); const ps = pageString(p); if (ps && ps.s.trim()) text += `\n[Seite ${i + 1}]\n` + ps.s; } catch (e) { /* weiter */ }
    if (text.length > max) break;
  }
  return text.slice(0, max);
}
const aiReady = () => !!(AIX && AIX.info().ready);
const aiJson = (out, arr = true) => JSON.parse((String(out).match(arr ? /\[[\s\S]*\]/ : /\{[\s\S]*\}/) || [arr ? '[]' : '{}'])[0]);

/* ---------- 1. Zitieren und Literatur ---------- */
const citeStyle = () => lsGet('pdfwb.citestyle') || 'apa';
const citePage = p => (S.pages.indexOf(p) + 1) + ((S.cite && +S.cite.offset) || 0);
function citeForm(r) {
  const T = WBCite.TYPES, f = (k, l, ph = '', w = '') => `<label class="fld"${w ? ` style="grid-column:span ${w}"` : ''}><span>${l}</span><input class="field" data-c="${k}" value="${esc(r[k] || '')}" placeholder="${esc(ph)}"></label>`;
  return `<div class="cgrid">
    <label class="fld"><span>Art</span><select class="field" data-c="type">${Object.entries(T).map(([k, v]) => `<option value="${k}" ${r.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${f('year', 'Jahr', '2024')}
    <label class="fld" style="grid-column:span 2"><span>Autorinnen und Autoren</span><input class="field" data-c="authors" value="${esc(WBCite.authorsText(r.authors))}" placeholder="Nachname, Vorname; Nachname, Vorname"></label>
    ${f('title', 'Titel', '', 2)}
    ${f('container', r.type === 'article' ? 'Zeitschrift' : 'Sammelband / Reihe', '', 2)}
    ${f('publisher', 'Verlag / Hochschule')}${f('place', 'Ort')}
    ${f('edition', 'Auflage', '3')}${f('pages', 'Seiten', '45–67')}
    ${f('volume', 'Jahrgang / Band')}${f('issue', 'Heft / Nr.')}
    ${f('doi', 'DOI', '10.…')}${f('isbn', 'ISBN')}
    ${f('url', 'URL (bei Webseiten)')}${f('accessed', 'Abgerufen am', new Date().toLocaleDateString('de-DE'))}
  </div>`;
}
function citeRead(b) {
  const r = {}; $$('[data-c]', b).forEach(i => { r[i.dataset.c] = i.value.trim(); });
  r.authors = WBCite.parseAuthors(r.authors); return r;
}
async function citeDialog(then) {
  if (!window.WBCite) return;
  commitEdit();
  const r = (S.cite && S.cite.ref) || WBCite.fromMeta(S.meta, S.docName);
  const st = citeStyle();
  dialog('Quellenangabe und Zitieren', `<p class="note" style="margin:0">Einmal eintragen, dann kopiert <b>Zitieren</b> markierten Text mit Beleg und Seitenzahl. DOI oder ISBN im Dokument werden automatisch nachgeschlagen.</p>
    <div class="row2"><button type="button" class="btn" data-cx="find">${icon('search')}Automatisch ausfüllen</button><span class="note" id="cMsg"></span></div>
    ${citeForm(r)}
    <div class="frow"><label class="fld"><span>Zitierstil</span><select class="field" id="cStyle">${Object.entries(WBCite.STYLES).map(([k, v]) => `<option value="${k}" ${k === st ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld"><span>Erste PDF-Seite ist Buchseite</span><input class="field num" type="number" id="cOff" value="${1 + ((S.cite && +S.cite.offset) || 0)}" min="-999" max="9999"></label></div>
    <div class="cprev" id="cPrev"></div>
    <div class="row2"><button type="button" class="btn" data-cx="copy">${icon('copy')}Literaturangabe kopieren</button><button type="button" class="btn" data-cx="bib">BibTeX (.bib)</button><button type="button" class="btn" data-cx="ris">Zotero / Citavi (.ris)</button></div>`, 'Speichern', b => {
    S.cite = { ref: citeRead(b), offset: (+$('#cOff', b).value || 1) - 1 };
    lsSet('pdfwb.citestyle', $('#cStyle', b).value);
    markDirty(); toast('Quellenangabe gespeichert');
    if (then) setTimeout(then, 50);
  });
  $('#dlg .card').classList.add('wide');
  const b = $('#dlgBody');
  const prev = () => { const ref = citeRead(b), s = $('#cStyle', b).value; const e = WBCite.entry(ref, s, 1); const q = WBCite.quote('…', ref, s, (+$('#cOff', b).value || 1) + S.cur); $('#cPrev', b).innerHTML = `<small>Literaturverzeichnis</small><p>${e.html}</p><small>Im Text (Seite ${S.cur + 1} der PDF)</small><p>${esc(q.text)}${q.foot ? '<br>' + esc(q.foot) : ''}</p>`; };
  b.oninput = b.onchange = prev; prev();
  b.onclick = async e => {
    const x = e.target.closest('[data-cx]'); if (!x) return;
    const ref = citeRead(b), s = $('#cStyle', b).value;
    if (x.dataset.cx === 'copy') { const en = WBCite.entry(ref, s, 1); toast(await WBCite.copy(en.text, en.html) ? 'Literaturangabe kopiert' : 'Kopieren nicht möglich'); }
    else if (x.dataset.cx === 'bib') dlTo(WBCite.bibtex([ref]), cleanFile(baseName()) + '.bib', 'application/x-bibtex');
    else if (x.dataset.cx === 'ris') dlTo(WBCite.ris([ref]), cleanFile(baseName()) + '.ris', 'application/x-research-info-systems');
    else if (x.dataset.cx === 'find') {
      const msg = $('#cMsg', b); msg.textContent = 'Sucht DOI oder ISBN …';
      const id = WBCite.detect([ref.doi && 'doi ' + ref.doi, ref.isbn && 'ISBN ' + ref.isbn, S.meta.subject, S.meta.keywords, await docText(S.pages.slice(0, 4), 12000)].filter(Boolean).join('\n'));
      if (ref.doi) id.doi = ref.doi; if (ref.isbn && !id.isbn) id.isbn = ref.isbn.replace(/[-\s]/g, '');
      if (!id.doi && !id.isbn) { msg.textContent = 'Keine DOI oder ISBN gefunden. Bitte von Hand ausfüllen oder DOI eintragen.'; return; }
      try {
        msg.textContent = id.doi ? `Schlägt DOI ${id.doi} nach …` : `Schlägt ISBN ${id.isbn} nach …`;
        const got = await WBCite.lookup(id);
        $('.cgrid', b).outerHTML = citeForm({ ...ref, ...Object.fromEntries(Object.entries(got).filter(([, v]) => v && (!Array.isArray(v) || v.length))) });
        msg.textContent = 'Gefunden ✓ Bitte kurz prüfen.'; prev();
      } catch (er) { msg.textContent = 'Nachschlagen fehlgeschlagen: ' + (er.message || er) + (id.doi ? ` (DOI ${id.doi})` : ''); }
    }
  };
}
async function citeQuote(pp, aa) {
  if (!window.WBCite) return;
  const a = aa || selAnnot(), sel = pp || (S.sel && pageById(S.sel.pid));
  const text = a && (a.text || a.comment);
  if (!a || !text) { toast('Erst Text markieren (Textmarker), dann die Markierung auswählen und „Zitieren“ tippen.'); return; }
  if (!S.cite || !S.cite.ref || !S.cite.ref.title) { citeDialog(() => citeQuote(sel, a)); return; }
  const q = WBCite.quote(text, S.cite.ref, citeStyle(), citePage(sel));
  const full = q.foot ? q.text + '\n\n' + q.foot : q.text;
  toast(await WBCite.copy(full) ? `Zitat kopiert: ${q.cite}` : 'Kopieren nicht möglich');
}

/* ---------- 2. Probeklausur ---------- */
const NOTEN = [[95, '1,0'], [90, '1,3'], [85, '1,7'], [80, '2,0'], [75, '2,3'], [70, '2,7'], [65, '3,0'], [60, '3,3'], [55, '3,7'], [50, '4,0']];
const noteOf = pct => (NOTEN.find(([p]) => pct >= p) || [0, '5,0'])[1];
let EXAM_OLD = []; // alte Klausuren dieser Sitzung: [{ name, text }]
async function examOldText(files) {
  const out = [];
  for (const f of files) {
    if (/\.txt$/i.test(f.name)) { out.push({ name: f.name, text: (await f.text()).slice(0, 20000) }); continue; }
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise; let t = '';
    for (let i = 1; i <= Math.min(pdf.numPages, 20); i++) { const c = await (await pdf.getPage(i)).getTextContent(); t += `\n[Seite ${i}]\n` + c.items.map(x => x.str + (x.hasEOL ? '\n' : ' ')).join(''); }
    pdf.destroy();
    if (t.replace(/\[Seite \d+\]|\s/g, '').length < 80) throw new Error(`„${f.name}“ ist ein Scan ohne Text – zuerst öffnen und die Texterkennung (OCR) ausführen.`);
    out.push({ name: f.name, text: t.slice(0, 20000) });
  }
  return out;
}
function examDialog() {
  commitEdit();
  const cards = (S.cards || []).length, ai = aiReady();
  if (!ai && cards < 4) { toast('Für eine Probeklausur zuerst den KI-Assistenten einrichten (Funken-Symbol) oder mindestens 4 Lernkarten anlegen.'); return; }
  const last = (S.exams || []).slice(-3).reverse();
  dialog('Probeklausur', `<p class="note" style="margin:0">${ai ? 'Die KI stellt aus dem Stoff eine Klausur mit Multiple Choice und offenen Fragen zusammen und korrigiert sie danach.' : 'Ohne KI entsteht die Klausur aus deinen Lernkarten (Multiple Choice).'}</p>
    <div class="frow"><label class="fld"><span>Stoff</span><select class="field" id="exSrc">${ai ? '<option value="doc">ganzes Dokument</option><option value="range">bestimmte Seiten</option><option value="marks">meine Markierungen</option>' : ''}${cards >= 4 ? `<option value="cards">meine Lernkarten (${cards})</option>` : ''}</select></label>
    <label class="fld" id="exRangeW" hidden><span>Seiten</span><input class="field" id="exRange" placeholder="z. B. 1-12, 15"></label></div>
    <div class="frow"><label class="fld"><span>Fragen</span><select class="field" id="exN"><option>5</option><option selected>10</option><option>15</option><option>20</option></select></label>
    <label class="fld"><span>Zeit</span><select class="field" id="exT"><option value="0">ohne Limit</option><option value="10">10 Min.</option><option value="20" selected>20 Min.</option><option value="30">30 Min.</option><option value="45">45 Min.</option><option value="60">60 Min.</option><option value="90">90 Min.</option></select></label>
    ${ai ? '<label class="fld"><span>Fragen</span><select class="field" id="exMix"><option value="mix">gemischt</option><option value="mc">nur Multiple Choice</option><option value="open">nur offene Fragen</option></select></label><label class="fld"><span>Niveau</span><select class="field" id="exLvl"><option value="normal">Klausurniveau</option><option value="hard">anspruchsvoll</option><option value="easy">Grundlagen</option></select></label>' : ''}</div>
    ${ai ? `<label class="fld"><span>Alte Klausuren als Vorbild (optional)</span><input class="field" type="file" id="exOld" accept="application/pdf,.pdf,.txt" multiple style="height:auto;padding:6px"></label><p class="note" style="margin:0">Die KI übernimmt Aufgabentypen, Formulierungen und Punkteverteilung der alten Klausuren und stellt neue Aufgaben zu deinem Stoff.${EXAM_OLD.length ? ` Zuletzt verwendet: ${EXAM_OLD.map(x => esc(x.name)).join(', ')}.` : ''}</p>` : ''}
    ${last.length ? `<p class="note" style="margin:6px 0 0">Zuletzt: ${last.map(x => `${new Date(x.at).toLocaleDateString('de-DE')} Note ${x.grade} (${x.pct} %)`).join(' · ')}</p>` : ''}`, 'Klausur erstellen', b => {
    const src = $('#exSrc', b).value, n = +$('#exN', b).value, mins = +$('#exT', b).value, mix = $('#exMix', b) ? $('#exMix', b).value : 'mc', lvl = $('#exLvl', b) ? $('#exLvl', b).value : 'normal', range = $('#exRange', b).value;
    const oldF = $('#exOld', b) ? [...$('#exOld', b).files] : [];
    closeDlg(); examBuild({ src, n, mins, mix, lvl, range, oldF }); return false;
  });
  $('#dlgBody').onchange = () => { $('#exRangeW').hidden = $('#exSrc').value !== 'range'; };
}
async function examBuild(o) {
  let qs = [];
  if (o.src === 'cards') {
    const all = S.cards.filter(c => c.front && c.back);
    qs = [...all].sort(() => Math.random() - 0.5).slice(0, o.n).map(c => {
      const others = all.filter(x => x.id !== c.id && x.back !== c.back).sort(() => Math.random() - 0.5).slice(0, 3).map(x => x.back);
      const opts = [...others, c.back].sort(() => Math.random() - 0.5);
      return { t: 'mc', q: c.front, o: opts, c: opts.indexOf(c.back), pid: c.pid, pts: 1, topic: '' };
    });
  } else {
    busy(true, 'Die KI stellt die Klausur zusammen …');
    try {
      let text = '';
      if (o.src === 'marks') { for (const p of S.pages) { const m = p.annots.filter(a => a.t === 'mark' && a.text).map(a => a.text.trim()); if (m.length) text += `\n[Seite ${S.pages.indexOf(p) + 1}]\n` + m.join('\n'); } }
      else text = await docText(o.src === 'range' ? parseRange(o.range, S.pages.length).map(i => S.pages[i]) : S.pages);
      if (!text.trim()) throw new Error(o.src === 'marks' ? 'Keine Markierungen gefunden.' : 'Kein Text gefunden (bei Scans zuerst die Texterkennung ausführen).');
      if (o.oldF && o.oldF.length) EXAM_OLD = await examOldText(o.oldF);
      const style = EXAM_OLD.length ? `\n\nAlte Klausuren als VORBILD (nicht abschreiben!): Übernimm Aufgabentypen, Formulierungsstil, Verhältnis von Rechen- zu Wissensfragen, typische Operatoren (nenne, erläutere, berechne …) und Punkteverteilung. Stelle NEUE Aufgaben zum Stoff unten, mit anderen Zahlen und Beispielen. Wiederhole keine Aufgabe wörtlich.\n${EXAM_OLD.map(x => `=== ${x.name} ===\n${x.text}`).join('\n').slice(0, 30000)}\n\n=== STOFF ===\n` : '';
      const kinds = o.mix === 'mc' ? 'nur Multiple-Choice-Fragen' : o.mix === 'open' ? 'nur offene Fragen' : 'etwa zwei Drittel Multiple Choice und ein Drittel offene Fragen (Begriffe erklären, Zusammenhänge, kleine Rechnungen)';
      const lvl = { normal: 'auf dem Niveau einer Hochschulklausur', hard: 'anspruchsvoll, mit Transfer- und Anwendungsfragen', easy: 'zu den Grundlagen und Definitionen' }[o.lvl];
      const out = await AIX.ask({ instructions: `Du erstellst eine Probeklausur auf Deutsch ${lvl}. ${kinds}. Nur Inhalte aus dem Text. Antworte NUR mit einem JSON-Array ohne Codeblock. Formate:
{"t":"mc","q":"Frage","o":["A","B","C","D"],"c":Index der richtigen Antwort (0-3),"s":Seitenzahl,"topic":"Thema in 1-3 Wörtern","x":"kurze Begründung"}
{"t":"open","q":"Frage","a":"Musterlösung mit den erwarteten Kernpunkten","pts":Punkte 2-6,"s":Seitenzahl,"topic":"Thema in 1-3 Wörtern"}
Genau ${o.n} Fragen. Falsche Antwortoptionen plausibel, gleich lang wie die richtige, Position der richtigen zufällig.${EXAM_OLD.length ? ' Richte dich beim Stil nach den alten Klausuren; wenn die vor allem offene oder Rechenaufgaben enthalten, stelle entsprechend mehr offene Fragen.' : ''}`, messages: [{ role: 'user', text: style + text }], maxTokens: 6000 });
      qs = aiJson(out).filter(q => q && q.q && ((q.t === 'mc' && Array.isArray(q.o) && q.o.length >= 2 && q.c >= 0 && q.c < q.o.length) || (q.t === 'open' && q.a))).map(q => ({ ...q, pts: q.t === 'mc' ? 1 : Math.max(1, Math.min(10, +q.pts || 3)), pid: (S.pages[(+q.s || 1) - 1] || {}).id || null }));
      busy(false);
    } catch (e) { busy(false); toast(e.setup ? 'Bitte zuerst den KI-Assistenten einrichten.' : 'Klausur konnte nicht erstellt werden: ' + (e.message || e)); return; }
  }
  if (!qs.length) { toast('Es konnten keine Fragen erstellt werden.'); return; }
  examOverlay({ qs, mins: o.mins, title: baseName() });
}
function examOverlay(ex) {
  const el = document.createElement('div'); el.className = 'study exam'; document.body.appendChild(el);
  const ans = ex.qs.map(() => ({ v: null, t: '' }));
  const end = ex.mins ? Date.now() + ex.mins * 60000 : 0;
  let res = null, tm = 0, grading = false;
  const total = ex.qs.reduce((s, q) => s + q.pts, 0);
  const close = () => { clearInterval(tm); el.remove(); document.removeEventListener('keydown', key, true); };
  const clock = () => { const t = el.querySelector('[data-clock]'); if (!t || !end) return; const s = Math.max(0, Math.round((end - Date.now()) / 1000)); t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; t.classList.toggle('warn', s < 120); if (!s && !res && !grading) submit(true); };
  const render = () => {
    if (!res) {
      el.innerHTML = `<div class="sbox xbox"><header><b>Probeklausur</b><span class="note">${esc(ex.title)} · ${ex.qs.length} Aufgaben · ${total} Punkte</span><span class="grow"></span>${end ? `<span class="xclock" data-clock></span>` : ''}<button class="ibtn" data-s="close" title="Abbrechen">✕</button></header>
        <div class="xlist">${ex.qs.map((q, i) => `<section class="xq"><div class="xh"><b>Aufgabe ${i + 1}</b><span class="note">${q.pts} ${q.pts === 1 ? 'Punkt' : 'Punkte'}</span></div><p class="xt">${esc(q.q)}</p>${q.t === 'mc'
          ? `<div class="xopts">${q.o.map((o, k) => `<label class="xopt"><input type="radio" name="x${i}" value="${k}" ${ans[i].v === k ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`
          : `<textarea class="field area" data-a="${i}" rows="4" placeholder="Deine Antwort …">${esc(ans[i].t)}</textarea>`}</section>`).join('')}</div>
        <footer class="xfoot"><span class="note">${ans.filter(a => a.v != null || a.t.trim()).length} von ${ex.qs.length} beantwortet</span><span class="grow"></span><button class="btn primary" data-s="submit">${grading ? 'Wird korrigiert …' : 'Abgeben'}</button></footer></div>`;
      clock(); return;
    }
    const weak = Object.entries(res.topics).filter(([, t]) => t.max && t.got / t.max < 0.6).map(([k]) => k);
    el.innerHTML = `<div class="sbox xbox"><header><b>Ergebnis</b><span class="grow"></span><button class="ibtn" data-s="close">✕</button></header>
      <div class="xres"><div class="xgrade"><b>${res.grade}</b><small>Note</small></div><div><h2>${res.got.toLocaleString('de-DE')} von ${total} Punkten (${res.pct} %)</h2><p class="note">${res.pct >= 50 ? 'Bestanden.' : 'Noch nicht bestanden.'} ${weak.length ? `Noch unsicher: <b>${weak.map(esc).join(', ')}</b>.` : res.pct >= 85 ? 'Sehr gut vorbereitet.' : ''}</p>
      <div class="row2">${res.wrong.length ? `<button class="btn primary" data-s="cards">${icon('cards')}${res.wrong.length} Fehler als Lernkarten</button>` : ''}<button class="btn" data-s="again">Neue Klausur</button><button class="btn" data-s="close">Fertig</button></div></div></div>
      <div class="xlist">${ex.qs.map((q, i) => { const r = res.per[i]; return `<section class="xq ${r.got >= q.pts ? 'ok' : r.got > 0 ? 'part' : 'bad'}"><div class="xh"><b>Aufgabe ${i + 1}</b><span class="note">${r.got.toLocaleString('de-DE')} / ${q.pts}</span>${q.pid ? `<button class="btn sm" data-pg="${q.pid}">Seite ${pageNo(q.pid) || ''}</button>` : ''}</div><p class="xt">${esc(q.q)}</p>${q.t === 'mc'
        ? `<div class="xopts">${q.o.map((o, k) => `<div class="xopt ${k === q.c ? 'right' : k === ans[i].v ? 'wrong' : ''}"><span>${esc(o)}</span></div>`).join('')}</div>${q.x ? `<p class="note">${esc(q.x)}</p>` : ''}`
        : `<p class="xmy"><small>Deine Antwort</small>${esc(ans[i].t || '–')}</p><p class="xsol"><small>Musterlösung</small>${esc(q.a)}</p>${r.fb ? `<p class="note">${esc(r.fb)}</p>` : ''}`}</section>`; }).join('')}</div></div>`;
  };
  const submit = async auto => {
    if (grading) return;
    if (!auto && ans.some(a => a.v == null && !a.t.trim()) && !await ask('Wirklich abgeben?', 'Es sind noch Aufgaben offen.', 'Abgeben', 'Weiter bearbeiten', false)) return;
    grading = true; render();
    const per = ex.qs.map((q, i) => ({ got: q.t === 'mc' ? (ans[i].v === q.c ? q.pts : 0) : 0, fb: '' }));
    const open = ex.qs.map((q, i) => [q, i]).filter(([q]) => q.t === 'open');
    if (open.length) {
      if (aiReady()) {
        try {
          const out = await AIX.ask({ instructions: 'Du korrigierst offene Klausurfragen fair wie eine Dozentin. Vergleiche jede Antwort mit der Musterlösung, vergib Teilpunkte. Antworte NUR mit einem JSON-Array: [{"i":Nummer,"p":Punkte,"f":"kurzes Feedback, was fehlt oder falsch ist (1-2 Sätze)"}].', messages: [{ role: 'user', text: open.map(([q, i]) => `Nummer ${i}\nFrage: ${q.q}\nMusterlösung: ${q.a}\nHöchstpunktzahl: ${q.pts}\nAntwort: ${ans[i].t.trim() || '(keine Antwort)'}`).join('\n\n') }], maxTokens: 2500 });
          for (const g of aiJson(out)) { const k = +g.i; if (per[k] && ex.qs[k].t === 'open') { per[k].got = Math.max(0, Math.min(ex.qs[k].pts, Math.round((+g.p || 0) * 2) / 2)); per[k].fb = String(g.f || ''); } }
        } catch (e) { toast('Die offenen Fragen konnten nicht automatisch korrigiert werden.'); }
      }
    }
    const got = per.reduce((s, r) => s + r.got, 0), pct = Math.round(got / total * 100);
    const topics = {};
    ex.qs.forEach((q, i) => { const t = q.topic || chapterName(q.pid); if (!t) return; topics[t] = topics[t] || { got: 0, max: 0, pid: q.pid || null }; topics[t].got += per[i].got; topics[t].max += q.pts; });
    res = { per, got, pct, grade: noteOf(pct), topics, wrong: ex.qs.filter((q, i) => per[i].got < q.pts) };
    S.exams = [...(S.exams || []), { at: Date.now(), pct, grade: res.grade, n: ex.qs.length, topics: Object.entries(topics).map(([t, v]) => ({ t, got: v.got, max: v.max, pid: v.pid })) }].slice(-20); markDirty();
    if (window.WBStats) WBStats.exam(pct);
    grading = false; clearInterval(tm); render(); el.scrollTop = 0;
  };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (res) close(); } };
  document.addEventListener('keydown', key, true);
  el.addEventListener('change', e => { const r = e.target.closest('input[type=radio]'); if (r) { ans[+r.name.slice(1)].v = +r.value; const f = el.querySelector('.xfoot .note'); if (f) f.textContent = `${ans.filter(a => a.v != null || a.t.trim()).length} von ${ex.qs.length} beantwortet`; } });
  el.addEventListener('input', e => { const t = e.target.closest('[data-a]'); if (t) ans[+t.dataset.a].t = t.value; });
  el.addEventListener('click', async e => {
    const pg = e.target.closest('[data-pg]'); if (pg) { close(); scrollToPage(pageNo(pg.dataset.pg) - 1); return; }
    const s = e.target.closest('[data-s]'); if (!s) return;
    if (s.dataset.s === 'close') { if (res || await ask('Klausur abbrechen?', 'Deine Antworten gehen verloren.', 'Abbrechen', 'Weiter', true)) close(); }
    else if (s.dataset.s === 'submit') submit(false);
    else if (s.dataset.s === 'again') { close(); examDialog(); }
    else if (s.dataset.s === 'cards') {
      pushHist();
      const add = res.wrong.map(q => ({ id: uid('c'), front: q.q, back: q.t === 'mc' ? q.o[q.c] + (q.x ? ' – ' + q.x : '') : q.a, pid: q.pid, ai: true, due: Date.now(), created: Date.now() }));
      S.cards = [...(S.cards || []), ...add]; markDirty(); renderLearn(); s.disabled = true; s.textContent = `${add.length} Lernkarten angelegt ✓`;
    }
  });
  render(); if (end) tm = setInterval(clock, 1000);
}

/* ---------- 3. Mindmap und Kapitel-Zusammenfassung ---------- */
async function mindmapOverlay() {
  commitEdit();
  busy(true, 'Mindmap wird erstellt …');
  let hs = []; try { hs = window.WBConvert ? await findHeadings() : []; } catch (e) { hs = []; }
  busy(false);
  const root = { id: 'root', text: (S.meta.title || baseName()).slice(0, 80), kids: [], lvl: 0, i: 0, y: 0 };
  const flat = [];
  if (hs.length) {
    const stack = [root];
    for (const h of hs) {
      const n = { id: uid('m'), text: h.text.slice(0, 90), kids: [], lvl: h.lvl, i: h.i, y: h.y, pid: h.pid, head: true };
      while (stack.length > 1 && stack[stack.length - 1].lvl >= h.lvl) stack.pop();
      stack[stack.length - 1].kids.push(n); stack.push(n); flat.push(n);
    }
  } else {
    S.pages.forEach((p, i) => { if (p.annots.some(a => (a.t === 'mark' && a.text) || (a.t === 'note' && a.text))) { const n = { id: uid('m'), text: `Seite ${i + 1}`, kids: [], lvl: 1, i, y: 0, pid: p.id, head: true }; root.kids.push(n); flat.push(n); } });
  }
  // Markierungen und Notizen dem passenden Abschnitt zuordnen
  const owner = (i, y) => { let o = root; for (const n of flat) { if (n.i < i || (n.i === i && n.y <= y + 2)) o = n; else break; } return o; };
  S.pages.forEach((p, i) => {
    for (const a of p.annots) {
      if (!((a.t === 'mark' && a.text) || (a.t === 'note' && a.text))) continue;
      const b = bbox(a), o = owner(i, b.y);
      const t = a.text.replace(/\s+/g, ' ').trim();
      o.kids.push({ id: uid('m'), text: t.length > 70 ? t.slice(0, 68) + '…' : t, full: t, kids: [], leaf: true, note: a.t === 'note', pid: p.id, aid: a.id, color: a.color });
    }
  });
  if (!root.kids.length) { toast('Keine Überschriften oder Markierungen gefunden. Markiere wichtige Stellen oder führe bei Scans die Texterkennung aus.'); return; }
  // Layout: von links nach rechts
  const W0 = 210, GAP = 34, LH = 15;
  const ctx = document.createElement('canvas').getContext('2d'); ctx.font = '13px system-ui, sans-serif';
  const lines = t => { const ws = t.split(' '), out = []; let l = ''; for (const w of ws) { const s = l ? l + ' ' + w : w; if (ctx.measureText(s).width > W0 - 22 && l) { out.push(l); l = w; } else l = s; } out.push(l); return out.slice(0, 4); };
  let yy = 0;
  const place = (n, d) => {
    n.d = d; n.ls = lines(n.text); n.h = n.ls.length * LH + 14; n.x = d * (W0 + 60);
    if (!n.kids.length) { n.y0 = yy; yy += n.h + 10; n.cy = n.y0 + n.h / 2; return; }
    n.kids.forEach(k => place(k, d + 1));
    n.cy = (n.kids[0].cy + n.kids[n.kids.length - 1].cy) / 2; n.y0 = n.cy - n.h / 2;
    if (n.y0 < 0) n.y0 = 0;
  };
  place(root, 0);
  const all = []; const walk = n => { all.push(n); n.kids.forEach(walk); }; walk(root);
  const maxX = Math.max(...all.map(n => n.x)) + W0 + GAP, maxY = Math.max(yy, ...all.map(n => n.y0 + n.h)) + GAP;
  const PAL = ['#1f4fd8', '#0f8a6a', '#b4561b', '#8a3ffc', '#c4352b', '#0072b1', '#7a6a00'];
  let ci = 0; root.kids.forEach(k => { const c = PAL[ci++ % PAL.length]; const paint = n => { n.col = n.col || c; n.kids.forEach(paint); }; k.col = c; paint(k); });
  const svgOf = () => `<svg xmlns="http://www.w3.org/2000/svg" class="mmsvg" viewBox="${-GAP} ${-GAP} ${maxX + GAP} ${maxY + GAP}" width="${maxX + 2 * GAP}" height="${maxY + 2 * GAP}" font-family="system-ui, sans-serif">
    <rect x="${-GAP}" y="${-GAP}" width="${maxX + 2 * GAP}" height="${maxY + 2 * GAP}" fill="#ffffff"/>
    ${all.filter(n => n !== root || true).flatMap(n => n.kids.map(k => `<path d="M${n.x + W0} ${n.cy} C${n.x + W0 + 30} ${n.cy} ${k.x - 30} ${k.cy} ${k.x} ${k.cy}" fill="none" stroke="${k.col || '#9aa3b2'}" stroke-opacity=".55" stroke-width="${n === root ? 2.5 : 1.6}"/>`)).join('')}
    ${all.map(n => `<g class="mmn${n.leaf ? ' leaf' : ''}" data-n="${n.id}" style="cursor:pointer"><rect x="${n.x}" y="${n.y0}" width="${W0}" height="${n.h}" rx="${n.leaf ? 6 : 10}" fill="${n === root ? '#1b2130' : n.leaf ? (n.note ? '#fff8d6' : '#ffffff') : n.col}" fill-opacity="${n === root || n.leaf ? 1 : n.d === 1 ? 1 : 0.14}" stroke="${n.leaf ? (n.note ? '#e0c24a' : n.col || '#cfd5df') : n.col || '#1b2130'}" stroke-width="${n.leaf ? 1 : 1.4}"/>${n.ls.map((l, k) => `<text x="${n.x + 11}" y="${n.y0 + 18 + k * LH}" font-size="${n === root ? 14 : 12.5}" font-weight="${n.leaf ? 400 : 600}" fill="${n === root || (!n.leaf && n.d === 1) ? '#ffffff' : '#1b2130'}">${esc(l)}</text>`).join('')}${n.pid && !n.leaf ? `<text x="${n.x + W0 - 8}" y="${n.y0 + n.h - 6}" font-size="9.5" text-anchor="end" fill="${n.d === 1 ? '#ffffffcc' : '#5f6878'}">S. ${pageNo(n.pid) || ''}</text>` : ''}</g>`).join('')}</svg>`;
  const el = document.createElement('div'); el.className = 'study mmap';
  el.innerHTML = `<div class="sbox mbox"><header><b>Mindmap</b><span class="note">${hs.length ? `${hs.length} Überschriften` : 'nach Seiten'} · ${all.filter(n => n.leaf).length} Markierungen und Notizen</span><span class="grow"></span>
    <button class="ibtn" data-m="out" title="Verkleinern">−</button><button class="ibtn" data-m="in" title="Vergrößern">+</button>
    <button class="btn" data-m="png">${icon('image')}Als Bild</button>${aiReady() && hs.length ? `<button class="btn" data-m="sumall">${icon('spark')}Alle Kapitel zusammenfassen</button>` : ''}<button class="ibtn" data-m="close" title="Schließen (Esc)">✕</button></header>
    <div class="mmwrap"><div class="mmstage">${svgOf()}</div><aside class="mmside" hidden></aside></div></div>`;
  document.body.appendChild(el);
  let z = 1; const stage = $('.mmstage', el), svg = () => $('svg', stage);
  const zoom = f => { z = clamp(z * f, 0.3, 2.5); const s = svg(); s.style.width = (maxX + 2 * GAP) * z + 'px'; s.style.height = (maxY + 2 * GAP) * z + 'px'; };
  zoom(Math.min(1, ($('.mmwrap', el).clientWidth - 20) / (maxX + 2 * GAP)) / 1);
  const byId = new Map(all.map(n => [n.id, n]));
  const close = () => { el.remove(); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } };
  document.addEventListener('keydown', key, true);
  // Text eines Abschnitts: von der Überschrift bis zur nächsten gleich hohen oder höheren
  const sectionText = async n => {
    const k = flat.indexOf(n), next = flat.slice(k + 1).find(m => m.lvl <= n.lvl);
    let t = '';
    for (let i = n.i; i <= (next ? next.i : S.pages.length - 1); i++) {
      const p = S.pages[i];
      try {
        const r = await WBConvert._linesOf(proxyOf(p));
        for (const l of r.lines) { if (i === n.i && l.y < n.y - 2) continue; if (next && i === next.i && l.y >= next.y - 2) continue; t += l.text.replace(/\t/g, ' ') + '\n'; }
      } catch (e) { /* weiter */ }
      if (t.length > 16000) break;
    }
    return t.trim();
  };
  const side = $('.mmside', el);
  const showSide = async n => {
    side.hidden = false;
    side.innerHTML = `<h3>${esc(n.leaf ? (n.note ? 'Notiz' : 'Markierung') : n.text)}</h3>${n.leaf ? `<p>${esc(n.full || n.text)}</p>` : ''}<div class="row2">${n.pid ? `<button class="btn" data-m="goto" data-id="${n.id}">Zur Seite ${pageNo(n.pid) || ''}</button>` : ''}${!n.leaf && n.head && aiReady() ? `<button class="btn primary" data-m="sum" data-id="${n.id}">${icon('spark')}Zusammenfassen</button>` : ''}</div><div class="mmsum"></div>`;
    if (!n.leaf && n.head && !aiReady()) side.insertAdjacentHTML('beforeend', '<p class="note">Mit eingerichteter KI (Funken-Symbol) gibt es hier eine Zusammenfassung des Kapitels.</p>');
  };
  const summarize = async (n, box) => {
    box.innerHTML = '<p class="note"><span class="spin"></span> Die KI fasst zusammen …</p>';
    try {
      const t = await sectionText(n);
      if (!t) throw new Error('Kein Text in diesem Abschnitt.');
      const out = await AIX.ask({ instructions: 'Fasse den Abschnitt eines Skripts für die Klausurvorbereitung auf Deutsch zusammen: 3–7 Stichpunkte mit den wichtigsten Begriffen, Definitionen und Zusammenhängen. Nur Inhalte aus dem Text. Markdown-Stichpunkte, keine Einleitung.', messages: [{ role: 'user', text: `Abschnitt: ${n.text}\n\n${t}` }], maxTokens: 900 });
      n.sum = out.trim();
      box.innerHTML = `<div class="tx">${aiMd(n.sum)}</div><div class="row2"><button class="btn sm" data-m="sumcopy" data-id="${n.id}">${icon('copy')}Kopieren</button><button class="btn sm" data-m="sumnote" data-id="${n.id}">${icon('note')}Als Notiz</button></div>`;
    } catch (e) { box.innerHTML = `<p class="note">Zusammenfassen fehlgeschlagen: ${esc(e.message || e)}</p>`; }
  };
  el.addEventListener('click', async e => {
    const g = e.target.closest('[data-n]');
    if (g) { const n = byId.get(g.dataset.n); $$('.mmn.on', el).forEach(x => x.classList.remove('on')); g.classList.add('on'); if (n === root) { side.hidden = true; return; } showSide(n); return; }
    const m = e.target.closest('[data-m]'); if (!m) return;
    const n = m.dataset.id && byId.get(m.dataset.id);
    if (m.dataset.m === 'close') close();
    else if (m.dataset.m === 'in') zoom(1.2);
    else if (m.dataset.m === 'out') zoom(1 / 1.2);
    else if (m.dataset.m === 'goto' && n) { close(); scrollToPage(pageNo(n.pid) - 1); if (n.aid) setTimeout(() => gotoAnnot(n.aid), 150); }
    else if (m.dataset.m === 'sum' && n) summarize(n, $('.mmsum', side));
    else if (m.dataset.m === 'sumcopy' && n) toast(await writeSysClip(aiPlain(n.sum)) ? 'Zusammenfassung kopiert' : 'Kopieren nicht möglich');
    else if (m.dataset.m === 'sumnote' && n) {
      const p = pageById(n.pid) || S.pages[0], [W] = dims(p);
      pushHist(); p.annots.push({ id: uid(), t: 'note', x: W - NOTE - 18, y: Math.max(18, (n.y || 40) - 10), color: '#ffd400', text: `Zusammenfassung: ${n.text}\n\n${aiPlain(n.sum)}` }); drawAnnots(p); markDirty(); toast('Als Notiz an der Überschrift angeheftet');
    }
    else if (m.dataset.m === 'png') {
      const s = svg().cloneNode(true); s.removeAttribute('style');
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(s)); await img.decode();
      const k = Math.min(2, 8000 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(bl => { bl.arrayBuffer().then(ab => dlTo(new Uint8Array(ab), cleanFile(baseName()) + ' – Mindmap.png', 'image/png')); }, 'image/png');
    }
    else if (m.dataset.m === 'sumall') {
      const top = flat.filter(x => x.lvl === Math.min(...flat.map(f => f.lvl))).slice(0, 14);
      if (!await ask('Alle Kapitel zusammenfassen?', `Die KI fasst ${top.length} Kapitel zusammen und fügt das Ergebnis als neue Seite hinter der aktuellen ein. Das dauert etwas.`, 'Los', 'Abbrechen', false)) return;
      m.disabled = true; let md = `# Zusammenfassung: ${root.text}\n`;
      for (let k = 0; k < top.length; k++) {
        m.textContent = `Kapitel ${k + 1} von ${top.length} …`;
        try {
          const t = await sectionText(top[k]); if (!t) continue;
          const out = await AIX.ask({ instructions: 'Fasse diesen Abschnitt eines Skripts für die Klausurvorbereitung auf Deutsch in 3–6 Stichpunkten zusammen. Nur Inhalte aus dem Text. Markdown-Stichpunkte, keine Überschrift, keine Einleitung.', messages: [{ role: 'user', text: t }], maxTokens: 700 });
          md += `\n## ${top[k].text} (S. ${top[k].i + 1})\n${out.trim()}\n`;
        } catch (er) { md += `\n## ${top[k].text}\n- (nicht zusammengefasst)\n`; }
      }
      close();
      busy(true, 'Seite wird erstellt …');
      try { await insertPdfBytes(await aiPagePdf(md), 'Zusammenfassung.pdf'); busy(false); toast('Zusammenfassung als neue Seite eingefügt'); }
      catch (er) { busy(false); toast('Seite konnte nicht erstellt werden.'); }
    }
  });
  // Ziehen zum Verschieben
  const wrap = $('.mmwrap', el); let dr = null;
  wrap.addEventListener('pointerdown', e => { if (e.target.closest('[data-n],.mmside')) return; dr = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => { if (!dr) return; stage.scrollLeft = dr.l - (e.clientX - dr.x); stage.scrollTop = dr.t - (e.clientY - dr.y); });
  stage.addEventListener('pointerup', () => { dr = null; });
  stage.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false });
}

/* ---------- 4. Lernstatistik und Pomodoro ---------- */
const STU = { last: Date.now(), tick: 0 };
function statsBind() {
  if (!window.WBStats) return;
  const act = () => { STU.last = Date.now(); };
  ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, act, { passive: true, capture: true }));
  viewer.addEventListener('scroll', act, { passive: true });
  STU.tick = setInterval(() => {
    if (document.hidden || S.sample || !S.pages.length || S.renderMode) return;
    if (Date.now() - STU.last > 120000 && !(REC && REC.mr)) return;
    WBStats.tick(S.lib ? S.lib.id : 'f:' + S.docName, baseName(), 15);
  }, 15000);
  pomoResume();
}
const POMO = { t: 0, el: null };
const pomoState = () => { try { return JSON.parse(lsGet('pdfwb.pomo') || 'null'); } catch (e) { return null; } };
function pomoBeep() {
  try { const ac = new (window.AudioContext || window.webkitAudioContext)(); [0, 0.25, 0.5].forEach(d => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, ac.currentTime + d); g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d + 0.2); o.connect(g).connect(ac.destination); o.start(ac.currentTime + d); o.stop(ac.currentTime + d + 0.22); }); setTimeout(() => ac.close(), 1200); } catch (e) { /* kein Ton */ }
}
function pomoNotify(title, body) {
  pomoBeep(); toast(title + ' ' + body);
  try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch (e) { /* egal */ }
}
function pomoStart(work = 25, brk = 5) {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  lsSet('pdfwb.pomo', JSON.stringify({ phase: 'work', end: Date.now() + work * 60000, work, brk, n: 0 }));
  pomoResume(); toast(`Pomodoro läuft: ${work} Minuten konzentriert lernen`);
}
function pomoStop() { try { localStorage.removeItem('pdfwb.pomo'); } catch (e) { /* egal */ } clearInterval(POMO.t); if (POMO.el) { POMO.el.remove(); POMO.el = null; } }
function pomoResume() {
  const st = pomoState(); clearInterval(POMO.t);
  if (!st) { if (POMO.el) { POMO.el.remove(); POMO.el = null; } return; }
  if (!POMO.el) {
    POMO.el = document.createElement('div'); POMO.el.className = 'pomochip';
    POMO.el.innerHTML = `<span class="pdot"></span><b data-pt></b><small data-pp></small><button class="ibtn" data-pm="skip" title="Phase beenden">⏭</button><button class="ibtn" data-pm="stop" title="Pomodoro beenden">✕</button>`;
    document.body.appendChild(POMO.el);
    POMO.el.addEventListener('click', e => { const b = e.target.closest('[data-pm]'); if (!b) return; if (b.dataset.pm === 'stop') pomoStop(); else { const s = pomoState(); if (s) { s.end = Date.now(); lsSet('pdfwb.pomo', JSON.stringify(s)); pomoTick(); } } });
  }
  const pomoTick = () => {
    const s = pomoState(); if (!s) { pomoStop(); return; }
    let left = Math.round((s.end - Date.now()) / 1000);
    if (left <= 0) {
      if (s.phase === 'work') { s.n = (s.n || 0) + 1; if (window.WBStats) WBStats.pomo(); s.phase = 'break'; s.end = Date.now() + (s.n % 4 === 0 ? s.brk * 3 : s.brk) * 60000; pomoNotify('Pause!', s.n % 4 === 0 ? `${s.n} Pomodoros geschafft – jetzt eine längere Pause.` : `Pomodoro ${s.n} geschafft. ${s.brk} Minuten Pause.`); }
      else { s.phase = 'work'; s.end = Date.now() + s.work * 60000; pomoNotify('Weiter geht’s', `Nächster Pomodoro: ${s.work} Minuten.`); }
      lsSet('pdfwb.pomo', JSON.stringify(s)); left = Math.round((s.end - Date.now()) / 1000);
    }
    POMO.el.classList.toggle('brk', s.phase === 'break');
    $('[data-pt]', POMO.el).textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('[data-pp]', POMO.el).textContent = s.phase === 'work' ? `Lernen · ${(s.n || 0) + 1}.` : 'Pause';
  };
  pomoTick(); POMO.t = setInterval(pomoTick, 1000);
}
function studyStatsDialog() {
  if (!window.WBStats) return;
  const ex = (S.exams || []).slice(-5).reverse(), due = cardsDue().length, run = pomoState();
  dialog('Lernstatistik', `${WBStats.html()}
    <h4 class="lh">Pomodoro</h4><p class="note" style="margin:0 0 6px">Konzentriert lernen, dann kurz Pause. Nach vier Runden gibt es eine längere Pause. Der Timer läuft weiter, auch wenn du das Dokument wechselst.</p>
    <div class="row2">${run ? `<button class="btn" data-ps="stop">Pomodoro beenden</button>` : `<button class="btn primary" data-ps="25">${icon('timer')}25 / 5 Minuten</button><button class="btn" data-ps="50">50 / 10 Minuten</button>`}</div>
    <h4 class="lh">Dieses Dokument</h4><p class="note" style="margin:0">${(S.cards || []).length} Lernkarten, davon ${due} fällig${ex.length ? ` · Probeklausuren: ${ex.map(x => `Note ${x.grade} (${x.pct} %, ${new Date(x.at).toLocaleDateString('de-DE')})`).join(', ')}` : ''}.</p>
    <div class="row2" style="margin-top:8px">${due ? `<button class="btn" data-ps="learn">${icon('cards')}Fällige Karten lernen</button>` : ''}<button class="btn" data-ps="exam">${icon('exam')}Probeklausur</button></div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true; $('#dlg .card').classList.add('wide');
  $('#dlgBody').onclick = e => {
    const b = e.target.closest('[data-ps]'); if (!b) return; const k = b.dataset.ps;
    closeDlg();
    if (k === 'stop') pomoStop(); else if (k === '25') pomoStart(25, 5); else if (k === '50') pomoStart(50, 10); else if (k === 'learn') studyOverlay('learn'); else if (k === 'exam') examDialog();
  };
}

/* ---------- 5. Formel als LaTeX ---------- */
function pickArea(hint) {
  return new Promise(resolve => {
    const ov = document.createElement('div'); ov.className = 'areapick';
    ov.innerHTML = `<div class="aphint">${esc(hint)} <button class="btn sm" data-ap="no">Abbrechen</button></div>`;
    document.body.appendChild(ov);
    let st = null, box = null;
    const done = v => { ov.remove(); if (box) box.remove(); document.removeEventListener('keydown', key, true); resolve(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(null); } };
    document.addEventListener('keydown', key, true);
    ov.addEventListener('click', e => { if (e.target.closest('[data-ap]')) done(null); });
    ov.addEventListener('pointerdown', e => {
      if (e.target.closest('.aphint')) return;
      ov.style.pointerEvents = 'none'; const under = document.elementFromPoint(e.clientX, e.clientY); ov.style.pointerEvents = '';
      const pg = under && under.closest('.page'); if (!pg) return;
      const p = pageById(pg.dataset.id), el = els.get(p.id); if (!el) return;
      const r = el.svg.getBoundingClientRect();
      st = { p, r, x: e.clientX, y: e.clientY };
      box = document.createElement('div'); box.className = 'apbox'; document.body.appendChild(box);
      ov.setPointerCapture(e.pointerId); e.preventDefault();
    });
    ov.addEventListener('pointermove', e => {
      if (!st) return;
      const x0 = clamp(Math.min(st.x, e.clientX), st.r.left, st.r.right), x1 = clamp(Math.max(st.x, e.clientX), st.r.left, st.r.right);
      const y0 = clamp(Math.min(st.y, e.clientY), st.r.top, st.r.bottom), y1 = clamp(Math.max(st.y, e.clientY), st.r.top, st.r.bottom);
      Object.assign(box.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
      st.cur = { x0, y0, x1, y1 };
    });
    ov.addEventListener('pointerup', () => {
      if (!st || !st.cur) return;
      const { x0, y0, x1, y1 } = st.cur, z = S.zoom;
      if (x1 - x0 < 8 || y1 - y0 < 8) { st = null; if (box) { box.remove(); box = null; } return; }
      done({ p: st.p, x: (x0 - st.r.left) / z, y: (y0 - st.r.top) / z, w: (x1 - x0) / z, h: (y1 - y0) / z });
    });
  });
}
async function regionImage(p, a, maxSide = 1600) {
  const proxy = proxyOf(p), k = clamp(maxSide / Math.max(a.w, a.h), 1, 6);
  const vp = proxy.getViewport({ scale: k, rotation: rotOf(p), offsetX: -a.x * k, offsetY: -a.y * k });
  const c = document.createElement('canvas'); c.width = Math.ceil(a.w * k); c.height = Math.ceil(a.h * k);
  const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  await proxy.render({ canvasContext: ctx, viewport: vp }).promise;
  const own = p.annots.filter(x => { const b = bbox(x); return b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y; });
  if (own.length) {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="${a.x} ${a.y} ${a.w} ${a.h}">${own.map(annotSVG).join('')}</svg>`);
    try { await img.decode(); ctx.drawImage(img, 0, 0); } catch (e) { /* ohne eigene Elemente */ }
  }
  return c;
}
let katexP = null;
function loadKatex() {
  if (window.katex) return Promise.resolve(window.katex);
  if (!katexP) katexP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = (window.WB_CONFIG && WB_CONFIG.katexScript) || 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js'; s.onload = () => res(window.katex); s.onerror = () => { katexP = null; rej(new Error('Formel-Vorschau nicht verfügbar (offline?)')); }; document.head.appendChild(s); });
  return katexP;
}
async function formulaTool() {
  commitEdit();
  if (!aiReady()) { toast('Formeln erkennt die KI. Bitte zuerst den KI-Assistenten einrichten (Funken-Symbol oben).'); return; }
  const area = await pickArea('Zieh einen Rahmen um die Formel (gedruckt oder handschriftlich).');
  if (!area) return;
  busy(true, 'Formel wird gelesen …');
  let tex = '';
  try {
    const c = await regionImage(area.p, area);
    tex = await AIX.ask({ instructions: 'Du wandelst Formeln aus Bildern in LaTeX um. Antworte NUR mit dem LaTeX-Code ohne $-Zeichen, ohne Codeblock, ohne Erklärung. Mehrere Zeilen als aligned-Umgebung. Text in Formeln mit \\text{}.', messages: [{ role: 'user', text: 'Formel als LaTeX:', images: [c.toDataURL('image/png')] }], maxTokens: 800 });
    tex = String(tex).replace(/^```\w*\n?|```$/g, '').replace(/^\$+|\$+$/g, '').replace(/^\\\[|\\\]$/g, '').trim();
    busy(false);
  } catch (e) { busy(false); toast('Formel konnte nicht gelesen werden: ' + (e.message || e)); return; }
  let K = null; try { K = await loadKatex(); } catch (e) { K = null; }
  dialog('Formel als LaTeX', `<p class="note" style="margin:0">Bitte prüfen. Änderungen siehst du sofort in der Vorschau.</p>
    <textarea class="field area mono" id="fxTex" rows="4" spellcheck="false">${esc(tex)}</textarea>
    <div class="fxprev" id="fxPrev"></div>
    <div class="row2"><button type="button" class="btn" data-fx="tex">${icon('copy')}LaTeX kopieren</button><button type="button" class="btn" data-fx="word" ${K ? '' : 'disabled'}>Für Word kopieren</button><button type="button" class="btn" data-fx="md">Für Notion/Markdown ($$)</button></div>
    <p class="note" style="margin:4px 0 0">„Für Word“ kopiert MathML: in Word einfügen, es wird automatisch eine bearbeitbare Formel.</p>`, 'Als Text einfügen', b => {
    const t = $('#fxTex', b).value.trim(); if (!t) return false;
    const p = area.p; pushHist();
    const a = { id: uid(), t: 'text', x: area.x, y: area.y + area.h + 6, text: t, color: '#1b2130', size: 10, font: 'JetBrainsMono', bold: false };
    p.annots.push(a); drawAnnots(p); markDirty(); toast('LaTeX unter der Formel eingefügt');
  });
  $('#dlg .card').classList.add('wide');
  const b = $('#dlgBody');
  const prev = () => { const t = $('#fxTex', b).value; if (!K) { $('#fxPrev', b).innerHTML = '<span class="note">Vorschau nicht verfügbar</span>'; return; } try { $('#fxPrev', b).innerHTML = K.renderToString(t, { displayMode: true, output: 'mathml', throwOnError: true }); } catch (e) { $('#fxPrev', b).innerHTML = `<span class="note">LaTeX-Fehler: ${esc(e.message.replace(/^KaTeX parse error: /, ''))}</span>`; } };
  b.oninput = prev; prev();
  b.onclick = async e => {
    const x = e.target.closest('[data-fx]'); if (!x) return; const t = $('#fxTex', b).value.trim();
    if (x.dataset.fx === 'tex') toast(await writeSysClip(t) ? 'LaTeX kopiert' : 'Kopieren nicht möglich');
    else if (x.dataset.fx === 'md') toast(await writeSysClip(`$$\n${t}\n$$`) ? 'Kopiert' : 'Kopieren nicht möglich');
    else if (x.dataset.fx === 'word' && K) { try { const ml = K.renderToString(t, { output: 'mathml', displayMode: true }).replace(/^<span class="katex(-display)?">|<\/span>$/g, '').replace(/^<span class="katex">|<\/span>$/g, ''); const math = (ml.match(/<math[\s\S]*<\/math>/) || [ml])[0].replace(/<annotation[\s\S]*?<\/annotation>/, '').replace(/<semantics>|<\/semantics>/g, ''); toast(await writeSysClip(math) ? 'MathML kopiert – in Word einfügen' : 'Kopieren nicht möglich'); } catch (er) { toast('LaTeX-Fehler: ' + er.message); } }
  };
}

/* ---------- 6. E-Rechnung ansehen ---------- */
const EINV_NOTED = new Set();
async function einvoiceCheck() {
  if (window.WBLazy) await WBLazy.ready;
  if (!window.WBEInvoice || !S.pages.length) return;
  const src = S.sources.get(S.pages[0].src); if (!src || !src.pdf || EINV_NOTED.has(src.id)) return;
  EINV_NOTED.add(src.id);
  const f = await WBEInvoice.fromPdf(src.pdf).catch(() => null);
  if (!f) return;
  S.einv = f;
  pill(`${icon('xml')}<span>Diese PDF enthält eine E-Rechnung (${esc(f.name)})</span><button class="btn sm" data-x="show">Daten anzeigen</button><button class="ibtn" data-x="no" aria-label="Schließen">✕</button>`, k => { pill(null); if (k === 'show') einvoiceView(f.xml, f.name); });
}
function einvoiceView(xml, name) {
  let m; try { m = WBEInvoice.parse(xml); } catch (e) { toast(e.message || String(e)); return; }
  const epc = WBEInvoice.epc(m);
  let qr = '';
  if (epc && window.qrcode) { try { const q = window.qrcode(0, 'M'); q.addData(epc); q.make(); const n = q.getModuleCount(); let d = ''; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`; qr = `<div class="einv-qr"><svg viewBox="0 0 ${n + 4} ${n + 4}" width="132" height="132"><rect width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${d}"/></svg><small>GiroCode: mit der Banking-App scannen</small></div>`; } catch (e) { qr = ''; } }
  dialog('E-Rechnung', WBEInvoice.html(m).replace('</div>\n      <table', `</div>${qr}<table`) + `<div class="row2"><button type="button" class="btn" data-ev="pdf">${icon('save')}Lesbare PDF speichern</button><button type="button" class="btn" data-ev="open">Als Dokument öffnen</button><button type="button" class="btn" data-ev="xml">XML speichern</button><button type="button" class="btn" data-ev="csv">Für Buchhaltung (CSV)</button></div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true; $('#dlg .card').classList.add('wide');
  $('#dlgBody').onclick = async e => {
    const x = e.target.closest('[data-ev]'); if (!x) return;
    const nm = cleanFile(`${WBEInvoice.TYPE[m.type] || 'Rechnung'} ${m.no} ${(m.seller && m.seller.name) || ''}`);
    if (x.dataset.ev === 'xml') dlTo(new TextEncoder().encode(xml), name && /\.xml$/i.test(name) && !/^factur-x/i.test(name) ? name : nm + '.xml', 'application/xml');
    else if (x.dataset.ev === 'pdf') saveBytes(await WBEInvoice.toPdf(m), nm + '.pdf');
    else if (x.dataset.ev === 'open') { closeDlg(); await openFiles([new File([await WBEInvoice.toPdf(m)], nm + '.pdf', { type: 'application/pdf' })], 'replace'); }
    else if (x.dataset.ev === 'csv') {
      const f2 = n => (+n || 0).toFixed(2).replace('.', ',');
      const rows = [['Belegdatum', 'Rechnungsnummer', 'Lieferant', 'USt-IdNr.', 'Netto', 'USt', 'Brutto', 'Fällig', 'IBAN', 'Verwendungszweck'], [m.date ? m.date.toLocaleDateString('de-DE') : '', m.no, (m.seller && m.seller.name) || '', (m.seller && m.seller.vatId) || '', f2(m.net), f2(m.tax), f2(m.gross), m.due ? m.due.toLocaleDateString('de-DE') : '', m.iban, m.payRef || m.no]];
      dlTo(new TextEncoder().encode('﻿' + rows.map(r => r.map(c => /[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(';')).join('\r\n')), nm + '.csv', 'text/csv');
    }
  };
}
function einvoiceOpen() {
  if (S.einv) { einvoiceView(S.einv.xml, S.einv.name); return; }
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xml,application/xml,text/xml,.pdf,application/pdf';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    if (/\.pdf$/i.test(f.name)) {
      const pdf = await PDFJS.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
      const x = await WBEInvoice.fromPdf(pdf); pdf.destroy();
      if (!x) { toast('In dieser PDF steckt keine E-Rechnung.'); return; }
      einvoiceView(x.xml, x.name);
    } else einvoiceView(await f.text(), f.name);
  };
  inp.click();
}
async function openEInvoiceXml(f) {
  const xml = await f.text();
  let m; try { m = WBEInvoice.parse(xml); } catch (e) { toast(e.message || String(e)); return; }
  const nm = cleanFile(`${WBEInvoice.TYPE[m.type] || 'Rechnung'} ${m.no} ${(m.seller && m.seller.name) || ''}`);
  await openFiles([new File([await WBEInvoice.toPdf(m)], nm + '.pdf', { type: 'application/pdf' })], 'replace');
  S.einv = { xml, name: f.name };
  setTimeout(() => einvoiceView(xml, f.name), 300);
}

/* ---------- 7. Serienbrief ---------- */
const PH = /\{\{?\s*([^{}\n]{1,40}?)\s*\}?\}/g;
function mmFill(text, row) { return String(text).replace(PH, (m, k) => { const key = Object.keys(row).find(c => c.toLowerCase() === k.toLowerCase()); return key != null ? row[key] : m; }); }
function mmPlaceholders() {
  const set = new Set();
  for (const p of S.pages) for (const a of p.annots) if ((a.t === 'text' || a.t === 'note') && a.text) for (const m of a.text.matchAll(PH)) set.add(m[1].trim());
  return [...set];
}
function mailMergeDialog() {
  commitEdit();
  let tab = null, idx = 0, prevOn = false;
  const orig = new Map();
  const restore = () => { for (const p of S.pages) { let ch = false; for (const a of p.annots) if (orig.has(a.id)) { a.text = orig.get(a.id); ch = true; } if (ch) drawAnnots(p); } orig.clear(); prevOn = false; };
  const preview = () => {
    if (!tab) return; restore(); prevOn = true;
    const row = tab.rows[idx];
    for (const p of S.pages) { let ch = false; for (const a of p.annots) if ((a.t === 'text' || a.t === 'note') && a.text && PH.test(a.text)) { PH.lastIndex = 0; orig.set(a.id, a.text); a.text = mmFill(a.text, row); ch = true; } PH.lastIndex = 0; if (ch) drawAnnots(p); }
  };
  const fieldNames = () => { const out = []; for (const f of S.forms.values()) for (const x of (f.fields || f || [])) if (x && x.name) out.push(x.name); return out; };
  const render = () => {
    const ph = mmPlaceholders(), fn = (() => { try { return fieldNames(); } catch (e) { return []; } })();
    const cols = tab ? tab.cols : [];
    const miss = ph.filter(p => !cols.some(c => c.toLowerCase() === p.toLowerCase()));
    const fMatch = fn.filter(n => cols.some(c => c.toLowerCase() === n.toLowerCase()));
    $('#dlgBody').innerHTML = `<p class="note" style="margin:0">Platzhalter wie <code>{Name}</code> in Textfeldern werden pro Zeile einer Tabelle (CSV oder Excel) ersetzt. Formularfelder mit gleichem Namen wie eine Spalte werden ebenfalls ausgefüllt.</p>
      <div class="row2"><button type="button" class="btn" data-mm="file">${icon('open')}${tab ? 'Andere Tabelle …' : 'Tabelle wählen (CSV, Excel) …'}</button>${tab ? `<span class="note">${esc(tab.name)}: ${tab.rows.length} Zeilen, ${cols.length} Spalten</span>` : ''}</div>
      ${tab ? `<div class="mmcols">${cols.map(c => `<button type="button" class="chip" data-ins="${esc(c)}" title="Als Platzhalter auf der aktuellen Seite einfügen">{${esc(c)}}</button>`).join('')}</div><p class="note" style="margin:2px 0 0">Spalte antippen fügt den Platzhalter auf der aktuellen Seite ein. Danach an die richtige Stelle ziehen.</p>` : ''}
      <p class="note">${ph.length ? `Im Dokument: ${ph.map(p => `<code${miss.includes(p) ? ' class="bad"' : ''}>{${esc(p)}}</code>`).join(' ')}${miss.length && tab ? ` – <b>${miss.length} ohne passende Spalte</b>` : ''}` : 'Noch keine Platzhalter im Dokument.'}${fMatch.length ? ` · Formularfelder: ${fMatch.map(esc).join(', ')}` : ''}</p>
      ${tab ? `<div class="mmnav"><label class="chkrow"><input type="checkbox" id="mmPrev" ${prevOn ? 'checked' : ''}> Vorschau im Dokument</label><button type="button" class="ibtn" data-mm="prev">‹</button><span>${idx + 1} / ${tab.rows.length}</span><button type="button" class="ibtn" data-mm="next">›</button><span class="note">${esc(Object.values(tab.rows[idx]).slice(0, 3).join(' · '))}</span></div>
      <div class="frow"><label class="fld"><span>Ergebnis</span><select class="field" id="mmOut"><option value="one">Eine PDF mit allen Briefen</option><option value="zip">Eine PDF je Zeile (ZIP)</option></select></label>
      <label class="fld"><span>Dateiname je Zeile</span><input class="field" id="mmName" value="${esc(lsGet('pdfwb.mmname') || `${baseName()} {${cols[0]}}`)}"></label></div>` : ''}`;
  };
  dialog('Serienbrief', '', 'Erstellen', () => {
    if (!tab) { toast('Bitte zuerst eine Tabelle wählen.'); return false; }
    const wasPrev = prevOn; restore();
    if (!mmPlaceholders().length && !(() => { try { return fieldNames().length; } catch (e) { return 0; } })()) { toast('Im Dokument gibt es noch keine Platzhalter.'); if (wasPrev) preview(); return false; }
    const out = $('#mmOut').value, pat = $('#mmName').value.trim() || baseName();
    lsSet('pdfwb.mmname', pat); restore(); closeDlg();
    mailMergeRun(tab, out, pat); return false;
  });
  $('#dlg .card').classList.add('wide');
  const cancel = $('#dlgCancel'), oldCancel = cancel.onclick; cancel.onclick = () => { restore(); oldCancel(); };
  render();
  $('#dlgBody').onchange = e => { if (e.target.id === 'mmPrev') { if (e.target.checked) preview(); else restore(); } };
  $('#dlgBody').onclick = async e => {
    const ins = e.target.closest('[data-ins]');
    if (ins) { const was = prevOn; restore(); insertTextAnnot(`{${ins.dataset.ins}}`); if (was) preview(); render(); return; }
    const x = e.target.closest('[data-mm]'); if (!x) return;
    if (x.dataset.mm === 'file') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.csv,.tsv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { const t = await WBConvert.readTable(f); tab = { ...t, name: f.name }; idx = 0; render(); } catch (er) { toast(er.message || String(er)); } };
      inp.click();
    } else if (x.dataset.mm === 'prev' || x.dataset.mm === 'next') { idx = (idx + (x.dataset.mm === 'next' ? 1 : -1) + tab.rows.length) % tab.rows.length; if (prevOn) preview(); render(); }
  };
}
async function mailMergeRun(tab, out, pat) {
  const rows = tab.rows.filter(r => Object.values(r).some(v => String(v).trim()));
  const list = [], fv0 = S.formVals;
  busy(true, 'Serienbrief wird erstellt …');
  try {
    for (let i = 0; i < rows.length; i++) {
      setMsg(`Brief ${i + 1} von ${rows.length} …`, true);
      const row = rows[i];
      const pages = S.pages.map(p => ({ ...p, annots: p.annots.map(a => ((a.t === 'text' || a.t === 'note') && a.text && /\{/.test(a.text) ? { ...a, text: mmFill(a.text, row) } : a)) }));
      const fv = {}; for (const [k, v] of Object.entries(fv0 || {})) fv[k] = typeof v === 'string' ? mmFill(v, row) : v;
      for (const c of tab.cols) for (const f of S.forms.values()) for (const x of (f.fields || f || [])) if (x && x.name && x.name.toLowerCase() === c.toLowerCase()) fv[x.name] = row[c];
      S.formVals = fv;
      let bytes; try { bytes = await buildPdf(pages); } finally { S.formVals = fv0; }
      list.push({ name: cleanFile(mmFill(pat, row)) || `Brief ${i + 1}`, bytes });
    }
    if (out === 'one') { const all = await WBTools.merge(list.map(l => l.bytes)); busy(false); await saveBytes(all, `${baseName()} – Serienbrief.pdf`); }
    else { const used = new Set(); const z = await WBFile.zip(list.map(l => { let n = l.name + '.pdf', k = 2; while (used.has(n)) n = `${l.name} (${k++}).pdf`; used.add(n); return { name: n, bytes: l.bytes }; })).arrayBuffer(); busy(false); dlTo(new Uint8Array(z), `${baseName()} – Serienbrief.zip`, 'application/zip'); }
    toast(`${list.length} Briefe erstellt`);
  } catch (e) { busy(false); S.formVals = fv0; console.error(e); toast('Serienbrief fehlgeschlagen: ' + (e.message || e)); }
}

/* ---------- 8. Belege scannen ---------- */
const RCATS = ['Büromaterial', 'Hardware', 'Software und Dienste', 'Telefon und Internet', 'Fahrtkosten', 'Reisekosten', 'Bewirtung', 'Porto', 'Fortbildung und Bücher', 'Werbung', 'Lebensmittel und Drogerie', 'Miete und Nebenkosten', 'Versicherung', 'Sonstiges'];
const eur2 = n => (n == null || n === '' || isNaN(n) ? '' : (+n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const pEur = s => { if (s == null) return null; const v = window.WBScan ? WBScan.amt(String(s)) : parseFloat(String(s).replace(',', '.')); return v == null || isNaN(v) ? null : v; };
async function receiptRecognize(canvas, text) {
  if (aiReady()) {
    try {
      const out = await AIX.ask({ instructions: `Du liest Kassenbons und Rechnungen. Antworte NUR mit JSON: {"merchant":"Händler","date":"TT.MM.JJJJ","total":Bruttobetrag als Zahl,"vatRate":19 oder 7 oder 0,"vat":Steuerbetrag als Zahl,"no":"Beleg- oder Rechnungsnummer","pay":"bar" oder "Karte" oder "Überweisung" oder "","cat":eine von ${JSON.stringify(RCATS)}}. Unbekanntes leer lassen.`, messages: [{ role: 'user', text: text ? 'Belegtext:\n' + text.slice(0, 6000) : 'Beleg:', images: canvas ? [canvas.toDataURL('image/jpeg', 0.85)] : [] }], maxTokens: 400 });
      const j = aiJson(out, false);
      return { merchant: String(j.merchant || ''), date: String(j.date || ''), total: pEur(j.total), vatRate: j.vatRate === '' || j.vatRate == null ? null : +j.vatRate, vat: pEur(j.vat), no: String(j.no || ''), pay: String(j.pay || ''), cat: RCATS.includes(j.cat) ? j.cat : 'Sonstiges', via: 'KI' };
    } catch (e) { /* weiter ohne KI */ }
  }
  if (!text && canvas && window.WBTools) { try { text = (await Promise.race([WBTools.recognizeImage(canvas, 'deu'), new Promise((r, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 90000))])).text; } catch (e) { text = ''; } }
  return { ...WBScan.receipt(text || ''), via: 'Texterkennung' };
}
async function receiptsAdd(files, check) {
  const { PDFDocument } = PL;
  const recs = [], pdfParts = [];
  busy(true, 'Belege werden aufbereitet …');
  try {
    let k = 0;
    for (const f of files) {
      k++; setMsg(`Beleg ${k} von ${files.length} …`, true);
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
        for (let i = 1; i <= pdf.numPages; i++) {
          const pg = await pdf.getPage(i), tc = await pg.getTextContent();
          const text = tc.items.map(it => it.str + (it.hasEOL ? '\n' : ' ')).join('');
          let c = null;
          if (text.replace(/\s/g, '').length < 30 || aiReady()) { const vp = pg.getViewport({ scale: 1600 / Math.max(pg.view[2], pg.view[3]) }); c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: cx, viewport: vp }).promise; }
          recs.push(await receiptRecognize(c, text.replace(/\s/g, '').length >= 30 ? text : ''));
        }
        pdf.destroy(); pdfParts.push(bytes);
      } else {
        const src = await WBScan.load(f);
        let { corners } = WBScan.findCorners(src);
        if (check) { busy(false); const c2 = await WBScan.editCorners(src, corners); busy(true, 'Belege werden aufbereitet …'); if (c2) corners = c2; }
        const flat = WBScan.enhance(WBScan.warp(src, corners), 'gray');
        recs.push(await receiptRecognize(flat, ''));
        const d = await PDFDocument.create(), jpg = await d.embedJpg(await (await new Promise(r => flat.toBlob(r, 'image/jpeg', 0.82))).arrayBuffer());
        const W = Math.min(595.28, flat.width * 0.75), H = W * flat.height / flat.width;
        d.addPage([W, H]).drawImage(jpg, { x: 0, y: 0, width: W, height: H });
        pdfParts.push(await d.save());
      }
    }
    const merged = pdfParts.length === 1 ? pdfParts[0] : await WBTools.merge(pdfParts);
    busy(false);
    let newPages;
    if (S.sample || !S.pages.length) {
      const d = new Date(), nm = `Belege ${d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}.pdf`;
      await openFiles([new File([merged], nm, { type: 'application/pdf' })], 'replace', true);
      newPages = S.pages.slice();
    } else {
      const keep = S.cur; S.cur = S.pages.length - 1;
      const n = await insertPdfBytes(merged, 'Belege.pdf'); newPages = S.pages.slice(S.pages.length - n); S.cur = keep;
    }
    S.receipts = [...(S.receipts || []), ...recs.map((r, i) => ({ id: uid('r'), pid: newPages[i] ? newPages[i].id : null, ...r, total: r.total, at: Date.now() }))];
    markDirty();
    toast(`${recs.length} ${recs.length === 1 ? 'Beleg' : 'Belege'} erfasst${recs.some(r => r.via === 'Texterkennung') && !aiReady() ? ' (mit KI wird die Erkennung genauer)' : ''}`);
  } catch (e) { busy(false); console.error(e); toast('Belege konnten nicht verarbeitet werden: ' + (e.message || e)); }
}
function receiptsDialog() {
  if (!window.WBScan) return;
  commitEdit();
  const list = () => (S.receipts || []).filter(r => !r.pid || pageById(r.pid));
  const render = () => {
    const L = list(), sum = L.reduce((s, r) => s + (+r.total || 0), 0), vat = L.reduce((s, r) => s + (+r.vat || 0), 0);
    const byCat = {}; L.forEach(r => { byCat[r.cat || 'Sonstiges'] = (byCat[r.cat || 'Sonstiges'] || 0) + (+r.total || 0); });
    $('#dlgBody').innerHTML = `<p class="note" style="margin:0">Fotografiere Kassenbons und Rechnungen oder wähle Bilder und PDFs. Der Beleg wird zugeschnitten, entzerrt und als Seite abgelegt; Betrag, Datum und Händler werden erkannt.</p>
      <div class="row2"><button type="button" class="btn primary" data-rc="cam">${icon('image')}Kamera / Bilder …</button><button type="button" class="btn" data-rc="files">PDF-Belege …</button><label class="chkrow"><input type="checkbox" id="rcCheck" ${lsGet('pdfwb.rccheck') === '1' ? 'checked' : ''}> Ecken jedes Fotos prüfen</label></div>
      ${L.length ? `<div class="rctab"><table><thead><tr><th>S.</th><th>Datum</th><th>Händler</th><th>Kategorie</th><th class="r">Betrag €</th><th class="r">USt €</th><th>Zahlung</th><th></th></tr></thead><tbody>${L.map(r => `<tr data-r="${r.id}"><td><button type="button" class="lnk" data-pg="${r.pid || ''}">${r.pid ? pageNo(r.pid) : '–'}</button></td><td><input data-f="date" value="${esc(r.date || '')}" placeholder="TT.MM.JJJJ" size="10"></td><td><input data-f="merchant" value="${esc(r.merchant || '')}"></td><td><select data-f="cat">${RCATS.map(c => `<option ${c === r.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></td><td class="r"><input data-f="total" value="${eur2(r.total)}" size="8" inputmode="decimal" class="${r.total == null ? 'bad' : ''}"></td><td class="r"><input data-f="vat" value="${eur2(r.vat)}" size="6" inputmode="decimal"></td><td><select data-f="pay">${['', 'bar', 'Karte', 'Überweisung', 'PayPal'].map(c => `<option ${c === r.pay ? 'selected' : ''}>${c}</option>`).join('')}</select></td><td><button type="button" class="ibtn" data-del="${r.id}" title="Aus der Liste entfernen">✕</button></td></tr>`).join('')}</tbody>
        <tfoot><tr><td></td><td colspan="3"><b>${L.length} Belege</b></td><td class="r"><b>${eur2(sum)}</b></td><td class="r">${eur2(vat)}</td><td colspan="2"></td></tr></tfoot></table></div>
        <p class="note">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(k)}: ${eur2(v)} €`).join(' · ')}</p>
        <div class="row2"><button type="button" class="btn" data-rc="csv">${icon('save')}Für Buchhaltung (CSV)</button><span class="note">Spalten wie in DATEV und Steuerprogrammen üblich, mit Seitenverweis auf den Beleg in dieser PDF.</span></div>` : '<p class="note">Noch keine Belege in diesem Dokument.</p>'}`;
  };
  dialog('Belege', '', 'Fertig', () => true);
  $('#dlgCancel').hidden = true; $('#dlg .card').classList.add('wide');
  render();
  const b = $('#dlgBody');
  b.onchange = e => {
    if (e.target.id === 'rcCheck') { lsSet('pdfwb.rccheck', e.target.checked ? '1' : '0'); return; }
    const tr = e.target.closest('[data-r]'), f = e.target.dataset.f; if (!tr || !f) return;
    const r = S.receipts.find(x => x.id === tr.dataset.r); if (!r) return;
    r[f] = f === 'total' || f === 'vat' ? pEur(e.target.value) : e.target.value; markDirty();
    if (f === 'total' || f === 'vat') render();
  };
  b.onclick = e => {
    const pg = e.target.closest('[data-pg]'); if (pg && pg.dataset.pg) { closeDlg(); scrollToPage(pageNo(pg.dataset.pg) - 1); return; }
    const del = e.target.closest('[data-del]'); if (del) { S.receipts = S.receipts.filter(r => r.id !== del.dataset.del); markDirty(); render(); return; }
    const x = e.target.closest('[data-rc]'); if (!x) return;
    if (x.dataset.rc === 'cam' || x.dataset.rc === 'files') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.accept = x.dataset.rc === 'cam' ? 'image/*' : 'application/pdf,.pdf';
      if (x.dataset.rc === 'cam' && COARSE) inp.capture = 'environment';
      inp.onchange = async () => { const fs = [...inp.files]; if (!fs.length) return; closeDlg(); await receiptsAdd(fs, $('#rcCheck') ? lsGet('pdfwb.rccheck') === '1' : false); receiptsDialog(); };
      inp.click();
    } else if (x.dataset.rc === 'csv') {
      const L = list(), f2 = n => (n == null || isNaN(n) ? '' : (+n).toFixed(2).replace('.', ','));
      const rows = [['Belegdatum', 'Belegnummer', 'Händler', 'Kategorie', 'Brutto', 'USt-Satz', 'USt', 'Netto', 'Zahlungsart', 'Seite in PDF', 'Datei'], ...L.map(r => [r.date, r.no || '', r.merchant, r.cat, f2(r.total), r.vatRate != null ? r.vatRate + ' %' : '', f2(r.vat), r.total != null ? f2((+r.total) - (+r.vat || 0)) : '', r.pay || '', r.pid ? pageNo(r.pid) : '', S.docName])];
      dlTo(new TextEncoder().encode('﻿' + rows.map(r => r.map(c => /[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(';')).join('\r\n')), `${baseName()} – Belege.csv`, 'text/csv');
    }
  };
}

/* ---------- 9. Stapelverarbeitung ---------- */
function batchOpen() {
  if (!window.WBBatch) return;
  WBBatch.open({ pick: true, title: 'Stapelverarbeitung', saveLabel: 'In die Bibliothek', onSave: LIB ? async rs => { for (const r of rs) await LIB.importPdf(r.bytes, r.name.replace(/\.pdf$/i, ''), (S.lib && S.lib.folder) || null, {}); toast(`${rs.length} Dateien in der Bibliothek gespeichert`); } : null });
}

/* ---------- 10. PDF/A und Barrierefreiheit ---------- */
async function pdfaDialog() {
  if (!window.WBPdfA) return;
  commitEdit();
  busy(true, 'PDF wird geprüft …');
  let bytes, pf;
  try { bytes = await buildPdf(S.pages); pf = await WBPdfA.preflight(bytes); busy(false); }
  catch (e) { busy(false); toast('Prüfung fehlgeschlagen: ' + (e.message || e)); return; }
  const fix = pf.fonts.filter(f => f.fixable), bad = pf.fonts.filter(f => !f.embedded && !f.fixable);
  dialog('Als PDF/A speichern', `<p class="note" style="margin:0">PDF/A ist das Archivformat für Behörden, Gerichte, Hochschulen und die Steuer: alle Schriften eingebettet, festes Farbprofil, keine aktiven Inhalte.</p>
    <ul class="a11y">
      <li class="ok">Farbprofil (sRGB) und Metadaten werden ergänzt</li>
      ${fix.length ? `<li class="ok">${fix.length} Standardschrift${fix.length === 1 ? '' : 'en'} (${esc(fix.map(f => f.name).join(', '))}) werden durch maßgleiche freie Schriften ersetzt und eingebettet</li>` : '<li class="ok">Alle Schriften sind eingebettet</li>'}
      ${bad.length ? `<li class="bad">Nicht einbettbar: ${esc(bad.map(f => f.name).join(', '))}. Prüfprogramme werden das bemängeln. Abhilfe: die Seiten neu „drucken“ oder als Bild einfügen.</li>` : ''}
      ${pf.js ? '<li class="warn">JavaScript wird entfernt</li>' : ''}${pf.cmyk ? '<li class="warn">CMYK-Farben ohne Profil gefunden</li>' : ''}${pf.attachments ? '<li class="warn">Anhänge vorhanden: es wird PDF/A-3 statt PDF/A-2</li>' : ''}
    </ul>
    <div class="frow"><label class="fld"><span>Titel</span><input class="field" id="paTitle" value="${esc(S.meta.title || baseName())}"></label><label class="fld"><span>Autor</span><input class="field" id="paAuthor" value="${esc(S.meta.author || '')}"></label>
    <label class="fld"><span>Sprache</span><select class="field" id="paLang">${[['de-DE', 'Deutsch'], ['en-US', 'Englisch'], ['fr-FR', 'Französisch'], ['es-ES', 'Spanisch']].map(([k, l]) => `<option value="${k}" ${(S.meta.lang || 'de-DE') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`, 'PDF/A speichern', b => {
    const o = { title: $('#paTitle', b).value.trim(), author: $('#paAuthor', b).value.trim(), lang: $('#paLang', b).value, subject: S.meta.subject || '', keywords: S.meta.keywords || '' };
    closeDlg();
    (async () => {
      busy(true, 'PDF/A wird erstellt …');
      try { const r = await WBPdfA.make(bytes, o); busy(false); await saveBytes(r.bytes, `${baseName()} (PDF-A).pdf`); toast(`Als PDF/A-${r.part}b gespeichert${r.issues.length ? ' – Hinweise: ' + r.issues.join(' ') : ''}`); }
      catch (e) { busy(false); console.error(e); toast('PDF/A fehlgeschlagen: ' + (e.message || e)); }
    })();
    return false;
  });
}
const lum = hex => { const h = String(hex || '#000').replace('#', ''), c = [0, 2, 4].map(i => parseInt(h.length === 3 ? h[i / 2] + h[i / 2] : h.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const contrast = (a, b = '#ffffff') => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
async function a11yDialog() {
  commitEdit();
  busy(true, 'Barrierefreiheit wird geprüft …');
  const items = [];
  try {
    const bytes = await buildPdf(S.pages);
    const pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
    let noText = [];
    for (let i = 1; i <= pdf.numPages; i++) { const tc = await (await pdf.getPage(i)).getTextContent(); if (tc.items.reduce((s, it) => s + it.str.replace(/\s/g, '').length, 0) < 20) noText.push(i); }
    let tagged = false; try { const mi = await pdf.getMarkInfo(); tagged = !!(mi && mi.Marked); } catch (e) { tagged = false; }
    let tree = false; try { tree = !!(await (await pdf.getPage(1)).getStructTree()); } catch (e) { tree = false; }
    const doc = await PL.PDFDocument.load(bytes, { updateMetadata: false }), N = PL.PDFName.of;
    let fieldsNoTip = 0, fields = 0; try { for (const f of doc.getForm().getFields()) { fields++; if (!f.acroField.dict.get(N('TU'))) fieldsNoTip++; } } catch (e) { /* kein Formular */ }
    let noUni = new Set(); for (const [, o] of doc.context.enumerateIndirectObjects()) { if (o instanceof PL.PDFDict && o.get(N('Type')) === N('Font') && o.get(N('Subtype')) === N('Type0') && !o.get(N('ToUnicode'))) noUni.add(String(o.get(N('BaseFont'))).replace(/^\/([A-Z]{6}\+)?/, '')); }
    pdf.destroy();
    const lowC = []; S.pages.forEach(p => p.annots.forEach(a => { if (a.t === 'text' && a.text && contrast(a.color || '#000') < 4.5) lowC.push(a); }));
    items.push({ ok: !!S.meta.title, t: 'Dokumenttitel', d: S.meta.title ? `„${S.meta.title}“ (wird statt des Dateinamens angezeigt)` : 'Screenreader lesen sonst nur den Dateinamen vor.', fix: 'meta' });
    items.push({ ok: !!S.meta.lang, t: 'Sprache', d: S.meta.lang ? S.meta.lang : 'Ohne Sprachangabe liest der Screenreader eventuell mit falscher Aussprache vor.', fix: 'meta' });
    items.push({ ok: !noText.length, t: 'Text lesbar', d: noText.length ? `Seite${noText.length > 1 ? 'n' : ''} ${noText.slice(0, 12).join(', ')}${noText.length > 12 ? ' …' : ''} ohne Text (Scan oder Bild).` : 'Alle Seiten enthalten echten Text.', fix: noText.length && window.WBTools ? 'ocr' : '' });
    items.push({ ok: S.pages.length < 8 || S.bookmarks.length > 0, t: 'Lesezeichen', d: S.bookmarks.length ? `${S.bookmarks.length} Einträge auf oberster Ebene` : S.pages.length < 8 ? 'bei kurzen Dokumenten nicht nötig' : 'Längere Dokumente brauchen eine Gliederung zum Springen.', fix: S.bookmarks.length || S.pages.length < 8 ? '' : 'toc' });
    items.push({ ok: tagged && tree, warn: !(tagged && tree), t: 'Struktur (Tags)', d: tagged && tree ? 'Das Dokument ist getaggt.' : 'Nicht getaggt: Überschriften, Listen und Tabellen sind für Screenreader nicht ausgezeichnet. Für volle Barrierefreiheit (PDF/UA) das Original in Word oder LibreOffice als „barrierefreies PDF“ exportieren.' });
    if (fields) items.push({ ok: !fieldsNoTip, warn: true, t: 'Formularfelder', d: fieldsNoTip ? `${fieldsNoTip} von ${fields} Feldern ohne Beschreibung (Tooltip).` : 'Alle Felder haben eine Beschreibung.' });
    items.push({ ok: !noUni.size, t: 'Text kopier- und vorlesbar', d: noUni.size ? `Schriften ohne Unicode-Zuordnung: ${[...noUni].slice(0, 4).join(', ')} – Text kann falsch vorgelesen werden. Abhilfe: Texterkennung.` : 'Alle Schriften haben eine Unicode-Zuordnung.' });
    items.push({ ok: !lowC.length, t: 'Kontrast eigener Texte', d: lowC.length ? `${lowC.length} Textfeld${lowC.length > 1 ? 'er' : ''} mit zu wenig Kontrast (unter 4,5 : 1).` : 'Ausreichend (mindestens 4,5 : 1).', fix: lowC.length ? 'contrast' : '' });
    busy(false);
  } catch (e) { busy(false); console.error(e); toast('Prüfung fehlgeschlagen: ' + (e.message || e)); return; }
  const okN = items.filter(i => i.ok).length;
  dialog('Barrierefreiheit prüfen', `<p class="note" style="margin:0"><b>${okN} von ${items.length}</b> Prüfpunkten erfüllt. Geprüft wird die PDF so, wie sie gespeichert wird.</p>
    <ul class="a11y">${items.map(i => `<li class="${i.ok ? 'ok' : i.warn ? 'warn' : 'bad'}"><b>${i.t}</b><span>${esc(i.d)}</span>${i.fix ? `<button type="button" class="btn sm" data-af="${i.fix}">${{ meta: 'Festlegen', ocr: 'Texterkennung', toc: 'Lesezeichen erzeugen', contrast: 'Farben abdunkeln' }[i.fix]}</button>` : ''}</li>`).join('')}</ul>
    <div class="frow" id="afMeta" hidden><label class="fld"><span>Titel</span><input class="field" id="afTitle" value="${esc(S.meta.title || baseName())}"></label><label class="fld"><span>Sprache</span><select class="field" id="afLang">${[['de-DE', 'Deutsch'], ['en-US', 'Englisch'], ['fr-FR', 'Französisch'], ['es-ES', 'Spanisch']].map(([k, l]) => `<option value="${k}" ${(S.meta.lang || 'de-DE') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>`, 'Fertig', b => {
    if (!$('#afMeta', b).hidden) { const t = $('#afTitle', b).value.trim(), l = $('#afLang', b).value; if (t !== S.meta.title || l !== S.meta.lang) { S.meta = { ...S.meta, title: t, lang: l }; markDirty(); toast('Titel und Sprache gespeichert'); } }
  });
  $('#dlgCancel').hidden = true; $('#dlg .card').classList.add('wide');
  $('#dlgBody').onclick = e => {
    const x = e.target.closest('[data-af]'); if (!x) return; const k = x.dataset.af;
    if (k === 'meta') { $('#afMeta').hidden = false; $('#afTitle').focus(); }
    else if (k === 'ocr') { closeDlg(); ACTS_REF.ocr && ACTS_REF.ocr(); }
    else if (k === 'toc') { closeDlg(); autoTocDialog(); }
    else if (k === 'contrast') {
      pushHist(); let n = 0;
      for (const p of S.pages) { let ch = false; for (const a of p.annots) if (a.t === 'text' && a.text && contrast(a.color || '#000') < 4.5) { let c = a.color || '#000000'; for (let s = 0; s < 20 && contrast(c) < 4.5; s++) c = '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.85).toString(16).padStart(2, '0')).join(''); a.color = c; ch = true; n++; } if (ch) drawAnnots(p); }
      markDirty(); x.closest('li').className = 'ok'; x.remove(); toast(`${n} Textfarben abgedunkelt`);
    }
  };
}

/* ======================= Version 2.0 ======================= */
/* ---------- 1. Vorlesung als Transkript ---------- */
const TX = { sr: null, on: false, rid: null, segs: [], t0: null };
const txSR = () => (window.wbDesktop ? null : window.SpeechRecognition || window.webkitSpeechRecognition || null);
function txLiveStart() {
  const C = txSR(); if (!C || lsGet('pdfwb.txlive') === '0') return;
  const r = new C(); r.lang = S.meta.lang || 'de-DE'; r.continuous = true; r.interimResults = true;
  Object.assign(TX, { sr: r, on: true, rid: REC.id, segs: [], t0: null });
  r.onresult = e => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      if (TX.t0 == null) TX.t0 = Math.max(0, recNow() - 1200);
      if (res.isFinal) { const text = res[0].transcript.trim(); if (text) TX.segs.push({ t: Math.round(TX.t0), text }); TX.t0 = null; }
      const el = REC.bar && $('.rtx', REC.bar); if (el) el.textContent = res[0].transcript.trim().slice(-80);
    }
  };
  r.onerror = ev => { if (/not-allowed|service-not-allowed|language-not-supported/.test(ev.error)) TX.on = false; };
  r.onend = () => { if (TX.on && REC.mr && REC.mr.state === 'recording') { try { r.start(); } catch (er) { /* läuft schon */ } } };
  try { r.start(); } catch (e) { TX.on = false; }
}
function txLiveStop(rid) {
  if (!TX.sr) return;
  TX.on = false; try { TX.sr.stop(); } catch (e) { /* egal */ }
  const rec = (S.recs || []).find(r => r.id === (rid || TX.rid));
  if (rec && TX.segs.length) { rec.tx = TX.segs.slice(); rec.txVia = 'live'; markDirty(); }
  TX.sr = null;
}
async function decode16k(blob) {
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC({ sampleRate: 16000 });
  try { const buf = await ac.decodeAudioData(await blob.arrayBuffer()); return buf.getChannelData(0); } finally { ac.close(); }
}
let asrP = null;
async function whisperLocal(blob, onProg) {
  if (!asrP) asrP = (async () => {
    const T = await import(/* webpackIgnore: true */ (window.WB_CONFIG && WB_CONFIG.transformersUrl) || 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.0.2');
    const files = new Map();
    return T.pipeline('automatic-speech-recognition', (window.WB_CONFIG && WB_CONFIG.whisperModel) || 'onnx-community/whisper-base', {
      dtype: 'q8', device: 'wasm',
      progress_callback: p => { if (p.status === 'progress' && p.file) { files.set(p.file, [p.loaded || 0, p.total || 0]); const [l, t] = [...files.values()].reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); if (onProg) onProg(`Sprachmodell wird geladen (einmalig) … ${Math.round(l / 1048576)} von ${Math.round(t / 1048576)} MB`); } },
    });
  })().catch(e => { asrP = null; throw e; });
  const asr = await asrP;
  if (onProg) onProg('Ton wird vorbereitet …');
  const audio = await decode16k(blob);
  if (onProg) onProg(`Wird verschriftlicht (${fmtDur(audio.length / 16)}) … das dauert etwa halb so lange wie die Aufnahme`);
  const out = await asr(audio, { language: 'german', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
  return (out.chunks || [{ timestamp: [0], text: out.text }]).map(c => ({ t: Math.round(((c.timestamp && c.timestamp[0]) || 0) * 1000), text: String(c.text || '').trim() })).filter(s => s.text);
}
async function transcribeRec(rid, how) {
  const r = (S.recs || []).find(x => x.id === rid); if (!r) return;
  const blob = await audioOf(r.id);
  if (!blob) { toast('Die Aufnahme ist auf diesem Gerät noch nicht vorhanden.'); return; }
  busy(true, 'Transkript wird erstellt …');
  try {
    let segs;
    if (how === 'openai') segs = await AIX.transcribe(blob, { lang: (S.meta.lang || 'de').slice(0, 2), name: 'aufnahme.' + (/mp4/.test(r.mime) ? 'm4a' : /ogg/.test(r.mime) ? 'ogg' : 'webm') });
    else segs = await whisperLocal(blob, m => setMsg(m, true));
    r.tx = segs; r.txVia = how; markDirty(); busy(false); setMsg('');
    toast(`Transkript fertig: ${segs.length} Abschnitte`);
    transcriptDialog(rid);
  } catch (e) { busy(false); setMsg(''); console.error(e); toast('Transkript fehlgeschlagen: ' + (e.message || e)); }
}
function transcriptDialog(rid) {
  const recs = S.recs || [];
  const r = recs.find(x => x.id === rid) || recs[0];
  if (!r) { toast('Noch keine Aufnahme. Über das Mikrofon oben eine Vorlesung aufnehmen.'); return; }
  const canAI = AIX && AIX.info().provider === 'openai';
  const segs = r.tx || [];
  dialog('Transkript', `${recs.length > 1 ? `<select class="field" id="txPick">${recs.map(x => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}${x.tx ? '' : ' (ohne Text)'}</option>`).join('')}</select>` : `<p class="note" style="margin:0"><b>${esc(r.name)}</b> · ${fmtDur(r.dur)}</p>`}
    ${segs.length ? `<input class="field" id="txQ" type="search" placeholder="Im Transkript suchen …" style="width:100%;margin-top:8px"><div class="txlist" id="txList">${segs.map((s, i) => `<button type="button" class="txs" data-t="${s.t}" data-i="${i}"><span class="tt">${fmtDur(s.t)}</span><span class="tx">${esc(s.text)}</span></button>`).join('')}</div>
      <div class="row2"><button type="button" class="btn" data-tx="copy">${icon('copy')}Kopieren</button><button type="button" class="btn" data-tx="txt">Als Text speichern</button>${aiReady() ? `<button type="button" class="btn" data-tx="sum">${icon('spark')}Zusammenfassung als Seite</button><button type="button" class="btn" data-tx="cards">${icon('cards')}Lernkarten daraus</button>` : ''}<button type="button" class="btn" data-tx="redo">Neu erstellen …</button></div>`
      : `<p class="note">Zu dieser Aufnahme gibt es noch keinen Text.${txSR() ? ' Tipp: Bei neuen Aufnahmen schreibt Chrome bzw. Edge live mit.' : ''}</p>`}
    <div id="txHow" ${segs.length ? 'hidden' : ''}><div class="row2"><button type="button" class="btn primary" data-tx="local">Auf diesem Gerät verschriftlichen</button>${canAI ? '<button type="button" class="btn" data-tx="openai">Mit OpenAI (schneller)</button>' : ''}</div>
      <p class="note" style="margin:0">Auf dem Gerät: Whisper läuft im Browser, nichts verlässt den Rechner. Beim ersten Mal wird das Sprachmodell geladen (ca. 80 MB).${canAI ? ' OpenAI: der Ton wird an OpenAI geschickt und nach Nutzung abgerechnet.' : ''}</p></div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true; $('#dlg .card').classList.add('wide');
  const b = $('#dlgBody');
  const mark = () => { if (!S.player || S.player.rid !== r.id) return; const t = S.player.au.currentTime * 1000; let k = -1; segs.forEach((s, i) => { if (s.t <= t) k = i; }); $$('.txs.on', b).forEach(x => x.classList.remove('on')); const el = $(`.txs[data-i="${k}"]`, b); if (el) { el.classList.add('on'); } };
  const iv = setInterval(() => { if (!document.body.contains(b) || $('#dlg').hidden) { clearInterval(iv); return; } mark(); }, 500);
  b.oninput = e => { if (e.target.id !== 'txQ') return; const q = e.target.value.trim().toLowerCase(); $$('.txs', b).forEach(x => { x.hidden = q.length > 1 && !x.textContent.toLowerCase().includes(q); }); };
  b.onchange = e => { if (e.target.id === 'txPick') { closeDlg(); transcriptDialog(e.target.value); } };
  b.onclick = async e => {
    const s = e.target.closest('.txs'); if (s) { openPlayer(r.id, +s.dataset.t); return; }
    const x = e.target.closest('[data-tx]'); if (!x) return;
    const full = segs.map(s2 => `[${fmtDur(s2.t)}] ${s2.text}`).join('\n');
    if (x.dataset.tx === 'copy') toast(await writeSysClip(segs.map(s2 => s2.text).join(' ')) ? 'Transkript kopiert' : 'Kopieren nicht möglich');
    else if (x.dataset.tx === 'txt') saveBytes(new TextEncoder().encode(full), `${baseName()} – ${r.name.replace(/[\\/:*?"<>|·]/g, '-')}.txt`);
    else if (x.dataset.tx === 'redo') { $('#txHow', b).hidden = false; }
    else if (x.dataset.tx === 'local' || x.dataset.tx === 'openai') { closeDlg(); transcribeRec(r.id, x.dataset.tx); }
    else if (x.dataset.tx === 'sum') {
      closeDlg(); busy(true, 'Die KI fasst die Vorlesung zusammen …');
      try {
        const md = await AIX.ask({ instructions: 'Fasse das Transkript einer Vorlesung für die Klausurvorbereitung auf Deutsch zusammen: Überschrift, die wichtigsten Themen als Abschnitte (## …) mit Stichpunkten, Definitionen fett. Am Ende „Offene Fragen“ falls die Vorlesung Hinweise auf Prüfungsrelevantes enthält. Nur Inhalte aus dem Transkript. Markdown.', messages: [{ role: 'user', text: full.slice(0, 60000) }], maxTokens: 3000 });
        await insertPdfBytes(await aiPagePdf(md), 'Zusammenfassung Vorlesung.pdf'); busy(false); toast('Zusammenfassung als neue Seite eingefügt');
      } catch (er) { busy(false); toast('Zusammenfassen fehlgeschlagen: ' + (er.message || er)); }
    }
    else if (x.dataset.tx === 'cards') {
      closeDlg(); busy(true, 'Die KI erstellt Lernkarten …');
      try {
        // mit Zeitmarken, damit jede Karte zur passenden Stelle der Aufnahme springen kann (2.3)
        const stamped = segs.map(s => `[${Math.round(s.t / 1000)}] ${s.text}`).join('\n').slice(0, 50000);
        const out = await AIX.ask({ instructions: 'Erstelle aus dem Vorlesungstranskript 8–15 Lernkarten auf Deutsch (Begriffe, Definitionen, Zusammenhänge). Jede Zeile beginnt mit [Sekunde]. Gib zu jeder Karte die Sekunde an, an der das Thema erklärt wird. Antworte NUR mit JSON: [{"q":"Frage","a":"Antwort","t":123}].', messages: [{ role: 'user', text: stamped }], maxTokens: 3500 });
        const known = new Set((S.cards || []).map(c => c.front.trim().toLowerCase()));
        const add = aiJson(out).filter(c => c.q && c.a && !known.has(String(c.q).trim().toLowerCase())).map(c => ({ id: uid('c'), front: c.q, back: c.a, ai: true, due: Date.now(), created: Date.now(), rec: r.id, recT: isFinite(+c.t) ? Math.max(0, +c.t * 1000 - 3000) : 0 }));
        pushHist(); S.cards = [...(S.cards || []), ...add]; markDirty(); renderLearn(); busy(false); toast(`${add.length} Lernkarten aus der Vorlesung`); setSideTab && setSideTab('learn');
      } catch (er) { busy(false); toast('Lernkarten fehlgeschlagen: ' + (er.message || er)); }
    }
  };
  setTimeout(mark, 50);
}

/* ---------- 2. Bibliothek fragen ---------- */
function askLibrary(q) {
  if (!window.WBLibChat) return;
  if (!LIB || !window.WBSearch) { toast('Fragen an alle Dokumente gibt es in der Bibliothek. Öffne Dokumente über die Bibliothek.'); return; }
  window.WBSearch.indexAll();
  window.WBLibChat.open({ q, items: async () => (await LIB.all()).filter(i => i.kind === 'doc' && !i.trashed && !i.missing), open: (id, n) => { if (S.lib && id === S.lib.id) { scrollToPage(n - 1); return; } libSave().then(() => { location.href = 'index.html?doc=' + encodeURIComponent(id) + '&page=' + n; }); } });
}

/* ---------- 3. + 4. Lernkarten austauschen: Anki und Lerngruppe ---------- */
function cardsExchangeDialog() {
  commitEdit();
  const cards = S.cards || [];
  dialog('Lernkarten austauschen', `<h4 class="lh" style="margin-top:0">Anki</h4>
    <p class="note" style="margin:0">Als Anki-Stapel (.apkg) für Anki, AnkiDroid und AnkiMobile. Der Lernstand wird mitgenommen.</p>
    <div class="row2"><button type="button" class="btn" data-cx="apkg" ${cards.length ? '' : 'disabled'}>${icon('save')}Anki-Stapel (${cards.length})</button><button type="button" class="btn" data-cx="txt" ${cards.length ? '' : 'disabled'}>Als Text (Tab getrennt)</button><button type="button" class="btn" data-cx="imp">Aus Anki oder CSV importieren …</button></div>
    <h4 class="lh">Lerngruppe</h4>
    <p class="note" style="margin:0">Ein Lernpaket enthält deine Karten und Markierungen. Kommilitonen importieren es in ihr eigenes Exemplar desselben Skripts; doppelte Karten werden erkannt. Für gemeinsames Arbeiten in Echtzeit: Bibliothek › Dokument › „Gemeinsam bearbeiten“.</p>
    <div class="row2"><button type="button" class="btn primary" data-cx="pack" ${cards.length || allAnnots().some(x => x.a.t === 'mark') ? '' : 'disabled'}>Lernpaket teilen</button><button type="button" class="btn" data-cx="unpack">Lernpaket importieren …</button></div>`, 'Schließen', () => true);
  $('#dlgCancel').hidden = true;
  $('#dlgBody').onclick = async e => {
    const x = e.target.closest('[data-cx]'); if (!x || x.disabled) return;
    const k = x.dataset.cx, name = cleanFile(baseName());
    const withSrc = () => cards.map(c => ({ ...c, source: `${baseName()}${c.pid && pageNo(c.pid) ? ', S. ' + pageNo(c.pid) : ''}` }));
    if (k === 'apkg') { busy(true, 'Anki-Stapel wird erstellt …'); try { const b = await WBAnki.exportApkg(withSrc(), name); busy(false); await saveBytes(b, name + '.apkg'); } catch (er) { busy(false); toast(er.message || String(er)); } }
    else if (k === 'txt') saveBytes(new TextEncoder().encode(WBAnki.exportText(cards)), name + ' (Anki).txt');
    else if (k === 'imp' || k === 'unpack') {
      const inp = document.createElement('input'); inp.type = 'file'; inp.accept = k === 'imp' ? '.apkg,.txt,.csv,.tsv' : '.wblern,application/json';
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        try {
          let got = [], marks = [];
          if (k === 'imp') got = await WBAnki.importFile(f);
          else { const j = JSON.parse(await f.text()); if (j.format !== 'pdfwb-lernpaket') throw new Error('Das ist kein Lernpaket der PDF Werkbank.'); got = j.cards || []; marks = j.marks || []; }
          const have = new Set((S.cards || []).map(c => (c.front || '').trim().toLowerCase()));
          const add = got.filter(c => c.front && c.back && !have.has(c.front.trim().toLowerCase())).map(c => ({ id: uid('c'), front: c.front, back: c.back, pid: c.page && S.pages[c.page - 1] ? S.pages[c.page - 1].id : null, due: Date.now(), created: Date.now(), from: f.name }));
          pushHist();
          S.cards = [...(S.cards || []), ...add];
          let mk = 0;
          for (const m of marks) { const p = S.pages[m.page - 1]; if (!p || p.annots.some(a => a.t === 'mark' && a.text === m.text)) continue; p.annots.push({ ...m.a, id: uid() }); mk++; drawAnnots(p); }
          markDirty(); renderLearn(); closeDlg();
          toast(`${add.length} neue Lernkarten${got.length - add.length ? ` (${got.length - add.length} schon vorhanden)` : ''}${mk ? `, ${mk} Markierungen` : ''} übernommen`);
        } catch (er) { toast(er.message || String(er)); }
      };
      inp.click();
    } else if (k === 'pack') {
      const marks = []; S.pages.forEach((p, i) => p.annots.forEach(a => { if (a.t === 'mark' && a.text) marks.push({ page: i + 1, text: a.text, a: { ...a } }); }));
      const pack = { format: 'pdfwb-lernpaket', v: 1, doc: baseName(), pages: S.pages.length, by: (window.WBShare && WBShare.me.name) || '', at: new Date().toISOString(), cards: cards.map(c => ({ front: c.front, back: c.back, page: c.pid ? pageNo(c.pid) : null })), marks };
      const bytes = new TextEncoder().encode(JSON.stringify(pack));
      const file = new File([bytes], name + '.wblern', { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Lernpaket ' + baseName(), text: `${cards.length} Lernkarten und ${marks.length} Markierungen für „${baseName()}“ (PDF Werkbank)` }); return; } catch (er) { if (er.name === 'AbortError') return; } }
      saveBytes(bytes, name + '.wblern');
    }
  };
}

/* ---------- 6. Verträge auswerten ---------- */
async function contractDialog() {
  commitEdit();
  if (!aiReady()) { toast('Verträge prüft die KI. Bitte zuerst den KI-Assistenten einrichten (Funken-Symbol oben).'); return; }
  busy(true, 'Die KI liest den Vertrag …');
  let c;
  try {
    const text = await docText(S.pages, 40000);
    if (!text.trim()) throw new Error('Kein Text gefunden (bei Scans zuerst die Texterkennung ausführen).');
    const out = await AIX.ask({ instructions: `Du wertest einen Vertrag für eine Privatperson bzw. einen Kleinunternehmer aus. Heute ist der ${new Date().toLocaleDateString('de-DE')}. Antworte NUR mit JSON:
{"art":"Vertragsart","parteien":["…"],"beginn":"TT.MM.JJJJ oder leer","laufzeit":"z. B. 24 Monate","ende":"TT.MM.JJJJ oder leer","verlaengerung":"Regel zur automatischen Verlängerung oder leer","kuendigung":"Kündigungsfrist in Worten","fristen":[{"was":"z. B. Spätester Kündigungstermin zum Laufzeitende","datum":"TT.MM.JJJJ","s":Seitenzahl}],"kosten":[{"was":"…","betrag":"z. B. 39,99 €","intervall":"monatlich/jährlich/einmalig"}],"pflichten":["…"],"auffaellig":["ungewöhnliche oder nachteilige Klauseln, kurz"],"zusammenfassung":"2-3 Sätze"}
Berechne konkrete Daten für Fristen, wenn Beginn, Laufzeit und Kündigungsfrist bekannt sind (z. B. Ende minus Kündigungsfrist). Nur Angaben aus dem Text, nichts erfinden.`, messages: [{ role: 'user', text }], maxTokens: 2500 });
    c = aiJson(out, false); busy(false);
  } catch (e) { busy(false); toast('Auswertung fehlgeschlagen: ' + (e.message || e)); return; }
  const L = (t, v) => (v && (!Array.isArray(v) || v.length) ? `<div class="kvr"><span>${t}</span><b>${Array.isArray(v) ? v.map(esc).join('<br>') : esc(v)}</b></div>` : '');
  const fr = (c.fristen || []).filter(f => f && f.datum);
  dialog('Vertrag auf einen Blick', `${c.zusammenfassung ? `<p style="margin:0 0 10px">${esc(c.zusammenfassung)}</p>` : ''}<div class="kv">${L('Art', c.art)}${L('Parteien', c.parteien)}${L('Beginn', c.beginn)}${L('Laufzeit', c.laufzeit)}${L('Ende', c.ende)}${L('Verlängerung', c.verlaengerung)}${L('Kündigung', c.kuendigung)}</div>
    ${(c.kosten || []).length ? `<h4 class="lh">Kosten</h4><div class="kv">${c.kosten.map(k => `<div class="kvr"><span>${esc(k.was)}</span><b>${esc(k.betrag)} ${esc(k.intervall || '')}</b></div>`).join('')}</div>` : ''}
    ${fr.length ? `<h4 class="lh">Fristen</h4><div class="kv">${fr.map((f, i) => `<label class="kvr chk"><span><input type="checkbox" data-fr="${i}" checked> ${esc(f.was)}</span><b>${esc(f.datum)}</b></label>`).join('')}</div>` : ''}
    ${(c.pflichten || []).length ? `<h4 class="lh">Pflichten</h4><ul class="kl">${c.pflichten.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    ${(c.auffaellig || []).length ? `<h4 class="lh">Auffällig</h4><ul class="kl warn">${c.auffaellig.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    <p class="note">Automatische Auswertung ohne Gewähr, keine Rechtsberatung. Wichtige Fristen bitte im Vertrag nachlesen.</p>`, fr.length ? 'Fristen als Aufgaben' : 'Schließen', b => {
    if (!fr.length) return true;
    const pick = fr.filter((f, i) => { const el = $(`[data-fr="${i}"]`, b); return el && el.checked; });
    if (!pick.length) return true;
    pushHist();
    const p0 = S.pages[0], [W] = dims(p0);
    pick.forEach((f, i) => { const p = S.pages[(+f.s || 1) - 1] || p0; p.annots.push({ id: uid(), t: 'note', x: W - NOTE - 18, y: 30 + i * 34, color: '#ff8a65', text: `[ ] ${f.was} bis ${f.datum}` }); drawAnnots(p); });
    markDirty(); updateSideLater(); toast(`${pick.length} ${pick.length === 1 ? 'Frist' : 'Fristen'} als Aufgabe angelegt · Erinnerung und Kalender-Export unter „Aufgaben“`);
    if (typeof setSideTab === 'function') setSideTab('tasks');
  });
  $('#dlg .card').classList.add('wide');
}

/* ---------- 8. Gemeinsam: Zeiger der anderen und @-Erwähnungen ---------- */
const CURS = new Map();
function showCursor(c) {
  const p = pageById(c.pid), el = p && els.get(p.id); if (!el) return;
  let k = CURS.get(c.id);
  if (!k) { k = { el: document.createElement('div'), t: 0 }; k.el.className = 'pcur'; CURS.set(c.id, k); }
  k.el.style.setProperty('--c', c.color || '#3e63dd');
  k.el.innerHTML = `<svg width="16" height="18" viewBox="0 0 16 18"><path d="M1 1l13 7-6 1.5L5 16z" fill="var(--c)" stroke="#fff" stroke-width="1.2"/></svg><span>${esc(c.name || 'Gast')}</span>`;
  if (k.el.parentNode !== el.wrap) el.wrap.appendChild(k.el);
  k.el.style.transform = `translate(${c.x * S.zoom}px, ${c.y * S.zoom}px)`;
  k.el.classList.remove('idle');
  clearTimeout(k.t); k.t = setTimeout(() => k.el.classList.add('idle'), 5000);
}
const MENT = new Set(JSON.parse(lsGet('pdfwb.mentions.sent') || '[]'));
let mentT = 0;
function mentionScan() {
  if (!S.shareSess || !S.shareSess.mention) return;
  clearTimeout(mentT);
  mentT = setTimeout(() => {
    const peers = (S.shareSess.info().peers || []).map(p => p.name).filter(Boolean);
    S.pages.forEach((p, i) => p.annots.forEach(a => {
      const t = [a.text, a.comment].filter(Boolean).join(' ');
      for (const m of t.matchAll(/@([\p{L}][\p{L}\p{N}_-]{1,30})/gu)) {
        const name = m[1], key = `${a.id}:${name.toLowerCase()}`;
        if (MENT.has(key)) continue;
        MENT.add(key);
        S.shareSess.mention({ to: name, pid: p.id, aid: a.id, page: i + 1, text: t.slice(0, 140) });
        if (!peers.some(n => n.toLowerCase().startsWith(name.toLowerCase()))) toast(`@${name} ist gerade nicht online und sieht die Erwähnung beim nächsten Öffnen in der Notiz.`);
      }
    }));
    lsSet('pdfwb.mentions.sent', JSON.stringify([...MENT].slice(-500)));
  }, 1500);
}
function onMention(m) {
  const me = ((window.WBShare && WBShare.me.name) || '').toLowerCase();
  if (!me || !me.startsWith(String(m.to).toLowerCase()) && String(m.to).toLowerCase() !== me.split(' ')[0]) return;
  pomoBeep && pomoBeep();
  try { if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(`${m.from} hat dich erwähnt`, { body: m.text }); } catch (e) { /* egal */ }
  pill(`${icon('note')}<span><b>${esc(m.from)}</b> hat dich auf Seite ${m.page} erwähnt: „${esc(String(m.text).slice(0, 80))}“</span><button class="btn sm" data-x="show">Anzeigen</button><button class="ibtn" data-x="no" aria-label="Schließen">✕</button>`, k => { pill(null); if (k === 'show') { scrollToPage(m.page - 1); setTimeout(() => gotoAnnot(m.aid), 300); } });
}

/* ---------- 10. Versionen: benennen und vergleichen ---------- */
function versionDiff(a, b) {
  // a = ältere Version, b = aktueller Stand (docState)
  const pa = new Map((a.pages || []).map(p => [p.id, p])), pb = new Map((b.pages || []).map(p => [p.id, p]));
  const out = { pagesAdded: 0, pagesRemoved: 0, added: 0, removed: 0, changed: 0, per: [] };
  for (const [id, p] of pb) {
    const o = pa.get(id);
    if (!o) { out.pagesAdded++; continue; }
    const om = new Map((o.annots || []).map(x => [x.id, JSON.stringify(x)])), nm = new Map((p.annots || []).map(x => [x.id, JSON.stringify(x)]));
    let ad = 0, rm = 0, ch = 0;
    for (const [k, v] of nm) { if (!om.has(k)) ad++; else if (om.get(k) !== v) ch++; }
    for (const k of om.keys()) if (!nm.has(k)) rm++;
    if (ad || rm || ch) out.per.push({ n: (b.pages || []).indexOf(p) + 1, ad, rm, ch });
    out.added += ad; out.removed += rm; out.changed += ch;
  }
  for (const id of pa.keys()) if (!pb.has(id)) out.pagesRemoved++;
  return out;
}
async function saveNamedVersion() {
  if (!S.lib) { toast('Versionen gibt es für Dokumente in der Bibliothek.'); return; }
  const name = await new Promise(res => { dialog('Version speichern', `<label class="fld"><span>Name der Version</span><input class="field" id="vName" placeholder="z. B. Vor der Abgabe" maxlength="60" style="width:100%"></label>`, 'Speichern', b => { res($('#vName', b).value.trim() || 'Gespeicherte Version'); return true; }); $('#dlgCancel').addEventListener('click', () => res(null), { once: true }); setTimeout(() => $('#vName').focus(), 30); });
  if (!name) return;
  await snapshotVersion(true, name); toast(`Version „${name}“ gespeichert`);
}

/* ---------- Einführung ---------- */
const TOUR = [
  ['#btnOpen', 'Dokument öffnen', 'PDF öffnen oder einfach ins Fenster ziehen. In der Bibliothek (Symbol links oben) liegen alle deine Dokumente.'],
  ['.toolbar', 'Werkzeuge', 'Markieren, schreiben, zeichnen, Formen, Stempel und mehr. Die Taste mit dem Fragezeichen zeigt alle Tastenkürzel.'],
  ['.find', 'Suchen', 'Strg+F sucht im Dokument, auch über Zeilenumbrüche und in deinen Notizen. Die Trefferliste zeigt jede Stelle mit Zusammenhang.'],
  ['#btnAI', 'KI-Assistent', 'Fragen zum Dokument, Zusammenfassungen, Lernkarten, Probeklausuren. Einmal mit ChatGPT-Konto oder API-Schlüssel verbinden.'],
  ['#btnRec', 'Vorlesung aufnehmen', 'Ton aufnehmen, während du mitschreibst. Später springst du von jeder Notiz an die Stelle in der Aufnahme und bekommst ein Transkript.'],
  ['.side', 'Seitenleiste', 'Seiten, Lesezeichen, Notizen, Aufgaben und Lernkarten.'],
  ['#btnMore', 'Alle Funktionen', 'Hier und unter „Alle Werkzeuge“ findest du alles Weitere: Formulare, Signatur, E-Rechnung, Umwandeln, Stapelverarbeitung … Oder Strg+K für die Befehlssuche.'],
];
function startTour(force) {
  if (!force && (lsGet('pdfwb.tour') === '1' || innerWidth < 700 || navigator.webdriver)) return;
  lsSet('pdfwb.tour', '1');
  const steps = TOUR.filter(([sel]) => { const e = $(sel); return e && e.offsetParent !== null; });
  if (!steps.length) return;
  const ov = document.createElement('div'); ov.className = 'tour';
  ov.innerHTML = '<div class="tspot"></div><div class="tourbox" role="dialog" aria-live="polite"></div>';
  document.body.appendChild(ov);
  let i = 0;
  const show = () => {
    const [sel, title, text] = steps[i], el = $(sel), r = el.getBoundingClientRect(), pad = 6;
    Object.assign($('.tspot', ov).style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const box = $('.tourbox', ov);
    box.innerHTML = `<small>${i + 1} von ${steps.length}</small><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row2" style="justify-content:flex-end;margin:0"><button class="btn" data-t="end">${i === steps.length - 1 ? 'Schließen' : 'Überspringen'}</button>${i < steps.length - 1 ? '<button class="btn primary" data-t="next">Weiter</button>' : ''}</div>`;
    const bw = Math.min(340, innerWidth - 24), below = r.bottom + 14 + 180 < innerHeight;
    Object.assign(box.style, { width: bw + 'px', left: clamp(r.left + r.width / 2 - bw / 2, 12, innerWidth - bw - 12) + 'px', top: (below ? r.bottom + 14 : Math.max(12, r.top - 14 - box.offsetHeight)) + 'px' });
    if (!below) requestAnimationFrame(() => { box.style.top = Math.max(12, r.top - 14 - box.offsetHeight) + 'px'; });
  };
  const end = () => { ov.remove(); removeEventListener('resize', show); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); end(); } else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (i < steps.length - 1) { i++; show(); } else end(); } };
  ov.addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; if (b.dataset.t === 'next') { i++; show(); } else end(); });
  addEventListener('resize', show); document.addEventListener('keydown', key, true);
  show();
}

/* ---------- Bedienelemente verbinden ---------- */
{ const sb = $('#shareBar'); if (sb) sb.addEventListener('click', () => collabDialog()); }
function bindUI() {
  $$('[data-i]').forEach(el => { el.outerHTML = icon(el.dataset.i); });
  $('#swatches').innerHTML = SWATCHES.map(c => `<button class="sw" data-c="${c}" style="background:${c}" title="${c}" aria-label="Farbe ${c}"></button>`).join('');
  $('#sigColors').innerHTML = ['#1b2a6b', '#111318', '#1f4fd8'].map((c, i) => `<button class="sw" data-c="${c}" style="background:${c}" aria-label="Stiftfarbe" aria-pressed="${i === 0}"></button>`).join('');
  fontUI(); applyToolbar(); bindGroups(); bindPenFavs(); bindAI(); bindQbar(); bindTasks(); bindLearn(); bindPlayerSeek();
  $('#btnTbCfg').onclick = toolbarDialog;
  $('#filePhotos').onchange = e => { insertPhotos([...e.target.files]); e.target.value = ''; };
  const segProp = (sel, k) => $(sel).addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; setProp(k, b.dataset.v); if (S.editing) S.editing.ta.focus(); });
  segProp('#alignSeg', 'align'); segProp('#fillSeg', 'fill'); segProp('#dashSeg', 'dash');

  $('#btnOpen').onclick = () => $('#fileOpen').click();
  $('#btnMerge').onclick = () => $('#fileMerge').click();
  $('#btnSave').onclick = () => (S.file ? saveToFile() : savePdf());
  if ($('#btnLib')) $('#btnLib').onclick = () => goLibrary();
  // beim Verlassen schnell noch sichern (Tab schließen, App wechseln)
  document.addEventListener('visibilitychange', () => { if (document.hidden && S.lib && S.dirty && !S.renderMode) libSave(); });
  window.addEventListener('pagehide', () => { if (S.lib && S.dirty && !S.renderMode) libSave(); });
  $('#fileOpen').onchange = e => { openFiles(e.target.files, 'replace'); e.target.value = ''; };
  $('#fileMerge').onchange = e => { openFiles(e.target.files, 'append'); e.target.value = ''; };
  $('#fileImg').onchange = e => { insertImages([...e.target.files]); e.target.value = ''; };
  $('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
  $('#btnZoomIn').onclick = () => zoomStep(1); $('#btnZoomOut').onclick = () => zoomStep(-1);
  $('#zoomLbl').onclick = () => setZoom(1); $('#btnFit').onclick = fitWidth;
  $$('[data-tool]').forEach(b => { b.onclick = () => setTool(b.dataset.tool); b.setAttribute('aria-label', b.title); });
  $('#btnImg').onclick = () => { commitEdit(); $('#fileImg').click(); };
  $('#btnSig').onclick = openSig;
  $('#pgRotL').onclick = () => rotatePages(-90); $('#pgRotR').onclick = () => rotatePages(90);
  $('#pgBlank').onclick = insertBlank; $('#pgExtract').onclick = extractPages; $('#pgDelete').onclick = deletePages;
  $('#delBtn').onclick = () => { if (S.csel) deleteContent(); else deleteSel(); };
  $('#cEditBtn').onclick = () => { if (S.csel && S.csel.items.length === 1) editContentText(pageById(S.csel.pid), S.csel.items[0]); };
  $('#cRotL').onclick = () => rotateContent(-1);
  $('#cRotR').onclick = () => rotateContent(1);
  const zorder = front => {
    if (S.csel && S.tool === 'objects') { zContent(front); return; }
    const a = selAnnot(); if (!a) return;
    const p = pageById(S.sel.pid), i = p.annots.indexOf(a);
    if ((front && i === p.annots.length - 1) || (!front && i === 0)) return;
    pushHist(); p.annots.splice(i, 1); if (front) p.annots.push(a); else p.annots.unshift(a);
    drawAnnots(p); markDirty(); toast(front ? 'In den Vordergrund gebracht' : 'In den Hintergrund gelegt');
  };
  $('#zFront').onclick = () => zorder(true);
  $('#zBack').onclick = () => zorder(false);
  $('#zUnder').onclick = () => {
    const a = selAnnot(); if (!a || a.t === 'note') return;
    const p = pageById(S.sel.pid);
    pushHist(); if (a.under) delete a.under; else a.under = true;
    drawAnnots(p); markDirty(); renderProps();
    toast(a.under ? 'Liegt jetzt hinter dem PDF-Inhalt (verdeckte Stellen sind nicht sichtbar)' : 'Liegt wieder über dem PDF-Inhalt');
  };
  $('#cMark').onclick = markContent;
  $('#bgSel').addEventListener('change', e => { setProp('bg', e.target.value); if (S.editing) S.editing.ta.focus(); });
  $('#dupBtn').onclick = duplicateSel;
  $('#copyBtn').onclick = () => copySelection(false);
  $('#pasteBtn').onclick = () => pasteClip();
  $('#cmtBtn').onclick = () => { const a = selAnnot(); if (!a) return; const p = pageById(S.sel.pid); if (a.t === 'note') editNote(p, a); else editComment(p, a); };
  // Einfügen aus der System-Zwischenablage: Bilder, Text oder die eigene Kopie
  window.addEventListener('blur', () => { if (S.clip) S.clip.stale = true; });
  document.addEventListener('paste', e => {
    const t = e.target, typing = t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
    if (typing || !$('#calc').hidden && $('#calc').contains(t)) return;
    const dt = e.clipboardData, files = dt ? [...dt.files].filter(f => /^image\//.test(f.type)) : [];
    const text = dt ? dt.getData('text/plain') : '';
    e.preventDefault();
    if (files.length) { insertImages(files); return; }
    if (S.clip && (!S.clip.stale || !text || text === S.clip.sysText)) { pasteClip(); return; }
    if (text) { insertTextAnnot(text); toast('Text eingefügt'); return; }
    toast('Die Zwischenablage ist leer.');
  });

  $('#btnMore').onclick = e => { e.stopPropagation(); if ($('#menu').hidden) openMenu(); else closeMenu(); };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#menu, #btnMore')) closeMenu(); });
  const ACTS = { new: async () => { if (S.lib) { goLibrary('?new=notebook'); return; } if (S.dirty && !S.sample && !await ask('Ungespeicherte Änderungen verwerfen?', `Die Änderungen an „${S.docName}“ gehen verloren.`)) return; paperDialog('new'); },
    wm: watermarkDialog, pn: pageNumberDialog, dup: duplicatePage, png: exportPagePng, txt: exportText, meta: metaDialog,
    open: () => $('#fileOpen').click(), fit: fitWidth, merge: () => $('#fileMerge').click(), rotl: () => rotatePages(-90), rotr: () => rotatePages(90), blank: insertBlank, extract: extractPages, del: deletePages,
    tolib: toLibrary, lib: () => goLibrary(),
    read: () => setReading(true), night: () => setNight(!S.night), pencil: () => setPencilOnly(!S.pencil.only), bm: addBookmark, share: sharePdf, calc: () => window.toggleCalc(),
    saveas: () => saveToFile(true), werkbank: saveWerkbank, collab: collabDialog, toolbar: toolbarDialog, keys: shortcutsDialog, present: () => setPresent(true), speak: () => speakDoc(), dictate, table: () => tableDialog(), qr: qrDialog, versions: versionsDialog, sepia: () => setSepia(!S.sepia), stats: statsDialog, marks: exportMarks, secure: secureDialog, photos: photosDialog, libpages: libPagesDialog,
    tools: toolsHub, organize: () => organizer(true), ocr: ocrDialog, compress: compressDialog, redactsearch: redactSearchDialog, field: () => fieldDialog(), detectfields: detectFields, compare: compareDialog, cloudopen: cloudOpen, cloudsave: cloudSaveDoc,
    record: () => (REC.mr ? recStop() : recStart()), recordings: recordingsDialog, learn: () => openSide('learn'), study: () => studyOverlay('learn'), tasks: () => openSide('tasks'), searchlib: libSearchDialog, split: () => (S2.el ? splitClose() : splitDialog()), hw2text: hwToText, sign: signDialog, verifysig: verifyDialog, cert: certDialog, convert: convertDialog, template: templateNew, autotoc: autoTocDialog, headfoot: headFootDialog,
    cite: () => citeDialog(), citequote: () => citeQuote(), exam: examDialog, mindmap: mindmapOverlay, studystats: studyStatsDialog, pomodoro: () => (pomoState() ? pomoStop() : pomoStart()), formula: formulaTool, einvoice: einvoiceOpen, transcript: () => transcriptDialog(), asklib: () => askLibrary(), cardsx: cardsExchangeDialog, contract: contractDialog, ledger: () => { if (LIB) { libSave().finally(() => { location.href = 'library.html?view=ledger'; }); } else toast('Das Rechnungsbuch gibt es in der Bibliothek.'); }, savever: saveNamedVersion, tour: () => startTour(true), report: () => { if (window.WBReport) WBReport.open(); }, mailmerge: mailMergeDialog, receipts: receiptsDialog, batch: batchOpen, pdfa: pdfaDialog, a11y: a11yDialog };
  ACTS_REF = Object.assign(ACTS, ACTS21);
  /* für „Problem melden“: nur Umfang, keine Inhalte oder Namen */
  window.WB_DOCINFO = () => (S.pages.length ? `${S.pages.length} Seiten, ${S.sources.size} Quelle(n)` : 'keines offen');
  $('[data-act="share"]').hidden = !canShareFiles();
  $('#mPencil').hidden = !COARSE;
  setNight(lsGet('pdfwb.night') === '1'); if (lsGet('pdfwb.sepia') === '1') setSepia(true);
  { const q = $('[data-act="qr"]'); if (q) q.hidden = !window.qrcode; const v = $('#mVersions'); if (v) v.hidden = !LIB; }
  $('#btnRead').onclick = () => setReading(true);
  $('#readExit').onclick = () => setReading(false);
  $('#readNight').onclick = () => setNight(!S.night);
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.reading && !COARSE) setReading(false); });

  // Seitenleiste: Reiter, Lesezeichen und Kommentarliste
  $('.stabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setSideTab(b.dataset.tab); });
  $('#marksPanel').addEventListener('click', e => {
    if (e.target.closest('#bmAdd')) { addBookmark(); return; }
    const del = e.target.closest('[data-del]');
    if (del) { const f = findMark(del.dataset.del); if (f) { f.list.splice(f.list.indexOf(f.b), 1, ...f.b.kids); markDirty(); renderMarks(); } return; }
    const row = e.target.closest('[data-bid]'); if (!row || e.target.closest('input')) return;
    const f = findMark(row.dataset.bid), n = f && pageNo(f.b.pid);
    if (n) { scrollToPage(n - 1); if (innerWidth <= 760) { work.classList.remove('thumbs-open'); $('#btnThumbs').setAttribute('aria-pressed', 'false'); } }
  });
  $('#marksPanel').addEventListener('dblclick', e => { const row = e.target.closest('[data-bid]'); if (row && !e.target.closest('.x')) renameMark(row.dataset.bid); });
  $('#marksPanel').addEventListener('keydown', e => {
    const row = e.target.closest('[data-bid]'); if (!row || e.target.tagName === 'INPUT') return;
    if (e.key === 'Enter') { e.stopPropagation(); row.click(); }
    if (e.key === 'F2') { e.preventDefault(); e.stopPropagation(); renameMark(row.dataset.bid); }
  });
  $('#notesPanel').addEventListener('click', e => {
    if (e.target.closest('#noteExport')) { exportNotes(); return; }
    if (e.target.closest('#noteSettings')) { settingsDialog('cmt'); return; }
    if (e.target.closest('#noteEye')) {
      S.prefs.showMarks = !S.prefs.showMarks; savePrefs(); pagesEl.classList.toggle('hidemarks', !S.prefs.showMarks);
      setMsg(S.prefs.showMarks ? 'Markierungen werden angezeigt' : 'Markierungen ausgeblendet'); renderNotes(); return;
    }
    const b = e.target.closest('[data-aid]'); if (b) gotoAnnot(b.dataset.pid, b.dataset.aid);
  });
  $('#notesPanel').addEventListener('change', e => { if (e.target.id === 'noteFilter') { S.noteFilter = e.target.value; renderNotes(); } });
  pagesEl.classList.toggle('hidemarks', !S.prefs.showMarks);

  // Rechner
  const calcEl = $('#calc');
  const calc = window.WBCalc ? window.WBCalc.createCalculator(calcEl, {
    insertText: t => { insertTextAnnot(winAnsiSafe(t)); toast('Ergebnis auf der Seite eingefügt'); },
    insertImage: (url, w, h) => { const id = registerImage(url, 'png', w, h); placeImage(id, 300); toast('Graph auf der Seite eingefügt'); },
    insertGraph: (src, view, deg) => { toggleCalc(false); insertGraph(src, view, deg); },
    close: () => toggleCalc(false), toast,
  }) : null;
  window.toggleCalc = toggleCalc;
  function toggleCalc(on = calcEl.hidden) {
    if (!calc) { toast('Der Rechner konnte nicht geladen werden.'); return; }
    commitEdit();
    calcEl.hidden = !on;
    $('#btnCalc').setAttribute('aria-pressed', String(on));
    if (on) calc.open();
  }
  $('#btnCalc').onclick = () => toggleCalc();
  $('#calcClose').onclick = () => toggleCalc(false);
  // Rechner auf dem Desktop am Kopf verschieben
  (() => {
    const head = $('.calc-h', calcEl); let st = null;
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || innerWidth <= 760) return;
      const r = calcEl.getBoundingClientRect(); st = { x: e.clientX, y: e.clientY, l: r.left, t: r.top }; head.setPointerCapture(e.pointerId);
    });
    head.addEventListener('pointermove', e => {
      if (!st) return;
      const l = clamp(st.l + e.clientX - st.x, 8, innerWidth - calcEl.offsetWidth - 8), t = clamp(st.t + e.clientY - st.y, 8, innerHeight - 60);
      Object.assign(calcEl.style, { left: l + 'px', top: t + 'px', right: 'auto', bottom: 'auto' });
    });
    const end = () => { if (st) { st = null; calc && calc.redraw(); } };
    head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
  })();
  // ⋯-Menü als aufklappbare Gruppen (eine offen, gemerkt)
  const openGroup = g => { $$('#menu .mg').forEach(x => { const on = x.dataset.g === g && !x.classList.contains('open'); x.classList.toggle('open', on); $('.mgh', x).setAttribute('aria-expanded', String(on)); }); lsSet('pdfwb.menu.g', $('#menu .mg.open') ? g : ''); const o = $('#menu .mg.open'), m = $('#menu'); if (o && !m.hidden) { const a = o.offsetTop, b = a + o.offsetHeight; if (a < m.scrollTop) m.scrollTop = a - 6; else if (b > m.scrollTop + m.clientHeight) m.scrollTop = Math.min(a - 6, b - m.clientHeight + 6); } };
  { const g0 = lsGet('pdfwb.menu.g'); openGroup(g0 == null ? 'file' : g0); }
  $('#menu').addEventListener('click', e => { const h = e.target.closest('.mgh'); if (h) { e.stopPropagation(); openGroup(h.parentElement.dataset.g); } });
  if (!window.WBCloud) { $('#mCloudOpen').hidden = true; $('#mCloudSave').hidden = true; }
  if (!window.WBTools) ['ocr', 'compress'].forEach(k => { const m = $(`#menu [data-act="${k}"]`); if (m) m.hidden = true; });
  if (!window.WBCompare) { const m = $('#menu [data-act="compare"]'); if (m) m.hidden = true; }
  // 1.8: nur zeigen, was hier geht
  const hideAct = k => { const m = $(`#menu [data-act="${k}"]`); if (m) m.hidden = true; };
  if (!window.WBSign) ['sign', 'verifysig'].forEach(hideAct);
  if (!window.WBConvert) ['convert', 'autotoc'].forEach(hideAct);
  if (!window.WBTemplates) hideAct('template');
  // 1.9
  if (!window.WBCite) hideAct('cite');
  if (!window.WBStats) hideAct('studystats');
  if (!window.WBEInvoice) hideAct('einvoice');
  if (!window.WBConvert || !window.WBTools) hideAct('mailmerge');
  if (!window.WBScan) hideAct('receipts');
  if (!window.WBBatch) hideAct('batch');
  if (!window.WBPdfA) hideAct('pdfa');
  if (!AIX) ['formula', 'contract'].forEach(hideAct);
  // 2.0
  if (!window.WBLibChat || !LIB || !window.WBSearch) hideAct('asklib');
  if (!window.WBAnki) hideAct('cardsx');
  if (!window.WBLedger || !LIB) hideAct('ledger');
  if (!LIB) hideAct('savever');
  // 2.2: später geladene Module – Menüpunkte freischalten, sobald sie da sind
  addEventListener('wb-lazy', () => {
    const show = (k, ok) => { const m = $(`#menu [data-act="${k}"]`); if (m && ok) m.hidden = false; };
    show('compare', !!window.WBCompare); ['convert', 'autotoc'].forEach(k => show(k, !!window.WBConvert)); show('cite', !!window.WBCite);
    show('einvoice', !!window.WBEInvoice); show('mailmerge', !!(window.WBConvert && window.WBTools)); show('receipts', !!window.WBScan);
    show('batch', !!window.WBBatch); show('pdfa', !!window.WBPdfA); show('asklib', !!(window.WBLibChat && LIB && window.WBSearch)); show('cardsx', !!window.WBAnki);
  });
  if (!S.renderMode && !new URLSearchParams(location.search).get('share')) setTimeout(() => startTour(false), 1800);
  statsBind();
  viewer.addEventListener('pointermove', e => {
    if (!S.shareSess || !S.shareSess.cursor) return;
    const pg = e.target.closest && e.target.closest('.page'); if (!pg) return;
    const el = els.get(pg.dataset.id); if (!el) return;
    const r = el.svg.getBoundingClientRect();
    S.shareSess.cursor({ pid: pg.dataset.id, x: Math.round((e.clientX - r.left) / S.zoom), y: Math.round((e.clientY - r.top) / S.zoom) });
  }, { passive: true });
  if (!recOk()) { hideAct('record'); $('#btnRec').hidden = true; }
  if (LIB && window.WBSearch) $('#mSearchLib').hidden = false;
  $('#btnRec').onclick = () => ACTS.record();
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f' && LIB && window.WBSearch) { e.preventDefault(); e.stopPropagation(); libSearchDialog(); } }, true);
  $('#menu').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; closeMenu(); const f = ACTS[b.dataset.act]; if (f) f(); });
  $('#menu').addEventListener('keydown', e => {
    const items = $$('[data-act]', $('#menu')).filter(x => x.offsetParent), i = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Escape') { closeMenu(); $('#btnMore').focus(); }
  });

  const narrow = () => innerWidth <= 760;
  $('#btnThumbs').onclick = () => {
    if (narrow()) work.classList.toggle('thumbs-open'); else work.classList.toggle('nothumbs');
    const open = narrow() ? work.classList.contains('thumbs-open') : !work.classList.contains('nothumbs');
    $('#btnThumbs').setAttribute('aria-pressed', String(open));
  };
  if (narrow()) $('#btnThumbs').setAttribute('aria-pressed', 'false');

  $('#swatches').addEventListener('click', e => { const b = e.target.closest('.sw'); if (!b) return; setProp('color', b.dataset.c); if (S.editing) S.editing.ta.focus(); });
  $('#penKind').addEventListener('click', e => {
    const b = e.target.closest('button[data-k]'); if (!b) return;
    const k = b.dataset.k, tg = propTarget();
    if (tg && tg.isAnnot && tg.type === 'pen') { setProp('kind', k); return; }
    PEN_KINDS[TP.pen.kind] = { sw: TP.pen.sw, op: TP.pen.op, color: TP.pen.color };
    Object.assign(TP.pen, PEN_KINDS[k], { kind: k });
    renderProps();
  });
  $('#shapeChk').addEventListener('change', e => { TP.pen.shapes = e.target.checked; });
  $('#eraseIn').addEventListener('input', e => { TP.eraser.size = +e.target.value; $('#eraseOut').textContent = TP.eraser.size + ' pt'; });
  $('#scaleSel').addEventListener('change', e => setProp('scale', +e.target.value));
  $('#unitSel').addEventListener('change', e => setProp('unit', e.target.value));
  $('#pencilChip').addEventListener('click', () => setPencilOnly(!S.pencil.only));
  $('#colorPick').addEventListener('input', e => setProp('color', e.target.value, true));
  $('#colorPick').addEventListener('change', () => { S.propEdit = false; });
  $('#strokeIn').addEventListener('input', e => setProp('sw', +e.target.value, true));
  $('#strokeIn').addEventListener('change', () => { S.propEdit = false; });
  $('#opIn').addEventListener('input', e => setProp('op', +e.target.value, true));
  $('#opIn').addEventListener('change', () => { S.propEdit = false; });
  $('#fontSel').addEventListener('change', e => {
    const v = e.target.value, tg = propTarget();
    setProp('font', v); if (S.editing) S.editing.ta.focus();
    ensureFont(v, tg && tg.obj.bold).then(() => { if (S.editing) styleTA(); const p = S.sel ? pageById(S.sel.pid) : S.msel ? pageById(S.msel.pid) : null; if (p) drawAnnots(p); });
  });
  $('#sizeIn').addEventListener('change', e => { const v = clamp(+e.target.value || 12, 4, 144); setProp('size', v); S.propEdit = false; if (S.editing) S.editing.ta.focus(); });
  $('#boldBtn').onclick = () => { const tg = propTarget(); if (tg) setProp('bold', !tg.obj.bold); if (S.editing) S.editing.ta.focus(); };
  $('#stampSel').innerHTML = STAMPS.map(([t]) => `<option value="${t}">${t === '{datum}' ? 'Datum (' + today() + ')' : t}</option>`).join('') + '<option value="" hidden>Eigener Text</option>';
  $('#stampSel').addEventListener('change', e => {
    const v = e.target.value, st = STAMPS.find(s => s[0] === v); if (!st) return;
    const tg = propTarget(); if (!tg) return;
    TP.stamp.text = v; TP.stamp.color = st[1];
    if (tg.isAnnot) { pushHist(); tg.obj.text = v === '{datum}' ? today() : v; tg.obj.color = st[1]; drawAnnots(pageById(S.sel.pid)); markDirty(); }
    renderProps();
  });

  const fi = $('#findInput');
  fi.addEventListener('input', () => { clearTimeout(findT); findT = setTimeout(() => runFind(fi.value), 260); });
  fi.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); if (!S.find || S.find.q !== fi.value.trim().toLowerCase()) runFind(fi.value); else goHit(S.find.i + (e.shiftKey ? -1 : 1)); }
    if (e.key === 'Escape') { fi.value = ''; runFind(''); fi.blur(); closeFind(); }
    if (e.key === 'ArrowDown' && S.find && S.find.hits.length) { e.preventDefault(); goHit(S.find.i + 1); }
    if (e.key === 'ArrowUp' && S.find && S.find.hits.length) { e.preventDefault(); goHit(S.find.i - 1); }
  });
  fi.addEventListener('focus', () => { $('.find').classList.add('open'); if (S.find) findList(true); });
  $('#findToggle').onclick = () => openFind();
  $('#findClose').onclick = () => { fi.value = ''; runFind(''); closeFind(); };
  $('#findList').addEventListener('mousedown', e => e.preventDefault());
  $('#findList').addEventListener('click', e => {
    const r = e.target.closest('[data-h]'); if (r) { goHit(+r.dataset.h); if (innerWidth <= 760) closeFind(true); return; }
    if (e.target.closest('[data-fl="lib"]')) { closeFind(true); libSearchDialog(); }
  });
  $('#findList').addEventListener('change', e => { const o = e.target.closest('[data-fo]'); if (!o) return; FIND_OPT[o.dataset.fo] = o.checked; lsSet('pdfwb.findopt', JSON.stringify(FIND_OPT)); runFind(fi.value); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.find')) closeFind(true); }, true);
  $('#findNext').onclick = () => S.find && goHit(S.find.i + 1);
  $('#findPrev').onclick = () => S.find && goHit(S.find.i - 1);

  thumbsEl.addEventListener('click', e => {
    const t = e.target.closest('.thumb'); if (!t) return;
    const i = S.pages.findIndex(p => p.id === t.dataset.id);
    if (e.shiftKey) { const a = Math.min(S.cur, i), b = Math.max(S.cur, i); S.selPages = new Set(S.pages.slice(a, b + 1).map(p => p.id)); }
    else if (e.ctrlKey || e.metaKey) {
      if (S.selPages.size === 0 && S.pages[S.cur]) S.selPages.add(S.pages[S.cur].id);
      if (S.selPages.has(t.dataset.id)) S.selPages.delete(t.dataset.id); else S.selPages.add(t.dataset.id);
    } else S.selPages = new Set([t.dataset.id]);
    scrollToPage(i); markThumbSel();
    if (S.selPages.size > 1) setMsg(`${S.selPages.size} Seiten ausgewählt · Drehen, Löschen und Extrahieren gelten für alle`);
    else setMsg('');
    if (innerWidth <= 760) { work.classList.remove('thumbs-open'); $('#btnThumbs').setAttribute('aria-pressed', 'false'); }
  });
  let dragPid = null;
  const clearDrop = () => $$('.thumb.db,.thumb.da', thumbsEl).forEach(x => x.classList.remove('db', 'da'));
  thumbsEl.addEventListener('dragstart', e => { const t = e.target.closest('.thumb'); if (!t) return; dragPid = t.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'seite'); });
  thumbsEl.addEventListener('dragover', e => {
    if (!dragPid) return;
    const t = e.target.closest('.thumb'); if (!t) return;
    e.preventDefault(); clearDrop();
    const r = t.getBoundingClientRect(); t.classList.add(e.clientY < r.top + r.height / 2 ? 'db' : 'da');
  });
  thumbsEl.addEventListener('drop', e => {
    if (!dragPid) return;
    e.preventDefault();
    const t = e.target.closest('.thumb'); clearDrop();
    if (t) { const i = S.pages.findIndex(p => p.id === t.dataset.id), r = t.getBoundingClientRect(); movePage(dragPid, e.clientY < r.top + r.height / 2 ? i : i + 1); }
    dragPid = null;
  });
  thumbsEl.addEventListener('dragend', () => { dragPid = null; clearDrop(); });

  // Dateien ins Fenster ziehen
  let dragDepth = 0;
  const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  window.addEventListener('dragenter', e => { if (!hasFiles(e)) return; dragDepth++; $('#drop').hidden = false; });
  window.addEventListener('dragleave', e => { if (!hasFiles(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) $('#drop').hidden = true; });
  window.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', e => {
    if (!hasFiles(e)) return;
    e.preventDefault(); dragDepth = 0; $('#drop').hidden = true;
    const files = [...e.dataTransfer.files];
    const pdfs = files.filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    const imgs = files.filter(f => /^image\//.test(f.type));
    if (pdfs.length) openFiles(pdfs, S.sample ? 'replace' : (e.shiftKey ? 'append' : 'replace'));
    else if (imgs.length) {
      const w = e.target.closest && e.target.closest('.page');
      const p = w ? pageById(w.dataset.id) : null;
      insertImages(imgs, p, p ? ptIn(e, els.get(p.id)) : null);
    } else toast('Nur PDFs und Bilder können hier abgelegt werden.');
  });

  // Unterschrift
  $('#sigTabDraw').onclick = () => setSigMode('draw');
  $('#sigTabType').onclick = () => setSigMode('type');
  $('#sigText').addEventListener('input', drawTypedSig);
  $('#sigClear').onclick = () => { clearSig(); if (sig.mode === 'type') { $('#sigText').value = ''; $('#sigText').focus(); } };
  $('#sigCancel').onclick = closeSig;
  $('#sigOk').onclick = sigOk;
  $('#sigSaved').onclick = () => { try { useSignature(JSON.parse(lsGet('pdfwb.signature'))); } catch (e) { toast('Die gespeicherte Unterschrift ist nicht mehr verfügbar.'); } };
  $('#sigColors').addEventListener('click', e => {
    const b = e.target.closest('.sw'); if (!b) return;
    sig.color = b.dataset.c;
    $$('.sw', $('#sigColors')).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (sig.mode === 'type') drawTypedSig();
  });
  $('#sigModal').addEventListener('pointerdown', e => { if (e.target.id === 'sigModal') closeSig(); });

  // Tastatur
  let lastNudge = 0;
  window.addEventListener('keydown', e => {
    const tgt = e.target, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName) || tgt.isContentEditable;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    // nur ansehen: Blättern, Zoom, Suche und Vollbild erlaubt, alles andere nicht
    if (S.viewonly && !typing && !/^(arrow|page|home|end|escape|f$|f11|\?)/.test(k) && !(mod && /^[f+=\-0p]$/.test(k)) && !(k === ' ')) { if (k.length === 1 || /delete|backspace/.test(k)) { e.preventDefault(); return; } }
    if (!$('#sigModal').hidden || !$('#askModal').hidden || !$('#dlg').hidden || !$('#noteModal').hidden) {
      if (e.key === 'Escape') {
        if (!$('#sigModal').hidden) closeSig();
        else if (!$('#askModal').hidden) $('#askNo').click();
        else if (!$('#dlg').hidden) $('#dlgCancel').click();
        else $('#noteCancel').click();
      }
      if (e.key === 'Enter' && !$('#dlg').hidden && tgt.tagName !== 'BUTTON') { e.preventDefault(); $('#dlgOk').click(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !$('#noteModal').hidden) { e.preventDefault(); $('#noteOk').click(); }
      return;
    }
    if (!$('#menu').hidden && e.key === 'Escape') { closeMenu(); return; }
    if (mod && k === 's' && S.file) { e.preventDefault(); saveToFile(e.shiftKey); return; }
    if (mod && k === 's') { e.preventDefault(); if (S.lib && !e.shiftKey) { libSave().then(() => { setMsg('In der Bibliothek gesichert'); toast('In der Bibliothek gesichert · Als PDF-Datei: „Exportieren“ oder Strg+Umschalt+S'); }); } else savePdf(); return; }
    if (mod && k === 'o') { e.preventDefault(); $('#fileOpen').click(); return; }
    if (mod && k === 'f' && !e.shiftKey) { e.preventDefault(); openFind(); return; }
    if (typing) return;
    if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); redo(); return; }
    if (mod && k === 'c') { if (copySelection(false)) e.preventDefault(); return; }
    if (mod && k === 'x') { if (S.tool !== 'objects' && copySelection(true)) e.preventDefault(); return; }
    if (mod && k === 'v') return; // übernimmt das paste-Ereignis
    if (mod && k === 'd') { e.preventDefault(); duplicateSel(); return; }
    if (mod && k === 'a' && S.tool === 'select') { e.preventDefault(); const p = S.pages[S.cur]; if (p) setMulti(p.id, p.annots.map(a => a.id)); return; }
    if (mod && (k === '+' || k === '=')) { e.preventDefault(); zoomStep(1); return; }
    if (mod && k === '-') { e.preventDefault(); zoomStep(-1); return; }
    if (mod && k === '0') { e.preventDefault(); fitWidth(); return; }
    if (mod || e.altKey) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (S.csel) { e.preventDefault(); deleteContent(); }
      else if (selAnnot() || S.msel) { e.preventDefault(); deleteSel(); }
      return;
    }
    if (e.key === 'Escape' && !$('#aiPanel').hidden) { toggleAI(false); return; }
    if (e.key === 'Escape') { if (S.reading) setReading(false); else if (S.csel) setCsel(null, []); else if (S.sel || S.msel) setMulti(null, []); else setTool('select'); return; }
    if (k === 'f') { setReading(!S.reading); return; }
    if (e.key === '?') { e.preventDefault(); shortcutsDialog(); return; }
    if (k === 'y' && AIX) { e.preventDefault(); toggleAI(); return; }
    if (S.reading && (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ')) { e.preventDefault(); scrollToPage(Math.min(S.pages.length - 1, S.cur + 1)); return; }
    if (S.reading && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) { e.preventDefault(); scrollToPage(Math.max(0, S.cur - 1)); return; }
    if (e.key === 'Enter' && S.csel && S.csel.items.length === 1 && S.csel.items[0].kind === 'text') { e.preventDefault(); editContentText(pageById(S.csel.pid), S.csel.items[0]); return; }
    if (e.key.startsWith('Arrow') && S.csel && S.tool === 'objects') {
      e.preventDefault();
      const st = e.shiftKey ? 10 : 1;
      nudgeContent(e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0);
      return;
    }
    if (e.key.startsWith('Arrow') && S.msel) {
      e.preventDefault();
      const st = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      const now = Date.now(); if (now - lastNudge > 700) pushHist(); lastNudge = now;
      const s = selectedAnnots(); s.list.forEach(a => Object.assign(a, translated(a, dx, dy))); drawAnnots(s.p); markDirty();
      return;
    }
    if (e.key.startsWith('Arrow') && selAnnot()) {
      e.preventDefault();
      const st = e.shiftKey ? 10 : 1, dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0, dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      const now = Date.now(); if (now - lastNudge > 700) pushHist(); lastNudge = now;
      const a = selAnnot(); Object.assign(a, translated(a, dx, dy)); drawAnnots(pageById(S.sel.pid)); markDirty();
      return;
    }
    if (e.key === 'PageDown') { e.preventDefault(); scrollToPage(Math.min(S.pages.length - 1, S.cur + 1)); return; }
    if (e.key === 'PageUp') { e.preventDefault(); scrollToPage(Math.max(0, S.cur - 1)); return; }
    if (k === 'i') { $('#fileImg').click(); return; }
    if (k === 'u') { openSig(); return; }
    if (k === 'z') { window.toggleCalc(); return; }
    if (KEYS[k]) setTool(KEYS[k]);
  });
  window.addEventListener('beforeunload', e => { if (S.dirty && !S.sample) { e.preventDefault(); e.returnValue = ''; } });
}

/* ---------- Bibliothek (Webseite und Desktop-App) ----------
   ?doc=<id> öffnet ein Dokument aus der Bibliothek; jede Änderung wird dort automatisch gesichert. */
const LIB = window.WBStore || null;
function libState(s) {
  const el = $('#libState'); if (!el || !S.lib) return;
  el.hidden = false; el.dataset.s = s;
  el.textContent = { pending: 'Änderungen …', saving: 'Sichert …', saved: 'Gesichert', error: 'Nicht gesichert' }[s] || '';
  el.title = s === 'saved' ? 'Automatisch in der Bibliothek gesichert' : s === 'error' ? 'Konnte nicht in der Bibliothek sichern' : '';
}
async function pageThumb() {
  const p = S.pages[0]; if (!p) return null;
  try {
    const proxy = proxyOf(p), base = proxy.getViewport({ scale: 1, rotation: rotOf(p) }), vp = proxy.getViewport({ scale: 360 / base.width, rotation: rotOf(p) });
    const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
    const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    await proxy.render({ canvasContext: ctx, viewport: vp }).promise;
    if (p.annots.length) {
      const [W, H] = dims(p);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="0 0 ${W} ${H}">${p.annots.map(annotSVG).join('')}</svg>`;
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
      ctx.drawImage(img, 0, 0, c.width, c.height);
    }
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
  } catch (e) { return null; }
}
let libSaving = null;
async function libSave() {
  clearTimeout(autoT);
  if (!S.lib || !LIB || !S.pages.length) return;
  if (libSaving) { await libSaving; if (!S.dirty) return; }
  libSaving = (async () => {
    libState('saving');
    try {
      commitEdit();
      const state = docState();
      state.dirty = false;
      const sources = [...S.sources.values()].map(x => ({ id: x.id, name: x.name, bytes: x.bytes }));
      await persistAudio();
      await LIB.saveDoc(S.lib.id, { state, sources, thumb: await pageThumb(), pages: S.pages.length });
      S.dirty = false; updateTitle(); libState('saved');
      scheduleDrive(); snapshotVersion(false);
    } catch (e) { console.error(e); libState('error'); toast('In der Bibliothek sichern fehlgeschlagen: ' + (e.message || e)); }
  })();
  try { await libSaving; } finally { libSaving = null; }
}
/* Google-Drive-Backup des offenen Dokuments: kurz nach dem Sichern die PDF erzeugen und hochladen */
let driveT = 0, driveBusy = false;
const gdWants = () => !!(window.WBDrive && window.WBDrive.enabled() && (!window.WBDrive.wants || window.WBDrive.wants('change')));
const clWants = () => !!(window.WBCloud && window.WBCloud.wants());
function scheduleDrive(ms = 10000) {
  if (!S.lib || S.renderMode) return;
  // im Modus „beim Schließen“, „täglich“ oder „manuell“ sichert die Bibliothek, nicht jede Speicherung hier
  if (!gdWants() && !clWants()) return;
  clearTimeout(driveT); driveT = setTimeout(driveBackup, ms);
}
async function driveBackup() {
  if (driveBusy) { scheduleDrive(3000); return; }
  if (!S.lib || S.dirty) { scheduleDrive(4000); return; }
  driveBusy = true;
  try {
    const id = S.lib.id, bytes = await buildPdf(S.pages), done = [];
    if (gdWants()) {
      if (await window.WBDrive.backupNow(id, bytes)) done.push('Drive');
      else if (window.WBDrive.info().status === 'auth') { const el = $('#libState'); if (el) el.title = 'Google Drive: Anmeldung abgelaufen, in der Bibliothek auf „Fortsetzen“ tippen'; }
    }
    if (clWants() && await window.WBCloud.backupNow(id, bytes)) done.push(...window.WBCloud.enabledIds().map(k => window.WBCloud.info(k).short));
    const el = $('#libState');
    if (done.length && el && el.dataset.s === 'saved') { el.textContent = 'Gesichert · ' + (done.length === 1 ? done[0] : 'Cloud'); el.title = 'In der Bibliothek und in ' + done.join(', ') + ' gesichert'; }
  } catch (e) { console.warn('Drive', e); }
  driveBusy = false;
}
async function openLibDoc(id) {
  busy(true, 'Dokument wird geöffnet …');
  try {
    const rec = await LIB.loadDoc(id);
    S.lib = { id, name: rec.item.name };
    if (rec.state) {
      await applyState(rec.state, async sid => rec.sources.find(x => x.id === sid));
      S.docName = rec.item.name + '.pdf';
    } else {
      // frisch importiert: erste Quelle öffnen, Quell-ID bleibt die der Bibliothek
      const src = rec.sources[0];
      const pages = await addSource(src.bytes, rec.item.name + '.pdf', src.id);
      S.bookmarks = await importOutline(src.id, pages);
      S.pages = pages; S.docName = rec.item.name + '.pdf'; S.sample = false; S.dirty = false; S.hist = []; S.fut = []; S.cur = 0;
      try {
        const info = (await S.sources.get(src.id).pdf.getMetadata()).info || {};
        S.meta = { title: info.Title || '', author: info.Author || '', subject: info.Subject || '', keywords: info.Keywords || '' };
      } catch (e) { /* keine Metadaten */ }
      S.zoom = initialZoom(); buildViewer(); updateTitle(); updateUndo();
    }
    S.dirty = false; updateTitle(); setTimeout(einvoiceCheck, 600);
    document.title = rec.item.name + ' · PDF Werkbank';
    const dec = rec.sources.filter(x => S.decrypted.has(x.id) && S.sources.get(x.id));
    if (dec.length && !S.renderMode) {
      for (const x of dec) await LIB.putBlob(`src:${id}:${x.id}`, { name: x.name, bytes: S.sources.get(x.id).bytes });
      await LIB.update(id, { contentDirty: true, upSrc: [] });
    }
    libState('saved'); libUI();
    busy(false); setMsg('Aus der Bibliothek geöffnet · Änderungen werden automatisch gesichert');
    ensureFontsOf(S.pages);
    if (!S.renderMode && !/[?&](page|q)=/.test(location.search)) resumePos();
    if (!S.renderMode) attachShareForLib();
    // Vorschau nachziehen, falls noch keine da ist
    if (!(await LIB.getBlob('thumb:' + id))) { const t = await pageThumb(); if (t) await LIB.putBlob('thumb:' + id, t); }
    return true;
  } catch (e) {
    console.error(e); busy(false);
    S.lib = null;
    if (S.renderMode) { parent.postMessage({ wbRender: id, error: e.message || String(e) }, location.origin === 'null' ? '*' : location.origin); return false; }
    await ask('Dokument nicht verfügbar', e.message || String(e), 'Zur Bibliothek', 'Hier bleiben', false).then(y => { if (y) location.href = 'library.html'; });
    return false;
  }
}
async function goLibrary(extra = '') {
  if (S.lib && S.dirty) await libSave();
  else if (S.lib && libSaving) await libSaving;
  location.href = 'library.html' + extra;
}
/* aktuelles (nicht gespeichertes) Dokument in die Bibliothek übernehmen */
async function toLibrary() {
  if (!LIB || S.lib || !S.pages.length) return;
  busy(true, 'Wird in die Bibliothek übernommen …');
  try {
    const first = [...S.sources.values()][0];
    const it = await LIB.importPdf(first.bytes, S.docName.replace(/\.pdf$/i, ''), null, { pages: S.pages.length });
    S.lib = { id: it.id, name: it.name };
    S.sample = false;
    history.replaceState(null, '', 'index.html?doc=' + encodeURIComponent(it.id));
    busy(false);
    await libSave();
    libUI();
    try { await idbDel('session'); } catch (e) { /* egal */ }
    toast(`„${it.name}“ ist jetzt in der Bibliothek`);
  } catch (e) { console.error(e); busy(false); toast('Übernehmen fehlgeschlagen: ' + (e.message || e)); }
}
/* Öffnen im Bibliotheksmodus: neue PDFs in die Bibliothek legen und das erste öffnen */
async function openIntoLibrary(pdfs) {
  busy(true, 'PDF wird in die Bibliothek gelegt …');
  try {
    let first = null;
    for (const f of pdfs) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const it = await LIB.importPdf(bytes, f.name, null, {});
      first = first || it;
    }
    if (S.dirty) await libSave();
    location.href = 'index.html?doc=' + encodeURIComponent(first.id);
  } catch (e) { busy(false); toast('Öffnen fehlgeschlagen: ' + (e.message || e)); }
}
function libUI() {
  const b = $('#btnLib'); if (!b) return;
  b.hidden = !LIB;
  const m = $('#mToLib'); if (m) m.hidden = !LIB || !!S.lib;
  const lp = $('#mLibPages'); if (lp) lp.hidden = !S.lib;
  const mc = $('#mCollab'); if (mc) mc.hidden = !window.WBShare || (!S.lib && !S.share);
  document.body.classList.toggle('libmode', !!S.lib);
  const sv = $('#btnSave');
  if (S.lib) { sv.title = 'Als PDF-Datei exportieren'; const l = sv.querySelector('.lbl'); if (l) l.textContent = 'Exportieren'; }
}
if (window.wbDesktop) document.documentElement.classList.add('desktop', window.wbDesktop.platform === 'darwin' ? 'mac' : 'win');
// vor einem Update offene Änderungen sichern
window.wbFlush = async () => { if (S.lib && S.dirty) await libSave(); };

/* Befehlspalette (Strg/⌘+K): Werkzeuge, Menüpunkte, Seiten */
function paletteProvider(q) {
  const out = [];
  const keyOf = t => Object.keys(KEYS).find(k => KEYS[k] === t);
  for (const [t, label] of Object.entries(TOOL_NAMES)) {
    if (!$(`[data-tool="${t}"]`)) continue;
    const k = keyOf(t);
    out.push({ group: 'Werkzeug', label, hint: k ? k.toUpperCase() : '', run: () => setTool(t) });
  }
  for (const b of $$('#menu [data-act]')) {
    const h = b.closest('[hidden]');
    if (b.hidden || (h && h.id !== 'menu')) continue;
    out.push({ group: 'Aktion', label: b.textContent.replace(/…/g, '').trim(), run: () => b.click() });
  }
  const A = (label, run, hint, keys) => out.push({ group: 'Aktion', label, run, hint, keys });
  A(S.lib ? 'Als PDF-Datei exportieren' : 'PDF speichern', savePdf, S.lib ? 'Strg+Umschalt+S' : 'Strg+S', 'download speichern export');
  if (S.lib) A('In der Bibliothek sichern', () => libSave(), 'Strg+S');
  if (LIB) A('Zur Bibliothek', () => goLibrary(), '', 'start ordner home');
  A('PDF öffnen', () => $('#fileOpen').click(), 'Strg+O');
  A('Im Dokument suchen', () => openFind(), 'Strg+F', 'finden');
  A('Präsentieren mit Laserpointer', () => { setReading(true); setTool('laser'); }, 'F, J', 'vollbild präsentation laser');
  A('Rückgängig', undo, 'Strg+Z'); A('Wiederholen', redo, 'Strg+Y');
  A('Vergrößern', () => $('#btnZoomIn').click(), 'Strg +'); A('Verkleinern', () => $('#btnZoomOut').click(), 'Strg −');
  A('Seitenbreite', fitWidth, 'Strg+0', 'zoom anpassen');
  A('Nach Updates suchen', () => { if (window.WBUpdate) window.WBUpdate.check(true); }, '', 'update version aktualisieren');
  if (AIX) {
    out.push({ group: 'KI', label: 'KI-Assistent öffnen', hint: 'Y', keys: 'chatgpt claude ai frage', run: () => toggleAI(true) });
    for (const a of AI_ACTIONS) out.push({ group: 'KI', label: 'KI: ' + a.l, keys: 'chatgpt claude ai', run: () => { toggleAI(true); $(`#aiQuick [data-q="${a.k}"]`).click(); } });
  }
  const n = parseInt(String(q || '').replace(/\D/g, ''), 10);
  if (n >= 1 && n <= S.pages.length) out.push({ group: 'Seite', label: 'Gehe zu Seite ' + n, hint: 'von ' + S.pages.length, run: () => scrollToPage(n - 1), keys: String(n) });
  for (const b of S.bookmarks || []) { const i = S.pages.findIndex(p => p.id === b.pid); if (i >= 0) out.push({ group: 'Lesezeichen', label: b.title || b.name || 'Lesezeichen', hint: 'S. ' + (i + 1), run: () => scrollToPage(i) }); }
  return out;
}
if (window.WBPalette) window.WBPalette.add(paletteProvider);

/* ======================= Version 2.1 ======================= */
const ACTS21 = {};

/* ---------- Handschrift durchsuchbar ----------
 * Nach einer Schreibpause werden neue Striche zu Wortgruppen zusammengefasst und im Hintergrund erkannt
 * (mit der KI, wenn eingerichtet, sonst mit der Texterkennung auf dem Gerät). Der Text hängt am ersten Strich
 * der Gruppe (a.ink, a.inkIds) und wird in der Suche, der Bibliothekssuche und als unsichtbarer Text in der PDF gefunden. */
const INK = { mode: lsGet('pdfwb.inkindex') || 'auto', t: 0, running: false, done: 0 };
function inkStore(strokes, text) {
  if (!strokes.length) return;
  const head = strokes[0], ids = strokes.map(a => a.id).sort().join(',');
  strokes.slice(1).forEach(a => { delete a.ink; delete a.inkIds; });
  if (text && text.trim() && !/^\[\?\]$/.test(text.trim())) { head.ink = text.trim().slice(0, 2000); head.inkIds = ids; }
  else { delete head.ink; head.inkIds = ids; } // leer erkannt: nicht jedes Mal neu versuchen
}
/* Striche zu Gruppen (Wörter/Zeilen) zusammenfassen: Rahmen, die sich mit etwas Abstand berühren */
function inkClusters(p) {
  const st = p.annots.filter(a => a.t === 'pen' && penKind(a) !== 'marker' && a.pts && a.pts.length > 1);
  if (!st.length) return [];
  const bs = st.map(bbox), par = st.map((_, i) => i);
  const find = i => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) {
    const a = bs[i], b = bs[j], h = Math.max(8, Math.min(Math.max(a.h, b.h), 40));
    const gx = h * 1.1, gy = h * 0.35;
    if (a.x - gx < b.x + b.w && b.x - gx < a.x + a.w && a.y - gy < b.y + b.h && b.y - gy < a.y + a.h) par[find(i)] = find(j);
  }
  const g = new Map();
  st.forEach((a, i) => { const r = find(i); if (!g.has(r)) g.set(r, []); g.get(r).push(a); });
  // Reihenfolge wie geschrieben (erster Strich zuerst), Gruppen ohne Reste behalten
  return [...g.values()].map(list => list.sort((a, b) => p.annots.indexOf(a) - p.annots.indexOf(b)));
}
function inkStale(group) {
  const ids = group.map(a => a.id).sort().join(',');
  return !group.some(a => a.inkIds === ids);
}
function inkSchedule() {
  if (INK.mode === 'off') return;
  clearTimeout(INK.t);
  INK.t = setTimeout(inkRun, 3500);
}
async function inkRun() {
  if (INK.running || INK.mode === 'off' || !S.pages.length) return;
  if (drag) { inkSchedule(); return; } // gerade am Schreiben
  const useAI = INK.mode !== 'ocr' && AIX && AIX.info().ready;
  if (!useAI && !window.WBTools) return;
  // aktuelle Seite zuerst
  const order = [S.pages[S.cur]].concat(S.pages.filter((_, i) => i !== S.cur)).filter(Boolean);
  const todo = [];
  for (const p of order) for (const g of inkClusters(p)) if (inkStale(g)) todo.push([p, g]);
  if (!todo.length) return;
  INK.running = true;
  let changed = 0;
  try {
    for (const [p, g] of todo.slice(0, 8)) {
      if (!S.pages.includes(p) || !g.every(a => p.annots.includes(a))) continue;
      const { c } = await inkCanvas(g);
      let text = '';
      try {
        if (useAI) text = await AIX.ask({ instructions: 'Du transkribierst Handschrift. Gib NUR den geschriebenen Text zurück, ohne Kommentar. Zeichnungen, Pfeile oder Kritzeleien ohne Text: gib nichts zurück. Formeln in normaler Schreibweise.', messages: [{ role: 'user', text: 'Was steht hier?', images: [c.toDataURL('image/jpeg', 0.85)] }], maxTokens: 300 });
        else { const r = await WBTools.recognizeImage(c, 'deu+eng'); text = (r.confidence == null || r.confidence > 45) ? r.text : ''; }
      } catch (e) { if (useAI) { INK.mode === 'auto' && console.warn('Handschrift (KI)', e); break; } }
      text = String(text || '').replace(/^```[a-z]*\n?|```$/g, '').replace(/[^\S\n]+/g, ' ').trim();
      if (!g.every(a => p.annots.includes(a))) continue; // inzwischen gelöscht
      inkStore(g, text); changed++;
      if (text) INK.done++;
    }
  } finally { INK.running = false; }
  if (changed) { markDirtyQuiet(); if (todo.length > 8) inkSchedule(); }
}
/* Speichern anstoßen, ohne die Rückgängig-Liste zu füllen */
function markDirtyQuiet() { const was = S.dirty; S.dirty = true; updateTitle(); scheduleAutosave(); if (!was && S.file) fileState(); }
{
  const md = markDirty;
  markDirty = function () { md.apply(this, arguments); inkSchedule(); };
}
function inkModeLabel() { return { auto: 'automatisch', ocr: 'nur auf dem Gerät', off: 'aus' }[INK.mode]; }
ACTS21.lang = () => { if (window.WBI18n) WBI18n.set(WBI18n.lang === 'en' ? 'de' : 'en'); };
if (window.WBI18n && WBI18n.lang === 'en') document.addEventListener('DOMContentLoaded', () => { const b = document.querySelector('[data-act=lang]'); if (b) b.textContent = 'Deutsche Oberfläche'; });
ACTS21.inkindex = () => {
  const n = S.pages.reduce((s, p) => s + p.annots.filter(a => a.ink).length, 0);
  dialog('Handschrift durchsuchbar', `<p class="note" style="margin:0">Was du mit dem Stift schreibst, wird nach einer kurzen Pause im Hintergrund gelesen. Danach findet die Suche (Strg+F), die Bibliothekssuche und jedes andere PDF-Programm den Text – die Handschrift bleibt, wie sie ist.</p>
    <div class="seg" role="radiogroup" style="margin:12px 0">${[['auto', 'Automatisch', 'KI, wenn eingerichtet, sonst auf dem Gerät'], ['ocr', 'Nur auf dem Gerät', 'nichts verlässt den Rechner, weniger genau'], ['off', 'Aus', '']].map(([k, l, d]) => `<label class="chkrow"><input type="radio" name="inkm" value="${k}" ${INK.mode === k ? 'checked' : ''}> <span><b>${l}</b>${d ? ` <small class="note">${d}</small>` : ''}</span></label>`).join('')}</div>
    <p class="note" style="margin:0">In diesem Dokument: ${n} erkannte ${n === 1 ? 'Stelle' : 'Stellen'}.</p>`, 'Übernehmen', b => {
    const v = (b.querySelector('input[name=inkm]:checked') || {}).value || 'auto';
    INK.mode = v; lsSet('pdfwb.inkindex', v);
    toast('Handschrift durchsuchbar: ' + inkModeLabel());
    if (v !== 'off') { clearTimeout(INK.t); INK.t = setTimeout(inkRun, 300); }
  });
};
/* ======================= Version 2.4: Folien mit der Mitschrift koppeln =======================
 * S.slides = { doc, name, open, map: [{ pid, s }], cues: [{ rec, t, s }] }
 *   map   auf Mitschriftseite pid wurde zu Folie s geschrieben
 *   cues  ab Zeit t der Aufnahme rec lag Folie s auf */
const SL = { mute: 0 }; // kurz stumm, damit sich beide Seiten beim Folgen nicht gegenseitig anstoßen
const slMuted = () => Date.now() < SL.mute;
function slidesUI() {
  if (!S2.el) return;
  const b = $('[data-s2=link]', S2.el), h = $('[data-s2=hear]', S2.el);
  b.hidden = !(S.lib && S2.libId); b.setAttribute('aria-pressed', String(!!S2.link)); b.textContent = S2.link ? 'Gekoppelt' : 'Koppeln';
  h.hidden = !(S2.link && slidesCueFor(S2.cur || 0));
}
function slidesToggle(on = !S2.link) {
  if (!S2.el || !S2.libId) return;
  S2.link = on;
  if (on) {
    if (!S.slides || S.slides.doc !== S2.libId) S.slides = { doc: S2.libId, name: S2.name, map: [], cues: [] };
    S.slides.open = true; if (REC.mr) slidesCue();
    toast('Gekoppelt: Schreib los, die Zuordnung zu den Folien entsteht dabei von selbst.');
  } else if (S.slides) S.slides.open = false;
  markDirtyQuiet(); slidesUI();
}
/* Klick auf „Folien koppeln“ im Menü: vorhandene Kopplung öffnen, sonst Folien auswählen */
async function slidesOpen(quiet) {
  const s = S.slides;
  if (S2.link) { slidesToggle(false); return; }
  if (S2.el && S2.libId) { slidesToggle(true); return; }
  if (s && s.doc && LIB && S.lib) {
    try {
      const it = await LIB.get(s.doc); if (!it || it.deleted || it.trashed) throw new Error('weg');
      const by = window.WBDrive && window.WBDrive.pdfOf ? await window.WBDrive.pdfOf(it) : (await LIB.loadDoc(s.doc)).sources[0].bytes;
      await splitOpen(by, it.name, slideForPage(S.cur) || 0, s.doc); if (!S2.el) return;
      S2.link = true; s.open = true; slidesUI(); return;
    } catch (e) { if (quiet) return; toast('Die gekoppelten Folien sind nicht mehr in der Bibliothek. Bitte neu auswählen.'); }
  }
  if (!quiet) splitDialog(true);
}
function slidesRestore() { if (S.slides && S.slides.open && innerWidth > 900) setTimeout(() => slidesOpen(true), 300); }
function slideForPage(i) {
  const p = S.pages[i], m = p && S.slides ? S.slides.map.filter(x => x.pid === p.id) : [];
  return m.length ? Math.min(...m.map(x => x.s)) : null;
}
function s2goto(k) {
  const pg = S2.el && $$('.s2p', S2.el)[k]; if (!pg || k === S2.cur) return;
  SL.mute = Date.now() + 700; $('.s2body', S2.el).scrollTop = pg.offsetTop - 8;
}
/* Folie umgeblättert: Mitschrift folgt, Aufnahme merkt sich die Zeit */
function slidesTurned() {
  if (!S2.link || !S.slides) return;
  slidesUI();
  if (REC.mr) slidesCue();
  if (slMuted() || S.player || REC.mr) return; // beim Mitschreiben nicht unter der Hand wegblättern
  const at = S.slides.map.filter(x => x.s === S2.cur).map(x => S.pages.findIndex(p => p.id === x.pid)).filter(i => i >= 0);
  if (at.length && !at.includes(S.cur)) { SL.mute = Date.now() + 900; scrollToPage(Math.min(...at)); }
}
/* Mitschrift umgeblättert: Folien folgen */
function slidesFromNotes() {
  if (!S2.link || !S.slides || slMuted() || REC.mr || S.player) return;
  const p = S.pages[S.cur]; if (!p || S.slides.map.some(x => x.pid === p.id && x.s === S2.cur)) return;
  const s = slideForPage(S.cur); if (s != null) s2goto(s);
}
function slidesCue() {
  if (!REC.mr || !S.slides) return;
  const t = Math.round(recNow()), l = S.slides.cues, last = l[l.length - 1], s = S2.cur || 0;
  if (last && last.rec === REC.id && last.s === s) return;
  if (last && last.rec === REC.id && t - last.t < 1500) last.s = s; else l.push({ rec: REC.id, t, s }); // schnelles Durchblättern zählt nur einmal
}
function slidesCueFor(s) { return S.slides && S.slides.cues.find(c => c.s === s && (S.recs || []).some(r => r.id === c.rec)); }
function slidesHear() { const c = slidesCueFor(S2.cur || 0); if (c) openPlayer(c.rec, c.t); }
function slidesAtTime(rec, t) {
  if (!S2.link || !S.slides) return;
  let s = null; for (const c of S.slides.cues) if (c.rec === rec && c.t <= t + 50) s = c.s;
  if (s != null && s !== SL.last) s2goto(s);
  SL.last = s;
}
/* beim Schreiben: neue Elemente ordnen die Seite der sichtbaren Folie zu */
function slidesNote() {
  if (!S2.link || !S.slides || !S2.el) return;
  const s = S2.cur || 0;
  for (const p of S.pages) { const n = p.annots.length, was = SL.n && SL.n.get(p.id); if (was != null && n > was && !S.slides.map.some(x => x.pid === p.id && x.s === s)) S.slides.map.push({ pid: p.id, s }); }
  SL.n = new Map(S.pages.map(p => [p.id, p.annots.length]));
}
{
  const md = markDirty;
  markDirty = function () { slidesNote(); md.apply(this, arguments); };
  const tg = slidesToggle; slidesToggle = function (...a) { tg(...a); SL.n = new Map(S.pages.map(p => [p.id, p.annots.length])); };
  const so = splitOpen; splitOpen = async function (...a) { await so(...a); SL.last = null; SL.n = new Map(S.pages.map(p => [p.id, p.annots.length])); slidesUI(); };
}
ACTS21.slides = () => slidesOpen();
/* ---------- Start ---------- */
async function boot() {
  bindUI();
  setTool('select'); updateUndo(); updateTitle();
  if (innerWidth <= 760) work.classList.remove('thumbs-open');
  if (!PDFJS || !PL) { setMsg('Die PDF-Bibliotheken konnten nicht geladen werden. Bitte Seite neu laden.'); return; }
  PDFJS.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
  if (ENG) {
    try {
      const d = await PL.PDFDocument.create(), fonts = new Map();
      for (const n of ENG.STD_FONTS) fonts.set(n, await d.embedFont(PL.StandardFonts[n.replace('Times-Roman', 'TimesRoman').replace(/^Times-/, 'TimesRoman').replace(/-/g, '')]));
      ENG.setStdWidths((name, ch) => { const f = fonts.get(name); if (!f) return null; try { return f.widthOfTextAtSize(ch, 1000); } catch (e) { return null; } });
    } catch (e) { console.warn('Standardschriften nicht geladen', e); }
  }
  libUI();
  const qp = new URLSearchParams(location.search);
  // unsichtbar in der Bibliothek: nur die PDF für das Drive-Backup erzeugen
  if (LIB && qp.get('render') === '1' && qp.get('doc') && parent !== window) {
    S.renderMode = true;
    const id = qp.get('doc');
    if (await openLibDoc(id)) {
      try { const buf = (await buildPdf(S.pages)).slice().buffer; parent.postMessage({ wbRender: id, bytes: buf }, location.origin === 'null' ? '*' : location.origin, [buf]); }
      catch (e) { parent.postMessage({ wbRender: id, error: e.message || String(e) }, location.origin === 'null' ? '*' : location.origin); }
    }
    return;
  }
  if (LIB && window.WBSync) window.WBSync.init();
  if (LIB && qp.get('doc')) {
    if (await openLibDoc(qp.get('doc'))) {
      taskBadge();
      if (window.WBTasks) setTimeout(() => WBTasks.remind(tasksNow(), () => openSide('tasks')), 2500);
      if (qp.get('receipts') === '1') setTimeout(() => { history.replaceState(null, '', 'index.html?doc=' + encodeURIComponent(qp.get('doc'))); receiptsDialog(); }, 500);
      const st = qp.get('study');
      if (st) setTimeout(() => { history.replaceState(null, '', 'index.html?doc=' + encodeURIComponent(qp.get('doc'))); if (st !== '1') studyOverlay('learn', st); else if (cardsDue().length) studyOverlay('learn'); else openSide('learn'); }, 500);
      if (qp.get('exam') === '1') setTimeout(() => { history.replaceState(null, '', 'index.html?doc=' + encodeURIComponent(qp.get('doc'))); examDialog(); }, 500);
      slidesRestore();
      const pg = +qp.get('page') || 0, fq = qp.get('q');
      if (pg || fq) setTimeout(async () => {
        if (pg) scrollToPage(pg - 1);
        if (fq) {
          $('#findInput').value = fq; await runFind(fq);
          const pid = pg && S.pages[pg - 1] && S.pages[pg - 1].id, k = S.find && pid ? S.find.hits.findIndex(h => h.pid === pid) : -1;
          if (k >= 0) goHit(k);
        }
        history.replaceState(null, '', 'index.html?doc=' + encodeURIComponent(qp.get('doc')));
      }, 350);
      if (qp.get('export') === '1') { history.replaceState(null, '', 'index.html?doc=' + encodeURIComponent(qp.get('doc'))); savePdf(); } return; }
  }
  if (bindFileMode()) return;
  if (SHARE_TOKEN && await openShared(SHARE_TOKEN)) return;
  if (await restoreSession()) return;
  busy(true, 'Beispiel wird geladen …');
  try {
    const { bytes, mark } = await makeSample();
    const pages = await addSource(bytes, 'Beispiel-Dokument.pdf');
    const m = mark;
    pages[0].annots.push(
      { id: uid(), t: 'hl', x: m.x - 4, y: m.y - 14, w: m.w + 8, h: 19, color: '#ffd400', op: 45 },
      { id: uid(), t: 'arrow', x1: m.x + m.w + 70, y1: m.y - 5, x2: m.x + m.w + 14, y2: m.y - 5, color: '#d0342c', sw: 1.5 },
      { id: uid(), t: 'text', x: m.x + m.w + 76, y: m.y - 11.5, text: 'Beispiel: anklicken, ziehen, mit Entf löschen', color: '#d0342c', size: 10, font: 'Helvetica', bold: false },
    );
    S.pages = pages;
    S.zoom = initialZoom();
    buildViewer();
    busy(false);
    setMsg('Beispiel geladen · Öffne dein eigenes PDF oder ziehe es ins Fenster');
  } catch (e) {
    console.error(e); busy(false);
    setMsg('Das Beispiel konnte nicht geladen werden. Öffne direkt ein eigenes PDF.');
  }
}
boot();
})();
