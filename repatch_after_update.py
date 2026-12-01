#!/usr/bin/env python3
"""Post-update auto-repatch watcher for Antigravity Better Projects.

Spawned detached by main_hook.js right when Antigravity quits to install an
update (electron-updater quitAndInstall / autoInstallOnAppQuit).

Waits for the updater (NSIS / Squirrel / AppImage) to write the new unpatched
app.asar, then automatically re-applies Antigravity Better Projects and
rebuilds icons_catalog.json if language_server was updated:
  - Path A: If Antigravity has not relaunched yet (app.asar is unlocked), patches
    in-place silently before Antigravity boots (or leaves it closed on quit).
  - Path B: If the updater already relaunched the new Antigravity (app.asar is
    locked), waits for the installer to finish, stops Antigravity cleanly,
    applies the patch, and relaunches Antigravity.

Always fails safe: if patching fails on a future incompatible version, logs the
error, keeps the new app.asar intact, and still relaunches Antigravity if we
stopped it.
"""

from __future__ import annotations

import argparse
import hashlib
import os
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

MOD_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(MOD_DIR))
import asar_patch  # noqa: E402

LOG_FILE = MOD_DIR / "repatch_after_update.log"
LOCK_FILE = MOD_DIR / "repatch_watcher.lock"

INSTALLER_NAMES_WIN = {
    "antigravity-x64.exe",
    "antigravity-arm64.exe",
    "installer.exe",
}


def log(msg: str) -> None:
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    try:
        with LOG_FILE.open("a", encoding="utf-8") as f:
            f.write(f"[{ts}] {msg}\n")
    except OSError:
        pass


def sha256_file(path: Path) -> str | None:
    try:
        h = hashlib.sha256()
        with path.open("rb") as f:
            for chunk in iter(lambda: f.read(1024 * 1024), b""):
                h.update(chunk)
        return h.hexdigest()
    except OSError:
        return None


def is_pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    if sys.platform == "win32":
        try:
            import ctypes

            SYNCHRONIZE = 0x00100000
            handle = ctypes.windll.kernel32.OpenProcess(SYNCHRONIZE, False, pid)
            if not handle:
                return False
            try:
                WAIT_TIMEOUT = 0x00000102
                res = ctypes.windll.kernel32.WaitForSingleObject(handle, 0)
                return res == WAIT_TIMEOUT
            finally:
                ctypes.windll.kernel32.CloseHandle(handle)
        except Exception:
            return False
    else:
        try:
            os.kill(pid, 0)
            return True
        except OSError:
            return False


def list_running_image_names_win() -> set[str]:
    if sys.platform != "win32":
        return set()
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        out = subprocess.check_output(
            ["tasklist", "/FO", "CSV", "/NH"],
            text=True,
            errors="ignore",
            creationflags=flags,
            timeout=10,
        )
        names = set()
        for line in out.splitlines():
            if line.startswith('"'):
                img = line.split('"', 2)[1].strip().lower()
                if img:
                    names.add(img)
        return names
    except Exception:
        return set()


def is_installer_running() -> bool:
    if sys.platform != "win32":
        return False
    running = list_running_image_names_win()
    return bool(running & INSTALLER_NAMES_WIN)


def is_antigravity_running(exe_name: str = "antigravity.exe") -> bool:
    if sys.platform == "win32":
        target = Path(exe_name).name or "Antigravity.exe"
        try:
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            out = subprocess.check_output(
                ["tasklist", "/FI", f"IMAGENAME eq {target}", "/FO", "CSV", "/NH"],
                text=True,
                errors="ignore",
                creationflags=flags,
                timeout=5,
            )
            return f'"{target.lower()}"' in out.lower()
        except Exception:
            return target.lower() in list_running_image_names_win()
    proc_names = [Path(exe_name).name] if exe_name else []
    for cand in ("Antigravity", "antigravity"):
        if cand not in proc_names:
            proc_names.append(cand)
    for name in proc_names:
        try:
            res = subprocess.run(["pgrep", "-x", name], capture_output=True, timeout=5)
            if res.returncode == 0:
                return True
        except Exception:
            pass
    return False


def stop_antigravity(exe_name: str = "Antigravity.exe") -> None:
    if sys.platform == "win32":
        try:
            flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
            subprocess.run(
                ["taskkill", "/IM", exe_name, "/F"],
                capture_output=True,
                creationflags=flags,
                timeout=15,
            )
        except Exception:
            pass
    else:
        for name in {Path(exe_name).name, "Antigravity", "antigravity"}:
            if name:
                try:
                    subprocess.run(["pkill", "-x", name], capture_output=True, timeout=10)
                except Exception:
                    pass

    for _ in range(30):
        if not is_antigravity_running(exe_name):
            break
        time.sleep(0.25)
    time.sleep(0.4)


def resolve_macos_app_bundle(exe_path: Path) -> Path:
    for p in (exe_path, *exe_path.parents):
        if p.suffix == ".app":
            return p
    return exe_path


def launch_antigravity(exe_path: Path) -> None:
    target = resolve_macos_app_bundle(exe_path) if sys.platform == "darwin" else exe_path
    if not target.exists():
        log(f"Executable not found for relaunch: {target}")
        return
    if sys.platform == "win32":
        DETACHED_PROCESS = 0x00000008
        CREATE_NEW_PROCESS_GROUP = 0x00000200
        subprocess.Popen(
            [str(target)],
            close_fds=True,
            creationflags=DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP,
        )
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(target)], start_new_session=True)
    else:
        subprocess.Popen([str(target)], start_new_session=True)
    log(f"Relaunched: {target}")


def maybe_rebuild_icon_catalog(asar_path: Path, mod_dir: Path) -> bool:
    """Rebuild icons_catalog.json automatically if language_server binary changed."""
    try:
        ls_name = "language_server.exe" if sys.platform == "win32" else "language_server"
        ls_path = asar_path.parent / "bin" / ls_name
        if not ls_path.exists():
            return False
        wait_for_file_stable(ls_path, checks=2, interval=0.3)
        tools_dir = mod_dir / "tools"
        if str(tools_dir) not in sys.path:
            sys.path.insert(0, str(tools_dir))
        import build_icon_catalog  # type: ignore

        catalog_path = mod_dir / "icons_catalog.json"
        for attempt in range(1, 4):
            try:
                rebuilt = build_icon_catalog.rebuild_catalog_if_needed(ls_path, catalog_path)
                if rebuilt:
                    log(f"Rebuilt icons_catalog.json from updated {ls_path}")
                return rebuilt
            except PermissionError:
                if attempt < 3:
                    time.sleep(0.5)
                else:
                    raise
        return False
    except Exception as exc:
        log(f"Skipped icon catalog rebuild (non-fatal): {exc}")
        return False


def classify_asar_state(asar_path: Path) -> str:
    """Return 'patched', 'unpatched', or 'invalid' (missing/locked/corrupt)."""
    if not asar_path.exists():
        return "invalid"
    try:
        u_ok, p_ok, i_ok = asar_patch.check_status(asar_path)
        return "patched" if (u_ok and p_ok and i_ok) else "unpatched"
    except Exception:
        return "invalid"


def is_asar_valid_and_unpatched(asar_path: Path) -> bool:
    return classify_asar_state(asar_path) == "unpatched"


def wait_for_file_stable(path: Path, checks: int = 3, interval: float = 0.35) -> bool:
    prev = None
    stable = 0
    deadline = time.monotonic() + 15.0
    while time.monotonic() < deadline:
        try:
            st = path.stat()
            cur = (st.st_size, st.st_mtime_ns)
        except OSError:
            prev = None
            stable = 0
            time.sleep(interval)
            continue
        if cur == prev and cur[0] > 0:
            stable += 1
            if stable >= checks:
                return True
        else:
            prev = cur
            stable = 0
        time.sleep(interval)
    return False


def _try_evict_stale_lock(
    expected_raw: str,
    expected_stat: tuple[int, int] | None = None,
) -> None:
    """Serialize stale LOCK_FILE eviction via an atomic .evict guard file."""
    evict_lock = LOCK_FILE.with_name(LOCK_FILE.name + ".evict")
    evict_flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY
    acquired_evict = False
    try:
        try:
            efd = os.open(str(evict_lock), evict_flags, 0o600)
            try:
                os.write(efd, str(os.getpid()).encode("ascii"))
            finally:
                os.close(efd)
            acquired_evict = True
        except FileExistsError:
            # Another watcher is currently evicting; recover .evict only if stale (>5s old or dead PID)
            try:
                st_ev = evict_lock.stat()
                evict_raw = evict_lock.read_text(encoding="utf-8").strip()
                evict_dead = False
                if evict_raw:
                    try:
                        evict_dead = not is_pid_alive(int(evict_raw))
                    except ValueError:
                        evict_dead = True
                if evict_dead or (time.time() - st_ev.st_mtime) > 5.0:
                    evict_lock.unlink(missing_ok=True)
            except OSError:
                pass
            time.sleep(0.03)
            return
        except OSError:
            return

        try:
            st_lock = LOCK_FILE.stat()
            current_raw = LOCK_FILE.read_text(encoding="utf-8").strip()
        except OSError:
            return

        if current_raw != expected_raw:
            return
        if expected_stat is not None and (st_lock.st_ino, st_lock.st_mtime_ns) != expected_stat:
            return
        if current_raw:
            try:
                if is_pid_alive(int(current_raw)):
                    return
            except ValueError:
                pass
        try:
            LOCK_FILE.unlink(missing_ok=True)
        except OSError:
            pass
    finally:
        if acquired_evict:
            try:
                evict_lock.unlink(missing_ok=True)
            except OSError:
                pass


def acquire_lock() -> bool:
    my_pid = os.getpid()
    pid_bytes = str(my_pid).encode("ascii")
    flags = os.O_CREAT | os.O_EXCL | os.O_WRONLY
    empty_waits = 0

    for _ in range(12):
        try:
            fd = os.open(str(LOCK_FILE), flags, 0o600)
        except FileExistsError:
            try:
                st = LOCK_FILE.stat()
                raw = LOCK_FILE.read_text(encoding="utf-8").strip()
            except FileNotFoundError:
                continue
            except PermissionError:
                time.sleep(0.05)
                continue
            except OSError:
                return False

            observed_stat = (st.st_ino, st.st_mtime_ns)

            if not raw:
                empty_waits += 1
                if empty_waits <= 2:
                    time.sleep(0.05)
                    continue
                _try_evict_stale_lock("", observed_stat)
                continue

            try:
                old_pid = int(raw)
            except ValueError:
                _try_evict_stale_lock(raw, observed_stat)
                continue

            if old_pid == my_pid:
                return True
            if is_pid_alive(old_pid):
                return False
            _try_evict_stale_lock(raw, observed_stat)
            continue
        except PermissionError:
            time.sleep(0.05)
            continue
        except OSError:
            return False

        try:
            try:
                os.write(fd, pid_bytes)
            finally:
                os.close(fd)
        except OSError:
            try:
                LOCK_FILE.unlink(missing_ok=True)
            except OSError:
                pass
            return False
        return True

    return False


def release_lock() -> None:
    try:
        if LOCK_FILE.exists() and LOCK_FILE.read_text(encoding="utf-8").strip() == str(os.getpid()):
            LOCK_FILE.unlink(missing_ok=True)
    except OSError:
        pass


def run_watcher(
    asar_path: Path,
    exe_path: Path,
    mod_dir: Path,
    orig_pid: int,
    orig_sha: str,
    timeout_s: float,
    poll_s: float,
) -> int:
    if not acquire_lock():
        return 0

    try:
        # Truncate log for this run only after acquiring the lock so duplicate watchers
        # never wipe an active watcher's log file.
        try:
            LOG_FILE.write_text("", encoding="utf-8")
        except OSError:
            pass

        log(
            f"Watcher started (pid={os.getpid()}, orig_pid={orig_pid}, "
            f"asar={asar_path}, timeout={timeout_s}s)"
        )
        start = time.monotonic()
        orig_exited_at: float | None = None
        detected_unpatched = False
        last_patched_stat: tuple[int, int] | None = None
        last_sha_stat: tuple[int, int] | None = None
        last_sha: str | None = None

        while time.monotonic() - start < timeout_s:
            cur_stat: tuple[int, int] | None = None
            try:
                st = asar_path.stat()
                cur_stat = (st.st_size, st.st_mtime_ns)
            except OSError:
                last_patched_stat = None

            if cur_stat is not None and cur_stat != last_patched_stat:
                asar_state = classify_asar_state(asar_path)
                if asar_state == "unpatched":
                    # Make sure installer finished writing the new app.asar
                    if wait_for_file_stable(asar_path, checks=2, interval=0.35):
                        stable_state = classify_asar_state(asar_path)
                        if stable_state == "unpatched":
                            detected_unpatched = True
                            break
                        if stable_state == "patched":
                            try:
                                st2 = asar_path.stat()
                                cur_stat = (st2.st_size, st2.st_mtime_ns)
                                last_patched_stat = cur_stat
                            except OSError:
                                last_patched_stat = None
                elif asar_state == "patched":
                    last_patched_stat = cur_stat
                # Note: 'invalid' (locked/truncated/mid-write) is NEVER cached so next tick retries

            if orig_exited_at is None and orig_pid > 0 and not is_pid_alive(orig_pid):
                orig_exited_at = time.monotonic()
                log(f"Original Antigravity pid={orig_pid} exited")

            # If original exited >25s ago, no installer is running, and asar is still
            # patched (same sha, or verified patched state if orig_sha is unavailable),
            # this was probably a normal quit without update.
            if (
                orig_exited_at is not None
                and (time.monotonic() - orig_exited_at) > 25.0
                and not is_installer_running()
            ):
                if orig_sha:
                    if cur_stat is None or cur_stat != last_sha_stat:
                        last_sha = sha256_file(asar_path)
                        last_sha_stat = cur_stat if last_sha else None
                    if last_sha and last_sha == orig_sha:
                        log("No update replaced app.asar within 25s after quit; exiting.")
                        return 0
                elif cur_stat is not None and last_patched_stat == cur_stat:
                    log("No update replaced app.asar within 25s after quit; exiting.")
                    return 0

            time.sleep(poll_s)

        if not detected_unpatched:
            log("Timed out waiting for updated app.asar; exiting cleanly.")
            return 0

        log("Detected newly updated unpatched app.asar!")

        # Wait for NSIS installer to finish before patching (max 30s)
        inst_wait_start = time.monotonic()
        while is_installer_running() and (time.monotonic() - inst_wait_start) < 30.0:
            time.sleep(0.4)
        wait_for_file_stable(asar_path, checks=2, interval=0.3)

        exe_name = exe_path.name if exe_path.name else "Antigravity.exe"

        # Path A: Try patching immediately if Antigravity isn't holding app.asar open.
        # On macOS/Linux (POSIX), os.replace() unlinks-on-rename without raising PermissionError
        # even if Antigravity already relaunched on the old unpatched inode, so go directly to Path B.
        if sys.platform != "win32" and is_antigravity_running(exe_name):
            log("Path B: Antigravity is already running on POSIX; restarting to patch cleanly...")
        else:
            try:
                asar_patch.do_patch(asar_path, mod_dir)
                log("Path A succeeded: patched silently in-place before launch.")
                maybe_rebuild_icon_catalog(asar_path, mod_dir)
                return 0
            except PermissionError:
                log("Path B: app.asar is locked by freshly relaunched Antigravity; restarting to patch...")
            except Exception as exc:
                log(f"Patch failed on new version (leaving clean app.asar untouched): {exc}")
                return 1

        # Path B: Newly updated Antigravity already booted unpatched -> stop, patch, relaunch
        time.sleep(1.0)  # Let any post-install init settle
        stop_antigravity(exe_name)

        patched_ok = False
        last_err: Exception | None = None
        for attempt in range(1, 7):
            try:
                asar_patch.do_patch(asar_path, mod_dir)
                patched_ok = True
                break
            except PermissionError as exc:
                last_err = exc
                time.sleep(0.5)
            except Exception as exc:
                last_err = exc
                break

        if patched_ok:
            log("Path B succeeded: patched updated app.asar cleanly.")
            maybe_rebuild_icon_catalog(asar_path, mod_dir)
        else:
            log(f"Path B failed after retries ({last_err}); relaunching clean Antigravity.")

        launch_antigravity(exe_path)
        return 0 if patched_ok else 1
    finally:
        release_lock()


def main() -> int:
    parser = argparse.ArgumentParser(description="Antigravity Better Projects post-update watcher")
    parser.add_argument("--asar", type=Path, default=asar_patch.find_default_asar())
    parser.add_argument("--exe", type=Path, default=None)
    parser.add_argument("--mod-dir", type=Path, default=MOD_DIR)
    parser.add_argument("--orig-pid", type=int, default=0)
    parser.add_argument("--orig-sha", type=str, default="")
    parser.add_argument("--timeout", type=float, default=180.0)
    parser.add_argument("--poll", type=float, default=0.5)
    args = parser.parse_args()

    exe = args.exe
    if exe is None:
        if sys.platform == "win32":
            exe = args.asar.parent.parent / "Antigravity.exe"
        elif sys.platform == "darwin":
            exe = args.asar.parent.parent.parent
        else:
            exe = args.asar.parent.parent / "antigravity"
            if not exe.is_file() and (args.asar.parent.parent / "Antigravity").is_file():
                exe = args.asar.parent.parent / "Antigravity"

    return run_watcher(
        asar_path=args.asar,
        exe_path=exe,
        mod_dir=args.mod_dir.resolve(),
        orig_pid=args.orig_pid,
        orig_sha=args.orig_sha,
        timeout_s=args.timeout,
        poll_s=args.poll,
    )


if __name__ == "__main__":
    sys.exit(main())
