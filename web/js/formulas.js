/* PDF Werkbank – Formelsammlung (ab Version 2.4)
 * Findet Formeln in PDFs mit Text und setzt sie als scharfe Ausschnitte (Vektor, kein Bild) auf ein Blatt.
 *   WBFormulas.find(bytes)                 → { hits: [{ page, box:[l,b,r,t], text, head }], pages, textPages }
 *   WBFormulas.preview(bytes, hits, px)    → Canvas je Treffer (zum Ansehen und Abwählen)
 *   WBFormulas.sheet(docs, { title })      → PDF-Bytes; docs: [{ name, bytes, hits }]
 */
(function (global) {
  'use strict';
  const STOP = new Set('der die das ist sind wird werden wurde ein eine einer eines dem den des und oder nicht auch auf aus für bei mit von zur zum als wenn dann dass man kann nach über wie the is are of and to in this that if then we with for'.split(' '));
  const REL = /[=≈≤≥∝≡≠]|:=/;
  const CODE = /==|!=|=>|->|\+=|-=|&&|\|\||[;{}]\s*$|^\s*(\/\/|int |double |string |boolean |var |let |const |for\b|while\b|if\s*\(|return\b|public |private |select\b|from\b|where\b|join\b|insert\b|update\b|set\b|create\b|and\b|on\b|having\b|<)|"\s*\)|\bhttps?:|\w+\.\w+\s*=\s*\w+\.\w+/i;
  /* Ist die Zeile eine Formel? Gleichheitszeichen mit etwas auf beiden Seiten, kein ganzer Satz, kein Programmcode */
  function isFormula(s) {
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length < 3 || s.length > 150 || !REL.test(s) || CODE.test(s)) return false;
    const i = s.search(REL), l = s.slice(0, i).trim(), r = s.slice(i + 1).replace(/^[=:]/, '').trim();
    if (!l || !/[\p{L}\d]/u.test(l) || !/\p{L}/u.test(l + r)) return false;
    const words = s.toLowerCase().match(/\p{L}{2,}/gu) || [], stop = words.filter(w => STOP.has(w)).length;
    if (stop > 1 || words.length > 14) return false;
    if (/[.!?]$/.test(s) && words.length > 5) return false;
    return l.split(' ').length <= 8;
  }
  /* Textteile einer Seite zu Zeilen: gleiche Grundlinie (hoch- und tiefgestelltes gehört dazu); große Lücken trennen Spalten */
  function linesOf(tc) {
    const it = tc.items.filter(x => x.str && x.str.trim()).map(x => { const h = Math.hypot(x.transform[2], x.transform[3]) || x.height || 10; return { s: x.str, x: x.transform[4], y: x.transform[5], w: x.width, h }; });
    it.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const t of it) {
      const r = rows.find(q => Math.abs(q.y - t.y) < Math.max(q.h, t.h) * 0.45);
      if (r) { r.items.push(t); if (t.h > r.h) { r.h = t.h; r.y = t.y; } } else rows.push({ y: t.y, h: t.h, items: [t] });
    }
    const out = [];
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      let seg = null;
      const push = () => { if (seg) out.push(seg); };
      for (const t of r.items) {
        if (!seg || t.x - seg.x1 > r.h * 4) { push(); seg = { x0: t.x, x1: t.x + t.w, y: r.y, h: r.h, y0: t.y - t.h * 0.28, y1: t.y + t.h * 0.95, s: t.s }; continue; }
        seg.s += (t.x - seg.x1 > r.h * 0.18 && !/\s$/.test(seg.s) ? ' ' : '') + t.s;
        seg.x1 = Math.max(seg.x1, t.x + t.w); seg.y0 = Math.min(seg.y0, t.y - t.h * 0.28); seg.y1 = Math.max(seg.y1, t.y + t.h * 0.95);
      }
      push();
    }
    return out;
  }
  const wordy = s => (s.toLowerCase().match(/\p{L}{2,}/gu) || []).filter(w => STOP.has(w)).length > 0 || s.length > 70;
  async function find(bytes) {
    const pdf = await global.pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
    const hits = [], seen = new Set(); let head = '', textPages = 0;
    try {
      for (let n = 1; n <= pdf.numPages; n++) {
        const pg = await pdf.getPage(n), tc = await pg.getTextContent(), L = linesOf(tc);
        if (L.reduce((a, l) => a + l.s.length, 0) > 20) textPages++;
        const sizes = new Map(); L.forEach(l => sizes.set(Math.round(l.h), (sizes.get(Math.round(l.h)) || 0) + l.s.length));
        const body = [...sizes.entries()].sort((a, b) => b[1] - a[1])[0] || [10], [vx0, vy0, vx1, vy1] = pg.view, used = new Set();
        for (const l of L) {
          if (l.h > body[0] * 1.25 && !isFormula(l.s) && /\p{L}{3}/u.test(l.s)) { head = l.s.replace(/\s+/g, ' ').trim().slice(0, 90); continue; }
          if (used.has(l) || !isFormula(l.s)) continue;
          used.add(l);
          const b = { x0: l.x0, x1: l.x1, y0: l.y0, y1: l.y1 };
          // Zähler und Nenner eines Bruchs, Summengrenzen: kurze Zeilen direkt darüber oder darunter
          for (let k = 0; k < 2; k++) for (const o of L) {
            if (used.has(o) || isFormula(o.s) || wordy(o.s) || o.h > body[0] * 1.25) continue;
            const gap = o.y0 > b.y1 ? o.y0 - b.y1 : b.y0 > o.y1 ? b.y0 - o.y1 : 0;
            if (gap > l.h * 0.35 || o.x1 < b.x0 - l.h || o.x0 > b.x1 + l.h) continue;
            used.add(o); b.x0 = Math.min(b.x0, o.x0); b.x1 = Math.max(b.x1, o.x1); b.y0 = Math.min(b.y0, o.y0); b.y1 = Math.max(b.y1, o.y1);
          }
          const text = l.s.replace(/\s+/g, ' ').trim(), key = text.toLowerCase().replace(/\s/g, '');
          if (seen.has(key)) continue; seen.add(key);
          const p = l.h * 0.35;
          hits.push({ page: n, text, head, box: [Math.max(vx0, b.x0 - p), Math.max(vy0, b.y0 - p), Math.min(vx1, b.x1 + p), Math.min(vy1, b.y1 + p)], rot: pg.rotate || 0 });
        }
      }
      return { hits, pages: pdf.numPages, textPages };
    } finally { pdf.destroy(); }
  }
  async function preview(bytes, hits, px = 420) {
    const pdf = await global.pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise, out = [];
    let cur = 0, page = null, src = null, vp = null;
    try {
      for (const h of hits) {
        if (cur !== h.page) {
          page = await pdf.getPage(h.page); cur = h.page; vp = page.getViewport({ scale: 2, rotation: 0 });
          src = document.createElement('canvas'); src.width = Math.ceil(vp.width); src.height = Math.ceil(vp.height);
          const cx = src.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, src.width, src.height);
          await page.render({ canvasContext: cx, viewport: vp }).promise;
        }
        const [ax, ay] = vp.convertToViewportPoint(h.box[0], h.box[3]), [bx, by] = vp.convertToViewportPoint(h.box[2], h.box[1]);
        const w = Math.max(1, bx - ax), hh = Math.max(1, by - ay), s = Math.min(1, px / w), c = document.createElement('canvas');
        c.width = Math.round(w * s); c.height = Math.round(hh * s); c.getContext('2d').drawImage(src, ax, ay, w, hh, 0, 0, c.width, c.height);
        out.push(c);
      }
    } finally { pdf.destroy(); }
    return out;
  }
  async function sheet(docs, { title = 'Formelsammlung' } = {}) {
    const { PDFDocument, StandardFonts, rgb } = global.PDFLib;
    const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), b = await d.embedFont(StandardFonts.HelveticaBold);
    const safe = s => Array.from(String(s || '')).map(ch => { try { f.encodeText(ch); return ch; } catch (e) { return ' '; } }).join('').replace(/\s+/g, ' ').trim();
    const cut = (s, size, w, font = f) => { s = safe(s); if (font.widthOfTextAtSize(s, size) <= w) return s; while (s.length > 3 && font.widthOfTextAtSize(s + '…', size) > w) s = s.slice(0, -1); return s.trim() + '…'; };
    const W = 595.28, H = 841.89, M = 42, G = 18, CW = (W - 2 * M - G) / 2, ink = rgb(0.11, 0.13, 0.19), mute = rgb(0.42, 0.45, 0.52), acc = rgb(0.12, 0.31, 0.85);
    let pg = d.addPage([W, H]), col = 0, top = H - 92, y = top;
    pg.drawText(cut(title, 20, W - 2 * M, b), { x: M, y: H - 60, size: 20, font: b, color: ink });
    pg.drawText(cut(`${docs.reduce((n, x) => n + x.hits.length, 0)} Formeln aus ${docs.length} ${docs.length === 1 ? 'Skript' : 'Skripten'} · Stand ${new Date().toLocaleDateString('de-DE')}`, 9, W - 2 * M), { x: M, y: H - 75, size: 9, font: f, color: mute });
    const need = h => { if (y - h > M) return; if (col === 0) { col = 1; y = top; } else { pg = d.addPage([W, H]); col = 0; top = H - M; y = top; } };
    const X = () => M + col * (CW + G);
    for (const doc of docs) {
      if (!doc.hits.length) continue;
      const src = await PDFDocument.load(doc.bytes, { ignoreEncryption: true, updateMetadata: false }), pages = src.getPages();
      let head = null;
      need(60); y -= 13; pg.drawText(cut(doc.name, 10.5, CW, b), { x: X(), y, size: 10.5, font: b, color: acc }); y -= 5;
      pg.drawLine({ start: { x: X(), y }, end: { x: X() + CW, y }, thickness: 0.8, color: acc }); y -= 5;
      for (const h of doc.hits) {
        const bw = h.box[2] - h.box[0], bh = h.box[3] - h.box[1], s = Math.min(1.1, (CW - 26) / bw), eh = bh * s;
        const showHead = h.head && h.head !== head;
        need(eh + (showHead ? 16 : 0) + 6);
        if (showHead) { y -= 11; pg.drawText(cut(h.head, 8.5, CW, b), { x: X(), y, size: 8.5, font: b, color: mute }); y -= 3; head = h.head; }
        const em = await d.embedPage(pages[h.page - 1], { left: h.box[0], bottom: h.box[1], right: h.box[2], top: h.box[3] });
        y -= eh; pg.drawPage(em, { x: X(), y, width: bw * s, height: eh });
        const pn = 'S. ' + h.page; pg.drawText(pn, { x: X() + CW - f.widthOfTextAtSize(pn, 7), y: y + eh / 2 - 2.5, size: 7, font: f, color: mute });
        y -= 6;
      }
      y -= 6;
    }
    d.setTitle(title); d.setCreator('PDF Werkbank');
    return d.save();
  }
  global.WBFormulas = { find, preview, sheet, isFormula };
})(window);
