/* PDF Werkbank – Bildschirmfoto für Fehlerberichte (ab Version 2.4)
 * Zeichnet die sichtbare Oberfläche selbst nach, statt den Bildschirm abzufotografieren. Text erscheint nur, wenn er wörtlich
 * im Programm steht (Knöpfe, Überschriften, Hinweise). Alles andere – Dokumente, Namen, Eingaben, Beträge – wird zu grauen Balken.
 *   WBShot.take({ skip })   → Canvas
 */
(function (global) {
  'use strict';
  const FILES = ['index.html', 'library.html', 'js/app.js', 'js/library.js', 'js/i18n-en.js', 'js/uni.js', 'js/ledger.js', 'js/stats.js'];
  /* hier steht nie Programmtext, auch wenn ein Wort zufällig vorkommt */
  const PRIVATE = '.nm,.rn,.tn,.cn,.cs,.sub,td,dd,.t>b,.lead b,.unistrip>span,.ft,.scard,.sopts,.xlist,.sitem,.tline,.wk,.cdplan,.cdhead,.lit,.uev,.crumbs,#crumbs,#docName,.docname,.msgs,.chat,.textLayer,[contenteditable],input,textarea,select,[data-private]';
  const PICTURE = 'canvas,img,video,iframe,.page,.s2p,.cover,.thumb';
  let srcP = null;
  const sources = () => (srcP = srcP || Promise.all(FILES.map(f => fetch(f).then(r => (r.ok ? r.text() : '')).catch(() => ''))).then(l => l.join('\n').replace(/&amp;/g, '&').replace(/\s+/g, ' ')));
  async function take({ skip = null } = {}) {
    const src = await sources(), known = new Map();
    const isUI = s => { if (!known.has(s)) known.set(s, s.length >= 2 && /\p{L}/u.test(s) && src.includes(s)); return known.get(s); };
    const W = innerWidth, H = innerHeight, k = Math.min(1.5, 1800 / W), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const x = c.getContext('2d'); x.scale(k, k);
    const clear = v => !v || v === 'transparent' || /rgba\(\d+, \d+, \d+, 0\)/.test(v) || /\/ 0\)$/.test(v);
    x.fillStyle = getComputedStyle(document.body).backgroundColor; if (clear(x.fillStyle)) x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    const box = (r, rad) => { x.beginPath(); const q = Math.min(rad || 0, r.width / 2, r.height / 2); if (x.roundRect) x.roundRect(r.left, r.top, r.width, r.height, q); else x.rect(r.left, r.top, r.width, r.height); };
    const bar = (r, col) => { x.save(); x.globalAlpha *= 0.28; x.fillStyle = col; x.fillRect(r.left, r.top + r.height * 0.28, r.width, r.height * 0.44); x.restore(); };
    let n = 0;
    const walk = (el, priv, clip, op) => {
      if (n++ > 9000 || el === skip || /^(SCRIPT|STYLE|TEMPLATE|HEAD)$/.test(el.tagName)) return;
      const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
      const r = el.getBoundingClientRect(), on = r.width > 0 && r.height > 0 && r.right > clip.l && r.bottom > clip.t && r.left < clip.r && r.top < clip.b;
      if (!on && cs.overflow !== 'visible') return;
      op *= +cs.opacity; x.save(); x.globalAlpha = op; x.beginPath(); x.rect(clip.l, clip.t, clip.r - clip.l, clip.b - clip.t); x.clip();
      const rad = parseFloat(cs.borderTopLeftRadius) || 0;
      if (on && el.matches(PICTURE)) {
        x.fillStyle = '#e7eaf0'; box(r, rad); x.fill(); x.clip(); x.strokeStyle = '#cfd5df'; x.lineWidth = 1;
        for (let i = -r.height; i < r.width; i += 14) { x.beginPath(); x.moveTo(r.left + i, r.bottom); x.lineTo(r.left + i + r.height, r.top); x.stroke(); }
        if (r.width > 150 && r.height > 60) { x.fillStyle = '#5f6878'; x.font = '13px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('Inhalt ausgeblendet', r.left + r.width / 2, Math.max(r.top + 24, Math.min(r.bottom - 12, (Math.max(r.top, 0) + Math.min(r.bottom, H)) / 2))); }
        x.restore(); return;
      }
      if (on) {
        if (!clear(cs.backgroundColor)) { x.fillStyle = cs.backgroundColor; box(r, rad); x.fill(); }
        const bw = parseFloat(cs.borderTopWidth) || 0, bb = parseFloat(cs.borderBottomWidth) || 0;
        if (bw && cs.borderTopStyle !== 'none') { x.strokeStyle = cs.borderTopColor; x.lineWidth = bw; box(r, rad); x.stroke(); }
        else if (bb && cs.borderBottomStyle !== 'none') { x.strokeStyle = cs.borderBottomColor; x.lineWidth = bb; x.beginPath(); x.moveTo(r.left, r.bottom - bb / 2); x.lineTo(r.right, r.bottom - bb / 2); x.stroke(); }
      }
      if (el.tagName === 'svg' || el.tagName === 'SVG') {
        const vb = (el.getAttribute('viewBox') || '0 0 24 24').split(/[\s,]+/).map(Number);
        if (on && r.width <= 48) { x.translate(r.left, r.top); x.scale(r.width / vb[2], r.height / vb[3]); x.translate(-vb[0], -vb[1]); x.lineWidth = parseFloat(cs.strokeWidth) || 1.7; x.lineCap = x.lineJoin = 'round'; for (const p of el.querySelectorAll('path[d]')) { const ps = getComputedStyle(p), g = new Path2D(p.getAttribute('d')); if (ps.fill !== 'none') { x.fillStyle = ps.fill; x.fill(g); } if (ps.stroke !== 'none') { x.strokeStyle = ps.stroke; x.stroke(g); } } }
        x.restore(); return;
      }
      priv = priv || el.matches(PRIVATE);
      if (on && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) {
        if (el.type === 'checkbox' || el.type === 'radio') { x.strokeStyle = '#8a93a3'; x.lineWidth = 1; box(r, el.type === 'radio' ? 99 : 3); x.stroke(); if (el.checked) { x.fillStyle = '#1f4fd8'; box({ left: r.left + 3, top: r.top + 3, width: r.width - 6, height: r.height - 6 }, 2); x.fill(); } }
        else if (el.value) bar({ left: r.left + 9, top: r.top + r.height / 2 - 8, width: Math.min(r.width - 18, 90), height: 16 }, cs.color); // feste Länge, verrät nichts über den Inhalt
        x.restore(); return;
      }
      const nc = cs.overflow === 'visible' ? clip : { l: Math.max(clip.l, r.left), t: Math.max(clip.t, r.top), r: Math.min(clip.r, r.right), b: Math.min(clip.b, r.bottom) };
      for (const ch of el.childNodes) {
        if (ch.nodeType === 1) { x.restore(); walk(ch, priv, nc, op); x.save(); x.globalAlpha = op; x.beginPath(); x.rect(nc.l, nc.t, nc.r - nc.l, nc.b - nc.t); x.clip(); }
        else if (ch.nodeType === 3 && ch.data.trim()) {
          const s = ch.data.replace(/\s+/g, ' ').trim(), ui = !priv && isUI(s), g = document.createRange();
          if (!ui) { g.selectNodeContents(ch); for (const q of g.getClientRects()) bar(q, cs.color); continue; }
          x.fillStyle = cs.color; x.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.textBaseline = 'middle'; x.textAlign = 'left';
          for (const m of ch.data.matchAll(/\S+/g)) { g.setStart(ch, m.index); g.setEnd(ch, m.index + m[0].length); const q = g.getBoundingClientRect(); if (q.width) x.fillText(cs.textTransform === 'uppercase' ? m[0].toUpperCase() : m[0], q.left, q.top + q.height / 2); }
        }
      }
      x.restore();
    };
    walk(document.body, false, { l: 0, t: 0, r: W, b: H }, 1);
    return c;
  }
  global.WBShot = { take };
})(window);
