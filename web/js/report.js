/* PDF Werkbank – Fehlerprotokoll und „Problem melden“ (ab Version 2.1)
 * Sammelt die letzten Fehler (ohne Dokumentinhalte) auf diesem Gerät und erstellt daraus auf Wunsch einen Bericht:
 * als GitHub-Issue, per E-Mail oder zum Kopieren. Es wird nichts automatisch verschickt.
 *   WBReport.open({ text })   Dialog öffnen
 *   WBReport.log()            gesammelte Einträge
 */
(function (global) {
  'use strict';
  const C = () => global.WB_CONFIG || {};
  const D = () => global.WBDiag;
  const buf = () => (D() ? D().list() : []);
  const where = () => (/library/.test(location.pathname) ? 'Bibliothek' : 'Editor');
  let nagged = false;
  function nag() {
    if (nagged || !global.document || !document.body || navigator.webdriver) return;
    nagged = true;
    setTimeout(() => {
      if (document.querySelector('.wbr-nag')) return;
      const n = document.createElement('div'); n.className = 'wbr-nag'; n.setAttribute('role', 'status');
      n.innerHTML = '<span>Da ist etwas schiefgelaufen.</span><button type="button" data-r="go">Problem melden</button><button type="button" data-r="x" aria-label="Schließen">✕</button>';
      document.body.appendChild(n);
      n.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; n.remove(); if (b.dataset.r === 'go') open(); };
      setTimeout(() => n.remove(), 12000);
    }, 400);
  }
  if (D()) D().onError(nag);
  function info() {
    const n = navigator, ua = n.userAgent;
    const os = /Windows NT 10/.test(ua) ? 'Windows 10/11' : /Mac OS X/.test(ua) ? (/(iPad|iPhone)/.test(ua) ? 'iOS/iPadOS' : 'macOS') : /Android/.test(ua) ? 'Android ' + ((/Android ([\d.]+)/.exec(ua) || [])[1] || '') : /Linux/.test(ua) ? 'Linux' : 'unbekannt';
    const br = /Edg\/(\d+)/.exec(ua) ? 'Edge ' + /Edg\/(\d+)/.exec(ua)[1] : /Chrome\/(\d+)/.exec(ua) ? 'Chrome ' + /Chrome\/(\d+)/.exec(ua)[1] : /Firefox\/(\d+)/.exec(ua) ? 'Firefox ' + /Firefox\/(\d+)/.exec(ua)[1] : /Version\/([\d.]+).*Safari/.exec(ua) ? 'Safari ' + /Version\/([\d.]+)/.exec(ua)[1] : 'unbekannt';
    const app = global.wbDesktop ? 'Desktop-App' : C().nativeApp ? 'Android-App' : (global.matchMedia && matchMedia('(display-mode: standalone)').matches ? 'installierte Web-App' : 'Webseite');
    return { Version: C().appVersion || global.WB_VERSION || '?', App: app, System: os, Browser: br, Bildschirm: `${screen.width}×${screen.height} @${(global.devicePixelRatio || 1).toFixed(2)}`, Fenster: `${innerWidth}×${innerHeight}`, Sprache: n.language, Speicher: n.deviceMemory ? n.deviceMemory + ' GB' : '?', Bereich: where(), Dokument: (global.WB_DOCINFO && global.WB_DOCINFO()) || '–' };
  }
  function body(text, withInfo) {
    const i = info();
    let s = `**Beschreibung**\n${text || '(keine)'}\n`;
    if (withInfo) {
      s += `\n**Umgebung**\n${Object.entries(i).map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`;
      const L = buf().filter(e => e.k !== 'Konsole').slice(-10).concat(buf().filter(e => e.k === 'Konsole').slice(-3)).sort((x, y) => x.t - y.t);
      if (L.length) s += `\n**Letzte Fehler**\n\`\`\`\n${L.map(e => `[${new Date(e.t).toLocaleString('de-DE')}] ${e.p || ''} ${e.k}: ${e.m}${e.s && e.s !== ':' ? ' ' + e.s : ''}`).join('\n')}\n\`\`\`\n`;
    }
    return s;
  }
  const CSS = `.wbr-nag{position:fixed;left:50%;bottom:calc(64px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:600;display:flex;gap:10px;align-items:center;padding:8px 8px 8px 16px;border-radius:999px;background:#1b2130;color:#fff;font:13px system-ui,sans-serif;box-shadow:0 10px 30px rgb(0 0 0/.3)}
.wbr-nag button{border:0;border-radius:999px;padding:6px 12px;font:600 12.5px system-ui,sans-serif;cursor:pointer;background:#fff;color:#1b2130}.wbr-nag button[data-r=x]{background:transparent;color:#fff;padding:6px 8px}
.wbr-back{position:fixed;inset:0;z-index:610;background:rgb(10 14 22/.45);display:grid;place-items:center;padding:16px}
.wbr{width:min(560px,100%);max-height:92vh;overflow:auto;background:var(--raise,#fff);color:var(--ink,#1b2130);border-radius:16px;padding:18px 20px;box-shadow:0 24px 70px rgb(0 0 0/.35);font:14px/1.5 var(--f-ui,var(--f-sans,system-ui,sans-serif))}
.wbr h3{margin:0 0 6px;font-size:17px}.wbr p{margin:0 0 10px;color:var(--muted,#5f6878);font-size:13px}
.wbr textarea{width:100%;min-height:110px;box-sizing:border-box;font:inherit;color:inherit;background:var(--raise,#fff);border:1px solid var(--line,#dde1e8);border-radius:10px;padding:9px 11px}
.wbr label{display:flex;gap:8px;align-items:center;margin:10px 0 6px;font-size:13px}
.wbr pre{max-height:160px;overflow:auto;background:var(--chrome,#f4f6f9);border-radius:8px;padding:8px 10px;font:11.5px/1.45 var(--f-mono,monospace);white-space:pre-wrap;margin:0 0 10px}
.wbr canvas{display:block;width:100%;height:auto;border:1px solid var(--line,#dde1e8);border-radius:8px;margin:0 0 8px}
.wbr .acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;margin-top:12px}
.wbr .b{border:1px solid var(--line,#dde1e8);background:var(--raise,#fff);color:inherit;border-radius:10px;padding:8px 14px;cursor:pointer;font:inherit;font-weight:500}.wbr .b.p{background:var(--accent,#1f4fd8);border-color:var(--accent,#1f4fd8);color:#fff}`;
  if (global.document) { const s = document.createElement('style'); s.textContent = CSS; (document.head || document.documentElement).appendChild(s); }
  function open(o = {}) {
    const back = document.createElement('div'); back.className = 'wbr-back';
    const repo = C().issueRepo || 'conlog06/pdf-werkbank', mail = C().supportMail || '';
    back.innerHTML = `<div class="wbr" role="dialog" aria-modal="true" aria-label="Problem melden"><h3>Problem melden</h3><p>Beschreibe kurz, was du gemacht hast und was passiert ist. Es wird nichts automatisch verschickt; Dokumentinhalte sind nie dabei.</p>
      <textarea data-t placeholder="z. B. Beim Speichern einer PDF mit 300 Seiten bleibt der Ladebalken stehen.">${o.text || ''}</textarea>
      <label><input type="checkbox" data-i checked> Technische Angaben anhängen (Version, System, letzte Fehlermeldungen: ${buf().length})</label>
      <pre data-p></pre>
      <label><input type="checkbox" data-s> Bild der Ansicht dazu (Dokumente, Namen und Eingaben werden zu grauen Balken)</label>
      <div data-shot hidden></div>
      <div class="acts"><button class="b" data-x="close">Abbrechen</button><button class="b" data-x="copy">Kopieren</button>${mail ? '<button class="b" data-x="mail">Per E-Mail</button>' : ''}<button class="b p" data-x="gh">Auf GitHub melden</button></div></div>`;
    document.body.appendChild(back);
    const t = back.querySelector('[data-t]'), cb = back.querySelector('[data-i]'), pre = back.querySelector('[data-p]');
    const upd = () => { pre.hidden = !cb.checked; pre.textContent = body('', true).replace(/^\*\*Beschreibung\*\*\n\(keine\)\n\n/, ''); };
    upd(); cb.onchange = upd;
    const close = () => back.remove();
    // Bild der Ansicht: wird erst beim Anhaken gezeichnet, vorher ansehen, dann in den Bericht einfügen
    let shot = null; const sb = back.querySelector('[data-s]'), sd = back.querySelector('[data-shot]');
    const blobOf = cv => new Promise(res => cv.toBlob(res, 'image/png'));
    const saveShot = b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'PDF Werkbank Fehlerbild.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); };
    sb.onchange = async () => {
      sd.hidden = !sb.checked; if (!sb.checked || shot) return;
      sd.innerHTML = '<p>Bild wird gezeichnet …</p>';
      try {
        if (!global.WBShot) await global.WBLazy.load('js/shot.js');
        const cv = await global.WBShot.take({ skip: back }); shot = await blobOf(cv); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Vorschau des Bildes');
        sd.innerHTML = '<p>GitHub und Mail-Programme nehmen Bilder nur von Hand an: Beim Melden kommt das Bild in die Zwischenablage, dann im Bericht mit Strg+V bzw. ⌘V einfügen.</p>'; sd.prepend(cv);
        const b = document.createElement('button'); b.type = 'button'; b.className = 'b'; b.textContent = 'Bild speichern'; b.onclick = () => saveShot(shot); sd.append(b);
      } catch (e) { console.warn('Bild', e); shot = null; sb.checked = false; sd.innerHTML = '<p>Das Bild konnte nicht gezeichnet werden.</p>'; }
    };
    const giveShot = async () => { if (!sb.checked || !shot) return ''; try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': shot })]); return 'clip'; } catch (e) { saveShot(shot); return 'file'; } };
    back.addEventListener('click', async e => {
      if (e.target === back) { close(); return; }
      const x = e.target.closest('[data-x]'); if (!x) return;
      const got = x.dataset.x === 'mail' || x.dataset.x === 'gh' ? await giveShot() : '';
      const b = body(t.value.trim(), cb.checked) + (got ? `\n**Bild**\n${got === 'clip' ? '(hier mit Strg+V bzw. ⌘V einfügen)' : '(Datei „PDF Werkbank Fehlerbild.png“ hier hineinziehen)'}\n` : ''), title = (t.value.trim().split('\n')[0] || 'Problem').slice(0, 80);
      if (x.dataset.x === 'close') close();
      else if (x.dataset.x === 'copy') { try { await navigator.clipboard.writeText(b); x.textContent = 'Kopiert ✓'; } catch (er) { x.textContent = 'Nicht möglich'; } }
      else if (x.dataset.x === 'mail') { location.href = `mailto:${mail}?subject=${encodeURIComponent('PDF Werkbank: ' + title)}&body=${encodeURIComponent(b.slice(0, 1800))}`; }
      else if (x.dataset.x === 'gh') { const u = `https://github.com/${repo}/issues/new?title=${encodeURIComponent(title)}&labels=fehler&body=${encodeURIComponent(b.slice(0, 6500))}`; global.open(u, '_blank', 'noopener'); close(); }
    });
    setTimeout(() => t.focus(), 30);
  }
  global.WBReport = { open, info, body };
})(window);
