# PDF Werkbank – Desktop-App

Die [PDF Werkbank](https://github.com/conlog06/pdf-werkbank) als richtige App für **Windows** und **macOS**: Bibliothek mit Ordnern wie bei GoodNotes, kompletter PDF-Editor und Abgleich mit der Webseite.

## Herunterladen

Unter **[Releases](https://github.com/conlog06/pdf-werkbank-app/releases/latest)**:

| System | Datei |
|---|---|
| Windows 10/11 | `PDF-Werkbank-Setup-<version>.exe` |
| Mac mit Apple-Chip (M1–M4) | `PDF-Werkbank-<version>-mac-arm64.dmg` |
| Mac mit Intel | `PDF-Werkbank-<version>-mac-x64.dmg` |
| Android 8+ | `PDF-Werkbank-<version>-Android.apk` |

**Erster Start:** Die App ist (noch) nicht von Microsoft bzw. Apple signiert (vorbereitet, siehe [Installer signieren](#installer-signieren)).
- *Windows:* Bei „Der Computer wurde durch Windows geschützt“ auf **Weitere Informationen → Trotzdem ausführen**.
- *Android:* APK auf dem Handy öffnen und „Installation aus dieser Quelle erlauben“ bestätigen. Speichern und Exportieren laufen über „Teilen“ (Dateien, Drive, Mail). Updates: neue APK aus dem Release installieren.
- *macOS:* App in den Programme-Ordner ziehen, dann **Rechtsklick → Öffnen → Öffnen**. Bei neueren macOS-Versionen: *Systemeinstellungen → Datenschutz & Sicherheit → Dennoch öffnen*.

**Updates kommen automatisch:** Die App sucht beim Start und alle 4 Stunden nach neuen Versionen, lädt sie im Hintergrund und bietet dann „Jetzt neu starten“ an. Das gilt für Windows und macOS (auf dem Mac muss die App im Programme-Ordner liegen).

## Was die App kann

- **Bibliothek:** Ordner und Unterordner mit Farben und Symbolen, Cover-Vorschauen, Kacheln oder Liste, Suche, Favoriten, Zuletzt geöffnet, Papierkorb, Mehrfachauswahl, Drag & Drop (auch PDFs aus Explorer/Finder ins Fenster)
- **Notizbücher:** blanko, liniert, kariert oder punktiert, mit farbigem Deckblatt
- **Editor:** alles aus der Webversion – Texte ändern, Inhalte verschieben und entfernen, Schwärzen, Stifte mit Druckstärke, Formen, Markieren mit Text, Kommentare, Messen, Formulare, Seiten verwalten, Rechner mit Graphen. Änderungen werden automatisch in der Bibliothek gesichert, „Exportieren“ erzeugt die PDF-Datei.
- **PDFs öffnen** per Doppelklick bzw. „Öffnen mit → PDF Werkbank“: landen in der Bibliothek und gehen direkt auf.
- **Sync:** Mit demselben Konto haben Webseite und App dieselben Ordner, Dokumente und Markierungen, live und auch offline (Abgleich beim nächsten Online-Sein).
- **Google Drive:** automatisches Backup aller Dokumente als PDF in „Meine Ablage › PDF Werkbank“, mit derselben Ordnerstruktur. Einmal im Browser anmelden, danach läuft es im Hintergrund.
- **Standard-PDF-Programm:** Doppelklick auf eine PDF öffnet sie direkt in einem eigenen Fenster, Speichern schreibt in dieselbe Datei (mit Sicherheitskopie des Originals). Festlegen: Bibliothek › Einstellungen › App; unter Windows öffnet sich dafür die Seite „Standard-Apps“.
- **KI mit ChatGPT-Abo:** Im Editor ✦ → „Mit ChatGPT anmelden“. Die Anmeldung läuft im System-Browser (OpenAI „Sign in with ChatGPT“ für Open-Source- und lokale Apps), danach nutzt der KI-Assistent dein Plus- oder Pro-Abo. Alternativ ein OpenAI- oder Claude-API-Schlüssel; Zugänge liegen verschlüsselt im System-Schlüsselbund.
- Läuft komplett offline, eigene Fensterleiste, heller und dunkler Modus.

## Sync einrichten

Der Abgleich nutzt ein kostenloses [Supabase](https://supabase.com)-Projekt. Die Schritte stehen im [README der Webversion](https://github.com/conlog06/pdf-werkbank#bibliothek-und-sync). Sind die Werte dort in `js/config.js` eingetragen, übernimmt die App sie beim nächsten Build automatisch. Sonst kann man sie in der App unten links unter **Sync** eintragen.

## Google Drive einrichten

Schritte im [README der Webversion](https://github.com/conlog06/pdf-werkbank#google-drive-automatisches-backup). Für die App zusätzlich den Clientschlüssel des Desktop-Clients hier im Repo unter *Settings → Secrets and variables → Actions → New repository secret* als **`GOOGLE_DESKTOP_SECRET`** speichern. Der Build setzt ihn ein.

## iPhone und iPad

Ab 2.2 baut die CI zusätzlich eine iOS-App (`PDF-Werkbank-<Version>-iOS-unsigniert.ipa` im Release). Sie ist **nicht signiert** und lässt sich deshalb nicht direkt installieren:

- **Ohne Kosten:** mit [Sideloadly](https://sideloadly.io) oder AltStore und deiner Apple-ID auf das eigene Gerät laden. Mit einer kostenlosen Apple-ID läuft die App 7 Tage, danach neu aufspielen.
- **Dauerhaft / für andere:** Apple Developer Program (99 $/Jahr) – dann über TestFlight oder den App Store verteilen. Dafür müssten noch Zertifikat und Provisioning-Profil als Secrets in die CI.
- **TestFlight (ab 2.3 vorbereitet):** Sobald diese Secrets im Repo hinterlegt sind, signiert die CI die App und lädt jeden Build von `main` zu TestFlight hoch:
  `IOS_TEAM_ID` (Team-ID), `IOS_P12` (Base64 des Zertifikats „Apple Distribution“ als .p12) und `IOS_P12_PASSWORD`, `IOS_PROFILE` (Base64 eines App-Store-Provisioning-Profils für `de.loggx.pdfwerkbank`), `ASC_KEY_ID`, `ASC_ISSUER_ID` und `ASC_KEY` (Inhalt der .p8-Datei eines App-Store-Connect-API-Schlüssels mit der Rolle „App Manager“). Vorher in App Store Connect einmal die App mit dieser Bundle-ID anlegen.
- **Einfachste Variante:** die Web-App in Safari öffnen und „Zum Home-Bildschirm“ wählen; sie läuft im Vollbild, offline und mit Apple Pencil.

## Belegeingang aus dem Postfach

Ab 2.4 holt die Desktop-App Rechnungen aus einem Mail-Postfach (Rechnungen → Belege → Automatischer Eingang). Das Postfach wird per IMAP nur lesend geöffnet, geladen werden nur PDF-Anhänge; die Zugangsdaten liegen verschlüsselt in `imap.bin`. GMX, WEB.DE und Gmail brauchen meist ein App-Passwort, Outlook.com und Microsoft 365 erlauben diesen Weg nicht.

## Android-Widget „Heute“

Ab 2.3 gibt es auf Android ein Startbildschirm-Widget (lange auf den Startbildschirm tippen → Widgets → PDF Werkbank): nächste Vorlesung, heutiger Lernstoff, nächste Prüfung. Die App schreibt die Daten über Capacitor Preferences; das Widget aktualisiert sich beim Verlassen der App und alle 30 Minuten.

## Stundenplan-Abo

Die Desktop-App holt Kalender-Links (iCal/webcal) selbst ab (`fetch-text` im Hauptprozess, nur http/https, höchstens 5 MB), weil Hochschulserver das Abrufen aus dem Browser meist sperren. Android nutzt dafür CapacitorHttp.

## Rechnungen per E-Mail (SMTP)

Ab 2.1 verschickt die App Rechnungen und Angebote direkt (Bibliothek › Rechnungen › Senden). Postausgang einmal einrichten: Server, Port (587 mit STARTTLS oder 465 mit SSL), Benutzer, Passwort. Bei Gmail, GMX, WEB.DE und Outlook ein **App-Passwort** verwenden. Die Zugangsdaten liegen verschlüsselt im Schlüsselbund bzw. in der Windows-Anmeldeverwaltung (`smtp.bin`, Electron `safeStorage`). Auf Wunsch geht eine Kopie per BCC an dich.

## Installer signieren

Ohne Signatur warnen Windows (SmartScreen) und macOS (Gatekeeper) beim ersten Start. Der Build ist vorbereitet: Sobald die passenden **Secrets** im Repo hinterlegt sind (*Settings → Secrets and variables → Actions*), signiert die CI automatisch. Ohne Secrets bleibt alles wie bisher. Die Logik steht in `scripts/builder-config.cjs`.

**macOS – Apple Developer Program (99 $/Jahr, auch für Privatpersonen in Deutschland):** In Xcode bzw. auf developer.apple.com ein Zertifikat „Developer ID Application“ erstellen, als `.p12` exportieren und Base64-kodiert speichern (`base64 -i cert.p12 | pbcopy`).
- `MAC_CSC_LINK` (Base64 der .p12), `MAC_CSC_KEY_PASSWORD`
- Für die Notarisierung (sonst warnt macOS trotzdem): `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD` (auf appleid.apple.com erzeugen), `APPLE_TEAM_ID`

**Windows – Azure Artifact Signing (früher „Trusted Signing“):** der günstigste Weg ohne USB-Token, Basic-Tarif um 10 $ im Monat (Preis vor Abschluss auf der Azure-Preisseite prüfen). **Wichtig:** Laut Microsoft können Privatpersonen nur aus den USA und Kanada teilnehmen; in der EU geht es nur für eine **Organisation** (eingetragenes Unternehmen) mit Identitätsprüfung. Einrichtung: Azure-Konto → Artifact-Signing-Konto (Region z. B. Germany West Central) → Identitätsprüfung → Zertifikatsprofil „Public Trust“ → App-Registrierung mit Rolle „Artifact Signing Certificate Profile Signer“.
- `AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`
- `AZURE_SIGN_ENDPOINT` (z. B. `https://weu.codesigning.azure.net`), `AZURE_SIGN_ACCOUNT`, `AZURE_SIGN_PROFILE`, `AZURE_SIGN_PUBLISHER` (Name genau wie im Zertifikat)

**Windows – klassisches Zertifikat:** Wer noch eine `.pfx` hat: `WIN_CSC_LINK` (Base64) und `WIN_CSC_KEY_PASSWORD`. Neue OV-Zertifikate werden seit 2023 nur noch auf Hardware-Token oder in Cloud-HSMs ausgegeben (z. B. Certum „Open Source Code Signing“, auch für Privatpersonen); die lassen sich nicht ohne Weiteres in GitHub Actions nutzen und müssten lokal unter Windows signiert werden.

Ohne Signatur sammelt SmartScreen mit der Zeit „Reputation“ – je mehr Downloads, desto seltener die Warnung.

## Auf echten Geräten testen

Die CI baut und prüft die Installer auf echten Windows- und Mac-Rechnern (Installation, Anmeldung als PDF-Programm). Vor einem Release zusätzlich von Hand: Doppelklick auf eine PDF, Speichern in dieselbe Datei, Update-Hinweis, Rechnung per SMTP, Android: Erinnerung bei geschlossener App, Teilen-Menü. Die vollständige Liste steht im [README der Webversion](https://github.com/conlog06/pdf-werkbank#testen-auf-echten-geräten).

## Entwickeln

```bash
git clone https://github.com/conlog06/pdf-werkbank-app
git clone https://github.com/conlog06/pdf-werkbank     # Weboberfläche daneben
cd pdf-werkbank-app
npm install
npm run prepare-web   # holt die Weboberfläche nach web/ und macht sie offline-fähig
npm start
```

Installer lokal bauen: `npm run dist:win` (unter Windows) bzw. `npm run dist:mac` (auf einem Mac).

## Neue Version veröffentlichen

1. In `package.json` die `version` erhöhen (z. B. `1.0.1`).
2. Committen und auf `main` pushen.
3. GitHub Actions baut Windows- und Mac-Installer und legt sie als Release `v1.0.1` ab. Die installierte Windows-App holt sich das Update von selbst.

## Aufbau

| Datei | Inhalt |
|---|---|
| `main.js` | Fenster, eigenes Protokoll `app://werkbank`, Menü, PDF-Dateizuordnung, Updates |
| `preload.js` | Schmale Brücke zur Oberfläche (`window.wbDesktop`) |
| `default-app.js` | Standard-PDF-Programm abfragen/setzen (macOS Launch Services, Windows-Einstellungen) |
| `build/installer.nsh` | Meldet die App bei Windows als PDF-Programm an (Standard-Apps) |
| `chatgpt-auth.js` | „Mit ChatGPT anmelden“: Anmeldung im System-Browser (PKCE, Rücksprung auf 127.0.0.1), Token erneuern |
| `scripts/prepare-web.mjs` | Kopiert die Weboberfläche nach `web/`, bindet pdf.js und pdf-lib lokal ein |
| `scripts/adhoc-sign.cjs` | Ad-hoc-Signatur für macOS ohne Apple-Entwicklerkonto |
| `web/` | Erzeugte Weboberfläche (nicht von Hand ändern) |
| `.github/workflows/build.yml` | Baut die Installer für Windows und macOS |
