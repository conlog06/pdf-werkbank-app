/* PDF Werkbank – digitale Signatur mit Zertifikat (ab Version 1.8)
 * Signiert PDFs nach dem PDF-Standard (PKCS#7 / CMS „adbe.pkcs7.detached“, SHA-256), so wie Acrobat es prüft.
 * Zertifikat: eigene .p12/.pfx-Datei (z. B. von der Hochschule, dem Arbeitgeber oder einem Anbieter) oder ein selbst
 * erstelltes Zertifikat. Es liegt nur auf diesem Gerät, mit deinem Passwort verschlüsselt.
 * Prüfen: zeigt für jede Signatur einer PDF, wer signiert hat, wann, und ob die Datei danach verändert wurde.
 * Kryptografie: node-forge (wird beim ersten Gebrauch geladen).
 */
(function (global) {
  'use strict';
  const C = () => global.WB_CONFIG || {};
  const PL = () => global.PDFLib;
  const KEY = 'pdfwb.cert';
  const SIGLEN = 12000; // Bytes für die Signatur (reicht für Zertifikatsketten mit 3–4 Zertifikaten)
  let forgeP = null;
  function loadForge() {
    if (global.forge && global.forge.pkcs7) return Promise.resolve(global.forge);
    if (!forgeP) forgeP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = C().forgeScript || 'https://cdn.jsdelivr.net/npm/node-forge@1.3.1/dist/forge.min.js';
      s.onload = () => res(global.forge); s.onerror = () => { forgeP = null; rej(new Error('Signatur-Bibliothek konnte nicht geladen werden (offline?).')); };
      document.head.appendChild(s);
    });
    return forgeP;
  }
  const lsGet = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const lsSet = v => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) { throw new Error('Zertifikat konnte nicht gespeichert werden.'); } };
  const toBin = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return s; };
  const fromBin = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };

  function field(subject, short) { const f = subject.getField(short); return f ? String(f.value) : ''; }
  function metaOf(forge, cert) {
    return {
      name: field(cert.subject, 'CN') || field(cert.subject, 'O') || 'Unbekannt',
      email: field(cert.subject, 'E') || (cert.subject.attributes.find(a => a.name === 'emailAddress') || {}).value || '',
      org: field(cert.subject, 'O'),
      issuer: field(cert.issuer, 'CN') || field(cert.issuer, 'O') || '',
      selfSigned: cert.subject.hash === cert.issuer.hash,
      from: +cert.validity.notBefore, to: +cert.validity.notAfter,
      serial: cert.serialNumber,
      fingerprint: forge.md.sha256.create().update(forge.asn1.toDer(forge.pki.certificateToAsn1(cert)).getBytes()).digest().toHex().slice(0, 32).replace(/(..)(?!$)/g, '$1:').toUpperCase(),
    };
  }
  /* PKCS#12 öffnen: Schlüssel und passendes Zertifikat (plus Kette) */
  function openP12(forge, der, password) {
    let p12;
    try { p12 = forge.pkcs12.pkcs12FromAsn1(forge.asn1.fromDer(der), false, password || ''); }
    catch (e) { const er = new Error(/mac|password|Invalid/i.test(e.message || '') ? 'Das Passwort stimmt nicht.' : 'Die Zertifikatsdatei kann nicht gelesen werden.'); er.password = /mac|password|Invalid/i.test(e.message || ''); throw er; }
    const keyBags = [...(p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || []), ...(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || [])];
    const certs = (p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || []).map(b => b.cert).filter(Boolean);
    const key = keyBags[0] && keyBags[0].key;
    if (!key) throw new Error('In der Datei ist kein privater Schlüssel (nur RSA-Schlüssel werden unterstützt).');
    const cert = certs.find(c => c.publicKey && c.publicKey.n && c.publicKey.n.equals(key.n)) || certs[0];
    if (!cert) throw new Error('In der Datei ist kein Zertifikat.');
    return { key, cert, chain: certs.filter(c => c !== cert) };
  }
  const info = () => { const c = lsGet(); return c ? c.meta : null; };
  async function importP12(bytes, password) {
    const forge = await loadForge(), der = toBin(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
    const { cert } = openP12(forge, der, password);
    const meta = metaOf(forge, cert);
    lsSet({ p12: btoa(der), meta });
    return meta;
  }
  async function createSelfSigned({ name, email, org, password }) {
    if (!name) throw new Error('Bitte einen Namen eintragen.');
    if (!password || password.length < 6) throw new Error('Das Passwort muss mindestens 6 Zeichen haben.');
    const forge = await loadForge();
    const keys = await new Promise((res, rej) => forge.pki.rsa.generateKeyPair({ bits: 2048, workers: -1, workerScript: C().forgeWorker || undefined }, (e, k) => (e ? rej(e) : res(k))))
      .catch(() => forge.pki.rsa.generateKeyPair({ bits: 2048 }));
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01' + forge.util.bytesToHex(forge.random.getBytesSync(9));
    cert.validity.notBefore = new Date(Date.now() - 60000);
    cert.validity.notAfter = new Date(); cert.validity.notAfter.setFullYear(cert.validity.notAfter.getFullYear() + 5);
    const attrs = [{ name: 'commonName', value: name }, ...(org ? [{ name: 'organizationName', value: org }] : []), { name: 'countryName', value: 'DE' }, ...(email ? [{ name: 'emailAddress', value: email }] : [])];
    cert.setSubject(attrs); cert.setIssuer(attrs);
    cert.setExtensions([{ name: 'basicConstraints', cA: false }, { name: 'keyUsage', digitalSignature: true, nonRepudiation: true }, { name: 'extKeyUsage', emailProtection: true }, ...(email ? [{ name: 'subjectAltName', altNames: [{ type: 1, value: email }] }] : [])]);
    cert.sign(keys.privateKey, forge.md.sha256.create());
    const p12 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, [cert], password, { algorithm: '3des', friendlyName: name });
    const der = forge.asn1.toDer(p12).getBytes();
    const meta = metaOf(forge, cert);
    lsSet({ p12: btoa(der), meta });
    return meta;
  }
  const exportP12 = () => { const c = lsGet(); return c ? fromBin(atob(c.p12)) : null; };
  const remove = () => lsSet(null);
  async function checkPassword(password) { const forge = await loadForge(), c = lsGet(); if (!c) throw new Error('Kein Zertifikat eingerichtet.'); openP12(forge, atob(c.p12), password); return true; }

  /* ---------- Signieren ---------- */
  /* ---------- Signieren (inkrementell) ----------
   * Die Signatur wird als „inkrementelles Update“ an die Datei angehängt: Die bisherigen Bytes bleiben unverändert.
   * So bleiben vorhandene Signaturen gültig, und mehrere Personen können nacheinander unterschreiben.
   * Vorhandene leere Signaturfelder (z. B. „Unterschrift“ in einem Vertrag) werden genutzt. */
  const lastStartXref = str => {
    const m = /startxref\s+(\d+)\s+%%EOF[\s\0]*$/.exec(str.slice(-2048));
    if (!m) throw new Error('Die PDF hat kein gültiges Dateiende (startxref).');
    return +m[1];
  };
  // Liest Einträge aus dem letzten Trailer bzw. Querverweis-Stream (Size, ob Stream oder Tabelle)
  function tailInfo(str) {
    const at = lastStartXref(str), head = str.slice(at, at + 4096);
    const isStream = !/^\s*xref/.test(head);
    const dictTxt = isStream ? head : str.slice(str.indexOf('trailer', at), str.indexOf('trailer', at) + 4096);
    const size = /\/Size\s+(\d+)/.exec(dictTxt);
    return { prev: at, isStream, size: size ? +size[1] : 0, encrypted: /\/Encrypt\s/.test(dictTxt) };
  }
  // Text → Bytes in WinAnsi (Standardschrift Helvetica), als PDF-Literal
  const WIN = { 0x20ac: 0x80, 0x201a: 0x82, 0x201e: 0x84, 0x2026: 0x85, 0x2013: 0x96, 0x2014: 0x97, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95 };
  const lit = t => '(' + Array.from(String(t)).map(ch => {
    let c = ch.codePointAt(0); if (WIN[c]) c = WIN[c]; else if (c > 255 || (c > 126 && c < 160)) c = 63;
    if (c === 40 || c === 41 || c === 92) return '\\' + ch;
    return c < 32 || c > 126 ? '\\' + c.toString(8).padStart(3, '0') : String.fromCharCode(c);
  }).join('') + ')';
  const textW = (t, fs) => // grobe Breite der Helvetica, reicht zum Kürzen langer Zeilen
    String(t).length * fs * 0.52;
  const fit = (t, fs, w) => { t = String(t); while (t.length > 4 && textW(t, fs) > w) t = t.slice(0, -2) + '…'; return t; };
  const n2 = v => (Math.round(v * 100) / 100).toString();
  const FONTS = '/Font << /Helv << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> /HeBo << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >> >>';

  // Erscheinungsbild des Signaturfelds: in ein vorhandenes Feld (über der Linie) oder als eigener Stempel mit Rahmen
  function stampStream(w, h, lines, boxed, hw) {
    let s = '';
    if (boxed) s += `q 0.95 0.97 1 rg 0.12 0.31 0.85 RG 0.8 w 0.4 0.4 ${n2(w - 0.8)} ${n2(h - 0.8)} re B Q\n`;
    if (hw && !boxed && w / h > 3.2) {
      // breites, flaches Feld: Unterschrift links in voller Höhe, Name und Zeitpunkt rechts daneben
      const k0 = (h - 2) / hw.h, iw0 = Math.min(hw.w * k0, w * 0.58), k = iw0 / hw.w, ih = hw.h * k;
      s += `q ${n2(iw0)} 0 0 ${n2(ih)} 3 ${n2((h - ih) / 2)} cm /Hw Do Q\n`;
      const tx = iw0 + 8, tw = w - tx - 2, fs = Math.max(4.5, Math.min(7, h * 0.22));
      const tl = [[true, lines[0][1]], [false, 'digital signiert'], [false, lines[1][1].replace('Digital signiert · ', '')]];
      const y0 = (h + tl.length * fs * 1.2) / 2 - fs;
      s += 'BT 0.11 0.13 0.19 rg\n';
      tl.forEach(([bold, t], i) => { s += `/${bold ? 'HeBo' : 'Helv'} ${n2(fs)} Tf 1 0 0 1 ${n2(tx)} ${n2(y0 - i * fs * 1.2)} Tm ${lit(fit(t, fs, tw))} Tj\n`; });
      return s + 'ET\n';
    }
    if (hw) {
      // gezeichnete Unterschrift oben, darunter klein Name und Zeitpunkt der digitalen Signatur
      const small = boxed ? lines.slice(0, 2) : [[false, lines[0][1] + ' · ' + lines[1][1].replace('Digital signiert · ', 'digital signiert ')]];
      const fs = boxed ? Math.max(5, Math.min(7, h * 0.13)) : Math.max(4.5, Math.min(6.5, h * 0.2));
      const textH = small.length * fs * 1.25 + (boxed ? 3 : 1.5);
      const aw = w - 10, ah = h - textH - (boxed ? 4 : 1);
      if (ah > 4) {
        const k = Math.min(aw / hw.w, ah / hw.h), iw = hw.w * k, ih = hw.h * k;
        s += `q ${n2(iw)} 0 0 ${n2(ih)} 5 ${n2(textH + (ah - ih) / 2)} cm /Hw Do Q\n`;
      }
      s += 'BT 0.11 0.13 0.19 rg\n';
      small.forEach(([bold, t], i) => { s += `/${bold ? 'HeBo' : 'Helv'} ${n2(fs)} Tf 1 0 0 1 5 ${n2((boxed ? 3 : 1.5) + (small.length - 1 - i) * fs * 1.25 + fs * 0.25)} Tm ${lit(fit(t, fs, w - 10))} Tj\n`; });
      return s + 'ET\n';
    }
    const fs = Math.max(5, Math.min(boxed ? 9 : 10, (h - 4) / (lines.length * 1.25)));
    const shown = lines.slice(0, Math.max(1, Math.floor((h - 3) / (fs * 1.25))));
    const top = boxed ? h - 4 - fs : (h + shown.length * fs * 1.25) / 2 - fs;
    s += 'BT 0.11 0.13 0.19 rg\n';
    shown.forEach(([bold, t], i) => { const f = i === 0 ? fs * (boxed ? 1 : 1.15) : fs * 0.85; s += `/${bold ? 'HeBo' : 'Helv'} ${n2(f)} Tf 1 0 0 1 5 ${n2(top - i * fs * 1.25)} Tm ${lit(fit(t, f, w - 10))} Tj\n`; });
    return s + 'ET\n';
  }

  // Leere Signaturfelder einer PDF auflisten (für die Auswahl im Dialog)
  async function sigFields(bytes) {
    const { PDFDocument, PDFName } = PL();
    let doc; try { doc = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true }); } catch (e) { return []; }
    const N = PDFName.of, pages = doc.getPages(), out = [];
    let fields = []; try { fields = doc.getForm().getFields(); } catch (e) { return []; }
    for (const f of fields) {
      const d = f.acroField.dict;
      if (!d.get(N('FT')) || d.get(N('FT')).toString() !== '/Sig') continue;
      const widgets = f.acroField.getWidgets(); if (!widgets.length) continue;
      const wd = widgets[0], pref = wd.dict.get(N('P'));
      let page = pages.findIndex(p => p.ref === pref);
      if (page < 0) page = pages.findIndex(p => { const a = p.node.Annots(); return a && a.asArray().some(r => r === (f.acroField.ref) || r === wd.ref); });
      const r = wd.getRectangle();
      out.push({ name: f.getName(), page, signed: !!d.get(N('V')), rect: [r.x, r.y, r.width, r.height] });
    }
    return out;
  }

  // Widgets eines Feldes mit ihren Objektnummern (Feld und Widget können ein Objekt sein oder Kids haben)
  function widgetsOf(acroField, PDFName, PDFArray) {
    const ws = acroField.getWidgets(), kids = acroField.dict.lookupMaybe(PDFName.of('Kids'), PDFArray);
    return ws.map((w, i) => ({ w, ref: w.dict === acroField.dict ? acroField.ref : kids ? kids.get(i) : null })).filter(x => x.ref);
  }

  /* bytes: die PDF; o.field: Name eines leeren Signaturfelds; o.visible: {page, rect:[x,y,w,h]} für einen neuen Stempel;
   * o.formValues: { Feldname: Wert } werden im selben Update eingetragen (Text, Auswahl, Kästchen).
   * o.handwriting: { png: Uint8Array } – gezeichnete Unterschrift, erscheint im Feld bzw. Stempel. */
  async function sign(bytes, o = {}) {
    const forge = await loadForge(), c = lsGet();
    if (!c) throw new Error('Kein Zertifikat eingerichtet.');
    const { key, cert, chain } = openP12(forge, atob(c.p12), o.password);
    if (Date.now() > +cert.validity.notAfter) throw new Error('Das Zertifikat ist abgelaufen.');
    const { PDFDocument, PDFName, PDFNumber, PDFHexString, PDFString, PDFArray, PDFDict, PDFRef, PDFCheckBox, PDFRadioGroup, PDFTextField, PDFDropdown, PDFOptionList } = PL();
    const N = PDFName.of;
    const orig = toBin(bytes), tail = tailInfo(orig);
    if (tail.encrypted) throw new Error('Verschlüsselte PDFs können nicht signiert werden. Bitte zuerst den Schutz entfernen.');
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const ctx = doc.context, pages = doc.getPages(), meta = metaOf(forge, cert), now = new Date();
    const written = new Map(); // Objektnummer → { gen, text }
    const put = (ref, text) => written.set(ref.objectNumber, { gen: ref.generationNumber, text });
    const putObj = (ref, obj) => put(ref, obj.toString());
    // gezeichnete Unterschrift (PNG mit Transparenz) als Bild einbetten – vor der Nummernvergabe, pdf-lib vergibt eigene Nummern
    let hw = null, hwRes = '';
    if (o.handwriting && o.handwriting.png) {
      const before = ctx.largestObjectNumber;
      const img = await doc.embedPng(o.handwriting.png); await img.embed();
      hw = { w: img.width, h: img.height }; hwRes = ` /XObject << /Hw ${img.ref} >>`;
      for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
        if (ref.objectNumber <= before) continue;
        if (obj.getContents && obj.dict) { const data = toBin(obj.getContents()); obj.dict.set(N('Length'), PDFNumber.of(data.length)); put(ref, `${obj.dict.toString()}\nstream\n${data}\nendstream`); }
        else putObj(ref, obj);
      }
    }
    let next = Math.max(tail.size, ctx.largestObjectNumber + 1);
    const newRef = () => PDFRef.of(next++, 0);
    const stream = (ref, dictTxt, data) => put(ref, `<< ${dictTxt} /Length ${data.length} >>\nstream\n${data}\nendstream`);

    // AcroForm finden oder anlegen; changed() merkt sich, welches Objekt neu geschrieben werden muss
    const catalog = doc.catalog;
    let afRaw = catalog.get(N('AcroForm')), af, afOwner;
    if (afRaw instanceof PDFRef) { af = ctx.lookup(afRaw, PDFDict); afOwner = () => putObj(afRaw, af); }
    else if (afRaw instanceof PDFDict) { af = afRaw; afOwner = () => putObj(ctx.trailerInfo.Root, catalog); }
    else { const r = newRef(); af = ctx.obj({ Fields: [] }); catalog.set(N('AcroForm'), r); afOwner = () => { putObj(r, af); putObj(ctx.trailerInfo.Root, catalog); }; }
    af.set(N('SigFlags'), PDFNumber.of(3));
    const fieldsArr = () => { const f = af.get(N('Fields')); if (f instanceof PDFRef) return { arr: ctx.lookup(f, PDFArray), save: () => putObj(f, ctx.lookup(f)) }; if (!f) af.set(N('Fields'), ctx.obj([])); return { arr: af.lookup(N('Fields'), PDFArray), save: () => {} }; }; // AcroForm wird ohnehin neu geschrieben

    // Formularwerte eintragen (vor der Signatur, damit sie mit signiert sind)
    if (o.formValues && Object.keys(o.formValues).length) {
      const form = doc.getForm();
      for (const [name, val] of Object.entries(o.formValues)) {
        const f = form.getFieldMaybe(name); if (!f) continue;
        const fd = f.acroField.dict, isBtn = f instanceof PDFCheckBox || f instanceof PDFRadioGroup;
        if (!isBtn && !(f instanceof PDFTextField || f instanceof PDFDropdown || f instanceof PDFOptionList)) continue;
        if (fd.get(N('Ff')) && (fd.lookup(N('Ff')).asNumber() & 1)) continue; // schreibgeschützt
        const widgets = widgetsOf(f.acroField, PDFName, PDFArray);
        if (isBtn) {
          // Kästchen / Optionsfeld: Zustand anhand der Erscheinungsbilder setzen
          let onName = null;
          for (const { w, ref } of widgets) {
            const ap = w.dict.lookupMaybe(N('AP'), PDFDict), nn = ap && ap.lookup(N('N'));
            const states = nn instanceof PDFDict ? nn.keys().map(k => k.decodeText()).filter(k => k !== 'Off') : [];
            const want = val === true ? states[0] : (typeof val === 'string' && states.includes(val) ? val : null);
            w.dict.set(N('AS'), N(want || 'Off')); if (want) onName = want;
            put(ref, w.dict.toString());
          }
          fd.set(N('V'), N(onName || 'Off'));
          put(f.acroField.ref, fd.toString());
          continue;
        }
        const text = Array.isArray(val) ? val.join(', ') : String(val == null ? '' : val);
        fd.set(N('V'), PDFHexString.fromText(text));
        const daObj = fd.lookup(N('DA')) || af.lookup(N('DA')), da = daObj && daObj.decodeText ? daObj.decodeText() : '';
        const fsM = /([\d.]+)\s+Tf/.exec(da), colM = /([\d.]+\s+[\d.]+\s+[\d.]+)\s+rg/.exec(da);
        for (const { w, ref } of widgets) {
          const r = w.getRectangle(), ww = r.width, hh = r.height;
          const fs = fsM && +fsM[1] > 0 ? +fsM[1] : Math.max(6, Math.min(12, hh * 0.62));
          const multi = fd.get(N('Ff')) && (fd.lookup(N('Ff')).asNumber() & 4096);
          const lines = multi ? text.split('\n') : [text.replace(/\n/g, ' ')];
          let s = `/Tx BMC q BT ${colM ? colM[1] + ' rg' : '0 g'} /Helv ${n2(fs)} Tf\n`;
          lines.forEach((ln, i) => { const y = multi ? hh - 2 - fs * 0.9 - i * fs * 1.15 : (hh - fs * 0.7) / 2; if (y > -1) s += `1 0 0 1 2 ${n2(y)} Tm ${lit(fit(ln, fs, ww - 4))} Tj\n`; });
          s += 'ET Q EMC';
          const apRef = newRef();
          stream(apRef, `/Type /XObject /Subtype /Form /BBox [0 0 ${n2(ww)} ${n2(hh)}] /Resources << ${FONTS} >>`, s);
          w.dict.set(N('AP'), ctx.obj({ N: apRef }));
          put(ref, w.dict.toString());
        }
        put(f.acroField.ref, fd.toString());
      }
      af.delete(N('NeedAppearances'));
    }

    // Signaturwörterbuch (Platzhalter für ByteRange und Contents werden später ersetzt)
    const sigRef = newRef();
    const hex0 = '<' + '0'.repeat(SIGLEN * 2) + '>';
    const enc = t => PDFHexString.fromText(t).toString();
    put(sigRef, `<< /Type /Sig /Filter /Adobe.PPKLite /SubFilter /adbe.pkcs7.detached /ByteRange [0 /********** /********** /**********] /Contents ${hex0} /M ${PDFString.fromDate(now).toString()} /Name ${enc(meta.name)}${o.reason ? ' /Reason ' + enc(o.reason) : ''}${o.location ? ' /Location ' + enc(o.location) : ''}${meta.email ? ' /ContactInfo ' + enc(meta.email) : ''} >>`);
    const stampLines = [[true, meta.name], [false, 'Digital signiert · ' + now.toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })], ...(o.reason ? [[false, o.reason]] : []), ...(o.location ? [[false, 'Ort: ' + o.location]] : [])];

    let fieldName;
    if (o.field) {
      // vorhandenes, leeres Signaturfeld ausfüllen
      const f = doc.getForm().getFieldMaybe(o.field);
      if (!f || String(f.acroField.dict.get(N('FT'))) !== '/Sig') throw new Error(`Signaturfeld „${o.field}“ nicht gefunden.`);
      if (f.acroField.dict.get(N('V'))) throw new Error(`„${o.field}“ ist bereits unterschrieben.`);
      const fd = f.acroField.dict, widgets = widgetsOf(f.acroField, PDFName, PDFArray);
      if (!widgets.length) throw new Error(`„${o.field}“ hat keinen Platz auf einer Seite.`);
      const { w, ref: wRef } = widgets[0];
      fd.set(N('V'), sigRef);
      const r = w.getRectangle(), apRef = newRef();
      stream(apRef, `/Type /XObject /Subtype /Form /BBox [0 0 ${n2(r.width)} ${n2(r.height)}] /Resources << ${FONTS}${hwRes} >>`, stampStream(r.width, r.height, stampLines.slice(0, 2), false, hw));
      w.dict.set(N('AP'), ctx.obj({ N: apRef }));
      w.dict.set(N('F'), PDFNumber.of(4));
      put(f.acroField.ref, fd.toString());
      if (w.dict !== fd) put(wRef, w.dict.toString());
      fieldName = o.field;
    } else {
      // neues Feld, sichtbar als Stempel oder unsichtbar
      const taken = new Set(); try { doc.getForm().getFields().forEach(x => taken.add(x.getName())); } catch (e) { /* kein Formular */ }
      let n = 1; while (taken.has('Signatur' + n)) n++;
      fieldName = 'Signatur' + n;
      const vis = o.visible && pages[o.visible.page] ? o.visible : null, pg = vis ? pages[vis.page] : pages[0];
      const rect = vis ? [vis.rect[0], vis.rect[1], vis.rect[0] + vis.rect[2], vis.rect[1] + vis.rect[3]] : [0, 0, 0, 0];
      const apRef = newRef(), wRef = newRef();
      stream(apRef, `/Type /XObject /Subtype /Form /BBox [0 0 ${n2(rect[2] - rect[0])} ${n2(rect[3] - rect[1])}] /Resources << ${FONTS}${hwRes} >>`, vis ? stampStream(rect[2] - rect[0], rect[3] - rect[1], stampLines, true, hw) : '');
      put(wRef, `<< /Type /Annot /Subtype /Widget /FT /Sig /T ${enc(fieldName)} /V ${sigRef} /Rect [${rect.map(n2).join(' ')}] /F ${vis ? 4 : 132} /P ${pg.ref} /AP << /N ${apRef} >> >>`);
      // Seite: Annots ergänzen
      const ann = pg.node.get(N('Annots'));
      if (ann instanceof PDFRef) { const a = ctx.lookup(ann, PDFArray); a.push(wRef); putObj(ann, a); }
      else { if (ann instanceof PDFArray) ann.push(wRef); else pg.node.set(N('Annots'), ctx.obj([wRef])); putObj(pg.ref, pg.node); }
      const { arr, save } = fieldsArr(); arr.push(wRef); save();
    }
    afOwner(); // SigFlags (und ggf. Fields) gelten erst mit dem neu geschriebenen AcroForm

    // Anhang schreiben: Objekte + Querverweise (Tabelle oder Stream, wie im Original)
    let app = orig.endsWith('\n') || orig.endsWith('\r') ? '' : '\n';
    const offs = new Map();
    const nums = [...written.keys()].sort((a, b) => a - b);
    for (const num of nums) { const { gen, text } = written.get(num); offs.set(num, { off: orig.length + app.length, gen }); app += `${num} ${gen} obj\n${text}\nendobj\n`; }
    const tr = ctx.trailerInfo;
    const idTxt = tr.ID ? ` /ID ${tr.ID.toString()}` : '';
    const trailerCore = `/Root ${tr.Root}${tr.Info ? ' /Info ' + tr.Info : ''}${idTxt} /Prev ${tail.prev}`;
    const runs = list => { const r = []; for (const n of list) { const last = r[r.length - 1]; if (last && last[0] + last[1] === n) last[1]++; else r.push([n, 1]); } return r; };
    if (tail.isStream) {
      const xr = next++, xrOff = orig.length + app.length; offs.set(xr, { off: xrOff, gen: 0 });
      const all = [...nums, xr].sort((a, b) => a - b);
      let data = '';
      for (const n of all) { const { off, gen } = offs.get(n); data += String.fromCharCode(1, (off >>> 24) & 255, (off >>> 16) & 255, (off >>> 8) & 255, off & 255, (gen >> 8) & 255, gen & 255); }
      app += `${xr} 0 obj\n<< /Type /XRef /Size ${next} /W [1 4 2] /Index [${runs(all).map(r => r.join(' ')).join(' ')}] ${trailerCore} /Length ${data.length} >>\nstream\n${data}\nendstream\nendobj\nstartxref\n${xrOff}\n%%EOF\n`;
    } else {
      const xrOff = orig.length + app.length;
      app += 'xref\n';
      for (const [start, cnt] of runs(nums)) { app += `${start} ${cnt}\n`; for (let n = start; n < start + cnt; n++) { const { off, gen } = offs.get(n); app += `${String(off).padStart(10, '0')} ${String(gen).padStart(5, '0')} n\r\n`; } }
      app += `trailer\n<< /Size ${next} ${trailerCore} >>\nstartxref\n${xrOff}\n%%EOF\n`;
    }

    // Platzhalter ersetzen und signieren (nur im angehängten Teil suchen)
    const str = orig + app;
    const cs = str.indexOf(hex0, orig.length); if (cs < 0) throw new Error('Signaturplatz nicht gefunden.');
    const ce = cs + hex0.length;
    const brRx = /\/ByteRange\s*\[\s*0\s+\/\*{10}\s+\/\*{10}\s+\/\*{10}\s*\]/g;
    brRx.lastIndex = orig.length;
    const m = brRx.exec(str); if (!m) throw new Error('Signaturbereich nicht gefunden.');
    const br = [0, cs, ce, str.length - ce];
    let brTxt = `/ByteRange [${br.join(' ')}]`;
    if (brTxt.length > m[0].length) throw new Error('Signaturbereich zu lang.');
    brTxt = brTxt.padEnd(m[0].length, ' ');
    const signed = str.slice(0, m.index) + brTxt + str.slice(m.index + m[0].length);
    const data = signed.slice(0, cs) + signed.slice(ce);
    const p7 = forge.pkcs7.createSignedData();
    p7.content = forge.util.createBuffer(data, 'raw');
    p7.addCertificate(cert); chain.forEach(x => p7.addCertificate(x));
    p7.addSigner({ key, certificate: cert, digestAlgorithm: forge.pki.oids.sha256, authenticatedAttributes: [{ type: forge.pki.oids.contentType, value: forge.pki.oids.data }, { type: forge.pki.oids.messageDigest }, { type: forge.pki.oids.signingTime, value: now }] });
    p7.sign({ detached: true });
    const hex = forge.util.bytesToHex(forge.asn1.toDer(p7.toAsn1()).getBytes());
    if (hex.length > SIGLEN * 2) throw new Error('Die Signatur ist zu groß.');
    const final = signed.slice(0, cs + 1) + hex.padEnd(SIGLEN * 2, '0') + signed.slice(ce - 1);
    return { bytes: fromBin(final), meta, time: now, field: fieldName };
  }

  /* ---------- Prüfen ---------- */
  const MD = { '2.16.840.1.101.3.4.2.1': 'sha256', '1.3.14.3.2.26': 'sha1', '2.16.840.1.101.3.4.2.2': 'sha384', '2.16.840.1.101.3.4.2.3': 'sha512' };
  const pdfStr = (s, key) => { const m = new RegExp('/' + key + '\\s*(\\((?:\\\\.|[^\\\\)])*\\)|<[0-9A-Fa-f\\s]*>)').exec(s); if (!m) return ''; let v = m[1]; if (v[0] === '<') { const h = v.slice(1, -1).replace(/\s/g, ''); let b = ''; for (let i = 0; i < h.length; i += 2) b += String.fromCharCode(parseInt(h.substr(i, 2), 16)); v = b; } else v = v.slice(1, -1).replace(/\\([()\\])/g, '$1'); if (v.charCodeAt(0) === 254 && v.charCodeAt(1) === 255) { let o = ''; for (let i = 2; i + 1 < v.length; i += 2) o += String.fromCharCode((v.charCodeAt(i) << 8) | v.charCodeAt(i + 1)); return o; } return v; };
  const hasSignatures = bytes => /\/ByteRange\s*\[/.test(toBin(bytes.subarray(0, Math.min(bytes.length, 50e6))));
  async function verify(bytes) {
    const str = toBin(bytes), out = [], rx = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
    let m;
    if (!rx.test(str)) return out;
    rx.lastIndex = 0;
    const forge = await loadForge();
    while ((m = rx.exec(str))) {
      const [a, b, c, d] = m.slice(1, 5).map(Number), r = { coversAll: c + d === bytes.length, intact: false, valid: false };
      const around = str.slice(Math.max(0, m.index - 3000), b) + ' ' + str.slice(c, Math.min(str.length, c + 3000));
      r.reason = pdfStr(around, 'Reason'); r.location = pdfStr(around, 'Location');
      try {
        const hex = str.slice(b + 1, c - 1).replace(/[^0-9a-fA-F]/g, '');
        const der = forge.util.hexToBytes(hex.replace(/(00)+$/, '') || '00');
        const msg = forge.pkcs7.messageFromAsn1(forge.asn1.fromDer(der, { strict: false, parseAllBytes: false }));
        const rc = msg.rawCapture || {};
        const algo = MD[forge.asn1.derToOid(rc.digestAlgorithm)] || 'sha256';
        const content = str.slice(a, a + b) + str.slice(c, c + d);
        const dig = forge.md[algo].create(); dig.update(content, 'raw');
        const attrs = rc.authenticatedAttributes || [];
        let attrDigest = null, time = null;
        for (const at of attrs) {
          const oid = forge.asn1.derToOid(at.value[0].value);
          if (oid === forge.pki.oids.messageDigest) attrDigest = at.value[1].value[0].value;
          if (oid === forge.pki.oids.signingTime) { const v = at.value[1].value[0]; time = v.type === forge.asn1.Type.UTCTIME ? forge.asn1.utcTimeToDate(v.value) : forge.asn1.generalizedTimeToDate(v.value); }
        }
        r.intact = attrDigest != null && attrDigest === dig.digest().bytes();
        const set = forge.asn1.create(forge.asn1.Class.UNIVERSAL, forge.asn1.Type.SET, true, attrs);
        const certs = msg.certificates || [];
        const signer = certs.find(cert => { try { const h = forge.md[algo].create(); h.update(forge.asn1.toDer(set).getBytes()); return cert.publicKey.verify(h.digest().bytes(), rc.signature); } catch (e) { return false; } });
        r.valid = !!signer;
        const cert = signer || certs[0];
        if (cert) Object.assign(r, metaOf(forge, cert));
        r.time = time ? +time : null;
        if (!time) { const mm = pdfStr(around, 'M'); const t = /D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(mm); if (t) r.time = +new Date(+t[1], t[2] - 1, +t[3], +t[4], +t[5], +t[6]); }
        r.expired = cert ? (r.time || Date.now()) > +cert.validity.notAfter : false;
        r.trusted = !!cert && !r.selfSigned && certs.some(x => x !== cert && x.subject.hash === cert.issuer.hash);
      } catch (e) { r.error = 'Signatur nicht lesbar (' + (e.message || e) + ')'; }
      out.push(r);
    }
    return out;
  }
  global.WBSign = { loadForge, info, importP12, createSelfSigned, exportP12, remove, checkPassword, sign, sigFields, verify, hasSignatures };
})(window);
