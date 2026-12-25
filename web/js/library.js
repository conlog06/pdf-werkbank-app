/* PDF Werkbank – Bibliothek: Ordner mit Farben und Symbolen, Dokumente als Cover, Abgleich zwischen Geräten */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ST = window.WBStore, SY = window.WBSync, GD = window.WBDrive, PDFJS = window.pdfjsLib, PL = window.PDFLib;
  const DESK = window.wbDesktop || null;
  if (PDFJS) PDFJS.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js';
  if (DESK) document.documentElement.classList.add('desktop', DESK.platform === 'darwin' ? 'mac' : 'win');

  /* ---------- Symbole ---------- */
  const P = {
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    book: 'M4 5c3-1 6-1 8 1v14c-2-2-5-2-8-1zM20 5c-3-1-6-1-8 1v14c2-2 5-2 8-1z',
    school: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6',
    work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
    star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
    heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
    music: 'M9 18V6l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    flask: 'M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3M7 15h10',
    calc: 'M6 3h12v18H6zM9 7h6M9 11h.01M12 11h.01M15 11h.01M9 14.5h.01M12 14.5h.01M15 14.5h.01M9 18h.01M12 18h.01M15 18h.01',
    code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
    globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
    home: 'M3 11l9-7 9 7M5 10v10h14V10M10 20v-6h4v6',
    camera: 'M4 7h3l2-2h6l2 2h3v12H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z',
    palette: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.6-1-2.8 0-1 .8-1.5 1.8-1.5H17a4 4 0 0 0 4-4C21 6.4 17 3 12 3zM7.5 11h.01M10 7.5h.01M14.5 7.5h.01',
    fitness: 'M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11',
    receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
    file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5',
    pen: 'M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16zM14 7l3 3',
    bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .7-2 1.5-2.6A6 6 0 0 0 12 3z',
    flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
    chart: 'M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8',
    leaf: 'M5 19C5 10 11 4 20 4c0 9-6 15-15 15zM5 19l8-8',
    plane: 'M2 13l20-8-6 16-4-7zM12 14l4-5',
    car: 'M5 16h14M3 16v-3l2-5h14l2 5v3h-2M7 16a2 2 0 1 0 4 0M13 16a2 2 0 1 0 4 0',
    cart: 'M3 4h2l2.5 11h11L21 7H6.5M9 20h.01M18 20h.01',
    gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C10 3 7 4 8 6s4 1 4 1 3 1 4-1-2-3-4 1z',
    lock: 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
    chat: 'M4 5h16v11H9l-5 4z',
    tooth: 'M7 3c-2 0-3.5 1.5-3.5 4 0 3 1.5 4.5 2 7 .5 3 1 7 2.5 7s1.5-4 4-4 2.5 4 4 4 2-4 2.5-7c.5-2.5 2-4 2-7 0-2.5-1.5-4-3.5-4-2 0-3 1-5 1S9 3 7 3z',
    game: 'M6 9h12a4 4 0 0 1 0 8c-1.5 0-2.3-1-3-2H9c-.7 1-1.5 2-3 2a4 4 0 0 1 0-8zM8 11v4M6 13h4M16 12h.01M18 14h.01',
    // Oberfläche
    plus: 'M12 5v14M5 12h14', search: 'M11 5a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM20 20l-4.5-4.5',
    grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    more: 'M5 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM19 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z',
    chev: 'M9 6l6 6-6 6', check: 'M5 12.5l4.5 4.5L19 7', close: 'M6 6l12 12M18 6L6 18',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5', mail: 'M3 6h18v12H3zM3 7l9 6 9-6', clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7v5l3 2', euro: 'M17 6a7 7 0 1 0 0 12M4 10h10M4 14h10', bolt: 'M13 3L5 13h6l-1 8 8-10h-6z',
    docs: 'M8 3h8l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM16 3v4h4M4 7v12a3 3 0 0 0 3 3h9',
    cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z', clouddown: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9zM12 11v6M9.5 14.5L12 17l2.5-2.5',
    upload: 'M12 16V4M7 9l5-5 5 5M5 20h14', move: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM10 13h6M13 10l3 3-3 3',
    copy: 'M8 8h11v12H8zM5 16V4h11', edit: 'M4 20l4-1L19 8a2.1 2.1 0 0 0-3-3L5 16z', restore: 'M4 12a8 8 0 1 0 2.4-5.7L4 9M4 4v5h5',
    download: 'M12 4v11M7 10l5 5 5-5M5 20h14', open: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
    select: 'M5 12.5l4.5 4.5L19 7M3 3h18v18H3z', menu: 'M4 6h16M4 12h16M4 18h16', refresh: 'M20 12a8 8 0 1 1-2.4-5.7L20 9M20 4v5h-5',
    notebook: 'M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM9 3v18M12 8h4M12 12h4', starf: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    users: 'M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 19v-1a4 4 0 0 0-3-3.9M15.5 3.2a3.5 3.5 0 0 1 0 6.6',
    gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  };
  const FOLDER_ICONS = ['folder', 'book', 'school', 'work', 'star', 'heart', 'music', 'flask', 'calc', 'code', 'globe', 'home', 'camera', 'palette', 'fitness', 'receipt', 'file', 'pen', 'bulb', 'flag', 'calendar', 'chart', 'leaf', 'plane', 'car', 'cart', 'gift', 'lock', 'user', 'chat', 'tooth', 'game'];
  const COLORS = ['#3b6cf6', '#5b5bd6', '#8e4ec6', '#e0368c', '#e5484d', '#f57c00', '#f5b301', '#8bc34a', '#22a06b', '#2bb3c0', '#6b7280', '#a0522d'];
  const ico = (n, cls = 'ico') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n] || P.file}"/></svg>`;

  /* ---------- Zustand ---------- */
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* egal */ } };
  const V = {
    items: [], byId: new Map(), view: { kind: 'folder', id: null }, q: '',
    layout: lsGet('pdfwb.lib.layout') || 'grid', sort: lsGet('pdfwb.lib.sort') || 'updated',
    open: new Set(JSON.parse(lsGet('pdfwb.lib.open') || '[]')), selecting: false, sel: new Set(), thumbs: new Map(),
  };
  try { const v = JSON.parse(lsGet('pdfwb.lib.view') || 'null'); if (v && v.kind) V.view = v; } catch (e) { /* egal */ }

  async function load() {
    V.items = await ST.all();
    V.byId = new Map(V.items.map(i => [i.id, i]));
    if (V.view.kind === 'folder' && V.view.id && !alive(V.byId.get(V.view.id))) V.view = { kind: 'folder', id: null };
  }
  const parentOf = i => (i.kind === 'folder' ? i.parent : i.folder) || null;
  /* sichtbar = nicht im Papierkorb und kein Elternordner im Papierkorb */
  function alive(i) {
    let cur = i, n = 0;
    while (cur && n++ < 64) { if (cur.trashed || cur.deleted) return false; const p = parentOf(cur); cur = p ? V.byId.get(p) : null; if (p && !cur) return true; }
    return !!i;
  }
  const childrenOf = id => V.items.filter(i => parentOf(i) === id && alive(i));
  const folders = () => V.items.filter(i => i.kind === 'folder');
  function pathOf(id) { const out = []; let cur = id ? V.byId.get(id) : null, n = 0; while (cur && n++ < 64) { out.unshift(cur); cur = cur.parent ? V.byId.get(cur.parent) : null; } return out; }
  const fmtDate = t => {
    if (!t) return '';
    const d = new Date(t), now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Heute, ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'Gestern';
    return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
  };
  const fmtSize = b => (b > 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const sorter = () => ({
    name: (a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }),
    updated: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0),
    created: (a, b) => (b.createdAt || 0) - (a.createdAt || 0),
  }[V.sort] || ((a, b) => 0));

  /* ---------- Darstellung ---------- */
  function render() {
    renderNav(); renderTree(); renderCrumbs(); renderContent();
    lsSet('pdfwb.lib.view', JSON.stringify(V.view));
  }
  function renderNav() {
    const docs = V.items.filter(i => i.kind === 'doc' && alive(i));
    const nav = [
      ['folder', null, 'docs', 'Dokumente', docs.length],
      ['recent', null, 'clock', 'Zuletzt geöffnet', ''],
      ['fav', null, 'starf', 'Favoriten', docs.filter(d => d.fav).length || ''],
      ['trash', null, 'trash', 'Papierkorb', V.items.filter(i => i.trashed).length || ''],
      ...(window.WBTasks ? [['learn', null, 'check', 'Lernen und Aufgaben', V.dueN || '']] : []),
      ...(window.WBLibChat && window.WBSearch ? [['ask', null, 'chat', 'Bibliothek fragen', '']] : []),
      ...(window.WBUni ? [['uni', null, 'school', 'Studium', '']] : []),
      ...(window.WBLedger ? [['ledger', null, 'euro', 'Rechnungen', V.openInv || '']] : []),
    ];
    $('#nav').innerHTML = nav.map(([k, id, ic, label, n]) => `<button class="nitem" data-nav="${k}" ${k === 'folder' ? 'data-drop=""' : ''} aria-current="${V.view.kind === k && (k !== 'folder' || !V.view.id) && !V.q}">${ico(ic)}<span>${label}</span><span class="cnt">${n}</span></button>`).join('');
  }
  function renderTree() {
    const out = [];
    const walk = (pid, lvl) => {
      const list = folders().filter(f => (f.parent || null) === pid && alive(f)).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
      for (const f of list) {
        const kids = folders().some(c => c.parent === f.id && alive(c)), open = V.open.has(f.id);
        out.push(`<div class="titem" role="treeitem" data-folder="${f.id}" data-drop="${f.id}" draggable="true" style="--lvl:${lvl}" aria-current="${V.view.kind === 'folder' && V.view.id === f.id && !V.q}" aria-expanded="${kids ? open : ''}">
          <button class="tw${kids ? '' : ' none'}" data-tw="${f.id}" aria-label="Aufklappen" aria-expanded="${open}" tabindex="-1">${ico('chev')}</button>
          <span class="ficon" style="--fc:${f.color}">${ico(f.icon || 'folder')}</span><span class="tn">${esc(f.name)}</span></div>`);
        if (kids && open) walk(f.id, lvl + 1);
      }
    };
    walk(null, 0);
    $('#tree').innerHTML = out.join('') || `<p class="note" style="padding:4px 10px;margin:0">Noch keine Ordner.</p>`;
    if (out.length) $('#tree').setAttribute('role', 'tree'); else $('#tree').removeAttribute('role'); // leerer Baum ohne Einträge ist für Screenreader ungültig
  }
  function viewTitle() {
    if (V.q) return 'Suche';
    return { recent: 'Zuletzt geöffnet', fav: 'Favoriten', trash: 'Papierkorb' }[V.view.kind] || null;
  }
  function renderCrumbs() {
    const t = viewTitle();
    let html;
    if (t) html = `<button>${esc(t)}</button>`;
    else {
      const path = pathOf(V.view.id);
      html = `<button data-go="">Dokumente</button>` + path.map(f => `<span class="sep">${ico('chev')}</span><button data-go="${f.id}">${esc(f.name)}</button>`).join('');
    }
    $('#crumbs').innerHTML = html;
    document.title = (t || (pathOf(V.view.id).pop() || { name: 'Bibliothek' }).name) + ' · PDF Werkbank';
  }

  function currentItems() {
    const live = V.items.filter(alive);
    if (V.q) {
      const q = V.q.toLowerCase();
      return live.filter(i => i.name.toLowerCase().includes(q));
    }
    switch (V.view.kind) {
      case 'recent': return live.filter(i => i.kind === 'doc' && i.openedAt).sort((a, b) => b.openedAt - a.openedAt).slice(0, 40);
      case 'fav': return live.filter(i => i.fav);
      case 'trash': return V.items.filter(i => i.trashed && !(parentOf(i) && V.byId.get(parentOf(i)) && V.byId.get(parentOf(i)).trashed));
      default: return childrenOf(V.view.id);
    }
  }
  function renderContent() {
    const c = $('#content'), items = currentItems();
    const keepSort = V.view.kind !== 'recent';
    const fs = items.filter(i => i.kind === 'folder'), ds = items.filter(i => i.kind === 'doc');
    if (keepSort) { fs.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })); ds.sort(sorter()); }
    $('#lib').classList.toggle('selecting', V.selecting);
    c.classList.toggle('selecting', V.selecting);
    for (const id of [...V.sel]) if (!items.some(i => i.id === id)) V.sel.delete(id);
    if (!items.length && !V.q) { c.innerHTML = hintStrips() + emptyState(); bindEmpty(); bindUniStrip(c); renderSelbar(); return; }
    const sortSel = `<select id="sortSel" aria-label="Sortieren">${[['updated', 'Zuletzt geändert'], ['name', 'Name'], ['created', 'Erstellt']].map(([k, l]) => `<option value="${k}"${V.sort === k ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    let html = conflictNotice() + hintStrips() + continueStrip();
    if (V.view.kind === 'trash') html += `<div class="sec-h"><span>Elemente im Papierkorb</span><span class="grow"></span><button class="btn ghost" id="emptyTrash" style="height:30px;text-transform:none;letter-spacing:0">${ico('trash')}Papierkorb leeren</button></div>`;
    if (V.layout === 'list') {
      html += `<div class="list"><div class="lhead"><span></span><span>Name</span><span>Geändert</span><span>Ort</span><span>Größe</span><span></span></div>${fs.concat(ds).map(rowHTML).join('')}</div>`;
    } else {
      if (fs.length) html += `<section class="sec"><div class="sec-h"><span>Ordner</span><span class="grow"></span></div><div class="grid">${fs.map(folderTile).join('')}</div></section>`;
      if (ds.length) html += `<section class="sec"><div class="sec-h"><span>${V.view.kind === 'recent' ? 'Zuletzt geöffnet' : 'Dokumente'}</span><span class="grow"></span><input type="range" id="tileSize" class="tsize" min="110" max="280" step="10" value="${tileSize()}" aria-label="Größe der Cover" title="Größe der Cover (auch Pinch oder Strg + Mausrad)">${keepSort ? sortSel : ''}</div><div class="grid">${ds.map(docTile).join('')}</div></section>`;
    }
    if (V.q) html += `<section class="sec" id="ftSec"></section>`;
    c.innerHTML = html;
    if (V.q) fulltext();
    const cn = $('#cnTrash'); if (cn) cn.onclick = trashConflicts;
    const ck = $('#cnKeep'); if (ck) ck.onclick = () => { lsSet('pdfwb.lib.cnKeep', String(conflicts().length)); renderContent(); };
    const ss = $('#sortSel'); if (ss) ss.onchange = () => { V.sort = ss.value; lsSet('pdfwb.lib.sort', V.sort); renderContent(); };
    const et = $('#emptyTrash'); if (et) et.onclick = emptyTrash;
    const ts = $('#tileSize'); if (ts) ts.oninput = () => setTile(+ts.value);
    $$('.ccard', c).forEach(b => { b.onclick = () => openDoc(b.dataset.cid); });
    bindUniStrip(c);
    loadThumbs();
    renderSelbar();
  }
  const countIn = id => childrenOf(id).length;
  /* Hinweise über den Dokumenten, wichtigste zuerst; ab dem dritten eingeklappt */
  function hintStrips() {
    const l = [timeStrip(), nowStrip(), countStrip(), dunStrip(), inboxStrip(), kuStrip(), uniStrip()].filter(Boolean);
    return l.length <= 2 ? l.join('') : l.slice(0, 2).join('') + `<details class="morehints"${V.moreHints ? ' open' : ''}><summary>${l.length - 2} ${l.length === 3 ? 'weiterer Hinweis' : 'weitere Hinweise'}</summary>${l.slice(2).join('')}</details>`;
  }
  /* Volltextsuche: Treffer im Text aller PDFs, mit Seite und Ausschnitt */
  let ftTok = 0;
  async function fulltext() {
    const sec = $('#ftSec'); if (!sec || !window.WBSearch) return;
    const tok = ++ftTok, q = V.q;
    const res = await WBSearch.search(q, V.items.filter(i => i.kind === 'doc' && alive(i)));
    if (tok !== ftTok || !$('#ftSec')) return;
    const pr = WBSearch.progress();
    const prog = pr.running && pr.total ? `Durchsuche Dokumente … ${pr.done}/${pr.total}` : '';
    const nameHits = $$('.tile, .row', $('#content')).length;
    if (!res.length) {
      sec.innerHTML = nameHits ? (prog ? `<div class="sec-h"><span>Im Text</span><span class="grow"></span><span class="ftprog">${prog}</span></div>` : '') : `<div class="empty"><h2>Nichts gefunden</h2><p>Weder ein Name noch ein Text enthält „${esc(q)}“.${prog ? '<br>' + prog : ''}</p></div>`;
      return;
    }
    const total = res.reduce((n, r) => n + r.total, 0);
    sec.innerHTML = `<div class="sec-h"><span>Im Text gefunden · ${total} Treffer</span><span class="grow"></span><span class="ftprog">${prog}</span></div>
      <div class="ft">${res.slice(0, 40).map(r => `<div class="fthit"><button class="fth" data-ft="${r.doc.id}" data-page="${r.hits[0] ? r.hits[0].n : 1}"><span class="ri" data-cover="${r.doc.id}">${V.thumbs.get(r.doc.id) ? `<img src="${V.thumbs.get(r.doc.id)}" alt="">` : ico('file')}</span><span class="ftn"><b>${esc(r.doc.name)}</b><small>${r.total} Treffer${r.doc.folder && V.byId.get(r.doc.folder) ? ' · ' + esc(V.byId.get(r.doc.folder).name) : ''}</small></span></button>
        ${r.hits.map(h => `<button class="ftline" data-ft="${r.doc.id}" data-page="${h.n}"><span class="ftp">S. ${h.n}${h.k ? ' · ' + esc(h.k) : ''}</span><span>${esc(h.pre)}<mark>${esc(h.hit)}</mark>${esc(h.post)}</span></button>`).join('')}</div>`).join('')}</div>`;
    loadThumbs();
  }
  function openAt(id, page, q) {
    ST.markOpened(id);
    location.href = 'index.html?doc=' + encodeURIComponent(id) + (page ? '&page=' + page : '') + (q ? '&q=' + encodeURIComponent(q) : '');
  }
  /* Kopien „(Konflikt …)“, die ein Fehler im Abgleich (vor Version 1.1.1) massenhaft angelegt hat */
  const conflicts = () => V.items.filter(i => i.kind === 'doc' && alive(i) && /\(Konflikt \d/.test(i.name));
  function conflictNotice() {
    const n = conflicts().length;
    if (!n || V.view.kind === 'trash' || String(n) === lsGet('pdfwb.lib.cnKeep')) return '';
    return `<div class="notice" role="status">${ico('copy')}<p><b>${n} Konflikt-Kopie${n === 1 ? '' : 'n'} gefunden.</b> Sie sind durch einen inzwischen behobenen Fehler beim Speichern entstanden. Das Original behält deine neuesten Änderungen.</p><button class="btn" id="cnKeep">Behalten</button><button class="btn primary" id="cnTrash">${ico('trash')}In den Papierkorb</button></div>`;
  }
  async function trashConflicts() {
    const ids = conflicts().map(i => i.id);
    await ST.trash(ids); await refresh();
    toast(`${ids.length} Kopie${ids.length === 1 ? '' : 'n'} in den Papierkorb gelegt`, ids);
  }
  function folderTile(f) {
    const n = countIn(f.id);
    return `<div class="tile${V.sel.has(f.id) ? ' sel' : ''}" role="group" tabindex="0" data-id="${f.id}" data-drop="${f.id}" draggable="true" aria-label="Ordner ${esc(f.name)}">
      <div class="art folder-art" style="--fc:${f.color}"><div class="body">${ico(f.icon || 'folder')}</div></div>
      <span class="chk">${ico('check')}</span>
      <button class="more" data-more="${f.id}" aria-label="Optionen für ${esc(f.name)}">${ico('more')}</button>
      <div class="meta"><div class="nm">${esc(f.name)}</div><div class="sub">${n === 1 ? '1 Element' : n + ' Elemente'}</div></div></div>`;
  }
  function docTile(d) {
    const th = V.thumbs.get(d.id);
    const badges = [];
    if (d.missing) badges.push(`<span class="badge" title="Liegt in der Cloud, wird geladen">${ico('clouddown')}</span>`);
    else if (d.dirty && SY && SY.ready()) badges.push(`<span class="badge" title="Wird hochgeladen">${ico('upload')}</span>`);
    const pos = readPos(d.id);
    if (d.pages) badges.push(`<span class="badge">${pos ? `${pos.p + 1}/` : ''}${d.pages} S.</span>`);
    const where = (V.q || V.view.kind !== 'folder') && d.folder && V.byId.get(d.folder) ? ' · ' + esc(V.byId.get(d.folder).name) : '';
    return `<div class="tile${V.sel.has(d.id) ? ' sel' : ''}" role="group" tabindex="0" data-id="${d.id}" draggable="true" aria-label="Dokument ${esc(d.name)}">
      <div class="art cover" data-cover="${d.id}">${th ? `<img src="${th}" alt="" onload="this.parentNode.classList.toggle('land',this.naturalWidth>this.naturalHeight)">` : `<span class="ph">${ico('file')}</span>`}<div class="badges">${badges.join('')}</div>${pos ? `<div class="prog" title="Gelesen bis Seite ${pos.p + 1}"><i style="width:${Math.round((pos.p + 1) / Math.max(pos.n, d.pages || 1) * 100)}%"></i></div>` : ''}</div>
      <span class="chk">${ico('check')}</span>
      <button class="more" data-more="${d.id}" aria-label="Optionen für ${esc(d.name)}">${ico('more')}</button>
      <div class="meta"><div class="nm">${esc(d.name)}</div><div class="sub">${d.fav ? `<span class="star">${ico('starf')}</span>` : ''}<span>${fmtDate(V.view.kind === 'recent' ? d.openedAt : d.updatedAt)}${where}</span></div></div></div>`;
  }
  /* Größe der Cover: Regler, Strg + Mausrad oder zwei Finger */
  const tileSize = () => +lsGet('pdfwb.lib.tile') || parseInt(getComputedStyle(document.documentElement).getPropertyValue('--tile'), 10) || 168;
  function setTile(px, save = true) {
    px = Math.round(Math.min(280, Math.max(110, px)));
    document.documentElement.style.setProperty('--tile', px + 'px');
    if (save) lsSet('pdfwb.lib.tile', String(px));
    const ts = $('#tileSize'); if (ts && +ts.value !== px) ts.value = px;
  }
  if (lsGet('pdfwb.lib.tile')) setTile(+lsGet('pdfwb.lib.tile'), false);
  function bindTileZoom() {
    const c = $('#content'); if (!c) return;
    c.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey) || V.layout !== 'grid') return; e.preventDefault(); setTile(tileSize() * Math.exp(-e.deltaY * 0.004)); }, { passive: false });
    let pz = null;
    const dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    c.addEventListener('touchstart', e => { if (e.touches.length === 2 && V.layout === 'grid') pz = { d0: dist(e.touches), s0: tileSize() }; }, { passive: true });
    c.addEventListener('touchmove', e => { if (pz && e.touches.length === 2) { e.preventDefault(); setTile(pz.s0 * dist(e.touches) / pz.d0); } }, { passive: false });
    c.addEventListener('touchend', e => { if (e.touches.length < 2) pz = null; });
  }
  /* „Weiterlesen“: die zuletzt geöffneten Dokumente oben in „Dokumente“ */
  function continueStrip() {
    if (V.view.kind !== 'folder' || V.view.id || V.q || V.selecting) return '';
    const docs = V.items.filter(i => i.kind === 'doc' && i.openedAt && alive(i)).sort((a, b) => b.openedAt - a.openedAt).slice(0, 6);
    if (!docs.length) return '';
    return `<section class="sec cont"><div class="sec-h"><span>Weiterlesen</span><span class="grow"></span></div><div class="cont-row">${docs.map(d => {
      const pos = readPos(d.id), n = Math.max((pos && pos.n) || 0, d.pages || 0);
      return `<button class="ccard" data-cid="${d.id}" title="${esc(d.name)} öffnen"><span class="cth" data-cover="${d.id}"><span class="ph">${ico('file')}</span></span><span class="ci"><div class="cn">${esc(d.name)}</div><div class="cs">${pos ? `Seite ${pos.p + 1} von ${n}` : fmtDate(d.openedAt)}</div>${pos ? `<div class="bar"><i style="width:${Math.round((pos.p + 1) / Math.max(1, n) * 100)}%"></i></div>` : ''}</span></button>`;
    }).join('')}</div></section>`;
  }
  /* Lesefortschritt (vom Editor gemerkt, nur auf diesem Gerät) */
  function readPos(id) {
    try { const v = JSON.parse(lsGet('pdfwb.pos.' + id) || 'null'); return v && v.p > 0 && v.n > 1 ? v : null; } catch (e) { return null; }
  }
  function rowHTML(i) {
    const isF = i.kind === 'folder', th = !isF && V.thumbs.get(i.id);
    const icon = isF ? `<span class="ri f" style="--fc:${i.color}">${ico(i.icon || 'folder')}</span>` : `<span class="ri" data-cover="${i.id}">${th ? `<img src="${th}" alt="">` : ico('file')}</span>`;
    const where = (parentOf(i) && V.byId.get(parentOf(i))) ? V.byId.get(parentOf(i)).name : 'Dokumente';
    return `<div class="row${V.sel.has(i.id) ? ' sel' : ''}" role="group" tabindex="0" data-id="${i.id}" ${isF ? `data-drop="${i.id}"` : ''} draggable="true">
      ${icon}<span><div class="rn">${i.fav ? `<span class="star">★</span> ` : ''}${esc(i.name)}${i.missing ? ' ☁' : ''}</div><div class="rs">${isF ? (countIn(i.id) + ' Elemente') : (i.pages ? i.pages + ' Seiten' : 'PDF')}</div></span>
      <span class="rs rc">${fmtDate(i.updatedAt)}</span><span class="rs rc">${esc(where)}</span><span class="rs rc">${isF ? '' : fmtSize(i.size || 0)}</span>
      <button class="ibtn more" data-more="${i.id}" aria-label="Optionen">${ico('more')}</button></div>`;
  }
  function emptyState() {
    const k = V.q ? 'search' : V.view.kind;
    const txt = {
      search: ['Nichts gefunden', `Kein Ordner und kein Dokument heißt „${esc(V.q)}“.`],
      recent: ['Noch nichts geöffnet', 'Geöffnete Dokumente erscheinen hier, auf allen deinen Geräten.'],
      fav: ['Keine Favoriten', 'Markiere Dokumente oder Ordner mit dem Stern, um sie hier schnell zu finden.'],
      trash: ['Papierkorb ist leer', 'Gelöschte Dokumente und Ordner landen erst hier und lassen sich wiederherstellen.'],
      folder: [V.view.id ? 'Dieser Ordner ist leer' : 'Willkommen in deiner Bibliothek', 'Importiere PDFs, lege ein Notizbuch an oder ordne alles in Ordnern mit Farben und Symbolen. PDFs kannst du auch einfach ins Fenster ziehen.'],
    }[k];
    const acts = k === 'folder' ? `<div class="acts"><button class="btn primary" data-act="import">${ico('upload')}PDF importieren</button><button class="btn" data-act="notebook">${ico('notebook')}Neues Notizbuch</button><button class="btn" data-act="photos">${ico('camera')}Aus Fotos</button><button class="btn" data-act="folder">${ico('folder')}Neuer Ordner</button></div>` : '';
    return `<div class="empty"><svg class="illu" viewBox="0 0 120 96" aria-hidden="true"><rect x="10" y="14" width="56" height="70" rx="6" fill="var(--raise)" stroke="var(--line)" stroke-width="2"/><rect x="40" y="6" width="56" height="70" rx="6" fill="var(--raise)" stroke="var(--line)" stroke-width="2"/><path d="M50 22h36M50 32h36M50 42h24" stroke="var(--line)" stroke-width="3" stroke-linecap="round"/><circle cx="92" cy="72" r="16" fill="var(--accent)"/><path d="M92 64v16M84 72h16" stroke="var(--accent-ink)" stroke-width="3" stroke-linecap="round"/></svg><h2>${txt[0]}</h2><p>${txt[1]}</p>${acts}</div>`;
  }
  function bindEmpty() { $$('[data-act]', $('#content')).forEach(b => { b.onclick = () => newAction(b.dataset.act); }); }

  /* Vorschaubilder aus der Bibliothek (Blob → Objekt-URL, zwischengespeichert) */
  async function loadThumbs() {
    for (const el of $$('[data-cover]')) {
      const id = el.dataset.cover, it = V.byId.get(id);
      if (!it) continue;
      const key = id + '|' + it.rev;
      if (V.thumbs.has(id) && V.thumbs.get(id + '#') === key) continue;
      const b = await ST.getBlob('thumb:' + id);
      if (!b) continue;
      const old = V.thumbs.get(id); if (old) URL.revokeObjectURL(old);
      const url = URL.createObjectURL(b);
      V.thumbs.set(id, url); V.thumbs.set(id + '#', key);
      for (const e of $$(`[data-cover="${CSS.escape(id)}"]`)) {
        const img = e.querySelector('img');
        if (img) img.src = url; else { const ph = e.querySelector('.ph') || e.querySelector('svg'); const im = new Image(); im.alt = ''; im.onload = () => e.classList.toggle('land', im.naturalWidth > im.naturalHeight); im.src = url; if (ph) ph.replaceWith(im); else e.prepend(im); }
      }
    }
  }

  /* ---------- Auswahl ---------- */
  function renderSelbar() {
    let bar = $('#selbar');
    if (!V.selecting) { if (bar) bar.remove(); $('#selectBtn').querySelector('.lbl').textContent = 'Auswählen'; return; }
    $('#selectBtn').querySelector('.lbl').textContent = 'Fertig';
    if (!bar) { bar = document.createElement('div'); bar.className = 'selbar'; bar.id = 'selbar'; $('#content').parentElement.appendChild(bar); }
    const n = V.sel.size, trash = V.view.kind === 'trash';
    bar.innerHTML = `<b>${n ? n + ' ausgewählt' : 'Elemente antippen'}</b>` + (trash
      ? `<button class="btn" data-sa="restore"${n ? '' : ' disabled'}>${ico('restore')}Wiederherstellen</button><button class="btn" data-sa="destroy"${n ? '' : ' disabled'}>${ico('trash')}Endgültig löschen</button>`
      : `<button class="ibtn" data-sa="all" title="Alle auswählen">${ico('select')}</button><button class="ibtn" data-sa="move" title="Verschieben"${n ? '' : ' disabled'}>${ico('move')}</button><button class="ibtn" data-sa="dup" title="Duplizieren"${n ? '' : ' disabled'}>${ico('copy')}</button><button class="ibtn" data-sa="fav" title="Favorit"${n ? '' : ' disabled'}>${ico('star')}</button>${window.WBTools ? `<button class="ibtn" data-sa="tools" title="Werkzeuge: zusammenführen, vergleichen, verkleinern, Texterkennung"${n ? '' : ' disabled'}>${ico('grid')}</button>` : ''}<button class="ibtn" data-sa="zip" title="Als ZIP exportieren"${n ? '' : ' disabled'}>${ico('download')}</button>${CL ? `<button class="ibtn" data-sa="cloud" title="In der Cloud speichern"${n ? '' : ' disabled'}>${ico('cloud')}</button>` : ''}<button class="ibtn" data-sa="trash" title="Löschen"${n ? '' : ' disabled'}>${ico('trash')}</button>`)
      + `<button class="ibtn" data-sa="done" title="Fertig">${ico('close')}</button>`;
    bar.onclick = async e => {
      const b = e.target.closest('[data-sa]'); if (!b || b.disabled) return;
      const ids = [...V.sel];
      switch (b.dataset.sa) {
        case 'all': currentItems().forEach(i => V.sel.add(i.id)); renderContent(); return;
        case 'move': return moveDialog(ids);
        case 'dup': for (const id of ids) if (V.byId.get(id).kind === 'doc') await ST.duplicate(id); toast('Dupliziert'); break;
        case 'fav': { const on = !ids.every(id => V.byId.get(id).fav); for (const id of ids) await ST.update(id, { fav: on }); break; }
        case 'trash': await ST.trash(ids); toast(ids.length === 1 ? 'In den Papierkorb gelegt' : `${ids.length} Elemente in den Papierkorb gelegt`, ids); break;
        case 'zip': await exportZip(ids); return;
        case 'cloud': await cloudSave(ids); return;
        case 'tools': { const r = b.getBoundingClientRect(); if (await batchTools(ids, r)) { V.selecting = false; V.sel.clear(); await refresh(); } return; }
        case 'restore': await ST.restore(ids); toast('Wiederhergestellt'); break;
        case 'destroy': if (!await confirmDlg('Endgültig löschen?', `${ids.length} Element(e) werden auf allen Geräten gelöscht. Das lässt sich nicht rückgängig machen.`, 'Löschen', true)) return; await ST.destroy(ids); break;
        case 'done': break;
      }
      V.selecting = false; V.sel.clear(); await refresh();
    };
  }
  function toggleSel(id) { if (V.sel.has(id)) V.sel.delete(id); else V.sel.add(id); renderContent(); }

  /* ---------- Navigation ---------- */
  function go(view) { V.view = view; V.q = ''; $('#search').value = ''; V.sel.clear(); closeDrawer(); render(); $('#content').scrollTop = 0; }
  function openItem(it) {
    if (!it) return;
    if (V.view.kind === 'trash') { itemMenu(it, null); return; }
    if (it.kind === 'folder') { go({ kind: 'folder', id: it.id }); V.open.add(it.id); pathOf(it.id).forEach(f => V.open.add(f.id)); saveOpen(); renderTree(); return; }
    openDoc(it.id);
  }
  async function openDoc(id) {
    const it = V.byId.get(id);
    if (it && it.missing) {
      if (!SY || !SY.ready()) { toast('Das Dokument liegt in der Cloud. Melde dich an, um es zu laden.'); return; }
      busy('Wird aus der Cloud geladen …');
      try { await SY.fetchDoc(id); } catch (e) { busy(false); toast('Laden fehlgeschlagen: ' + (e.message || e)); return; }
      busy(false);
    }
    await ST.markOpened(id);
    location.href = 'index.html?doc=' + encodeURIComponent(id);
  }
  const saveOpen = () => lsSet('pdfwb.lib.open', JSON.stringify([...V.open]));
  const closeDrawer = () => $('#lib').classList.remove('drawer');

  /* ---------- Neu: Import, Notizbuch, Ordner ---------- */
  const targetFolder = () => (V.view.kind === 'folder' && !V.q ? V.view.id : null);
  function newAction(k) {
    if (k === 'photos') photosDialog();
    else if (k === 'import') $('#fileIn').click();
    else if (k === 'notebook') notebookDialog();
    else if (k === 'folder') folderDialog(null, targetFolder());
    else if (k === 'cloud') { if (CL && CL.anyEnabled()) cloudImport(); else cloudHub(); }
    else if (k === 'template') window.WBTemplates.pick().then(async r => { if (r) importInvoice(r); });
    else if (k === 'receipts') receiptsFolder();
    else if (k === 'batch') window.WBBatch.open({ pick: true, saveLabel: 'In die Bibliothek', onSave: saveBatch });
  }
  /* 1.9: Belegmappe – Deckblatt anlegen, dann im Editor Belege scannen */
  async function receiptsFolder() {
    const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
    const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.HelveticaBold), r = await d.embedFont(StandardFonts.Helvetica);
    const month = new Date().toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }), name = 'Belege ' + month;
    const pg = d.addPage([595.28, 841.89]);
    pg.drawText('Belege', { x: 62, y: 720, size: 30, font: f, color: rgb(0.11, 0.13, 0.19) });
    pg.drawText(month, { x: 62, y: 690, size: 16, font: r, color: rgb(0.42, 0.45, 0.52) });
    pg.drawText('Erstellt mit PDF Werkbank. Jeder Beleg folgt als eigene Seite.', { x: 62, y: 660, size: 10, font: r, color: rgb(0.42, 0.45, 0.52) });
    d.setTitle(name);
    const doc = await importBytes(await d.save(), name, targetFolder());
    ST.markOpened(doc.id); location.href = 'index.html?doc=' + encodeURIComponent(doc.id) + '&receipts=1';
  }
  async function saveBatch(rs) {
    for (const r of rs) await importBytes(r.bytes, r.name.replace(/\.pdf$/i, ''), targetFolder());
    await refresh(); toast(`${rs.length} ${rs.length === 1 ? 'Datei' : 'Dateien'} in der Bibliothek gespeichert`);
  }
  async function makeThumb(bytes) {
    if (!PDFJS) return {};
    try {
      const pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
      const pg = await pdf.getPage(1), vp0 = pg.getViewport({ scale: 1 }), s = 360 / vp0.width, vp = pg.getViewport({ scale: s });
      const c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
      await pg.render({ canvasContext: ctx, viewport: vp }).promise;
      const thumb = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
      const pages = pdf.numPages; pdf.destroy();
      return { thumb, pages };
    } catch (e) { console.warn('Vorschau', e); return {}; }
  }
  async function importFiles(files, folder = targetFolder()) {
    const mods = [...files].filter(f => /\.lernmodul$/i.test(f.name));
    for (const f of mods) { try { await importModule(f); } catch (e) { console.error(e); toast('Lernmodul nicht lesbar: ' + e.message); } }
    files = [...files].filter(f => !/\.lernmodul$/i.test(f.name)); if (mods.length && !files.length) return [];
    const pdfs = [...files].filter(f => f.type === 'application/pdf' || /\.(pdf|werkbank)$/i.test(f.name));
    if (!pdfs.length) { toast('Bitte PDF- oder Werkbank-Dateien wählen.'); return []; }
    busy(pdfs.length === 1 ? 'PDF wird importiert …' : `${pdfs.length} PDFs werden importiert …`);
    const out = [];
    try {
      const ruleQ = [];
      for (const f of pdfs) {
        const bytes = new Uint8Array(await f.arrayBuffer());
        const doc = await importBytes(bytes, f.name, folder);
        out.push(doc); if (!/\.werkbank$/i.test(f.name)) ruleQ.push([doc, bytes]);
      }
      if (ruleQ.length && rulesGet().some(r => r.on)) { busy('Regeln werden angewendet …'); let n = 0; for (const [doc, b] of ruleQ) n += await applyRules(doc, b, 'import'); if (n) toast(`${n} ${n === 1 ? 'Regel' : 'Regeln'} angewendet`); }
    } catch (e) { console.error(e); toast('Import fehlgeschlagen: ' + (e.message || e)); }
    busy(false);
    await refresh();
    if (out.length) toast(out.length === 1 ? `„${out[0].name}“ importiert` : `${out.length} PDFs importiert`);
    // 2.3: Scans ohne Text automatisch im Hintergrund durchsuchbar machen (abschaltbar in den Einstellungen)
    if (out.length && lsGet('pdfwb.ocr.auto') !== '0' && window.WBTools && window.pdfjsLib) setTimeout(async () => {
      const scans = [];
      for (const d of out) { try { const x = await ST.loadDoc(d.id), pdf = await pdfjsLib.getDocument({ data: x.sources[0].bytes.slice() }).promise; let chars = 0; for (let i = 1; i <= Math.min(3, pdf.numPages); i++) chars += (await (await pdf.getPage(i)).getTextContent()).items.reduce((a, t) => a + t.str.trim().length, 0); pdf.destroy(); if (chars < 40) scans.push(V.byId.get(d.id) || d); } catch (e) { /* egal */ } }
      if (scans.length) ocrQueue(scans);
    }, 800);
    return out;
  }
  async function importBytes(bytes, name, folder) {
    if (window.WBFile && /\.werkbank$/i.test(name || '')) {
      const doc = await ST.importWerkbank(bytes, folder);
      try { const src = (await ST.loadDoc(doc.id)).sources[0]; const { thumb } = await makeThumb(src.bytes); if (thumb) await ST.putBlob('thumb:' + doc.id, thumb); } catch (e) { /* Vorschau später */ }
      return doc;
    }
    // geschützte PDFs gleich beim Import entschlüsseln (Bearbeiten, Speichern, Backup)
    if (window.WBDecrypt) bytes = (await window.WBDecrypt.plain(bytes)).bytes;
    const { thumb, pages } = await makeThumb(bytes);
    return ST.importPdf(bytes, name, folder, { thumb, pages });
  }

  /* Notizbuch: Deckblatt + Papier, als echte PDF erzeugt */
  const PAPERS = [['blank', 'Blanko'], ['lined', 'Liniert'], ['grid', 'Kariert'], ['dots', 'Punktiert'], ['cornell', 'Cornell'], ['todo', 'To-do'], ['week', 'Woche'], ['mm', 'Millimeter'], ['music', 'Noten']];
  const FORMATS = { A4: [595.28, 841.89], A5: [419.53, 595.28], Letter: [612, 792] };
  function paperPreview(k) {
    let d = '';
    if (k === 'lined') for (let y = 14; y < 76; y += 6) d += `M8 ${y}h44`;
    if (k === 'grid') { for (let y = 8; y < 80; y += 5) d += `M4 ${y}h52`; for (let x = 6; x < 58; x += 5) d += `M${x} 4v72`; }
    if (k === 'cornell') { for (let y = 18; y < 62; y += 5) d += `M20 ${y}h34`; d += 'M18 8v56M6 64h48M6 12h48'; }
    if (k === 'todo') for (let y = 12; y < 76; y += 7) d += `M9 ${y - 2.5}h4v4h-4zM16 ${y + 1.5}h36`;
    if (k === 'week') { d += 'M6 6h48v68H6zM30 6v68'; for (let y = 6 + 68 / 4; y < 74; y += 68 / 4) d += `M6 ${y}h48`; }
    if (k === 'mm') { for (let y = 6; y <= 74; y += 2) d += `M6 ${y}h48`; for (let x = 6; x <= 54; x += 2) d += `M${x} 6v68`; }
    if (k === 'music') for (let s0 = 12; s0 < 70; s0 += 12) for (let l = 0; l < 5; l++) d += `M6 ${s0 + l * 1.5}h48`;
    const dots = k === 'dots' ? Array.from({ length: 13 * 9 }, (_, i) => `<circle cx="${8 + (i % 9) * 5.5}" cy="${8 + Math.floor(i / 9) * 5.5}" r=".7" fill="#9aa4b5"/>`).join('') : '';
    return `<svg viewBox="0 0 60 80"><path d="${d}" stroke="${k === 'grid' || k === 'mm' ? '#cdd7e6' : '#b9c6dc'}" stroke-width="${k === 'mm' ? '.3' : '.6'}" fill="none"/>${dots}</svg>`;
  }
  async function makeNotebook({ name, paper, format, land, pages, cover, color }) {
    const { PDFDocument, rgb, StandardFonts } = PL;
    const d = await PDFDocument.create();
    d.setTitle(name); d.setProducer('PDF Werkbank');
    let [W, H] = FORMATS[format] || FORMATS.A4; if (land) [W, H] = [H, W];
    const hex = h => { const n = parseInt(h.slice(1), 16); return rgb((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
    if (cover) {
      const p = d.addPage([W, H]), f = await d.embedFont(StandardFonts.HelveticaBold), c = hex(color);
      p.drawRectangle({ x: 0, y: 0, width: W, height: H, color: c });
      p.drawRectangle({ x: 0, y: 0, width: 18, height: H, color: rgb(0, 0, 0), opacity: 0.12 });
      const bw = W * 0.62, bh = 86, bx = (W - bw) / 2, by = H * 0.62;
      p.drawRectangle({ x: bx, y: by, width: bw, height: bh, color: rgb(1, 1, 1), opacity: 0.95 });
      let size = 22; const txt = name.replace(/[^\x20-\x7e\xa0-\xff€]/g, '?');
      while (size > 10 && f.widthOfTextAtSize(txt, size) > bw - 30) size -= 1;
      p.drawText(txt, { x: bx + (bw - f.widthOfTextAtSize(txt, size)) / 2, y: by + bh / 2 - size * 0.35, size, font: f, color: rgb(0.12, 0.14, 0.2) });
    }
    const line = rgb(0.72, 0.78, 0.87), grid = rgb(0.82, 0.86, 0.92), dot = rgb(0.6, 0.65, 0.73), muted = rgb(0.55, 0.6, 0.68), m = 36;
    const fReg = await d.embedFont(StandardFonts.Helvetica), fBold = await d.embedFont(StandardFonts.HelveticaBold);
    for (let i = 0; i < pages; i++) {
      const p = d.addPage([W, H]);
      if (paper === 'lined') { for (let y = H - 72; y > m; y -= 22.7) p.drawLine({ start: { x: m, y }, end: { x: W - m, y }, thickness: 0.5, color: line }); p.drawLine({ start: { x: m + 50, y: H - 30 }, end: { x: m + 50, y: m }, thickness: 0.6, color: rgb(0.93, 0.55, 0.55) }); }
      if (paper === 'grid') { const s = 14.17; for (let y = H - m; y >= m - 0.1; y -= s) p.drawLine({ start: { x: m, y }, end: { x: W - m, y }, thickness: 0.4, color: grid }); for (let x = m; x <= W - m + 0.1; x += s) p.drawLine({ start: { x, y: m }, end: { x, y: H - m }, thickness: 0.4, color: grid }); }
      if (paper === 'dots') { const s = 14.17; for (let y = H - m; y >= m; y -= s) for (let x = m; x <= W - m; x += s) p.drawCircle({ x, y, size: 0.7, color: dot }); }
      if (paper === 'cornell') {
        // Stichwortspalte links, Notizen rechts, Zusammenfassung unten
        const cue = W * 0.3, sum = H * 0.2, top = H - 70;
        p.drawLine({ start: { x: m, y: top }, end: { x: W - m, y: top }, thickness: 1, color: line });
        p.drawLine({ start: { x: m + cue, y: top }, end: { x: m + cue, y: sum }, thickness: 1, color: line });
        p.drawLine({ start: { x: m, y: sum }, end: { x: W - m, y: sum }, thickness: 1, color: line });
        for (let y = top - 22.7; y > sum + 6; y -= 22.7) p.drawLine({ start: { x: m + cue + 8, y }, end: { x: W - m, y }, thickness: 0.4, color: grid });
        p.drawText('Stichworte', { x: m + 4, y: top - 14, size: 8, font: fReg, color: muted });
        p.drawText('Notizen', { x: m + cue + 8, y: top - 14, size: 8, font: fReg, color: muted });
        p.drawText('Zusammenfassung', { x: m + 4, y: sum - 14, size: 8, font: fReg, color: muted });
        p.drawText('Thema', { x: m, y: H - 46, size: 8, font: fReg, color: muted });
        p.drawLine({ start: { x: m + 34, y: H - 48 }, end: { x: W - m - 90, y: H - 48 }, thickness: 0.5, color: line });
        p.drawText('Datum', { x: W - m - 80, y: H - 46, size: 8, font: fReg, color: muted });
        p.drawLine({ start: { x: W - m - 50, y: H - 48 }, end: { x: W - m, y: H - 48 }, thickness: 0.5, color: line });
      }
      if (paper === 'todo') {
        p.drawText('To-do', { x: m, y: H - 58, size: 20, font: fBold, color: rgb(0.2, 0.24, 0.32) });
        for (let y = H - 92; y > m + 4; y -= 26) {
          p.drawRectangle({ x: m + 2, y: y - 1, width: 11, height: 11, borderColor: dot, borderWidth: 0.9 });
          p.drawLine({ start: { x: m + 22, y: y - 3 }, end: { x: W - m, y: y - 3 }, thickness: 0.5, color: grid });
        }
      }
      if (paper === 'week') {
        const days = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag', 'Notizen'];
        const top = H - 64, cols = 2, rows = 4, cw = (W - 2 * m) / cols, rh = (top - m) / rows;
        p.drawText('Woche vom ____________', { x: m, y: H - 50, size: 13, font: fBold, color: rgb(0.2, 0.24, 0.32) });
        days.forEach((dn, k) => {
          const cx = m + (k % cols) * cw, cy = top - Math.floor(k / cols) * rh;
          p.drawRectangle({ x: cx + 3, y: cy - rh + 3, width: cw - 6, height: rh - 6, borderColor: line, borderWidth: 0.8 });
          p.drawText(dn, { x: cx + 10, y: cy - 18, size: 9, font: fBold, color: rgb(0.35, 0.39, 0.47) });
          for (let y = cy - 36; y > cy - rh + 12; y -= 18) p.drawLine({ start: { x: cx + 10, y }, end: { x: cx + cw - 10, y }, thickness: 0.35, color: grid });
        });
      }
      if (paper === 'mm') {
        const mm = 2.8346;
        for (let k = 0, y = H - m; y >= m - 0.01; k++, y -= mm) p.drawLine({ start: { x: m, y }, end: { x: W - m, y }, thickness: k % 10 ? 0.15 : k % 5 ? 0.3 : 0.6, color: k % 10 ? rgb(0.95, 0.78, 0.68) : rgb(0.9, 0.6, 0.48) });
        for (let k = 0, x = m; x <= W - m + 0.01; k++, x += mm) p.drawLine({ start: { x, y: m }, end: { x, y: H - m }, thickness: k % 10 ? 0.15 : 0.6, color: k % 10 ? rgb(0.95, 0.78, 0.68) : rgb(0.9, 0.6, 0.48) });
      }
      if (paper === 'music') {
        for (let s0 = H - 80; s0 > m + 30; s0 -= 62) for (let l = 0; l < 5; l++) p.drawLine({ start: { x: m, y: s0 - l * 7 }, end: { x: W - m, y: s0 - l * 7 }, thickness: 0.6, color: rgb(0.45, 0.48, 0.55) });
      }
    }
    return new Uint8Array(await d.save());
  }

  /* ---------- Dialoge ---------- */
  function dialog(html, { wide, onOpen } = {}) {
    return new Promise(res => {
      const s = document.createElement('div'); s.className = 'scrim';
      s.innerHTML = `<div class="dlg${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
      document.body.appendChild(s);
      const close = v => { s.remove(); document.removeEventListener('keydown', key, true); res(v); };
      const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(null); } };
      document.addEventListener('keydown', key, true);
      s.addEventListener('pointerdown', e => { if (e.target === s) close(null); });
      onOpen && onOpen(s.firstElementChild, close);
      const f = s.querySelector('[autofocus]') || s.querySelector('input,button'); if (f) setTimeout(() => { f.focus(); if (f.select) f.select(); }, 30);
    });
  }
  function confirmDlg(title, text, ok = 'OK', danger = false) {
    return dialog(`<h2>${esc(title)}</h2><p class="lead">${esc(text)}</p><div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn ${danger ? 'danger' : 'primary'}" data-x="1" autofocus>${esc(ok)}</button></div>`,
      { onOpen: (d, close) => d.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) close(b.dataset.x === '1'); }) });
  }
  function promptDlg(title, label, value, ok = 'Speichern') {
    return dialog(`<h2>${esc(title)}</h2><form><label class="fld" style="margin-top:14px"><span>${esc(label)}</span><input class="field" name="v" value="${esc(value)}" autofocus maxlength="160"></label><div class="acts"><button type="button" class="btn" data-x="0">Abbrechen</button><button class="btn primary">${esc(ok)}</button></div></form>`,
      { onOpen: (d, close) => { d.querySelector('[data-x]').onclick = () => close(null); d.querySelector('form').onsubmit = e => { e.preventDefault(); const v = d.querySelector('input').value.trim(); if (v) close(v); }; } });
  }

  /* Ordner anlegen oder bearbeiten: Name, Farbe, Symbol */
  async function folderDialog(folder, parent) {
    const f = folder ? { ...folder } : { name: '', color: COLORS[Math.floor(Math.random() * 6)], icon: 'folder', parent };
    const res = await dialog(`<h2>${folder ? 'Ordner bearbeiten' : 'Neuer Ordner'}</h2>
      <p class="lead">${parent && !folder ? `In „${esc((V.byId.get(parent) || {}).name)}“` : folder ? '' : 'In „Dokumente“'}</p>
      <form>
        <div class="preview"><div class="folder-art" id="fPrev" style="--fc:${f.color}"><div class="body">${ico(f.icon)}</div></div>
          <label class="fld" style="flex:1;margin:0"><span>Name</span><input class="field" name="name" value="${esc(f.name)}" placeholder="z. B. Uni, Rechnungen, Fitness" autofocus maxlength="80"></label></div>
        <div class="fld"><span>Farbe</span><div class="swatches" id="fCol">${COLORS.map(c => `<button type="button" style="--c:${c}" data-c="${c}" aria-label="Farbe ${c}" aria-pressed="${c === f.color}"></button>`).join('')}</div></div>
        <div class="fld"><span>Symbol</span><div class="icons" id="fIco" style="--fc:${f.color}">${FOLDER_ICONS.map(n => `<button type="button" data-i="${n}" aria-label="${n}" aria-pressed="${n === f.icon}">${ico(n)}</button>`).join('')}</div></div>
        <div class="acts"><button type="button" class="btn" data-x="0">Abbrechen</button><button class="btn primary">${folder ? 'Speichern' : 'Erstellen'}</button></div>
      </form>`, {
      onOpen: (d, close) => {
        const upd = () => { d.querySelector('#fPrev').style.setProperty('--fc', f.color); d.querySelector('#fPrev .body').innerHTML = ico(f.icon); d.querySelector('#fIco').style.setProperty('--fc', f.color); };
        d.querySelector('#fCol').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; f.color = b.dataset.c; $$('#fCol button', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); };
        d.querySelector('#fIco').onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; f.icon = b.dataset.i; $$('#fIco button', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); upd(); };
        d.querySelector('[data-x]').onclick = () => close(null);
        d.querySelector('form').onsubmit = e => { e.preventDefault(); f.name = d.querySelector('input[name=name]').value.trim() || 'Neuer Ordner'; close(f); };
      },
    });
    if (!res) return;
    if (folder) await ST.update(folder.id, { name: res.name, color: res.color, icon: res.icon });
    else { const nf = await ST.createFolder(res); if (parent) { V.open.add(parent); saveOpen(); } toast(`Ordner „${nf.name}“ erstellt`); }
    await refresh();
  }

  async function notebookDialog() {
    const lec = UNI && !targetFolder() ? UNI.now() : null; // während einer Vorlesung: Name und Modulordner vorschlagen
    const o = { name: (lec ? lec.ev.title + ' – ' : 'Notizbuch ') + new Date().toLocaleDateString('de-DE'), paper: 'lined', format: 'A4', land: false, pages: 10, cover: true, color: '#3b6cf6' };
    const res = await dialog(`<h2>Neues Notizbuch</h2><p class="lead">Leere Seiten zum Schreiben mit Stift, Pencil oder Tastatur.</p>
      <form>
        <label class="fld"><span>Name</span><input class="field" name="name" value="${esc(o.name)}" autofocus maxlength="80"></label>
        <div class="fld"><span>Papier</span><div class="papers" id="nbPaper">${PAPERS.map(([k, l]) => `<button type="button" data-p="${k}" aria-pressed="${k === o.paper}">${paperPreview(k)}${l}</button>`).join('')}</div></div>
        <div class="frow"><label class="fld"><span>Format</span><select class="field" name="format">${Object.keys(FORMATS).map(k => `<option>${k}</option>`).join('')}</select></label>
          <label class="fld"><span>Ausrichtung</span><select class="field" name="land"><option value="0">Hochformat</option><option value="1">Querformat</option></select></label></div>
        <div class="frow"><label class="fld"><span>Seiten</span><input class="field" type="number" name="pages" min="1" max="200" value="${o.pages}"></label>
          <label class="fld"><span>Deckblatt</span><select class="field" name="cover"><option value="1">Mit Deckblatt</option><option value="0">Ohne</option></select></label></div>
        <div class="fld" id="nbColF"><span>Farbe des Deckblatts</span><div class="swatches" id="nbCol">${COLORS.map(c => `<button type="button" style="--c:${c}" data-c="${c}" aria-pressed="${c === o.color}" aria-label="Farbe ${c}"></button>`).join('')}</div></div>
        <div class="acts"><button type="button" class="btn" data-x="0">Abbrechen</button><button class="btn primary">Erstellen</button></div>
      </form>`, {
      wide: true,
      onOpen: (d, close) => {
        d.querySelector('#nbPaper').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; o.paper = b.dataset.p; $$('#nbPaper button', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
        d.querySelector('#nbCol').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; o.color = b.dataset.c; $$('#nbCol button', d).forEach(x => x.setAttribute('aria-pressed', String(x === b))); };
        d.querySelector('[name=cover]').onchange = e => { d.querySelector('#nbColF').hidden = e.target.value === '0'; };
        d.querySelector('[data-x]').onclick = () => close(null);
        d.querySelector('form').onsubmit = e => {
          e.preventDefault(); const fd = new FormData(e.target);
          close({ ...o, name: String(fd.get('name')).trim() || 'Notizbuch', format: fd.get('format'), land: fd.get('land') === '1', pages: Math.max(1, Math.min(200, +fd.get('pages') || 1)), cover: fd.get('cover') === '1' });
        };
      },
    });
    if (!res) return;
    busy('Notizbuch wird angelegt …');
    try {
      const bytes = await makeNotebook(res);
      const doc = await importBytes(bytes, res.name, lec && lec.mod ? await uniFolder(lec.mod) : targetFolder());
      if (res.cover) await ST.update(doc.id, { color: res.color }, { local: false });
      busy(false);
      await openDoc(doc.id);
    } catch (e) { busy(false); console.error(e); toast('Das Notizbuch konnte nicht erstellt werden.'); }
  }

  /* Ziel-Ordner wählen */
  async function moveDialog(ids) {
    const banned = new Set(ids);
    for (const id of ids) if ((V.byId.get(id) || {}).kind === 'folder') (await ST.descendants(id, V.items)).forEach(d => banned.add(d.id));
    let target = null;
    const rows = [`<div class="titem" data-pick="" aria-current="true" style="--lvl:0"><span class="tw none"></span><span class="ficon" style="--fc:#6b7280">${ico('docs')}</span><span class="tn">Dokumente (oberste Ebene)</span></div>`];
    const walk = (pid, lvl) => folders().filter(f => (f.parent || null) === pid && alive(f) && !banned.has(f.id)).sort((a, b) => a.name.localeCompare(b.name, 'de')).forEach(f => {
      rows.push(`<div class="titem" data-pick="${f.id}" style="--lvl:${lvl}"><span class="tw none"></span><span class="ficon" style="--fc:${f.color}">${ico(f.icon)}</span><span class="tn">${esc(f.name)}</span></div>`); walk(f.id, lvl + 1);
    });
    walk(null, 1);
    const res = await dialog(`<h2>Verschieben</h2><p class="lead">${ids.length === 1 ? esc(V.byId.get(ids[0]).name) : ids.length + ' Elemente'} nach …</p>
      <div class="pick" id="pick">${rows.join('')}</div>
      <div class="acts"><button class="btn" id="mvNew">${ico('plus')}Neuer Ordner</button><span style="flex:1"></span><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="1">Hierhin verschieben</button></div>`, {
      onOpen: (d, close) => {
        d.querySelector('#pick').onclick = e => { const r = e.target.closest('[data-pick]'); if (!r) return; target = r.dataset.pick || null; $$('[data-pick]', d).forEach(x => x.setAttribute('aria-current', String(x === r))); };
        d.querySelector('#pick').ondblclick = e => { const r = e.target.closest('[data-pick]'); if (r) close({ go: true }); };
        d.querySelector('#mvNew').onclick = () => close({ newFolder: true });
        d.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) close(b.dataset.x === '1' ? { go: true } : null); });
      },
    });
    if (!res) return;
    if (res.newFolder) {
      const name = await promptDlg('Neuer Ordner', 'Name', 'Neuer Ordner', 'Erstellen und verschieben'); if (!name) return;
      const nf = await ST.createFolder({ name, parent: target, color: COLORS[0], icon: 'folder' }); target = nf.id;
    }
    try { await ST.move(ids, target); } catch (e) { toast(e.message); return; }
    V.selecting = false; V.sel.clear();
    toast(`Verschoben nach „${target ? V.byId.get(target) ? V.byId.get(target).name : 'Ordner' : 'Dokumente'}“`);
    await refresh();
  }

  /* Sync: Konto, Status, Einrichtung */
  const OA_ICO = {
    apple: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.1-1.2 2.9-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.4-.9-2.4-3.9zM14 5.4c.7-.8 1.1-1.9 1-3-1 0-2.1.7-2.8 1.5-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.6 2.8-1.4z"/></svg>',
    azure: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="stroke:none"><path fill="#f25022" d="M3 3h8.5v8.5H3z"/><path fill="#7fba00" d="M12.5 3H21v8.5h-8.5z"/><path fill="#00a4ef" d="M3 12.5h8.5V21H3z"/><path fill="#ffb900" d="M12.5 12.5H21V21h-8.5z"/></svg>',
    google: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" style="stroke:none"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.8 3-4.4 3-7.3z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#fbbc05" d="M6.4 14a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9z"/><path fill="#ea4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6z"/></svg>',
  };
  async function syncDialog() {
    if (!SY) return;
    await SY.init();
    const I = SY.info(), cfg = SY.config();
    const statusText = { ok: 'Alles synchronisiert', syncing: 'Synchronisiert gerade …', error: 'Fehler: ' + I.error, offline: 'Offline, wird später abgeglichen', idle: 'Bereit' }[I.status] || '';
    let html = `<h2>Geräte synchronisieren</h2><p class="lead">Webseite und Desktop-App teilen dieselbe Bibliothek: Ordner, Dokumente und alle Markierungen.</p>`;
    if (I.user) {
      html += `<div class="account"><span class="avatar">${esc((I.user.email || '?')[0].toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(I.user.email)}</b><div class="note">${esc(statusText)}${I.lastSync ? ' · zuletzt ' + new Date(I.lastSync).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : ''}</div></div></div>
        <label class="fld"><span>Automatisch abgleichen</span><select class="field" name="symode">${Object.entries(I.modes).map(([k, v]) => `<option value="${k}" ${k === I.mode ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
        <p class="note">${I.mode === 'live' ? 'Änderungen erscheinen in Sekunden auf deinen anderen Geräten.' : I.mode === 'manual' ? 'Abgeglichen wird nur über „Jetzt synchronisieren“.' : 'Spart Akku und Datenvolumen; Änderungen kommen etwas später an.'}</p>
        <div class="acts" style="justify-content:space-between"><button class="btn" data-x="out">Abmelden</button><span><button class="btn" data-x="0">Schließen</button> <button class="btn primary" data-x="now">${ico('refresh')}Jetzt synchronisieren</button></span></div>`;
    } else if (!cfg) {
      html += `<p class="note">Für den Abgleich braucht die Werkbank ein kostenloses <b>Supabase</b>-Projekt. Einmal anlegen, <code>supabase/schema.sql</code> im SQL-Editor ausführen und hier die Werte aus <i>Project Settings → API</i> eintragen (oder fest in <code>js/config.js</code>).</p>
        <form id="cfgF"><label class="fld"><span>Project URL</span><input class="field" name="url" placeholder="https://xxxx.supabase.co" autofocus></label>
        <label class="fld"><span>anon public key</span><input class="field" name="key" placeholder="eyJhbGciOi…"></label><p class="err" id="cfgErr"></p>
        <div class="acts"><button type="button" class="btn" data-x="0">Abbrechen</button><button class="btn primary">Verbinden</button></div></form>`;
    } else {
      html += `<div class="tabs" role="tablist"><button type="button" role="tab" data-tab="in" aria-selected="true">Anmelden</button><button type="button" role="tab" data-tab="up" aria-selected="false">Konto erstellen</button></div>
        <form id="authF"><label class="fld"><span>E-Mail</span><input class="field" name="email" type="email" autocomplete="email" required autofocus></label>
        <label class="fld"><span>Passwort</span><input class="field" name="pw" type="password" autocomplete="current-password" minlength="6" required></label>
        <p class="err" id="authErr"></p>
        <div class="acts" style="justify-content:space-between">${cfg.fixed ? '<span></span>' : '<button type="button" class="btn ghost" data-x="reset">Server ändern</button>'}<span><button type="button" class="btn" data-x="0">Abbrechen</button> <button class="btn primary" id="authGo">Anmelden</button></span></div></form>
        ${SY.oauthProviders().length ? `<div class="ordiv"><span>oder</span></div><div class="oauthrow">${SY.oauthProviders().map(p => `<button type="button" class="btn oauth" data-oa="${p}">${OA_ICO[p]}Mit ${SY.OAUTH_NAMES[p]} anmelden</button>`).join('')}</div>` : ''}
        <p class="note">Deine lokale Bibliothek wird beim ersten Anmelden in dein Konto übernommen.</p>`;
    }
    await dialog(html, {
      onOpen: (d, close) => {
        const sm = d.querySelector('[name=symode]');
        if (sm) sm.onchange = () => { SY.setMode(sm.value); toast('Sync: ' + I.modes[sm.value]); const n = sm.closest('.fld').nextElementSibling; if (n) n.textContent = sm.value === 'live' ? 'Änderungen erscheinen in Sekunden auf deinen anderen Geräten.' : sm.value === 'manual' ? 'Abgeglichen wird nur über „Jetzt synchronisieren“.' : 'Spart Akku und Datenvolumen; Änderungen kommen etwas später an.'; };
        d.addEventListener('click', async e => {
          const oa = e.target.closest('[data-oa]');
          if (oa) {
            const err = d.querySelector('#authErr'); err.textContent = ''; oa.disabled = true;
            try { await SY.signInOAuth(oa.dataset.oa); close(); toast('Angemeldet · Bibliothek wird abgeglichen'); }
            catch (x) { err.style.color = ''; err.textContent = x.message || String(x); oa.disabled = false; }
            return;
          }
          const b = e.target.closest('[data-x]'); if (!b) return;
          if (b.dataset.x === 'now') { SY.syncNow(); close(); toast('Synchronisiere …'); }
          else if (b.dataset.x === 'out') { await SY.signOut(); close(); toast('Abgemeldet. Die Bibliothek bleibt auf diesem Gerät.'); }
          else if (b.dataset.x === 'reset') { try { localStorage.removeItem('pdfwb.sync'); } catch (x) { /* egal */ } close(); location.reload(); }
          else close();
        });
        let mode = 'in';
        $$('[data-tab]', d).forEach(t => { t.onclick = () => { mode = t.dataset.tab; $$('[data-tab]', d).forEach(x => x.setAttribute('aria-selected', String(x === t))); d.querySelector('#authGo').textContent = mode === 'in' ? 'Anmelden' : 'Konto erstellen'; d.querySelector('[name=pw]').autocomplete = mode === 'in' ? 'current-password' : 'new-password'; }; });
        const af = d.querySelector('#authF');
        if (af) af.onsubmit = async e => {
          e.preventDefault(); const fd = new FormData(af), err = d.querySelector('#authErr'), go = d.querySelector('#authGo');
          err.textContent = ''; go.disabled = true;
          try {
            if (mode === 'in') { await SY.signIn(fd.get('email'), fd.get('pw')); close(); toast('Angemeldet · Bibliothek wird abgeglichen'); }
            else { const r = await SY.signUp(fd.get('email'), fd.get('pw')); if (r.confirm) { err.style.color = 'var(--ok)'; err.textContent = 'Fast geschafft: Bitte den Link in der E-Mail bestätigen und dann hier anmelden.'; } else { close(); toast('Konto erstellt · Bibliothek wird abgeglichen'); } }
          } catch (x) { err.style.color = ''; err.textContent = x.message || String(x); }
          go.disabled = false;
        };
        const cf = d.querySelector('#cfgF');
        if (cf) cf.onsubmit = async e => {
          e.preventDefault(); const fd = new FormData(cf), url = String(fd.get('url')).trim(), key = String(fd.get('key')).trim();
          if (!/^https:\/\/.+/.test(url) || key.length < 20) { d.querySelector('#cfgErr').textContent = 'Bitte Project URL (https://…) und anon key eintragen.'; return; }
          await SY.setConfig(url, key); close(); syncDialog();
        };
      },
    });
  }
  function renderSync(I) {
    const b = $('#syncBtn'); if (!b) return;
    const s = I.user ? I.status : (I.configured ? 'signedout' : 'off');
    b.dataset.s = s;
    $('#syncTitle').textContent = I.user ? ({ ok: 'Synchronisiert', syncing: 'Synchronisiere …', error: 'Sync-Fehler', offline: 'Offline', idle: I.mode === 'manual' ? 'Sync manuell' : 'Verbunden' }[I.status] || 'Verbunden') : 'Sync aus';
    $('#syncSub').textContent = I.user ? (I.status === 'error' ? I.error : I.user.email) : (I.configured ? 'Anmelden, um Geräte zu verbinden' : 'Webseite und App verbinden');
    $('#syncIco').innerHTML = ico('cloud');
  }

  /* Google Drive: automatisches Backup aller Dokumente als PDF */
  function renderDrive(I) {
    const b = $('#driveBtn'); if (!b) return;
    b.dataset.s = I.enabled ? (I.status === 'idle' ? 'ok' : I.status) : 'off';
    $('#driveTitle').textContent = 'Google Drive';
    $('#driveSub').textContent = !I.enabled ? 'Automatisches Backup einrichten'
      : I.status === 'running' ? (I.total ? `Sichert ${Math.min(I.done + 1, I.total)} von ${I.total} …` : 'Sichert …')
      : I.status === 'auth' ? 'Anmeldung abgelaufen · tippen zum Fortsetzen'
      : I.status === 'error' ? I.error
      : I.status === 'offline' ? 'Offline, wird nachgeholt'
      : I.status === 'wait' ? 'Wartet auf WLAN'
      : I.failed && I.failed.length ? `Gesichert · ${I.failed.length} mit Problem` : I.mode === 'manual' ? 'Manuell · ' + (I.lastRun ? 'zuletzt ' + fmtDate(I.lastRun) : 'noch nie gesichert') : (I.lastRun ? (I.mode === 'change' ? 'Alles gesichert · ' : 'Gesichert · ') + fmtDate(I.lastRun) : 'Verbunden · ' + (I.email || ''));
    $('#driveIco').innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 3h7l6 10.5-3.5 6h-12L2.5 13.5zM8.5 3l6.5 10.5h6.5M15.5 3L9 13.5 6 19.5M2.5 13.5H15l3 6"/></svg>`;
  }
  async function driveDialog() {
    if (!GD) return;
    const I = GD.info();
    if (I.enabled && I.status === 'auth' && !I.desktop) {
      try { await GD.resume(); toast('Google Drive: weiter geht’s'); } catch (e) { toast(e.message || String(e)); }
      return;
    }
    const st = { wait: 'Wartet auf WLAN', ok: I.mode === 'change' ? 'Alles gesichert' : 'Gesichert', idle: 'Bereit', running: 'Sichert gerade …', auth: 'Anmeldung abgelaufen', error: 'Fehler: ' + I.error, offline: 'Offline, wird nachgeholt' }[I.status] || '';
    let html = `<h2>Backup in Google Drive</h2><p class="lead">Wie bei GoodNotes: Jedes Dokument liegt automatisch als PDF mit allen Markierungen in deinem Drive, in derselben Ordnerstruktur wie hier. Änderungen, Umbenennen und Verschieben werden nachgezogen.</p>`;
    if (!I.configured) {
      html += `<p class="note">Für Google Drive braucht die Werkbank eine eigene Google-Cloud-Anmeldung (kostenlos). Die Einrichtung steht im README unter <b>Google Drive</b>; danach die Client-IDs in <code>js/config.js</code> eintragen.</p><div class="acts"><button class="btn primary" data-x="0">OK</button></div>`;
    } else if (!I.enabled) {
      html += `<div class="account"><span class="avatar" style="background:#fff;box-shadow:inset 0 0 0 1px var(--line)">${$('#driveIco').innerHTML.replace('class="ico"', 'class="ico" style="color:#1f9d55;width:22px;height:22px"')}</span><div><b>Ordner „PDF Werkbank“</b><div class="note">Die Werkbank sieht nur Dateien, die sie selbst angelegt hat.${I.desktop ? '' : ' Im Browser gilt die Anmeldung je eine Stunde, danach ein Tipp auf „Fortsetzen“.'}</div></div></div>
        <p class="err" id="gdErr"></p><div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="go">Mit Google verbinden</button></div>`;
    } else {
      html += `<div class="account"><span class="avatar">${esc((I.email || 'G')[0].toUpperCase())}</span><div style="flex:1;min-width:0"><b>${esc(I.email || 'Google-Konto')}</b><div class="note">${esc(st)}${I.lastRun ? ' · zuletzt ' + fmtDate(I.lastRun) : ''}</div></div></div>
        <p class="note">Ziel: <b>Meine Ablage › ${esc(I.root)}</b>${I.mode === 'manual' ? ' · nur manuell' : I.next && I.next > Date.now() + 60000 ? ' · nächste Sicherung ' + fmtDate(I.next) : ''}</p>
        ${driveOptsHtml(I)}
        ${I.failed && I.failed.length ? `<p class="note" style="color:var(--warn)">Nicht (vollständig) gesichert: ${I.failed.map(esc).join(', ')}. Meist ist die PDF mit einem Passwort geschützt; dann liegt das Original ohne Markierungen in Drive.</p>` : ''}
        <div class="acts" style="justify-content:space-between;flex-wrap:wrap"><button class="btn" data-x="off">Trennen</button><span style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="${GD.folderUrl()}" target="_blank" rel="noopener">${ico('open')}In Drive öffnen</a>${I.status === 'auth' ? `<button class="btn primary" data-x="resume">Fortsetzen</button>` : `<button class="btn primary" data-x="now">${ico('refresh')}Jetzt sichern</button>`}</span></div>`;
    }
    await dialog(html, {
      wide: I.enabled,
      onOpen: (d, close) => (d.addEventListener('change', e => { if (e.target.closest('.gdopts')) { saveDriveOpts(d); if (e.target.name === 'gdmode') toast('Backup: ' + I.modes[e.target.value]); } }), d.addEventListener('click', async e => {
        if (e.target.closest('.gdopts')) return;
        const b = e.target.closest('[data-x]'); if (!b) return;
        const k = b.dataset.x;
        if (k === 'go') {
          b.disabled = true; b.textContent = I.desktop ? 'Im Browser anmelden …' : 'Anmelden …';
          try { await GD.connect(); close(); toast('Google Drive verbunden · Backup läuft'); }
          catch (x) { d.querySelector('#gdErr').textContent = x.message || String(x); b.disabled = false; b.textContent = 'Mit Google verbinden'; }
        } else if (k === 'now') { GD.run(true); close(); toast('Backup gestartet'); }
        else if (k === 'resume') { try { await GD.resume(); close(); } catch (x) { toast(x.message || String(x)); } }
        else if (k === 'off') { if (await confirmDlg('Google Drive trennen?', 'Das automatische Backup endet. Die PDFs bleiben in deinem Drive.', 'Trennen')) { await GD.disconnect(); close(); } }
        else close();
      })),
    });
  }

  /* Einstellungen fürs Drive-Backup: wann gesichert wird und welche Ordner ausgenommen sind */
  function driveOptsHtml(I) {
    const rows = [];
    const walk = (pid, lvl) => folders().filter(f => (f.parent || null) === pid && alive(f)).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })).forEach(f => {
      rows.push(`<label class="xrow" style="--lvl:${lvl}"><input type="checkbox" name="ex" value="${f.id}" ${I.exclude.includes(f.id) ? 'checked' : ''}><span class="ficon" style="--fc:${f.color}">${ico(f.icon || 'folder')}</span><span>${esc(f.name)}</span></label>`);
      walk(f.id, lvl + 1);
    });
    walk(null, 0);
    return `<div class="gdopts">
      <label class="fld"><span>Automatisch sichern</span><select class="field" name="gdmode">${Object.entries(I.modes).map(([k, v]) => `<option value="${k}" ${k === I.mode ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      ${navigator.connection ? `<label class="chkrow"><input type="checkbox" name="gdcell" ${I.noCellular ? 'checked' : ''}> Nicht über mobile Daten sichern</label>` : ''}
      ${rows.length ? `<details ${I.exclude.length ? 'open' : ''}><summary>Ordner vom Backup ausnehmen${I.exclude.length ? ` (${I.exclude.length})` : ''}</summary><div class="xlist">${rows.join('')}</div><p class="note">Unterordner sind mit ausgenommen. Bereits gesicherte PDFs bleiben in Drive.</p></details>` : ''}
    </div>`;
  }
  function saveDriveOpts(d) {
    const sel = d.querySelector('[name=gdmode]'); if (!sel) return;
    const cell = d.querySelector('[name=gdcell]');
    GD.setOptions({ mode: sel.value, exclude: $$('[name=ex]:checked', d).map(x => x.value), noCellular: cell ? cell.checked : undefined });
  }

  /* ---------- Cloud-Dienste: Dropbox, iCloud Drive, WebDAV, Ordner (cloud.js) und Google Drive ---------- */
  const CL = window.WBCloud || null;
  const cloudIco = (id, col, sz = 22) => CL ? CL.icon(id, col).replace('width="20" height="20"', `width="${sz}" height="${sz}"`) : '';
  function cloudSummary() {
    const on = [];
    let s = 'ok', sub = '';
    if (GD) { const I = GD.info(); if (I.enabled) { on.push('Google Drive'); if (I.status === 'auth') s = 'auth'; else if (I.status === 'error') s = 'error'; else if (I.status === 'running') s = s === 'ok' ? 'running' : s; } }
    if (CL) for (const I of CL.infoAll()) if (I.enabled) { on.push(I.short); if (I.status === 'auth' && s !== 'error') s = 'auth'; else if (I.status === 'error') s = 'error'; else if (I.status === 'running' && s === 'ok') s = 'running'; }
    if (!on.length) return { s: 'off', title: 'Cloud-Dienste', sub: 'Dropbox, iCloud, Nextcloud, Google Drive …' };
    sub = s === 'auth' ? 'Anmeldung nötig · tippen' : s === 'error' ? 'Problem beim Sichern' : s === 'running' ? 'Sichert …' : on.join(', ');
    return { s: s === 'ok' ? 'ok' : s, title: on.length === 1 ? on[0] : 'Cloud-Dienste', sub };
  }
  function renderCloud() {
    const b = $('#driveBtn'); if (!b) return;
    const S = cloudSummary();
    b.dataset.s = S.s; $('#driveTitle').textContent = S.title; $('#driveSub').textContent = S.sub;
    $('#driveIco').innerHTML = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 19a4.5 4.5 0 0 1-.9-8.9A6 6 0 0 1 17.3 8.6 5.2 5.2 0 0 1 17.5 19z"/></svg>`;
  }
  const clStatus = I => !I.enabled ? (I.configured ? 'Nicht verbunden' : I.folder ? 'In diesem Browser nicht möglich' : 'Noch nicht eingerichtet')
    : I.status === 'auth' ? (I.folder ? 'Zugriff bestätigen' : 'Anmeldung abgelaufen') : I.status === 'error' ? 'Fehler: ' + I.error : I.status === 'running' ? 'Sichert …' : I.status === 'offline' ? 'Offline, wird nachgeholt'
    : !I.backup ? 'Verbunden · nur Öffnen und Speichern' : I.lastRun ? 'Gesichert · ' + fmtDate(I.lastRun) : 'Verbunden';
  /* Übersicht aller Dienste */
  async function cloudHub() {
    const rows = [];
    if (GD) { const I = GD.info(); rows.push({ id: 'google', name: 'Google Drive', col: '#1f9d55', sub: I.enabled ? (I.email || 'verbunden') + ' · ' + (I.status === 'auth' ? 'Anmeldung abgelaufen' : I.lastRun ? 'gesichert ' + fmtDate(I.lastRun) : 'bereit') : I.configured ? 'Nicht verbunden' : 'Noch nicht eingerichtet', on: I.enabled }); }
    if (CL) for (const I of CL.infoAll()) rows.push({ id: I.id, name: I.label, col: I.color, sub: (I.enabled && I.account ? I.account + ' · ' : '') + clStatus(I), on: I.enabled });
    await dialog(`<h2>Cloud-Dienste</h2><p class="lead">Die Bibliothek wird automatisch als PDFs in deine Cloud gesichert – mit allen Markierungen, in derselben Ordnerstruktur. Außerdem kannst du PDFs direkt aus der Cloud öffnen und dorthin speichern.</p>
      <div class="cllist">${rows.map(r => `<button class="clrow" data-cl="${r.id}"><span class="clico">${cloudIco(r.id, r.col)}</span><span class="t"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span><span class="clbadge${r.on ? ' on' : ''}">${r.on ? 'An' : 'Verbinden'}</span></button>`).join('')}</div>
      <p class="note">Apple iCloud bietet keine Schnittstelle für fremde Apps. Die Werkbank sichert deshalb in den <b>iCloud-Drive-Ordner</b> deines Macs bzw. PCs (Desktop-App oder Chrome/Edge); iCloud lädt die Dateien von dort hoch. Auf iPhone und iPad: ⋯ › <i>Teilen</i> › <i>In Dateien sichern</i>.</p>
      <div class="acts">${CL && CL.anyEnabled() ? `<button class="btn" data-x="import">${ico('upload')}Aus der Cloud importieren …</button>` : ''}<button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true,
      onOpen: (d, close) => d.addEventListener('click', e => {
        const r = e.target.closest('[data-cl]');
        if (r) { close(); if (r.dataset.cl === 'google') driveDialog(); else cloudDialog(r.dataset.cl); return; }
        const x = e.target.closest('[data-x]'); if (!x) return;
        close(); if (x.dataset.x === 'import') cloudImport();
      }),
    });
  }
  function backupOptsHtml(I) {
    const rows = [];
    const walk = (pid, lvl) => folders().filter(f => (f.parent || null) === pid && alive(f)).sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true })).forEach(f => {
      rows.push(`<label class="xrow" style="--lvl:${lvl}"><input type="checkbox" name="ex" value="${f.id}" ${I.exclude.includes(f.id) ? 'checked' : ''}><span class="ficon" style="--fc:${f.color}">${ico(f.icon || 'folder')}</span><span>${esc(f.name)}</span></label>`);
      walk(f.id, lvl + 1);
    });
    walk(null, 0);
    return `<div class="clopts">
      <label class="chkrow"><input type="checkbox" name="clbackup" ${I.backup ? 'checked' : ''}> Bibliothek automatisch hierher sichern</label>
      <div class="clmore" ${I.backup ? '' : 'hidden'}>
      <label class="fld"><span>Wann sichern</span><select class="field" name="clmode">${Object.entries(I.modes).map(([k, v]) => `<option value="${k}" ${k === I.mode ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>
      ${rows.length ? `<details ${I.exclude.length ? 'open' : ''}><summary>Ordner ausnehmen${I.exclude.length ? ` (${I.exclude.length})` : ''}</summary><div class="xlist">${rows.join('')}</div></details>` : ''}
      </div></div>`;
  }
  /* ein Dienst: verbinden, Optionen, trennen */
  async function cloudDialog(id) {
    if (!CL) return;
    const I = CL.info(id), P = CL.providers[id];
    const head = `<div class="account"><span class="avatar" style="background:#fff;box-shadow:inset 0 0 0 1px var(--line)">${cloudIco(id, I.color)}</span><div style="flex:1;min-width:0"><b>${esc(I.label)}</b><div class="note">${esc(I.enabled && I.account ? I.account + ' · ' : '')}${esc(clStatus(I))}</div></div></div>`;
    let html = `<h2>${esc(I.label)}</h2>`, wide = false;
    const presets = id === 'icloud' || id === 'folder' ? await CL.presets() : [];
    if (!I.enabled && !I.configured) {
      html += head + (I.folder
        ? `<p class="note">Dieser Browser kann keine Ordner verbinden. Das geht in der <b>Desktop-App</b> sowie in <b>Chrome</b> und <b>Edge</b> am Computer. Auf iPhone und iPad sicherst du einzelne PDFs über ⋯ › <i>Teilen</i> › <i>In Dateien sichern</i> in iCloud Drive.</p>`
        : `<p class="note">Für ${esc(I.label)} braucht die Werkbank eine eigene App-Registrierung (kostenlos, einmalig). Die Anleitung steht im README unter <b>Cloud-Dienste einrichten</b>; danach <code>dropboxAppKey</code> in <code>js/config.js</code> eintragen.</p>`)
        + `<div class="acts"><button class="btn primary" data-x="0">OK</button></div>`;
    } else if (!I.enabled) {
      html += head;
      if (P.oauth) html += `<p class="note">Funktioniert mit jedem Dropbox-Konto, auch kostenlos. Die Werkbank legt ihre Sicherungen im Ordner <b>„PDF Werkbank“</b> an und kann PDFs aus deiner ${esc(I.short)} öffnen.${I.desktop ? ' Die Anmeldung öffnet sich im Browser.' : ''}</p>
        <p class="err" id="clErr"></p><div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="go">Mit Dropbox verbinden</button></div>`;
      else if (id === 'webdav') {
        wide = true;
        html += `<p class="note">Für Nextcloud, ownCloud, MagentaCLOUD, GMX, WEB.DE, pCloud, Strato HiDrive oder ein NAS. Bei Nextcloud am besten ein <b>App-Passwort</b> verwenden (Einstellungen › Sicherheit).${I.desktop ? '' : ' Im Browser klappt das nur, wenn der Server CORS erlaubt; in der Desktop-App immer.'}</p>
          <form id="davF"><label class="fld"><span>Anbieter</span><select class="field" name="pre">${CL.DAV_PRESETS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
          <label class="fld"><span>WebDAV-Adresse</span><input class="field" name="url" value="${esc(CL.DAV_PRESETS[0][2])}" required></label>
          <label class="fld"><span>Benutzername</span><input class="field" name="user" autocomplete="username" required></label>
          <label class="fld"><span>Passwort</span><input class="field" name="pass" type="password" autocomplete="current-password" required></label>
          <p class="err" id="clErr"></p><div class="acts"><button type="button" class="btn" data-x="0">Abbrechen</button><button class="btn primary">Verbinden</button></div></form>`;
      } else {
        const hasIc = presets.find(p => p.id === 'icloud');
        html += id === 'icloud'
          ? `<p class="note">${I.desktop ? (hasIc ? `Gefunden: <code>${esc(hasIc.path)}</code>. Die Werkbank legt dort den Ordner „PDF Werkbank“ an, iCloud lädt die PDFs hoch und zeigt sie auf iPhone, iPad und Mac in der App <i>Dateien</i>.` : 'iCloud Drive wurde auf diesem Computer nicht gefunden. Unter Windows zuerst die App „iCloud für Windows“ installieren, oder unten den iCloud-Drive-Ordner selbst wählen.') : 'Wähle im nächsten Fenster deinen <b>iCloud-Drive</b>-Ordner (am Mac in der Seitenleiste, unter Windows „iCloud Drive“ im Explorer). iCloud lädt die PDFs von dort hoch. Der Browser fragt bei jedem Start einmal nach, ob die Werkbank den Ordner weiter benutzen darf.'}</p>`
          : `<p class="note">Sichert die Bibliothek in einen Ordner deiner Wahl, z. B. einen synchronisierten OneDrive-, Dropbox- oder Google-Drive-Ordner, einen USB-Stick oder ein Netzlaufwerk.</p>${presets.length ? `<div class="cllist">${presets.map(p => `<button class="clrow" data-pre="${esc(p.path)}"><span class="clico">${cloudIco(p.id === 'icloud' ? 'icloud' : 'folder', p.id === 'icloud' ? '#3693f3' : '#6b7280')}</span><span class="t"><b>${esc(p.label)}</b><small>${esc(p.path)}</small></span></button>`).join('')}</div>` : ''}`;
        html += `<p class="err" id="clErr"></p><div class="acts"><button class="btn" data-x="0">Abbrechen</button>${id === 'icloud' && hasIc ? `<button class="btn" data-x="pick">Anderen Ordner …</button><button class="btn primary" data-pre="${esc(hasIc.path)}">iCloud Drive verbinden</button>` : `<button class="btn primary" data-x="pick">Ordner wählen …</button>`}</div>`;
      }
    } else {
      wide = true;
      html += head + (I.folder ? `<p class="note">Ziel: <b>${esc(I.path)}</b> › PDF Werkbank</p>` : `<p class="note">Ziel: <b>${esc(I.short)}</b> › PDF Werkbank</p>`) + backupOptsHtml(I)
        + `<p class="err" id="clErr"></p><div class="acts" style="justify-content:space-between;flex-wrap:wrap"><button class="btn" data-x="off">Trennen</button><span style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-x="import">${ico('upload')}Importieren …</button>${P.webUrl && P.webUrl() ? `<a class="btn" href="${P.webUrl()}" target="_blank" rel="noopener">${ico('open')}Öffnen</a>` : ''}${I.status === 'auth' ? `<button class="btn primary" data-x="resume">${I.folder ? 'Zugriff erlauben' : 'Neu anmelden'}</button>` : I.backup ? `<button class="btn primary" data-x="now">${ico('refresh')}Jetzt sichern</button>` : ''}</span></div>`;
    }
    await dialog(html, {
      wide,
      onOpen: (d, close) => {
        const err = m => { const e = d.querySelector('#clErr'); if (e) e.textContent = m; };
        const pre = d.querySelector('[name=pre]');
        if (pre) pre.onchange = () => { const p = CL.DAV_PRESETS.find(x => x[0] === pre.value); d.querySelector('[name=url]').value = p[2]; d.querySelector('[name=url]').focus(); };
        const f = d.querySelector('#davF');
        if (f) f.onsubmit = async e => {
          e.preventDefault(); const fd = new FormData(f), b = f.querySelector('.primary'); b.disabled = true; b.textContent = 'Prüfe …'; err('');
          try { await CL.connect('webdav', { url: fd.get('url'), user: fd.get('user'), pass: fd.get('pass') }); close(); toast('WebDAV verbunden · Backup läuft'); }
          catch (x) { err(x.message || String(x)); b.disabled = false; b.textContent = 'Verbinden'; }
        };
        d.addEventListener('change', e => {
          if (!e.target.closest('.clopts')) return;
          const bk = d.querySelector('[name=clbackup]');
          d.querySelector('.clmore').hidden = !bk.checked;
          CL.setOptions(id, { backup: bk.checked, mode: d.querySelector('[name=clmode]').value, exclude: $$('[name=ex]:checked', d).map(x => x.value) });
        });
        d.addEventListener('click', async e => {
          if (e.target.closest('.clopts')) return;
          const pr = e.target.closest('[data-pre]');
          if (pr) { try { if (await CL.connect(id, { preset: pr.dataset.pre })) { close(); toast(I.label + ' verbunden · Backup läuft'); } } catch (x) { err(x.message || String(x)); } return; }
          const b = e.target.closest('[data-x]'); if (!b) return;
          const k = b.dataset.x;
          if (k === 'go') { b.disabled = true; b.textContent = 'Anmelden …'; try { await CL.connect(id); close(); toast(I.label + ' verbunden · Backup läuft'); } catch (x) { err(x.message || String(x)); b.disabled = false; b.textContent = 'Erneut versuchen'; } }
          else if (k === 'pick') { try { if (await CL.connect(id)) { close(); toast(I.label + ' verbunden · Backup läuft'); } } catch (x) { err(x.message || String(x)); } }
          else if (k === 'now') { CL.run(true); close(); toast('Backup gestartet'); }
          else if (k === 'resume') { try { await CL.resume(id); close(); toast('Weiter geht’s'); } catch (x) { err(x.message || String(x)); } }
          else if (k === 'import') { close(); cloudImport(id); }
          else if (k === 'off') { if (await confirmDlg(I.label + ' trennen?', 'Das automatische Backup endet. Bereits gesicherte PDFs bleiben dort.', 'Trennen')) { await CL.disconnect(id); close(); toast(I.label + ' getrennt'); } }
          else close();
        });
      },
    });
  }
  /* PDFs aus der Cloud in die Bibliothek holen */
  async function cloudImport(provider) {
    if (!CL) return;
    const files = await CL.pick({ mode: 'open', multiple: true, provider, accept: ['pdf', 'werkbank'] });
    if (!files || !files.length) return;
    const docs = await importFiles(files.map(f => new File([f.bytes], f.name, { type: /\.werkbank$/i.test(f.name) ? 'application/octet-stream' : 'application/pdf' })));
    if (docs.length === 1) openDoc(docs[0].id);
  }
  /* PDF eines oder mehrerer Dokumente in der Cloud speichern */
  async function cloudSave(ids) {
    if (!CL) return;
    if (!CL.anyEnabled()) { cloudHub(); return; }
    const docs = ids.map(id => V.byId.get(id)).filter(i => i && i.kind === 'doc');
    if (!docs.length) return;
    if (docs.length === 1) {
      const it = docs[0];
      const r = await CL.pick({ mode: 'save', name: it.name.replace(/[\\/:*?"<>|]/g, '-') + '.pdf', ext: '.pdf', make: async () => { if (it.missing) await SY.fetchDoc(it.id); return GD.pdfOf(await ST.get(it.id)); } });
      if (r) toast(`In ${r.label} gespeichert: ${r.path.join(' › ')}`);
      return;
    }
    // mehrere: Zielordner wählen, alle hinein
    const r = await CL.pick({ mode: 'folder', hint: docs.length + ' PDFs hierher speichern' });
    if (!r) return;
    const P = CL.providers[r.provider], dir = r.path;
    busy(`Speichert 0 von ${docs.length} …`);
    let n = 0;
    try {
      for (const it of docs) {
        if (it.missing) await SY.fetchDoc(it.id);
        await P.put([...dir, it.name.replace(/[\\/:*?"<>|]/g, '-') + '.pdf'], await GD.pdfOf(await ST.get(it.id)));
        busy(`Speichert ${++n} von ${docs.length} …`);
      }
      busy(false); toast(`${n} PDFs in ${r.label} gespeichert`);
    } catch (e) { busy(false); toast('Speichern fehlgeschlagen: ' + (e.message || e)); }
  }

  /* ---------- Stapel-Werkzeuge: mehrere Dokumente zusammenführen, vergleichen, verkleinern, Texterkennung ---------- */
  const TL = window.WBTools || null;
  async function batchTools(ids, r) {
    const docs = ids.map(id => V.byId.get(id)).filter(i => i && i.kind === 'doc');
    if (!docs.length) { toast('Bitte Dokumente auswählen (keine Ordner).'); return false; }
    const n = docs.length, entries = [];
    if (n >= 2) entries.push({ k: 'merge', i: 'docs', l: `${n} Dokumente zusammenführen` });
    if (n === 2 && window.WBCompare) entries.push({ k: 'compare', i: 'search', l: 'Die beiden vergleichen' });
    if (window.WBBatch) entries.push({ k: 'batch', i: 'docs', l: 'Stapelverarbeitung (OCR, PDF/A, Umbenennen …) …' });
    entries.push({ k: 'compress', i: 'download', l: n === 1 ? 'Verkleinern' : `${n} Dokumente verkleinern` });
    entries.push({ k: 'ocr', i: 'search', l: n === 1 ? 'Texterkennung (OCR)' : `Texterkennung für ${n} Dokumente` });
    const k = await showMenu(entries, r.right - 260, r.bottom + 6);
    if (!k) return false;
    // Reihenfolge wie in der Ansicht
    const order = currentItems().map(i => i.id); docs.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    const pdfOf = async it => { if (it.missing) await SY.fetchDoc(it.id); return GD.pdfOf(await ST.get(it.id)); };
    try {
      if (k === 'merge') {
        busy(`Führt ${n} Dokumente zusammen …`);
        const list = []; for (const it of docs) { list.push(await pdfOf(it)); busy(`Führt zusammen (${list.length} von ${n}) …`); }
        const doc = await importBytes(await TL.merge(list), docs[0].name + ' + ' + (n - 1) + (n === 2 ? ' weiteres' : ' weitere'), docs[0].folder || null);
        busy(false); await refresh(); toast(`Zusammengeführt: „${doc.name}“`);
        return true;
      }
      if (k === 'batch') {
        busy('Dokumente werden vorbereitet …');
        const files = []; for (const it of docs) files.push({ name: it.name + '.pdf', bytes: await pdfOf(it) });
        busy(false);
        window.WBBatch.open({ files, saveLabel: 'Als neue Dokumente speichern', onSave: saveBatch });
        return false;
      }
      if (k === 'compare') {
        busy('Vergleich wird vorbereitet …');
        const [a, b] = [...docs].sort((x, y) => (x.updatedAt || x.createdAt || 0) - (y.updatedAt || y.createdAt || 0));
        const A = await pdfOf(a), B = await pdfOf(b);
        busy(false);
        await window.WBCompare.open({ a: { name: a.name, bytes: A }, b: { name: b.name, bytes: B } });
        return false;
      }
      let level = 'medium', langs = 'deu+eng';
      if (k === 'compress') {
        const v = await choiceDlg('Verkleinern', 'Fotos und Scans werden verkleinert und neu komprimiert. Text, Schriften und Markierungen bleiben unverändert.', Object.entries(TL.LEVELS).map(([key, x]) => [key, x.label]), 'medium');
        if (!v) return false; level = v;
      } else {
        const v = await choiceDlg('Texterkennung', 'Seiten ohne Text (Scans, Fotos) werden durchsuchbar. Die Erkennung läuft auf diesem Gerät.', Object.entries(TL.LANGS), 'deu+eng');
        if (!v) return false; langs = v;
      }
      if (k === 'ocr') { ocrQueue(docs, langs); return true; } // 2.3: im Hintergrund, die Bibliothek bleibt bedienbar
      let before = 0, after = 0, words = 0, changed = 0, i = 0;
      for (const it of docs) {
        i++;
        busy(`${k === 'ocr' ? 'Texterkennung' : 'Verkleinern'}: ${it.name} (${i} von ${n}) …`);
        const d = await ST.loadDoc(it.id);
        let stateJson = d.state ? JSON.stringify(d.state) : null, any = false;
        const sources = [];
        for (const src of d.sources) {
          let nb = null;
          if (k === 'compress') { const x = await TL.compress(src.bytes, { level }); before += x.before; if (x.after < x.before * 0.97) { nb = x.bytes; after += x.after; } else after += x.before; }
          else { const x = await TL.ocr(src.bytes, { langs, mode: 'auto' }); if (x.bytes) { nb = x.bytes; words += x.words; } }
          if (nb) {
            const sid = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
            if (stateJson) stateJson = stateJson.split('"' + src.id + '"').join('"' + sid + '"');
            sources.push({ id: sid, name: src.name, bytes: nb }); any = true;
          } else sources.push(src);
        }
        if (any) {
          changed++;
          const state = stateJson ? JSON.parse(stateJson) : { v: 1, srcIds: sources.map(x => x.id) };
          if (!stateJson) state.srcIds = sources.map(x => x.id);
          await ST.saveDoc(it.id, { state: stateJson ? state : null, sources, pages: it.pages });
        }
      }
      busy(false); await refresh();
      if (k === 'compress') toast(changed ? `${changed} ${changed === 1 ? 'Dokument' : 'Dokumente'} verkleinert: ${TL.fmtMB(before)} → ${TL.fmtMB(after)}` : 'Schon gut komprimiert – nichts zu verkleinern.');
      else toast(changed ? `${words} Wörter in ${changed} ${changed === 1 ? 'Dokument' : 'Dokumenten'} erkannt` : 'Alle Seiten haben schon Text.');
      return true;
    } catch (e) { console.error(e); busy(false); toast('Fehlgeschlagen: ' + (e.message || e)); return false; }
  }
  /* kleine Auswahl als Dialog */
  function choiceDlg(title, text, opts, def) {
    return new Promise(res => {
      let val = null;
      dialog(`<h2>${esc(title)}</h2><p class="lead">${esc(text)}</p><div class="cllist">${opts.map(([k, l]) => `<label class="chkrow"><input type="radio" name="cho" value="${esc(k)}" ${k === def ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div><div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="ok">Starten</button></div>`, {
        onOpen: (d, close) => d.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (!b) return; if (b.dataset.x === 'ok') val = d.querySelector('[name=cho]:checked').value; close(); }),
      }).then(() => res(val));
    });
  }

  /* Texterkennung im Hintergrund (2.3): Warteschlange mit Fortschritt unten rechts, abbrechbar */
  const OCRQ = { list: [], running: false, stop: false, words: 0, done: 0, el: null };
  function ocrChip(txt, pct) {
    if (!OCRQ.el) { OCRQ.el = document.createElement('div'); OCRQ.el.className = 'ocrchip'; OCRQ.el.setAttribute('role', 'status'); document.body.appendChild(OCRQ.el); OCRQ.el.addEventListener('click', e => { if (e.target.closest('[data-stop]')) { OCRQ.stop = true; OCRQ.list.length = 0; } }); }
    OCRQ.el.innerHTML = `${ico('search')}<span>${esc(txt)}</span>${pct != null ? `<i><b style="width:${Math.round(pct)}%"></b></i>` : ''}<button class="ibtn sm" data-stop title="Abbrechen" aria-label="Texterkennung abbrechen">✕</button>`;
  }
  function ocrQueue(docs, langs = lsGet('pdfwb.ocr.langs') || 'deu+eng') {
    const TL = window.WBTools; if (!TL || !TL.ocr) return;
    for (const d of docs) if (!OCRQ.list.some(x => x.it.id === d.id)) OCRQ.list.push({ it: d, langs });
    if (!OCRQ.running) ocrRun();
  }
  async function ocrRun() {
    const TL = window.WBTools; OCRQ.running = true; OCRQ.stop = false;
    while (OCRQ.list.length && !OCRQ.stop) {
      const { it, langs } = OCRQ.list.shift(), left = OCRQ.list.length;
      ocrChip(`Texterkennung: ${it.name}${left ? ` (+${left})` : ''}`, 0);
      try {
        const d = await ST.loadDoc(it.id); let stateJson = d.state ? JSON.stringify(d.state) : null, any = false; const sources = [];
        for (const src of d.sources) {
          if (OCRQ.stop) break;
          const x = await TL.ocr(src.bytes, { langs, mode: 'auto', onProgress: (a, n, m) => ocrChip(`Texterkennung: ${it.name} – ${m || ''}`, n ? a / n * 100 : null) });
          if (x.bytes) { const sid = 's' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); if (stateJson) stateJson = stateJson.split('"' + src.id + '"').join('"' + sid + '"'); sources.push({ id: sid, name: src.name, bytes: x.bytes }); any = true; OCRQ.words += x.words || 0; }
          else sources.push(src);
        }
        if (any && !OCRQ.stop) { const state = stateJson ? JSON.parse(stateJson) : { v: 1, srcIds: sources.map(x => x.id) }; await ST.saveDoc(it.id, { state: stateJson ? state : null, sources, pages: it.pages }); OCRQ.done++; }
      } catch (e) { console.warn('OCR', it.name, e); }
      await new Promise(r => setTimeout(r, 50));
    }
    OCRQ.running = false;
    if (OCRQ.el) { OCRQ.el.remove(); OCRQ.el = null; }
    if (OCRQ.done) { toast(OCRQ.stop ? 'Texterkennung abgebrochen' : `Durchsuchbar: ${OCRQ.done} ${OCRQ.done === 1 ? 'Dokument' : 'Dokumente'}, ${OCRQ.words} Wörter erkannt`); await refresh(); }
    else if (OCRQ.stop) toast('Texterkennung abgebrochen');
    OCRQ.done = 0; OCRQ.words = 0;
  }
  /* ---------- Lernen und Aufgaben über alle Dokumente (ab 1.8) ---------- */
  async function studyScan() {
    const docs = V.items.filter(i => i.kind === 'doc' && alive(i) && !i.missing), now = Date.now(), out = { cards: [], tasks: [] };
    for (const d of docs) {
      let st = null; try { st = await ST.getBlob('state:' + d.id); } catch (e) { continue; }
      if (!st) continue;
      const due = (st.cards || []).filter(c => (c.due || 0) <= now).length;
      if ((st.cards || []).length) out.cards.push({ doc: d, due, total: st.cards.length });
      for (const t of window.WBTasks.fromState(st)) if (!t.done) out.tasks.push({ ...t, doc: d });
    }
    out.tasks.sort((a, b) => (a.due == null) - (b.due == null) || (a.due || 0) - (b.due || 0));
    return out;
  }
  async function updateDue() {
    if (!window.WBTasks) return;
    try {
      const r = await studyScan(), T = window.WBTasks;
      const n = r.cards.reduce((s, c) => s + c.due, 0) + r.tasks.filter(t => t.due != null && ['late', 'today'].includes(T.urgency(t.due))).length;
      if (n !== V.dueN) { V.dueN = n; renderNav(); }
      T.remind(r.tasks, () => learnDialog());
    } catch (e) { /* egal */ }
  }
  async function learnDialog() {
    const r = await studyScan(), T = window.WBTasks;
    const cards = r.cards.filter(c => c.total).sort((a, b) => b.due - a.due);
    await dialog(`<h2>Lernen und Aufgaben</h2>
      ${window.WBStats ? `<h3 class="lh">Lernstatistik</h3>${window.WBStats.html()}` : ''}
      <h3 class="lh">Lernkarten</h3>${cards.length ? `<div class="cllist">${cards.map(c => `<button class="clrow" data-study="${c.doc.id}"><span class="t"><b>${esc(c.doc.name)}</b><small>${c.due ? `${c.due} fällig` : 'nichts fällig'} · ${c.total} Karten</small></span><span class="clbadge${c.due ? '' : ' on'}">${c.due ? 'Lernen' : 'Fertig'}</span></button>`).join('')}</div>` : '<p class="note">Noch keine Lernkarten. Im Dokument Text markieren, dann in der Seitenleiste unter „Lernkarten“ auf „Aus Markierungen“ tippen.</p>'}
      <h3 class="lh">Offene Aufgaben</h3>${r.tasks.length ? `<div class="tlist">${r.tasks.slice(0, 80).map(t => `<button class="tline" data-task="${t.doc.id}" data-page="${t.page}"><span class="u-${T.urgency(t.due)}">${t.due != null ? esc(T.fmtDue(t.due)) : '–'}</span><span><b>${esc(t.text)}</b><small>${esc(t.doc.name)} · S. ${t.page}</small></span></button>`).join('')}</div>` : '<p class="note">Keine offenen Aufgaben. Aufgaben entstehen aus Kommentaren wie „[ ] Übungsblatt bis Freitag“.</p>'}
      <div class="acts">${window.WBCite ? `<button class="btn" data-x="bib">Literaturliste …</button>` : ''}${r.tasks.some(t => t.due != null) ? `<button class="btn" data-x="ics">${ico('download')}In den Kalender (.ics)</button>` : ''}${'Notification' in window && Notification.permission !== 'granted' ? `<button class="btn" data-x="bell">Erinnerungen einschalten</button>` : ''}<button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true,
      onOpen: (d, close) => d.addEventListener('click', async e => {
        const s = e.target.closest('[data-study]'); if (s) { close(); ST.markOpened(s.dataset.study); location.href = 'index.html?doc=' + encodeURIComponent(s.dataset.study) + '&study=1'; return; }
        const t = e.target.closest('[data-task]'); if (t) { close(); openAt(t.dataset.task, +t.dataset.page); return; }
        const x = e.target.closest('[data-x]'); if (!x) return;
        if (x.dataset.x === 'bib') { close(); bibDialog(); return; }
        if (x.dataset.x === 'ics') { const blob = T.ics(r.tasks.map(t => ({ ...t, doc: t.doc.name })), 'PDF Werkbank'); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'PDF Werkbank – Aufgaben.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Kalenderdatei gespeichert'); }
        else if (x.dataset.x === 'bell') { const p = await Notification.requestPermission(); toast(p === 'granted' ? 'Erinnerungen an: fällige Aufgaben werden einmal am Tag gemeldet' : 'Nicht erlaubt'); if (p === 'granted') { x.remove(); try { localStorage.removeItem('pdfwb.tasks.reminded'); } catch (er) { /* egal */ } updateDue(); } }
        else close();
      }),
    });
  }

  /* ---------- 1.9: Literaturliste aus allen Dokumenten mit Quellenangabe ---------- */
  async function bibDialog() {
    const C = window.WBCite; if (!C) return;
    const docs = V.items.filter(i => i.kind === 'doc' && alive(i) && !i.missing), refs = [];
    for (const d of docs) { let st = null; try { st = await ST.getBlob('state:' + d.id); } catch (e) { continue; } if (st && st.cite && st.cite.ref && st.cite.ref.title) refs.push({ doc: d, ref: st.cite.ref }); }
    let style = (() => { try { return localStorage.getItem('pdfwb.citestyle') || 'apa'; } catch (e) { return 'apa'; } })();
    const sel = new Set(refs.map(r => r.doc.id));
    const chosen = () => refs.filter(r => sel.has(r.doc.id)).map(r => r.ref);
    const dl = (text, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    await dialog(`<h2>Literaturliste</h2>${refs.length ? `<p class="note">Alle Dokumente, für die du eine Quellenangabe hinterlegt hast (im Dokument: ⋯ › Werkzeuge › Zitieren).</p>
      <label class="fld"><span>Zitierstil</span><select class="field" id="bibStyle">${Object.entries(C.STYLES).map(([k, v]) => `<option value="${k}" ${k === style ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="tlist" style="max-height:200px">${refs.map(r => `<label class="tline" style="cursor:pointer"><input type="checkbox" data-bib="${r.doc.id}" checked><span><b>${esc(r.ref.title)}</b><small>${esc(C.authorsText(r.ref.authors))} ${esc(r.ref.year || '')}</small></span></label>`).join('')}</div>
      <div class="bibprev" id="bibPrev"></div>` : '<p class="note">Noch keine Quellenangaben. Öffne ein Skript oder Buch und wähle ⋯ › Werkzeuge › Zitieren und Quellenangabe. DOI oder ISBN werden automatisch nachgeschlagen.</p>'}
      <div class="acts">${refs.length ? `<button class="btn" data-x="copy">Kopieren</button><button class="btn" data-x="bibtex">BibTeX</button><button class="btn" data-x="ris">Zotero / Citavi</button>` : ''}<button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true,
      onOpen: (d, close) => {
        const prev = () => { const l = C.list(chosen(), style); const p = d.querySelector('#bibPrev'); if (p) p.innerHTML = l.html || '<p class="note">Nichts ausgewählt.</p>'; };
        prev();
        d.addEventListener('change', e => { if (e.target.id === 'bibStyle') { style = e.target.value; try { localStorage.setItem('pdfwb.citestyle', style); } catch (er) { /* egal */ } } const c = e.target.closest('[data-bib]'); if (c) { if (c.checked) sel.add(c.dataset.bib); else sel.delete(c.dataset.bib); } prev(); });
        d.addEventListener('click', async e => {
          const x = e.target.closest('[data-x]'); if (!x) return;
          if (x.dataset.x === 'copy') { const l = C.list(chosen(), style); toast(await C.copy(l.text, l.html) ? 'Literaturliste kopiert (mit Formatierung für Word)' : 'Kopieren nicht möglich'); }
          else if (x.dataset.x === 'bibtex') dl(C.bibtex(chosen()), 'Literatur.bib', 'application/x-bibtex');
          else if (x.dataset.x === 'ris') dl(C.ris(chosen()), 'Literatur.ris', 'application/x-research-info-systems');
          else close();
        });
      },
    });
  }

  /* ======================= Version 2.0 ======================= */
  const dl20 = (bytes, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6000); };
  /* Bibliothek fragen (KI über alle Dokumente) */
  function askLibrary(q) {
    if (!window.WBLibChat || !window.WBSearch) return;
    window.WBSearch.indexAll();
    window.WBLibChat.open({ q, items: async () => V.items.filter(i => i.kind === 'doc' && alive(i) && !i.missing), open: (id, n) => openAt(id, n) });
  }
  /* ---------- Studium: Semester, Module, Stundenplan, Erinnerungen (2.1) ---------- */
  const UNI = window.WBUni || null;
  const fmtDT = t => new Date(t).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const fmtT = t => new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  const daysTo = t => Math.ceil((t - Date.now()) / 864e5);
  const toLocalInput = t => { if (!t) return ''; const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  /* Ordner für ein Modul (unter dem Semesterordner), bei Bedarf anlegen */
  async function uniFolder(mod) {
    if (mod.folder && alive(V.byId.get(mod.folder))) return mod.folder;
    const D = UNI.data(), sem = D.semesters.find(s => s.id === mod.sem);
    let parent = null;
    if (sem) {
      if (!sem.folder || !alive(V.byId.get(sem.folder))) { const f = await ST.createFolder({ name: sem.name, icon: 'school', color: '#3b6cf6' }); sem.folder = f.id; }
      parent = sem.folder;
    }
    const f = await ST.createFolder({ name: mod.name, parent, icon: 'book', color: mod.color || '#3b6cf6' });
    mod.folder = f.id; UNI.save(); await refresh();
    return f.id;
  }
  /* Mitschrift zur laufenden (oder gewählten) Vorlesung: Notizbuch im Modulordner, Name mit Datum */
  async function lectureNotebook(mod, ev) {
    const name = `${ev ? ev.title : mod.name} – ${new Date().toLocaleDateString('de-DE')}`;
    busy('Notizbuch wird angelegt …');
    try {
      const folder = mod ? await uniFolder(mod) : targetFolder();
      const bytes = await makeNotebook({ name, paper: 'lined', format: 'A4', land: false, pages: 6, cover: false, color: mod ? mod.color : '#3b6cf6' });
      const doc = await importBytes(bytes, name, folder);
      busy(false); await openDoc(doc.id);
    } catch (e) { busy(false); console.error(e); toast('Das Notizbuch konnte nicht erstellt werden.'); }
  }
  /* Leiste über den Dokumenten: laufende Vorlesung, im Modulordner Modulinfos */
  function uniStrip() {
    if (!UNI || V.q || V.selecting || V.view.kind !== 'folder') return '';
    const D = UNI.data();
    const inMod = V.view.id && D.modules.find(m => m.folder === V.view.id);
    if (inMod) {
      const ex = inMod.exam ? daysTo(inMod.exam) : null;
      return `<div class="unistrip" style="--mc:${inMod.color || 'var(--accent)'}">${ico('book')}<span><b>${esc(inMod.name)}</b> · ${inMod.ects || 0} ECTS${inMod.grade ? ' · Note ' + esc(String(inMod.grade)) : ''}${inMod.exam ? ` · Prüfung ${ex > 0 ? `in ${ex} ${ex === 1 ? 'Tag' : 'Tagen'}` : ex === 0 ? 'heute' : 'war'} (${fmtDT(inMod.exam)}${inMod.room ? ', ' + esc(inMod.room) : ''})` : ''}</span>${inMod.group && inMod.group.length ? `<button class="btn sm" data-uni="group" data-mod="${inMod.id}">Lerngruppe (${inMod.group.length})</button>` : ''}<button class="btn sm" data-uni="note" data-mod="${inMod.id}">Neue Mitschrift</button>${inMod.exam && ex >= 0 ? `<button class="btn sm" data-uni="count" data-mod="${inMod.id}">Klausurphase</button>` : ''}<button class="btn sm ghost" data-uni="open">Studium</button></div>`;
    }
    if (V.view.id) return '';
    { const tp = UNI.todayPlan().filter(i => i.unit || i.weak || i.exam); if (!tp.length || examSoon()) return ''; return `<div class="unistrip" style="--mc:var(--accent)">${ico('school')}<span><b>Heute lernen:</b> ${tp.slice(0, 4).map(i => esc(i.exam ? 'Prüfung ' + i.mod.name : i.weak ? 'Nochmal ' + i.weak.t : i.mod.name + ' – ' + i.unit.t)).join(' · ')}${tp.length > 4 ? ` · +${tp.length - 4}` : ''}</span><button class="btn sm ghost" data-uni="learn">Lernplan</button></div>`; }
  }
  function nowStrip() {
    if (!UNI || V.q || V.selecting || V.view.kind !== 'folder' || V.view.id) return '';
    const n = UNI.now(); if (!n) return '';
    return `<div class="unistrip now" style="--mc:${n.mod ? n.mod.color : 'var(--accent)'}">${ico('school')}<span><b>Jetzt: ${esc(n.ev.title)}</b> · ${fmtT(n.ev.at)}–${fmtT(n.ev.end)}${n.ev.room ? ' · ' + esc(n.ev.room) : ''}</span><button class="btn sm primary" data-uni="note" data-mod="${n.mod ? n.mod.id : ''}" data-ev="1">Mitschrift starten</button>${n.mod && n.mod.folder ? `<button class="btn sm ghost" data-uni="folder" data-f="${n.mod.folder}">Ordner</button>` : ''}</div>`;
  }
  function countStrip() {
    if (V.q || V.selecting || V.view.kind !== 'folder' || V.view.id) return '';
    const m = examSoon(); if (!m) return '';
    const R = UNI.rest(m.id), wk = UNI.weakOf(m.id), bits = [R.open.length ? `${R.open.length} ${R.open.length === 1 ? 'Einheit' : 'Einheiten'} offen, ${R.perDay} pro Lerntag` : R.all ? 'Stoff durch ✓' : '', wk.length ? `schwach: ${wk.slice(0, 2).map(w => esc(w.t)).join(', ')}` : ''].filter(Boolean);
    return `<div class="unistrip" style="--mc:${R.days <= 3 ? 'var(--danger)' : m.color || 'var(--accent)'}">${ico('school')}<span><b>Prüfung ${esc(m.name)} ${dLeft(R.days)}</b>${bits.length ? ' · ' + bits.join(' · ') : ''}</span><button class="btn sm primary" data-uni="count" data-mod="${m.id}">Klausurphase</button></div>`;
  }
  function bindUniStrip(c) {
    const mh = $('.morehints', c); if (mh) mh.ontoggle = () => { V.moreHints = mh.open; };
    $$('[data-uni]', c).forEach(b => b.onclick = () => {
      const k = b.dataset.uni, D = UNI ? UNI.data() : { modules: [] }, mod = D.modules.find(m => m.id === b.dataset.mod) || null;
      if (k === 'note') lectureNotebook(mod, b.dataset.ev ? (UNI.now() || {}).ev : null);
      else if (k === 'folder') go({ kind: 'folder', id: b.dataset.f });
      else if (k === 'count') countdownDialog(mod);
      else if (k === 'dun') dunningDialog();
      else if (k === 'inbox') ledgerDialog('bel');
      else if (k === 'time') ledgerDialog('time');
      else if (k === 'learn') uniDialog('learn');
      else if (k === 'tax') ledgerDialog('tax');
      else if (k === 'group' && mod) groupDialog(mod.name, mod.group || []);
      else uniDialog();
    });
  }
  /* Lerngruppe (2.2): Modulordner mit allen Skripten, Markierungen und Karten als eine Datei (.lernmodul) */
  async function shareModule(m) {
    if (!window.WBFile || !m.folder) return;
    const docs = childrenOf(m.folder).filter(it => it.kind !== 'folder');
    if (!docs.length) { toast('Im Ordner liegen noch keine Dokumente.'); return; }
    busy(`${docs.length} Dokumente werden gepackt …`);
    try {
      const files = [{ name: 'modul.json', bytes: new TextEncoder().encode(JSON.stringify({ format: 'pdfwb-lernmodul', v: 1, module: { name: m.name, ects: m.ects, exam: m.exam, room: m.room, color: m.color }, units: ((UNI.data().plans || {})[m.id] || {}).units || [], docs: docs.map(d => d.name), at: new Date().toISOString() })) }];
      for (const d of docs) { const blob = await ST.exportWerkbank(d.id); files.push({ name: 'docs/' + d.name.replace(/[\\/:*?"<>|]/g, '-') + '.werkbank', bytes: new Uint8Array(await blob.arrayBuffer()) }); }
      const zip = WBFile.zip(files), fname = m.name.replace(/[\\/:*?"<>|]/g, '-') + '.lernmodul', file = new File([zip], fname, { type: 'application/zip' });
      busy(false);
      if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: m.name, text: `Lernmodul ${m.name} für die PDF Werkbank` }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      dl20(zip, fname, 'application/zip');
      toast(`${fname} gespeichert – in die Lerngruppe schicken; dort einfach in die Bibliothek ziehen`);
    } catch (e) { busy(false); console.error(e); toast('Packen fehlgeschlagen: ' + e.message); }
  }
  /* Lerngruppe live (2.3): ein Link für alle Dokumente des Moduls; jedes Dokument wird gemeinsam bearbeitet (Freigabe-Links) */
  const b64u = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = t => JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))));
  async function liveGroup(m) {
    if (!window.WBSync || !WBSync.ready()) { toast('Für die Live-Lerngruppe bitte unten links unter „Sync“ anmelden.'); return; }
    const docs = childrenOf(m.folder).filter(it => it.kind !== 'folder');
    if (!docs.length) { toast('Im Ordner liegen noch keine Dokumente.'); return; }
    busy(`${docs.length} Dokumente werden freigegeben …`);
    try {
      const list = [];
      for (const d of docs) list.push([await WBShare.ensureShare(d, 'edit'), d.name]);
      busy(false);
      UNI.updModule(m.id, { group: list });
      const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''), link = `${base}library.html?gruppe=${b64u({ n: m.name, e: m.exam || null, d: list })}`;
      await dialog(`<h2>Lerngruppe live: ${esc(m.name)}</h2><p class="lead">Wer den Link öffnet, sieht alle ${list.length} Skripte und bearbeitet sie gemeinsam mit dir – Markierungen und Notizen erscheinen bei allen live. Neue Dokumente im Ordner: einfach erneut „Live“ tippen und den Link neu schicken.</p>
        <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div>${WBShare.qrSVG ? WBShare.qrSVG(link, 150) : ''}</div><input class="field" readonly value="${esc(link)}" style="flex:1;min-width:200px"></div>
        <div class="acts"><button class="btn" data-x="copy">Link kopieren</button>${navigator.share ? '<button class="btn" data-x="share">Teilen …</button>' : ''}<button class="btn primary" data-x="0">Fertig</button></div>`, {
        wide: true, onOpen: (dd, cl) => dd.addEventListener('click', async ev => { const x = ev.target.closest('[data-x]'); if (!x) return;
          if (x.dataset.x === 'copy') { try { await navigator.clipboard.writeText(link); x.textContent = 'Kopiert ✓'; } catch (er) { toast('Kopieren nicht möglich'); } }
          else if (x.dataset.x === 'share') { try { await navigator.share({ title: `Lerngruppe ${m.name}`, url: link }); } catch (er) { /* abgebrochen */ } }
          else cl(); }),
      });
    } catch (e) { busy(false); toast(e.message || String(e)); }
  }
  async function joinGroup(t) {
    let g; try { g = unb64u(t); } catch (e) { toast('Der Lerngruppen-Link ist unvollständig.'); return; }
    let mod = UNI && UNI.moduleForTitle(g.n);
    if (UNI && !mod) { if (!UNI.data().cur) UNI.addSemester({}); mod = UNI.addModule({ name: g.n, exam: g.e || null }); }
    if (mod) UNI.updModule(mod.id, { group: g.d });
    history.replaceState(null, '', location.pathname);
    groupDialog(g.n, g.d);
  }
  function groupDialog(name, list) {
    const href = tok => (window.WBShare && WBShare.linkOf ? WBShare.linkOf(tok) : 'index.html?share=' + tok);
    dialog(`<h2>Lerngruppe: ${esc(name)}</h2><p class="lead">${list.length} gemeinsame Dokumente. Änderungen sehen alle live.</p>
      <div class="glist">${list.map(([tok, n]) => `<a class="gitem" href="${esc(href(tok))}">${ico('book')}<span>${esc(n)}</span><b>Öffnen</b></a>`).join('')}</div>
      <div class="acts"><button class="btn primary" data-x="0">Fertig</button></div>`, { wide: true, onOpen: (dd, cl) => dd.querySelector('[data-x]').onclick = () => cl() });
  }
  async function importModule(f) {
    const ent = [...(await WBFile.unzip(new Uint8Array(await f.arrayBuffer()))).entries()].map(([name, bytes]) => ({ name, bytes })), get = n => ent.find(e => e.name === n);
    const meta = JSON.parse(new TextDecoder().decode(get('modul.json').bytes));
    if (meta.format !== 'pdfwb-lernmodul') throw new Error('Kein Lernmodul der PDF Werkbank.');
    let mod = UNI && UNI.moduleForTitle(meta.module.name);
    if (UNI && !mod) { if (!UNI.data().cur) UNI.addSemester({}); mod = UNI.addModule({ name: meta.module.name, ects: meta.module.ects, exam: meta.module.exam, room: meta.module.room, color: meta.module.color }); }
    const folder = mod ? await uniFolder(mod) : (await ST.createFolder({ name: meta.module.name, icon: 'book' })).id;
    if (mod && meta.units && meta.units.length && !UNI.progress(mod.id).all) UNI.setUnits(mod.id, meta.units.map(u => u.t));
    const docs = ent.filter(e => /^docs\/.+\.werkbank$/.test(e.name)).map(e => new File([e.bytes], e.name.slice(5), { type: 'application/octet-stream' }));
    await importFiles(docs, folder);
    toast(`Lernmodul „${meta.module.name}“: ${docs.length} Dokumente übernommen`);
    go({ kind: 'folder', id: folder });
  }
  async function uniDialog(tab = 'mods') {
    if (!UNI) return;
    let wk = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; })();
    let titles = null;
    await dialog(`<h2>Studium</h2>
      <div class="stabs2" role="tablist">${[['mods', 'Module und Noten'], ['learn', 'Lernplan'], ['plan', 'Stundenplan'], ['rem', 'Erinnerungen']].map(([k, l]) => `<button type="button" role="tab" data-t="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div>
      <div data-p="mods"></div><div data-p="learn" hidden></div><div data-p="plan" hidden></div><div data-p="rem" hidden></div>
      <div class="acts"><button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true,
      onOpen: (d, close) => {
        d.classList.add('xwide');
        const P = k => d.querySelector(`[data-p="${k}"]`);
        const show = t => { tab = t; $$('[data-t]', d).forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t))); $$('[data-p]', d).forEach(p => { p.hidden = p.dataset.p !== t; }); render(); };
        const modOpts = (sel, D) => `<option value="">– keinem Modul –</option>${D.modules.map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''}>${esc(m.name)}${D.semesters.length > 1 ? ' (' + esc((D.semesters.find(s => s.id === m.sem) || {}).name || '') + ')' : ''}</option>`).join('')}<option value="+">+ neues Modul …</option>`;
        function render() {
          // Fokus behalten, wenn eine Eingabe die Tabelle neu zeichnet
          const ae = document.activeElement, keep = ae && ae.dataset && ae.dataset.k && ae.closest('[data-m]') ? [ae.closest('[data-m]').dataset.m, ae.dataset.k] : null;
          render1();
          const go = d.querySelector('#uGoalOut'), gi = d.querySelector('#uGoal');
          if (go && gi) { const r = UNI.needed(gi.value); go.innerHTML = !r ? 'z. B. 2,0 eintragen' : !r.open ? (r.possible ? '✓ alle Module benotet, Ziel erreicht' : 'alle Module benotet, Ziel nicht erreicht') : !r.possible ? `<b style="color:var(--danger)">nicht mehr erreichbar</b> – selbst mit 1,0 in den offenen ${r.open} ECTS nicht` : r.easy ? `✓ schon sicher, solange du die offenen ${r.open} ECTS bestehst` : `In den offenen ${r.open} ECTS brauchst du im Schnitt <b>${r.need.toFixed(1).replace('.', ',')}</b> oder besser`; }
          if (keep) { const el = d.querySelector(`[data-m="${keep[0]}"] [data-k="${keep[1]}"]`); if (el) el.focus(); }
        }
        function render1() {
          const D = UNI.data();
          if (tab === 'mods') {
            if (!D.semesters.length) { P('mods').innerHTML = `<p class="lead" style="margin-top:0">Lege dein Semester an und trage die Module ein: mit ECTS, Note und Prüfungstermin. Jedes Modul bekommt auf Wunsch einen eigenen Ordner in der Bibliothek.</p><button class="btn primary" data-u="sem">${esc(UNI.semesterFor().name)} anlegen</button> <button class="btn" data-u="sem-other">Anderes Semester …</button>`; return; }
            const sem = UNI.current() || D.semesters[D.semesters.length - 1], mods = D.modules.filter(m => m.sem === sem.id);
            const all = UNI.average(D.modules), cur = UNI.average(mods), ex = UNI.upcomingExams(200)[0];
            P('mods').innerHTML = `<div class="frow" style="align-items:end"><label class="fld"><span>Semester</span><select class="field" data-u="semsel">${D.semesters.map(s => `<option value="${s.id}" ${s.id === sem.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label><div class="fld"><button class="btn" data-u="sem-other">+ Semester</button></div></div>
              <div class="ldtiles"><div><b>${cur.grade != null ? cur.grade.toFixed(1).replace('.', ',') : '–'}</b><small>Schnitt dieses Semester · ${cur.ects} ECTS</small></div><div><b>${all.grade != null ? all.grade.toFixed(1).replace('.', ',') : '–'}</b><small>Gesamtschnitt · ${all.ects} ECTS bestanden</small></div><div${ex && daysTo(ex.at) <= 14 ? ' class="warn"' : ''}><b>${ex ? (daysTo(ex.at) <= 0 ? 'heute' : daysTo(ex.at) + ' Tage') : '–'}</b><small>${ex ? 'bis ' + esc(ex.mod ? ex.mod.name : ex.title || 'Prüfung') : 'keine Prüfung eingetragen'}</small></div></div>
              <div class="unibar goal"><label class="note" for="uGoal">Ziel-Gesamtschnitt</label><input class="field num" id="uGoal" inputmode="decimal" placeholder="2,0" value="${esc(lsGet('pdfwb.uni.goal') || '')}" style="width:70px"><span id="uGoalOut" class="note"></span></div>
              <div class="ldtab unitab"><table><thead><tr><th>Modul</th><th class="r">ECTS</th><th>Note</th><th>Prüfung</th><th>Raum</th><th></th></tr></thead><tbody>${mods.map(m => `<tr data-m="${m.id}"><td><span class="mdot" style="--mc:${m.color}"></span><input class="field in" data-k="name" value="${esc(m.name)}" aria-label="Modulname"></td><td class="r"><input class="field in num" data-k="ects" inputmode="decimal" value="${esc(String(m.ects ?? ''))}" aria-label="ECTS"></td><td><input class="field in num" data-k="grade" inputmode="decimal" placeholder="–" value="${esc(String(m.grade ?? ''))}" aria-label="Note"></td><td><input class="field in" type="datetime-local" data-k="exam" value="${toLocalInput(m.exam)}" aria-label="Prüfungstermin"></td><td><input class="field in" data-k="room" value="${esc(m.room || '')}" placeholder="Raum" aria-label="Raum"></td>
                <td class="ldact"><button class="btn sm" data-u="folder">${m.folder && alive(V.byId.get(m.folder)) ? 'Ordner' : 'Ordner anlegen'}</button><button class="ibtn sm" data-u="more" aria-label="Weitere Aktionen für ${esc(m.name)}" title="Mehr">${ico('more')}</button></td></tr>`).join('') || `<tr><td colspan="6" class="note" style="white-space:normal">Noch keine Module. Trage sie ein oder lies den Stundenplan ein – die Veranstaltungen werden dann als Module vorgeschlagen.</td></tr>`}</tbody></table></div>
              <div class="unibar" style="margin-top:10px"><button class="btn" data-u="add">+ Modul</button><button class="btn ghost" data-u="csv">Notenübersicht (CSV)</button></div>
              <p class="note">Schnitt nach ECTS gewichtet, nur bestandene Noten (1,0–4,0), auf eine Nachkommastelle abgeschnitten wie in den meisten Prüfungsordnungen.</p>`;
          } else if (tab === 'learn') {
            const cfg = UNI.learnCfg(), withExam = D.modules.filter(m => m.exam && m.exam > Date.now() - 864e5), sch = UNI.schedule().slice(0, 21);
            const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
            P('learn').innerHTML = withExam.length ? `<p class="lead" style="margin-top:0">Trag pro Modul die Kapitel oder Themen ein. Die Werkbank verteilt sie auf deine Lerntage bis zur Prüfung, die letzten Tage bleiben zum Wiederholen.</p>
              <div class="ldtab"><table><thead><tr><th>Modul</th><th>Prüfung</th><th class="r">Stoff</th><th></th></tr></thead><tbody>${withExam.map(m => { const pr = UNI.progress(m.id); return `<tr data-m="${m.id}"><td><span class="mdot" style="--mc:${m.color}"></span> <b>${esc(m.name)}</b></td><td>${fmtDT(m.exam)} <small class="note">(${daysTo(m.exam)} T.)</small></td><td class="r">${pr.all ? `${pr.done}/${pr.all} <progress max="${pr.all}" value="${pr.done}" style="width:70px;vertical-align:middle"></progress>` : '–'}</td><td class="ldact"><button class="btn sm" data-u="units">${pr.all ? 'Stoff bearbeiten' : 'Stoff eintragen'}</button><button class="btn sm ghost" data-u="count">Klausurphase</button></td></tr>`; }).join('')}</tbody></table></div>
              <div class="unibar" style="margin:10px 0"><span class="note">Lerntage:</span>${WD.map((w, i) => `<label class="chkrow" style="min-height:0"><input type="checkbox" data-wd="${i + 1}" ${cfg.days.includes(i + 1) ? 'checked' : ''}>${w}</label>`).join('')}<label class="note" style="display:flex;gap:6px;align-items:center">Wiederholung <input class="field" type="number" min="0" max="7" data-lc="review" value="${cfg.review}" style="width:58px"> Tage vorher</label></div>
              ${sch.length ? `<div class="lplan">${sch.map(d => `<div class="lday${d.day === UNI.dayKey(Date.now()) ? ' today' : ''}"><div class="udh">${new Date(d.at).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</div>${d.items.map(i => i.exam ? `<div class="lit exam" style="--mc:${i.mod.color}">Prüfung ${esc(i.mod.name)}</div>` : i.weak ? `<div class="lit weak" style="--mc:${i.mod.color}"><span><small>${esc(i.mod.name)} · schwach</small>${esc(i.weak.t)}</span></div>` : i.review ? `<div class="lit rev" style="--mc:${i.mod.color}">Wiederholen: ${esc(i.mod.name)}</div>` : `<label class="lit" style="--mc:${i.mod.color}"><input type="checkbox" data-done="${i.mod.id}:${i.unit.i}"> <span><small>${esc(i.mod.name)}</small>${esc(i.unit.t)}</span></label>`).join('')}</div>`).join('')}</div>
                <div class="unibar" style="margin-top:10px"><button class="btn ghost" data-u="planics">Lernplan in den Kalender (.ics)</button></div>` : ''}`
              : '<p class="note">Für einen Lernplan brauchen die Module einen Prüfungstermin (unter „Module und Noten“ oder aus dem Stundenplan).</p>';
          } else if (tab === 'plan') {
            const evs = UNI.week(wk), days = [0, 1, 2, 3, 4, 5, 6].filter(i => i < 5 || evs.some(e => (new Date(e.at).getDay() + 6) % 7 === i));
            const icsN = D.events.filter(e => e.src === 'ics').length;
            P('plan').innerHTML = `<div class="unibar" style="margin-bottom:10px"><label class="btn primary" style="cursor:pointer">${ico('upload')}Stundenplan (.ics) einlesen<input type="file" accept=".ics,text/calendar" data-u="ics" hidden></label><button class="btn" data-u="sub">${D.icsUrl ? 'Abo ändern' : 'Kalender-Link abonnieren'}</button>${icsN ? `<button class="btn ghost" data-u="clear">Stundenplan entfernen</button>` : ''}<span class="grow" style="flex:1"></span><button class="btn sm" data-u="prev" aria-label="Vorige Woche">‹</button><b>${wk.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })} – ${new Date(+wk + 6 * 864e5).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}</b><button class="btn sm" data-u="next" aria-label="Nächste Woche">›</button><button class="btn sm ghost" data-u="today">Heute</button></div>
              ${titles && titles.length ? `<div class="unimap"><b>Veranstaltungen zuordnen</b><p class="note" style="margin:2px 0 8px">Damit Mitschriften und Aufnahmen im richtigen Modulordner landen.</p>${titles.map((t, i) => `<label class="fld"><span>${esc(t.title)} <small class="note">(${t.n}×)</small></span><select class="field" data-map="${i}">${modOpts(t.mod, D)}</select></label>`).join('')}<button class="btn sm" data-u="mapok">Fertig</button></div>` : ''}
              ${D.events.length ? `<div class="uniweek" style="--n:${days.length}">${days.map(i => { const day = new Date(+wk + i * 864e5), list = evs.filter(e => (new Date(e.at).getDay() + 6) % 7 === i), today = day.toDateString() === new Date().toDateString(); return `<div class="uday${today ? ' today' : ''}"><div class="udh">${day.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}</div>${list.map(e => `<button type="button" class="uev${e.exam ? ' exam' : ''}" style="--mc:${e.module ? e.module.color : 'var(--muted)'}" data-ev="${e.id}" data-at="${e.at}" title="${esc(e.title)}"><b>${e.allDay ? 'ganztägig' : fmtT(e.at) + '–' + fmtT(e.end)}</b><span>${esc(e.title)}</span>${e.room ? `<small>${esc(e.room)}</small>` : ''}</button>`).join('') || '<div class="note uempty">frei</div>'}</div>`; }).join('')}</div>`
                : `<p class="note">So bekommst du die Datei: In HISinOne, Stud.IP, LSF, Moodle, ILIAS oder Outlook gibt es beim Stundenplan „Exportieren“ bzw. „iCal“. Die Datei hier einlesen – die Werkbank erkennt Vorlesungen, Übungen und Klausurtermine.</p>`}
              <p class="note">Ein Klick auf einen Termin legt eine Mitschrift im Ordner des Moduls an.</p>`;
          } else {
            const r = D.rem || {}, N = UNI.reminders;
            P('rem').innerHTML = `<p class="lead" style="margin-top:0">${N.native() ? 'Die App erinnert dich auch, wenn sie geschlossen ist.' : 'Im Browser und in der Desktop-App kommen Erinnerungen, solange die Werkbank geöffnet ist (auch im Hintergrund). Zuverlässig auch bei geschlossener App: in der Android-App.'}</p>
              <label class="chkrow"><input type="checkbox" data-r="daily" ${r.daily ? 'checked' : ''}> Tägliche Lern-Erinnerung um <input class="field" type="time" data-r="time" value="${esc(r.time || '18:00')}" style="width:110px;margin-left:6px"></label>
              <label class="chkrow"><input type="checkbox" data-r="exams" ${r.exams ? 'checked' : ''}> Prüfungen: eine Woche und einen Tag vorher</label>
              <label class="chkrow"><input type="checkbox" data-r="lectures" ${r.lectures ? 'checked' : ''}> 10 Minuten vor jeder Vorlesung (aus dem Stundenplan)</label>
              <div class="unibar" style="margin-top:12px"><button class="btn" data-u="perm">Benachrichtigungen erlauben</button><button class="btn ghost" data-u="test">Test</button><span class="note" id="remInfo"></span></div>
              ${N.plan().length ? `<h3 class="lh">Als Nächstes</h3><ul class="note" style="margin:4px 0 0;padding-left:18px">${N.plan().slice(0, 5).map(n => `<li>${fmtDT(n.at)} – ${esc(n.title)}</li>`).join('')}</ul>` : ''}`;
            N.permission(false).then(ok => { const i = d.querySelector('#remInfo'); if (i) i.textContent = ok ? 'Benachrichtigungen sind erlaubt ✓' : N.supported() ? 'Noch nicht erlaubt' : 'Dieses Gerät unterstützt keine Benachrichtigungen'; });
          }
        }
        const modRow = el => UNI.data().modules.find(m => m.id === el.closest('[data-m]').dataset.m);
        d.addEventListener('change', async e => {
          const t = e.target, D = UNI.data();
          if (t.dataset.u === 'semsel') { D.cur = t.value; UNI.save(); render(); return; }
          if (t.id === 'uGoal') { lsSet('pdfwb.uni.goal', t.value.trim()); render(); return; }
          if (t.dataset.wd) { const c = UNI.learnCfg(), w = +t.dataset.wd; c.days = t.checked ? [...new Set([...c.days, w])] : c.days.filter(x => x !== w); D.learn = c; UNI.save(); render(); return; }
          if (t.dataset.lc) { const c = UNI.learnCfg(); c[t.dataset.lc] = Math.max(0, +t.value || 0); D.learn = c; UNI.save(); render(); return; }
          if (t.dataset.done) { const [mid, i] = t.dataset.done.split(':'); UNI.toggleUnit(mid, +i); if (t.checked) toast('Erledigt ✓'); setTimeout(render, 250); return; }
          if (t.dataset.k) {
            const m = modRow(t), k = t.dataset.k; let v = t.value.trim();
            if (k === 'ects') v = +v.replace(',', '.') || 0;
            if (k === 'grade') { if (v && UNI.pGrade(v) == null) { toast('Note zwischen 1,0 und 5,0'); t.value = m.grade || ''; return; } v = v || null; }
            if (k === 'exam') v = v ? +new Date(v) : null;
            if (k === 'name' && !v) { t.value = m.name; return; }
            UNI.updModule(m.id, { [k]: v });
            if (k === 'name' && m.folder && alive(V.byId.get(m.folder))) { await ST.update(m.folder, { name: v }); await refresh(); }
            if (k !== 'name' && k !== 'room') setTimeout(render, 0); // nach dem Fokuswechsel (Tab)
            return;
          }
          if (t.dataset.r) { const r = D.rem || (D.rem = {}); r[t.dataset.r] = t.type === 'checkbox' ? t.checked : t.value; if (t.checked) await UNI.reminders.permission(true); UNI.save(); render(); return; }
          if (t.dataset.map != null) {
            const ti = titles[+t.dataset.map];
            if (t.value === '+') { const name = await promptDlg('Neues Modul', 'Name', ti.title.replace(/^(VL|Vorlesung|Übung|Tutorium)\s+/i, ''), 'Anlegen'); if (!name) { t.value = ti.mod || ''; return; } if (!D.cur) UNI.addSemester({}); const m = UNI.addModule({ name, color: COLORS[UNI.data().modules.length % COLORS.length] }); ti.mod = m.id; }
            else ti.mod = t.value || null;
            UNI.linkTitle(ti.key, ti.mod); render(); return;
          }
          if (t.dataset.u === 'ics' && t.files[0]) {
            try {
              const r = UNI.importIcs(await t.files[0].text());
              titles = r.titles;
              toast(`${r.events} Termine eingelesen${r.exams ? `, ${r.exams} Prüfung${r.exams === 1 ? '' : 'en'}` : ''}`);
              const first = UNI.list(Date.now() - 864e5, Date.now() + 180 * 864e5).find(x => !x.allDay);
              if (first && !UNI.week(wk).length) { wk = new Date(first.at); wk.setHours(0, 0, 0, 0); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7)); }
            } catch (er) { toast('Stundenplan nicht lesbar: ' + er.message); }
            render();
          }
        });
        d.addEventListener('click', async e => {
          const t = e.target.closest('[data-t]'); if (t) { show(t.dataset.t); return; }
          const ev = e.target.closest('[data-ev][data-at]');
          if (ev) { const x = UNI.data().events.find(z => z.id === ev.dataset.ev); const mod = x && UNI.data().modules.find(m => m.id === x.mod); close(); lectureNotebook(mod || null, x); return; }
          const u = e.target.closest('[data-u]'); const x = e.target.closest('[data-x]');
          if (x && x.dataset.x === '0') { close(); return; }
          if (!u || u.tagName === 'SELECT' || u.tagName === 'INPUT') return;
          const D = UNI.data(), k = u.dataset.u;
          if (k === 'sem') { UNI.addSemester({}); render(); }
          else if (k === 'units') {
            const m = modRow(u), cur = ((D.plans || {})[m.id] || {}).units || [];
            const docs = m.folder ? childrenOf(m.folder).filter(it => it.kind !== 'folder').map(it => it.name) : [];
            const r = await dialog(`<h2>Stoff: ${esc(m.name)}</h2><p class="lead">Ein Kapitel oder Thema pro Zeile – so groß, dass es an einem Lerntag schaffbar ist.</p>
              <textarea class="field area" id="unT" rows="12" style="min-height:220px">${esc(cur.map(x => x.t).join('\n'))}</textarea>
              <div class="acts">${docs.length ? '<button class="btn ghost" data-x="docs">Skripte aus dem Ordner</button>' : ''}<button class="btn ghost" data-x="ch">Kapitel 1–…</button><span style="flex:1"></span><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="1">Speichern</button></div>`, {
              wide: true, onOpen: (dd, cl) => dd.addEventListener('click', async ev => { const x = ev.target.closest('[data-x]'); if (!x) return; const ta = dd.querySelector('#unT');
                if (x.dataset.x === 'docs') ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + docs.join('\n');
                else if (x.dataset.x === 'ch') { const n = +(await promptDlg('Kapitel', 'Wie viele Kapitel?', '10', 'Eintragen')) || 0; if (n > 0) ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + Array.from({ length: Math.min(n, 60) }, (_, i) => `Kapitel ${i + 1}`).join('\n'); }
                else cl(x.dataset.x === '1' ? ta.value : null); }),
            });
            if (r != null) { UNI.setUnits(m.id, r.split('\n').map(x => x.trim()).filter(Boolean)); }
            render();
          }
          else if (k === 'planics') dl20(new TextEncoder().encode(UNI.planIcs()), 'Lernplan.ics', 'text/calendar');
          else if (k === 'sub') {
            const url = await promptDlg('Stundenplan abonnieren', 'Kalender-Link (iCal/webcal) aus LSF, HISinOne, Stud.IP oder Outlook', D.icsUrl || '', 'Abonnieren');
            if (url == null) return;
            if (!url.trim()) { D.icsUrl = null; UNI.save(); toast('Abo beendet'); render(); return; }
            busy('Stundenplan wird geladen …');
            try { const res = await UNI.subscribe(url); titles = res.titles; busy(false); toast(`${res.events} Termine geladen – wird alle 6 Stunden aktualisiert`); }
            catch (er) { busy(false); toast(er.message); }
            render();
          }
          else if (k === 'more') {
            const m = modRow(u), r = u.getBoundingClientRect(), hasF = m.folder && alive(V.byId.get(m.folder));
            const c = await showMenu([{ head: m.name }, { k: 'count', i: 'clock', l: 'Klausurphase und Schwächen' }, ...(hasF ? [{ k: 'formulas', i: 'file', l: 'Formelsammlung erstellen' }, { k: 'share', i: 'upload', l: 'Als Lernmodul weitergeben' }, ...(window.WBShare && window.WBSync ? [{ k: 'live', i: 'users', l: 'Live mit der Lerngruppe' }] : [])] : []), '-', { k: 'del', i: 'trash', l: 'Modul entfernen', danger: true }], r.right - 230, r.bottom + 4);
            if (c === 'count') { close(); countdownDialog(m); }
            else if (c === 'formulas') { close(); formulaDialog(m); }
            else if (c === 'share') { close(); shareModule(m); }
            else if (c === 'live') { close(); liveGroup(m); }
            else if (c === 'del' && await confirmDlg('Modul entfernen?', `„${m.name}“ wird aus der Übersicht entfernt. Der Ordner und die Dokumente bleiben.`, 'Entfernen', true)) { UNI.delModule(m.id); render(); }
          }
          else if (k === 'count') { const m = modRow(u); close(); countdownDialog(m); }
          else if (k === 'sem-other') { const name = await promptDlg('Neues Semester', 'Name', UNI.semesterFor(new Date(Date.now() + 183 * 864e5)).name, 'Anlegen'); if (name) { UNI.addSemester({ name }); render(); } }
          else if (k === 'add') { if (!D.cur) UNI.addSemester({}); UNI.addModule({ name: 'Neues Modul', color: COLORS[D.modules.length % COLORS.length] }); render(); const ins = $$('[data-k=name]', d); const last = ins[ins.length - 1]; if (last) { last.focus(); last.select(); } }
          else if (k === 'folder') { const m = modRow(u); const f = await uniFolder(m); close(); go({ kind: 'folder', id: f }); }
          else if (k === 'csv') { const rows = [['Semester', 'Modul', 'ECTS', 'Note', 'Prüfung']].concat(D.modules.map(m => [(D.semesters.find(s => s.id === m.sem) || {}).name || '', m.name, String(m.ects || 0).replace('.', ','), m.grade || '', m.exam ? new Date(m.exam).toLocaleString('de-DE') : ''])); const a = UNI.average(D.modules); rows.push([], ['Schnitt', '', String(a.ects), a.grade != null ? String(a.grade).replace('.', ',') : '']); dl20(new TextEncoder().encode('﻿' + rows.map(r => r.map(c => /[;"\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c).join(';')).join('\r\n')), 'Notenübersicht.csv', 'text/csv'); }
          else if (k === 'prev' || k === 'next') { wk = new Date(+wk + (k === 'next' ? 7 : -7) * 864e5); render(); }
          else if (k === 'today') { wk = new Date(); wk.setHours(0, 0, 0, 0); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7)); render(); }
          else if (k === 'clear') { if (await confirmDlg('Stundenplan entfernen?', 'Alle eingelesenen Termine werden gelöscht. Module, Noten und Prüfungstermine bleiben.', 'Entfernen', true)) { D.events = D.events.filter(z => z.src !== 'ics'); titles = null; UNI.save(); render(); } }
          else if (k === 'mapok') { titles = null; render(); }
          else if (k === 'perm') { const ok = await UNI.reminders.permission(true); toast(ok ? 'Benachrichtigungen erlaubt' : 'Nicht erlaubt – in den Browser- bzw. Systemeinstellungen freigeben'); UNI.reminders.sync(); render(); }
          else if (k === 'test') { if (await UNI.reminders.permission(true)) UNI.reminders.test(); else toast('Benachrichtigungen sind nicht erlaubt'); }
        });
        show(tab);
      },
    });
    renderContent();
  }
  /* ---------- Klausurphase (2.4): Schwächen-Analyse, Countdown, Formelsammlung ---------- */
  const modDocs = mod => {
    if (!mod.folder) return [];
    const out = [], stack = [mod.folder];
    while (stack.length) { const id = stack.pop(); for (const i of childrenOf(id)) { if (i.kind === 'folder') stack.push(i.id); else if (!i.missing) out.push(i); } }
    return out.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
  };
  /* Kapitel einer Seite: letztes Lesezeichen davor */
  function chapterOf(st, pid) {
    const at = new Map((st.pages || []).map((p, i) => [p.id, i])), n = at.get(pid); if (n == null) return null;
    let best = null, bi = -1;
    const walk = l => (l || []).forEach(b => { const i = at.get(b.pid); if (i != null && i <= n && i >= bi) { bi = i; best = b.title; } walk(b.kids); });
    walk(st.bookmarks);
    return { title: best && !/^Seite \d+$/.test(best) ? best : null, page: n + 1 };
  }
  const cardWeak = c => (c.lapses || 0) >= 2 || ((c.reps || c.lapses) && (c.ef || 2.5) < 2.1);
  /* Themen eines Moduls, die in Probeklausuren oder beim Kartenlernen oft falsch waren. Neuere Klausuren zählen mehr. */
  async function moduleStudy(mod) {
    const T = new Map(), r = { docs: [], due: 0, cards: 0, weakCards: 0, exams: [], topics: [] };
    for (const d of modDocs(mod)) {
      let st = null; try { st = await ST.getBlob('state:' + d.id); } catch (e) { continue; }
      const cards = (st && st.cards) || [], due = cards.filter(c => (c.due || 0) <= Date.now()).length, weak = cards.filter(cardWeak);
      r.docs.push({ doc: d, due, total: cards.length, weak: weak.length }); r.due += due; r.cards += cards.length; r.weakCards += weak.length;
      if (!st) continue;
      (st.exams || []).slice().reverse().forEach((x, k) => {
        r.exams.push({ ...x, doc: d });
        for (const t of x.topics || []) {
          const key = t.t.toLowerCase().trim(), e = T.get(key) || { t: t.t, got: 0, max: 0, n: 0, src: 'exam', doc: d.id, page: null }, w = Math.pow(0.6, k);
          e.got += t.got * w; e.max += t.max * w; e.n++; if (e.page == null && t.pid) { const c = chapterOf(st, t.pid); if (c) { e.page = c.page; e.doc = d.id; } } T.set(key, e);
        }
      });
      const by = new Map();
      for (const c of cards) { const ch = c.pid ? chapterOf(st, c.pid) : null, k = (ch && ch.title) || d.name; const e = by.get(k) || { all: 0, bad: 0, page: null }; e.all++; if (cardWeak(c)) { e.bad++; if (e.page == null && ch) e.page = ch.page; } by.set(k, e); }
      for (const [k, e] of by) if (e.bad >= 2 && e.bad / e.all >= 0.25) { const key = k.toLowerCase().trim(), o = T.get(key); if (o) { o.got += e.all - e.bad; o.max += e.all; o.cards = e.bad; } else T.set(key, { t: k, got: e.all - e.bad, max: e.all, n: 1, src: 'cards', cards: e.bad, doc: d.id, page: e.page }); }
    }
    r.exams.sort((a, b) => b.at - a.at);
    r.topics = [...T.values()].map(e => ({ t: e.t, ok: e.max ? Math.round(e.got / e.max * 100) / 100 : 1, src: e.src, cards: e.cards || 0, doc: e.doc, page: e.page })).filter(e => e.ok < (e.src === 'exam' ? 0.65 : 0.8)).sort((a, b) => a.ok - b.ok).slice(0, 8);
    UNI.setWeak(mod.id, r.topics);
    return r;
  }
  /* nächste Prüfung in höchstens 14 Tagen */
  const examSoon = () => { if (!UNI) return null; const x = UNI.upcomingExams(15).find(e => e.mod && daysTo(e.at) <= 14 && e.at > Date.now()); return x ? x.mod : null; };
  const dLeft = n => (n <= 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`);
  function openStudy(id, q) { ST.markOpened(id); location.href = 'index.html?doc=' + encodeURIComponent(id) + q; }
  async function countdownDialog(mod) {
    if (!mod) { mod = examSoon() || (UNI.upcomingExams(200).find(e => e.mod) || {}).mod; if (!mod) { toast('Noch kein Prüfungstermin eingetragen (Studium › Module und Noten).'); return; } }
    busy('Lernstand wird zusammengestellt …');
    let s; try { s = await moduleStudy(mod); } finally { busy(false); }
    const others = UNI.upcomingExams(60).filter(e => e.mod && e.mod.id !== mod.id);
    await dialog('<div id="cdBody"></div><div class="acts"><button class="btn" data-c="formulas">Formelsammlung</button><button class="btn" data-c="folder">Modulordner</button><button class="btn primary" data-c="x">Fertig</button></div>', {
      wide: true,
      onOpen: (d, close) => {
        const body = d.querySelector('#cdBody');
        const render = () => {
          const R = UNI.rest(mod.id), today = UNI.todayPlan().filter(i => i.mod.id === mod.id && i.unit), wk = s.topics, last = s.exams[0];
          const learnDocs = s.docs.filter(x => x.total).sort((a, b) => b.due - a.due);
          const rows = [...(R ? R.open : [])];
          body.innerHTML = `<div class="cdhead" style="--mc:${mod.color || 'var(--accent)'}"><b>${R ? (R.days <= 0 ? 'Heute' : R.days) : '–'}</b><div><h2>${esc(mod.name)}</h2><p>${R ? `${R.days > 1 ? 'Tage bis zur Prüfung · ' : R.days === 1 ? 'Tag bis zur Prüfung · ' : ''}${fmtDT(mod.exam)}${mod.room ? ' · ' + esc(mod.room) : ''}` : 'Kein Prüfungstermin eingetragen'}</p></div></div>
            <section class="cdsec"><h3>1 · Karten wiederholen</h3>${s.cards ? `<p>${s.due ? `<b>${s.due}</b> von ${s.cards} Karten sind fällig.` : `Nichts fällig, ${s.cards} Karten vorhanden.`}</p><div class="cllist">${learnDocs.map(x => `<div class="clrow"><span class="t"><b>${esc(x.doc.name)}</b><small>${x.due} fällig · ${x.weak} wacklig · ${x.total} Karten</small></span>${x.due ? `<button class="btn sm primary" data-c="study" data-id="${x.doc.id}">Lernen (${x.due})</button>` : ''}${x.weak ? `<button class="btn sm" data-c="weak" data-id="${x.doc.id}">Wacklige</button>` : ''}${R && R.days <= 3 && !x.due ? `<button class="btn sm" data-c="all" data-id="${x.doc.id}">Alle durchgehen</button>` : ''}</div>`).join('')}</div>` : '<p class="note">In diesem Modul gibt es noch keine Lernkarten.</p>'}</section>
            <section class="cdsec"><h3>2 · Schwache Themen</h3>${wk.length ? `<div class="wklist">${wk.map((w, i) => `<button class="wk" data-c="topic" data-i="${i}"><span>${esc(w.t)}<small>${w.src === 'exam' ? 'aus Probeklausuren' : ''}${w.cards ? `${w.src === 'exam' ? ', ' : ''}${w.cards} wacklige Karten` : ''}${w.page ? ` · S. ${w.page}` : ''}</small></span><i style="--p:${Math.round(w.ok * 100)}%"></i><b>${Math.round(w.ok * 100)} %</b></button>`).join('')}</div><p class="note">Prozent = Anteil richtiger Antworten bzw. sicherer Karten. Diese Themen kommen im Lernplan automatisch öfter dran.</p>` : `<p class="note">${s.exams.some(x => x.topics) || s.weakCards ? 'Keine auffälligen Lücken.' : 'Noch keine Daten. Schreib eine Probeklausur oder lerne Karten, dann stehen hier die Themen, die oft falsch waren.'}</p>`}
              ${s.docs.length ? `<div class="unibar"><button class="btn sm" data-c="exam">Probeklausur schreiben</button>${last ? `<span class="note">Zuletzt ${new Date(last.at).toLocaleDateString('de-DE')}: Note ${esc(String(last.grade))} (${last.pct} %)</span>` : ''}</div>` : ''}</section>
            <section class="cdsec"><h3>3 · Restplan</h3>${R && R.all ? (rows.length ? `<p><b>${rows.length}</b> von ${R.all} Einheiten offen, das sind <b>${R.perDay} pro Lerntag</b>.${today.length ? ' Heute dran ist fett.' : ''}</p><div class="cdplan">${rows.map(u => `<label class="chkrow"><input type="checkbox" data-u="${u.i}"> <span${today.some(t => t.unit.i === u.i) ? ' style="font-weight:600"' : ''}>${esc(u.t)}</span></label>`).join('')}</div>` : '<p>Der ganze Stoff ist abgehakt. ✓</p>') : `<p class="note">Kein Stoff eingetragen. <button class="btn sm" data-c="plan">Im Lernplan eintragen</button></p>`}</section>
            ${others.length ? `<p class="note cdnext">Danach: ${others.slice(0, 4).map(e => `<button class="linkbtn" data-c="mod" data-id="${e.mod.id}">${esc(e.mod.name)} ${dLeft(daysTo(e.at))}</button>`).join(' · ')}</p>` : ''}`;
        };
        render();
        d.addEventListener('change', e => { if (e.target.dataset.u == null) return; UNI.toggleUnit(mod.id, +e.target.dataset.u); setTimeout(render, 250); });
        d.addEventListener('click', async e => {
          const b = e.target.closest('[data-c]'); if (!b) return; const k = b.dataset.c, id = b.dataset.id;
          if (k === 'x') { close(); renderContent(); }
          else if (k === 'study') { close(); openStudy(id, '&study=1'); }
          else if (k === 'weak' || k === 'all') { close(); openStudy(id, '&study=' + k); }
          else if (k === 'topic') { const w = s.topics[+b.dataset.i]; close(); openAt(w.doc, w.page || 0); }
          else if (k === 'exam') {
            const list = s.docs; let doc = list[0].doc.id;
            if (list.length > 1) { const r = b.getBoundingClientRect(); doc = await showMenu([{ head: 'Probeklausur aus …' }, ...list.slice(0, 14).map(x => ({ k: x.doc.id, i: 'file', l: x.doc.name }))], r.left, r.bottom + 4); if (!doc) return; }
            close(); openStudy(doc, '&exam=1');
          }
          else if (k === 'plan') { close(); uniDialog('learn'); }
          else if (k === 'folder') { const f = await uniFolder(mod); close(); go({ kind: 'folder', id: f }); }
          else if (k === 'formulas') { close(); formulaDialog(mod); }
          else if (k === 'mod') { close(); countdownDialog(UNI.data().modules.find(m => m.id === id)); }
        });
      },
    });
  }
  /* Formelsammlung: Formeln aus allen Skripten des Moduls suchen, abwählen, als ein Blatt speichern */
  async function formulaDialog(mod) {
    const docs = modDocs(mod).filter(d => !/^Formelsammlung /.test(d.name));
    if (!docs.length) { toast(`Im Ordner von „${mod.name}“ liegen noch keine Skripte.`); return; }
    await window.WBLazy.load('js/formulas.js'); const F = window.WBFormulas; if (!F) { toast('Formelsuche konnte nicht geladen werden.'); return; }
    const res = []; let scans = 0;
    for (const [i, d] of docs.entries()) {
      busy(`Formeln suchen … ${i + 1} von ${docs.length}`);
      try { for (const s of (await ST.loadDoc(d.id)).sources) { const r = await F.find(s.bytes); if (!r.textPages) scans++; if (r.hits.length) res.push({ id: d.id, name: d.name, bytes: s.bytes, hits: r.hits.map(h => ({ ...h, on: true })) }); } } catch (e) { console.warn('Formeln', d.name, e); }
    }
    busy(false);
    const all = res.reduce((n, r) => n + r.hits.length, 0), scanTxt = scans ? `${scans} ${scans === 1 ? 'Dokument ist ein Scan' : 'Dokumente sind Scans'} ohne Text und ${scans === 1 ? 'wurde' : 'wurden'} übersprungen (Texterkennung ausführen, dann erneut versuchen).` : '';
    if (!all) { toast(`Keine Formeln gefunden. ${scanTxt}`); return; }
    const pick = await dialog(`<h2>Formelsammlung ${esc(mod.name)}</h2><p class="lead">${all} Formeln gefunden. Tippe an, was nicht auf das Blatt soll.${scanTxt ? ' ' + scanTxt : ''}</p>
      <div class="fxlist">${res.map((r, i) => `<h3 class="lh">${esc(r.name)}</h3><div class="fxgrid">${r.hits.map((h, k) => `<button type="button" class="fx" data-f="${i}:${k}" aria-pressed="true" title="${esc(h.text)}"><span class="fxi">${esc(h.text)}</span><small>S. ${h.page}</small></button>`).join('')}</div>`).join('')}</div>
      <div class="acts"><span class="note" id="fxN" style="flex:1"></span><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="1">Blatt erstellen</button></div>`, {
      wide: true,
      onOpen: (d, close) => {
        d.classList.add('xwide');
        const n = () => { d.querySelector('#fxN').textContent = `${res.reduce((s, r) => s + r.hits.filter(h => h.on).length, 0)} ausgewählt`; }; n();
        d.addEventListener('click', e => {
          const f = e.target.closest('[data-f]'), x = e.target.closest('[data-x]');
          if (f) { const [i, k] = f.dataset.f.split(':'), h = res[i].hits[k]; h.on = !h.on; f.setAttribute('aria-pressed', String(h.on)); n(); }
          else if (x) close(x.dataset.x === '1');
        });
        (async () => { for (const [i, r] of res.entries()) { try { const cs = await F.preview(r.bytes, r.hits); if (!d.isConnected) return; cs.forEach((c, k) => { const el = d.querySelector(`[data-f="${i}:${k}"] .fxi`); if (el) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', r.hits[k].text); el.replaceChildren(c); } }); } catch (e) { console.warn('Vorschau', e); } } })();
      },
    });
    const use = res.map(r => ({ ...r, hits: r.hits.filter(h => h.on) })).filter(r => r.hits.length);
    if (!pick || !use.length) return;
    busy('Blatt wird gesetzt …');
    try { const bytes = await F.sheet(use, { title: `Formelsammlung ${mod.name}` }), doc = await importBytes(bytes, `Formelsammlung ${mod.name}`, mod.folder); busy(false); openDoc(doc.id); }
    catch (e) { busy(false); console.error(e); toast('Die Formelsammlung konnte nicht erstellt werden: ' + e.message); }
  }
  /* ---------- Rechnungen: offene Posten, Mahnungen, EÜR ---------- */
  /* bestätigte Belege: aus Dokumenten (Belege scannen) und aus dem Belegeingang; raw: auch ungeprüfte und doppelte */
  async function allReceipts(raw = false) {
    const out = itemReceipts().filter(r => raw || (!r.check && !r.dup));
    for (const d of V.items.filter(i => i.kind === 'doc' && alive(i) && !i.missing)) {
      let st = null; try { st = await ST.getBlob('state:' + d.id); } catch (e) { continue; }
      for (const r of (st && st.receipts) || []) out.push({ ...r, doc: d.name, docId: d.id });
    }
    return out;
  }
  /* Rechnung/Angebot aus dem Assistenten in die Bibliothek legen und das Dokument im Rechnungsbuch merken */
  async function importInvoice(r, open = true) {
    const doc = await importBytes(r.bytes, r.name, targetFolder());
    const L = window.WBLedger;
    if (r.meta && L) { if (r.meta.kind === 'invoice') L.update(r.meta.no, { doc: doc.id }); else if (L.offers) L.offers.update(r.meta.no, { doc: doc.id }); }
    if (r.meta && r.meta.kind === 'invoice' && L && L.ku && window.WBTemplates && WBTemplates.profile().kleinunternehmer) { const k = L.ku(); if (k.ratioOpen >= 0.9) toast(`Hinweis: Mit dieser Rechnung ${Math.round(k.ratioOpen * 100)} % der Kleinunternehmergrenze (${L.fmt.eur(k.limCur)})`); }
    if (open) openDoc(doc.id);
    return doc;
  }
  /* fällige wiederkehrende Rechnungen beim Start der Bibliothek */
  async function recurringCheck() {
    const L = window.WBLedger, TP = window.WBTemplates; if (!L || !L.recurring || !TP || !TP.fromRecurring) return;
    const due = L.recurring.due(); if (!due.length) return;
    if (!await confirmDlg(due.length === 1 ? 'Wiederkehrende Rechnung fällig' : `${due.length} wiederkehrende Rechnungen fällig`, due.map(r => `• ${r.title || 'Rechnung'} – ${L.recurring.period(r)} (${L.recurring.STEP_L[r.every]})`).join('\n') + '\n\nJetzt mit neuer Nummer und heutigem Datum erstellen? Sie landen im Rechnungsbuch, versenden kannst du sie dort.', 'Erstellen')) return;
    busy('Rechnungen werden erstellt …');
    let n = 0;
    for (const r of due) { try { const res = await TP.fromRecurring(r); await importInvoice(res, false); n++; } catch (e) { console.error(e); toast('Fehler bei ' + (r.title || 'Rechnung') + ': ' + e.message); } }
    busy(false); await refresh();
    if (n) { toast(`${n} ${n === 1 ? 'Rechnung' : 'Rechnungen'} erstellt`); ledgerDialog('inv'); }
  }
  /* ---------- Rechnung per E-Mail ----------
   * Desktop-App mit eingerichtetem Postausgang: direkt per SMTP. Sonst Teilen-Menü (Handy, Mac: Mail mit Anhang)
   * oder PDF speichern und das Mail-Programm mit Text öffnen. */
  async function mailInvoice(entry, kind = 'invoice') {
    const L = window.WBLedger, P = (window.WBTemplates && WBTemplates.profile()) || {};
    if (!entry.doc || !V.byId.get(entry.doc)) { toast('Die PDF dazu liegt nicht (mehr) in der Bibliothek.'); return; }
    const d = await ST.loadDoc(entry.doc), bytes = d.sources[0].bytes, fname = `${kind === 'invoice' ? 'Rechnung' : 'Angebot'} ${entry.no}.pdf`.replace(/[\\/:*?"<>|]/g, '-');
    const cust = entry.cid && L.customers ? L.customers.get(entry.cid) : null;
    const formal = entry.formal !== false, who = P.company || P.name || '';
    const greet = formal ? 'Sehr geehrte Damen und Herren,' : `Hallo ${String(entry.customer || '').split(/[\s,]/)[0]},`;
    const text = kind === 'invoice'
      ? `${greet}\n\n${formal ? 'anbei erhalten Sie' : 'anbei bekommst du'} die Rechnung ${entry.no} über ${L.fmt.eur(entry.total)}${L.dueOf(entry) ? `, zahlbar bis ${L.fmt.de(L.dueOf(entry))}` : ''}.\n\n${formal ? 'Vielen Dank für Ihren Auftrag!' : 'Danke dir!'}\n\nMit freundlichen Grüßen\n${P.name || who}`
      : `${greet}\n\n${formal ? 'wie besprochen erhalten Sie' : 'wie besprochen bekommst du'} anbei mein Angebot ${entry.no} über ${L.fmt.eur(entry.total)}.\n\n${entry.onlineLink ? (formal ? `Sie können es hier direkt online annehmen:\n${entry.onlineLink}\n\n` : `Du kannst es hier direkt online annehmen:\n${entry.onlineLink}\n\n`) : ''}${formal ? 'Ich freue mich auf Ihre Rückmeldung.' : 'Ich freue mich auf deine Rückmeldung.'}\n\nMit freundlichen Grüßen\n${P.name || who}`;
    const canShare = navigator.canShare && (() => { try { return navigator.canShare({ files: [new File([bytes], fname, { type: 'application/pdf' })] }); } catch (e) { return false; } })();
    const smtp = DESK && DESK.mail ? await DESK.mail({ op: 'config' }).catch(() => null) : null;
    await dialog(`<h2>${kind === 'invoice' ? 'Rechnung' : 'Angebot'} ${esc(entry.no)} senden</h2>
      <label class="fld"><span>An</span><input class="field" id="mlTo" type="email" value="${esc(entry.email || (cust && cust.email) || '')}" placeholder="kunde@beispiel.de"></label>
      <label class="fld"><span>Betreff</span><input class="field" id="mlSub" value="${esc(`${kind === 'invoice' ? 'Rechnung' : 'Angebot'} ${entry.no}${who ? ' – ' + who : ''}`)}"></label>
      <label class="fld"><span>Text</span><textarea class="field area" id="mlText" rows="9" style="min-height:190px">${esc(text)}</textarea></label>
      <p class="note">Anhang: ${esc(fname)} (${fmtSize(bytes.length)})${entry.einvoice ? ' · E-Rechnung mit eingebetteten Daten' : ''}</p>
      ${DESK && DESK.mail ? `<p class="note">${smtp && smtp.host ? `Postausgang: ${esc(smtp.user || smtp.from || smtp.host)} · <a href="#" data-m="smtp">ändern</a>` : `Direkt aus der App senden: <a href="#" data-m="smtp">Postausgang (SMTP) einrichten</a>`}</p>` : ''}
      <div class="acts"><button class="btn" data-m="x">Abbrechen</button><button class="btn" data-m="mailto">Im Mail-Programm</button>${canShare ? '<button class="btn" data-m="share">Teilen …</button>' : ''}${smtp && smtp.host ? '<button class="btn primary" data-m="smtpsend">Senden</button>' : ''}</div>`, {
      wide: true,
      onOpen: (dl, close) => {
        const v = id => dl.querySelector(id).value.trim();
        const sent = how => { if (kind === 'invoice') L.update(entry.no, { sent: Date.now(), sentHow: how, email: v('#mlTo') || entry.email }); else L.offers.update(entry.no, { sent: Date.now(), email: v('#mlTo') }); if (entry.cid && v('#mlTo') && L.customers) { const c = L.customers.get(entry.cid); if (c && !c.email) L.customers.save({ ...c, email: v('#mlTo') }); } };
        dl.addEventListener('click', async e => {
          const b = e.target.closest('[data-m]'); if (!b) return; e.preventDefault();
          const k = b.dataset.m;
          if (k === 'x') close();
          else if (k === 'smtp') { close(); await smtpDialog(); mailInvoice(entry, kind); }
          else if (k === 'share') { try { await navigator.share({ files: [new File([bytes], fname, { type: 'application/pdf' })], title: v('#mlSub'), text: v('#mlText') }); sent('share'); close(); } catch (er) { if (er.name !== 'AbortError') toast('Teilen nicht möglich'); } }
          else if (k === 'mailto') {
            dl20(bytes, fname, 'application/pdf');
            location.href = `mailto:${encodeURIComponent(v('#mlTo'))}?subject=${encodeURIComponent(v('#mlSub'))}&body=${encodeURIComponent(v('#mlText'))}`;
            toast('PDF gespeichert – bitte in der Mail anhängen'); sent('mailto'); close();
          } else if (k === 'smtpsend') {
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('#mlTo'))) { toast('Bitte eine gültige E-Mail-Adresse eintragen'); return; }
            b.disabled = true; b.textContent = 'Wird gesendet …';
            try { await DESK.mail({ op: 'send', to: v('#mlTo'), subject: v('#mlSub'), text: v('#mlText'), attachments: [{ filename: fname, bytes, type: 'application/pdf' }] }); sent('smtp'); toast('Gesendet an ' + v('#mlTo')); close(); }
            catch (er) { b.disabled = false; b.textContent = 'Erneut senden'; toast('Senden fehlgeschlagen: ' + (er.message || er)); }
          }
        });
      },
    });
  }
  async function smtpDialog() {
    const c = (await DESK.mail({ op: 'config' }).catch(() => null)) || {};
    await dialog(`<h2>Postausgang (SMTP)</h2><p class="lead">Die Zugangsdaten liegen verschlüsselt auf diesem Rechner (Schlüsselbund bzw. Windows-Anmeldedaten). Bei Gmail, GMX, WEB.DE oder Outlook ein App-Passwort verwenden.</p>
      <form><div class="frow"><label class="fld"><span>Server</span><input class="field" name="host" value="${esc(c.host || '')}" placeholder="smtp.gmx.net" required></label><label class="fld" style="max-width:110px"><span>Port</span><input class="field" name="port" value="${esc(String(c.port || 587))}" inputmode="numeric"></label></div>
      <div class="frow"><label class="fld"><span>Benutzer</span><input class="field" name="user" value="${esc(c.user || '')}" autocomplete="username"></label><label class="fld"><span>Passwort</span><input class="field" name="pass" type="password" placeholder="${c.hasPass ? '(gespeichert)' : ''}" autocomplete="new-password"></label></div>
      <label class="fld"><span>Absender</span><input class="field" name="from" value="${esc(c.from || '')}" placeholder="Max Muster <max@beispiel.de>"></label>
      <label class="chkrow"><input type="checkbox" name="bcc" ${c.bcc !== false ? 'checked' : ''}> Kopie an mich (BCC)</label>
      <div class="acts">${c.host ? '<button type="button" class="btn ghost" data-s="del">Entfernen</button>' : ''}<button type="button" class="btn" data-s="test">Testen</button><button class="btn primary">Speichern</button></div></form>`, {
      wide: true,
      onOpen: (d, close) => {
        const val = () => { const f = new FormData(d.querySelector('form')); return { host: String(f.get('host')).trim(), port: +f.get('port') || 587, user: String(f.get('user')).trim(), pass: String(f.get('pass')), from: String(f.get('from')).trim(), bcc: !!f.get('bcc') }; };
        d.querySelector('form').onsubmit = async e => { e.preventDefault(); try { await DESK.mail({ op: 'save', ...val() }); toast('Postausgang gespeichert'); close(); } catch (er) { toast(er.message || String(er)); } };
        d.addEventListener('click', async e => {
          const b = e.target.closest('[data-s]'); if (!b) return;
          if (b.dataset.s === 'del') { await DESK.mail({ op: 'save', host: '' }); toast('Postausgang entfernt'); close(); }
          else { b.disabled = true; b.textContent = 'Prüfe …'; try { await DESK.mail({ op: 'test', ...val() }); toast('Verbindung klappt ✓'); } catch (er) { toast('Fehler: ' + (er.message || er)); } b.disabled = false; b.textContent = 'Testen'; }
        });
      },
    });
  }
  /* Angebot online annehmen (2.3): Zeile in Supabase (wb_offers) + Link auf accept.html; Antworten werden beim Öffnen abgeholt */
  async function offerOnline(of) {
    const L = window.WBLedger, P = (window.WBTemplates && WBTemplates.profile()) || {};
    if (!window.WBSync || !WBSync.ready()) { toast('Für Online-Links bitte unten links unter „Sync“ anmelden.'); return; }
    let on = of.online;
    if (!on) {
      busy('Link wird erstellt …');
      try {
        const c = await WBSync.client(), x = await ST.loadDoc(of.doc), bytes = x.sources[0].bytes;
        let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        const tok = Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('');
        const { data, error } = await c.from('wb_offers').insert({ token: tok, no: of.no, customer: of.customer || '', total: +of.total || 0, valid_until: of.valid || '', sender: P.company || P.name || '', pdf: btoa(bin) }).select('id').single();
        if (error) throw new Error(/wb_offers|does not exist|schema cache|relation/i.test(error.message) ? 'Die Tabelle für Online-Angebote fehlt noch in Supabase. Bitte einmal supabase/offers.sql im SQL-Editor ausführen (siehe README).' : error.message);
        on = { id: data.id, token: tok }; L.offers.update(of.no, { online: on }); busy(false);
      } catch (e) { busy(false); toast(e.message || String(e)); return; }
    }
    const base = location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, ''), link = `${base}accept.html?o=${on.id}&t=${on.token}`;
    await dialog(`<h2>Angebot ${esc(of.no)} online</h2><p class="lead">Über diesen Link sieht ${esc(of.customer || 'der Kunde')} das Angebot und kann es mit Namen annehmen oder ablehnen. Die Antwort erscheint hier unter „Angebote“.</p>
      <input class="field" readonly value="${esc(link)}" style="width:100%"><div class="acts"><button class="btn" data-x="copy">Link kopieren</button>${of.doc ? '<button class="btn" data-x="mail">Per E-Mail senden</button>' : ''}<button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true, onOpen: (dd, cl) => dd.addEventListener('click', async ev => { const x = ev.target.closest('[data-x]'); if (!x) return;
        if (x.dataset.x === 'copy') { try { await navigator.clipboard.writeText(link); x.textContent = 'Kopiert ✓'; } catch (er) { toast('Kopieren nicht möglich'); } }
        else if (x.dataset.x === 'mail') { cl(); mailInvoice({ ...of, onlineLink: link }, 'offer'); }
        else cl(); }),
    });
  }
  async function offerAnswers() {
    const L = window.WBLedger; if (!L || !L.offers || !window.WBSync || !WBSync.ready()) return;
    const mine = L.offers.list().filter(o => o.online && o.state === 'open'); if (!mine.length) return;
    try {
      const c = await WBSync.client(); const { data, error } = await c.from('wb_offers').select('id, status, answer_name, answer_note, answered_at').in('id', mine.map(o => o.online.id)).neq('status', 'open');
      if (error || !data) return;
      for (const r of data) { const o = mine.find(x => x.online.id === r.id); if (!o) continue; L.offers.update(o.no, { state: r.status, answer: { name: r.answer_name, note: r.answer_note, at: r.answered_at } }); toast(`Angebot ${o.no} wurde von ${r.answer_name} ${r.status === 'accepted' ? 'angenommen ✓' : 'abgelehnt'}`); }
    } catch (e) { /* offline */ }
  }
  /* Kleinunternehmer-Wächter (2.3) */
  function kuBox(k) {
    const pct = Math.min(100, Math.round(k.ratio * 100)), F = window.WBLedger.fmt;
    const msg = k.level === 'over' ? (!k.prevOk ? `Vorjahresumsatz ${F.eur(k.prev)} liegt über 25.000 € – ${k.year} gilt die Kleinunternehmerregelung nicht.` : `Grenze überschritten: Ab der Rechnung, mit der ${F.eur(k.limCur)} überschritten wurden, ist Umsatzsteuer fällig.`)
      : k.level === 'warn' ? `Achtung: ${pct} % der Grenze erreicht${k.open ? ` – mit den offenen Rechnungen (${F.eur(k.open)}) wären es ${Math.round(k.ratioOpen * 100)} %` : ''}.` : k.level === 'watch' ? `${pct} % der Grenze erreicht – im Blick behalten.` : `${pct} % der Grenze genutzt.`;
    return `<div class="kubox ${k.level}"><div class="kuh"><b>Kleinunternehmergrenze ${k.year}</b><span>${F.eur(k.cur)} von ${F.eur(k.limCur)}${k.first ? ' (Gründungsjahr)' : ''}</span></div><div class="kubar"><i style="width:${pct}%"></i></div><p>${esc(msg)}</p>
      <p class="note">Gezählt: bezahlte Rechnungen aus diesem Programm. Vorjahr: ${F.eur(k.prev)} (Grenze 25.000 €). Gründungsjahr: <input class="field num" id="kuFounded" inputmode="numeric" placeholder="z. B. 2026" value="${k.founded || ''}" style="width:80px;height:26px"> · Keine Steuerberatung; andere Einnahmen zählen mit.</p></div>`;
  }
  function kuStrip() {
    const L = window.WBLedger; if (!L || !L.ku || V.q || V.view.id || !(window.WBTemplates && WBTemplates.profile().kleinunternehmer)) return '';
    const k = L.ku(); if (k.level === 'ok' || k.level === 'watch') return '';
    return `<div class="unistrip" style="--mc:${k.level === 'over' ? 'var(--danger)' : '#c27a00'}">${ico('euro')}<span><b>Kleinunternehmergrenze:</b> ${Math.round(k.ratio * 100)} % von ${L.fmt.eur(k.limCur)} erreicht${k.level === 'over' ? ' – Umsatzsteuer prüfen' : ''}</span><button class="btn sm ghost" data-uni="tax">Ansehen</button></div>`;
  }
  async function ledgerDialog(tab = 'inv') {
    const L = window.WBLedger; if (!L) return;
    offerAnswers();
    const F = L.fmt, TP = window.WBTemplates; let year = new Date().getFullYear();
    const tabs = [['inv', 'Rechnungen'], ...(L.offers ? [['off', 'Angebote'], ['cust', 'Kunden'], ...(L.times ? [['time', 'Zeiten']] : []), ['bel', 'Belege'], ['tax', 'Steuer']] : [])];
    await dialog(`<h2>Rechnungen</h2>
      <div class="stabs2" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-t="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div>
      <div id="ldBody"></div><div class="acts">${TP ? '<button class="btn" data-x="newoff">+ Angebot</button><button class="btn" data-x="newinv">+ Rechnung</button>' : ''}<button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true,
      onOpen: (d, close) => {
        d.classList.add('xwide');
        const body = d.querySelector('#ldBody');
        const sum = a => a.reduce((s, i) => s + (+i.total || 0), 0);
        const recHtml = () => {
          const list = L.recurring ? L.recurring.list() : []; if (!list.length) return '';
          return `<details class="morehints" ${list.some(r => r.on && r.next <= Date.now()) || d._recOpen ? 'open' : ''} data-rec><summary>Wiederkehrende Rechnungen (${list.length})</summary>` + `<div class="ldtab"><table><thead><tr><th>Kunde</th><th>Rhythmus</th><th class="r">Betrag</th><th>Nächste</th><th>Erstellt</th><th></th></tr></thead><tbody>${list.map(r => { const tot = (r.data.items || []).reduce((s, it) => s + num(it.qty) * num(it.price), 0); return `<tr class="${r.on ? '' : 'paid'}"><td><b>${esc(r.title || '')}</b></td><td>${esc(L.recurring.STEP_L[r.every] || '')}</td><td class="r">${F.eur(tot)} <small class="note">netto</small></td><td>${F.de(r.next)}${r.next <= Date.now() && r.on ? ' <span class="st bad">fällig</span>' : ''}</td><td>${(r.count || 0) + 1}×</td>
              <td class="ldact">${r.next <= Date.now() && r.on ? `<button class="btn sm primary" data-rc="now" data-id="${r.id}">Jetzt erstellen</button>` : ''}<button class="btn sm ghost" data-rc="toggle" data-id="${r.id}">${r.on ? 'Pausieren' : 'Fortsetzen'}</button><button class="ibtn sm" data-rc="del" data-id="${r.id}" title="Beenden">${ico('trash')}</button></td></tr>`; }).join('')}</tbody></table></div>
              <p class="note">Fällige Rechnungen werden beim Öffnen der Bibliothek vorgeschlagen und mit neuer Nummer, heutigem Datum und Leistungszeitraum erstellt.</p>` + '</details>';
        };
        const render = () => {
          $$('[data-t]', d).forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
          if (tab === 'inv') {
            const list = L.list(), open = list.filter(i => L.status(i) !== 'paid'), over = list.filter(i => L.status(i) === 'overdue');
            body.innerHTML = list.length ? `<div class="ldtiles"><div><b>${F.eur(sum(open))}</b><small>${open.length} offen</small></div><div class="${over.length ? 'warn' : ''}"><b>${F.eur(sum(over))}</b><small>${over.length} überfällig</small></div><div><b>${F.eur(sum(list.filter(i => i.paid && new Date(i.paid).getFullYear() === year)))}</b><small>bezahlt ${year}</small></div></div>
            <div class="ldtab"><table><thead><tr><th>Nr.</th><th>Datum</th><th>Kunde</th><th class="r">Betrag</th><th>Fällig</th><th>Status</th><th></th></tr></thead><tbody>${list.map(i => { const st = L.status(i), lv = (i.reminders || []).length; return `<tr class="${st}"><td><b>${esc(i.no)}</b>${i.einvoice ? ' <small class="tag">E</small>' : ''}</td><td>${esc(i.date || '')}</td><td>${esc(i.customer || '')}</td><td class="r">${F.eur(i.total)}</td><td>${F.de(L.dueOf(i))}</td>
              <td>${st === 'paid' ? `<span class="st ok">bezahlt ${F.de(i.paid)}</span>` : st === 'overdue' ? `<span class="st bad">überfällig${lv ? ` · ${lv}× erinnert` : ''}</span>` : `<span class="st">${i.sent ? 'gesendet ' + F.de(i.sent) : 'offen'}</span>`}</td>
              <td class="ldact">${st === 'paid' ? '' : st === 'overdue' ? `<button class="btn sm primary" data-ld="remind" data-no="${esc(i.no)}">${['Erinnern', '1. Mahnung', '2. Mahnung', 'Mahnlauf'][Math.min(lv, 3)]}</button>` : i.doc && !i.sent ? `<button class="btn sm primary" data-ld="mail" data-no="${esc(i.no)}">Senden</button>` : ''}${st === 'paid' ? '' : `<button class="btn sm" data-ld="paid" data-no="${esc(i.no)}">Bezahlt</button>`}<button class="ibtn sm" data-ld="more" data-no="${esc(i.no)}" aria-label="Weitere Aktionen für ${esc(i.no)}">${ico('more')}</button></td></tr>`; }).join('')}</tbody></table></div>
            ${L.parseBank ? `<div class="unibar" style="margin-top:10px"><label class="btn" style="cursor:pointer">${ico('upload')}Kontoauszug abgleichen<input type="file" accept=".csv,.txt,.xml,.camt,text/csv,application/xml" data-bank hidden></label><span class="note">CSV oder CAMT aus dem Online-Banking: bezahlte Rechnungen werden erkannt</span>${over.length ? '<span style="flex:1"></span><button class="btn" data-x="dun">Mahnlauf …</button>' : ''}</div>` : ''}
            ${recHtml()}
            <p class="note">Rechnungen aus dem Assistenten landen automatisch hier. Gespeichert auf diesem Gerät.</p>`
              : '<p class="note">Noch keine Rechnungen. Erstelle eine mit „+ Rechnung“; sie erscheint dann hier mit Fälligkeit und Status.</p>' + recHtml();
          } else if (tab === 'off') {
            const list = L.offers.list();
            body.innerHTML = list.length ? `<div class="ldtab"><table><thead><tr><th>Nr.</th><th>Datum</th><th>Kunde</th><th class="r">Betrag</th><th>Status</th><th></th></tr></thead><tbody>${list.map(o => `<tr class="${o.state === 'declined' ? 'paid' : ''}"><td><b>${esc(o.no)}</b></td><td>${esc(o.date || '')}</td><td>${esc(o.customer || '')}</td><td class="r">${F.eur(o.total)}</td>
              <td>${o.state === 'accepted' ? `<span class="st ok">angenommen${o.answer && o.answer.name ? ' von ' + esc(o.answer.name) : ''}${o.invoice ? ' → ' + esc(o.invoice) : ''}</span>` : o.state === 'declined' ? '<span class="st">abgelehnt</span>' : `<span class="st">${o.sent ? 'gesendet ' + F.de(o.sent) : 'offen'}</span>`}</td>
              <td class="ldact">${o.state === 'open' && o.doc && !o.sent ? `<button class="btn sm" data-of="mail" data-no="${esc(o.no)}">Senden</button>` : ''}${o.state !== 'accepted' && o.state !== 'declined' && TP || o.state === 'accepted' && !o.invoice && TP ? `<button class="btn sm primary" data-of="convert" data-no="${esc(o.no)}">Zur Rechnung</button>` : ''}<button class="ibtn sm" data-of="more" data-no="${esc(o.no)}" aria-label="Weitere Aktionen für ${esc(o.no)}">${ico('more')}</button></td></tr>`).join('')}</tbody></table></div>
            <p class="note">„Zur Rechnung“ übernimmt Kunde und Positionen; du kannst vor dem Erstellen noch alles ändern.</p>`
              : '<p class="note">Noch keine Angebote. Erstelle eins mit „+ Angebot“ – angenommene Angebote werden mit einem Klick zur Rechnung.</p>';
          } else if (tab === 'cust') {
            const list = L.customers.list();
            body.innerHTML = `${list.length ? `<div class="ldtab"><table><thead><tr><th>Kunde</th><th class="r">Berechnet</th><th class="r">Offen</th><th class="r">Stunden</th><th class="r">pro Stunde</th><th></th></tr></thead><tbody>${list.map(c => { const s = L.project(c.id); return `<tr><td><button class="linkbtn" data-cu="view" data-id="${c.id}"><b>${esc(c.name)}</b></button><br><small class="note">${esc(c.email || (c.address || '').split('\n').slice(1).join(', '))}</small></td><td class="r">${F.eur(s.net)}</td><td class="r">${s.open ? F.eur(s.open) : ''}</td><td class="r">${s.hours ? fmtHrs(s.hours) : ''}</td><td class="r">${s.rate != null ? F.eur(s.rate) : ''}</td>
              <td class="ldact"><button class="btn sm" data-cu="view" data-id="${c.id}">Übersicht</button><button class="ibtn sm" data-cu="more" data-id="${c.id}" aria-label="Weitere Aktionen für ${esc(c.name)}">${ico('more')}</button></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">Noch keine Kunden. Kunden werden beim Erstellen von Rechnungen und Angeboten automatisch gespeichert, oder du legst sie hier an.</p>'}
              <div class="unibar" style="margin-top:10px"><button class="btn" data-cu="new">+ Kunde</button>${list.length ? '<button class="btn ghost" data-cu="csv">Als CSV</button>' : ''}</div>`;
          } else if (tab === 'bel') {
            body.innerHTML = '<p class="note">Belege werden gesammelt …</p>'; receiptsTab(body, year);
          } else if (tab === 'time') {
            const T = L.times, run = T.running(), CU = L.customers.list(), cn = cid => (L.customers.get(cid) || {}).name || 'ohne Kunde';
            const list = T.list().slice(0, 200), open = list.filter(t => t.end && !t.billed);
            const byC = new Map(); open.forEach(t => { const k = t.cid || ''; byC.set(k, (byC.get(k) || 0) + T.hours(t) * (t.rate || 0)); });
            const fmtH = h => String(h).replace('.', ',') + ' Std.';
            body.innerHTML = `<div class="unibar timer${run ? ' on' : ''}">${run ? `<b class="tclock" data-start="${run.start}">0:00:00</b><span>${esc(cn(run.cid))}${run.project ? ' · ' + esc(run.project) : ''}</span><button class="btn primary" data-tm="stop">Stopp</button>`
              : `<select class="field" id="tmC" aria-label="Kunde"><option value="">ohne Kunde</option>${CU.map(c => `<option value="${c.id}" ${c.id === lsGet('pdfwb.tm.cid') ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><input class="field" id="tmP" aria-label="Projekt oder Tätigkeit" placeholder="Projekt oder Tätigkeit" value="${esc(lsGet('pdfwb.tm.p') || '')}" style="flex:1;min-width:140px"><input class="field" id="tmR" aria-label="Stundensatz in Euro" inputmode="decimal" placeholder="€/Std." value="${esc(lsGet('pdfwb.tm.r') || '')}" style="width:90px"><button class="btn primary" data-tm="start">Start</button><button class="btn ghost" data-tm="add">+ Zeit nachtragen</button>`}</div>
              ${open.length ? `<div class="ldtiles">${[...byC.entries()].map(([c, v]) => `<div><b>${F.eur(v)}</b><small>${esc(cn(c || null))} · ${fmtH(open.filter(t => (t.cid || '') === c).reduce((a, t) => a + T.hours(t), 0))}</small>${TP ? `<button class="btn sm" data-tm="bill" data-c="${c}">Abrechnen</button>` : ''}</div>`).join('')}</div>` : ''}
              ${list.length ? `<div class="ldtab"><table><thead><tr><th>Datum</th><th>Kunde</th><th>Tätigkeit</th><th class="r">Dauer</th><th>Status</th><th></th></tr></thead><tbody>${list.map(t => `<tr class="${t.billed ? 'paid' : ''}"><td>${F.de(t.start)} <small class="note">${new Date(t.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</small></td><td>${esc(cn(t.cid))}</td><td>${esc(t.project || '')}</td><td class="r">${t.end ? fmtH(T.hours(t)) : 'läuft'}</td><td>${t.billed ? `<span class="st ok">abgerechnet ${esc(t.billed)}</span>` : '<span class="st">offen</span>'}</td><td class="ldact">${t.billed ? '' : `<button class="ibtn sm" data-tm="del" data-id="${t.id}" title="Löschen">${ico('trash')}</button>`}</td></tr>`).join('')}</tbody></table></div>`
                : '<p class="note">Starte die Uhr, wenn du für einen Kunden arbeitest. Die Zeiten werden auf Viertelstunden gerundet und mit einem Klick zur Rechnung.</p>'}`;
            const ck = body.querySelector('.tclock'); if (ck) { const tick = () => { if (!ck.isConnected) return; const s0 = Math.floor((Date.now() - +ck.dataset.start) / 1000); ck.textContent = `${Math.floor(s0 / 3600)}:${String(Math.floor(s0 / 60) % 60).padStart(2, '0')}:${String(s0 % 60).padStart(2, '0')}`; setTimeout(tick, 1000); }; tick(); }
          } else if (tab === 'tax') {
            body.innerHTML = `<div class="unibar"><label class="fld" style="margin:0"><span>Jahr</span><select class="field" id="txYear">${[0, 1, 2, 3].map(k => new Date().getFullYear() - k).map(y => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></label></div><div id="txOut"><p class="note">Belege werden gesammelt …</p></div>`;
            d.querySelector('#txYear').onchange = e => { year = +e.target.value; render(); };
            (async () => {
              const exp = await allReceipts(), klein = !!(TP && TP.profile().kleinunternehmer);
              const a = L.anlage(year, exp, { klein, vat: TP ? +String(TP.profile().vat || 19).replace(',', '.') || 19 : 19 }), out = d.querySelector('#txOut'); if (!out) return;
              d._anlage = a; d._exp = exp;
              out.innerHTML = (klein && L.ku ? kuBox(L.ku(year)) : '') + `<div class="ldtiles"><div><b>${F.eur(a.income)}</b><small>Betriebseinnahmen (${a.nInc} Rechnungen)</small></div><div><b>${F.eur(a.expense)}</b><small>Betriebsausgaben (${a.nExp} Belege)</small></div><div><b>${F.eur(a.profit)}</b><small>${a.profit >= 0 ? 'Gewinn' : 'Verlust'} ${year}</small></div></div>
                <div class="ldtab"><table><thead><tr><th>Kennzahl</th><th>Bezeichnung (Anlage EÜR)</th><th class="r">Betrag</th></tr></thead><tbody>${a.rows.map(r => `<tr${r.total ? ' class="tot"' : ''}><td>${r.kz}</td><td style="white-space:normal">${esc(r.label)}${r.info ? ' <small class="note">(nur Angabe, nicht in der Summe)</small>' : ''}</td><td class="r">${F.eur(r.amount)}</td></tr>`).join('')}</tbody></table></div>
                ${a.notes.length ? `<ul class="note txnotes">${a.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
                <p class="note"><b>Ausfüllhilfe, keine Steuerberatung.</b> ${klein ? 'Als Kleinunternehmer (§ 19 UStG) zählen Bruttobeträge.' : 'Netto und Umsatzsteuer getrennt; Vorsteuer aus den Belegen.'} Es zählen bezahlte Rechnungen und erfasste Belege (Zufluss-/Abflussprinzip). Abschreibungen, Privatanteile, Kfz und Arbeitszimmer fehlen. Kennzahlen nach dem Formular 2025 – vor der Abgabe in ELSTER prüfen.</p>
                <div class="unibar"><button class="btn" data-tx="pdf">Als PDF</button><button class="btn ghost" data-tx="csv">Buchungsliste (CSV)</button>${L.datev && window.WBFile ? '<button class="btn primary" data-tx="zip">Für den Steuerberater (ZIP mit DATEV)</button>' : ''}</div>`;
            })();
          }
        };
        const num = v => { const n = parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
        const custDialog = async (c = {}) => {
          const r = await dialog(`<h2>${c.id ? 'Kunde bearbeiten' : 'Neuer Kunde'}</h2><form>
            <label class="fld"><span>Name und Anschrift</span><textarea class="field area" name="address" rows="4" required placeholder="Firma GmbH&#10;z. Hd. Frau Muster&#10;Straße 1&#10;12345 Stadt">${esc(c.address || c.name || '')}</textarea></label>
            <div class="frow"><label class="fld"><span>E-Mail für Rechnungen</span><input class="field" name="email" type="email" value="${esc(c.email || '')}"></label><label class="fld"><span>Anrede</span><select class="field" name="formal"><option value="1">Sie</option><option value="0" ${c.formal === false ? 'selected' : ''}>du</option></select></label></div>
            <div class="frow"><label class="fld"><span>USt-IdNr.</span><input class="field" name="vatId" value="${esc(c.vatId || '')}"></label><label class="fld"><span>Leitweg-ID (Behörden)</span><input class="field" name="leitweg" value="${esc(c.leitweg || '')}"></label></div>
            <label class="fld"><span>Notiz</span><input class="field" name="note" value="${esc(c.note || '')}"></label>
            <div class="acts"><button type="button" class="btn" data-x="0">Abbrechen</button><button class="btn primary">Speichern</button></div></form>`, {
            wide: true,
            onOpen: (dd, cl) => { dd.querySelector('[data-x]').onclick = () => cl(null); dd.querySelector('form').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); cl({ address: String(f.get('address')).trim(), email: String(f.get('email')).trim(), formal: f.get('formal') === '1', vatId: String(f.get('vatId')).trim(), leitweg: String(f.get('leitweg')).trim(), note: String(f.get('note')).trim() }); }; },
          });
          if (r && r.address) L.customers.save({ ...c, ...r });
        };
        const newDoc = async (kind, pre) => { close(); const r = await TP.assistant(kind, pre || {}); if (r) { await importInvoice(r, false); toast(`${kind === 'invoice' ? 'Rechnung' : 'Angebot'} ${r.meta ? r.meta.no : ''} erstellt`); } ledgerDialog(kind === 'invoice' ? 'inv' : 'off'); };
        render();
        d.addEventListener('change', async e => {
          if (e.target.id === 'kuFounded') { lsSet('pdfwb.ku.founded', e.target.value.trim()); render(); return; }
          if (e.target.dataset.r) { const it = V.byId.get(e.target.closest('[data-item]').dataset.item), k = e.target.dataset.r, v = e.target.value.trim(), val = k === 'total' || k === 'vat' ? (v ? num(v) : null) : v; await ST.update(it.id, { receipt: { ...it.receipt, [k]: val } }); await refresh(); return; }
          if (e.target.matches('[data-rfile]')) { const fs = [...e.target.files]; let n = 0; for (const [i, f] of fs.entries()) { busy(`Beleg ${i + 1} von ${fs.length} wird gelesen …`); try { n += await takeReceipt(new Uint8Array(await f.arrayBuffer()), f.name, 'Hochgeladen'); } catch (er) { toast(`${f.name}: ${er.message || er}`); } } busy(false); await refresh(); if (n < fs.length) toast(`${fs.length - n} ${fs.length - n === 1 ? 'Datei war' : 'Dateien waren'} schon da oder nicht lesbar`); render(); return; }
          if (!e.target.matches('[data-bank]') || !e.target.files[0]) return;
          let tx; try { tx = L.parseBank(await e.target.files[0].text()); } catch (er) { toast('Kontoauszug nicht lesbar: ' + er.message); return; }
          const res = L.matchBank(tx), hits = res.filter(r => r.inv);
          if (!hits.length) { toast(`${tx.filter(t => t.amount > 0).length} Zahlungseingänge gelesen – keine passt zu einer offenen Rechnung.`); e.target.value = ''; return; }
          const ok = await dialog(`<h2>Zahlungseingänge zuordnen</h2><p class="lead">${hits.length} von ${res.length} Eingängen passen zu offenen Rechnungen. Häkchen setzen, was als bezahlt gelten soll.</p>
            <div class="ldtab"><table><thead><tr><th></th><th>Eingang</th><th>Von / Zweck</th><th class="r">Betrag</th><th>Rechnung</th></tr></thead><tbody>${hits.map((r, i) => `<tr><td><input type="checkbox" data-hit="${i}" ${r.sure ? 'checked' : ''}></td><td>${F.de(r.tx.date)}</td><td style="white-space:normal;max-width:320px"><b>${esc(r.tx.who || '')}</b><br><small class="note">${esc(r.tx.text.slice(0, 140))}</small></td><td class="r">${F.eur(r.tx.amount)}</td><td><b>${esc(r.inv.no)}</b> ${esc(r.inv.customer || '')}<br><small class="note">${esc(r.why)}</small></td></tr>`).join('')}</tbody></table></div>
            <div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="1">Als bezahlt markieren</button></div>`, {
            wide: true, onOpen: (dd, cl) => dd.addEventListener('click', ev => { const x = ev.target.closest('[data-x]'); if (x) cl(x.dataset.x === '1' ? $$('[data-hit]:checked', dd).map(c => +c.dataset.hit) : null); }),
          });
          e.target.value = '';
          if (ok && ok.length) { ok.forEach(i => L.update(hits[i].inv.no, { paid: +hits[i].tx.date, paidHow: 'bank' })); toast(`${ok.length} ${ok.length === 1 ? 'Rechnung' : 'Rechnungen'} als bezahlt markiert`); render(); }
        });
        d.addEventListener('click', async e => {
          const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; render(); return; }
          const b = e.target.closest('[data-ld]');
          if (b) {
            const no = b.dataset.no, inv = L.list().find(x => x.no === no); if (!inv) return; let k = b.dataset.ld;
            if (k === 'more') { const st = L.status(inv), q = b.getBoundingClientRect(); k = await showMenu([{ head: `Rechnung ${no}` }, ...(inv.doc && V.byId.get(inv.doc) ? [{ k: 'open', i: 'open', l: 'PDF öffnen' }, { k: 'mail', i: 'mail', l: inv.sent ? 'Erneut senden …' : 'Senden …' }] : []), ...(st === 'paid' ? [{ k: 'unpaid', i: 'restore', l: 'Wieder als offen führen' }] : [{ k: 'remind', i: 'clock', l: 'Erinnerung oder Mahnung …' }, ...(st === 'overdue' ? [{ k: 'nodun', i: 'close', l: inv.noDun ? 'Wieder im Mahnlauf' : 'Vom Mahnlauf ausnehmen' }] : [])]), ...(inv.data && TP ? [{ k: 'again', i: 'copy', l: 'Als Vorlage für eine neue' }] : []), '-', { k: 'del', i: 'trash', l: 'Aus der Liste entfernen', danger: true }], q.right - 230, q.bottom + 4); if (!k) return; }
            if (k === 'open') { close(); openDoc(inv.doc); return; }
            if (k === 'nodun') L.update(no, { noDun: !inv.noDun });
            if (k === 'paid') { const v = await promptDlg('Zahlungseingang', 'Bezahlt am', new Date().toLocaleDateString('de-DE'), 'Als bezahlt markieren'); if (!v) return; const p = F.pDate(v) || new Date(); L.update(no, { paid: +p }); }
            else if (k === 'unpaid') L.update(no, { paid: null });
            else if (k === 'mail') { mailInvoice(inv, 'invoice'); return; }
            else if (k === 'again') { newDoc('invoice', { ...inv.data }); return; }
            else if (k === 'del') { if (await confirmDlg('Aus der Liste entfernen?', `Rechnung ${no} wird nur aus dem Rechnungsbuch entfernt, das PDF bleibt.`, 'Entfernen', true)) L.remove(no); }
            else if (k === 'remind') {
              if (L.status(inv) !== 'overdue') { toast(`Rechnung ${no} ist erst am ${F.de(L.dueOf(inv))} fällig.`); return; }
              if (inv.noDun) L.update(no, { noDun: false });
              close(); dunningDialog(no); return;
            }
            render(); return;
          }
          const o = e.target.closest('[data-of]');
          if (o) {
            const of = L.offers.list().find(x => x.no === o.dataset.no); if (!of) return; let k = o.dataset.of;
            if (k === 'more') { const q = o.getBoundingClientRect(); k = await showMenu([{ head: `Angebot ${of.no}` }, ...(of.doc && V.byId.get(of.doc) ? [{ k: 'open', i: 'open', l: 'PDF öffnen' }, { k: 'mail', i: 'mail', l: of.sent ? 'Erneut senden …' : 'Senden …' }, ...(window.WBSync && of.state === 'open' ? [{ k: 'online', i: 'link', l: 'Link zum Online-Annehmen' }] : [])] : []), ...(of.state === 'open' ? [{ k: 'decline', i: 'close', l: 'Als abgelehnt markieren' }] : []), '-', { k: 'del', i: 'trash', l: 'Aus der Liste entfernen', danger: true }], q.right - 230, q.bottom + 4); if (!k) return; }
            if (k === 'open') { close(); openDoc(of.doc); return; }
            if (k === 'mail') { mailInvoice(of, 'offer'); return; }
            if (k === 'online') { offerOnline(of); return; }
            if (k === 'convert') { newDoc('invoice', { ...(of.data || { to: of.to }), fromOffer: of.no, service: '' }); return; }
            if (k === 'decline') L.offers.update(of.no, { state: 'declined' });
            if (k === 'del' && await confirmDlg('Angebot entfernen?', `${of.no} wird nur aus der Liste entfernt, das PDF bleibt.`, 'Entfernen', true)) L.offers.remove(of.no);
            render(); return;
          }
          const cu = e.target.closest('[data-cu]');
          if (cu) {
            const c = cu.dataset.id ? L.customers.get(cu.dataset.id) : null; let k = cu.dataset.cu;
            if (k === 'view' && c) { close(); customerDialog(c.id); return; }
            if (k === 'more' && c) { const q = cu.getBoundingClientRect(); k = await showMenu([{ head: c.name }, ...(TP ? [{ k: 'inv', i: 'euro', l: 'Neue Rechnung' }] : []), { k: 'edit', i: 'edit', l: 'Bearbeiten' }, '-', { k: 'del', i: 'trash', l: 'Entfernen', danger: true }], q.right - 230, q.bottom + 4); if (!k) return; }
            if (k === 'new') await custDialog();
            else if (k === 'edit' && c) await custDialog(c);
            else if (k === 'del' && c && await confirmDlg('Kunden entfernen?', `„${c.name}“ wird aus dem Adressbuch entfernt. Rechnungen bleiben.`, 'Entfernen', true)) L.customers.remove(c.id);
            else if (k === 'inv' && c) { newDoc('invoice', { cid: c.id, to: c.address, buyerEmail: c.email, buyerVatId: c.vatId, leitweg: c.leitweg, formal: c.formal }); return; }
            else if (k === 'csv') { const q = s => (/[;"\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : s); dl20(new TextEncoder().encode('﻿' + [['Name', 'Anschrift', 'E-Mail', 'USt-IdNr.', 'Leitweg-ID', 'Notiz'], ...L.customers.list().map(c => [c.name, (c.address || '').split('\n').slice(1).join(', '), c.email, c.vatId, c.leitweg, c.note])].map(r => r.map(q).join(';')).join('\r\n')), 'Kunden.csv', 'text/csv'); }
            render(); return;
          }
          const rc = e.target.closest('[data-rc]');
          if (rc) {
            const r = L.recurring.list().find(x => x.id === rc.dataset.id); if (!r) return;
            if (rc.dataset.rc === 'toggle') L.recurring.save({ ...r, on: !r.on });
            else if (rc.dataset.rc === 'del' && await confirmDlg('Wiederkehrende Rechnung beenden?', 'Es werden keine weiteren Rechnungen erstellt. Bisherige bleiben.', 'Beenden', true)) L.recurring.remove(r.id);
            else if (rc.dataset.rc === 'now') { busy('Rechnung wird erstellt …'); try { const res = await TP.fromRecurring(r); await importInvoice(res, false); toast(`Rechnung ${res.meta.no} erstellt`); } catch (er) { toast(er.message || String(er)); } busy(false); tab = 'inv'; }
            render(); return;
          }
          const tm = e.target.closest('[data-tm]');
          if (tm) {
            const T = L.times, k = tm.dataset.tm;
            if (k === 'start') { const c = d.querySelector('#tmC').value, pr = d.querySelector('#tmP').value.trim(), rt = String(d.querySelector('#tmR').value).replace(',', '.'); lsSet('pdfwb.tm.cid', c); lsSet('pdfwb.tm.p', pr); lsSet('pdfwb.tm.r', rt); T.start({ cid: c || null, project: pr, rate: +rt || 0 }); }
            else if (k === 'stop') { const r = T.stop(); toast(r ? `${String(T.hours(r)).replace('.', ',')} Std. erfasst` : 'Unter einer Minute – nicht gespeichert'); }
            else if (k === 'del' && await confirmDlg('Zeit löschen?', 'Der Eintrag wird entfernt.', 'Löschen', true)) T.remove(tm.dataset.id);
            else if (k === 'add') {
              const c = d.querySelector('#tmC').value, pr = d.querySelector('#tmP').value.trim(), rt = +String(d.querySelector('#tmR').value).replace(',', '.') || 0;
              const v = await promptDlg('Zeit nachtragen', 'Datum und Dauer, z. B. „15.12.2026 2,5“', new Date().toLocaleDateString('de-DE') + ' 1', 'Eintragen'); if (!v) return;
              const m = /^(\S+)\s+([\d,.]+)/.exec(v.trim()), day = m && F.pDate(m[1]), h = m && parseFloat(m[2].replace(',', '.'));
              if (!day || !(h > 0)) { toast('Bitte so eingeben: 15.12.2026 2,5'); return; }
              day.setHours(9, 0, 0, 0); T.save({ start: +day, end: +day + h * 36e5, cid: c || null, project: pr, rate: rt });
            } else if (k === 'bill') {
              const cid = tm.dataset.c || null, items = T.items(cid); if (!items.length) return;
              const c = cid ? L.customers.get(cid) : null; close();
              const r = await TP.assistant('invoice', { cid, to: c ? c.address : '', buyerEmail: c ? c.email : '', buyerVatId: c ? c.vatId : '', leitweg: c ? c.leitweg : '', formal: c ? c.formal : true, items: items.map(({ ids, ...it }) => it) });
              if (r) { T.markBilled(items.flatMap(i => i.ids), r.meta ? r.meta.no : 'Rechnung'); await importInvoice(r, false); toast(`Rechnung ${r.meta ? r.meta.no : ''} erstellt`); }
              ledgerDialog('time'); return;
            }
            render(); return;
          }
          const tx = e.target.closest('[data-tx]');
          if (tx && d._anlage) {
            if (tx.dataset.tx === 'pdf') { const bytes = await L.anlagePdf(d._anlage); const doc = await importBytes(bytes, `Ausfüllhilfe Anlage EÜR ${year}`, targetFolder()); close(); openDoc(doc.id); }
            else if (tx.dataset.tx === 'zip') {
              busy('Export wird gepackt …');
              try {
                const klein = !!(TP && TP.profile().kleinunternehmer), enc = t => new TextEncoder().encode('\ufeff' + t), files = [];
                const dv = L.datev(year, d._exp, { klein, berater: lsGet('pdfwb.datev.b') || '', mandant: lsGet('pdfwb.datev.m') || '' });
                files.push({ name: `EXTF_Buchungsstapel_${year}.csv`, bytes: new TextEncoder().encode(dv.csv) });
                files.push({ name: `EUER_${year}.csv`, bytes: enc(L.euer(year, d._exp).csv) });
                const inv = L.list().filter(i => (F.pDate(i.date) || new Date(0)).getFullYear() === year || (i.paid && new Date(i.paid).getFullYear() === year));
                files.push({ name: `Rechnungsausgangsbuch_${year}.csv`, bytes: enc([['Nr.', 'Datum', 'Kunde', 'Betrag', 'Bezahlt am'], ...inv.map(i => [i.no, i.date || '', i.customer || '', String(i.total).replace('.', ','), i.paid ? F.de(i.paid) : ''])].map(r => r.map(c => /[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(';')).join('\r\n')) });
                if (d._anlage) files.push({ name: `Ausfuellhilfe_Anlage_EUER_${year}.pdf`, bytes: await L.anlagePdf(d._anlage) });
                const safe = n => String(n).replace(/[\\/:*?"<>|]/g, '-');
                for (const i of inv) if (i.doc && V.byId.get(i.doc)) { try { const x = await ST.loadDoc(i.doc); files.push({ name: `Rechnungen/${safe(i.no)}.pdf`, bytes: x.sources[0].bytes }); } catch (er) { /* fehlt */ } }
                const seen = new Set();
                for (const r of d._exp) { const dd = F.pDate(r.date); if (!r.docId || seen.has(r.docId) || !dd || dd.getFullYear() !== year || !V.byId.get(r.docId)) continue; seen.add(r.docId); try { const x = await ST.loadDoc(r.docId); files.push({ name: `Belege/${safe(r.doc)}.pdf`, bytes: x.sources[0].bytes }); } catch (er) { /* fehlt */ } }
                const zip = WBFile.zip(files); busy(false);
                dl20(zip, `Steuerberater ${year}.zip`, 'application/zip');
                toast(`${files.length} Dateien gepackt · DATEV: ${dv.n} Buchungen (SKR03, vom Steuerberater prüfen lassen)`);
              } catch (er) { busy(false); console.error(er); toast('Export fehlgeschlagen: ' + er.message); }
            }
            else { const r = L.euer(year, d._exp); dl20(new TextEncoder().encode(r.csv), `EÜR ${year}.csv`, 'text/csv'); }
            return;
          }
          const re = e.target.closest('[data-re]');
          if (re) {
            const k = re.dataset.re, tr = re.closest('[data-item]'), id = tr && tr.dataset.item, it = id && V.byId.get(id);
            const upd = async (i, p) => { await ST.update(i.id, { receipt: { ...i.receipt, ...p } }); };
            if (k === 'setup') { close(); inboxSetup(); return; }
            if (k === 'open') { close(); openDoc(re.dataset.id); return; }
            if (k === 'ok') await upd(it, { check: false });
            else if (k === 'okall') { const l = V.items.filter(i => i.receipt && i.receipt.check && alive(i)), bad = l.filter(i => i.receipt.total == null || !F.pDate(i.receipt.date || '')); for (const i of l) if (!bad.includes(i)) await upd(i, { check: false }); if (bad.length) toast(`${bad.length} ${bad.length === 1 ? 'Beleg hat' : 'Belege haben'} noch kein Datum oder keinen Betrag`); }
            else if (k === 'more') { const q = re.getBoundingClientRect(), c = await showMenu([{ head: it.name }, { k: 'open', i: 'open', l: 'Beleg öffnen' }, { k: 'dup', i: 'copy', l: it.receipt.dup ? 'Kein Duplikat, mitzählen' : 'Als doppelt markieren' }, '-', { k: 'trash', i: 'trash', l: 'In den Papierkorb', danger: true }], q.right - 230, q.bottom + 4); if (!c) return; if (c === 'open') { close(); openDoc(id); return; } if (c === 'dup') await upd(it, { dup: !it.receipt.dup }); if (c === 'trash') await ST.trash([id]); }
            await refresh(); render(); return;
          }
          const x = e.target.closest('[data-x]'); if (!x) return;
          if (x.dataset.x === 'dun') { close(); dunningDialog(); return; }
          if (x.dataset.x === '0') { close(); renderContent(); }
          else if (x.dataset.x === 'newinv') newDoc('invoice');
          else if (x.dataset.x === 'newoff') newDoc('offer');
        });
        L.onChange(() => { if (d.isConnected && tab !== 'tax' && tab !== 'bel') render(); });
      },
    });
  }
  /* laufende Stundenerfassung oben in der Bibliothek (2.2) */
  function timeStrip() {
    const L = window.WBLedger, r = L && L.times && L.times.running(); if (!r || V.q) return '';
    const c = r.cid && L.customers.get(r.cid);
    return `<div class="unistrip" style="--mc:var(--accent)">${ico('clock')}<span><b>Zeit läuft</b> seit ${new Date(r.start).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} · ${esc(c ? c.name : 'ohne Kunde')}${r.project ? ' · ' + esc(r.project) : ''}</span><button class="btn sm primary" onclick="WBLedger.times.stop();this.closest('.unistrip').remove()">Stopp</button><button class="btn sm ghost" data-uni="time">Zeiten</button></div>`;
  }
  /* ---------- Mahnlauf (2.4): überfällige Rechnungen täglich prüfen, passende Stufe vorbereiten, auf Klick senden ---------- */
  function dunStrip() {
    const L = window.WBLedger; if (!L || !L.dunning || V.q || V.selecting || V.view.kind !== 'folder' || V.view.id) return '';
    const r = L.dunning().filter(x => x.ready); if (!r.length) return '';
    return `<div class="unistrip" style="--mc:var(--danger)">${ico('euro')}<span><b>${r.length === 1 ? `Rechnung ${esc(r[0].inv.no)} ist überfällig` : `${r.length} Rechnungen sind überfällig`}</b> · ${L.fmt.eur(r.reduce((s, x) => s + (+x.inv.total || 0), 0))} · ${r.length === 1 ? L.LEVEL[r[0].level] : 'Mahnlauf'} ist vorbereitet</span><button class="btn sm primary" data-uni="dun">Ansehen</button></div>`;
  }
  /* einmal am Tag melden (wenn Benachrichtigungen erlaubt sind) und die Leiste auffrischen */
  function dunDaily() {
    const L = window.WBLedger; if (!L || !L.dunning) return;
    const n = L.dunning().filter(x => x.ready).length, day = new Date().toDateString(); if (!n || lsGet('pdfwb.dun.seen') === day) return;
    lsSet('pdfwb.dun.seen', day);
    if ('Notification' in window && Notification.permission === 'granted') try { const x = new Notification('Mahnlauf vorbereitet', { body: `${n} ${n === 1 ? 'Rechnung ist' : 'Rechnungen sind'} überfällig.`, tag: 'pdfwb-dun' }); x.onclick = () => { focus(); x.close(); dunningDialog(); }; } catch (e) { /* Android-Browser: nur Leiste */ }
    if (!$('.dlg')) renderContent();
  }
  function dunText(inv, level, fee) {
    const L = window.WBLedger, P = (window.WBTemplates && WBTemplates.profile()) || {}, F = L.fmt, sie = inv.formal !== false, due = F.de(L.dueOf(inv)), dl = F.de(Date.now() + (level === 1 ? 10 : 7) * 864e5);
    const hi = sie ? 'Sehr geehrte Damen und Herren,' : `Hallo ${String(inv.customer || '').split(/[\s,]/)[0]},`, sum = F.eur((+inv.total || 0) + (+fee || 0));
    const body = level === 1
      ? `${sie ? 'sicher ist es Ihnen entgangen' : 'sicher ist es dir nur durchgerutscht'}: Die Rechnung ${inv.no} über ${F.eur(inv.total)} war am ${due} fällig und ist noch offen. ${sie ? 'Bitte überweisen Sie' : 'Bitte überweise'} den Betrag bis zum ${dl}.\n\n${sie ? 'Hat sich Ihre Zahlung' : 'Hat sich deine Zahlung'} mit dieser E-Mail überschnitten, ${sie ? 'betrachten Sie sie' : 'betrachte sie'} bitte als erledigt.`
      : `trotz Erinnerung ist die Rechnung ${inv.no} über ${F.eur(inv.total)} (fällig am ${due}) weiterhin offen. ${sie ? 'Bitte überweisen Sie' : 'Bitte überweise'} ${fee ? `${sum} (einschließlich ${F.eur(fee)} Mahngebühr)` : sum} bis zum ${dl}.${level === 3 ? ' Danach behalte ich mir weitere Schritte vor.' : ''}`;
    return `${hi}\n\n${body}\n\nDas Schreiben ${sie ? 'finden Sie' : 'findest du'} im Anhang.\n\nMit freundlichen Grüßen\n${P.name || P.company || ''}`;
  }
  const dunSubject = (inv, level) => `${window.WBLedger.LEVEL[level]} zur Rechnung ${inv.no}`;
  /* ein Schreiben erzeugen, ablegen und im Rechnungsbuch vermerken */
  async function dunCreate(inv, level, fee) {
    const L = window.WBLedger, bytes = await L.reminderPdf(inv, level, fee), src = inv.doc && V.byId.get(inv.doc);
    const doc = await importBytes(bytes, `${L.LEVEL[level]} ${inv.no} ${inv.customer || ''}`.trim(), src ? src.folder : targetFolder());
    return { bytes, doc, name: `${L.LEVEL[level]} ${inv.no}.pdf`.replace(/[\\/:*?"<>|]/g, '-') };
  }
  const dunMark = (no, level, fee, how, doc) => { const L = window.WBLedger, i = L.list().find(x => x.no === no); L.update(no, { reminders: [...(i.reminders || []), { at: Date.now(), level, fee, how, doc }] }); };
  async function dunningDialog(only) {
    const L = window.WBLedger, F = L.fmt, smtp = DESK && DESK.mail ? await DESK.mail({ op: 'config' }).catch(() => null) : null, canSend = !!(smtp && smtp.host);
    let list = L.dunning().filter(x => !only || x.inv.no === only);
    if (!list.length) { toast('Keine Rechnung ist überfällig. ✓'); return; }
    await dialog(`<h2>Mahnlauf</h2><p class="lead">Die Werkbank prüft jeden Tag, welche Rechnung überfällig ist, und schlägt die nächste Stufe vor. Verschickt wird nur, was du hier auslöst.</p><div id="dnBody"></div>
      <details class="morehints"><summary>Einstellungen</summary><div class="frow"><label class="fld"><span>Kulanz in Tagen</span><input class="field num" data-s="grace" inputmode="numeric" value="${L.dunCfg().grace}"></label><label class="fld"><span>Gebühr 1. Mahnung (€)</span><input class="field num" data-s="fee2" inputmode="decimal" value="${String(L.dunCfg().fee2).replace('.', ',')}"></label><label class="fld"><span>Gebühr 2. Mahnung (€)</span><input class="field num" data-s="fee3" inputmode="decimal" value="${String(L.dunCfg().fee3).replace('.', ',')}"></label></div>
        <label class="chkrow"><input type="checkbox" data-s="attach" ${L.dunCfg().attach ? 'checked' : ''}> Ursprüngliche Rechnung mit anhängen</label>
        ${DESK && DESK.mail ? `<button class="btn sm" data-d="smtp">Postausgang ${canSend ? 'ändern' : 'einrichten'}</button>` : ''}</details>
      <div class="acts"><button class="btn" data-d="x">Schließen</button><button class="btn${canSend ? '' : ' primary'}" data-d="pdf">Nur PDFs erstellen</button>${canSend ? '<button class="btn primary" data-d="send"></button>' : ''}</div>`, {
      wide: true,
      onOpen: (d, close) => {
        d.classList.add('xwide');
        const body = d.querySelector('#dnBody'), mailOf = i => i.email || ((i.cid && L.customers.get(i.cid)) || {}).email || '';
        const st = new Map(list.map(x => [x.inv.no, { on: x.ready || !!only && !x.end, level: x.level, fee: x.fee, email: mailOf(x.inv) }]));
        const render = () => {
          body.innerHTML = `<div class="ldtab"><table><thead><tr><th></th><th>Rechnung</th><th class="r">Offen</th><th>Überfällig</th><th>Schreiben</th><th>Gebühr €</th><th>E-Mail</th><th></th></tr></thead><tbody>${list.map(x => { const s = st.get(x.inv.no), rem = x.inv.reminders || [], last = rem[rem.length - 1]; return `<tr data-no="${esc(x.inv.no)}"><td><input type="checkbox" data-k="on" ${s.on ? 'checked' : ''} ${x.end ? 'disabled' : ''} aria-label="${esc(x.inv.no)} auswählen"></td><td><b>${esc(x.inv.no)}</b><br><small class="note">${esc(x.inv.customer || '')}</small></td><td class="r">${F.eur(x.inv.total)}</td><td>${x.days} ${x.days === 1 ? 'Tag' : 'Tage'}${last ? `<br><small class="note">${L.LEVEL[last.level] || ''} am ${F.de(last.at)}</small>` : ''}</td>
            <td>${x.end ? '<span class="note">Alle Stufen verschickt</span>' : `<select class="field in" data-k="level" aria-label="Stufe">${[1, 2, 3].map(n => `<option value="${n}" ${n === s.level ? 'selected' : ''}>${L.LEVEL[n]}</option>`).join('')}</select>${x.ready ? '' : `<br><small class="note">Vorschlag ab ${F.de(x.readyAt)}</small>`}`}</td><td><input class="field in num" data-k="fee" inputmode="decimal" value="${String(s.fee).replace('.', ',')}" ${x.end || s.level === 1 ? 'disabled' : ''} aria-label="Mahngebühr"></td><td><input class="field in" type="email" data-k="email" value="${esc(s.email)}" placeholder="fehlt" aria-label="E-Mail" style="min-width:150px"></td><td class="ldact"><button class="btn sm ghost" data-d="paid">Bezahlt</button></td></tr>`; }).join('')}</tbody></table></div>${list.some(x => x.end) ? '<p class="note">Nach der 2. Mahnung kommt als nächster Schritt meist ein gerichtlicher Mahnbescheid oder ein Inkassobüro. Das macht die Werkbank nicht.</p>' : ''}`;
          count();
        };
        const chosen = () => list.filter(x => !x.end && st.get(x.inv.no).on);
        const count = () => { const n = chosen().length, b = d.querySelector('[data-d=send]'), p = d.querySelector('[data-d=pdf]'); if (b) { b.textContent = n === 1 ? '1 Schreiben senden' : `${n} Schreiben senden`; b.disabled = !n; } p.disabled = !n; };
        render();
        d.addEventListener('change', e => {
          const t = e.target;
          if (t.dataset.s) { L.setDunCfg({ [t.dataset.s]: t.type === 'checkbox' ? t.checked : Math.max(0, +t.value.replace(',', '.') || 0) }); return; }
          const tr = t.closest('[data-no]'); if (!tr || !t.dataset.k) return; const s = st.get(tr.dataset.no), k = t.dataset.k;
          if (k === 'on') s.on = t.checked; else if (k === 'level') { s.level = +t.value; const c = L.dunCfg(); s.fee = s.level === 2 ? c.fee2 : s.level === 3 ? c.fee3 : 0; render(); } else if (k === 'fee') s.fee = Math.max(0, +t.value.replace(',', '.') || 0); else s.email = t.value.trim();
          count();
        });
        d.addEventListener('click', async e => {
          const b = e.target.closest('[data-d]'); if (!b) return; const k = b.dataset.d;
          if (k === 'x') { close(); renderContent(); return; }
          if (k === 'smtp') { close(); await smtpDialog(); dunningDialog(only); return; }
          if (k === 'paid') { const no = b.closest('[data-no]').dataset.no, v = await promptDlg('Zahlungseingang', 'Bezahlt am', new Date().toLocaleDateString('de-DE'), 'Als bezahlt markieren'); if (!v) return; L.update(no, { paid: +(F.pDate(v) || new Date()) }); list = list.filter(x => x.inv.no !== no); if (list.length) render(); else { close(); renderContent(); } return; }
          const rows = chosen(); if (!rows.length) return;
          if (k === 'send') { const bad = rows.find(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(st.get(x.inv.no).email)); if (bad) { toast(`Für ${bad.inv.no} fehlt eine gültige E-Mail-Adresse.`); return; } }
          const done = [], fail = [];
          for (const [i, x] of rows.entries()) {
            const s = st.get(x.inv.no); busy(`${k === 'send' ? 'Senden' : 'Erstellen'} … ${i + 1} von ${rows.length}`);
            let r = null;
            try {
              r = await dunCreate(x.inv, s.level, s.fee);
              if (k === 'send') {
                const att = [{ filename: r.name, bytes: r.bytes, type: 'application/pdf' }];
                if (L.dunCfg().attach && x.inv.doc && V.byId.get(x.inv.doc)) try { att.push({ filename: `Rechnung ${x.inv.no}.pdf`.replace(/[\\/:*?"<>|]/g, '-'), bytes: (await ST.loadDoc(x.inv.doc)).sources[0].bytes, type: 'application/pdf' }); } catch (er) { /* PDF fehlt: ohne */ }
                await DESK.mail({ op: 'send', to: s.email, subject: dunSubject(x.inv, s.level), text: dunText(x.inv, s.level, s.fee), attachments: att });
              }
              dunMark(x.inv.no, s.level, s.fee, k === 'send' ? 'smtp' : 'pdf', r.doc.id); done.push({ ...r, inv: x.inv, s });
            } catch (er) { console.error(er); fail.push(`${x.inv.no}: ${er.message || er}`); if (r && r.doc) await ST.destroy([r.doc.id]).catch(() => {}); }
          }
          busy(false); await refresh(); close();
          if (fail.length) toast(`${fail.length} nicht ${k === 'send' ? 'gesendet' : 'erstellt'} – ${fail[0]}`);
          if (k === 'send') { if (done.length) toast(`${done.length} ${done.length === 1 ? 'Schreiben' : 'Schreiben'} gesendet`); return; }
          if (done.length) dunMails(done);
        });
      },
    });
  }
  /* ohne eigenen Postausgang: je Schreiben PDF speichern und die Mail mit fertigem Text öffnen */
  function dunMails(done) {
    return dialog(`<h2>${done.length === 1 ? 'Schreiben erstellt' : `${done.length} Schreiben erstellt`}</h2><p class="lead">${done.length === 1 ? 'Es liegt' : 'Sie liegen'} in der Bibliothek. „E-Mail“ speichert das PDF und öffnet dein Mail-Programm mit dem fertigen Text; das PDF dort anhängen.</p>
      <div class="cllist">${done.map((r, i) => `<div class="clrow"><span class="t"><b>${esc(r.name.replace(/\.pdf$/, ''))}</b><small>${esc(r.inv.customer || '')}${r.s.email ? ' · ' + esc(r.s.email) : ''}</small></span><button class="btn sm" data-o="${i}">Öffnen</button><button class="btn sm primary" data-m="${i}">E-Mail</button></div>`).join('')}</div><div class="acts"><button class="btn primary" data-x>Fertig</button></div>`, {
      wide: true, onOpen: (d, close) => d.addEventListener('click', e => {
        const o = e.target.closest('[data-o]'), m = e.target.closest('[data-m]');
        if (o) { close(); openDoc(done[+o.dataset.o].doc.id); }
        else if (m) { const r = done[+m.dataset.m]; dl20(r.bytes, r.name, 'application/pdf'); location.href = `mailto:${encodeURIComponent(r.s.email)}?subject=${encodeURIComponent(dunSubject(r.inv, r.s.level))}&body=${encodeURIComponent(dunText(r.inv, r.s.level, r.s.fee))}`; m.textContent = 'Geöffnet ✓'; }
        else if (e.target.closest('[data-x]')) close();
      }),
    });
  }
  /* ---------- Projekt-Übersicht je Kunde (2.4): Angebote, Zeiten, Rechnungen, Zahlungen, tatsächlicher Stundenlohn ---------- */
  const fmtHrs = h => (Math.round(h * 100) / 100).toLocaleString('de-DE') + ' Std.';
  function customerDialog(cid) {
    const L = window.WBLedger, F = L.fmt;
    return dialog('<div id="pjBody"></div><div class="acts"><button class="btn" data-p="back">Alle Kunden</button><button class="btn primary" data-p="x">Fertig</button></div>', {
      wide: true,
      onOpen: (d, close) => {
        d.classList.add('xwide');
        const body = d.querySelector('#pjBody');
        const render = () => {
          const r = L.project(cid); if (!r) { close(); return; }
          const feed = [...r.offers.map(o => ({ at: +F.pDate(o.date) || o.created, t: `Angebot ${o.no}`, s: { open: 'offen', accepted: 'angenommen', declined: 'abgelehnt' }[o.state] || '', a: o.total, doc: o.doc })),
            ...r.invoices.map(i => ({ at: +F.pDate(i.date) || i.created, t: `Rechnung ${i.no}`, s: { paid: 'bezahlt', overdue: 'überfällig', open: 'offen' }[L.status(i)], a: i.total, doc: i.doc })),
            ...r.invoices.flatMap(i => (i.reminders || []).map(m => ({ at: m.at, t: `${L.LEVEL[m.level] || 'Mahnung'} ${i.no}`, s: m.how === 'smtp' ? 'gesendet' : 'erstellt', a: null, doc: m.doc }))),
            ...r.invoices.filter(i => i.paid).map(i => ({ at: i.paid, t: `Zahlung ${i.no}`, s: 'eingegangen', a: i.total, plus: true }))].sort((a, b) => b.at - a.at);
          body.innerHTML = `<h2>${esc(r.c.name)}</h2>${r.c.email || r.c.note ? `<p class="lead">${esc([r.c.email, r.c.note].filter(Boolean).join(' · '))}</p>` : ''}
            <div class="ldtiles four"><div><b>${F.eur(r.net)}</b><small>berechnet${r.invoices.some(i => +i.tax) ? ' (netto)' : ''}</small></div><div${r.open ? ' class="hl"' : ''}><b>${F.eur(r.open)}</b><small>noch offen</small></div><div><b>${fmtHrs(r.hours)}</b><small>gearbeitet</small></div><div><b>${r.rate != null ? F.eur(r.rate) : '–'}</b><small>${r.rate != null ? 'pro Stunde verdient' : 'pro Stunde: Zeiten fehlen'}</small></div></div>
            ${r.rate != null ? `<p class="note">Aus ${r.rated} ${r.rated === 1 ? 'Rechnung' : 'Rechnungen'} mit ${fmtHrs(r.ratedHours)}, vor Steuern und ohne Ausgaben.${r.unpaidRated ? ` ${r.unpaidRated === 1 ? 'Eine davon ist' : `${r.unpaidRated} davon sind`} noch nicht bezahlt.` : ''}${r.unrated ? ` ${r.unrated} ${r.unrated === 1 ? 'Rechnung zählt' : 'Rechnungen zählen'} nicht mit, weil keine Stunden erfasst sind.` : ''}${r.looseHours ? ` ${fmtHrs(r.looseHours)} gehören noch zu keiner Rechnung.` : ''}</p>` : ''}
            ${r.projects.length ? `<h3 class="lh">Projekte und Tätigkeiten</h3><div class="ldtab"><table><thead><tr><th>Projekt</th><th class="r">Stunden</th><th>Rechnungen</th><th class="r">Betrag</th><th class="r">pro Stunde</th><th></th></tr></thead><tbody>${r.projects.map((p, i) => `<tr><td><b>${esc(p.name)}</b></td><td class="r">${fmtHrs(p.hours)}</td><td>${p.invoices.map(esc).join(', ') || '–'}</td><td class="r">${p.invoices.length ? F.eur(p.net) : '–'}</td><td class="r">${p.rate != null ? F.eur(p.rate) : '–'}</td><td class="ldact">${p.open.length && r.invoices.length ? `<button class="btn sm ghost" data-p="assign" data-i="${i}" title="Zum Beispiel bei Festpreisen: Stunden zählen zu einer vorhandenen Rechnung">${fmtHrs(p.openHours)} zuordnen</button>` : p.open.length ? '<span class="st">offen</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="note">Noch keine Zeiten für diesen Kunden. Starte die Uhr unter „Zeiten“, dann siehst du hier, was die Stunde wirklich gebracht hat.</p>`}
            ${feed.length ? `<h3 class="lh">Verlauf</h3><div class="ldtab"><table><tbody>${feed.map(x => `<tr><td>${F.de(x.at)}</td><td>${x.doc && V.byId.get(x.doc) ? `<button class="linkbtn" data-p="doc" data-id="${x.doc}">${esc(x.t)}</button>` : esc(x.t)}</td><td><span class="st${x.s === 'überfällig' ? ' bad' : x.s === 'bezahlt' || x.plus ? ' ok' : ''}">${x.s}</span></td><td class="r">${x.a != null ? (x.plus ? '+ ' : '') + F.eur(x.a) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
        };
        render();
        d.addEventListener('click', async e => {
          const b = e.target.closest('[data-p]'); if (!b) return; const k = b.dataset.p;
          if (k === 'x') close();
          else if (k === 'back') { close(); ledgerDialog('cust'); }
          else if (k === 'doc') { close(); openDoc(b.dataset.id); }
          else if (k === 'assign') { const r = L.project(cid), p = r.projects[+b.dataset.i], q = b.getBoundingClientRect(), no = await showMenu([{ head: 'Stunden gehören zu …' }, ...r.invoices.slice(0, 12).map(i => ({ k: i.no, i: 'euro', l: `${i.no} · ${F.eur(i.total)}` }))], q.right - 230, q.bottom + 4); if (!no) return; L.times.markBilled(p.open, no); render(); }
        });
      },
    });
  }
  /* ---------- Belegeingang (2.4) ----------
   * Lieferantenrechnungen kommen über einen Bibliotheksordner „Belegeingang“, einen Ordner auf dem Rechner oder (Desktop-App)
   * ein Mail-Postfach herein, werden auf dem Gerät gelesen, benannt und nach „Belege/Jahr“ sortiert.
   * Der erkannte Beleg hängt am Dokument (item.receipt). In EÜR und Steuer zählt er erst, wenn er bestätigt ist. */
  const INKEY = 'pdfwb.inbox';
  const inCfg = () => { try { return { root: '', seen: {}, mail: null, ...JSON.parse(lsGet(INKEY) || '{}') }; } catch (e) { return { root: '', seen: {}, mail: null }; } };
  const inSet = p => { const c = { ...inCfg(), ...p }; lsSet(INKEY, JSON.stringify(c)); return c; };
  const RCATS = ['Büromaterial', 'Hardware', 'Software und Dienste', 'Telefon und Internet', 'Fahrtkosten', 'Reisekosten', 'Bewirtung', 'Porto', 'Fortbildung und Bücher', 'Werbung', 'Lebensmittel und Drogerie', 'Miete und Nebenkosten', 'Versicherung', 'Sonstiges'];
  const INNAME = 'Belegeingang';
  const folderBy = (name, parent = null) => folders().find(f => f.name === name && (f.parent || null) === parent && alive(f));
  async function ensureFolder(name, parent = null, extra = {}) { const f = folderBy(name, parent); if (f) return f.id; const n = await ST.createFolder({ name, parent, ...extra }); V.items.push(n); V.byId.set(n.id, n); return n.id; }
  const inboxFolder = () => ensureFolder(INNAME, null, { icon: 'folder', color: '#c27a00' });
  const itemReceipts = () => V.items.filter(i => i.kind === 'doc' && i.receipt && alive(i)).map(i => ({ ...i.receipt, item: i.id, docId: i.id, doc: i.name }));
  function inboxStrip() {
    if (V.q || V.selecting || V.view.kind !== 'folder' || V.view.id) return '';
    const n = itemReceipts().filter(r => r.check).length; if (!n) return '';
    return `<div class="unistrip" style="--mc:#c27a00">${ico('file')}<span><b>${n} ${n === 1 ? 'neuer Beleg' : 'neue Belege'}</b> erkannt und einsortiert, bitte kurz prüfen</span><button class="btn sm" data-uni="inbox">Prüfen</button></div>`;
  }
  async function sha(bytes) { const h = await crypto.subtle.digest('SHA-256', bytes); return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''); }
  /* Beleg lesen: eingebettete E-Rechnung ist am genauesten, dann Text, bei Scans Texterkennung auf dem Gerät */
  async function readReceipt(bytes) {
    await window.WBLazy.ready; if (!window.WBScan) await window.WBLazy.load('js/scan.js');
    const P = (window.WBTemplates && WBTemplates.profile()) || {}, own = [P.company, P.name].filter(Boolean);
    const pdf = await PDFJS.getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
    try {
      const x = window.WBEInvoice ? await WBEInvoice.fromPdf(pdf) : null;
      if (x) try { const m = WBEInvoice.parse(x.xml), tx = (m.taxes || [])[0]; return { merchant: (m.seller && m.seller.name) || '', date: m.date ? window.WBLedger.fmt.de(m.date) : '', total: m.gross || m.payable || null, vat: m.tax || 0, vatRate: tx ? tx.rate : null, no: m.no || '', pay: 'Überweisung', cat: WBScan.invoice((m.seller && m.seller.name) + '\n' + (m.lines || []).map(l => l.name).join('\n')).cat, via: 'E-Rechnung' }; } catch (e) { /* weiter mit dem Text */ }
      let { text } = await WBBatch.textOf(bytes, 3), via = 'Text';
      if (text.replace(/\s/g, '').length < 30 && window.WBTools) {
        const pg = await pdf.getPage(1), v0 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 1800 / Math.max(v0.width, v0.height) }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: cx, viewport: vp }).promise;
        try { text = (await Promise.race([WBTools.recognizeImage(c, 'deu'), new Promise((r, j) => setTimeout(() => j(new Error('Zeitüberschreitung')), 90000))])).text; via = 'Texterkennung'; } catch (e) { text = ''; via = 'nicht lesbar'; }
      }
      return { ...WBScan.invoice(text, own), via };
    } finally { pdf.destroy(); }
  }
  /* ein Dokument aus dem Eingang verarbeiten */
  async function receiptIntake(it, from) {
    const bytes = (await ST.loadDoc(it.id)).sources[0].bytes, F = window.WBLedger.fmt; let r;
    try { r = await readReceipt(bytes); } catch (e) { console.warn('Beleg', it.name, e); r = { merchant: '', date: '', total: null, cat: 'Sonstiges', via: 'nicht lesbar' }; }
    const dup = itemReceipts().find(x => x.item !== it.id && ((r.no && x.no === r.no && x.merchant === r.merchant) || (r.total != null && x.total === r.total && x.date === r.date && x.merchant === r.merchant && r.date)));
    const d = F.pDate(r.date || '') || new Date(it.createdAt || Date.now()), iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const base = await ensureFolder('Belege', null, { icon: 'folder', color: '#1f9d55' }), folder = await ensureFolder(String(d.getFullYear()), base, { color: '#1f9d55' });
    const name = r.merchant || r.total != null ? [iso, r.merchant, r.total != null ? F.eur(r.total).replace(/\s€/, ' EUR') : ''].filter(Boolean).join(' ').replace(/[\\/:*?"<>|]/g, '-') : it.name;
    await ST.update(it.id, { name, folder, receipt: { merchant: r.merchant || '', date: r.date || '', total: r.total, vat: r.vat == null ? null : r.vat, vatRate: r.vatRate == null ? null : r.vatRate, no: r.no || '', pay: r.pay || '', cat: r.cat || 'Sonstiges', via: r.via, from, file: it.name, check: true, dup: !!dup, hash: await sha(bytes), at: Date.now() } });
  }
  async function takeReceipt(bytes, name, from) {
    const h = await sha(bytes); if (itemReceipts().some(r => r.hash === h)) return 0; // dieselbe Datei war schon da
    const it = await importBytes(bytes, name, null); await receiptIntake(it, from); V.items = await ST.all(); V.byId = new Map(V.items.map(i => [i.id, i])); return 1;
  }
  let inBusy = false, inErr = '';
  async function inboxTick(manual) {
    if (inBusy || !window.WBLedger) return 0; inBusy = true; let n = 0; inErr = '';
    try {
      const c = inCfg();
      // 1. Bibliotheksordner (auch per Teilen, Handy oder Sync gefüllt)
      const f = folderBy(INNAME); if (f) for (const it of childrenOf(f.id).filter(i => i.kind === 'doc' && !i.missing && !i.receipt)) { await receiptIntake(it, 'Ordner'); n++; }
      // 2. Ordner auf dem Rechner
      if (c.root && DESK && DESK.fsOp) {
        const l = await DESK.fsOp({ op: 'list', root: c.root, rel: [] }), seen = { ...c.seen };
        for (const x of l.entries.filter(x => !x.dir && /\.pdf$/i.test(x.name) && seen[x.name] !== x.mtime && Date.now() - x.mtime > 4000)) {
          try { const r = await DESK.fsOp({ op: 'read', root: c.root, rel: [x.name] }); n += await takeReceipt(new Uint8Array(r.bytes), x.name, 'Rechner'); } catch (e) { console.warn('Belegeingang', x.name, e); }
          seen[x.name] = x.mtime; inSet({ seen });
        }
      }
      // 3. Mail-Postfach (nur lesend), höchstens alle 10 Minuten
      if (c.mail && c.mail.on && DESK && DESK.mail && (manual || Date.now() - (c.mail.at || 0) > 6e5)) {
        const r = await DESK.mail({ op: 'imap-fetch', box: c.mail.box, last: c.mail.last || null, validity: c.mail.validity || null, all: !!c.mail.all });
        for (const m of r.files) { try { n += await takeReceipt(new Uint8Array(m.bytes), m.name, `Mail von ${m.from}`); } catch (e) { console.warn('Mail-Beleg', m.name, e); } }
        inSet({ mail: { ...inCfg().mail, last: r.last, validity: r.validity, at: Date.now() } });
      }
    } catch (e) { inErr = e.message || String(e); console.warn('Belegeingang', e); } finally { inBusy = false; }
    if (n) { await refresh(); toast(`${n} ${n === 1 ? 'Beleg' : 'Belege'} erkannt und einsortiert`); }
    return n;
  }
  function inboxStart() { setTimeout(inboxTick, 3500); setInterval(inboxTick, 60000); }
  async function imapDialog() {
    const c = (await DESK.mail({ op: 'imap-config' }).catch(() => null)) || {}, m = inCfg().mail || {};
    await dialog(`<h2>Postfach für Belege</h2><p class="lead">Die App liest neue Mails nur, sie löscht und verschiebt nichts. Rechnungen im PDF-Anhang landen im Belegeingang. Am saubersten ist eine eigene Adresse oder ein Ordner, in den ein Filter deine Rechnungen legt.</p>
      <form><div class="frow"><label class="fld"><span>IMAP-Server</span><input class="field" name="host" value="${esc(c.host || '')}" placeholder="imap.gmx.net" required></label><label class="fld" style="max-width:110px"><span>Port</span><input class="field" name="port" value="${esc(String(c.port || 993))}" inputmode="numeric"></label></div>
      <div class="frow"><label class="fld"><span>Benutzer</span><input class="field" name="user" value="${esc(c.user || '')}" autocomplete="username" required></label><label class="fld"><span>Passwort (am besten App-Passwort)</span><input class="field" name="pass" type="password" placeholder="${c.hasPass ? '(gespeichert)' : ''}" autocomplete="new-password"></label></div>
      <label class="fld"><span>Mail-Ordner</span><input class="field" name="box" value="${esc(m.box || 'INBOX')}" list="imBoxes"><datalist id="imBoxes"></datalist></label>
      <label class="chkrow"><input type="checkbox" name="all" ${m.all ? 'checked' : ''}> Jeden PDF-Anhang übernehmen (sonst nur, wenn Betreff oder Dateiname nach Rechnung klingt)</label>
      <p class="note">Das Passwort liegt verschlüsselt auf diesem Rechner. Beim ersten Abruf werden die letzten 30 Tage geprüft.</p>
      <div class="acts">${c.host ? '<button type="button" class="btn ghost" data-s="del">Trennen</button>' : ''}<button type="button" class="btn" data-s="test">Testen</button><button class="btn primary">Speichern</button></div></form>`, {
      wide: true,
      onOpen: (d, close) => {
        const val = () => { const f = new FormData(d.querySelector('form')); return { host: String(f.get('host')).trim(), port: +f.get('port') || 993, user: String(f.get('user')).trim(), pass: String(f.get('pass')), box: String(f.get('box')).trim() || 'INBOX', all: !!f.get('all') }; };
        d.querySelector('form').onsubmit = async e => { e.preventDefault(); const v = val(); try { await DESK.mail({ op: 'imap-save', ...v }); const same = m.box === v.box && c.user === v.user && c.host === v.host; inSet({ mail: { ...(same ? m : {}), box: v.box, all: v.all, on: true, at: 0 } }); toast('Postfach verbunden, Belege werden abgerufen'); close(); inboxTick(true); } catch (er) { toast(er.message || String(er)); } };
        d.addEventListener('click', async e => {
          const b = e.target.closest('[data-s]'); if (!b) return;
          if (b.dataset.s === 'del') { await DESK.mail({ op: 'imap-save', host: '' }); inSet({ mail: null }); toast('Postfach getrennt'); close(); return; }
          b.disabled = true; b.textContent = 'Prüfe …';
          try { const r = await DESK.mail({ op: 'imap-test', ...val() }); d.querySelector('#imBoxes').innerHTML = r.boxes.map(x => `<option value="${esc(x)}">`).join(''); toast(`Verbindung klappt ✓ · ${r.boxes.length} Mail-Ordner zur Auswahl`); } catch (er) { toast('Fehler: ' + (er.message || er)); }
          b.disabled = false; b.textContent = 'Testen';
        });
      },
    });
  }
  /* Tab „Belege“ im Rechnungsbuch */
  async function receiptsTab(body, year) {
    const F = window.WBLedger.fmt, c = inCfg(), num = n => (n == null || n === '' ? '' : (+n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    const all = [...itemReceipts(), ...(await allReceipts(true)).filter(r => !r.item)], y = r => (F.pDate(r.date || '') || new Date(r.at || 0)).getFullYear();
    const list = all.filter(r => y(r) === year || r.check).sort((a, b) => (b.check || 0) - (a.check || 0) || (+F.pDate(b.date || '') || 0) - (+F.pDate(a.date || '') || 0)), ok = list.filter(r => !r.check && !r.dup), neu = list.filter(r => r.check);
    if (!body.isConnected) return;
    body.innerHTML = `<div class="ldtiles"><div><b>${F.eur(ok.reduce((s, r) => s + (+r.total || 0), 0))}</b><small>Ausgaben ${year} (${ok.length} Belege)</small></div><div${neu.length ? ' class="hl"' : ''}><b>${neu.length}</b><small>zu prüfen</small></div><div><b>${esc((Object.entries(ok.reduce((o, r) => { o[r.cat || 'Sonstiges'] = (o[r.cat || 'Sonstiges'] || 0) + (+r.total || 0); return o; }, {})).sort((a, b) => b[1] - a[1])[0] || ['–'])[0])}</b><small>größter Posten</small></div></div>
      <div class="unibar" style="margin-bottom:10px"><label class="btn primary" style="cursor:pointer">${ico('upload')}Belege hinzufügen<input type="file" accept="application/pdf,.pdf" multiple data-rfile hidden></label>${neu.length ? `<button class="btn" data-re="okall">Alle ${neu.length} bestätigen</button>` : ''}<span style="flex:1"></span><button class="btn ghost" data-re="setup">Automatischer Eingang${c.root || (c.mail && c.mail.on) ? ' ✓' : ' …'}</button></div>
      ${inErr ? `<p class="note" style="color:var(--danger)">Letzter Abruf: ${esc(inErr)}</p>` : ''}
      ${list.length ? `<div class="ldtab"><table><thead><tr><th>Datum</th><th>Händler</th><th>Kategorie</th><th class="r">Betrag €</th><th class="r">USt €</th><th></th></tr></thead><tbody>${list.map(r => r.item ? `<tr data-item="${r.item}" class="${r.check ? 'neu' : ''}${r.dup ? ' paid' : ''}"><td><input class="field in" data-r="date" value="${esc(r.date || '')}" placeholder="TT.MM.JJJJ" style="width:104px" aria-label="Datum"></td><td><input class="field in" data-r="merchant" value="${esc(r.merchant || '')}" placeholder="Händler" aria-label="Händler" style="width:100%"><small class="note bl" title="${esc(r.file || '')}">${r.dup ? '<b>doppelt?</b> zählt nicht · ' : ''}${esc([r.no && 'Nr. ' + r.no, r.from, r.via].filter(Boolean).join(' · '))}</small></td><td><select class="field in" data-r="cat" aria-label="Kategorie">${RCATS.map(k => `<option ${k === r.cat ? 'selected' : ''}>${k}</option>`).join('')}</select></td><td class="r"><input class="field in num" data-r="total" inputmode="decimal" value="${num(r.total)}" placeholder="fehlt" aria-label="Betrag"></td><td class="r"><input class="field in num" data-r="vat" inputmode="decimal" value="${num(r.vat)}" placeholder="–" aria-label="Umsatzsteuer"></td><td class="ldact">${r.check ? '<button class="btn sm primary" data-re="ok">Stimmt</button>' : ''}<button class="ibtn sm" data-re="more" aria-label="Mehr">${ico('more')}</button></td></tr>`
        : `<tr><td>${esc(r.date || '')}</td><td>${esc(r.merchant || '')}<br><small class="note">${esc(r.doc)}</small></td><td>${esc(r.cat || '')}</td><td class="r">${num(r.total)}</td><td class="r">${num(r.vat)}</td><td class="ldact"><button class="btn sm ghost" data-re="open" data-id="${r.docId}">Öffnen</button></td></tr>`).join('')}</tbody></table></div><p class="note">Bestätigte Belege zählen in EÜR, Steuer und DATEV-Export. Die Erkennung läuft auf deinem Gerät und kann sich irren, deshalb bitte Datum und Betrag vergleichen.</p>`
        : `<p class="note">Noch keine Belege für ${year}. Füge PDFs hinzu oder richte den automatischen Eingang ein.</p>`}`;
  }
  async function inboxSetup() {
    const c = inCfg(), im = DESK && DESK.mail ? await DESK.mail({ op: 'imap-config' }).catch(() => null) : null;
    await dialog(`<h2>Automatischer Belegeingang</h2><p class="lead">Rechnungen werden gelesen, benannt („2026-12-05 Hetzner 12,90 EUR“) und unter „Belege“ nach Jahr einsortiert.</p>
      <div class="srow"><span class="t"><b>Ordner „${INNAME}“ in der Bibliothek</b><small>Alles, was du hier hineinlegst oder vom Handy teilst, wird verarbeitet.</small></span><button class="btn" data-i="lib">Öffnen</button></div>
      ${DESK && DESK.fsOp ? `<div class="srow"><span class="t"><b>Ordner auf diesem Rechner</b><small>${c.root ? esc(c.root) : 'Neue PDFs aus einem Ordner übernehmen, z. B. vom Scanner'}</small></span>${c.root ? '<button class="btn ghost" data-i="noroot">Beenden</button> ' : ''}<button class="btn" data-i="root">${c.root ? 'Ändern' : 'Wählen …'}</button></div>` : ''}
      ${DESK && DESK.mail ? `<div class="srow"><span class="t"><b>Mail-Postfach</b><small>${im && im.host && c.mail ? `${esc(im.user)} · ${esc(c.mail.box)}${c.mail.at ? ' · zuletzt ' + fmtDate(c.mail.at) : ''}` : 'PDF-Rechnungen aus neuen Mails holen (IMAP, nur lesend)'}</small></span>${im && im.host && c.mail ? '<button class="btn" data-i="now">Jetzt abrufen</button> ' : ''}<button class="btn" data-i="mail">${im && im.host ? 'Ändern' : 'Verbinden …'}</button></div>` : '<p class="note">Ein Mail-Postfach und Ordner auf dem Rechner lassen sich nur mit der Desktop-App (Windows, Mac) anbinden, der Browser darf das nicht.</p>'}
      <div class="acts"><button class="btn primary" data-i="x">Fertig</button></div>`, {
      wide: true, onOpen: (d, close) => d.addEventListener('click', async e => {
        const b = e.target.closest('[data-i]'); if (!b) return; const k = b.dataset.i;
        if (k === 'x') close();
        else if (k === 'lib') { const id = await inboxFolder(); await refresh(); close(); $$('.scrim').forEach(s => s.remove()); go({ kind: 'folder', id }); }
        else if (k === 'noroot') { inSet({ root: '', seen: {} }); close(); toast('Ordner wird nicht mehr überwacht'); }
        else if (k === 'root') { const r = await DESK.folderPick(); if (!r || !r.path) return; inSet({ root: r.path, seen: {} }); close(); toast('Ordner verbunden'); inboxTick(true); }
        else if (k === 'mail') { close(); imapDialog(); }
        else if (k === 'now') { b.disabled = true; b.textContent = 'Rufe ab …'; const n = await inboxTick(true); b.disabled = false; b.textContent = 'Jetzt abrufen'; toast(inErr ? 'Abruf fehlgeschlagen: ' + inErr : n ? `${n} neue Belege` : 'Keine neuen Belege'); }
      }),
    });
  }
  /* ---------- Regeln: neue Dokumente automatisch verarbeiten ---------- */
  const RKEY = 'pdfwb.rules', WKEY = 'pdfwb.watch';
  const rulesGet = () => { try { return JSON.parse(lsGet(RKEY) || '[]'); } catch (e) { return []; } };
  const rulesSet = l => lsSet(RKEY, JSON.stringify(l));
  const match1 = (hay, cond) => !cond || cond.split(',').map(s => s.trim().toLowerCase()).filter(Boolean).some(c => hay.toLowerCase().includes(c));
  async function applyRules(doc, bytes, from = 'import') {
    const rules = rulesGet().filter(r => r.on && (r.from === 'any' || !r.from || r.from === from));
    if (!rules.length || !window.WBBatch) return 0;
    let info = { text: '' }; try { info = await window.WBBatch.textOf(bytes, 3); } catch (e) { /* Scan */ }
    let n = 0, name = doc.name, b = bytes;
    for (const r of rules) {
      if (!match1(name, r.name) || !match1(info.text, r.text)) continue;
      n++;
      if (r.ocr && window.WBTools && info.text.replace(/\s/g, '').length < 40) {
        try {
          const x = await window.WBTools.ocr(b, { mode: 'auto' });
          if (x.bytes) { const d = await ST.loadDoc(doc.id); const sid = 's' + Math.random().toString(36).slice(2, 10); await ST.saveDoc(doc.id, { state: null, sources: [{ id: sid, name: d.sources[0].name, bytes: x.bytes }], pages: doc.pages }); b = x.bytes; info = await window.WBBatch.textOf(b, 3); }
        } catch (e) { console.warn('Regel OCR', e); }
      }
      if (r.rename) { try { name = await window.WBBatch.guessName(b, name, r.rename, false); await ST.update(doc.id, { name }); } catch (e) { /* Name bleibt */ } }
      if (r.fav) await ST.update(doc.id, { fav: true });
      if (r.folder && V.byId.get(r.folder)) { try { await ST.move([doc.id], r.folder); } catch (e) { /* Ordner fehlt */ } }
      if (r.stop) break;
    }
    return n;
  }
  async function rulesDialog() {
    let rules = rulesGet();
    const W = (() => { try { return JSON.parse(lsGet(WKEY) || '{}'); } catch (e) { return {}; } })();
    const fopts = sel => `<option value="">– nicht verschieben –</option>${folders().filter(alive).map(f => `<option value="${f.id}" ${sel === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}`;
    await dialog(`<h2>Automatische Regeln</h2><p class="note">Neue PDFs (Import, Belegordner) werden geprüft. Passt eine Regel, wird sie ausgeführt. Mehrere Begriffe mit Komma trennen.</p><div id="ruBody"></div>
      ${DESK && DESK.fsOp ? `<h3 class="lh">Ordner überwachen</h3><p class="note" id="wInfo">${W.root ? `Überwacht: <b>${esc(W.root)}</b>${W.on ? '' : ' (pausiert)'}` : 'Neue PDFs aus einem Ordner (z. B. vom Scanner oder Downloads) automatisch importieren.'}</p><div class="row"><button class="btn" data-x="wpick">${W.root ? 'Anderen Ordner …' : 'Ordner wählen …'}</button>${W.root ? `<button class="btn" data-x="wtoggle">${W.on ? 'Pausieren' : 'Fortsetzen'}</button>` : ''}</div>` : ''}
      <div class="acts"><button class="btn" data-x="add">+ Regel</button><button class="btn primary" data-x="save">Speichern</button></div>`, {
      wide: true,
      onOpen: (d, close) => {
        const body = d.querySelector('#ruBody');
        const render = () => {
          body.innerHTML = rules.length ? rules.map((r, i) => `<div class="rule" data-i="${i}"><div class="rh"><label><input type="checkbox" data-f="on" ${r.on ? 'checked' : ''}> <input class="field" data-f="title" value="${esc(r.title || '')}" placeholder="Name der Regel"></label><button class="ibtn" data-del="${i}" title="Löschen">${ico('trash')}</button></div>
            <div class="rgrid"><label class="fld"><span>Wenn Dateiname enthält</span><input class="field" data-f="name" value="${esc(r.name || '')}" placeholder="z. B. scan, rechnung"></label><label class="fld"><span>und Text enthält</span><input class="field" data-f="text" value="${esc(r.text || '')}" placeholder="z. B. Rechnung, Invoice"></label>
            <label class="fld"><span>Quelle</span><select class="field" data-f="from"><option value="any" ${r.from === 'any' || !r.from ? 'selected' : ''}>alle neuen PDFs</option><option value="import" ${r.from === 'import' ? 'selected' : ''}>nur Import</option><option value="watch" ${r.from === 'watch' ? 'selected' : ''}>nur überwachter Ordner</option></select></label>
            <label class="fld"><span>Umbenennen nach</span><input class="field" data-f="rename" value="${esc(r.rename || '')}" placeholder="{datum} {art} {titel} – leer lassen: nicht"></label>
            <label class="fld"><span>Verschieben nach</span><select class="field" data-f="folder">${fopts(r.folder)}</select></label>
            <div class="rchk"><label><input type="checkbox" data-f="ocr" ${r.ocr ? 'checked' : ''}> Texterkennung bei Scans</label><label><input type="checkbox" data-f="fav" ${r.fav ? 'checked' : ''}> Favorit</label><label><input type="checkbox" data-f="stop" ${r.stop ? 'checked' : ''}> danach keine weitere Regel</label></div></div></div>`).join('') : '<p class="note">Noch keine Regel. Beispiel: Dateiname enthält „scan“ → Texterkennung, umbenennen nach „{datum} {art} {titel}“, verschieben nach „Belege“.</p>';
        };
        const read = () => { body.querySelectorAll('.rule').forEach(el => { const r = rules[+el.dataset.i]; el.querySelectorAll('[data-f]').forEach(inp => { r[inp.dataset.f] = inp.type === 'checkbox' ? inp.checked : inp.value.trim(); }); }); };
        render();
        d.addEventListener('click', async e => {
          const del = e.target.closest('[data-del]'); if (del) { read(); rules.splice(+del.dataset.del, 1); render(); return; }
          const x = e.target.closest('[data-x]'); if (!x) return;
          if (x.dataset.x === 'add') { read(); rules.push({ id: Date.now().toString(36), on: true, title: 'Neue Regel', from: 'any', name: '', text: '', rename: '{datum} {art} {titel}', ocr: true }); render(); }
          else if (x.dataset.x === 'save') { read(); rulesSet(rules); toast(`${rules.filter(r => r.on).length} Regeln aktiv`); close(); }
          else if (x.dataset.x === 'wpick') {
            const r = await DESK.folderPick(); if (!r || !r.path) return;
            let seen = {};
            try { const l = await DESK.fsOp({ op: 'list', root: r.path, rel: [] }); const imp = l.entries.filter(f => !f.dir && /\.pdf$/i.test(f.name)); if (imp.length && !await confirmDlg('Vorhandene PDFs?', `Im Ordner liegen schon ${imp.length} PDFs. Sollen sie auch importiert werden? Sonst werden nur neue übernommen.`, 'Auch importieren')) imp.forEach(f => { seen[f.name] = f.mtime; }); } catch (er) { toast(er.message || String(er)); return; }
            lsSet(WKEY, JSON.stringify({ root: r.path, on: true, seen })); toast('Ordner wird überwacht'); close(); watchStart(true);
          } else if (x.dataset.x === 'wtoggle') { const w = JSON.parse(lsGet(WKEY) || '{}'); w.on = !w.on; lsSet(WKEY, JSON.stringify(w)); close(); watchStart(true); }
        });
      },
    });
  }
  let watchT = 0, watchBusy = false;
  async function watchTick() {
    if (watchBusy) return; watchBusy = true;
    try {
      const w = JSON.parse(lsGet(WKEY) || '{}'); if (!w.root || !w.on || !DESK || !DESK.fsOp) return;
      const l = await DESK.fsOp({ op: 'list', root: w.root, rel: [] });
      const fresh = l.entries.filter(f => !f.dir && /\.(pdf)$/i.test(f.name) && w.seen[f.name] !== f.mtime && Date.now() - f.mtime > 4000);
      if (!fresh.length) return;
      let n = 0;
      for (const f of fresh) {
        try {
          const r = await DESK.fsOp({ op: 'read', root: w.root, rel: [f.name] });
          const doc = await importBytes(new Uint8Array(r.bytes), f.name, null);
          await applyRules(doc, new Uint8Array(r.bytes), 'watch'); n++;
        } catch (e) { console.warn('Ordner', f.name, e); }
        w.seen[f.name] = f.mtime;
      }
      lsSet(WKEY, JSON.stringify(w));
      if (n) { await refresh(); toast(`${n} ${n === 1 ? 'neue PDF' : 'neue PDFs'} aus dem überwachten Ordner übernommen`); }
    } catch (e) { console.warn('Ordner überwachen', e); }
    finally { watchBusy = false; }
  }
  function watchStart(now) { clearInterval(watchT); const w = (() => { try { return JSON.parse(lsGet(WKEY) || '{}'); } catch (e) { return {}; } })(); if (!w.root || !w.on || !DESK || !DESK.fsOp) return; watchT = setInterval(watchTick, 20000); if (now) setTimeout(watchTick, 500); }

  /* ---------- Als App installieren ---------- */
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; renderInstall(); });
  window.addEventListener('appinstalled', () => { installEvt = null; renderInstall(); toast('PDF Werkbank ist installiert'); });
  function renderInstall() {
    const b = $('#installBtn'); if (!b) return;
    b.hidden = DESK || standalone() || !(installEvt || isIOS());
    $('#installIco').innerHTML = ico('download');
    $('#installSub').textContent = isIOS() ? (/iPad|Macintosh/.test(navigator.userAgent) ? 'Auf den Home-Bildschirm des iPad' : 'Auf den Home-Bildschirm') : 'Eigenes Fenster, offline nutzbar';
  }
  async function installDialog() {
    if (installEvt) { installEvt.prompt(); try { await installEvt.userChoice; } catch (e) { /* egal */ } installEvt = null; renderInstall(); return; }
    const share = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';
    const safari = /CriOS|FxiOS|EdgiOS/.test(navigator.userAgent) ? '<p class="note" style="color:var(--warn)">Das klappt nur in <b>Safari</b>. Öffne diese Seite bitte in Safari.</p>' : '';
    await dialog(`<h2>Als App auf dem ${/iPhone/.test(navigator.userAgent) ? 'iPhone' : 'iPad'}</h2><p class="lead">Danach startet die Werkbank wie eine App: im Vollbild, mit eigenem Symbol, auch offline. Bibliothek, Sync und Pencil funktionieren wie gewohnt.</p>${safari}
      <ol class="steps"><li>Oben bzw. unten in Safari auf <span class="k">${share} Teilen</span> tippen.</li><li>Runterscrollen und <span class="k">＋ Zum Home-Bildschirm</span> wählen.</li><li>Oben rechts auf <span class="k">Hinzufügen</span> tippen.</li><li>Die Werkbank über das neue Symbol auf dem Home-Bildschirm öffnen.</li></ol>
      <p class="note">Hinweis: Die App auf dem Home-Bildschirm hat einen eigenen Speicher. Melde dich dort einmal unter <b>Sync</b> an, dann ist deine Bibliothek sofort da.</p>
      <div class="acts"><button class="btn primary" data-x="0">Verstanden</button></div>`, { onOpen: (d, close) => d.querySelector('[data-x]').onclick = () => close() });
  }

  /* ---------- Kontextmenü ---------- */
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  function showMenu(entries, x, y) {
    closeMenu();
    const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = entries.map(e => e === '-' ? '<hr>' : e.head ? `<div class="mh">${esc(e.head)}</div>` : `<button role="menuitem" data-k="${e.k}" class="${e.danger ? 'danger' : ''}">${ico(e.i)}${esc(e.l)}</button>`).join('');
    document.body.appendChild(m); menuEl = m;
    const r = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
    const first = m.querySelector('button'); if (first) first.focus();
    return new Promise(res => {
      // Pfeiltasten und Escape; am Fenster abgefangen, damit ein offener Dialog darunter offen bleibt
      const key = e => {
        if (!m.isConnected) { window.removeEventListener('keydown', key, true); return; }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); window.removeEventListener('keydown', key, true); closeMenu(); res(null); }
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const b = $$('button', m), i = b.indexOf(document.activeElement); b[(i + (e.key === 'ArrowDown' ? 1 : b.length - 1)) % b.length].focus(); }
      };
      window.addEventListener('keydown', key, true);
      m.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; closeMenu(); res(b.dataset.k); };
      setTimeout(() => document.addEventListener('pointerdown', function h(e) { if (!m.contains(e.target)) { document.removeEventListener('pointerdown', h, true); closeMenu(); res(null); } }, true));
    });
  }
  async function itemMenu(it, ev, anchor) {
    let x = 0, y = 0;
    if (ev && ev.clientX) { x = ev.clientX; y = ev.clientY; } else if (anchor) { const r = anchor.getBoundingClientRect(); x = r.left; y = r.bottom + 4; }
    else { const el = document.querySelector(`[data-id="${CSS.escape(it.id)}"]`); const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2 }; x = r.left + 20; y = r.top + 20; }
    const isF = it.kind === 'folder', trash = it.trashed;
    const entries = trash
      ? [{ head: it.name }, { k: 'restore', i: 'restore', l: 'Wiederherstellen' }, { k: 'destroy', i: 'trash', l: 'Endgültig löschen', danger: true }]
      : [{ head: it.name },
        { k: 'open', i: 'open', l: 'Öffnen' },
        isF ? { k: 'edit', i: 'palette', l: 'Name, Farbe und Symbol' } : { k: 'rename', i: 'edit', l: 'Umbenennen' },
        { k: 'fav', i: 'star', l: it.fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten' },
        { k: 'move', i: 'move', l: 'Verschieben …' },
        ...(isF ? [{ k: 'sub', i: 'plus', l: 'Unterordner erstellen' }] : [{ k: 'dup', i: 'copy', l: 'Duplizieren' }, { k: 'export', i: 'download', l: 'Als PDF exportieren' }, { k: 'wbexport', i: 'file', l: 'Als Werkbank-Datei (bearbeitbar) …' }, { k: 'collab', i: 'users', l: 'Gemeinsam bearbeiten …' }, { k: 'share', i: 'link', l: 'PDF-Link teilen …' }, { k: 'study', i: 'check', l: 'Lernkarten üben' }, ...(CL ? [{ k: 'cloudsave', i: 'cloud', l: 'In der Cloud speichern …' }] : [])]),
        '-', { k: 'trash', i: 'trash', l: 'Löschen', danger: true }];
    const k = await showMenu(entries, x, y);
    if (!k) return;
    switch (k) {
      case 'open': openItem(it); break;
      case 'edit': folderDialog(it); break;
      case 'rename': { const n = await promptDlg('Umbenennen', 'Name', it.name); if (n) { await ST.update(it.id, { name: n }); await refresh(); } break; }
      case 'fav': await ST.update(it.id, { fav: !it.fav }); await refresh(); break;
      case 'move': moveDialog([it.id]); break;
      case 'sub': folderDialog(null, it.id); break;
      case 'dup': await ST.duplicate(it.id); await refresh(); toast('Dupliziert'); break;
      case 'share': shareLink(it); break;
      case 'cloudsave': cloudSave([it.id]); break;
      case 'study': ST.markOpened(it.id); location.href = 'index.html?doc=' + encodeURIComponent(it.id) + '&study=1'; break;
      case 'collab': if (window.WBShare) window.WBShare.ownerDialog(it, { toast, busy, dialog, esc, ico }); break;
      case 'wbexport': {
        busy('Werkbank-Datei wird erstellt …');
        try {
          const blob = await ST.exportWerkbank(it.id), fname = it.name.replace(/[\\/:*?"<>|]/g, '-') + '.werkbank';
          busy(false);
          const file = new File([blob], fname, { type: blob.type });
          if (DESK && DESK.saveFile) { const r = await DESK.saveFile(fname, new Uint8Array(await blob.arrayBuffer())); if (r && r.path) toast('Gespeichert: ' + r.path); }
          else if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPad|iPhone|Android/.test(navigator.userAgent)) await navigator.share({ files: [file], title: it.name }).catch(() => {});
          else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Werkbank-Datei gespeichert · lässt sich verschicken und in PDF Werkbank öffnen'); }
        } catch (e) { busy(false); toast('Ging nicht: ' + (e.message || e)); }
        break;
      }
      case 'export': await ST.markOpened(it.id); location.href = 'index.html?doc=' + encodeURIComponent(it.id) + '&export=1'; break;
      case 'trash': await ST.trash([it.id]); await refresh(); toast(`„${it.name}“ in den Papierkorb gelegt`, [it.id]); break;
      case 'restore': await ST.restore([it.id]); await refresh(); toast('Wiederhergestellt'); break;
      case 'destroy': if (await confirmDlg('Endgültig löschen?', `„${it.name}“ wird auf allen Geräten gelöscht.`, 'Löschen', true)) { await ST.destroy([it.id]); await refresh(); } break;
    }
  }
  /* Download-Link für ein Dokument (7 Tage gültig), über den Cloud-Speicher */
  async function shareLink(it) {
    if (!SY || !SY.ready()) { toast('Zum Teilen bitte unten links unter „Sync“ anmelden.'); return; }
    busy('Link wird erstellt …');
    let url;
    try {
      if (it.missing) await SY.fetchDoc(it.id);
      const bytes = GD && GD.pdfOf ? await GD.pdfOf(await ST.get(it.id)) : null;
      if (!bytes) throw new Error('PDF konnte nicht erzeugt werden.');
      url = await SY.share(bytes, it.id, it.name);
    } catch (e) { busy(false); toast('Teilen fehlgeschlagen: ' + (e.message || e)); return; }
    busy(false);
    await dialog(`<h2>Link teilen</h2><p class="lead">Jeder mit diesem Link kann „${esc(it.name)}“ als PDF mit allen Markierungen herunterladen. Der Link gilt <b>7 Tage</b>.</p>
      <label class="fld"><span>Link</span><input class="field" id="shUrl" readonly value="${esc(url)}"></label>
      <div class="acts">${navigator.share ? '<button class="btn" data-x="native">Teilen …</button>' : ''}<button class="btn" data-x="0">Schließen</button><button class="btn primary" data-x="copy" autofocus>${ico('copy')}Kopieren</button></div>`, {
      onOpen: (d, close) => d.addEventListener('click', async e => {
        const b = e.target.closest('[data-x]'); if (!b) return;
        if (b.dataset.x === 'copy') { try { await navigator.clipboard.writeText(url); toast('Link kopiert'); } catch (x) { d.querySelector('#shUrl').select(); document.execCommand('copy'); toast('Link kopiert'); } close(); }
        else if (b.dataset.x === 'native') { try { await navigator.share({ title: it.name, url }); } catch (x) { /* abgebrochen */ } close(); }
        else close();
      }),
    });
  }
  /* ---------- Fotos und Scans → neues Dokument ---------- */
  let photoMode = lsGet('pdfwb.photomode') || 'scan';
  async function photosDialog() {
    if (!window.WBPhotos) return;
    const res = await dialog(`<h2>Aus Fotos oder Scan</h2><p class="lead">Jedes Bild wird eine Seite. Auf Tablet und Handy kannst du direkt die Kamera nehmen, z. B. für Arbeitsblätter, Tafelbilder oder Belege.</p>
      <div class="tabs" role="tablist" id="phMode">${[['scan', 'Scan (S/W)'], ['scancolor', 'Scan farbig'], ['photo', 'Foto']].map(([k, l]) => `<button type="button" role="tab" data-k="${k}" aria-selected="${k === photoMode}">${l}</button>`).join('')}</div>
      <label class="fld" style="margin-top:12px"><span>Name</span><input class="field" name="name" value="Scan ${new Date().toLocaleDateString('de-DE')}" maxlength="120"></label>
      <div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="1" autofocus>${ico('camera')}Bilder wählen …</button></div>`, {
      onOpen: (d, close) => {
        d.querySelector('#phMode').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; photoMode = b.dataset.k; lsSet('pdfwb.photomode', photoMode); $$('#phMode [data-k]', d).forEach(x => x.setAttribute('aria-selected', String(x === b))); };
        d.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) close(b.dataset.x === '1' ? { name: d.querySelector('[name=name]').value.trim() || 'Scan' } : null); });
      },
    });
    if (!res) return;
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.hidden = true;
    document.body.appendChild(inp);
    inp.onchange = async () => {
      const files = [...inp.files]; inp.remove(); if (!files.length) return;
      busy('Bilder werden aufbereitet …');
      try {
        const bytes = await window.WBPhotos.toPdf(files, { mode: photoMode });
        const doc = await importBytes(bytes, res.name, targetFolder());
        busy(false); await refresh();
        toast(`„${doc.name}“ mit ${files.length} ${files.length === 1 ? 'Seite' : 'Seiten'} angelegt`);
      } catch (e) { busy(false); console.error(e); toast(e.message || 'Die Bilder konnten nicht verarbeitet werden.'); }
    };
    inp.click();
  }

  /* ---------- Mehrere Dokumente als ZIP (Ordner mit Unterordnern bleiben erhalten) ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = u8 => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    const dt = new Date(), dosT = (dt.getHours() << 11) | (dt.getMinutes() << 5) | (dt.getSeconds() >> 1), dosD = ((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate();
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.bytes), n = f.bytes.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dosT, true); h.setUint16(12, dosD, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, f.bytes);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(12, dosT, true); c.setUint16(14, dosD, true); c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + n;
    }
    const csize = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }
  const zipSafe = s => String(s || 'Ohne Namen').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 120) || 'Ohne Namen';
  async function exportZip(ids) {
    const docs = [];
    for (const id of ids) {
      const it = V.byId.get(id); if (!it) continue;
      if (it.kind === 'doc') docs.push({ it, path: '' });
      else for (const d of await ST.descendants(id, V.items)) if (d.kind === 'doc' && !d.trashed) {
        const rel = pathOf(d.folder).slice(pathOf(d.folder).findIndex(f => f.id === id)).map(f => zipSafe(f.name)).join('/');
        docs.push({ it: d, path: rel + '/' });
      }
    }
    if (!docs.length) { toast('Keine Dokumente in der Auswahl.'); return; }
    const files = [], used = new Set(), failed = [];
    for (let i = 0; i < docs.length; i++) {
      const { it, path } = docs[i];
      busy(`PDF ${i + 1} von ${docs.length}: ${it.name} …`);
      try {
        if (it.missing && SY) await SY.fetchDoc(it.id);
        const bytes = await GD.pdfOf(await ST.get(it.id));
        let name = path + zipSafe(it.name) + '.pdf', k = 2;
        while (used.has(name.toLowerCase())) name = path + zipSafe(it.name) + ` (${k++}).pdf`;
        used.add(name.toLowerCase()); files.push({ name, bytes });
      } catch (e) { console.warn('ZIP', it.name, e); failed.push(it.name); }
    }
    busy(false);
    if (!files.length) { toast('Die PDFs konnten nicht erzeugt werden.'); return; }
    const blob = makeZip(files), fname = (docs.length === 1 && !docs[0].path ? zipSafe(docs[0].it.name) : 'PDF Werkbank ' + new Date().toLocaleDateString('de-DE')) + '.zip';
    if (DESK && DESK.saveFile) {
      const r = await DESK.saveFile(fname, new Uint8Array(await blob.arrayBuffer()));
      if (r && r.path) toast('Gespeichert: ' + r.path);
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      toast(`${files.length} ${files.length === 1 ? 'PDF' : 'PDFs'} als ZIP exportiert` + (failed.length ? ` · ${failed.length} ging nicht` : ''));
    }
    V.selecting = false; V.sel.clear(); renderContent();
  }

  async function emptyTrash() {
    if (!await confirmDlg('Papierkorb leeren?', 'Alle Elemente im Papierkorb werden auf allen Geräten endgültig gelöscht.', 'Leeren', true)) return;
    const n = await ST.emptyTrash(); await refresh(); toast(n + ' Element(e) gelöscht');
  }

  /* ---------- Komplette Sicherung in einer Datei (2.4) und „Was ist neu“ ---------- */
  const backupInfo = () => { const t = +lsGet('pdfwb.backup.at') || 0; return t ? 'Zuletzt ' + fmtDate(t) : 'Noch keine Sicherung erstellt'; };
  async function backupDialog() {
    await window.WBLazy.load('js/backup.js'); const B = window.WBBackup; if (!B) { toast('Die Sicherung konnte nicht geladen werden.'); return; }
    const mode = await dialog(`<h2>Komplette Sicherung</h2><p class="lead">Bibliothek mit allen Markierungen, Lernkarten und Aufnahmen, dazu Studium, Rechnungen und Einstellungen – in einer Datei, mit deinem Passwort verschlüsselt.</p>
      <div class="srow"><span class="t"><b>Sicherung erstellen</b><small>${esc(backupInfo())}</small></span><button class="btn primary" data-x="make">Erstellen …</button></div>
      <div class="srow"><span class="t"><b>Sicherung einspielen</b><small>Auf diesem oder einem neuen Gerät. Neuere Dokumente bleiben erhalten.</small></span><button class="btn" data-x="load">Datei wählen …</button></div>
      <p class="note">Nicht enthalten: KI-Schlüssel, Cloud- und Mail-Zugänge und dein Signatur-Zertifikat. Diese richtest du auf dem neuen Gerät neu ein.</p>
      <div class="acts"><button class="btn" data-x="">Schließen</button></div>`, { wide: true, onOpen: (d, close) => d.addEventListener('click', e => { const b = e.target.closest('[data-x]'); if (b) close(b.dataset.x || null); }) });
    if (mode === 'make') backupMake(B); else if (mode === 'load') backupLoad(B);
  }
  const pwDialog = (title, lead, twice, ok) => dialog(`<h2>${title}</h2><p class="lead">${lead}</p><form><label class="fld"><span>Passwort</span><input class="field" name="a" type="password" autocomplete="${twice ? 'new-password' : 'current-password'}" required ${twice ? 'minlength="8"' : ''} autofocus></label>${twice ? '<label class="fld"><span>Passwort wiederholen</span><input class="field" name="b" type="password" autocomplete="new-password" required></label><p class="note"><b>Ohne dieses Passwort lässt sich die Sicherung nicht öffnen.</b> Es lässt sich nicht zurücksetzen.</p>' : ''}<p class="note" data-err style="color:var(--danger)"></p><div class="acts"><button type="button" class="btn" data-x>Abbrechen</button><button class="btn primary">${ok}</button></div></form>`, {
    onOpen: (d, close) => { d.querySelector('[data-x]').onclick = () => close(null); d.querySelector('form').onsubmit = e => { e.preventDefault(); const f = e.target; if (twice && f.a.value !== f.b.value) { d.querySelector('[data-err]').textContent = 'Die Passwörter sind verschieden.'; return; } close(f.a.value); }; },
  });
  async function backupMake(B) {
    const pw = await pwDialog('Passwort für die Sicherung', 'Mindestens 8 Zeichen, am besten aus deinem Passwort-Manager.', true, 'Sicherung erstellen'); if (!pw) return;
    busy('Sicherung wird erstellt …');
    try {
      const blob = await B.create(pw, { onProgress: (n, all) => busy(`Sicherung wird erstellt … ${n} von ${all}`) }), i = blob.info, d = new Date();
      const name = `PDF Werkbank ${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.wbsicherung`;
      busy(false);
      if (DESK && DESK.saveFile && blob.size < 1.5e9) { const r = await DESK.saveFile(name, new Uint8Array(await blob.arrayBuffer())); if (!r || !r.path) return; }
      else { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] }) && /iPad|iPhone|Android/.test(navigator.userAgent)) { try { await navigator.share({ files: [f], title: name }); } catch (e) { if (e.name === 'AbortError') return; throw e; } } else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } }
      lsSet('pdfwb.backup.at', String(Date.now()));
      toast(`${i.docs} Dokumente gesichert (${fmtSize(blob.size)})${i.missing ? ` · ${i.missing} nur in der Cloud, nicht enthalten` : ''}`);
    } catch (e) { busy(false); console.error(e); toast('Sicherung fehlgeschlagen: ' + (e.message || e)); }
  }
  function backupLoad(B) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.wbsicherung,application/octet-stream';
    inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return;
      const pw = await pwDialog('Sicherung öffnen', esc(file.name), false, 'Öffnen'); if (!pw) return;
      busy('Sicherung wird geöffnet …'); let b; try { b = await B.open(file, pw); } catch (e) { busy(false); toast(e.message || String(e)); return; } busy(false);
      const i = b.info, l = b.localData, mine = l.invoices || l.modules;
      const go1 = await dialog(`<h2>Sicherung vom ${new Date(i.created).toLocaleDateString('de-DE')}</h2><p class="lead">${i.docs} Dokumente in ${i.folders} Ordnern, ${i.modules} Module, ${i.invoices} Rechnungen.</p>
        <p class="note">Dokumente werden ergänzt. Ist eins auf diesem Gerät neuer, bleibt deine Fassung.</p>
        <label class="chkrow"><input type="checkbox" id="bkS" ${mine ? '' : 'checked'}> Studium, Rechnungen, Kunden und Einstellungen aus der Sicherung übernehmen</label>
        ${mine ? `<p class="note" style="color:var(--danger)">Achtung: Hier sind schon ${[l.modules && `${l.modules} Module`, l.invoices && `${l.invoices} Rechnungen`].filter(Boolean).join(' und ')} gespeichert. Mit dem Häkchen werden sie ersetzt.</p>` : ''}
        <div class="acts"><button class="btn" data-x="0">Abbrechen</button><button class="btn primary" data-x="1">Einspielen</button></div>`, { onOpen: (d, close) => d.addEventListener('click', e => { const x = e.target.closest('[data-x]'); if (x) close(x.dataset.x === '1' ? { s: d.querySelector('#bkS').checked } : null); }) });
      if (!go1) return;
      busy('Sicherung wird geprüft …');
      try {
        const r = await b.restore({ settings: go1.s, onProgress: (n, all) => busy(`Wird eingespielt … ${n} von ${all}`) }); busy(false); await refresh();
        await dialog(`<h2>Eingespielt</h2><p class="lead">${r.docs} Dokumente und ${r.folders} Ordner übernommen${r.kept ? `, ${r.kept} waren hier schon gleich oder neuer` : ''}.${r.settings ? ' Studium, Rechnungen und Einstellungen sind übernommen.' : ''}</p><div class="acts"><button class="btn primary" data-x>Fertig</button></div>`, { onOpen: (d, close) => { d.querySelector('[data-x]').onclick = () => close(); } });
        if (r.settings) location.reload(); else if (SY && SY.ready()) SY.schedule();
      } catch (e) { busy(false); console.error(e); toast('Einspielen fehlgeschlagen: ' + (e.message || e)); await refresh(); }
    };
    inp.click();
  }
  function newsDialog() {
    lsSet('pdfwb.news', window.WB_VERSION);
    return dialog(`<h2>Neu in Version ${esc(String(window.WB_VERSION).replace(/\.0$/, ''))}</h2><dl class="news">${(window.WB_NEWS || []).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl><div class="acts"><button class="btn primary" data-x>Alles klar</button></div>`, { wide: true, onOpen: (d, close) => { d.querySelector('[data-x]').onclick = () => close(); } });
  }
  /* nach einem Update einmal auf die Neuerungen hinweisen (nicht beim allerersten Start) */
  function newsHint() {
    const v = window.WB_VERSION, was = lsGet('pdfwb.news'); if (!v || was === v) return;
    if (!was && !V.items.length) { lsSet('pdfwb.news', v); return; }
    lsSet('pdfwb.news', v); toastAct(`Aktualisiert auf Version ${v.replace(/\.0$/, '')}`, 'Was ist neu?', newsDialog);
  }
  /* ---------- Einstellungen: Darstellung, KI, Sync und Backup, App ---------- */
  function setTheme(v) {
    if (v === 'light' || v === 'dark') { document.documentElement.dataset.theme = v; lsSet('pdfwb.theme', v); }
    else { delete document.documentElement.dataset.theme; try { localStorage.removeItem('pdfwb.theme'); } catch (e) { /* egal */ } }
  }
  setTheme(lsGet('pdfwb.theme'));
  async function settingsDialog(tab = 'look') {
    const AI = window.WBAI;
    const tabs = [['look', 'Darstellung'], ...(AI ? [['ai', 'KI']] : []), ['backup', 'Sync und Backup'], ['app', 'App']];
    const th = lsGet('pdfwb.theme') || '';
    const sI = SY ? SY.info() : null, dI = GD ? GD.info() : null;
    const ver = DESK && DESK.version ? await DESK.version().catch(() => '') : '';
    await dialog(`<h2>Einstellungen</h2>
      <div class="stabs2" role="tablist">${tabs.map(([k, l]) => `<button type="button" role="tab" data-t="${k}" aria-selected="${k === tab}">${l}</button>`).join('')}</div>
      <div data-p="look">
        <div class="fld"><span>Farbschema</span></div>
        <div class="thm">${[['', 'Wie das System'], ['light', 'Hell'], ['dark', 'Dunkel']].map(([k, l]) => `<button type="button" data-th="${k}" aria-pressed="${k === th}">${l}</button>`).join('')}</div>
        <label class="fld"><span>Größe der Cover</span><input type="range" id="stTile" min="110" max="280" step="10" value="${tileSize()}" style="accent-color:var(--accent)"></label>
        <label class="chkrow"><input type="checkbox" id="stOcrAuto" ${lsGet('pdfwb.ocr.auto') !== '0' ? 'checked' : ''}> Scans beim Importieren automatisch durchsuchbar machen (im Hintergrund)</label>
        <label class="fld"><span>Sprache</span><select class="field notranslate" id="stLang"><option value="de">Deutsch</option><option value="en" ${window.WBI18n && WBI18n.lang === 'en' ? 'selected' : ''}>English (beta, teilweise)</option></select></label>
        <label class="fld"><span>Ansicht</span><select class="field" id="stLayout"><option value="grid"${V.layout === 'grid' ? ' selected' : ''}>Kacheln</option><option value="list"${V.layout === 'list' ? ' selected' : ''}>Liste</option></select></label>
      </div>
      ${AI ? `<div data-p="ai" hidden><p class="lead" style="margin-top:0">Der KI-Assistent im Editor fasst zusammen, beantwortet Fragen zum PDF, erstellt Lernkarten und liest Handschrift.</p><div id="stAI"></div></div>` : ''}
      <div data-p="backup" hidden>
        <div class="srow"><span class="t"><b>Komplette Sicherung</b><small>Alles in einer verschlüsselten Datei · ${esc(backupInfo())}</small></span><button type="button" class="btn" data-go="full">Öffnen</button></div>
        <div class="srow"><span class="t"><b>Geräte synchronisieren</b><small>${sI && sI.user ? esc(sI.user.email) + ' · ' + esc((sI.modes || {})[sI.mode] || '') : 'Nicht angemeldet'}</small></span><button type="button" class="btn" data-go="sync">Öffnen</button></div>
        <div class="srow"><span class="t"><b>Automatische Regeln</b><small>${rulesGet().filter(r => r.on).length} aktiv${DESK && DESK.fsOp ? ' · Ordner überwachen' : ''}</small></span><button type="button" class="btn" data-go="rules">Öffnen</button></div>
        <div class="srow"><span class="t"><b>Cloud-Dienste</b><small>${esc(cloudSummary().sub)}</small></span><button type="button" class="btn" data-go="cloud">Öffnen</button></div>
      </div>
      <div data-p="app" hidden>
        <div class="srow"><span class="t"><b>PDF Werkbank ${esc(ver || window.WB_VERSION || '')}</b><small>${DESK ? 'Desktop-App · aktualisiert sich selbst' : 'Webseite · meldet neue Versionen von selbst'}</small></span><button type="button" class="btn ghost" data-go="news">Was ist neu</button> <button type="button" class="btn" data-go="update">Nach Updates suchen</button></div>
        ${!DESK && !standalone() ? `<div class="srow"><span class="t"><b>Als App installieren</b><small>Vollbild, eigenes Symbol, offline</small></span><button type="button" class="btn" data-go="install">Anleitung</button></div>` : ''}
        ${DESK && DESK.defaultPdf ? `<div class="srow"><span class="t"><b>Standard-Programm für PDFs</b><small id="stDefState">wird geprüft …</small></span><button type="button" class="btn" data-go="default">Festlegen</button></div>` : ''}
        ${DESK && DESK.settings ? `<label class="fld"><span>Doppelklick auf eine PDF im Explorer/Finder</span><select class="field" id="stOpenMode"><option value="edit">Direkt öffnen und in der Datei speichern (wie Acrobat)</option><option value="library">In die Bibliothek importieren</option></select></label>` : ''}
        <div class="srow"><span class="t"><b>Fehlerprotokoll</b><small id="stDiag">${window.WBDiag ? WBDiag.count() + ' Einträge' : ''}</small></span>${DESK && DESK.showPath ? '<button type="button" class="btn" data-go="logs">Ordner</button> ' : ''}<button type="button" class="btn" data-go="diag">Kopieren</button> <button type="button" class="btn" data-go="report">Problem melden</button></div>
        ${DESK && DESK.showPath ? `<div class="srow"><span class="t"><b>Sicherheitskopien</b><small>Vor dem ersten Überschreiben einer Datei legt die App eine Kopie des Originals an (die letzten 30).</small></span><button type="button" class="btn" data-go="backups">Ordner öffnen</button></div>` : ''}
        <div class="srow"><span class="t"><b>Tastenkürzel</b><small>Strg/⌘ K öffnet die Befehlssuche, im Editor zeigt „?“ alle Kürzel</small></span></div>
      </div>
      <div class="acts"><button class="btn primary" data-x="0">Fertig</button></div>`, {
      wide: true,
      onOpen: (d, close) => {
        const show = t => { $$('[data-t]', d).forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === t))); $$('[data-p]', d).forEach(p => { p.hidden = p.dataset.p !== t; }); };
        show(tab);
        if (AI) AI.renderSetup(d.querySelector('#stAI'), { onChange: renderAIState });
        const sl = d.querySelector('#stLang'); if (sl && window.WBI18n) sl.onchange = () => WBI18n.set(sl.value);
        const oa = d.querySelector('#stOcrAuto'); if (oa) oa.onchange = () => lsSet('pdfwb.ocr.auto', oa.checked ? '1' : '0');
        d.addEventListener('click', e => {
          const t = e.target.closest('[data-t]'); if (t) { show(t.dataset.t); return; }
          const h = e.target.closest('[data-th]'); if (h) { setTheme(h.dataset.th); $$('[data-th]', d).forEach(x => x.setAttribute('aria-pressed', String(x === h))); return; }
          const g = e.target.closest('[data-go]');
          if (g && g.dataset.go === 'default') { makeDefaultPdf(d); return; }
          if (g && g.dataset.go === 'report') { close(); if (window.WBReport) WBReport.open(); return; }
          if (g && g.dataset.go === 'diag') { WBDiag.report().then(t => navigator.clipboard.writeText(t)).then(() => toast('Fehlerprotokoll kopiert'), () => toast('Kopieren nicht möglich')); return; }
          if (g && (g.dataset.go === 'logs' || g.dataset.go === 'backups')) { DESK.showPath(g.dataset.go); return; }
          if (g) { const k = g.dataset.go; close(); if (k === 'sync') syncDialog(); else if (k === 'full') backupDialog(); else if (k === 'news') newsDialog(); else if (k === 'drive') driveDialog(); else if (k === 'cloud') cloudHub(); else if (k === 'install') installDialog(); else if (k === 'rules') rulesDialog(); else if (k === 'update' && window.WBUpdate) WBUpdate.check(true); return; }
          if (e.target.closest('[data-x]')) close();
        });
        d.querySelector('#stTile').oninput = e => setTile(+e.target.value);
        if (DESK && DESK.defaultPdf) DESK.defaultPdf(false).then(r => { const el = d.querySelector('#stDefState'); if (el) el.textContent = r.isDefault ? 'PDF Werkbank öffnet alle PDFs ✓' : r.unsupported ? 'auf diesem System nicht möglich' : 'Noch ein anderes Programm' + (r.current ? ' (' + r.current + ')' : ''); }).catch(() => {});
        const om = d.querySelector('#stOpenMode');
        if (om) { DESK.settings().then(st => { om.value = st.openMode || 'edit'; }); om.onchange = () => { DESK.settings({ openMode: om.value }); toast(om.value === 'edit' ? 'PDFs öffnen sich direkt zum Bearbeiten' : 'PDFs werden in die Bibliothek importiert'); }; }
        if (window.WBDiag) WBDiag.storage().then(st => { const el = d.querySelector('#stDiag'); if (el && st) el.textContent = `${WBDiag.count()} Einträge · Speicher ${WBDiag.mb(st.usage)} von ${WBDiag.mb(st.quota)}`; });
        d.querySelector('#stLayout').onchange = e => { V.layout = e.target.value; lsSet('pdfwb.lib.layout', V.layout); renderContent(); const vg = $('#vGrid'), vl = $('#vList'); if (vg) vg.setAttribute('aria-pressed', String(V.layout === 'grid')); if (vl) vl.setAttribute('aria-pressed', String(V.layout === 'list')); };
      },
    });
  }
  /* Standard-PDF-Programm (Desktop) */
  async function makeDefaultPdf(d) {
    try {
      const r = await DESK.defaultPdf(true);
      const el = d && d.querySelector('#stDefState');
      if (r.done || r.isDefault) { toast('PDF Werkbank öffnet jetzt alle PDFs'); if (el) el.textContent = 'PDF Werkbank öffnet alle PDFs ✓'; DESK.settings({ askDefault: false }); return true; }
      if (r.settingsOpened) toast('In den Windows-Einstellungen bei „.pdf“ PDF Werkbank auswählen');
      else toast('Finder: Rechtsklick auf eine PDF › Informationen › Öffnen mit: PDF Werkbank › „Alle ändern …“');
      return false;
    } catch (e) { toast('Ging nicht: ' + (e.message || e)); return false; }
  }
  async function askDefaultPdf() {
    if (!DESK || !DESK.defaultPdf || !DESK.settings) return;
    const st = await DESK.settings(); if (!st.askDefault) return;
    const r = await DESK.defaultPdf(false).catch(() => null); if (!r || r.isDefault || r.unsupported) return;
    const bar = document.createElement('div'); bar.className = 'defbar';
    bar.innerHTML = `<span>${ico('file')}<b>PDFs immer mit PDF Werkbank öffnen?</b> Doppelklick öffnet die Datei direkt, Speichern schreibt in dieselbe Datei.</span><button class="btn primary" data-d="1">Als Standard festlegen</button><button class="btn" data-d="0">Nicht mehr fragen</button>`;
    document.body.appendChild(bar);
    bar.onclick = async e => {
      const b = e.target.closest('[data-d]'); if (!b) return;
      if (b.dataset.d === '1') await makeDefaultPdf();
      DESK.settings({ askDefault: false });
      bar.remove();
    };
  }
  function renderAIState() {
    const el = $('#aiState'); if (!el || !window.WBAI) return;
    const I = window.WBAI.info(); el.textContent = I.ready ? 'KI: ' + I.name : '';
  }

  /* ---------- Meldungen ---------- */
  function toast(msg, undoIds) {
    const t = document.createElement('div'); t.className = 'toast';
    t.innerHTML = esc(msg) + (undoIds ? ' <button class="btn ghost" style="height:26px;color:inherit;margin-left:8px;pointer-events:auto">Rückgängig</button>' : '');
    $('#toasts').appendChild(t);
    if (undoIds) t.querySelector('button').onclick = async () => { await ST.restore(undoIds); t.remove(); await refresh(); };
    setTimeout(() => t.remove(), undoIds ? 6000 : Math.max(3200, Math.min(9000, msg.length * 60)));
  }
  function toastAct(msg, label, run) {
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `${esc(msg)} <button class="btn ghost" style="height:26px;color:inherit;margin-left:8px;pointer-events:auto">${esc(label)}</button>`;
    $('#toasts').appendChild(t); t.querySelector('button').onclick = () => { t.remove(); run(); }; setTimeout(() => t.remove(), 12000);
  }
  function busy(msg) {
    let b = $('#busy');
    if (!msg) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.className = 'busy'; b.id = 'busy'; document.body.appendChild(b); }
    b.innerHTML = `<div>${esc(msg)}</div>`;
  }

  /* ---------- Bedienung ---------- */
  let refreshT = 0;
  async function refresh() { await load(); render(); }
  window.addEventListener('wb-lazy', () => { try { render(); } catch (e) { /* noch nicht geladen */ } });
  const refreshSoon = () => { clearTimeout(refreshT); refreshT = setTimeout(refresh, 120); };

  function bind() {
    // Symbole in festen Knöpfen
    $('#addFolderSide').innerHTML = ico('plus'); $('#menuBtn').innerHTML = ico('menu'); $('#searchIco').innerHTML = ico('search');
    $('#vGrid').innerHTML = ico('grid'); $('#vList').innerHTML = ico('list'); $('#selIco').innerHTML = ico('select'); $('#newIco').innerHTML = ico('plus');
    const setLayout = l => { V.layout = l; lsSet('pdfwb.lib.layout', l); $('#vGrid').setAttribute('aria-pressed', String(l === 'grid')); $('#vList').setAttribute('aria-pressed', String(l === 'list')); renderContent(); };
    $('#vGrid').onclick = () => setLayout('grid'); $('#vList').onclick = () => setLayout('list');
    $('#vGrid').setAttribute('aria-pressed', String(V.layout === 'grid')); $('#vList').setAttribute('aria-pressed', String(V.layout === 'list'));
    $('#menuBtn').onclick = () => $('#lib').classList.toggle('drawer');
    $('#lib').addEventListener('click', e => { if (e.target === $('#lib') && $('#lib').classList.contains('drawer')) closeDrawer(); });
    document.addEventListener('pointerdown', e => { if ($('#lib').classList.contains('drawer') && !e.target.closest('.side') && !e.target.closest('#menuBtn')) closeDrawer(); });
    $('#addFolderSide').onclick = () => folderDialog(null, V.view.kind === 'folder' ? V.view.id : null);
    $('#selectBtn').onclick = () => { V.selecting = !V.selecting; V.sel.clear(); renderContent(); };
    bindTileZoom();
    $('#newBtn').onclick = async e => {
      const r = e.currentTarget.getBoundingClientRect();
      const k = await showMenu([{ k: 'notebook', i: 'notebook', l: 'Neues Notizbuch' }, { k: 'import', i: 'upload', l: 'PDF importieren …' }, ...(window.WBTemplates ? [{ k: 'template', i: 'file', l: 'Aus Vorlage (Rechnung, Planer …) …' }] : []), { k: 'receipts', i: 'camera', l: 'Belegmappe (Quittungen scannen)' }, ...(window.WBBatch ? [{ k: 'batch', i: 'docs', l: 'Stapelverarbeitung …' }] : []), ...(CL ? [{ k: 'cloud', i: 'cloud', l: 'Aus der Cloud importieren …' }] : []), { k: 'photos', i: 'camera', l: 'Aus Fotos oder Scan …' }, { k: 'folder', i: 'folder', l: 'Neuer Ordner' }], r.right - 230, r.bottom + 6);
      if (k) newAction(k);
    };
    $('#fileIn').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) await importFiles(f); };
    let qT = 0;
    $('#search').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { V.q = e.target.value.trim(); render(); }, 120); });
    $('#syncBtn').onclick = syncDialog;
    $('#installBtn').onclick = installDialog; renderInstall();
    $('#setIco').innerHTML = ico('gear'); $('#setBtn').onclick = () => settingsDialog(); renderAIState();
    setTimeout(askDefaultPdf, 2500);
    if (window.WBDiag) setTimeout(() => WBDiag.checkSpace(m => toast(m)), 5000);
    if (GD || CL) { $('#driveBtn').onclick = () => { const sm = cloudSummary(); if (sm.s === 'auth' && GD && GD.info().status === 'auth' && !GD.info().desktop) { driveDialog(); return; } cloudHub(); }; if (GD) { GD.onStatus(renderCloud); GD.watch(); } if (CL) { CL.onStatus(renderCloud); CL.watch(); } } else $('#driveBtn').hidden = true;

    $('#nav').onclick = e => { const b = e.target.closest('[data-nav]'); if (!b) return; if (b.dataset.nav === 'learn') { learnDialog(); closeDrawer(); return; } if (b.dataset.nav === 'ask') { askLibrary(); closeDrawer(); return; } if (b.dataset.nav === 'ledger') { ledgerDialog(); closeDrawer(); return; } if (b.dataset.nav === 'uni') { uniDialog(); closeDrawer(); return; } go({ kind: b.dataset.nav, id: null }); };
    $('#tree').onclick = e => {
      const tw = e.target.closest('[data-tw]');
      if (tw) { const id = tw.dataset.tw; if (V.open.has(id)) V.open.delete(id); else V.open.add(id); saveOpen(); renderTree(); return; }
      const t = e.target.closest('[data-folder]'); if (t) go({ kind: 'folder', id: t.dataset.folder });
    };
    $('#tree').oncontextmenu = e => { const t = e.target.closest('[data-folder]'); if (!t) return; e.preventDefault(); itemMenu(V.byId.get(t.dataset.folder), e); };
    $('#crumbs').onclick = e => { const b = e.target.closest('[data-go]'); if (b && b !== $('#crumbs').lastElementChild) go({ kind: 'folder', id: b.dataset.go || null }); };

    const content = $('#content');
    content.addEventListener('click', e => {
      const ft = e.target.closest('[data-ft]');
      if (ft) { const it = V.byId.get(ft.dataset.ft); if (it && it.missing) openDoc(it.id); else openAt(ft.dataset.ft, ft.dataset.page, V.q); return; }
      const more = e.target.closest('[data-more]');
      if (more) { e.stopPropagation(); itemMenu(V.byId.get(more.dataset.more), null, more); return; }
      const t = e.target.closest('[data-id]'); if (!t) return;
      const it = V.byId.get(t.dataset.id);
      if (V.selecting || e.ctrlKey || e.metaKey || e.shiftKey) { if (!V.selecting) { V.selecting = true; } toggleSel(it.id); return; }
      openItem(it);
    });
    content.addEventListener('keydown', e => {
      const t = e.target.closest('[data-id]'); if (!t) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.click(); }
    });
    content.addEventListener('contextmenu', e => { const t = e.target.closest('[data-id]'); if (!t) return; e.preventDefault(); itemMenu(V.byId.get(t.dataset.id), e); });
    // langes Drücken auf Touch-Geräten = Menü
    let lp = null;
    content.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      const t = e.target.closest('[data-id]'); if (!t || e.target.closest('[data-more]')) return;
      lp = { x: e.clientX, y: e.clientY, t: setTimeout(() => { lp = null; navigator.vibrate && navigator.vibrate(10); itemMenu(V.byId.get(t.dataset.id), { clientX: e.clientX, clientY: e.clientY }); t.addEventListener('click', ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true }); }, 520) };
    });
    const cancelLp = e => { if (lp && (!e || e.type !== 'pointermove' || Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10)) { clearTimeout(lp.t); lp = null; } };
    content.addEventListener('pointermove', cancelLp); content.addEventListener('pointerup', () => cancelLp()); content.addEventListener('pointercancel', () => cancelLp());

    // Ziehen und Ablegen: Elemente in Ordner, Dateien aus dem System importieren
    let dragIds = null;
    document.addEventListener('dragstart', e => {
      const t = e.target.closest && e.target.closest('[data-id],[data-folder]'); if (!t) return;
      const id = t.dataset.id || t.dataset.folder;
      dragIds = V.sel.has(id) ? [...V.sel] : [id];
      e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-werkbank', dragIds.join(','));
      t.classList.add('dragging');
    });
    document.addEventListener('dragend', () => { dragIds = null; $$('.dragging').forEach(x => x.classList.remove('dragging')); $$('.drop').forEach(x => x.classList.remove('drop')); });
    const isFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
    let dzT = 0;
    document.addEventListener('dragover', e => {
      const tgt = e.target.closest && e.target.closest('[data-drop]');
      if (dragIds) {
        $$('.drop').forEach(x => { if (x !== tgt) x.classList.remove('drop'); });
        if (tgt && !dragIds.includes(tgt.dataset.drop)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; tgt.classList.add('drop'); }
        return;
      }
      if (isFiles(e)) { e.preventDefault(); $('#dropzone').hidden = false; clearTimeout(dzT); dzT = setTimeout(() => { $('#dropzone').hidden = true; }, 160); }
    });
    document.addEventListener('drop', async e => {
      const tgt = e.target.closest && e.target.closest('[data-drop]');
      if (dragIds) {
        e.preventDefault();
        if (tgt) { const to = tgt.dataset.drop || null; try { await ST.move(dragIds, to); toast(`Verschoben nach „${to ? V.byId.get(to).name : 'Dokumente'}“`); } catch (x) { toast(x.message); } V.sel.clear(); V.selecting = false; await refresh(); }
        dragIds = null; return;
      }
      if (isFiles(e)) { e.preventDefault(); $('#dropzone').hidden = true; await importFiles(e.dataTransfer.files, tgt ? (tgt.dataset.drop || null) : targetFolder()); }
    });

    // Tastatur
    document.addEventListener('keydown', e => {
      if (e.target.closest('input,textarea,select,.scrim')) { if (e.key === 'Escape' && e.target.id === 'search') { e.target.value = ''; V.q = ''; render(); } return; }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'n' && e.shiftKey) { e.preventDefault(); newAction('folder'); }
      else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); newAction('notebook'); }
      else if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); newAction('import'); }
      else if (mod && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#search').focus(); }
      else if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); V.selecting = true; currentItems().forEach(i => V.sel.add(i.id)); renderContent(); }
      else if (e.key === 'Escape') { if (V.selecting) { V.selecting = false; V.sel.clear(); renderContent(); } closeMenu(); }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && (V.sel.size || document.activeElement.closest('[data-id]'))) {
        if (e.key === 'Backspace' && !V.sel.size && !e.metaKey) return;
        e.preventDefault();
        const ids = V.sel.size ? [...V.sel] : [document.activeElement.closest('[data-id]').dataset.id];
        if (V.view.kind === 'trash') return;
        ST.trash(ids).then(() => { V.sel.clear(); V.selecting = false; refresh(); toast(ids.length === 1 ? 'In den Papierkorb gelegt' : `${ids.length} Elemente in den Papierkorb gelegt`, ids); });
      } else if (e.key === 'F2') { const t = document.activeElement.closest('[data-id]'); if (t) itemMenu(V.byId.get(t.dataset.id)); }
      else if (e.key === 'Backspace' && V.view.kind === 'folder' && V.view.id) { e.preventDefault(); go({ kind: 'folder', id: (V.byId.get(V.view.id) || {}).parent || null }); }
    });

    // Änderungen aus Editor, anderen Tabs und vom Abgleich
    ST.onChange(refreshSoon);
    if (SY) SY.onStatus(I => { renderSync(I); });

    // Desktop-App: Dateien aus dem System (Doppelklick auf PDF, Menü)
    if (DESK) {
      setTimeout(() => DESK.ready && DESK.ready(), 0);
      DESK.onOpenFiles && DESK.onOpenFiles(async files => {
        const docs = [];
        for (const f of files) docs.push(await importBytes(new Uint8Array(f.bytes), f.name, targetFolder()));
        await refresh();
        if (docs.length === 1) openDoc(docs[0].id); else if (docs.length) toast(`${docs.length} PDFs importiert`);
      });
      DESK.onMenu && DESK.onMenu(k => { if (k === 'new-notebook') newAction('notebook'); else if (k === 'import') newAction('import'); else if (k === 'new-folder') newAction('folder'); else if (k === 'sync') syncDialog(); else if (k === 'find') $('#search').focus(); else if (k === 'library') go({ kind: 'folder', id: null }); else if (k === 'drive') driveDialog(); });
    }
  }

  /* Befehlspalette: Aktionen, Ordner und Dokumente */
  function paletteProvider(q) {
    const A = (label, run, hint, keys) => ({ group: 'Aktion', label, run, hint, keys });
    const out = [
      A('Neues Notizbuch', () => newAction('notebook'), DESK ? '' : 'Strg+N', 'erstellen leer papier'),
      A('PDF importieren', () => newAction('import'), 'Strg+O', 'öffnen hochladen datei'),
      A('Neuer Ordner', () => newAction('folder'), 'Strg+Umschalt+N', 'erstellen'),
      A('Dokumente (oberste Ebene)', () => go({ kind: 'folder', id: null }), '', 'start home bibliothek'),
      A('Zuletzt geöffnet', () => go({ kind: 'recent', id: null })),
      A('Favoriten', () => go({ kind: 'fav', id: null })),
      A('Papierkorb', () => go({ kind: 'trash', id: null })),
      A('Geräte synchronisieren', syncDialog, '', 'sync konto anmelden cloud'),
      A('Backup in Google Drive', driveDialog, '', 'drive sichern'),
      A('Alle auswählen', () => { V.selecting = true; currentItems().forEach(i => V.sel.add(i.id)); renderContent(); }, 'Strg+A'),
      A(V.layout === 'grid' ? 'Als Liste anzeigen' : 'Als Kacheln anzeigen', () => (V.layout === 'grid' ? $('#vList') : $('#vGrid')).click(), '', 'ansicht'),
      A('In allen Dokumenten suchen', () => $('#search').focus(), 'Strg+F', 'volltext suche'),
      ...(window.WBLedger ? [A('Mahnlauf', () => dunningDialog(), '', 'mahnung zahlungserinnerung überfällig rechnung'), A('Belege und Belegeingang', () => ledgerDialog('bel'), '', 'ausgaben quittung lieferant rechnung eingang mail postfach'), ...WBLedger.customers.list().map(c => A(`Kunde ${c.name}`, () => customerDialog(c.id), '', 'projekt übersicht stundenlohn'))] : []),
      A('Nach Updates suchen', () => { if (window.WBUpdate) WBUpdate.check(true); }, '', 'update version aktualisieren'),
      A('Studium: Module, Noten, Stundenplan', () => uniDialog(), '', 'uni semester modul note ects klausur prüfung stundenplan ics vorlesung'),
      ...(UNI ? [A('Klausurphase: Countdown und schwache Themen', () => countdownDialog(), '', 'prüfung klausur countdown schwächen analyse lernen'), ...UNI.data().modules.filter(m => m.folder).map(m => A(`Formelsammlung ${m.name}`, () => formulaDialog(m), '', 'formeln blatt'))] : []),
      A('Einstellungen', () => settingsDialog(), '', 'optionen darstellung dunkel hell theme'),
      A('Komplette Sicherung erstellen oder einspielen', backupDialog, '', 'backup sichern wiederherstellen umzug neues gerät'),
      A('Was ist neu', newsDialog, '', 'version neuerungen'),
      A('Problem melden', () => window.WBReport && WBReport.open(), '', 'fehler bug bericht melden absturz hilfe support'),
      A('KI einrichten (ChatGPT, Claude)', () => settingsDialog('ai'), '', 'ki ai chatgpt claude openai schlüssel'),
      A('Dunkles Design', () => setTheme('dark'), '', 'theme nacht dunkel'), A('Helles Design', () => setTheme('light'), '', 'theme hell'),
    ];
    if (!DESK && !standalone()) out.push(A('Als App installieren', installDialog, '', 'home-bildschirm pwa'));
    if (q && q.trim().length >= 1) {
      for (const i of V.items) {
        if (!alive(i)) continue;
        if (i.kind === 'folder') out.push({ group: 'Ordner', label: i.name, hint: pathOf(i.parent).map(f => f.name).join(' › '), run: () => go({ kind: 'folder', id: i.id }) });
        else out.push({ group: 'Dokument', label: i.name, hint: i.pages ? i.pages + ' S.' : '', run: () => openDoc(i.id) });
      }
    }
    return out;
  }

  /* PDFs, die per „Teilen“ (Android) oder „Öffnen mit“ (installierte Web-App) kommen */
  async function inbox() {
    const files = [];
    if ('launchQueue' in window) {
      window.launchQueue.setConsumer(async params => {
        const list = [];
        for (const h of params.files || []) { try { list.push(await h.getFile()); } catch (e) { /* egal */ } }
        if (!list.length) return;
        const docs = await importFiles(list);
        if (docs.length === 1) openDoc(docs[0].id);
      });
    }
    if (new URLSearchParams(location.search).get('shared') && 'caches' in window) {
      try {
        const c = await caches.open('pdfwb-share');
        for (const req of await c.keys()) {
          const r = await c.match(req);
          const name = decodeURIComponent(new URL(req.url).searchParams.get('name') || 'Geteilt.pdf');
          files.push(new File([await r.blob()], name, { type: 'application/pdf' }));
          await c.delete(req);
        }
      } catch (e) { console.warn('Teilen', e); }
      history.replaceState(null, '', 'library.html');
      if (files.length) { const docs = await importFiles(files); if (docs.length === 1) openDoc(docs[0].id); }
      else toast('Es kam keine PDF an.');
    }
  }

  async function boot() {
    bind();
    if (window.WBPalette) WBPalette.add(paletteProvider);
    if (window.WBSearch) { WBSearch.onProgress(() => { if (V.q) { const el = $('.ftprog'); const pr = WBSearch.progress(); if (el) el.textContent = pr.running && pr.total ? `Durchsuche Dokumente … ${pr.done}/${pr.total}` : ''; if (!pr.running) fulltext(); } }); WBSearch.schedule(4000); }
    // Browser soll die Bibliothek nicht bei Speicherknappheit löschen
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* egal */ }
    await refresh();
    if (SY) SY.init();
    // erster Start: Willkommensordner nicht nötig, leerer Zustand erklärt alles
    const p = new URLSearchParams(location.search);
    if (p.get('import') === '1') newAction('import');
    if (p.get('new') === 'notebook') newAction('notebook');
    if (p.get('view') === 'ledger') setTimeout(() => ledgerDialog(), 300);
    else setTimeout(recurringCheck, 1800);
    setTimeout(offerAnswers, 4000);
    if (p.get('view') === 'uni') setTimeout(() => uniDialog(), 300);
    if (p.get('view') === 'countdown' && UNI) setTimeout(() => countdownDialog(), 300);
    if (p.get('gruppe') && UNI) setTimeout(() => joinGroup(p.get('gruppe')), 500);
    if (p.get('view') === 'ask') setTimeout(() => askLibrary(p.get('q') || ''), 300);
    if (p.get('new') || p.get('import') || p.get('view')) history.replaceState(null, '', 'library.html');
    setTimeout(newsHint, 1500);
    watchStart(false); inboxStart(); setTimeout(dunDaily, 3000); setInterval(dunDaily, 6 * 36e5);
    if (window.WBLedger) { const upd = () => { const n = window.WBLedger.list().filter(i => window.WBLedger.status(i) === 'overdue').length; if (n !== V.openInv) { V.openInv = n || ''; renderNav(); } }; upd(); window.WBLedger.onChange(upd); }
    inbox();
    setTimeout(updateDue, 2500); if (ST.onChange) ST.onChange(() => { clearTimeout(V.dueT); V.dueT = setTimeout(updateDue, 3000); });
    if (CL) CL.handleRedirect().then(r => { if (!r) return; if (r.ok) toast(CL.info(r.pid).label + ' verbunden · Backup läuft'); else { toast(r.error); if (r.pid) cloudDialog(r.pid); } });
  }
  boot();
})();
