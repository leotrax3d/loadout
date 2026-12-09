# Loadout

**[Deutsch](#deutsch) · [English](#english)**

---

## Deutsch

Loadout ist eine Website, auf der du Programme für ein frisch installiertes **Windows** oder **Linux** (Debian/Ubuntu/Mint, Fedora/RHEL, Arch/Manjaro/CachyOS) zusammenklickst. Am Ende bekommst du einen fertigen Installationsbefehl, eine Skript-Datei, einen Kurzlink oder einen teilbaren Link. Kurzlinks gelten 7 Tage; wer denselben Loadout erneut speichert, verlängert sie.

Umgekehrt geht es auch: Einen Loadout-Link, einen Installationsbefehl oder eine Paketliste des laufenden Systems (`winget export`, `apt-mark showmanual`, `dnf repoquery --userinstalled`, `pacman -Qqe`, `flatpak list`, `snap list`, `choco list`, `scoop export`) unter **Importieren** einfügen oder einfach auf der Seite einfügen. Loadout erkennt System und Apps und lädt sie in den Editor.

Wer das Skript über den Kurzlink startet, sieht den Fortschritt live im Browser unter `/live/…`: welches Paket gerade dran ist, was fertig ist und was fehlgeschlagen ist. Übertragen werden nur Paketnamen, Quelle, Status und Dauer; die Einträge verfallen nach 6 Stunden. Abschalten mit `--no-live` (Linux), `-NoLive` (Windows) oder `LOADOUT_NO_LIVE=1`.

Jedes Paket hat ein Zeitlimit von 30 Minuten (`LOADOUT_TIMEOUT_MIN`, `0` = keins). Hängt ein Installer, bricht das Skript ihn ab, markiert das Paket als fehlgeschlagen und macht mit dem nächsten weiter. Unter Windows läuft der Teil mit Adminrechten in einem unsichtbaren Fenster; Fortschritt und Ergebnisse erscheinen im ursprünglichen Fenster.

Unter **Listen** lassen sich Packlisten mit Namen speichern und später wieder laden. Sie bleiben im Browser (localStorage) und gehen nicht an den Server.

Unterstützte Paketquellen: winget, Chocolatey, Scoop, apt, dnf, pacman, AUR, Flatpak, Snap, Homebrew (Linux).

- Kuratierter Katalog (über 140 Apps), Vorlagen und Live-Suche in allen Paketquellen
- Skripte zum Installieren, Aktualisieren, Deinstallieren und als Probelauf (`--dry-run` / `-DryRun`)
- Bereits installierte Pakete werden übersprungen, mit Fortschritt, Zusammenfassung und Logdatei
- Keine Konten, Cookies nur für Sprache und Farbschema; anonyme Besucherstatistik über Vercel Web Analytics (ohne Cookies)
- Open Source (MIT)

> **Hinweis:** Sieh dir Skripte aus dem Internet immer an, bevor du sie ausführst. Loadout zeigt dir vor dem Kopieren das vollständige Skript; über `https://…/{id}.sh` bzw. `.ps1` kannst du es auch erst herunterladen.

### Lokal starten

Voraussetzung: Node.js 22+

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Ohne Upstash-Zugangsdaten nutzt die Entwicklungsumgebung einen Speicher im Arbeitsspeicher. Weitere Befehle: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run samples` (Beispielskripte nach `samples/`).

### Auf Vercel deployen (kostenlos)

1. Repository auf Vercel importieren (Hobby-Tarif, Framework „Next.js“ wird erkannt).
2. Unter **Storage → Marketplace** die Integration **Upstash for Redis** (kostenloser Tarif) hinzufügen und mit dem Projekt verbinden. Sie setzt `KV_REST_API_URL` und `KV_REST_API_TOKEN` automatisch.
3. Optional `NEXT_PUBLIC_BASE_URL` auf die eigene Domain setzen (Standard: `https://loadout-opal.vercel.app`).
4. Optional unter **Analytics** „Web Analytics“ aktivieren (kostenlos im Hobby-Tarif).
5. Deployen. Ohne Redis funktionieren alles außer Kurz-URLs; die Suche cacht dann nur pro Instanz.

Der Suchindex für winget, Scoop und Homebrew wird nachts von GitHub Actions gebaut und als Release `search-index` veröffentlicht. Bei einem Fork einmal den Workflow „Search index“ manuell starten oder `LOADOUT_INDEX_URL` setzen.

### App zum Katalog hinzufügen

1. Datei `catalog/apps/<id>.yaml` anlegen (Vorlage: eine vorhandene Datei). Pflichtfelder: `id`, `name`, `description` (de/en), `categories`, `homepage` (https), `packages` (mindestens eine Quelle). Optional: `icon` (Slug von [Simple Icons](https://simpleicons.org)), `tags`, `popular`, `requiresReboot`, `requiresAdmin`, `recommended` (bevorzugte Quelle pro System).
2. `npm run catalog` prüft das Schema und die Paket-IDs gegen die Allow-Listen.
3. `npm run catalog:verify` prüft, ob die IDs in den offiziellen Quellen existieren. Was nicht automatisch prüfbar ist, kommt nach [`catalog/UNVERIFIED.md`](catalog/UNVERIFIED.md).
4. Vorlagen liegen in `catalog/templates/*.yaml`.

### Sicherheit

Paket-IDs aus Katalog, Suche, geteilten Links und Kurz-URLs werden gegen strikte Muster pro Quelle geprüft, bevor sie in ein Skript gelangen; alles wird zusätzlich gequotet. Skripte laden nur von offiziellen HTTPS-Quellen. Siehe `src/core/validate.ts` und `tests/validate.test.ts`.

### Weitere Infos

Architektur und Entscheidungen: [PLAN.md](PLAN.md). Icons: [Simple Icons](https://simpleicons.org) (CC0); Markennamen und Logos gehören ihren Inhabern.

---

## English

Loadout is a website where you pick apps for a freshly installed **Windows** or **Linux** system (Debian/Ubuntu/Mint, Fedora/RHEL, Arch/Manjaro/CachyOS) and get a ready-to-run install command, a script file, a short URL or a shareable link. Short URLs last 7 days; saving the same loadout again renews them.

It also works the other way round: paste a Loadout link, an install command or a package list from a running system (`winget export`, `apt-mark showmanual`, `dnf repoquery --userinstalled`, `pacman -Qqe`, `flatpak list`, `snap list`, `choco list`, `scoop export`) into **Import**, or anywhere on the page. Loadout detects the system and apps and loads them into the editor.

When you run the script through a short URL, the browser shows live progress at `/live/…`: the package being installed, what finished and what failed. Only package names, source, state and duration are sent, and they expire after 6 hours. Turn it off with `--no-live` (Linux), `-NoLive` (Windows) or `LOADOUT_NO_LIVE=1`.

Each package has a 30-minute time limit (`LOADOUT_TIMEOUT_MIN`, `0` = none). If an installer hangs, the script stops it, marks the package as failed and moves on. On Windows the part that needs admin rights runs in a hidden window; progress and results show up in the original one.

**Lists** saves packing lists under a name so you can load them later. They stay in the browser (localStorage) and are never sent to the server.

Supported package sources: winget, Chocolatey, Scoop, apt, dnf, pacman, AUR, Flatpak, Snap, Homebrew (Linux).

- Curated catalog (140+ apps), templates and live search across all package sources
- Scripts to install, update, uninstall, and to dry-run (`--dry-run` / `-DryRun`)
- Skips packages that are already installed; progress, summary and log file
- No accounts, cookies only for language and theme; anonymous visitor stats via Vercel Web Analytics (cookieless)
- Open source (MIT)

> **Note:** Always review scripts from the internet before running them. Loadout shows you the full script before you copy it; you can also download it first from `https://…/{id}.sh` or `.ps1`.

### Run locally

Requires Node.js 22+

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

Without Upstash credentials, development uses an in-memory store. More commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run samples` (sample scripts in `samples/`).

### Deploy to Vercel (free)

1. Import the repository in Vercel (Hobby plan; the Next.js framework is detected).
2. Under **Storage → Marketplace**, add **Upstash for Redis** (free plan) and connect it to the project. It sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Optionally set `NEXT_PUBLIC_BASE_URL` to your own domain (default `https://loadout-opal.vercel.app`).
4. Optionally enable **Analytics → Web Analytics** (free on Hobby).
5. Deploy. Without Redis everything except short URLs works; search then caches per instance only.

The winget, Scoop and Homebrew search index is built nightly by GitHub Actions and published as release `search-index`. In a fork, run the "Search index" workflow once by hand or set `LOADOUT_INDEX_URL`.

### Adding an app to the catalog

1. Create `catalog/apps/<id>.yaml` (copy an existing file). Required: `id`, `name`, `description` (de/en), `categories`, `homepage` (https), `packages` (at least one source). Optional: `icon` ([Simple Icons](https://simpleicons.org) slug), `tags`, `popular`, `requiresReboot`, `requiresAdmin`, `recommended` (preferred source per system).
2. `npm run catalog` checks the schema and validates package IDs against the allow-lists.
3. `npm run catalog:verify` checks that the IDs exist in the official sources. IDs that cannot be checked automatically go into [`catalog/UNVERIFIED.md`](catalog/UNVERIFIED.md).
4. Templates live in `catalog/templates/*.yaml`.

### Security

Package IDs from the catalog, search, share links and short URLs are checked against strict per-source patterns before they reach a script, and everything is quoted on top. Scripts download only from official HTTPS sources. See `src/core/validate.ts` and `tests/validate.test.ts`.

### More

Architecture and decisions: [PLAN.md](PLAN.md) (German). Icons: [Simple Icons](https://simpleicons.org) (CC0); brand names and logos belong to their owners.

## License

[MIT](LICENSE)
