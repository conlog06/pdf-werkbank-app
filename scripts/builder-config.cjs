/* electron-builder-Konfiguration: die aus package.json, plus Code-Signatur, sobald Zertifikate als GitHub-Secrets hinterlegt sind.
 * Ohne Secrets bleibt alles wie bisher (Windows unsigniert, Mac ad-hoc signiert).
 *
 * Windows, Variante A – Azure Artifact Signing (früher „Trusted Signing“, ca. 10 $/Monat, kein USB-Token):
 *   AZURE_TENANT_ID, AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_SIGN_ENDPOINT (z. B. https://weu.codesigning.azure.net),
 *   AZURE_SIGN_ACCOUNT, AZURE_SIGN_PROFILE, AZURE_SIGN_PUBLISHER (genau wie im Zertifikat, z. B. „Constantin Loggen“)
 * Windows, Variante B – klassisches Zertifikat als .pfx:  WIN_CSC_LINK (Base64 der .pfx), WIN_CSC_KEY_PASSWORD
 * macOS – Apple Developer Program (99 $/Jahr):  MAC_CSC_LINK (Base64 der .p12 „Developer ID Application“), MAC_CSC_KEY_PASSWORD,
 *   zum Notarisieren APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID
 */
const base = JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'package.json'), 'utf8')).build;
const env = process.env, cfg = JSON.parse(JSON.stringify(base));
const has = (...k) => k.every(x => env[x] && String(env[x]).trim());

if (has('AZURE_TENANT_ID', 'AZURE_CLIENT_ID', 'AZURE_CLIENT_SECRET', 'AZURE_SIGN_ENDPOINT', 'AZURE_SIGN_ACCOUNT', 'AZURE_SIGN_PROFILE', 'AZURE_SIGN_PUBLISHER')) {
  cfg.win = { ...cfg.win, azureSignOptions: { publisherName: env.AZURE_SIGN_PUBLISHER, endpoint: env.AZURE_SIGN_ENDPOINT, codeSigningAccountName: env.AZURE_SIGN_ACCOUNT, certificateProfileName: env.AZURE_SIGN_PROFILE } };
  console.log('Windows: Signatur über Azure Artifact Signing');
} else if (has('WIN_CSC_LINK')) {
  console.log('Windows: Signatur mit Zertifikat (WIN_CSC_LINK)');
} else console.log('Windows: unsigniert (keine Secrets)');

if (process.platform === 'darwin' && has('MAC_CSC_LINK')) {
  // echte Developer-ID-Signatur statt ad-hoc, mit Hardened Runtime und Notarisierung
  env.CSC_LINK = env.MAC_CSC_LINK; if (env.MAC_CSC_KEY_PASSWORD) env.CSC_KEY_PASSWORD = env.MAC_CSC_KEY_PASSWORD;
  delete cfg.afterPack;
  cfg.mac = { ...cfg.mac, hardenedRuntime: true, gatekeeperAssess: false, notarize: has('APPLE_ID', 'APPLE_APP_SPECIFIC_PASSWORD', 'APPLE_TEAM_ID') };
  delete cfg.mac.identity;
  cfg.mac.entitlements = cfg.mac.entitlementsInherit = 'build/entitlements.mac.plist';
  console.log('macOS: Developer-ID-Signatur' + (cfg.mac.notarize ? ' und Notarisierung' : ' (ohne Notarisierung: APPLE_ID usw. fehlen)'));
} else if (process.platform === 'darwin') console.log('macOS: ad-hoc signiert (keine Secrets)');

module.exports = cfg;
