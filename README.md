# Loadout

**[Deutsch](#deutsch) · [English](#english)**

<!-- Screenshot: Startseite / home page -->
<!-- ![Loadout](docs/screenshot-home.png) -->

---

## Deutsch

Loadout ist eine Website, auf der du Programme für ein frisch installiertes **Windows** oder **Linux** (Debian/Ubuntu/Mint, Fedora/RHEL, Arch/Manjaro/CachyOS) zusammenklickst. Am Ende bekommst du einen fertigen Installationsbefehl, eine Skript-Datei, einen Kurzlink oder einen teilbaren Link.

Unterstützte Paketquellen: winget, Chocolatey, Scoop, apt, dnf, pacman, AUR, Flatpak, Snap, Homebrew (Linux).

- Keine Konten, kein Tracking, Cookies nur für Sprache und Farbschema
- Erzeugte Skripte: Installieren, Aktualisieren, Deinstallieren, Probelauf
- Open Source (MIT)

> **Hinweis:** Sieh dir Skripte aus dem Internet immer an, bevor du sie ausführst. Loadout zeigt dir vor dem Kopieren das vollständige Skript.

### Lokal starten

Voraussetzung: Node.js 22+

```bash
npm install
cp .env.example .env.local
npm run dev
```

Weitere Befehle: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

### App zum Katalog hinzufügen

Der kuratierte Katalog liegt unter `catalog/apps/*.yaml` (folgt in Phase 2). Eine genaue Anleitung ergänzen wir dort.

### Projektstand

Siehe [PLAN.md](PLAN.md).

---

## English

Loadout is a website where you pick apps for a freshly installed **Windows** or **Linux** system (Debian/Ubuntu/Mint, Fedora/RHEL, Arch/Manjaro/CachyOS) and get a ready-to-run install command, a script file, a short URL or a shareable link.

Supported package sources: winget, Chocolatey, Scoop, apt, dnf, pacman, AUR, Flatpak, Snap, Homebrew (Linux).

- No accounts, no tracking, cookies only for language and theme
- Generated scripts: install, update, uninstall, dry run
- Open source (MIT)

> **Note:** Always review scripts from the internet before running them. Loadout shows you the full script before you copy it.

### Run locally

Requires Node.js 22+

```bash
npm install
cp .env.example .env.local
npm run dev
```

More commands: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.

### Adding an app to the catalog

The curated catalog lives in `catalog/apps/*.yaml` (coming in phase 2). Detailed instructions will follow there.

### Status

See [PLAN.md](PLAN.md).

## License

[MIT](LICENSE)
