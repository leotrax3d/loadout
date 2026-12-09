# Loadout – Umsetzungsplan

Stand: 2026-12-09 · Status: **freigegeben**, Phase 1 erledigt

## 1. Architektur im Überblick

```
Browser (Next.js App Router, React Client Components)
 ├─ Auswahl-State (Zustand) ──► Generatoren (reine TS-Funktionen, laufen im Browser UND auf dem Server)
 ├─ Teilen-Link: lz-string im URL-Fragment (#c=…)  → kein Server nötig
 └─ fetch /api/search, POST /api/loadouts

Vercel Functions (Node.js Runtime, Hobby)
 ├─ /api/search?system=&q=     → Adapter-Registry → parallel, Timeout je Quelle (~2,5 s)
 │                                → Upstash-Cache (TTL je Quelle) + Cache-Control s-maxage
 ├─ /api/loadouts (POST)       → Zod → ID-Prüfung → SHA-256 → Base62 (8) → Upstash SET NX
 ├─ /[id], /[id].ps1, /[id].sh → Route Handler: User-Agent → Skript (text/plain) oder Rewrite auf Browser-Seite
 └─ @upstash/ratelimit (Sliding Window pro IP)

Statische Daten (im Build gebündelt / unter /public/index)
 ├─ catalog/apps/*.yaml, catalog/templates/*.yaml → Build-Schritt validiert (Zod) → src/generated/catalog.json
 └─ winget- & scoop-Index (gz-JSON), nächtlich per GitHub Action neu erzeugt und committed
```

**Kernprinzip:** Ein `core`-Paket ohne Framework-Abhängigkeiten (Typen, Katalog-Schema, ID-Validierung, Quellwahl, Merge, Generatoren, Kurz-ID). UI und API-Routen nutzen es nur. Neue Quellen (npm, pip, cargo …) = neuer Adapter + Eintrag in Registry + Generator-Snippet, Kern bleibt unberührt.

### Quellen-Modul (Adapter)
```ts
interface SourceAdapter {
  id: SourceId;                      // 'winget' | 'choco' | 'scoop' | 'apt' | 'dnf' | 'pacman' | 'aur' | 'flatpak' | 'snap' | 'brew'
  platforms: SystemId[];
  idPattern: RegExp;                 // strenge Erlaubt-Liste
  validateId(id: string): boolean;
  search(q: string, ctx): Promise<SearchHit[]>;  // nur serverseitig
  cacheTtl: number;
}
```
Die Skript-Logik pro Quelle (install/update/uninstall/is-installed/bootstrap) liegt getrennt als `ScriptBackend` pro Quelle und Shell (`ps`/`bash`) – ebenfalls modular.

### Datenmodell der Konfiguration (versioniert)
```ts
{ v: 1, system: 'windows'|'debian'|'fedora'|'arch', lang: 'de'|'en',
  items: [{ app: 'firefox' | null, source: 'winget', pkg: 'Mozilla.Firefox', name: 'Firefox' }] }
```
Normalisierung (Sortierung, Trim, NFC, keine Duplikate) vor dem Hashen → gleiche Auswahl = gleiche ID. Freie Anzeigenamen werden ebenfalls validiert (Whitelist-Zeichen, Längenlimit) und im Skript nur als sicher gequotete Literale verwendet.

## 2. Ordnerstruktur

```
catalog/apps/*.yaml, catalog/templates/*.yaml
scripts/                build-catalog.ts, build-winget-index.ts, build-scoop-index.ts, gen-samples.ts
public/index/           winget.json.gz, scoop.json.gz
src/
  app/[locale]/         Startseite (Editor), Layout, 404
  app/[id]/             Browser-Ansicht einer Kurz-URL
  app/api/search, app/api/loadouts
  middleware.ts         i18n + UA-Erkennung für /{id}
  components/           ui/ (shadcn), system-picker, app-card, cart, search, export-dialog, script-preview
  core/                 types, schema, validate, select-source, merge, shortid, config-codec
  core/generators/      powershell/, bash/, backends/<source>.ts, messages.ts (de/en)
  adapters/             <source>.ts, registry.ts, repology.ts
  lib/                  redis.ts, ratelimit.ts, cache.ts
  messages/de.json, en.json
tests/                  unit + snapshots + malicious-input
.github/workflows/      ci.yml, e2e-dryrun.yml, nightly-index.yml
```

## 3. Phasenplan (je Phase ein Commit + Zusammenfassung)

1. **Grundgerüst** – Next.js 15/16 + TS strict, Tailwind, shadcn/ui, next-intl (Browser-Erkennung, Cookie nur für Sprache), next-themes, Layout, ESLint/Prettier, Vitest, CI (lint/typecheck/test/build), MIT, README de/en, `.env.example`.
2. **Katalog + UI** – Zod-Schema, ~100 Apps, 5 Vorlagen, Zielsystem-Kacheln, Kategorien, Auswahl-Leiste mit Quellwahl-Dropdown, Systemwechsel mit Umstellung/Markierung, Warnhinweise.
3. **Generatoren** – PS + Bash, Install/Update/Uninstall, DryRun, Bootstrap der Paketmanager, Skip, Fortschritt, Summary, Log, de/en; Sicherheits-Tests; ShellCheck, PSScriptAnalyzer, Dry-Run in Docker (Ubuntu/Fedora/Arch) und `windows-latest`; Export (Befehl, Download, Teilen-Link).
4. **Kurz-URLs** – Upstash, `/api/loadouts`, `/{id}` (+ `.ps1`/`.sh`, `?action=`), UA-Erkennung, 404-Skript, Rate-Limit.
5. **Live-Suche** – alle Adapter, Index-Action, Caching, Merge-Logik, Fehler pro Quelle.
6. **Feinschliff** – Leer-/Fehler-/Ladezustände, a11y, Mobil, Deployment-Anleitung (Vercel + Upstash Marketplace).

## 4. Wichtige Entscheidungen

- **Scoop unter Admin:** Das Hauptskript läuft elevated (für winget/choco). Der Scoop-Teil wird in einen **nicht-elevierten Kontext ausgelagert**: Wenn das Skript elevated ist, wird der Scoop-Block als eigener Scriptblock über einen Scheduled Task mit dem interaktiven Benutzer (`LogonType Interactive`, RunLevel Limited) ausgeführt und sein Ergebnis/Log zurückgelesen. Ist das Skript *nicht* elevated, läuft Scoop zuerst direkt, danach wird für winget/choco neu als Admin gestartet. Fallback, falls beides scheitert: verständlicher Hinweis + Befehl zum manuellen Ausführen. (Das offiziell vorgesehene `-RunAsAdmin` des Scoop-Installers verwende ich bewusst **nicht**, weil Scoop dann im Admin-Profil landet.)
- **Neustart als Admin nach `irm | iex`:** Kein Skriptpfad vorhanden → Skript lädt sich über seine eigene Kurz-URL (in den Generator eingebettet) neu, bzw. bei lokalem Export wird der Skriptinhalt in eine Temp-Datei geschrieben und mit `Start-Process -Verb RunAs` gestartet. Parameter (`-Action`, `-DryRun`) werden weitergereicht.
- **winget-Index-Größe:** ~8–9k Pakete × kompakte Felder ≈ 1,5–2 MB JSON, gz ≈ 400 KB. Liegt als statische Datei vor; die Suchfunktion lädt ihn einmal pro Instanz (Modul-Cache) – weit unter dem 250-MB-Funktionslimit.
- **Repology:** nur über Cache, eigener UA `Loadout/1.0 (+repo-URL)`, globaler Upstash-Rate-Limiter (1 req/s). Für Debian/Fedora ist Repology die einzige Live-Quelle; Arch nutzt zusätzlich die offizielle Suche.
- **UA-Erkennung:** `curl`, `Wget`, `WindowsPowerShell`, `PowerShell/` → Skript; alles andere → HTML. `.ps1`/`.sh` immer Skript.
- **Generator-Version** wird mit der Konfiguration gespeichert; das Skript wird immer mit dem aktuellen Generator erzeugt (Version im Kopfkommentar). Grund: Bugfixes kommen allen Links zugute.

## 5. Offene Punkte / Fragen an dich

1. **Repo-Name / Basis-URL:** Ist `loadout.vercel.app` tatsächlich frei? Falls nicht, wird nur `NEXT_PUBLIC_BASE_URL` geändert.
2. **Index-Dateien committen** (einfach, kostenlos, Historie wächst) **oder** als GitHub-Release-Asset (sauberer, aber Abruf zur Laufzeit von GitHub)? Mein Vorschlag: committen, Datei bleibt klein.
3. **AUR-Helper:** Vorschlag `paru` als Standard, `yay` wenn bereits vorhanden.
4. **Homebrew unter Linux** braucht einen Nicht-root-Benutzer und ~1 GB – nur als letzte Option, mit Warnhinweis. Einverstanden?
5. **Ubuntu & Snap:** Bei Apps wie Firefox ist apt unter Ubuntu ein Snap-Übergangspaket. Ich hinterlege im Katalog pro System eine Empfehlung (z. B. Firefox auf Debian-Familie → Flatpak). OK?

## 6. Risiken

- **Externe APIs** (Repology, Snap, Flathub, Choco OData) können sich ändern/drosseln → Adapter mit Timeouts, Cache, Fehlerstatus pro Quelle; Endpunkte prüfe ich in Phase 5 live und dokumentiere Abweichungen.
- **Echte Installationstests** auf Windows/Arch sind in CI nur als Dry-Run möglich; ein echter End-to-End-Test („Programme werden wirklich installiert“) ist nur teilweise (z. B. ein kleines Paket in Docker) automatisierbar. Abnahme auf echten Systemen machst du.
- **Scoop-Delegation per Scheduled Task** ist der fehleranfälligste Teil (Policies, Domänenrechner). Fallback ist eingeplant.
- **Paket-IDs im Katalog:** Ich prüfe sie gegen die Live-Quellen, wo das Netzwerk es erlaubt; nicht verifizierbare IDs landen in einer Liste `catalog/UNVERIFIED.md` und im README.
- **Vercel Hobby:** 10 s Funktionslimit, begrenzte Invocations → aggressives Edge-Caching; keine Cron-Jobs auf Vercel nötig (Indizes via GitHub Actions).
- **Upstash Free Tier** (~500k Befehle/Monat) – bei viel Traffic reicht es evtl. nicht; Suche fällt dann auf reinen Edge-Cache zurück statt zu brechen.

## 7. Entscheidungen nach Freigabe

- Offene Punkte 2–5 wie vorgeschlagen umgesetzt (Indizes siehe unten, `paru` bevorzugt, Homebrew nur zuletzt, Empfehlung pro System im Katalog).
- **Next.js 16:** `middleware.ts` heißt jetzt `proxy.ts`. Die User-Agent-Erkennung für `/{id}` kommt dorthin bzw. in einen Route Handler.
- **i18n ohne Sprach-Präfix in der URL:** Die Sprache kommt aus dem Cookie `NEXT_LOCALE` oder aus `Accept-Language`. So kollidieren Kurz-URLs `/{id}` nicht mit `/de`/`/en`, und Links sind sprachneutral.
- **Schriften:** System-Schriftarten statt Google Fonts (kein externer Abruf, kein Tracking).
- **Kurz-URLs:** statt `proxy.ts` per `rewrites` in `next.config.ts`: `/{id}.ps1|.sh` → Skript; `/{id}` mit Terminal-User-Agent (curl, wget, PowerShell, …) oder ohne User-Agent → Skript, sonst → Browser-Seite `/l/{id}`. Unbekannte IDs liefern im Terminal ein Fehlerskript (HTTP 200, Exit 1), damit `curl -f | bash` nicht still nichts tut.
- **Scoop unter Windows:** Scoop läuft zuerst ohne Admin-Rechte; alle anderen Pakete danach in einem erhöhten Kindprozess (`Start-Process -Verb RunAs`). Wird das Skript schon als Admin gestartet, wird Scoop mit `-RunAsAdmin` installiert (keine geplante Aufgabe).
- **Suchindizes (winget, Scoop, Homebrew):** nicht im Repo, sondern als Assets des Releases `search-index`, nächtlich gebaut von `.github/workflows/index.yml` mit `scripts/build-index.py`. winget kommt aus dem offiziellen `source.msix` (enthält Namen), nicht aus winget-pkgs. Basis-URL per `LOADOUT_INDEX_URL` änderbar.
- **Abweichungen bei Endpunkten:** Chocolatey liefert nur Atom-XML (kein JSON), die Paket-ID steht im `<title>` des Eintrags. Flathub-Suche ist `POST /api/v2/search`. Repology wird je System mit `inrepo=` gefiltert (Debian 13 + Ubuntu 24.04, Fedora 44) und auf 1 Anfrage/s gedrosselt.
- **Nicht verifizierte IDs:** siehe `catalog/UNVERIFIED.md`.

## 8. Stand

Phasen 1–6 umgesetzt. Offen bzw. Ideen: weitere Distributionen (openSUSE), Sprachen außer de/en, Icons für alle Katalog-Apps.
