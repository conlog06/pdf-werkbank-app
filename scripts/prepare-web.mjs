/* Holt die Weboberfläche (Repo conlog06/pdf-werkbank) nach web/ und macht sie offline-fähig:
 * pdf.js und pdf-lib kommen aus node_modules statt vom CDN.
 * Quelle: WEB_SRC, sonst ./web-src (GitHub Actions), sonst ../pdf-werkbank (lokal nebeneinander).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cands = [process.env.WEB_SRC, path.join(ROOT, 'web-src'), path.join(ROOT, '..', 'pdf-werkbank')].filter(Boolean);
const SRC = cands.find(p => fs.existsSync(path.join(p, 'library.html')));
if (!SRC) { console.error('Weboberfläche nicht gefunden. WEB_SRC setzen oder pdf-werkbank daneben klonen.'); process.exit(1); }
const OUT = path.join(ROOT, 'web');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'lib'), { recursive: true });
for (const f of ['index.html', 'library.html', 'manifest.webmanifest']) fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
for (const d of ['js', 'icons', 'fonts']) fs.cpSync(path.join(SRC, d), path.join(OUT, d), { recursive: true });

const nm = p => path.join(ROOT, 'node_modules', p);
fs.copyFileSync(nm('pdfjs-dist/build/pdf.min.js'), path.join(OUT, 'lib/pdf.min.js'));
fs.copyFileSync(nm('pdfjs-dist/build/pdf.worker.min.js'), path.join(OUT, 'lib/pdf.worker.min.js'));
fs.copyFileSync(nm('pdf-lib/dist/pdf-lib.min.js'), path.join(OUT, 'lib/pdf-lib.min.js'));
// Texterkennung offline: Tesseract mit Deutsch und Englisch
const OCR = path.join(OUT, 'lib/ocr'); fs.mkdirSync(OCR, { recursive: true });
for (const f of ['tesseract.min.js', 'worker.min.js']) fs.copyFileSync(nm('tesseract.js/dist/' + f), path.join(OCR, f));
for (const f of fs.readdirSync(nm('tesseract.js-core'))) if (/^tesseract-core.*lstm.*\.(wasm|js)$/.test(f)) fs.copyFileSync(nm('tesseract.js-core/' + f), path.join(OCR, f));
// Signieren offline
fs.copyFileSync(nm('node-forge/dist/forge.min.js'), path.join(OUT, 'lib/forge.min.js'));
fs.copyFileSync(nm('katex/dist/katex.min.js'), path.join(OUT, 'lib/katex.min.js'));
fs.mkdirSync(path.join(OUT, 'lib/sql'), { recursive: true });
for (const f of ['sql-wasm.js', 'sql-wasm.wasm']) fs.copyFileSync(nm('sql.js/dist/' + f), path.join(OUT, 'lib/sql', f));
for (const l of ['deu', 'eng']) fs.copyFileSync(nm(`@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`), path.join(OCR, l + '.traineddata.gz'));


const rewrite = s => s
  .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', 'lib/')
  .replaceAll('https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/', 'lib/');
const files = ['index.html', 'library.html', ...fs.readdirSync(path.join(OUT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f)];
for (const f of files) {
  const p = path.join(OUT, f);
  fs.writeFileSync(p, rewrite(fs.readFileSync(p, 'utf8')));
}
// Service Worker braucht die App nicht
for (const f of ['index.html', 'library.html']) {
  const p = path.join(OUT, f);
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/<script>\s*if \('serviceWorker'[\s\S]*?<\/script>\s*/, ''));
}
fs.appendFileSync(path.join(OUT, 'js/config.js'), `\nwindow.WB_CONFIG.ocr = { script: 'lib/ocr/tesseract.min.js', workerPath: 'lib/ocr/worker.min.js', corePath: 'lib/ocr/', langPath: 'lib/ocr/', localLangs: ['deu', 'eng'] };\nwindow.WB_CONFIG.forgeScript = 'lib/forge.min.js';\nwindow.WB_CONFIG.katexScript = 'lib/katex.min.js';\nwindow.WB_CONFIG.sqlBase = 'lib/sql/';\nwindow.WB_CONFIG.appVersion = ${JSON.stringify(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version)};\n`);
// Clientschlüssel der Google-Desktop-Anmeldung kommt aus einem GitHub-Secret, nicht aus dem Repo
if (process.env.GOOGLE_DESKTOP_SECRET) {
  fs.appendFileSync(path.join(OUT, 'js/config.js'), `\nwindow.WB_CONFIG.googleDesktopSecret = ${JSON.stringify(process.env.GOOGLE_DESKTOP_SECRET)};\n`);
  console.log('Google-Desktop-Schlüssel eingesetzt');
}
const left = files.filter(f => /cdnjs\.cloudflare\.com/.test(fs.readFileSync(path.join(OUT, f), 'utf8')));
if (left.length) { console.error('CDN-Verweise übrig in', left); process.exit(1); }
console.log('Weboberfläche aus', SRC, '→ web/');
