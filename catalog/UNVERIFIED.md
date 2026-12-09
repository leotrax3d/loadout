# Nicht automatisch verifizierte Paket-IDs / Package IDs not verified automatically

`npm run catalog:verify` prüft jede Paket-ID im Katalog gegen die offizielle Quelle
(winget-pkgs, Chocolatey, Scoop-Buckets, Debian/Ubuntu über Launchpad, Fedora mdapi,
archlinux.org, AUR, Flathub, Snap Store, formulae.brew.sh).
`npm run catalog:verify` checks every package ID against its official source.

Stand / as of 2026-12-09: alle IDs bestätigt, mit dieser Ausnahme / all IDs confirmed except:

| App | Quelle / source | ID | Grund / reason |
| --- | --- | --- | --- |
| Node.js | dnf | `nodejs` | Virtuelles „Provides“ (Fedora liefert `nodejs22`/`nodejs24`, beide stellen `nodejs` bereit); mdapi kennt nur echte Paketnamen. `dnf install nodejs` funktioniert. / Virtual provide; mdapi only knows real package names. `dnf install nodejs` works. |
