#!/usr/bin/env python3
"""Tests for repatch_after_update.py polling stat-cache and unpatched detection."""

from __future__ import annotations

import importlib.machinery
import importlib.util
import io
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))
import asar_patch  # noqa: E402
import repatch_after_update  # noqa: E402
from tests.test_asar_patch import build_synthetic_asar  # noqa: E402


class RepatchWatcherTests(unittest.TestCase):
    def test_watcher_caches_patched_stat_and_avoids_repeated_asar_reads(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            build_synthetic_asar(asar_path)
            with redirect_stdout(io.StringIO()):
                asar_patch.do_patch(asar_path, REPO_ROOT)

            check_calls = 0
            orig_check = asar_patch.check_status

            def counting_check(p: Path):
                nonlocal check_calls
                check_calls += 1
                return orig_check(p)

            with (
                mock.patch.object(repatch_after_update, "LOG_FILE", tmp_dir / "watcher.log"),
                mock.patch.object(repatch_after_update, "LOCK_FILE", tmp_dir / "watcher.lock"),
                mock.patch.object(asar_patch, "check_status", side_effect=counting_check),
            ):
                rc = repatch_after_update.run_watcher(
                    asar_path=asar_path,
                    exe_path=tmp_dir / "Antigravity.exe",
                    mod_dir=REPO_ROOT,
                    orig_pid=0,
                    orig_sha="",
                    timeout_s=0.18,
                    poll_s=0.03,
                )

            self.assertEqual(rc, 0)
            self.assertEqual(
                check_calls,
                1,
                f"Expected stat cache to call check_status only once across multiple poll ticks, got {check_calls}",
            )

    def test_watcher_does_not_cache_transient_read_error_as_patched(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            build_synthetic_asar(asar_path)  # Unpatched ASAR

            check_calls = 0
            orig_check = asar_patch.check_status

            def flaky_check(p: Path):
                nonlocal check_calls
                check_calls += 1
                if check_calls == 1:
                    raise PermissionError("installer still flushing")
                return orig_check(p)

            with (
                mock.patch.object(repatch_after_update, "LOG_FILE", tmp_dir / "watcher.log"),
                mock.patch.object(repatch_after_update, "LOCK_FILE", tmp_dir / "watcher.lock"),
                mock.patch.object(asar_patch, "check_status", side_effect=flaky_check),
                mock.patch.object(repatch_after_update, "maybe_rebuild_icon_catalog", return_value=False),
                redirect_stdout(io.StringIO()),
            ):
                rc = repatch_after_update.run_watcher(
                    asar_path=asar_path,
                    exe_path=tmp_dir / "Antigravity.exe",
                    mod_dir=REPO_ROOT,
                    orig_pid=0,
                    orig_sha="",
                    timeout_s=2.5,
                    poll_s=0.03,
                )

            self.assertEqual(rc, 0)
            self.assertGreaterEqual(check_calls, 2, "Watcher must retry after transient PermissionError")
            self.assertEqual(
                asar_patch.check_status(asar_path),
                (True, True, True),
                "Unpatched ASAR must be detected and patched after transient lock clears",
            )

    def test_duplicate_watcher_does_not_truncate_active_log_and_atomic_lock_evicts_stale(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            log_file = tmp_dir / "watcher.log"
            lock_file = tmp_dir / "watcher.lock"
            build_synthetic_asar(asar_path)

            active_log_content = "[2026-01-01 00:00:00] Active watcher running...\n"
            log_file.write_text(active_log_content, encoding="utf-8")
            other_live_pid = os.getpid() + 50000
            lock_file.write_text(str(other_live_pid), encoding="utf-8")

            with (
                mock.patch.object(repatch_after_update, "LOG_FILE", log_file),
                mock.patch.object(repatch_after_update, "LOCK_FILE", lock_file),
                mock.patch.object(
                    repatch_after_update,
                    "is_pid_alive",
                    side_effect=lambda pid: pid == other_live_pid,
                ),
            ):
                # Duplicate watcher must exit cleanly without touching LOG_FILE or LOCK_FILE
                rc = repatch_after_update.run_watcher(
                    asar_path=asar_path,
                    exe_path=tmp_dir / "Antigravity.exe",
                    mod_dir=REPO_ROOT,
                    orig_pid=0,
                    orig_sha="",
                    timeout_s=0.5,
                    poll_s=0.05,
                )
                self.assertEqual(rc, 0)
                self.assertEqual(log_file.read_text(encoding="utf-8"), active_log_content)
                self.assertEqual(lock_file.read_text(encoding="utf-8").strip(), str(other_live_pid))
                self.assertFalse(repatch_after_update.acquire_lock())

                # Dead PID in lockfile -> evicted atomically and replaced with current PID
                dead_pid = os.getpid() + 60000
                lock_file.write_text(str(dead_pid), encoding="utf-8")
                self.assertTrue(repatch_after_update.acquire_lock())
                self.assertEqual(lock_file.read_text(encoding="utf-8").strip(), str(os.getpid()))
                repatch_after_update.release_lock()
                self.assertFalse(lock_file.exists())

                # Corrupt lockfile -> evicted cleanly
                lock_file.write_text("corrupt-pid", encoding="utf-8")
                self.assertTrue(repatch_after_update.acquire_lock())
                self.assertEqual(lock_file.read_text(encoding="utf-8").strip(), str(os.getpid()))
                repatch_after_update.release_lock()

                # Empty stale lockfile -> evicted cleanly after grace retries
                lock_file.write_text("", encoding="utf-8")
                with mock.patch.object(repatch_after_update.time, "sleep", return_value=None):
                    self.assertTrue(repatch_after_update.acquire_lock())
                self.assertEqual(lock_file.read_text(encoding="utf-8").strip(), str(os.getpid()))
                repatch_after_update.release_lock()

    def test_posix_running_antigravity_transitions_directly_to_path_b(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            build_synthetic_asar(asar_path)  # Unpatched ASAR
            call_order: list[str] = []
            orig_do_patch = asar_patch.do_patch

            def recording_patch(p: Path, mod: Path):
                call_order.append("patch")
                return orig_do_patch(p, mod)

            with (
                mock.patch.object(repatch_after_update.sys, "platform", "darwin"),
                mock.patch.object(repatch_after_update, "LOG_FILE", tmp_dir / "watcher.log"),
                mock.patch.object(repatch_after_update, "LOCK_FILE", tmp_dir / "watcher.lock"),
                mock.patch.object(repatch_after_update, "is_antigravity_running", return_value=True),
                mock.patch.object(
                    repatch_after_update,
                    "stop_antigravity",
                    side_effect=lambda name: call_order.append(f"stop:{name}"),
                ),
                mock.patch.object(
                    repatch_after_update,
                    "launch_antigravity",
                    side_effect=lambda p: call_order.append(f"launch:{p.name}"),
                ),
                mock.patch.object(asar_patch, "do_patch", side_effect=recording_patch),
                mock.patch.object(repatch_after_update, "maybe_rebuild_icon_catalog", return_value=False),
                mock.patch.object(repatch_after_update.time, "sleep", return_value=None),
                redirect_stdout(io.StringIO()),
            ):
                rc = repatch_after_update.run_watcher(
                    asar_path=asar_path,
                    exe_path=tmp_dir / "Antigravity.app",
                    mod_dir=REPO_ROOT,
                    orig_pid=0,
                    orig_sha="",
                    timeout_s=5.0,
                    poll_s=0.01,
                )

            self.assertEqual(rc, 0)
            self.assertEqual(call_order, ["stop:Antigravity.app", "patch", "launch:Antigravity.app"])
            self.assertEqual(asar_patch.check_status(asar_path), (True, True, True))

    def test_normal_quit_without_orig_sha_does_not_exit_on_corrupt_asar(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            asar_path.write_bytes(b"corrupt-partial-write")
            log_file = tmp_dir / "watcher.log"

            # Simulated monotonic clock: t=0 start, t=1 orig_exited_at, t=30 (>25s!) on tick 1 while corrupt
            clock = {"now": 0.0}
            ticks = {"n": 0}

            def fake_monotonic() -> float:
                return clock["now"]

            def fake_sleep(_s: float) -> None:
                ticks["n"] += 1
                if ticks["n"] == 1:
                    # Jump past 25s while file is still corrupt/mid-write
                    clock["now"] = 30.0
                elif ticks["n"] == 2:
                    # Installer finishes writing a valid unpatched ASAR
                    build_synthetic_asar(asar_path)
                    clock["now"] = 31.0
                else:
                    clock["now"] += 0.5

            with (
                mock.patch.object(repatch_after_update, "LOG_FILE", log_file),
                mock.patch.object(repatch_after_update, "LOCK_FILE", tmp_dir / "watcher.lock"),
                mock.patch.object(repatch_after_update, "is_pid_alive", return_value=False),
                mock.patch.object(repatch_after_update, "is_installer_running", return_value=False),
                mock.patch.object(repatch_after_update, "is_antigravity_running", return_value=False),
                mock.patch.object(repatch_after_update, "maybe_rebuild_icon_catalog", return_value=False),
                mock.patch.object(repatch_after_update.time, "monotonic", side_effect=fake_monotonic),
                mock.patch.object(repatch_after_update.time, "sleep", side_effect=fake_sleep),
                redirect_stdout(io.StringIO()),
            ):
                rc = repatch_after_update.run_watcher(
                    asar_path=asar_path,
                    exe_path=tmp_dir / "Antigravity.exe",
                    mod_dir=REPO_ROOT,
                    orig_pid=12345,
                    orig_sha="",
                    timeout_s=120.0,
                    poll_s=0.01,
                )

            self.assertEqual(rc, 0)
            self.assertEqual(
                asar_patch.check_status(asar_path),
                (True, True, True),
                "Watcher must NOT exit after >25s with empty orig_sha while ASAR is corrupt/mid-write",
            )

            # Conversely, when ASAR IS verified patched and orig_sha is empty, >25s exits cleanly
            clock["now"] = 0.0
            exit_ticks = {"n": 0}

            def fake_sleep_patched(_s: float) -> None:
                exit_ticks["n"] += 1
                clock["now"] += 30.0

            with (
                mock.patch.object(repatch_after_update, "LOG_FILE", log_file),
                mock.patch.object(repatch_after_update, "LOCK_FILE", tmp_dir / "watcher.lock"),
                mock.patch.object(repatch_after_update, "is_pid_alive", return_value=False),
                mock.patch.object(repatch_after_update, "is_installer_running", return_value=False),
                mock.patch.object(repatch_after_update.time, "monotonic", side_effect=fake_monotonic),
                mock.patch.object(repatch_after_update.time, "sleep", side_effect=fake_sleep_patched),
            ):
                rc2 = repatch_after_update.run_watcher(
                    asar_path=asar_path,
                    exe_path=tmp_dir / "Antigravity.exe",
                    mod_dir=REPO_ROOT,
                    orig_pid=12345,
                    orig_sha="",
                    timeout_s=180.0,
                    poll_s=0.01,
                )
            self.assertEqual(rc2, 0)
            self.assertIn("No update replaced app.asar within 25s", log_file.read_text(encoding="utf-8"))

    def test_launch_antigravity_cross_platform_linux_case_and_macos_args(self) -> None:
        launcher_path = REPO_ROOT / "launch_antigravity.pyw"
        loader = importlib.machinery.SourceFileLoader("launch_antigravity_mod", str(launcher_path))
        spec = importlib.util.spec_from_loader(loader.name, loader)
        self.assertIsNotNone(spec)
        mod = importlib.util.module_from_spec(spec)
        loader.exec_module(mod)

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "opt" / "Antigravity"
            asar = root / "resources" / "app.asar"
            asar.parent.mkdir(parents=True, exist_ok=True)
            asar.write_bytes(b"")

            # Linux with capitalized Antigravity binary only
            cap_bin = root / "Antigravity"
            cap_bin.write_bytes(b"")
            self.assertEqual(mod.resolve_launch_target(asar, platform="linux"), cap_bin)

            # Linux with lowercase antigravity binary prefers lowercase
            low_bin = root / "antigravity"
            low_bin.write_bytes(b"")
            self.assertEqual(mod.resolve_launch_target(asar, platform="linux"), low_bin)

            # Linux directory named 'antigravity' must NOT be treated as a launchable binary
            root_dir_clash = Path(tmp) / "opt" / "DirClash"
            asar2 = root_dir_clash / "resources" / "app.asar"
            asar2.parent.mkdir(parents=True, exist_ok=True)
            asar2.write_bytes(b"")
            (root_dir_clash / "antigravity").mkdir()
            if sys.platform != "win32":
                cap_bin2 = root_dir_clash / "Antigravity"
                cap_bin2.write_bytes(b"")
                self.assertEqual(mod.resolve_launch_target(asar2, platform="linux"), cap_bin2)
            else:
                # On case-insensitive filesystems, is_file() rejects the directory cleanly
                self.assertFalse(mod.resolve_launch_target(asar2, platform="linux").is_file())

        # macOS open command: omits --args when empty, passes --args when arguments exist
        app_bundle = Path("/Applications/Antigravity.app")
        self.assertEqual(mod.build_launch_command(app_bundle, [], platform="darwin"), ["open", str(app_bundle)])
        self.assertEqual(
            mod.build_launch_command(app_bundle, ["--new-window", "/tmp/proj"], platform="darwin"),
            ["open", str(app_bundle), "--args", "--new-window", "/tmp/proj"],
        )

    def test_acquire_lock_fails_closed_on_permission_or_write_error_and_serializes_eviction(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            lock_file = tmp_dir / "watcher.lock"

            with (
                mock.patch.object(repatch_after_update, "LOCK_FILE", lock_file),
                mock.patch.object(repatch_after_update.time, "sleep", return_value=None),
            ):
                # 1. PermissionError on os.open must fail closed (False), never falsely grant lock
                with mock.patch.object(os, "open", side_effect=PermissionError("access denied")):
                    self.assertFalse(repatch_after_update.acquire_lock())

                # 2. OSError during os.write must close fd, clean up 0-byte lockfile, and return False
                with mock.patch.object(os, "write", side_effect=OSError("disk full")):
                    self.assertFalse(repatch_after_update.acquire_lock())
                self.assertFalse(lock_file.exists(), "partial 0-byte lockfile must be unlinked on write failure")

                # 3. Serialized eviction prevents a delayed second evictor from deleting a newly created live lock
                lock_file.write_text("999999", encoding="utf-8")
                stale_st = lock_file.stat()
                stale_ident = (stale_st.st_ino, stale_st.st_mtime_ns)
                t1_created = threading.Event()
                orig_evict = repatch_after_update._try_evict_stale_lock

                def delayed_second_evictor() -> None:
                    t1_created.wait(timeout=2.0)
                    orig_evict("999999", stale_ident)

                t2 = threading.Thread(target=delayed_second_evictor)
                t2.start()
                orig_evict("999999", stale_ident)
                self.assertTrue(repatch_after_update.acquire_lock())
                t1_created.set()
                t2.join(timeout=2.0)

                self.assertTrue(lock_file.exists(), "late evictor must NEVER delete a live watcher's lockfile")
                self.assertEqual(lock_file.read_text(encoding="utf-8").strip(), str(os.getpid()))
                repatch_after_update.release_lock()

    def test_acquire_lock_real_concurrent_subprocesses_single_winner(self) -> None:
        worker_code = (
            "import os, sys, time\n"
            "from pathlib import Path\n"
            f"sys.path.insert(0, {str(REPO_ROOT)!r})\n"
            "import repatch_after_update as r\n"
            "r.LOCK_FILE = Path(sys.argv[1])\n"
            "target_t = float(sys.argv[2])\n"
            "while time.time() < target_t:\n"
            "    pass\n"
            "got = r.acquire_lock()\n"
            "print('GOT' if got else 'NO', flush=True)\n"
            "if got:\n"
            "    time.sleep(0.35)\n"
            "    r.release_lock()\n"
        )
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            for scenario in ("missing", "stale"):
                lock_file = tmp_dir / f"{scenario}.lock"
                if scenario == "stale":
                    lock_file.write_text("999999", encoding="utf-8")
                target_t = time.time() + 0.35
                procs = [
                    subprocess.Popen(
                        [sys.executable, "-c", worker_code, str(lock_file), str(target_t)],
                        stdout=subprocess.PIPE,
                        stderr=subprocess.PIPE,
                        text=True,
                    )
                    for _ in range(4)
                ]
                outs = []
                for p in procs:
                    out, err = p.communicate(timeout=15)
                    self.assertEqual(p.returncode, 0, f"worker failed ({scenario}): {err}")
                    outs.append(out.strip())
                winners = [o for o in outs if o == "GOT"]
                self.assertEqual(
                    len(winners),
                    1,
                    f"Expected exactly 1 lock winner in {scenario} subprocess race, got {outs}",
                )

    @unittest.skipUnless(sys.platform == "win32", "PowerShell execution tests run on Windows")
    def test_powershell_patch_and_unpatch_edge_cases(self) -> None:
        ps = shutil.which("powershell")
        if not ps:
            self.skipTest("powershell.exe not found")
        patch_ps1 = str(REPO_ROOT / "patch.ps1")
        unpatch_ps1 = str(REPO_ROOT / "unpatch.ps1")

        def run_ps(cmd: str) -> subprocess.CompletedProcess[str]:
            return subprocess.run(
                [ps, "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", cmd],
                capture_output=True,
                text=True,
                timeout=30,
            )

        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "My Custom App"
            asar = base / "resources" / "app.asar"
            asar.parent.mkdir(parents=True, exist_ok=True)
            build_synthetic_asar(asar)

            # 1. Empty -AsarPath fails with clean app.asar not found error (not Test-Path binding crash)
            r_empty = run_ps(f'& "{patch_ps1}" -AsarPath "" -NoRelaunch')
            self.assertNotEqual(r_empty.returncode, 0)
            self.assertIn("app.asar not found", r_empty.stderr)

            # 2. Directory passed as -AsarPath fails upfront before invoking patcher
            r_dir = run_ps(f'& "{patch_ps1}" -AsarPath "{asar.parent}" -NoRelaunch')
            self.assertNotEqual(r_dir.returncode, 0)
            self.assertIn("app.asar not found", r_dir.stderr)

            # 3. Custom -AsarPath with spaces and NO adjacent Antigravity.exe -> patches cleanly, does NOT launch default exe
            r_no_exe = run_ps(
                f'function Get-Process {{ param($Name,$ErrorAction) $null }}; '
                f'function Start-Process {{ param($FilePath) Write-Output "LAUNCHED:$FilePath" }}; '
                f'& "{patch_ps1}" -AsarPath "{asar}"'
            )
            self.assertEqual(r_no_exe.returncode, 0, r_no_exe.stderr)
            self.assertNotIn("LAUNCHED:", r_no_exe.stdout)
            self.assertEqual(asar_patch.check_status(asar), (True, True, True))

            # 4. Custom -AsarPath with spaces + adjacent Antigravity.exe -> derives and launches adjacent exe
            fake_exe = base / "Antigravity.exe"
            fake_exe.write_bytes(b"MZ")
            r_with_exe = run_ps(
                f'function Get-Process {{ param($Name,$ErrorAction) $null }}; '
                f'function Start-Process {{ param($FilePath) Write-Output "LAUNCHED:$FilePath" }}; '
                f'& "{patch_ps1}" -AsarPath "{asar}"'
            )
            self.assertEqual(r_with_exe.returncode, 0, r_with_exe.stderr)
            self.assertIn(f"LAUNCHED:{fake_exe}", r_with_exe.stdout)

            # 5. Stubborn process timeout aborts cleanly in both patch.ps1 and unpatch.ps1
            for script in (patch_ps1, unpatch_ps1):
                r_stuck = run_ps(
                    f'function Get-Process {{ param($Name,$ErrorAction) [pscustomobject]@{{Id=99999;Name="Antigravity"}} }}; '
                    f'function Stop-Process {{ param([Parameter(ValueFromPipeline)]$InputObject,[switch]$Force) }}; '
                    f'function Start-Sleep {{ param($Milliseconds) }}; '
                    f'& "{script}" -ForceClose -NoRelaunch -AsarPath "{asar}"'
                )
                self.assertNotEqual(r_stuck.returncode, 0)
                self.assertIn("did not stop in time", r_stuck.stderr)

            # 6. unpatch.ps1 restores original ASAR cleanly
            r_unpatch = run_ps(
                f'function Get-Process {{ param($Name,$ErrorAction) $null }}; '
                f'& "{unpatch_ps1}" -AsarPath "{asar}" -NoRelaunch'
            )
            self.assertEqual(r_unpatch.returncode, 0, r_unpatch.stderr)
            self.assertEqual(asar_patch.check_status(asar), (False, False, False))

    def test_shell_install_and_uninstall_scripts_behavior(self) -> None:
        bash = shutil.which("bash")
        if not bash and sys.platform == "win32":
            cand = Path(r"C:\Program Files\Git\bin\bash.exe")
            if cand.exists():
                bash = str(cand)
        if not bash:
            self.skipTest("bash not available")

        def to_posix(p: Path) -> str:
            if sys.platform != "win32":
                return str(p)
            s = str(p).replace("\\", "/")
            if len(s) >= 2 and s[1] == ":":
                return "/" + s[0].lower() + s[2:]
            return s

        with tempfile.TemporaryDirectory() as tmp:
            tmp_p = Path(tmp)
            shim = tmp_p / "shim"
            shim.mkdir()
            launched_log = tmp_p / "launched.txt"
            py_posix = to_posix(Path(sys.executable))

            def write_shim(name: str, body: str) -> None:
                p = shim / name
                p.write_text("#!/usr/bin/env bash\n" + body + "\n", encoding="utf-8", newline="\n")
                p.chmod(0o755)

            write_shim("python3", f'exec "{py_posix}" "$@"')
            write_shim("pgrep", 'if [[ "${PG_RUNNING:-0}" == "1" ]]; then exit 0; fi\nexit 1')
            write_shim("pkill", "exit 0")
            write_shim("sleep", "exit 0")
            write_shim("uname", 'echo "${FAKE_UNAME:-Linux}"')
            write_shim("open", f'echo "OPEN:$*" >> "{to_posix(launched_log)}"')
            write_shim("nohup", f'echo "NOHUP:$*" >> "{to_posix(launched_log)}"')

            shim_posix = to_posix(shim)

            def run_sh(script_name: str, extra_args: list[str], extra_env: dict[str, str] | None = None):
                env = os.environ.copy()
                if extra_env:
                    env.update(extra_env)
                script_posix = to_posix(REPO_ROOT / script_name)
                return subprocess.run(
                    [
                        bash,
                        "-c",
                        f'export PATH="{shim_posix}:$PATH"; exec "$0" "$@"',
                        script_posix,
                        *extra_args,
                    ],
                    env=env,
                    capture_output=True,
                    text=True,
                    timeout=30,
                )

            def wait_for_launched_log(timeout: float = 3.0) -> str:
                deadline = time.monotonic() + timeout
                while time.monotonic() < deadline:
                    if launched_log.exists():
                        txt = launched_log.read_text(encoding="utf-8")
                        if txt.strip():
                            return txt
                    time.sleep(0.05)
                return launched_log.read_text(encoding="utf-8") if launched_log.exists() else ""

            # 1. Linux directory named 'antigravity' next to resources/app.asar must NOT be launched
            app1 = tmp_p / "Linux Dir App"
            asar1 = app1 / "resources" / "app.asar"
            asar1.parent.mkdir(parents=True, exist_ok=True)
            build_synthetic_asar(asar1)
            (app1 / "antigravity").mkdir()
            r1 = run_sh("install.sh", ["--asar", to_posix(asar1)])
            self.assertEqual(r1.returncode, 0, r1.stderr)
            self.assertNotIn("Launching Antigravity", r1.stdout)
            time.sleep(0.15)
            self.assertFalse(launched_log.exists(), "directory named antigravity must never be launched")
            self.assertEqual(asar_patch.check_status(asar1), (True, True, True))

            # 2. Linux capitalized executable file 'Antigravity' is detected and launched
            app2 = tmp_p / "Linux Cap App"
            asar2 = app2 / "resources" / "app.asar"
            asar2.parent.mkdir(parents=True, exist_ok=True)
            build_synthetic_asar(asar2)
            cap_exe = app2 / "Antigravity"
            cap_exe.write_text("#!/usr/bin/env bash\nexit 0\n", encoding="utf-8", newline="\n")
            cap_exe.chmod(0o755)
            r2 = run_sh("install.sh", ["--asar", to_posix(asar2)])
            self.assertEqual(r2.returncode, 0, r2.stderr)
            launched2 = wait_for_launched_log()
            self.assertIn("NOHUP:", launched2)
            if sys.platform != "win32":
                self.assertIn(f"NOHUP:{to_posix(cap_exe)}", launched2)
            else:
                self.assertIn(f"nohup:{to_posix(cap_exe).lower()}", launched2.lower())
            launched_log.unlink()

            # 3. macOS .app bundle derived from --asar launches via open
            app3 = tmp_p / "Antigravity.app"
            asar3 = app3 / "Contents" / "Resources" / "app.asar"
            asar3.parent.mkdir(parents=True, exist_ok=True)
            build_synthetic_asar(asar3)
            r3 = run_sh("install.sh", ["--asar", to_posix(asar3)], {"FAKE_UNAME": "Darwin"})
            self.assertEqual(r3.returncode, 0, r3.stderr)
            launched3 = wait_for_launched_log()
            self.assertIn(f"OPEN:{to_posix(app3)}", launched3)
            launched_log.unlink()

            # 4. Stubborn process timeout fails cleanly in both install.sh and uninstall.sh
            for script in ("install.sh", "uninstall.sh"):
                r_stuck = run_sh(script, ["-f", "--no-relaunch", "--asar", to_posix(asar1)], {"PG_RUNNING": "1"})
                self.assertEqual(r_stuck.returncode, 1)
                self.assertIn("did not stop in time", r_stuck.stderr)

            # 5. uninstall.sh restores original ASAR cleanly
            r_un = run_sh("uninstall.sh", ["--no-relaunch", "--asar", to_posix(asar1)])
            self.assertEqual(r_un.returncode, 0, r_un.stderr)
            self.assertEqual(asar_patch.check_status(asar1), (False, False, False))


if __name__ == "__main__":
    unittest.main()
