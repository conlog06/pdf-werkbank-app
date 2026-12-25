/* PDF Werkbank – komplette Sicherung in einer Datei (ab Version 2.4)
 * Bibliothek (Dokumente, Markierungen, Lernkarten, Aufnahmen, Ordner), Studium, Rechnungen und Einstellungen in einer
 * verschlüsselten Datei „.wbsicherung“. Schlüssel aus dem Passwort (PBKDF2-SHA-256, 600.000 Runden), Inhalt AES-256-GCM.
 * Aufbau: „WBSICH1\n“ + 16 Byte Salt, dann Blöcke [Länge u32][IV 12][Daten + Prüfsumme]; die Blocknummer ist mitgeprüft,
 * sodass fehlende, vertauschte oder abgeschnittene Blöcke auffallen.
 *   WBBackup.create(password, { onProgress })          → Blob
 *   WBBackup.open(file, password)                      → { info, restore({ settings, onProgress }) }
 * Zugangsdaten (KI-Schlüssel, Cloud-Anmeldungen, Postfächer) sind nie enthalten.
 */
(function (global) {
  'use strict';
  const MAGIC = 'WBSICH1\n', ROUNDS = 600000, CHUNK = 8 << 20, enc = new TextEncoder(), dec = new TextDecoder();
  const S = () => global.WBStore;
  /* gerätegebundene oder geheime Einträge bleiben draußen */
  const SKIP = /^pdfwb\.(ai\.key\.|ai$|cloud|gdrive|gd\.|sync|sharerev\.|mentions|errlog|watch$|inbox$|cert$|dun\.seen|uni\.seen|tasks\.reminded|lib\.view|lib\.open|menu|backup)/;
  async function keyOf(pw, salt) {
    const k = await crypto.subtle.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const aad = n => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
  /* Wert → JSON mit Platzhaltern + Binärteile (Uint8Array, ArrayBuffer, Blob) */
  async function flat(v) {
    const bins = [];
    const walk = async x => {
      if (x instanceof Blob) { bins.push(new Uint8Array(await x.arrayBuffer())); return { $bin: bins.length - 1, k: 'blob', t: x.type }; }
      if (x instanceof Uint8Array) { bins.push(x); return { $bin: bins.length - 1, k: 'u8' }; }
      if (x instanceof ArrayBuffer) { bins.push(new Uint8Array(x)); return { $bin: bins.length - 1, k: 'ab' }; }
      if (Array.isArray(x)) { const o = []; for (const y of x) o.push(await walk(y)); return o; }
      if (x && typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) o[k] = await walk(x[k]); return o; }
      return x;
    };
    return { json: await walk(v), bins };
  }
  function unflat(x, bins) {
    if (Array.isArray(x)) return x.map(y => unflat(y, bins));
    if (x && typeof x === 'object') {
      if (typeof x.$bin === 'number') { const b = bins[x.$bin]; return x.k === 'blob' ? new Blob([b], { type: x.t || '' }) : x.k === 'ab' ? b.slice().buffer : b; }
      const o = {}; for (const k of Object.keys(x)) o[k] = unflat(x[k], bins); return o;
    }
    return x;
  }
  async function create(password, { onProgress = () => {} } = {}) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), key = await keyOf(password, salt);
    let parts = [enc.encode(MAGIC), salt], held = 0, no = 0;
    const seal = async u8 => {
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(no++) }, key, u8)), h = new Uint8Array(4);
      new DataView(h.buffer).setUint32(0, ct.length); parts.push(h, iv, ct); held += ct.length;
      if (held > 48 << 20) { parts = [new Blob(parts)]; held = 0; } // große Bibliotheken: Zwischenstand auf die Platte statt in den Speicher
    };
    /* Eintrag: Kopf-JSON mit Längen der Binärteile, danach die Binärteile in Stücken */
    const put = async (head, value) => {
      const { json, bins } = await flat(value === undefined ? null : value);
      await seal(enc.encode(JSON.stringify({ ...head, v: json, bins: bins.map(b => b.length) })));
      for (const b of bins) for (let i = 0; i < b.length; i += CHUNK) await seal(b.subarray(i, i + CHUNK));
    };
    const items = (await S().all()).filter(i => !i.deleted), docs = items.filter(i => i.kind === 'doc');
    // nur in der Cloud liegende Dokumente vorher holen, wenn möglich
    let missing = 0;
    for (const d of docs.filter(d => d.missing)) { try { await global.WBSync.fetchDoc(d.id); } catch (e) { missing++; } }
    const ls = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^pdfwb\./.test(k) && !SKIP.test(k)) ls[k] = localStorage.getItem(k); }
    const info = { created: Date.now(), version: global.WB_VERSION || '', docs: docs.length - missing, folders: items.length - docs.length, missing, invoices: (JSON.parse(ls['pdfwb.ledger'] || '[]') || []).length, modules: ((JSON.parse(ls['pdfwb.uni'] || '{}') || {}).modules || []).length };
    await put({ t: 'info' }, info); await put({ t: 'ls' }, ls);
    let n = 0;
    for (const f of items.filter(i => i.kind === 'folder')) await put({ t: 'item' }, { ...S().publicFields(f), id: f.id, kind: f.kind });
    for (const d0 of docs) {
      onProgress(++n, docs.length); const d = await S().get(d0.id); if (!d || d.missing) continue;
      const st = await S().getBlob('state:' + d.id), ids = new Set([...(d.srcIds || []), ...((st && st.srcIds) || [])]);
      for (const sid of ids) { const b = await S().getBlob(`src:${d.id}:${sid}`); if (b) await put({ t: 'blob', key: `src:${d.id}:${sid}` }, b); }
      if (st) await put({ t: 'blob', key: 'state:' + d.id }, st);
      const th = await S().getBlob('thumb:' + d.id); if (th) await put({ t: 'blob', key: 'thumb:' + d.id }, th);
      for (const r of (st && st.recs) || []) { const a = await S().getBlob(`aud:${d.id}:${r.id}`); if (a) await put({ t: 'blob', key: `aud:${d.id}:${r.id}` }, a); }
      await put({ t: 'item' }, { ...S().publicFields(d), id: d.id, kind: d.kind }); // nach den Daten: ein Eintrag gilt erst, wenn alles da ist
    }
    await put({ t: 'end' }, { blocks: no });
    return Object.assign(new Blob(parts, { type: 'application/octet-stream' }), { info });
  }
  /* Blöcke nacheinander aus der Datei lesen und entschlüsseln */
  async function reader(file, password) {
    const head = new Uint8Array(await file.slice(0, 24).arrayBuffer());
    if (head.length < 24 || dec.decode(head.subarray(0, 8)) !== MAGIC) throw new Error('Das ist keine Sicherung der PDF Werkbank.');
    const key = await keyOf(password, head.subarray(8, 24)); let off = 24, no = 0;
    const next = async () => {
      if (off + 16 > file.size) throw new Error('Die Sicherung ist unvollständig (Datei abgeschnitten).');
      const h = new Uint8Array(await file.slice(off, off + 16).arrayBuffer()), len = new DataView(h.buffer).getUint32(0); off += 16;
      if (off + len > file.size) throw new Error('Die Sicherung ist unvollständig (Datei abgeschnitten).');
      const ct = await file.slice(off, off + len).arrayBuffer(); off += len;
      try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: h.subarray(4), additionalData: aad(no++) }, key, ct)); }
      catch (e) { throw new Error(no === 1 ? 'Das Passwort stimmt nicht.' : 'Die Sicherung ist beschädigt.'); }
    };
    return async () => {
      const m = JSON.parse(dec.decode(await next())), bins = [];
      for (const len of m.bins) { const b = new Uint8Array(len); for (let i = 0; i < len;) { const p = await next(); b.set(p, i); i += p.length; } bins.push(b); }
      return { t: m.t, key: m.key, v: unflat(m.v, bins) };
    };
  }
  async function open(file, password) {
    const first = await (await reader(file, password))(); if (first.t !== 'info') throw new Error('Die Sicherung ist beschädigt.');
    const info = first.v;
    const has = k => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return Array.isArray(v) ? v.length : v ? (v.modules || []).length : 0; } catch (e) { return 0; } };
    return {
      info, localData: { invoices: has('pdfwb.ledger'), modules: has('pdfwb.uni') },
      /* Zusammenführen: neuere Fassungen auf diesem Gerät bleiben. Vor dem Schreiben wird die ganze Datei geprüft. */
      async restore({ settings = true, onProgress = () => {} } = {}) {
        let rd = await reader(file, password), e; while ((e = await rd()).t !== 'end') { /* Prüflauf */ }
        rd = await reader(file, password);
        const have = new Map((await S().all(true)).map(i => [i.id, i])), out = { docs: 0, folders: 0, kept: 0, settings: false }; let pend = [], n = 0;
        while ((e = await rd()).t !== 'end') {
          if (e.t === 'ls') { if (settings) { for (const k of Object.keys(e.v)) if (/^pdfwb\./.test(k) && !SKIP.test(k)) localStorage.setItem(k, e.v[k]); out.settings = true; } }
          else if (e.t === 'blob') pend.push(e);
          else if (e.t === 'item') {
            const it = e.v, cur = have.get(it.id), keep = cur && !cur.deleted && !cur.missing && (cur.updatedAt || 0) >= (it.updatedAt || 0);
            if (keep) out.kept++;
            else {
              for (const b of pend) if (b.key.includes(it.id)) await S().putBlob(b.key, b.v);
              await S().rawPut({ ...it, dirty: true, ...(it.kind === 'doc' ? { contentDirty: true, upSrc: [] } : {}) }); out[it.kind === 'doc' ? 'docs' : 'folders']++;
            }
            if (it.kind === 'doc') onProgress(++n, info.docs);
            pend = [];
          }
        }
        return out;
      },
    };
  }
  global.WBBackup = { create, open };
})(window);
