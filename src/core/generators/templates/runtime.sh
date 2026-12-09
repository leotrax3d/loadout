# ---------------------------------------------------------------------------
# Loadout runtime (static part, identical for every loadout)
# ---------------------------------------------------------------------------

ACTION="$LOADOUT_DEFAULT_ACTION"
DRY_RUN=0
ASSUME_YES=0
NO_LIVE="${LOADOUT_NO_LIVE:-}"
# Time limit per command in minutes (0 = none).
TIMEOUT_MIN="${LOADOUT_TIMEOUT_MIN:-30}"
case "$TIMEOUT_MIN" in *[!0-9]* | '') TIMEOUT_MIN=30 ;; esac

usage() {
  printf '%s\n' "$M_USAGE"
  printf '  %s\n' \
    '--install      (default)' \
    '--update' \
    '--uninstall' \
    '--dry-run, -n' \
    '--yes, -y' \
    '--no-live' \
    '--help, -h'
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --install) ACTION='install' ;;
    --update) ACTION='update' ;;
    --uninstall) ACTION='uninstall' ;;
    --dry-run | -n) DRY_RUN=1 ;;
    --yes | -y) ASSUME_YES=1 ;;
    --no-live) NO_LIVE=1 ;;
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

FANCY=0
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-dumb}" != 'dumb' ]; then
  FANCY=1
  C_RESET=$'\033[0m'
  C_BOLD=$'\033[1m'
  C_DIM=$'\033[2m'
  C_RED=$'\033[31m'
  C_GREEN=$'\033[32m'
  C_YELLOW=$'\033[33m'
  C_BLUE=$'\033[34m'
  C_ACCENT=$'\033[1;97m'
else
  C_RESET='' C_BOLD='' C_DIM='' C_RED='' C_GREEN='' C_YELLOW='' C_BLUE='' C_ACCENT=''
fi

<<<<<<< HEAD
# 26 shades of grey (GREY[0] dark … GREY[25] white) for the animations:
# truecolor where the terminal says so, else the 256-colour grey ramp.
GREY=()
if [ "$FANCY" = 1 ]; then
  for ((k = 0; k < 26; k++)); do
    if [ "${COLORTERM:-}" = 'truecolor' ] || [ "${COLORTERM:-}" = '24bit' ]; then
      GREY[k]=$(printf '\033[38;2;%d;%d;%dm' $((k * 10 + 5)) $((k * 10 + 5)) $((k * 10 + 5)))
    else
      GREY[k]=$(printf '\033[38;5;%dm' $((232 + k * 23 / 25)))
    fi
  done
fi
=======
# Grey for step $1 of $2: from white to dim grey.
gradient() {
  [ "$FANCY" = 1 ] || return 0
  local n=$(($2 > 1 ? $2 - 1 : 1))
  printf '\033[38;5;%dm' $((255 - 9 * $1 / n))
}
>>>>>>> origin/main

# Logo: 5 rows of 59 glyphs, one per element (independent of the locale).
LOGO_W=59
LOGO_H=5
LOGO=('█' '█' ' ' ' ' ' ' ' ' ' ' ' ' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' ' ' '█' '█' '█' '█' '█' ' ' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' '█' '█' '█' '█' '█' '█' '█' '█' ' ' ' ' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' '█' '█' '█' '█' '█' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ' '█' '█' '█' '█' '█' '█' '█' ' ' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' '█' '█' ' ' ' ' ' ' '█' '█' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' ' ' '█' '█' '█' '█' '█' '█' ' ' ' ' ' ' ' ' ' ' '█' '█' ' ' ' ' ' ')

# Draws the logo with a band of light running across it, then fades it to white.
banner() {
<<<<<<< HEAD
  local cols f x d k out row band=10 w=$LOGO_W
  cols="$(tput cols 2>/dev/null || echo 80)"
  printf '\n'
  if [ "$FANCY" != 1 ] || [ "$cols" -lt $((LOGO_W + 4)) ]; then
    printf '  %s\n' "${C_BOLD}Loadout${C_RESET}"
    return 0
=======
  local lines=(
    '┬  ┌─┐┌─┐┌┬┐┌─┐┬ ┬┌┬┐'
    '│  │ │├─┤ │││ ││ │ │ '
    '┴─┘└─┘┴ ┴─┴┘└─┘└─┘ ┴ '
  )
  local cols i
  cols="$(tput cols 2>/dev/null || echo 80)"
  printf '\n'
  if [ "$FANCY" = 1 ] && [ "$cols" -ge 30 ]; then
    for i in "${!lines[@]}"; do
      printf '  %s%s%s\n' "$(gradient "$i" "${#lines[@]}")" "${lines[$i]}" "$C_RESET"
      sleep 0.04
    done
  else
    printf '  %s\n' "${C_BOLD}Loadout${C_RESET}"
>>>>>>> origin/main
  fi
  for ((f = 0; f <= w + band; f += 2)); do
    out=''
    for ((row = 0; row < LOGO_H; row++)); do
      out+='  '
      for ((x = 0; x < w; x++)); do
        if [ "$x" -gt "$f" ]; then
          out+=' '
          continue
        fi
        d=$((f - x))
        if [ "$d" -ge "$band" ]; then k=12; else k=$((25 - d * 13 / band)); fi
        out+="${GREY[k]}${LOGO[row * w + x]}"
      done
      out+="${C_RESET}"$'\033[K\n'
    done
    printf '%s\033[%dA' "$out" "$LOGO_H"
    sleep 0.008
  done
  for k in 15 18 21 23 25; do
    [ "$k" = 15 ] || printf '\033[%dA' "$LOGO_H"
    out=''
    for ((row = 0; row < LOGO_H; row++)); do
      out+="  ${C_BOLD}${GREY[k]}$(printf '%s' "${LOGO[@]:row*w:w}")${C_RESET}"$'\n'
    done
    printf '%s' "$out"
    sleep 0.03
  done
}

# Progress bar: $1 done of $2. With $3 (animation frame) the part of the
# running package shimmers.
progress_bar() {
  local width=20 filled cur i k bar='' total=$(($2 > 0 ? $2 : 1))
  if [ "$FANCY" != 1 ]; then
    return 0
  fi
  filled=$(($1 * width / total))
  cur=$((($1 + 1) * width / total))
  [ "$cur" -le "$filled" ] && cur=$((filled + 1))
  for ((i = 0; i < width; i++)); do
    if [ -n "${3:-}" ] && [ "$i" -lt "$cur" ]; then
      k=$(((i - ($3 % (width + 10)) + 5)))
      k=$((k < 0 ? -k : k))
      if [ "$k" -le 3 ]; then k=$((25 - k * 2)); elif [ "$i" -lt "$filled" ]; then k=19; else k=10; fi
      bar+="${GREY[k]}━"
    elif [ "$i" -lt "$filled" ]; then
      bar+="${GREY[22]}━"
    else
      bar+="${GREY[5]}━"
    fi
  done
  printf '%s%s' "$bar" "$C_RESET"
}

SPINNER_PID=''
# Spinner on the current line while a long command runs in the foreground.
# Also tells the live page every 15 s that the package is still running.
spinner_start() {
  local label="$1" pkg="${2:-}"
  [ "$FANCY" = 1 ] || { [ "$LIVE" = 1 ] && [ -n "$pkg" ]; } || return 0
  (
<<<<<<< HEAD
    local frames=('⠋' '⠙' '⠹' '⠸' '⠼' '⠴' '⠦' '⠧' '⠇' '⠏') i=0 start=$SECONDS beat=$SECONDS bar=''
    while :; do
      if [ "$FANCY" = 1 ]; then
        [ -n "$pkg" ] && bar="$(progress_bar "$pkg" "$TOTAL" "$i") "
        printf '\r  %s%s%s %s%s %s(%ss)%s\033[K' "$C_ACCENT" "${frames[i % 10]}" "$C_RESET" "$bar" "$label" "$C_DIM" $((SECONDS - start)) "$C_RESET"
        i=$((i + 1))
=======
    local frames=('⠋' '⠙' '⠹' '⠸' '⠼' '⠴' '⠦' '⠧' '⠇' '⠏') i=0 start=$SECONDS beat=$SECONDS
    while :; do
      if [ "$FANCY" = 1 ]; then
        printf '\r  %s%s%s %s %s(%ss)%s\033[K' "$C_ACCENT" "${frames[i++ % 10]}" "$C_RESET" "$label" "$C_DIM" $((SECONDS - start)) "$C_RESET"
>>>>>>> origin/main
      fi
      if [ -n "$pkg" ] && [ $((SECONDS - beat)) -ge 15 ]; then
        beat=$SECONDS
        live_item "$pkg" run
      fi
      sleep 0.08
    done
  ) &
  SPINNER_PID=$!
}
spinner_stop() {
  if [ -n "$SPINNER_PID" ]; then
    kill "$SPINNER_PID" 2>/dev/null || true
    wait "$SPINNER_PID" 2>/dev/null || true
    SPINNER_PID=''
    [ "$FANCY" = 1 ] && printf '\r\033[K'
  fi
  return 0
}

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
  # Time limit per command, so a hanging installer cannot block the whole run.
  if [ "$TIMEOUT_MIN" -gt 0 ] 2>/dev/null && have timeout; then
    local rc=0
    timeout --foreground -k 30 "${TIMEOUT_MIN}m" "$@" >>"$LOG_FILE" 2>&1 || rc=$?
    [ "$rc" -eq 124 ] && log "!! $M_TIMEOUT (${TIMEOUT_MIN} min): $*"
    return "$rc"
  fi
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
  spinner_stop
  [ "$FANCY" = 1 ] && printf '\033[?25h'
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
REBOOT_NEEDED=0
COUNT_OK=0
COUNT_SKIPPED=0
COUNT_FAILED=0

set_result() {
  # $2 status (ok|skipped|failed|dryrun)
  case "$2" in
    ok | dryrun) COUNT_OK=$((COUNT_OK + 1)) && live_item "$1" ok ;;
    skipped) COUNT_SKIPPED=$((COUNT_SKIPPED + 1)) && live_item "$1" skip ;;
    failed) COUNT_FAILED=$((COUNT_FAILED + 1)) && live_item "$1" fail ;;
  esac
}

# Live progress: only for scripts fetched via a short link (LOADOUT_LIVE_BASE set),
# never in dry runs, off with --no-live or LOADOUT_NO_LIVE=1. Sends package
# names and states to the Loadout website, nothing else. Never blocks or fails the run.
LIVE=0
LIVE_URL=''
PKG_T0=0

live_send() {
  [ "$LIVE" = 1 ] || return 0
  curl -fsS -m 4 -X POST -H 'Content-Type: application/json' --data "$1" "$LIVE_URL" >/dev/null 2>&1 &
  return 0
}

live_item() {
  [ "$LIVE" = 1 ] || return 0
  live_send "{\"t\":\"item\",\"n\":\"${PKG_NAME[$1]}\",\"src\":\"${PKG_SOURCE[$1]}\",\"pkg\":\"${PKG_ID[$1]}\",\"s\":\"$2\",\"d\":$((SECONDS - PKG_T0))}"
}

live_init() {
  [ -n "${LOADOUT_LIVE_BASE:-}" ] && [ "$DRY_RUN" = 0 ] && [ -z "$NO_LIVE" ] || return 0
  command -v curl >/dev/null 2>&1 || return 0
  local sid page
  sid="$(head -c 256 /dev/urandom | LC_ALL=C tr -dc 'A-Za-z0-9' | head -c 24)" || return 0
  [ "${#sid}" -eq 24 ] || return 0
  LIVE=1
  LIVE_URL="$LOADOUT_LIVE_BASE/api/live/$sid"
  page="$LOADOUT_LIVE_BASE/live/$sid"
  live_send "{\"t\":\"start\",\"id\":\"$LOADOUT_ID\",\"action\":\"$ACTION\",\"total\":$TOTAL}"
  printf '  %s\n\n' "${C_DIM}$M_LIVE:${C_RESET} ${C_ACCENT}$page${C_RESET}"
  if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v xdg-open >/dev/null 2>&1; then
    (setsid xdg-open "$page" >/dev/null 2>&1 &) || true
  fi
}

print_header() {
  local mode="$M_MODE_INSTALL"
  [ "$ACTION" = 'update' ] && mode="$M_MODE_UPDATE"
  [ "$ACTION" = 'uninstall' ] && mode="$M_MODE_UNINSTALL"
  banner
  printf '\n  %s\n' "${C_DIM}v${LOADOUT_VERSION}${C_RESET} · ${C_BOLD}$LOADOUT_SYSTEM_LABEL${C_RESET} · $mode · ${C_ACCENT}$TOTAL $M_PACKAGES${C_RESET}"
  if [ "$DRY_RUN" = 1 ]; then
    printf '  %s\n' "${C_YELLOW}◆ $M_DRY_RUN_NOTE${C_RESET}"
  fi
  printf '  %s\n\n' "${C_DIM}$M_LOG_FILE: $LOG_FILE${C_RESET}"
  [ "$FANCY" = 1 ] && printf '\033[?25l'
  return 0
}

# Final status line of one package: $1 symbol+colour, $2 detail.
package_line() {
  local i="$1" mark="$2" detail="$3"
  printf '\r\033[K  %s %s%-26s%s %s%-8s%s %s\n' "$mark" "$C_BOLD" "${PKG_NAME[$i]}" "$C_RESET" "$C_DIM" "${PKG_SOURCE[$i]}" "$C_RESET" "$detail"
}

process_package() {
  local i="$1"
  local name="${PKG_NAME[$i]}" source="${PKG_SOURCE[$i]}" id="${PKG_ID[$i]}" t0=$SECONDS
  PKG_T0=$SECONDS
  local step="${C_DIM}$((i + 1))/$TOTAL${C_RESET}"
  log "[$((i + 1))/$TOTAL] $name ($source: $id)"
  if [ "$FANCY" = 0 ] || [ "$DRY_RUN" = 1 ]; then
    printf '%s\n' "${C_ACCENT}[$((i + 1))/$TOTAL]${C_RESET} ${C_BOLD}$name${C_RESET} ${C_DIM}($source)${C_RESET}"
  fi

  if [ "$ACTION" = 'install' ] && is_installed "$source" "$id"; then
    package_line "$i" "${C_DIM}○${C_RESET}" "${C_DIM}$M_ALREADY_INSTALLED${C_RESET}"
    set_result "$i" skipped "$M_ALREADY_INSTALLED"
    return
  fi
  if [ "$ACTION" != 'install' ] && ! is_installed "$source" "$id"; then
    package_line "$i" "${C_DIM}○${C_RESET}" "${C_DIM}$M_NOT_INSTALLED${C_RESET}"
    set_result "$i" skipped "$M_NOT_INSTALLED"
    return
  fi
  if ! ensure_manager "$source"; then
    package_line "$i" "${C_RED}✗${C_RESET}" "${C_RED}$M_MANAGER_UNAVAILABLE $source${C_RESET}"
    set_result "$i" failed "$M_MANAGER_UNAVAILABLE $source"
    return
  fi

  local ok=0
  live_item "$i" run
<<<<<<< HEAD
  [ "$DRY_RUN" = 1 ] || spinner_start "$step ${C_BOLD}$name${C_RESET} ${C_DIM}$source${C_RESET}" "$i"
=======
  [ "$DRY_RUN" = 1 ] || spinner_start "$(progress_bar "$i" "$TOTAL") $step ${C_BOLD}$name${C_RESET} ${C_DIM}$source${C_RESET}" "$i"
>>>>>>> origin/main
  case "$ACTION" in
    install) pkg_install "$source" "$id" && ok=1 ;;
    update) pkg_update "$source" "$id" && ok=1 ;;
    uninstall) pkg_uninstall "$source" "$id" && ok=1 ;;
  esac
  spinner_stop

  if [ "$ok" = 1 ] && [ "$DRY_RUN" = 1 ]; then
    set_result "$i" dryrun "$M_STATUS_DRYRUN"
  elif [ "$ok" = 1 ]; then
    package_line "$i" "${C_GREEN}✔${C_RESET}" "${C_DIM}$((SECONDS - t0))s${C_RESET}"
    set_result "$i" ok "$M_STATUS_OK"
    if [ "${PKG_REBOOT[$i]}" = 1 ] && [ "$ACTION" != 'uninstall' ]; then REBOOT_NEEDED=1; fi
  else
    package_line "$i" "${C_RED}✗${C_RESET}" "${C_RED}$M_STATUS_FAILED${C_RESET} ${C_DIM}($M_SEE_LOG)${C_RESET}"
    tail -n 5 "$LOG_FILE" 2>/dev/null | sed 's/^/      /' >&2 || true
    set_result "$i" failed "$M_STATUS_FAILED"
  fi
}

# Prints $1 (prefix) and types $2 with a bright cursor of light.
glow_text() {
  local prefix="$1" text="$2" utf8=0 i n
  case "${LC_ALL:-${LC_CTYPE:-${LANG:-}}}" in *UTF-8* | *utf8* | *UTF8* | *utf-8*) utf8=1 ;; esac
  if [ "$FANCY" = 1 ] && [ "$utf8" = 1 ]; then
    n=${#text}
    for ((i = 1; i <= n; i++)); do
      printf '\r%s%s%s%s%s%s' "$prefix" "$C_BOLD" "${text:0:i-1}" "${GREY[25]}" "${text:i-1:1}" "$C_RESET"
      sleep 0.012
    done
  fi
  printf '\r%s%s%s%s\033[K\n' "$prefix" "$C_BOLD" "$text" "$C_RESET"
}

print_summary() {
  local elapsed=$((SECONDS - START_TIME)) title color
  if [ "$COUNT_FAILED" -gt 0 ]; then
    color="$C_RED" title="✗ $M_SUMMARY"
  else
    color="$C_GREEN" title="✔ $M_SUMMARY"
  fi
  local pause=0
  [ "$FANCY" = 1 ] && pause=0.06
  printf '\n  %s\n' "$(progress_bar "$TOTAL" "$TOTAL") ${C_DIM}${elapsed}s${C_RESET}"
  sleep "$pause"
  printf '\n'
  glow_text "  ${color}╭─${C_RESET} " "$title"
  sleep "$pause"
  printf '  %s\n' "${color}│${C_RESET}  ${C_GREEN}✔ $COUNT_OK${C_RESET} $M_COUNT_OK   ${C_DIM}○ $COUNT_SKIPPED $M_COUNT_SKIPPED${C_RESET}   ${C_RED}✗ $COUNT_FAILED${C_RESET} $M_COUNT_FAILED"
  sleep "$pause"
  printf '  %s\n' "${color}╰─${C_RESET} ${C_DIM}${elapsed}s · $M_LOG_FILE: $LOG_FILE${C_RESET}"
  if [ "$REBOOT_NEEDED" = 1 ]; then
    printf '\n  %s\n' "${C_YELLOW}↻ $M_REBOOT${C_RESET}"
  fi
  printf '\n'
}

main() {
  START_TIME=$SECONDS
  check_os
  print_header
  live_init
  ensure_sudo
  local i
  for ((i = 0; i < TOTAL; i++)); do
    process_package "$i"
  done
  print_summary
  if [ "$LIVE" = 1 ]; then
    wait 2>/dev/null || true
    curl -fsS -m 4 -X POST -H 'Content-Type: application/json' \
      --data "{\"t\":\"done\",\"ok\":$COUNT_OK,\"skip\":$COUNT_SKIPPED,\"fail\":$COUNT_FAILED,\"secs\":$((SECONDS - START_TIME)),\"reboot\":$REBOOT_NEEDED}" \
      "$LIVE_URL" >/dev/null 2>&1 || true
  fi
  if [ "$COUNT_FAILED" -gt 0 ]; then
    exit 1
  fi
  exit 0
}

main
