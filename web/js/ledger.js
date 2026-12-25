/* PDF Werkbank – Rechnungsbuch: offene Posten, Zahlungserinnerungen, EÜR-Export (ab Version 2.0)
 * Jede mit dem Rechnungsassistenten erstellte Rechnung wird hier vermerkt (nur auf diesem Gerät, localStorage).
 *   WBLedger.add(inv) / list() / update(no, patch) / remove(no)
 *   WBLedger.status(inv)               'paid' | 'overdue' | 'open'
 *   WBLedger.reminderPdf(inv, level)   Zahlungserinnerung (1) oder Mahnung (2, 3) als PDF
 *   WBLedger.euer(year, expenses)      { rows, income, expense, profit, csv }
 */
(function (global) {
  'use strict';
  const KEY = 'pdfwb.ledger';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* voll */ } };
  const load = () => { try { return JSON.parse(lsGet(KEY) || '[]'); } catch (e) { return []; } };
  const save = l => lsSet(KEY, JSON.stringify(l));
  const listeners = new Set();
  const emit = () => listeners.forEach(f => { try { f(); } catch (e) { /* egal */ } });
  const pDate = s => { const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(String(s || '')); if (m) return new Date(+m[3], +m[2] - 1, +m[1]); const d = new Date(s); return isNaN(d) ? null : d; };
  const de = d => (d ? new Date(d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const eur = n => (+n || 0).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const DAY = 86400000;
  function add(inv) {
    const l = load().filter(x => x.no !== inv.no);
    l.push({ paid: null, reminders: [], created: Date.now(), ...inv });
    save(l); emit();
  }
  function update(no, patch) { const l = load(); const i = l.findIndex(x => x.no === no); if (i < 0) return; l[i] = { ...l[i], ...patch }; save(l); emit(); }
  function remove(no) { save(load().filter(x => x.no !== no)); emit(); }
  const list = () => load().sort((a, b) => (pDate(b.date) || 0) - (pDate(a.date) || 0) || String(b.no).localeCompare(String(a.no)));
  function dueOf(inv) { if (inv.due) return new Date(inv.due); const d = pDate(inv.date); if (!d) return null; return new Date(+d + (+inv.terms || 14) * DAY); }
  function status(inv) {
    if (inv.paid) return 'paid';
    const d = dueOf(inv); if (d && Date.now() > +d + DAY - 1) return 'overdue';
    return 'open';
  }
  const LEVEL = { 1: 'Zahlungserinnerung', 2: '1. Mahnung', 3: '2. Mahnung' };
  async function reminderPdf(inv, level = 1, fee = 0) {
    const { PDFDocument, StandardFonts, rgb } = global.PDFLib;
    const P = (global.WBTemplates && global.WBTemplates.profile()) || {};
    const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), b = await d.embedFont(StandardFonts.HelveticaBold);
    const W = 595.28, H = 841.89, L = 70, R = W - 60, ink = rgb(0.11, 0.13, 0.19), mute = rgb(0.42, 0.45, 0.52);
    const safe = s => Array.from(String(s == null ? '' : s)).map(ch => { if (ch === '\n') return ch; try { f.encodeText(ch); return ch; } catch (e) { return '?'; } }).join('');
    const pg = d.addPage([W, H]);
    const T = (s, x, y, size = 10.5, font = f, color = ink, align) => { const t = safe(s), w = font.widthOfTextAtSize(t, size); pg.drawText(t, { x: align === 'r' ? x - w : x, y, size, font, color }); };
    const wrap = (s, size, width) => { const out = []; for (const para of safe(s).split('\n')) { let ln = ''; for (const w of para.split(' ')) { const t = ln ? ln + ' ' + w : w; if (f.widthOfTextAtSize(t, size) <= width || !ln) ln = t; else { out.push(ln); ln = w; } } out.push(ln); } return out; };
    const sender = P.company || P.name || '';
    T(sender, R, H - 70, 13, b, ink, 'r');
    [P.company ? P.name : '', P.street, P.city, P.email, P.phone].filter(Boolean).forEach((t, i) => T(t, R, H - 86 - i * 12, 9, f, mute, 'r'));
    T([sender, P.street, P.city].filter(Boolean).join(' · '), L, H - 150, 7.5, f, mute);
    String(inv.to || inv.customer || '').split('\n').filter(Boolean).slice(0, 6).forEach((t, i) => T(t, L, H - 168 - i * 14, 11, i ? f : b));
    const today = new Date(), deadline = new Date(+today + (level === 1 ? 10 : 7) * DAY);
    T(de(today), R, H - 260, 10, f, ink, 'r');
    T(`${LEVEL[level]} zur Rechnung ${inv.no}`, L, H - 300, 15, b);
    const formal = inv.formal !== false;
    const due = dueOf(inv), total = (+inv.total || 0) + (+fee || 0);
    let intro = level === 1
      ? `${formal ? 'Sehr geehrte Damen und Herren' : 'Hallo ' + (String(inv.customer || '').split(/[\s,]/)[0] || '')},\n\nsicher ist es Ihrer Aufmerksamkeit entgangen: Für die Rechnung ${inv.no} vom ${de(pDate(inv.date))} über ${eur(inv.total)} ist bis heute kein Zahlungseingang zu verzeichnen. Sie war fällig am ${de(due)}.\n\nBitte überweisen Sie den Betrag bis zum ${de(deadline)}. Sollte sich Ihre Zahlung mit diesem Schreiben überschnitten haben, betrachten Sie es bitte als gegenstandslos.`
      : `${formal ? 'Sehr geehrte Damen und Herren' : 'Hallo'},\n\ntrotz ${level === 2 ? 'unserer Zahlungserinnerung' : 'unserer Erinnerung und 1. Mahnung'} ist die Rechnung ${inv.no} vom ${de(pDate(inv.date))} über ${eur(inv.total)} (fällig am ${de(due)}) weiterhin offen.\n\nBitte überweisen Sie den offenen Betrag${fee ? ' zuzüglich Mahngebühr' : ''} bis spätestens ${de(deadline)}.${level === 3 ? ' Nach Ablauf dieser Frist sehen wir uns gezwungen, weitere Schritte einzuleiten.' : ''}`;
    if (!formal) intro = intro.replace(/\b(Sie|Ihrer|Ihre|Ihr)\b/g, m => ({ Sie: 'du', Ihrer: 'deiner', Ihre: 'deine', Ihr: 'dein' }[m])).replace('Bitte überweisen du', 'Bitte überweise').replace('betrachten du es', 'betrachte es').replace('Sollte sich deine Zahlung', 'Sollte sich deine Zahlung');
    let y = H - 336;
    for (const ln of wrap(intro, 10.5, R - L)) { T(ln, L, y); y -= 15; }
    y -= 10;
    const rows = [['Rechnungsbetrag', eur(inv.total)], ...(fee ? [['Mahngebühr', eur(fee)]] : []), ['Offener Betrag', eur(total), 1]];
    for (const [k, v, s] of rows) { T(k, R - 220, y, s ? 11 : 10.5, s ? b : f); T(v, R, y, s ? 11 : 10.5, s ? b : f, ink, 'r'); y -= s ? 22 : 16; }
    y -= 8;
    const bank = [P.iban && `IBAN ${P.iban}`, P.bic && `BIC ${P.bic}`, P.bank].filter(Boolean).join(' · ');
    if (bank) { for (const ln of wrap(`Bankverbindung: ${bank}\nVerwendungszweck: ${inv.no}`, 10.5, R - L)) { T(ln, L, y); y -= 15; } y -= 10; }
    T('Mit freundlichen Grüßen', L, y); T(P.name || sender, L, y - 32);
    T([P.taxId && 'Steuernr. ' + P.taxId, P.vatId && 'USt-IdNr. ' + P.vatId].filter(Boolean).join(' · '), L, 40, 7.5, f, mute);
    d.setTitle(`${LEVEL[level]} ${inv.no}`); d.setAuthor(sender); d.setCreator('PDF Werkbank');
    return d.save();
  }
  /* Einnahmen-Überschuss-Rechnung: Zufluss/Abfluss im Kalenderjahr (Kleinunternehmer: Bruttobeträge) */
  function euer(year, expenses = []) {
    const rows = [];
    for (const inv of load()) { if (!inv.paid) continue; const d = new Date(inv.paid); if (d.getFullYear() !== year) continue; rows.push({ date: d, kind: 'Einnahme', no: inv.no, who: inv.customer || '', cat: 'Umsatzerlöse', amount: +inv.total || 0 }); }
    for (const e of expenses) { const d = pDate(e.date); if (!d || d.getFullYear() !== year || e.total == null) continue; rows.push({ date: d, kind: 'Ausgabe', no: e.no || '', who: e.merchant || '', cat: e.cat || 'Sonstiges', amount: -(+e.total || 0), doc: e.doc || '' }); }
    rows.sort((a, b) => a.date - b.date);
    const income = rows.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0), expense = -rows.filter(r => r.amount < 0).reduce((s, r) => s + r.amount, 0);
    const byCat = {}; rows.forEach(r => { if (r.amount < 0) byCat[r.cat] = (byCat[r.cat] || 0) - r.amount; });
    const f2 = n => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',');
    const q = s => (/[;"\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : s);
    const csv = '﻿' + [['Datum', 'Art', 'Beleg/Rechnung', 'Kunde/Händler', 'Kategorie', 'Betrag'], ...rows.map(r => [de(r.date), r.kind, r.no, r.who, r.cat, f2(r.amount)]), [], ['', '', '', '', 'Summe Einnahmen', f2(income)], ['', '', '', '', 'Summe Ausgaben', f2(-expense)], ['', '', '', '', 'Gewinn', f2(income - expense)]].map(r => r.map(q).join(';')).join('\r\n');
    return { rows, income, expense, profit: income - expense, byCat, csv };
  }

  /* ---------- 2.1: Kunden, Angebote, wiederkehrende Rechnungen ---------- */
  const store = key => ({
    all: () => { try { return JSON.parse(lsGet(key) || '[]'); } catch (e) { return []; } },
    put(list) { lsSet(key, JSON.stringify(list)); emit(); },
  });
  const CU = store('pdfwb.customers'), OF = store('pdfwb.offers'), RC = store('pdfwb.recurring');
  const id = () => Math.random().toString(36).slice(2, 10);
  const nameOf = to => String(to || '').split('\n')[0].trim();
  const customers = {
    list: () => CU.all().sort((a, b) => a.name.localeCompare(b.name, 'de')),
    get: cid => CU.all().find(c => c.id === cid) || null,
    find: name => { const n = nameOf(name).toLowerCase(); return n ? CU.all().find(c => c.name.toLowerCase() === n) || null : null; },
    save(c) { const l = CU.all(), i = l.findIndex(x => x.id === c.id); const x = { id: c.id || id(), name: nameOf(c.address) || c.name || 'Kunde', address: '', email: '', vatId: '', leitweg: '', formal: true, note: '', ...c }; x.name = nameOf(x.address) || x.name; if (i < 0) l.push(x); else l[i] = { ...l[i], ...x }; CU.put(l); return x; },
    remove: cid => CU.put(CU.all().filter(c => c.id !== cid)),
    /* Umsatz und offene Beträge je Kunde */
    stats(cid) { const c = customers.get(cid); if (!c) return null; const inv = load().filter(i => i.cid === cid || (!i.cid && nameOf(i.to || i.customer).toLowerCase() === c.name.toLowerCase())); return { n: inv.length, total: inv.reduce((s, i) => s + (+i.total || 0), 0), open: inv.filter(i => !i.paid).reduce((s, i) => s + (+i.total || 0), 0) }; },
  };
  const offers = {
    list: () => OF.all().sort((a, b) => (pDate(b.date) || 0) - (pDate(a.date) || 0)),
    add(o) { const l = OF.all().filter(x => x.no !== o.no); l.push({ state: 'open', created: Date.now(), ...o }); OF.put(l); },
    update(no, patch) { const l = OF.all(), i = l.findIndex(x => x.no === no); if (i >= 0) { l[i] = { ...l[i], ...patch }; OF.put(l); } },
    remove: no => OF.put(OF.all().filter(x => x.no !== no)),
  };
  /* Wiederkehrend: Vorlage (Empfänger, Positionen …) + Rhythmus. due() liefert die fälligen. */
  const STEP = { month: 1, quarter: 3, half: 6, year: 12 };
  const STEP_L = { month: 'monatlich', quarter: 'vierteljährlich', half: 'halbjährlich', year: 'jährlich' };
  const addMonths = (t, n) => { const d = new Date(t), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return +d; };
  const recurring = {
    list: () => RC.all().sort((a, b) => a.next - b.next),
    save(r) { const l = RC.all(), i = l.findIndex(x => x.id === r.id); const x = { id: r.id || id(), every: 'month', next: Date.now(), on: true, ...r }; if (i < 0) l.push(x); else l[i] = x; RC.put(l); return x; },
    remove: rid => RC.put(RC.all().filter(x => x.id !== rid)),
    due: (now = Date.now()) => RC.all().filter(r => r.on && r.next <= now),
    advance(rid) { const l = RC.all(), r = l.find(x => x.id === rid); if (!r) return; r.last = r.next; r.next = addMonths(r.next, STEP[r.every] || 1); r.count = (r.count || 0) + 1; RC.put(l); return r; },
    /* Leistungszeitraum der fälligen Rechnung, z. B. „Dezember 2026“ oder „Q4 2026“ */
    period(r, at = r.next) { const d = new Date(at), m = d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }); return r.every === 'month' ? m : r.every === 'quarter' ? `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}` : r.every === 'half' ? `${d.getMonth() < 6 ? '1.' : '2.'} Halbjahr ${d.getFullYear()}` : String(d.getFullYear()); },
    STEP_L,
  };

  /* ---------- 2.1: Ausfüllhilfe Anlage EÜR ----------
   * Ordnet Einnahmen und Belege den Kennzahlen der Anlage EÜR zu (Kennzahlen sind seit Jahren stabil, die Zeilennummern
   * ändern sich; Stand Formular 2025). Nur eine Hilfe: Abschreibungen, Privatanteile, Kfz und Sonderfälle fehlen. */
  const KZ = {
    111: 'Betriebseinnahmen als umsatzsteuerlicher Kleinunternehmer', 112: 'Umsatzsteuerpflichtige Betriebseinnahmen (netto)', 140: 'Vereinnahmte Umsatzsteuer',
    159: 'Summe Betriebseinnahmen', 110: 'Bezogene Fremdleistungen', 132: 'Geringwertige Wirtschaftsgüter (GWG)', 150: 'Miete/Pacht für Geschäftsräume',
    280: 'Aufwendungen für Telekommunikation', 221: 'Übernachtungs- und Reisenebenkosten', 281: 'Fortbildungskosten', 228: 'Laufende EDV-Kosten',
    229: 'Arbeitsmittel (Büromaterial, Porto, Fachliteratur)', 224: 'Werbekosten', 175: 'Bewirtungsaufwendungen (abziehbar, 70 %)', 165: 'Bewirtungsaufwendungen (nicht abziehbar, 30 %)',
    146: 'Sonstige tatsächliche Fahrtkosten', 183: 'Übrige unbeschränkt abziehbare Betriebsausgaben', 185: 'Gezahlte Vorsteuerbeträge', 199: 'Summe Betriebsausgaben',
  };
  const CAT_KZ = { 'Büromaterial': 229, 'Porto': 229, 'Hardware': 132, 'Software und Dienste': 228, 'Telefon und Internet': 280, 'Fahrtkosten': 146, 'Reisekosten': 221, 'Bewirtung': 175, 'Fortbildung und Bücher': 281, 'Werbung': 224, 'Miete und Nebenkosten': 150, 'Versicherung': 183, 'Lebensmittel und Drogerie': 183, 'Sonstiges': 183 };
  function anlage(year, expenses = [], { klein = false, vat = 19 } = {}) {
    const sum = {}, add = (kz, v) => { sum[kz] = (sum[kz] || 0) + v; }, notes = [];
    let nInc = 0;
    for (const inv of load()) {
      if (!inv.paid || new Date(inv.paid).getFullYear() !== year) continue; nInc++;
      const gross = +inv.total || 0;
      if (klein || inv.klein) add(111, gross);
      else { const tax = inv.tax != null ? +inv.tax : gross - gross / (1 + vat / 100); add(112, gross - tax); add(140, tax); }
    }
    let nExp = 0;
    for (const e of expenses) {
      const d = pDate(e.date); if (!d || d.getFullYear() !== year || e.total == null) continue; nExp++;
      const gross = +e.total || 0, tax = klein ? 0 : (e.vat != null ? +e.vat : e.vatRate ? gross - gross / (1 + e.vatRate / 100) : 0), net = gross - tax;
      let kz = CAT_KZ[e.cat] || 183;
      if (e.cat === 'Hardware' && net > 800) notes.push(`${e.merchant || 'Hardware'} (${de(d)}, ${eur(net)} netto): über 800 € netto – muss über mehrere Jahre abgeschrieben werden (AfA), steht hier vorläufig bei GWG.`);
      if (e.cat === 'Lebensmittel und Drogerie') notes.push(`${e.merchant || 'Beleg'} (${de(d)}): Lebensmittel/Drogerie sind meist privat – nur ansetzen, wenn betrieblich.`);
      if (kz === 175) { add(175, net * 0.7); add(165, net * 0.3); if (tax) add(185, tax); continue; }
      add(kz, net); if (tax) add(185, tax);
    }
    const r2 = n => Math.round(n * 100) / 100;
    const incK = [111, 112, 140], expK = [110, 132, 150, 280, 221, 281, 228, 229, 224, 175, 146, 183, 185];
    const income = incK.reduce((s, k) => s + (sum[k] || 0), 0), expense = expK.reduce((s, k) => s + (sum[k] || 0), 0);
    const rows = [...incK.filter(k => sum[k]).map(k => ({ kz: k, label: KZ[k], amount: r2(sum[k]), part: 'Einnahmen' })), { kz: 159, label: KZ[159], amount: r2(income), part: 'Einnahmen', total: true },
      ...expK.filter(k => sum[k]).map(k => ({ kz: k, label: KZ[k], amount: r2(sum[k]), part: 'Ausgaben' })), ...(sum[165] ? [{ kz: 165, label: KZ[165], amount: r2(sum[165]), part: 'Ausgaben', info: true }] : []), { kz: 199, label: KZ[199], amount: r2(expense), part: 'Ausgaben', total: true }];
    if (!klein && nInc) notes.push('Umsatzsteuer-Vorauszahlungen und -Erstattungen beim Finanzamt (Kz 186 / 141) sind nicht erfasst – bitte aus den Umsatzsteuer-Voranmeldungen ergänzen.');
    return { year, rows, income: r2(income), expense: r2(expense), profit: r2(income - expense), notes, nInc, nExp, klein };
  }
  async function anlagePdf(a) {
    const { PDFDocument, StandardFonts, rgb } = global.PDFLib;
    const d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica), b = await d.embedFont(StandardFonts.HelveticaBold);
    const W = 595.28, H = 841.89, L = 56, R = W - 56, ink = rgb(0.11, 0.13, 0.19), mute = rgb(0.42, 0.45, 0.52), line = rgb(0.85, 0.87, 0.9);
    const safe = s => Array.from(String(s == null ? '' : s)).map(ch => { try { f.encodeText(ch); return ch; } catch (e) { return '?'; } }).join('');
    let pg = d.addPage([W, H]), y = H - 64;
    const T = (s, x, yy, size = 10, font = f, color = ink, al) => { const t = safe(s), w = font.widthOfTextAtSize(t, size); pg.drawText(t, { x: al === 'r' ? x - w : x, y: yy, size, font, color }); };
    const wrap = (s, size, width) => { const out = []; let ln = ''; for (const w of safe(s).split(' ')) { const t = ln ? ln + ' ' + w : w; if (f.widthOfTextAtSize(t, size) > width && ln) { out.push(ln); ln = w; } else ln = t; } if (ln) out.push(ln); return out; };
    const P = (global.WBTemplates && global.WBTemplates.profile()) || {};
    T(`Ausfüllhilfe Anlage EÜR ${a.year}`, L, y, 17, b); y -= 18;
    T([P.company || P.name, P.taxId && 'Steuernr. ' + P.taxId].filter(Boolean).join(' · ') || 'PDF Werkbank', L, y, 9.5, f, mute); y -= 26;
    let part = '';
    for (const r of a.rows) {
      if (r.part !== part) { part = r.part; y -= 6; T(part === 'Einnahmen' ? 'Betriebseinnahmen' : 'Betriebsausgaben', L, y, 11.5, b); y -= 16; }
      pg.drawLine({ start: { x: L, y: y + 13 }, end: { x: R, y: y + 13 }, thickness: 0.5, color: line });
      T('Kz ' + r.kz, L, y, 10, r.total ? b : f, mute); T(r.label, L + 52, y, 10, r.total ? b : f, r.info ? mute : ink); T(eur(r.amount), R, y, 10, r.total ? b : f, ink, 'r'); y -= 18;
    }
    y -= 8; pg.drawLine({ start: { x: L, y: y + 13 }, end: { x: R, y: y + 13 }, thickness: 1, color: ink });
    T(a.profit >= 0 ? 'Gewinn' : 'Verlust', L + 52, y, 11.5, b); T(eur(Math.abs(a.profit)), R, y, 11.5, b, ink, 'r'); y -= 30;
    const hint = ['Hinweise'].concat(a.notes, ['Diese Übersicht ist eine Ausfüllhilfe, keine Steuerberatung. Sie enthält nur in der PDF Werkbank erfasste bezahlte Rechnungen und Belege. Abschreibungen (AfA), Privatanteile, Kfz-Kosten, Arbeitszimmer und Sachentnahmen fehlen. Zuordnung und Beträge bitte prüfen; die Kennzahlen entsprechen dem Formular 2025.']);
    hint.forEach((h, i) => { if (y < 70) { pg = d.addPage([W, H]); y = H - 64; } if (!i) { T(h, L, y, 10.5, b); y -= 15; return; } for (const ln of wrap('• ' + h, 9, R - L)) { T(ln, L, y, 9, f, mute); y -= 12.5; } y -= 3; });
    d.setTitle(`Ausfüllhilfe Anlage EÜR ${a.year}`); d.setCreator('PDF Werkbank');
    return d.save();
  }

  /* ---------- 2.2: Kontoauszug abgleichen ----------
   * Liest CSV-Exporte deutscher Banken (Sparkasse, Volksbank, DKB, ING, Commerzbank, N26, PayPal …) und CAMT.053/052 (XML).
   * Gibt Zahlungseingänge zurück; match() schlägt die passende offene Rechnung vor (Rechnungsnummer im Verwendungszweck,
   * sonst gleicher Betrag + Name). Es wird nichts automatisch gebucht. */
  const num = v => { let t = String(v == null ? '' : v).replace(/[^\d,.\-+]/g, ''); if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, ''); const n = parseFloat(t); return isFinite(n) ? n : NaN; };
  function splitCsv(text) {
    const lines = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
    const head = lines.slice(0, 15).join('\n'), sep = (head.match(/;/g) || []).length >= (head.match(/,/g) || []).length / 2 ? ';' : (head.match(/\t/g) || []).length > 3 ? '\t' : ',';
    const rows = []; let cur = [], f = '', q = false;
    const src = lines.join('\n');
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (q) { if (c === '"') { if (src[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === sep) { cur.push(f); f = ''; } else if (c === '\n') { cur.push(f); rows.push(cur); cur = []; f = ''; } else f += c;
    }
    if (f || cur.length) { cur.push(f); rows.push(cur); }
    return rows.filter(r => r.some(x => x.trim()));
  }
  function parseBank(text, name = '') {
    const t = String(text);
    if (/<Document[\s>][\s\S]*camt\.05[23]/i.test(t) || /<BkToCstmrStmt|<BkToCstmrAcctRpt/.test(t)) {
      const doc = new DOMParser().parseFromString(t, 'application/xml'), out = [];
      const q = (el, tag) => { const x = el.getElementsByTagNameNS('*', tag)[0]; return x ? x.textContent.trim() : ''; };
      for (const e of doc.getElementsByTagNameNS('*', 'Ntry')) {
        const amt = parseFloat(q(e, 'Amt')), cd = q(e, 'CdtDbtInd'), date = q(e, 'BookgDt') || q(e, 'ValDt');
        const ustrd = [...e.getElementsByTagNameNS('*', 'Ustrd')].map(x => x.textContent.trim()).join(' ');
        const who = cd === 'CRDT' ? (e.getElementsByTagNameNS('*', 'Dbtr')[0] ? q(e.getElementsByTagNameNS('*', 'Dbtr')[0], 'Nm') : '') : '';
        out.push({ date: pDate(date.slice(0, 10)) || null, amount: cd === 'DBIT' ? -amt : amt, who, text: ustrd || q(e, 'AddtlNtryInf') });
      }
      return out;
    }
    const rows = splitCsv(t);
    const hi = rows.findIndex(r => r.some(c => /betrag|amount|umsatz/i.test(c)) && r.some(c => /datum|date|buchung|valuta/i.test(c)));
    if (hi < 0) throw new Error('Spalten nicht erkannt – erwartet: Datum, Betrag, Verwendungszweck.');
    const H = rows[hi].map(h => h.toLowerCase().trim());
    const col = (...re) => { for (const r of re) { const i = H.findIndex(h => r.test(h)); if (i >= 0) return i; } return -1; };
    const iDate = col(/^buchungstag$/, /^buchungsdatum$/, /buchung/, /^datum$/, /date/, /valuta|wertstellung/);
    const iAmt = col(/^betrag \(?(eur|€)/, /^betrag$/, /betrag/, /amount/, /umsatz/), iIn = col(/eingang|haben|gutschrift/), iOut = col(/ausgang|soll|belastung/);
    const iText = col(/verwendungszweck/, /buchungstext|beschreibung|reference|description|zahlungsreferenz/);
    const iWho = col(/auftraggeber|zahlungspflichtige|beguenstigter|begünstigter|empfänger|name|payer|partner|gegenkonto.*name/);
    const out = [];
    for (const r of rows.slice(hi + 1)) {
      let amount = iAmt >= 0 ? num(r[iAmt]) : NaN;
      if (!isFinite(amount) && (iIn >= 0 || iOut >= 0)) amount = (num(r[iIn]) || 0) - Math.abs(num(r[iOut]) || 0);
      const date = pDate((r[iDate] || '').replace(/^(\d{2}\.\d{2}\.)(\d{2})$/, '$120$2'));
      if (!isFinite(amount) || !date) continue;
      out.push({ date, amount, who: iWho >= 0 ? (r[iWho] || '').trim() : '', text: [iText >= 0 ? r[iText] : '', ...r.filter((c, k) => k !== iText && k !== iWho && /RE|Rechnung|Inv/i.test(c))].join(' ').replace(/\s+/g, ' ').trim() });
    }
    return out;
  }
  const normNo = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function matchBank(tx) {
    const open = load().filter(i => !i.paid), res = [];
    for (const t of tx.filter(x => x.amount > 0)) {
      const hay = normNo(t.text + ' ' + t.who);
      let inv = open.find(i => normNo(i.no).length >= 3 && hay.includes(normNo(i.no))), why = inv ? 'Rechnungsnummer im Verwendungszweck' : '';
      if (!inv) { const same = open.filter(i => Math.abs((+i.total || 0) - t.amount) < 0.005); const byName = same.find(i => { const n = String(i.customer || '').toLowerCase().split(/\s+/).filter(w => w.length > 3); return n.some(w => (t.who + ' ' + t.text).toLowerCase().includes(w)); }); inv = byName || (same.length === 1 ? same[0] : null); why = inv ? (byName ? 'Betrag und Name' : 'gleicher Betrag') : ''; }
      if (inv && Math.abs((+inv.total || 0) - t.amount) > 0.005) why += ` – Betrag weicht ab (${eur(t.amount)} statt ${eur(inv.total)})`;
      res.push({ tx: t, inv: inv || null, why, sure: !!inv && /Rechnungsnummer|Name/.test(why) && !/weicht/.test(why) });
    }
    // dieselbe Rechnung nicht doppelt vorschlagen
    const seen = new Set(); res.forEach(r => { if (r.inv) { if (seen.has(r.inv.no)) { r.inv = null; r.why = ''; r.sure = false; } else seen.add(r.inv.no); } });
    return res;
  }
  /* ---------- 2.2: Stundenerfassung ---------- */
  const TM = store('pdfwb.times');
  const times = {
    list: () => TM.all().sort((a, b) => b.start - a.start),
    running: () => TM.all().find(t => !t.end) || null,
    start(o) { const l = TM.all(); l.forEach(t => { if (!t.end) t.end = Date.now(); }); const x = { id: id(), start: Date.now(), end: null, cid: o.cid || null, project: o.project || '', note: o.note || '', rate: +o.rate || 0, billed: null }; l.push(x); TM.put(l); return x; },
    stop() { const l = TM.all(), r = l.find(t => !t.end); if (r) { r.end = Date.now(); if (r.end - r.start < 60000) { TM.put(l.filter(t => t !== r)); return null; } TM.put(l); } return r || null; },
    save(t) { const l = TM.all(), i = l.findIndex(x => x.id === t.id); if (i < 0) l.push({ id: id(), billed: null, ...t }); else l[i] = { ...l[i], ...t }; TM.put(l); },
    remove: tid => TM.put(TM.all().filter(t => t.id !== tid)),
    hours: t => Math.round(((t.end || Date.now()) - t.start) / 36e5 * 4) / 4, // auf Viertelstunden
    /* offene Zeiten eines Kunden als Rechnungspositionen, je Projekt und Stundensatz eine Zeile */
    items(cid) {
      const g = new Map();
      for (const t of TM.all().filter(x => x.end && !x.billed && (x.cid || null) === (cid || null))) { const k = (t.project || 'Arbeitszeit') + '|' + (t.rate || 0); const e = g.get(k) || { project: t.project || 'Arbeitszeit', rate: t.rate || 0, h: 0, ids: [], from: t.start, to: t.end }; e.h += times.hours(t); e.ids.push(t.id); e.from = Math.min(e.from, t.start); e.to = Math.max(e.to, t.end); g.set(k, e); }
      return [...g.values()].map(e => ({ desc: `${e.project} (${de(e.from)}${de(e.from) !== de(e.to) ? ' – ' + de(e.to) : ''})`, qty: String(e.h).replace('.', ','), unit: 'Std.', price: String(e.rate.toFixed(2)).replace('.', ','), ids: e.ids }));
    },
    markBilled(ids, no) { const l = TM.all(); l.forEach(t => { if (ids.includes(t.id)) t.billed = no; }); TM.put(l); },
  };

  /* ---------- 2.3: Kleinunternehmer-Wächter (§ 19 UStG, Grenzen seit 2025) ----------
   * Vorjahr: höchstens 25.000 € Gesamtumsatz; laufendes Jahr: Wechsel zur Regelbesteuerung, sobald 100.000 € überschritten
   * werden (im Gründungsjahr gelten 25.000 €). Gezählt werden die vereinnahmten Beträge (bezahlt am …) der Rechnungen
   * in diesem Programm – andere Einnahmen muss man selbst im Blick behalten. */
  function ku(year = new Date().getFullYear()) {
    const founded = +lsGet('pdfwb.ku.founded') || 0, sum = y => load().filter(i => i.paid && new Date(i.paid).getFullYear() === y).reduce((s, i) => s + (+i.total || 0), 0);
    const cur = sum(year), prev = sum(year - 1), open = load().filter(i => !i.paid && (pDate(i.date) || new Date()).getFullYear() === year).reduce((s, i) => s + (+i.total || 0), 0);
    const first = founded === year, limCur = first ? 25000 : 100000, limPrev = 25000;
    const prevOk = first || founded > year - 1 || prev <= limPrev;
    const ratio = cur / limCur, ratioOpen = (cur + open) / limCur;
    const level = !prevOk || ratio > 1 ? 'over' : ratio >= 0.9 || ratioOpen > 1 ? 'warn' : ratio >= 0.75 ? 'watch' : 'ok';
    return { year, cur, prev, open, limCur, limPrev, first, founded, prevOk, ratio, ratioOpen, level };
  }

  /* ---------- 2.3: Export für den Steuerberater ----------
   * DATEV-Buchungsstapel (EXTF, SKR03, vereinfacht auf die Pflichtspalten) plus lesbare CSV-Listen.
   * Kontenzuordnung ist ein Vorschlag – der Steuerberater prüft und ändert beim Import. */
  const SKR03 = { 'Büromaterial': 4930, 'Porto': 4910, 'Hardware': 4855, 'Software und Dienste': 4806, 'Telefon und Internet': 4920, 'Fahrtkosten': 4673, 'Reisekosten': 4670, 'Bewirtung': 4650, 'Fortbildung und Bücher': 4945, 'Werbung': 4600, 'Miete und Nebenkosten': 4210, 'Versicherung': 4360, 'Lebensmittel und Drogerie': 4900, 'Sonstiges': 4900 };
  function datev(year, expenses = [], { klein = false, berater = '', mandant = '' } = {}) {
    const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""').slice(0, 60)}"`, amt = n => Math.abs(n).toFixed(2).replace('.', ','), ddmm = d => String(d.getDate()).padStart(2, '0') + String(d.getMonth() + 1).padStart(2, '0');
    const now = new Date(), stamp = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + String(now.getHours()).padStart(2, '0') + String(now.getMinutes()).padStart(2, '0') + String(now.getSeconds()).padStart(2, '0') + '000';
    const head = ['"EXTF"', 700, 21, '"Buchungsstapel"', 13, stamp, '', '"RE"', '""', '""', berater || '', mandant || '', `${year}0101`, 4, `${year}0101`, `${year}1231`, q(`PDF Werkbank ${year}`), '""', 1, 0, 0, '"EUR"'].join(';');
    const cols = 'Umsatz (ohne Soll/Haben-Kz);Soll/Haben-Kennzeichen;WKZ Umsatz;Kurs;Basis-Umsatz;WKZ Basis-Umsatz;Konto;Gegenkonto (ohne BU-Schlüssel);BU-Schlüssel;Belegdatum;Belegfeld 1;Belegfeld 2;Skonto;Buchungstext';
    const rows = [];
    for (const i of load()) { if (!i.paid || new Date(i.paid).getFullYear() !== year) continue; const d = new Date(i.paid); rows.push([amt(+i.total || 0), '"S"', '"EUR"', '', '', '', 1200, klein || i.klein ? 8195 : 8400, '', ddmm(d), q(i.no), '', '', q(`${i.customer || ''} ${i.no}`)].join(';')); }
    for (const e of expenses) { const d = pDate(e.date); if (!d || d.getFullYear() !== year || e.total == null) continue; const bu = klein ? '' : e.vatRate === 7 ? 8 : e.vatRate === 19 || (e.vat && +e.vat > 0) ? 9 : ''; rows.push([amt(+e.total), '"S"', '"EUR"', '', '', '', SKR03[e.cat] || 4900, 1200, bu, ddmm(d), q(e.no || ''), '', '', q(`${e.merchant || ''} ${e.cat || ''}`.trim())].join(';')); }
    return { csv: [head, cols, ...rows].join('\r\n') + '\r\n', n: rows.length };
  }
  /* ---------- 2.4: Mahnlauf ----------
   * Welche Rechnung ist wie weit überfällig, welche Stufe ist als Nächstes dran und ab wann?
   * Erinnerung: grace Tage nach Fälligkeit. Danach je Stufe, wenn die im Schreiben gesetzte Frist (10 bzw. 7 Tage) plus grace vorbei ist. */
  const dunCfg = () => { let c = {}; try { c = JSON.parse(lsGet('pdfwb.dun') || '{}'); } catch (e) { /* egal */ } return { grace: 3, fee2: 5, fee3: 10, attach: true, ...c }; };
  const setDunCfg = c => { lsSet('pdfwb.dun', JSON.stringify({ ...dunCfg(), ...c })); emit(); };
  function dunning(now = Date.now()) {
    const c = dunCfg();
    return load().filter(i => status(i) === 'overdue' && !i.noDun).map(inv => {
      const rem = inv.reminders || [], last = rem[rem.length - 1], level = rem.length + 1;
      const from = last ? last.at + (last.level === 1 ? 10 : 7) * DAY : +dueOf(inv), readyAt = from + (c.grace + (last ? 0 : 1)) * DAY;
      return { inv, level: Math.min(3, level), end: level > 3, readyAt, ready: level <= 3 && now >= readyAt, days: Math.floor((now - +dueOf(inv)) / DAY), fee: level === 2 ? c.fee2 : level === 3 ? c.fee3 : 0 };
    }).sort((a, b) => b.ready - a.ready || b.days - a.days);
  }

  /* ---------- 2.4: Projekt-Übersicht je Kunde ----------
   * Netto-Rechnungsbeträge (Kleinunternehmer: brutto = netto) gegen erfasste Stunden = tatsächlich verdienter Stundenlohn.
   * Eine Rechnung über mehrere Projekte wird nach Stunden aufgeteilt. */
  const netOf = i => (+i.total || 0) - (+i.tax || 0);
  function project(cid) {
    const c = customers.get(cid); if (!c) return null;
    const mine = x => x.cid === cid || (!x.cid && nameOf(x.to || x.customer).toLowerCase() === c.name.toLowerCase());
    const invoices = list().filter(mine), offs = offers.list().filter(mine), T = TM.all().filter(t => t.cid === cid && t.end);
    const h = l => l.reduce((s, t) => s + times.hours(t), 0), P = new Map();
    for (const t of T) { const k = t.project || 'Ohne Projekt'; if (!P.has(k)) P.set(k, []); P.get(k).push(t); }
    const projects = [...P.entries()].map(([name, ts]) => {
      const nos = [...new Set(ts.map(t => t.billed).filter(Boolean))]; let net = 0;
      for (const no of nos) { const i = invoices.find(x => x.no === no); if (!i) continue; const all = T.filter(t => t.billed === no); net += netOf(i) * h(all.filter(t => ts.includes(t))) / (h(all) || 1); }
      const bh = h(ts.filter(t => t.billed));
      return { name, hours: h(ts), billedHours: bh, open: ts.filter(t => !t.billed).map(t => t.id), openHours: h(ts.filter(t => !t.billed)), invoices: nos, net, rate: bh ? net / bh : null };
    }).sort((a, b) => b.hours - a.hours);
    const net = invoices.reduce((s, i) => s + netOf(i), 0), hours = h(T);
    // Stundenlohn nur aus Rechnungen mit erfassten Stunden, sonst sähe er zu hoch aus
    const withH = invoices.filter(i => T.some(t => t.billed === i.no)), rh = l => h(T.filter(t => l.some(i => i.no === t.billed))), rate = l => { const x = rh(l); return x ? l.reduce((s, i) => s + netOf(i), 0) / x : null; };
    return { c, invoices, offers: offs, projects, hours, net, open: invoices.filter(i => !i.paid).reduce((s, i) => s + (+i.total || 0), 0), offered: offs.reduce((s, o) => s + netOf(o), 0),
      rate: rate(withH), ratedHours: rh(withH), rated: withH.length, unrated: invoices.length - withH.length, looseHours: h(T.filter(t => !t.billed)), paidRate: rate(withH.filter(i => i.paid)), unpaidRated: withH.filter(i => !i.paid).length };
  }
  global.WBLedger = { dunCfg, setDunCfg, dunning, project, datev, SKR03, ku, parseBank, matchBank, times, customers, offers, recurring, anlage, anlagePdf, KZ, add, update, remove, list, status, dueOf, reminderPdf, euer, LEVEL, onChange: f => { listeners.add(f); return () => listeners.delete(f); }, fmt: { de, eur, pDate } };
})(window);
