#!/usr/bin/env bash
set -euo pipefail

MOD_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PATCHER_PY="$MOD_DIR/asar_patch.py"

FORCE_CLOSE=0
NO_RELAUNCH=0
ASAR_PATH=""
EXE_PATH=""

usage() {
  cat <<'EOF'
Usage: ./install.sh [options]

Install Antigravity Better Projects on macOS or Linux.

Options:
  -f, --force-close    Close Antigravity without prompting if running
  --no-relaunch        Do not relaunch Antigravity after patching
  --asar <path>        Explicit path to Antigravity app.asar
  --exe <path>         Explicit path to Antigravity app/executable
  -h, --help           Show this help message
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    -f|--force-close) FORCE_CLOSE=1; shift ;;
    --no-relaunch) NO_RELAUNCH=1; shift ;;
    --asar)
      if [[ $# -lt 2 || -z "${2:-}" ]]; then
        echo "[ERROR] --asar requires a path." >&2
        exit 2
      fi
      ASAR_PATH="$2"; shift 2 ;;
    --exe)
      if [[ $# -lt 2 || -z "${2:-}" ]]; then
        echo "[ERROR] --exe requires a path." >&2
        exit 2
      fi
      EXE_PATH="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "[ERROR] Unknown option: $1" >&2; usage >&2; exit 2 ;;
  esac
done

derive_exe_from_asar() {
  local os_name="$1"
  local asar_dir
  asar_dir="$(cd "$(dirname "$ASAR_PATH")" 2>/dev/null && pwd || dirname "$ASAR_PATH")"
  if [[ "$os_name" == "Darwin" ]]; then
    local app_dir
    app_dir="$(dirname "$(dirname "$asar_dir")")"
    if [[ "$app_dir" == *.app ]]; then
      EXE_PATH="$app_dir"
      return 0
    fi
  else
    local parent_dir
    parent_dir="$(dirname "$asar_dir")"
    if [[ -f "$parent_dir/antigravity" ]]; then
      EXE_PATH="$parent_dir/antigravity"
      return 0
    fi
    if [[ -f "$parent_dir/Antigravity" ]]; then
      EXE_PATH="$parent_dir/Antigravity"
      return 0
    fi
  fi
  return 1
}

detect_paths() {
  local os_name
  os_name="$(uname -s)"
  if [[ -n "$ASAR_PATH" ]]; then
    if [[ -z "$EXE_PATH" ]]; then
      derive_exe_from_asar "$os_name" || true
    fi
    return 0
  fi
  if [[ "$os_name" == "Darwin" ]]; then
    local candidates=(
      "/Applications/Antigravity.app"
      "$HOME/Applications/Antigravity.app"
    )
    for app in "${candidates[@]}"; do
      if [[ -f "$app/Contents/Resources/app.asar" ]]; then
        [[ -z "$ASAR_PATH" ]] && ASAR_PATH="$app/Contents/Resources/app.asar"
        [[ -z "$EXE_PATH" ]] && EXE_PATH="$app"
        return 0
      fi
    done
    [[ -z "$ASAR_PATH" ]] && ASAR_PATH="/Applications/Antigravity.app/Contents/Resources/app.asar"
    [[ -z "$EXE_PATH" ]] && EXE_PATH="/Applications/Antigravity.app"
  else
    local candidates=(
      "/opt/Antigravity"
      "/usr/lib/antigravity"
      "$HOME/.local/share/antigravity"
    )
    for dir in "${candidates[@]}"; do
      if [[ -f "$dir/resources/app.asar" ]]; then
        [[ -z "$ASAR_PATH" ]] && ASAR_PATH="$dir/resources/app.asar"
        if [[ -z "$EXE_PATH" ]]; then
          if [[ -f "$dir/antigravity" ]]; then
            EXE_PATH="$dir/antigravity"
          elif [[ -f "$dir/Antigravity" ]]; then
            EXE_PATH="$dir/Antigravity"
          else
            EXE_PATH="$dir/antigravity"
          fi
        fi
        return 0
      fi
    done
    [[ -z "$ASAR_PATH" ]] && ASAR_PATH="/opt/Antigravity/resources/app.asar"
    if [[ -z "$EXE_PATH" ]]; then
      if [[ -f "/opt/Antigravity/Antigravity" && ! -f "/opt/Antigravity/antigravity" ]]; then
        EXE_PATH="/opt/Antigravity/Antigravity"
      else
        EXE_PATH="/opt/Antigravity/antigravity"
      fi
    fi
  fi
}

is_running() {
  pgrep -x Antigravity >/dev/null 2>&1 || pgrep -x antigravity >/dev/null 2>&1
}

stop_antigravity() {
  if ! is_running; then
    return 1
  fi
  if [[ "$FORCE_CLOSE" -eq 0 ]]; then
    read -r -p "Antigravity is currently running. Close it, apply the mod, and relaunch? [Y/n] " ans
    if [[ "$ans" =~ ^[nN] ]]; then
      echo "Cancelled. Close Antigravity manually and run ./install.sh again."
      exit 0
    fi
  fi
  echo "Closing Antigravity..."
  pkill -x Antigravity >/dev/null 2>&1 || true
  pkill -x antigravity >/dev/null 2>&1 || true
  local i
  for ((i = 0; i < 30; i++)); do
    if ! is_running; then
      break
    fi
    sleep 0.3
  done
  if is_running; then
    echo "[ERROR] Antigravity did not stop in time. Close it manually and run ./install.sh again." >&2
    exit 1
  fi
  sleep 0.5
  return 0
}

if ! command -v python3 >/dev/null 2>&1; then
  echo "[ERROR] python3 is required but was not found on PATH." >&2
  exit 1
fi

detect_paths

if [[ ! -f "$ASAR_PATH" ]]; then
  echo "[ERROR] app.asar not found: $ASAR_PATH" >&2
  echo "Pass --asar /path/to/app.asar to specify its location." >&2
  exit 1
fi

WAS_RUNNING=0
if stop_antigravity; then
  WAS_RUNNING=1
fi

echo "Installing Antigravity Better Projects..."
python3 "$PATCHER_PY" --action patch --asar "$ASAR_PATH" --mod-dir "$MOD_DIR"
echo "Done! Antigravity Better Projects has been installed."

if [[ "$NO_RELAUNCH" -eq 0 && -n "$EXE_PATH" && -e "$EXE_PATH" ]]; then
  if [[ "$(uname -s)" == "Darwin" && -d "$EXE_PATH" ]]; then
    echo "Launching Antigravity..."
    open "$EXE_PATH" >/dev/null 2>&1 || true
  elif [[ -f "$EXE_PATH" && -x "$EXE_PATH" ]]; then
    echo "Launching Antigravity..."
    nohup "$EXE_PATH" </dev/null >/dev/null 2>&1 &
  fi
fi
