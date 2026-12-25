/* PDF Werkbank – Studium (ab Version 2.1): Semester, Module mit ECTS/Note/Prüfung, Stundenplan (.ics) und Lern-Erinnerungen.
 * Gespeichert auf dem Gerät (localStorage „pdfwb.uni“). Ohne Oberfläche; die steckt in library.js.
 *   WBUni.data() / save(d) / onChange(f)
 *   WBUni.importIcs(text) → { events, titles, exams }      Stundenplan-Datei lesen
 *   WBUni.now(date?) → { ev, mod } | null                   welche Vorlesung läuft gerade (±15 Min.)
 *   WBUni.week(monday) → Termine dieser Woche
 *   WBUni.average(mods) → { grade, ects }                   ECTS-gewichteter Notenschnitt
 *   WBUni.reminders.sync()                                  Benachrichtigungen planen (Android) bzw. zeigen (Web)
 */
(function (global) {
  'use strict';
  const KEY = 'pdfwb.uni', DAY = 864e5;
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* voll */ } };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const subs = [];
  const blank = () => ({ v: 1, semesters: [], modules: [], events: [], cur: null, rem: { daily: false, time: '18:00', exams: true, lectures: false } });
  let D = (() => { try { return Object.assign(blank(), JSON.parse(lsGet(KEY) || '{}')); } catch (e) { return blank(); } })();
  function save(d) { if (d) D = d; lsSet(KEY, JSON.stringify(D)); subs.forEach(f => { try { f(D); } catch (e) { console.error(e); } }); try { reminders.sync(); } catch (e) { /* egal */ } }
  global.addEventListener('storage', e => { if (e.key === KEY) { try { D = Object.assign(blank(), JSON.parse(e.newValue || '{}')); subs.forEach(f => f(D)); } catch (er) { /* egal */ } } });

  /* ---------- Semester und Module ---------- */
  function semesterFor(date = new Date()) {
    // Deutsche Hochschulen: SoSe April–September, WiSe Oktober–März
    const y = date.getFullYear(), m = date.getMonth();
    if (m >= 3 && m <= 8) return { name: 'SoSe ' + y, start: +new Date(y, 3, 1), end: +new Date(y, 8, 30) };
    const y0 = m >= 9 ? y : y - 1;
    return { name: `WiSe ${y0}/${String(y0 + 1).slice(2)}`, start: +new Date(y0, 9, 1), end: +new Date(y0 + 1, 2, 31) };
  }
  function addSemester(s) { const x = { id: uid(), ...semesterFor(), ...s }; D.semesters.push(x); D.semesters.sort((a, b) => a.start - b.start); D.cur = x.id; save(); return x; }
  function addModule(m) { const x = { id: uid(), sem: D.cur, name: 'Modul', ects: 5, grade: null, exam: null, room: '', folder: null, color: '#3b6cf6', ...m }; D.modules.push(x); save(); return x; }
  function updModule(id, patch) { const m = D.modules.find(x => x.id === id); if (m) { Object.assign(m, patch); save(); } return m; }
  function delModule(id) { D.modules = D.modules.filter(x => x.id !== id); D.events.forEach(e => { if (e.mod === id) e.mod = null; }); save(); }
  /* deutsche Notenskala 1,0–5,0; bestanden bis 4,0. Nur benotete, bestandene Module zählen zum Schnitt */
  const pGrade = v => { if (v == null || v === '') return null; const n = +String(v).replace(',', '.'); return isFinite(n) && n >= 1 && n <= 5 ? n : null; };
  function average(mods) {
    let w = 0, s = 0, ects = 0;
    for (const m of mods) {
      const g = pGrade(m.grade), e = +m.ects || 0;
      if (g != null && g <= 4) { s += g * e; w += e; }
      if (g != null && g <= 4 || m.passed) ects += e;
    }
    return { grade: w ? Math.floor(s / w * 10) / 10 : null, exact: w ? s / w : null, ects };
  }
  const norm = t => String(t || '').toLowerCase().replace(/(?<!\p{L})(vl|vorlesung|ü|übung|uebung|ue|tutorium|tut|seminar|praktikum|lab|labor|klausur|prüfung|pruefung|exam|lecture|tutorial|exercise)(?!\p{L})\.?/gu, ' ').replace(/[-–:|(),/]+/g, ' ').replace(/\s+/g, ' ').trim();
  const isExam = t => /klausur|prüfung|pruefung|exam|test(at)?\b/i.test(t || '');
  function moduleForTitle(title) {
    const n = norm(title); if (!n) return null;
    let best = null, bl = 0;
    for (const m of D.modules) { const mn = norm(m.name); if (!mn) continue; if ((n.includes(mn) || mn.includes(n)) && mn.length > bl) { best = m; bl = mn.length; } }
    return best;
  }

  /* ---------- iCalendar lesen (Stundenpläne von HISinOne, Stud.IP, Moodle, Outlook, Google) ---------- */
  function unfold(t) { return String(t).replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, ''); }
  const unesc = s => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim();
  function pDate(v, params) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(v || ''); if (!m) return null;
    if (!m[4]) return { t: +new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
    if (m[7]) return { t: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) };
    // TZID oder „floating“: als lokale Zeit lesen (Stundenpläne sind fast immer in Europe/Berlin = Gerätezeit)
    return { t: +new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) };
  }
  const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  function parseIcs(text) {
    const out = [];
    const blocks = unfold(text).split(/\nBEGIN:VEVENT\n?/i).slice(1);
    for (const b of blocks) {
      const body = b.split(/\nEND:VEVENT/i)[0], ev = { ex: [] };
      for (const line of body.split('\n')) {
        const i = line.indexOf(':'); if (i < 0) continue;
        const [name, ...ps] = line.slice(0, i).split(';'), val = line.slice(i + 1), N = name.toUpperCase();
        if (N === 'SUMMARY') ev.title = unesc(val);
        else if (N === 'LOCATION') ev.room = unesc(val);
        else if (N === 'DESCRIPTION') ev.desc = unesc(val).slice(0, 300);
        else if (N === 'DTSTART') ev.s = pDate(val, ps);
        else if (N === 'DTEND') ev.e = pDate(val, ps);
        else if (N === 'RRULE') ev.rr = Object.fromEntries(val.split(';').map(x => x.split('=')));
        else if (N === 'EXDATE') val.split(',').forEach(v => { const d = pDate(v, ps); if (d) ev.ex.push(new Date(d.t).toDateString()); });
        else if (N === 'UID') ev.uid = val;
        else if (N === 'RECURRENCE-ID') ev.rid = pDate(val, ps);
        else if (N === 'STATUS') ev.status = val.toUpperCase();
      }
      if (!ev.s || ev.status === 'CANCELLED') continue;
      if (!ev.e) ev.e = { t: ev.s.t + (ev.s.allDay ? DAY : 90 * 6e4) };
      out.push(ev);
    }
    return out;
  }
  /* alle Einzeltermine eines Ereignisses (Wiederholung wöchentlich/täglich, bis UNTIL/COUNT, höchstens ein Jahr) */
  function occurrences(ev, from, to) {
    const dur = ev.e.t - ev.s.t, res = [], rr = ev.rr;
    const push = t => { if (t + dur >= from && t <= to && !ev.ex.includes(new Date(t).toDateString())) res.push(t); };
    if (!rr) { push(ev.s.t); return res; }
    const freq = (rr.FREQ || '').toUpperCase(), iv = Math.max(1, +rr.INTERVAL || 1);
    const until = rr.UNTIL ? (pDate(rr.UNTIL) || {}).t : ev.s.t + 366 * DAY, count = +rr.COUNT || 1e4;
    const s0 = new Date(ev.s.t), days = rr.BYDAY ? rr.BYDAY.split(',').map(x => DOW[x.slice(-2)]).filter(x => x != null) : [s0.getDay()];
    let n = 0;
    if (freq === 'WEEKLY') {
      const wk0 = new Date(s0); wk0.setDate(s0.getDate() - ((s0.getDay() + 6) % 7)); // Montag der ersten Woche
      for (let w = 0; w < 60 && n < count; w += iv) {
        for (const dw of days.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))) {
          const d = new Date(wk0); d.setDate(wk0.getDate() + w * 7 + ((dw + 6) % 7)); d.setHours(s0.getHours(), s0.getMinutes(), 0, 0);
          if (+d < ev.s.t) continue; if (+d > until || n >= count) break;
          n++; push(+d);
        }
        if (+wk0 + w * 7 * DAY > until) break;
      }
    } else if (freq === 'DAILY') {
      for (let t = ev.s.t; t <= until && n < count && n < 400; n++) { push(t); const d = new Date(t); d.setDate(d.getDate() + iv); t = +d; }
    } else push(ev.s.t);
    return res;
  }
  /* Stundenplan übernehmen: Ersatz für vorhandene Termine aus derselben Datei, Zuordnung zu Modulen über den Titel */
  function importIcs(text, { replace = true } = {}) {
    const raw = parseIcs(text);
    if (!raw.length) throw new Error('In der Datei stehen keine Termine.');
    const overrides = new Map(); raw.filter(e => e.rid && e.uid).forEach(e => overrides.set(e.uid + '|' + new Date(e.rid.t).toDateString(), e));
    const events = [], exams = [];
    for (const e of raw.filter(x => !x.rid)) {
      if (e.uid) for (const k of overrides.keys()) if (k.startsWith(e.uid + '|')) e.ex.push(k.split('|')[1]);
      const ev = { id: uid(), title: e.title || 'Termin', room: e.room || '', s: e.s.t, e: e.e.t, allDay: !!e.s.allDay, rr: e.rr || null, ex: e.ex, src: 'ics', exam: isExam(e.title) };
      events.push(ev); if (ev.exam) exams.push(ev);
    }
    for (const e of overrides.values()) events.push({ id: uid(), title: e.title || 'Termin', room: e.room || '', s: e.s.t, e: e.e.t, rr: null, ex: [], src: 'ics', exam: isExam(e.title) });
    if (replace) D.events = D.events.filter(e => e.src !== 'ics');
    events.forEach(ev => { const m = moduleForTitle(ev.title); ev.mod = m ? m.id : null; });
    D.events.push(...events);
    // Prüfungstermine an Module hängen
    for (const ex of exams) { const m = moduleForTitle(ex.title); if (m && (!m.exam || m.exam < Date.now())) { m.exam = ex.s; if (ex.room) m.room = ex.room; } }
    save();
    const titles = [...new Map(events.filter(e => !e.exam && !e.allDay).map(e => [norm(e.title), e.title])).entries()].filter(([n]) => n).map(([n, t]) => ({ key: n, title: t, n: events.filter(e => norm(e.title) === n).length, mod: (moduleForTitle(t) || {}).id || null }));
    return { events: events.length, titles, exams: exams.length };
  }
  function linkTitle(key, modId) { D.events.forEach(e => { if (norm(e.title) === key) e.mod = modId; }); save(); }
  function list(from, to) {
    const out = [];
    for (const ev of D.events) for (const t of occurrences({ s: { t: ev.s }, e: { t: ev.e }, rr: ev.rr, ex: ev.ex || [] }, from, to)) out.push({ ...ev, at: t, end: t + (ev.e - ev.s), module: D.modules.find(m => m.id === ev.mod) || null });
    return out.sort((a, b) => a.at - b.at);
  }
  function week(monday) { const m = new Date(monday); m.setHours(0, 0, 0, 0); return list(+m, +m + 7 * DAY - 1); }
  /* läuft gerade eine Vorlesung (15 Min. vorher bis Ende)? */
  function now(date = new Date()) {
    const t = +date, l = list(t - 6 * 36e5, t + 36e5).filter(e => !e.allDay && e.at - 15 * 6e4 <= t && e.end >= t);
    if (!l.length) return null;
    const ev = l.find(e => e.module) || l[0];
    return { ev, mod: ev.module };
  }
  function upcomingExams(days = 120) {
    const t = Date.now(), m = D.modules.filter(x => x.exam && x.exam > t - DAY && x.exam < t + days * DAY).map(x => ({ mod: x, at: x.exam }));
    const extra = list(t, t + days * DAY).filter(e => e.exam && !D.modules.some(x => x.exam === e.at)).map(e => ({ mod: e.module, at: e.at, title: e.title }));
    return m.concat(extra).sort((a, b) => a.at - b.at);
  }

  /* ---------- Erinnerungen ----------
   * Android-App: echte geplante Benachrichtigungen (Capacitor LocalNotifications), auch wenn die App zu ist.
   * Web/Desktop: Benachrichtigung, solange die Werkbank offen ist (Timer) und beim nächsten Öffnen für Verpasstes. */
  const LN = () => (global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.LocalNotifications) || null;
  const plan = () => {
    const out = [], t = Date.now(), r = D.rem || {};
    if (r.daily) {
      const [h, mi] = String(r.time || '18:00').split(':').map(Number);
      for (let i = 0; i < 14; i++) { const d = new Date(); d.setDate(d.getDate() + i); d.setHours(h, mi || 0, 0, 0); if (+d > t) out.push({ id: 1000 + i, at: +d, title: 'Zeit zum Lernen', body: dailyText(+d) }); }
    }
    if (r.exams) upcomingExams(60).forEach((x, i) => {
      const name = x.mod ? x.mod.name : x.title || 'Prüfung';
      [[7, 'in einer Woche'], [1, 'morgen']].forEach(([d, l], k) => { const at = x.at - d * DAY; const dd = new Date(at); dd.setHours(9, 0, 0, 0); if (+dd > t) out.push({ id: 2000 + i * 2 + k, at: +dd, title: `Prüfung ${l}: ${name}`, body: new Date(x.at).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + (x.mod && x.mod.room ? ' · ' + x.mod.room : '') }); });
    });
    if (r.lectures) list(t, t + 7 * DAY).filter(e => !e.allDay && !e.exam).slice(0, 40).forEach((e, i) => { if (e.at - 10 * 6e4 > t) out.push({ id: 3000 + i, at: e.at - 10 * 6e4, title: `Gleich: ${e.title}`, body: [new Date(e.at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }), e.room].filter(Boolean).join(' · ') }); });
    return out.sort((a, b) => a.at - b.at);
  };
  function dailyText(at = Date.now()) {
    try { const day = schedule().find(x => x.day === dayKey(at)), tp = day ? day.items.filter(i => i.unit) : []; if (tp.length) return 'Heute dran: ' + tp.slice(0, 3).map(i => `${i.mod.name} – ${i.unit.t}`).join(', ') + (tp.length > 3 ? ` und ${tp.length - 3} weitere` : ''); } catch (e) { /* egal */ }
    const ex = upcomingExams(30)[0];
    if (ex) { const d = Math.ceil((ex.at - Date.now()) / DAY); return `Noch ${d} ${d === 1 ? 'Tag' : 'Tage'} bis ${ex.mod ? ex.mod.name : ex.title}. Fällige Karten wiederholen?`; }
    return 'Fällige Lernkarten und Aufgaben warten in der Bibliothek.';
  }
  let timers = [];
  const reminders = {
    native: () => !!LN(),
    supported: () => !!LN() || 'Notification' in global,
    permission: async ask => {
      if (LN()) { const p = ask ? await LN().requestPermissions() : await LN().checkPermissions(); return p.display === 'granted'; }
      if (!('Notification' in global)) return false;
      if (ask && Notification.permission === 'default') await Notification.requestPermission();
      return Notification.permission === 'granted';
    },
    async sync() {
      timers.forEach(clearTimeout); timers = [];
      const items = plan();
      if (LN()) {
        try {
          const pend = await LN().getPending(); if (pend.notifications.length) await LN().cancel({ notifications: pend.notifications.filter(n => n.id >= 1000 && n.id < 4000).map(n => ({ id: n.id })) });
          if (items.length && await reminders.permission(false)) await LN().schedule({ notifications: items.slice(0, 60).map(n => ({ id: n.id, title: n.title, body: n.body, schedule: { at: new Date(n.at), allowWhileIdle: true }, extra: { url: 'library.html?view=uni' } })) });
        } catch (e) { console.warn('Erinnerungen', e); }
        return items.length;
      }
      if (!('Notification' in global) || Notification.permission !== 'granted') return 0;
      for (const n of items.filter(x => x.at - Date.now() < 2 * DAY)) timers.push(setTimeout(() => show(n), Math.max(0, n.at - Date.now())));
      // verpasst, während die Werkbank zu war (nur Prüfungen, höchstens einmal)
      const seen = (() => { try { return JSON.parse(lsGet('pdfwb.uni.seen') || '{}'); } catch (e) { return {}; } })();
      if ((D.rem || {}).exams) upcomingExams(8).forEach(x => { const k = (x.mod ? x.mod.id : x.title) + x.at, d = Math.ceil((x.at - Date.now()) / DAY); if (d <= 7 && d >= 0 && !seen[k]) { seen[k] = 1; show({ title: `Prüfung in ${d} ${d === 1 ? 'Tag' : 'Tagen'}: ${x.mod ? x.mod.name : x.title}`, body: new Date(x.at).toLocaleString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }); } });
      lsSet('pdfwb.uni.seen', JSON.stringify(seen));
      return items.length;
    },
    plan,
    async test() { const n = { title: 'PDF Werkbank', body: 'So sehen deine Lern-Erinnerungen aus.' }; if (LN()) await LN().schedule({ notifications: [{ id: 3999, ...n, schedule: { at: new Date(Date.now() + 1500) } }] }); else show(n); },
  };
  async function show(n) {
    try {
      const reg = global.navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) await reg.showNotification(n.title, { body: n.body, tag: 'pdfwb-' + (n.id || 'x'), icon: 'icons/icon-192.png', data: { url: 'library.html?view=uni' } });
      else { const x = new Notification(n.title, { body: n.body, tag: 'pdfwb-' + (n.id || 'x') }); x.onclick = () => { global.focus(); x.close(); }; }
    } catch (e) { console.warn('Benachrichtigung', e); }
  }


  /* ---------- 2.2: Lernplan bis zur Prüfung ----------
   * D.plans[modId] = { units: [{ t, done }] }  D.learn = { days: [1..7 Mo–So], review: Tage vor der Prüfung, perDay: max. Einheiten }
   * schedule() verteilt die offenen Einheiten jedes Moduls gleichmäßig auf die Lerntage bis zur Prüfung
   * (letzte Tage = Wiederholung) und mischt die Module. Ergebnis wird nicht gespeichert, nur berechnet. */
  const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const learnCfg = () => Object.assign({ days: [1, 2, 3, 4, 5, 6], review: 2, perDay: 4 }, D.learn || {});
  function setUnits(modId, units) { D.plans = D.plans || {}; const old = (D.plans[modId] || {}).units || []; D.plans[modId] = { units: units.map(t => ({ t, done: !!(old.find(u => u.t === t) || {}).done })) }; save(); }
  function toggleUnit(modId, idx) { const u = ((D.plans || {})[modId] || {}).units || []; if (u[idx]) { u[idx].done = !u[idx].done; u[idx].at = Date.now(); save(); } }
  function schedule(from = Date.now()) {
    const cfg = learnCfg(), out = new Map(), today = new Date(from); today.setHours(0, 0, 0, 0);
    const add = (k, e) => { if (!out.has(k)) out.set(k, []); out.get(k).push(e); };
    for (const m of D.modules) {
      const plan = (D.plans || {})[m.id]; if (!plan || !m.exam || m.exam < +today) continue;
      const open = plan.units.map((u, i) => ({ ...u, i })).filter(u => !u.done);
      const examDay = new Date(m.exam); examDay.setHours(0, 0, 0, 0);
      const days = [];
      for (let t = +today; t < +examDay; t += DAY) { const d = new Date(t); const wd = d.getDay() || 7; if (cfg.days.includes(wd)) days.push(+d); }
      const rev = Math.min(cfg.review, Math.max(0, days.length - 1)), learn = days.slice(0, days.length - rev), revDays = days.slice(days.length - rev);
      if (!learn.length && open.length) open.forEach(u => add(dayKey(today), { mod: m, unit: u, late: true }));
      else open.forEach((u, k) => add(dayKey(learn[Math.floor(k * learn.length / open.length)]), { mod: m, unit: u }));
      revDays.forEach(t => add(dayKey(t), { mod: m, review: true }));
      // 2.4: schwache Themen (aus Probeklausuren und Lernkarten) kommen zusätzlich dran: ab morgen jeden zweiten Lerntag eins, am Ende alle noch einmal
      const weak = weakOf(m.id);
      if (weak.length) {
        learn.filter(t => t > +today || learn.length === 1).filter((_, i) => i % 2 === 0).forEach((t, i) => add(dayKey(t), { mod: m, weak: weak[i % weak.length] }));
        revDays.forEach((t, i) => weak.filter((_, k) => k % revDays.length === i).forEach(w => add(dayKey(t), { mod: m, weak: w })));
      }
      add(dayKey(examDay), { mod: m, exam: true });
    }
    return [...out.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, items]) => ({ day: k, at: +new Date(k + 'T00:00:00'), items }));
  }
  /* ---------- 2.4: schwache Themen und Restplan ----------
   * D.weak[modId] = { at, topics: [{ t, ok (Anteil richtig 0–1), src: 'exam'|'cards', doc, page }] } – ermittelt die Bibliothek */
  function weakOf(modId) { return (((D.weak || {})[modId] || {}).topics || []).slice(0, 6); }
  function setWeak(modId, topics) { D.weak = D.weak || {}; const old = JSON.stringify(((D.weak[modId] || {}).topics) || []); D.weak[modId] = { at: Date.now(), topics }; if (JSON.stringify(topics) !== old) save(); else lsSet(KEY, JSON.stringify(D)); }
  function rest(modId) {
    const m = D.modules.find(x => x.id === modId); if (!m || !m.exam) return null;
    const today = new Date(); today.setHours(0, 0, 0, 0); const ed = new Date(m.exam); ed.setHours(0, 0, 0, 0);
    const days = Math.round((ed - today) / DAY), units = ((D.plans || {})[modId] || {}).units || [], open = units.map((u, i) => ({ ...u, i })).filter(u => !u.done);
    const cfg = learnCfg(); let learnDays = 0;
    for (let i = 0; i < days; i++) { const d = new Date(today); d.setDate(d.getDate() + i); if (cfg.days.includes(d.getDay() || 7)) learnDays++; }
    return { mod: m, days, learnDays, open, all: units.length, perDay: open.length ? Math.ceil(open.length / Math.max(1, learnDays)) : 0 };
  }
  function todayPlan() { const k = dayKey(Date.now()); const d = schedule().find(x => x.day === k); return d ? d.items : []; }
  function progress(modId) { const u = ((D.plans || {})[modId] || {}).units || []; return { done: u.filter(x => x.done).length, all: u.length }; }
  /* Lernplan als Kalenderdatei (ganztägige Termine) */
  function planIcs() {
    const esc = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'), st = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ev = schedule().map(d => { const x = new Date(d.at), y = new Date(d.at + DAY), f = t => `${t.getFullYear()}${String(t.getMonth() + 1).padStart(2, '0')}${String(t.getDate()).padStart(2, '0')}`;
      const lines = d.items.map(i => i.exam ? `Prüfung ${i.mod.name}` : i.weak ? `Schwaches Thema ${i.mod.name}: ${i.weak.t}` : i.review ? `Wiederholung ${i.mod.name}` : `${i.mod.name}: ${i.unit.t}`);
      return ['BEGIN:VEVENT', `UID:lernplan-${d.day}@pdf-werkbank`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${f(x)}`, `DTEND;VALUE=DATE:${f(y)}`, `SUMMARY:${esc(lines.length === 1 ? lines[0] : `Lernen: ${lines.length} Einheiten`)}`, `DESCRIPTION:${esc(lines.join('\n'))}`, 'TRANSP:TRANSPARENT', 'END:VEVENT'].join('\r\n'); });
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PDF Werkbank//Lernplan//DE', 'X-WR-CALNAME:Lernplan', ...ev, 'END:VCALENDAR'].join('\r\n') + '\r\n';
  }

  /* ---------- 2.2: Stundenplan abonnieren (Kalender-Link aus LSF, HISinOne, Stud.IP, Outlook, Google) ----------
   * Im Browser verhindern die meisten Hochschulserver das Abrufen (CORS); Desktop- und Android-App holen den Link selbst. */
  async function fetchText(url) {
    url = String(url).trim().replace(/^webcal:/i, 'https:');
    if (!/^https?:\/\//i.test(url)) throw new Error('Bitte einen Link mit https:// oder webcal:// eintragen.');
    if (global.wbDesktop && global.wbDesktop.fetchText) return global.wbDesktop.fetchText(url);
    const CH = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.CapacitorHttp;
    if (CH) { const r = await CH.get({ url, responseType: 'text' }); if (r.status >= 400) throw new Error('Server antwortet mit ' + r.status); return typeof r.data === 'string' ? r.data : JSON.stringify(r.data); }
    let r;
    try { r = await fetch(url, { cache: 'no-store' }); } catch (e) { throw new Error('Der Server erlaubt das Abrufen aus dem Browser nicht. In der Desktop- oder Android-App klappt es, sonst die .ics-Datei herunterladen und einlesen.'); }
    if (!r.ok) throw new Error('Server antwortet mit ' + r.status);
    return r.text();
  }
  async function subscribe(url) { const t = await fetchText(url); const res = importIcs(t); D.icsUrl = String(url).trim(); D.icsAt = Date.now(); save(); return res; }
  async function refreshSub(force) {
    if (!D.icsUrl || (!force && D.icsAt && Date.now() - D.icsAt < 6 * 36e5)) return null;
    try { const res = importIcs(await fetchText(D.icsUrl)); D.icsAt = Date.now(); D.icsErr = null; save(); return res; }
    catch (e) { D.icsErr = e.message; save(); return null; }
  }

  /* ---------- 2.3: Notenrechner ----------
   * Welche Durchschnittsnote brauche ich in den noch offenen Modulen (ohne Note), um insgesamt target zu erreichen?
   * Gewichtung nach ECTS; die Endnote wird (wie meist in Prüfungsordnungen) nach der ersten Nachkommastelle abgeschnitten,
   * deshalb zählt alles unter target + 0,1. */
  function needed(target, mods = D.modules) {
    const t = pGrade(target); if (t == null) return null;
    let s = 0, w = 0, open = 0;
    for (const m of mods) { const g = pGrade(m.grade), e = +m.ects || 0; if (g != null && g <= 4) { s += g * e; w += e; } else if (g == null && !m.passed) open += e; }
    if (!open) return { open: 0, need: null, possible: (w ? s / w : 5) < t + 0.1 };
    const limit = t + 0.0999; // 2,0 erreicht man noch mit 2,0999…
    const need = (limit * (w + open) - s) / open;
    return { open, need: Math.floor(need * 10) / 10, possible: need >= 1, easy: need > 4 };
  }

  /* ---------- 2.3: Daten für das Android-Widget „Heute“ (Capacitor Preferences → SharedPreferences) ---------- */
  function widgetData() {
    const t = Date.now(), hm = x => new Date(x).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    const end = new Date(); end.setHours(23, 59, 59, 999);
    const lec = list(t - 90 * 6e4, +end).filter(e => !e.allDay && e.end > t)[0];
    const tp = todayPlan().filter(i => i.unit || i.review || i.weak);
    const ex = upcomingExams(60)[0], dd = ex ? Math.ceil((ex.at - t) / DAY) : 0;
    return { at: t, next: lec ? `${lec.at <= t ? 'Jetzt' : hm(lec.at)}: ${lec.title}${lec.room ? ' · ' + lec.room : ''}` : 'Keine Vorlesung mehr heute',
      learn: tp.map(i => i.weak ? `Nochmal: ${i.weak.t}` : i.review ? `Wiederholen: ${i.mod.name}` : `${i.mod.name} – ${i.unit.t}`), learnEmpty: 'Heute nichts im Lernplan',
      exam: ex ? `Prüfung ${ex.mod ? ex.mod.name : ex.title || ''} ${dd <= 0 ? 'heute' : dd === 1 ? 'morgen' : `in ${dd} Tagen`}` : '' };
  }
  async function widgetSync() {
    const PR = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.Preferences; if (!PR) return;
    try { await PR.set({ key: 'wb.widget', value: JSON.stringify(widgetData()) }); } catch (e) { /* egal */ }
  }
  subs.push(() => widgetSync());
  if (global.document) { setTimeout(widgetSync, 3000); setInterval(widgetSync, 15 * 6e4); }
  global.WBUni = {
    widgetData, widgetSync,
    needed, weakOf, setWeak, rest,
    setUnits, toggleUnit, schedule, todayPlan, progress, planIcs, learnCfg, subscribe, refreshSub, fetchText, dayKey,
    data: () => D, save, onChange: f => subs.push(f), semesterFor, addSemester, addModule, updModule, delModule,
    average, pGrade, parseIcs, importIcs, linkTitle, list, week, now, upcomingExams, moduleForTitle, norm, reminders,
    current: () => D.semesters.find(s => s.id === D.cur) || null,
  };
  if (global.document) setTimeout(() => { reminders.sync(); refreshSub(false); }, 2500);
})(window);
