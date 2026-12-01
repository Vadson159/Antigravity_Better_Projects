#!/usr/bin/env python3
"""Silent (no-console-window) launcher for Antigravity with automatic Better Projects re-patching.

Run with pythonw.exe on Windows (zero black console flash):
  - If Antigravity is not running and app.asar was overwritten by an update,
    re-applies Antigravity Better Projects automatically (<0.5s).
  - Launches Antigravity.exe immediately.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

MOD_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(MOD_DIR))
import asar_patch  # noqa: E402


def is_antigravity_running() -> bool:
    if sys.platform == "win32":
        try:
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            out = subprocess.check_output(
                ["tasklist", "/FI", "IMAGENAME eq Antigravity.exe", "/FO", "CSV", "/NH"],
                text=True,
                errors="ignore",
                creationflags=flags,
                timeout=5,
            )
            return '"antigravity.exe"' in out.lower()
        except Exception:
            return False
    for name in ("Antigravity", "antigravity"):
        try:
            res = subprocess.run(["pgrep", "-x", name], capture_output=True, timeout=5)
            if res.returncode == 0:
                return True
        except Exception:
            pass
    return False


def resolve_launch_target(asar_path: Path, platform: str | None = None) -> Path:
    plat = platform or sys.platform
    if plat == "win32":
        return asar_path.parent.parent / "Antigravity.exe"
    if plat == "darwin":
        return asar_path.parent.parent.parent
    parent = asar_path.parent.parent
    for name in ("antigravity", "Antigravity"):
        cand = parent / name
        if cand.is_file():
            return cand
    return parent / "antigravity"


def build_launch_command(launch_target: Path, argv: list[str], platform: str | None = None) -> list[str]:
    plat = platform or sys.platform
    if plat == "darwin":
        cmd = ["open", str(launch_target)]
        if argv:
            cmd.extend(["--args", *argv])
        return cmd
    return [str(launch_target), *argv]


def main() -> int:
    asar_path = asar_patch.find_default_asar()

    if asar_path.exists():
        try:
            u_ok, p_ok, i_ok = asar_patch.check_status(asar_path)
            if not (u_ok and p_ok and i_ok) and not is_antigravity_running():
                asar_patch.do_patch(asar_path, MOD_DIR)
        except Exception:
            # Never block Antigravity from launching even if patch fails
            pass

    launch_target = resolve_launch_target(asar_path)

    target_ready = launch_target.exists() if sys.platform == "darwin" else launch_target.is_file()
    if target_ready:
        cmd = build_launch_command(launch_target, sys.argv[1:])
        if sys.platform == "win32":
            DETACHED_PROCESS = 0x00000008
            CREATE_NEW_PROCESS_GROUP = 0x00000200
            subprocess.Popen(
                cmd,
                close_fds=True,
                creationflags=DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP,
            )
        else:
            subprocess.Popen(cmd, start_new_session=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
