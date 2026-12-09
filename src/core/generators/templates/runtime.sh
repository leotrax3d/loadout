# ---------------------------------------------------------------------------
# Loadout runtime (static part, identical for every loadout)
# ---------------------------------------------------------------------------

ACTION="$LOADOUT_DEFAULT_ACTION"
DRY_RUN=0
ASSUME_YES=0

usage() {
  printf '%s\n' "$M_USAGE"
  printf '  %s\n' \
    '--install      (default)' \
    '--update' \
    '--uninstall' \
    '--dry-run, -n' \
    '--yes, -y' \
    '--help, -h'
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --install) ACTION='install' ;;
    --update) ACTION='update' ;;
    --uninstall) ACTION='uninstall' ;;
    --dry-run | -n) DRY_RUN=1 ;;
    --yes | -y) ASSUME_YES=1 ;;
    --help | -h)
      usage
      exit 0
      ;;
    *)
      printf '%s %s\n' "$M_UNKNOWN_OPTION" "$1" >&2
      usage >&2
      exit 2
      ;;
  esac
  shift
done

if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_DIM=$'\033[2m'
  C_RED=$'\033[31m'
  C_GREEN=$'\033[32m'
  C_YELLOW=$'\033[33m'
  C_BLUE=$'\033[34m'
  C_CYAN=$'\033[36m'
else
  C_RESET='' C_BOLD='' C_DIM='' C_RED='' C_GREEN='' C_YELLOW='' C_BLUE='' C_CYAN=''
fi

LOG_FILE="$(mktemp "${TMPDIR:-/tmp}/loadout-XXXXXXXX")"
mv "$LOG_FILE" "$LOG_FILE.log" && LOG_FILE="$LOG_FILE.log"

log() { printf '%s\n' "$*" >>"$LOG_FILE"; }
info() {
  printf '%s\n' "${C_BLUE}==>${C_RESET} $*"
  log "==> $*"
}
warn() {
  printf '%s\n' "${C_YELLOW}!!  $*${C_RESET}" >&2
  log "!!  $*"
}
error() {
  printf '%s\n' "${C_RED}✗   $*${C_RESET}" >&2
  log "ERROR $*"
}

# Run a command, sending its output to the log file. In dry-run mode only print it.
run() {
  if [ "$DRY_RUN" = 1 ]; then
    printf '%s\n' "    ${C_DIM}${M_WOULD_RUN}: $*${C_RESET}"
    return 0
  fi
  log "+ $*"
  "$@" >>"$LOG_FILE" 2>&1
}

IS_ROOT=0
[ "$(id -u)" -eq 0 ] && IS_ROOT=1

as_root() {
  if [ "$IS_ROOT" = 1 ]; then
    run "$@"
  else
    run sudo "$@"
  fi
}

# AUR helpers and Homebrew refuse to run as root: use the invoking user instead.
TARGET_USER=''
if [ "$IS_ROOT" = 1 ]; then
  if [ -n "${SUDO_USER:-}" ] && [ "${SUDO_USER}" != 'root' ]; then
    TARGET_USER="$SUDO_USER"
  fi
else
  TARGET_USER="$(id -un)"
fi

as_user() {
  if [ "$IS_ROOT" = 0 ]; then
    run "$@"
  elif [ -n "$TARGET_USER" ]; then
    run sudo -u "$TARGET_USER" -H "$@"
  else
    error "$M_NEEDS_NON_ROOT"
    return 1
  fi
}

quiet() { "$@" >/dev/null 2>&1; }

have() { command -v "$1" >/dev/null 2>&1; }

confirm() {
  # $1 = question. Returns 0 for yes. Reads from the terminal even when piped (curl | bash).
  if [ "$ASSUME_YES" = 1 ]; then return 1; fi
  if ! { : </dev/tty; } 2>/dev/null; then return 1; fi
  local answer=''
  printf '%s ' "$1 [y/N]" >/dev/tty
  read -r answer </dev/tty || true
  case "$answer" in
    y | Y | yes | j | J | ja) return 0 ;;
    *) return 1 ;;
  esac
}

check_os() {
  if [ "$(uname -s)" != 'Linux' ]; then
    error "$M_NOT_LINUX"
    exit 2
  fi
  local ids=''
  if [ -r /etc/os-release ]; then
    ids="$(
      # shellcheck source=/dev/null
      . /etc/os-release
      printf '%s %s' "${ID:-}" "${ID_LIKE:-}"
    )"
  fi
  local want
  for want in $EXPECTED_OS_IDS; do
    case " $ids " in
      *" $want "*) return 0 ;;
    esac
  done
  warn "$M_OS_MISMATCH ${ids:-?} ≠ $LOADOUT_SYSTEM_LABEL"
  if [ "$ASSUME_YES" = 1 ]; then
    error "$M_ABORTED"
    exit 2
  fi
  if confirm "$M_CONTINUE_ANYWAY"; then
    return 0
  fi
  error "$M_ABORTED"
  exit 2
}

SUDO_KEEPALIVE_PID=''
# shellcheck disable=SC2317,SC2329 # invoked via trap
cleanup() {
  if [ -n "$SUDO_KEEPALIVE_PID" ]; then
    kill "$SUDO_KEEPALIVE_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

ensure_sudo() {
  [ "$DRY_RUN" = 1 ] && return 0
  [ "$IS_ROOT" = 1 ] && return 0
  if ! have sudo; then
    error "$M_NO_SUDO"
    exit 2
  fi
  info "$M_SUDO_PROMPT"
  if ! sudo -v; then
    error "$M_NO_SUDO"
    exit 2
  fi
  (
    while kill -0 "$$" 2>/dev/null; do
      sudo -n true 2>/dev/null || exit 0
      sleep 50
    done
  ) &
  SUDO_KEEPALIVE_PID=$!
}

# ---------------------------------------------------------------- package managers

APT_UPDATED=0
PACMAN_SYNCED=0
AUR_HELPER=''
BREW=''
FLATHUB_READY=0
SNAP_READY=0

native_install() {
  # Install helper packages with the distribution's own package manager.
  case "$LOADOUT_SYSTEM" in
    debian)
      apt_refresh
      as_root env DEBIAN_FRONTEND=noninteractive apt-get install -y "$@"
      ;;
    fedora) as_root dnf install -y "$@" ;;
    arch)
      pacman_sync
      as_root pacman -S --needed --noconfirm "$@"
      ;;
  esac
}

apt_refresh() {
  [ "$APT_UPDATED" = 1 ] && return 0
  info "$M_REFRESHING apt"
  as_root env DEBIAN_FRONTEND=noninteractive apt-get update -y
  APT_UPDATED=1
}

pacman_sync() {
  [ "$PACMAN_SYNCED" = 1 ] && return 0
  # Arch does not support partial upgrades, so sync and upgrade once.
  info "$M_REFRESHING pacman (-Syu)"
  as_root pacman -Syu --noconfirm
  PACMAN_SYNCED=1
}

find_aur_helper() {
  if have paru; then
    AUR_HELPER='paru'
  elif have yay; then
    AUR_HELPER='yay'
  fi
}

ensure_aur() {
  find_aur_helper
  [ -n "$AUR_HELPER" ] && return 0
  if [ "$ACTION" != 'install' ]; then return 1; fi
  if [ -z "$TARGET_USER" ]; then
    error "$M_NEEDS_NON_ROOT"
    return 1
  fi
  info "$M_BOOTSTRAP paru (AUR)"
  native_install base-devel git || return 1
  if [ "$DRY_RUN" = 1 ]; then
    AUR_HELPER='paru'
    return 0
  fi
  local dir
  dir="$(mktemp -d)"
  chmod 755 "$dir"
  [ "$IS_ROOT" = 1 ] && chown "$TARGET_USER" "$dir"
  if as_user git clone --depth 1 https://aur.archlinux.org/paru-bin.git "$dir/paru-bin" &&
    (cd "$dir/paru-bin" && as_user makepkg -si --noconfirm); then
    rm -rf "$dir"
    AUR_HELPER='paru'
    return 0
  fi
  rm -rf "$dir"
  error "$M_BOOTSTRAP_FAILED paru"
  return 1
}

ensure_flatpak() {
  if ! have flatpak; then
    if [ "$ACTION" != 'install' ]; then return 1; fi
    info "$M_BOOTSTRAP Flatpak"
    native_install flatpak || return 1
  fi
  if [ "$FLATHUB_READY" = 0 ] && [ "$ACTION" = 'install' ]; then
    as_root flatpak remote-add --system --if-not-exists flathub https://dl.flathub.org/repo/flathub.flatpakrepo || return 1
    FLATHUB_READY=1
  fi
  return 0
}

ensure_snap() {
  [ "$SNAP_READY" = 1 ] && return 0
  if ! have snap; then
    if [ "$ACTION" != 'install' ]; then return 1; fi
    info "$M_BOOTSTRAP snapd"
    case "$LOADOUT_SYSTEM" in
      arch)
        ensure_aur || return 1
        aur_install snapd || return 1
        as_root systemctl enable --now snapd.apparmor.service || true
        ;;
      *) native_install snapd || return 1 ;;
    esac
    as_root systemctl enable --now snapd.socket || true
    if [ "$LOADOUT_SYSTEM" != 'debian' ] && [ ! -e /snap ]; then
      as_root ln -s /var/lib/snapd/snap /snap || true
    fi
    if [ "$DRY_RUN" = 0 ]; then
      as_root snap wait system seed.loaded || true
    fi
  fi
  SNAP_READY=1
  return 0
}

find_brew() {
  if have brew; then
    BREW="$(command -v brew)"
    return 0
  fi
  local candidate
  for candidate in /home/linuxbrew/.linuxbrew/bin/brew "${HOME:-/nonexistent}/.linuxbrew/bin/brew"; do
    if [ -x "$candidate" ]; then
      BREW="$candidate"
      return 0
    fi
  done
  return 1
}

ensure_brew() {
  find_brew && return 0
  if [ "$ACTION" != 'install' ]; then return 1; fi
  if [ -z "$TARGET_USER" ]; then
    error "$M_NEEDS_NON_ROOT"
    return 1
  fi
  info "$M_BOOTSTRAP Homebrew"
  case "$LOADOUT_SYSTEM" in
    debian) native_install build-essential procps curl file git || return 1 ;;
    fedora) native_install gcc gcc-c++ make procps-ng curl file git || return 1 ;;
    arch) native_install base-devel procps-ng curl file git || return 1 ;;
  esac
  if [ "$DRY_RUN" = 1 ]; then
    BREW='brew'
    return 0
  fi
  local installer
  installer="$(mktemp)"
  chmod 644 "$installer"
  if curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh -o "$installer" &&
    as_user env NONINTERACTIVE=1 bash "$installer"; then
    rm -f "$installer"
    find_brew && return 0
  fi
  rm -f "$installer"
  error "$M_BOOTSTRAP_FAILED Homebrew"
  return 1
}

# Returns 0 when the package manager for $1 is usable (installing it if needed).
ensure_manager() {
  case "$1" in
    apt) have apt-get ;;
    dnf) have dnf ;;
    pacman) have pacman ;;
    aur) ensure_aur ;;
    flatpak) ensure_flatpak ;;
    snap) ensure_snap ;;
    brew) ensure_brew ;;
    *) return 1 ;;
  esac
}

snap_name() { printf '%s' "${1%:classic}"; }

is_installed() {
  local source="$1" id="$2"
  case "$source" in
    apt)
      # shellcheck disable=SC2016
      dpkg-query -W -f='${Status}' "$id" 2>/dev/null | grep -q 'ok installed'
      ;;
    dnf) quiet rpm -q --whatprovides "$id" ;;
    pacman | aur) quiet pacman -Qi "$id" ;;
    flatpak) have flatpak && quiet flatpak info "$id" ;;
    snap) have snap && quiet snap list "$(snap_name "$id")" ;;
    brew) find_brew && [ "$BREW" != 'brew' ] && quiet "$BREW" list --formula "$id" ;;
    *) return 1 ;;
  esac
}

aur_install() {
  find_aur_helper
  local extra=()
  if [ "$AUR_HELPER" = 'paru' ]; then
    extra=(--skipreview)
  elif [ "$AUR_HELPER" = 'yay' ]; then
    extra=(--answerdiff None --answerclean None --removemake)
  fi
  pacman_sync
  as_user "${AUR_HELPER:-paru}" -S --needed --noconfirm "${extra[@]}" "$1"
}

pkg_install() {
  local source="$1" id="$2"
  case "$source" in
    apt)
      apt_refresh
      as_root env DEBIAN_FRONTEND=noninteractive apt-get install -y "$id"
      ;;
    dnf) as_root dnf install -y "$id" ;;
    pacman)
      pacman_sync
      as_root pacman -S --needed --noconfirm "$id"
      ;;
    aur) aur_install "$id" ;;
    flatpak) as_root flatpak install --system -y --noninteractive flathub "$id" ;;
    snap)
      if [ "${id%:classic}" != "$id" ]; then
        as_root snap install "$(snap_name "$id")" --classic
      else
        as_root snap install "$id"
      fi
      ;;
    brew) as_user "$BREW" install "$id" ;;
  esac
}

pkg_update() {
  local source="$1" id="$2"
  case "$source" in
    apt)
      apt_refresh
      as_root env DEBIAN_FRONTEND=noninteractive apt-get install --only-upgrade -y "$id"
      ;;
    dnf) as_root dnf upgrade -y "$id" ;;
    pacman) pacman_sync ;;
    aur) aur_install "$id" ;;
    flatpak) as_root flatpak update -y --noninteractive "$id" ;;
    snap) as_root snap refresh "$(snap_name "$id")" ;;
    brew) as_user "$BREW" upgrade "$id" ;;
  esac
}

pkg_uninstall() {
  local source="$1" id="$2"
  case "$source" in
    apt) as_root env DEBIAN_FRONTEND=noninteractive apt-get remove -y "$id" ;;
    dnf) as_root dnf remove -y "$id" ;;
    pacman | aur) as_root pacman -Rns --noconfirm "$id" ;;
    flatpak) as_root flatpak uninstall -y --noninteractive "$id" ;;
    snap) as_root snap remove "$(snap_name "$id")" ;;
    brew) as_user "$BREW" uninstall "$id" ;;
  esac
}

# ---------------------------------------------------------------- main

TOTAL=${#PKG_ID[@]}
RES_STATUS=()
RES_DETAIL=()
REBOOT_NEEDED=0
COUNT_OK=0
COUNT_SKIPPED=0
COUNT_FAILED=0

set_result() {
  # $1 index, $2 status (ok|skipped|failed|dryrun), $3 detail
  RES_STATUS[$1]="$2"
  RES_DETAIL[$1]="$3"
  case "$2" in
    ok | dryrun) COUNT_OK=$((COUNT_OK + 1)) ;;
    skipped) COUNT_SKIPPED=$((COUNT_SKIPPED + 1)) ;;
    failed) COUNT_FAILED=$((COUNT_FAILED + 1)) ;;
  esac
}

print_header() {
  local mode="$M_MODE_INSTALL"
  [ "$ACTION" = 'update' ] && mode="$M_MODE_UPDATE"
  [ "$ACTION" = 'uninstall' ] && mode="$M_MODE_UNINSTALL"
  printf '\n%s\n' "${C_BOLD}Loadout ${LOADOUT_VERSION}${C_RESET} · $LOADOUT_SYSTEM_LABEL · $mode · $TOTAL $M_PACKAGES"
  if [ "$DRY_RUN" = 1 ]; then
    printf '%s\n' "${C_YELLOW}$M_DRY_RUN_NOTE${C_RESET}"
  fi
  printf '%s\n\n' "${C_DIM}$M_LOG_FILE: $LOG_FILE${C_RESET}"
}

process_package() {
  local i="$1"
  local name="${PKG_NAME[$i]}" source="${PKG_SOURCE[$i]}" id="${PKG_ID[$i]}"
  printf '%s\n' "${C_CYAN}[$((i + 1))/$TOTAL]${C_RESET} ${C_BOLD}$name${C_RESET} ($source) …"
  log "[$((i + 1))/$TOTAL] $name ($source: $id)"

  if [ "$ACTION" = 'install' ] && is_installed "$source" "$id"; then
    printf '    %s\n' "${C_DIM}$M_ALREADY_INSTALLED${C_RESET}"
    set_result "$i" skipped "$M_ALREADY_INSTALLED"
    return
  fi
  if [ "$ACTION" != 'install' ] && ! is_installed "$source" "$id"; then
    printf '    %s\n' "${C_DIM}$M_NOT_INSTALLED${C_RESET}"
    set_result "$i" skipped "$M_NOT_INSTALLED"
    return
  fi
  if ! ensure_manager "$source"; then
    printf '    %s\n' "${C_RED}$M_MANAGER_UNAVAILABLE $source${C_RESET}"
    set_result "$i" failed "$M_MANAGER_UNAVAILABLE $source"
    return
  fi

  local ok=0
  case "$ACTION" in
    install) pkg_install "$source" "$id" && ok=1 ;;
    update) pkg_update "$source" "$id" && ok=1 ;;
    uninstall) pkg_uninstall "$source" "$id" && ok=1 ;;
  esac

  if [ "$ok" = 1 ] && [ "$DRY_RUN" = 1 ]; then
    set_result "$i" dryrun "$M_STATUS_DRYRUN"
  elif [ "$ok" = 1 ]; then
    printf '    %s\n' "${C_GREEN}✓ $M_STATUS_OK${C_RESET}"
    set_result "$i" ok "$M_STATUS_OK"
    if [ "${PKG_REBOOT[$i]}" = 1 ] && [ "$ACTION" != 'uninstall' ]; then REBOOT_NEEDED=1; fi
  else
    printf '    %s\n' "${C_RED}✗ $M_STATUS_FAILED${C_RESET} ${C_DIM}($M_SEE_LOG)${C_RESET}"
    tail -n 5 "$LOG_FILE" 2>/dev/null | sed 's/^/      /' >&2 || true
    set_result "$i" failed "$M_STATUS_FAILED"
  fi
}

print_summary() {
  printf '\n%s\n' "${C_BOLD}$M_SUMMARY${C_RESET}"
  local i status color label
  for ((i = 0; i < TOTAL; i++)); do
    status="${RES_STATUS[$i]:-failed}"
    case "$status" in
      ok)
        color="$C_GREEN"
        label="✓"
        ;;
      dryrun)
        color="$C_YELLOW"
        label="~"
        ;;
      skipped)
        color="$C_DIM"
        label="–"
        ;;
      *)
        color="$C_RED"
        label="✗"
        ;;
    esac
    printf '  %s%s %-28s %-8s %s%s\n' "$color" "$label" "${PKG_NAME[$i]}" "${PKG_SOURCE[$i]}" "${RES_DETAIL[$i]:-}" "$C_RESET"
  done
  printf '\n  %s: %s   %s: %s   %s: %s\n' \
    "$M_COUNT_OK" "$COUNT_OK" "$M_COUNT_SKIPPED" "$COUNT_SKIPPED" "$M_COUNT_FAILED" "$COUNT_FAILED"
  if [ "$REBOOT_NEEDED" = 1 ]; then
    printf '\n%s\n' "${C_YELLOW}$M_REBOOT${C_RESET}"
  fi
  printf '\n%s\n' "${C_DIM}$M_LOG_FILE: $LOG_FILE${C_RESET}"
}

main() {
  check_os
  print_header
  ensure_sudo
  local i
  for ((i = 0; i < TOTAL; i++)); do
    process_package "$i"
  done
  print_summary
  if [ "$COUNT_FAILED" -gt 0 ]; then
    exit 1
  fi
  exit 0
}

main
