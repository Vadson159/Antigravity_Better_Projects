#!/usr/bin/env python3
"""Tests for asar_patch.py using synthetic Chromium ASAR archives."""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
import struct
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))
import asar_patch  # noqa: E402


def build_synthetic_asar(out_path: Path) -> bytes:
    """Create a realistic synthetic ASAR with integrity hashes, unpacked, and link entries."""
    files_content: dict[str, bytes] = {
        "package.json": b'{"name":"antigravity","version":"2.99.0"}\n',
        "dist/utils.js": (
            b"'use strict';\n"
            b"function createHubWindow(win, hubContents, url) {\n"
            b"    void loadHubWindowUrl(win, url);\n"
            b"}\n"
            b"module.exports = { createHubWindow };\n"
        ),
        "dist/preload.js": (
            b"'use strict';\n"
            b"const { contextBridge } = require('electron');\n"
            b"contextBridge.exposeInMainWorld('electronNative', {});\n"
        ),
        "dist/ipcHandlers.js": (
            b"'use strict';\n"
            b"function register(electron_1) {\n"
            b"    return (event, items, template) => new Promise((resolve) => {\n"
            b"        let settled = false;\n"
            b"        let activeContextMenu = null;\n"
            b"        let activeContextMenuOwner;\n"
            b"        const menu = electron_1.Menu.buildFromTemplate(template);\n"
            b"        return menu;\n"
            b"    });\n"
            b"}\n"
            b"module.exports = { register };\n"
        ),
    }

    chunks: list[bytes] = []
    cursor = 0

    def packed_entry(data: bytes) -> dict:
        nonlocal cursor
        entry = {
            "size": len(data),
            "offset": str(cursor),
            "integrity": asar_patch.compute_integrity(data),
        }
        chunks.append(data)
        cursor += len(data)
        return entry

    header = {
        "files": {
            "package.json": packed_entry(files_content["package.json"]),
            "dist": {
                "files": {
                    "utils.js": packed_entry(files_content["dist/utils.js"]),
                    "preload.js": packed_entry(files_content["dist/preload.js"]),
                    "ipcHandlers.js": packed_entry(files_content["dist/ipcHandlers.js"]),
                    "native.node": {"size": 128, "unpacked": True},
                    "utils_link.js": {"link": "dist/utils.js"},
                }
            },
        }
    }

    hdr_bytes = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    json_len = len(hdr_bytes)
    pad_len = (4 - (json_len % 4)) % 4
    aligned_len = json_len + pad_len
    p2 = 4 + aligned_len
    p1 = 4 + p2
    prefix = struct.pack("<IIII", 4, p1, p2, json_len)
    raw = prefix + hdr_bytes + (b"\x00" * pad_len) + b"".join(chunks)
    out_path.write_bytes(raw)
    return raw


class AsarPatchTests(unittest.TestCase):
    def test_patch_status_unpatch_roundtrip_and_sha256(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            orig_bytes = build_synthetic_asar(asar_path)
            orig_sha = hashlib.sha256(orig_bytes).hexdigest()

            # Initial status: UNPATCHED
            self.assertEqual(asar_patch.check_status(asar_path), (False, False, False))

            # Patch
            buf = io.StringIO()
            with redirect_stdout(buf):
                asar_patch.do_patch(asar_path, REPO_ROOT)

            self.assertEqual(asar_patch.check_status(asar_path), (True, True, True))
            bak_path = asar_path.with_suffix(".asar.bak")
            self.assertTrue(bak_path.exists())
            self.assertEqual(hashlib.sha256(bak_path.read_bytes()).hexdigest(), orig_sha)

            # Verify integrity hashes, unpacked entry, and link entry are all intact
            hdr, _off, payload = asar_patch.read_asar(asar_path)
            for rel in ("package.json", "dist/utils.js", "dist/preload.js", "dist/ipcHandlers.js"):
                node = asar_patch.get_node(hdr, rel)
                data = asar_patch.read_asar_file(hdr, payload, rel)
                self.assertEqual(node["integrity"]["hash"], hashlib.sha256(data).hexdigest())
                self.assertEqual(node["size"], len(data))

            self.assertTrue(asar_patch.get_node(hdr, "dist/native.node").get("unpacked"))
            self.assertEqual(asar_patch.get_node(hdr, "dist/utils_link.js").get("link"), "dist/utils.js")

            # Verify idempotent re-patch does not duplicate markers or overwrite clean backup
            with redirect_stdout(io.StringIO()):
                asar_patch.do_patch(asar_path, REPO_ROOT)
            self.assertEqual(asar_patch.check_status(asar_path), (True, True, True))
            self.assertEqual(hashlib.sha256(bak_path.read_bytes()).hexdigest(), orig_sha)
            hdr2, _off2, payload2 = asar_patch.read_asar(asar_path)
            utils_patched = asar_patch.read_asar_file(hdr2, payload2, "dist/utils.js").decode("utf-8")
            self.assertEqual(utils_patched.count(asar_patch.MARKER_START), 1)
            self.assertEqual(utils_patched.count(asar_patch.CALL_START), 1)

            # Unpatch via .bak restores exact original SHA256
            with redirect_stdout(io.StringIO()):
                asar_patch.do_unpatch(asar_path)
            self.assertEqual(asar_patch.check_status(asar_path), (False, False, False))
            self.assertEqual(hashlib.sha256(asar_path.read_bytes()).hexdigest(), orig_sha)

    def test_unpatch_without_backup_strips_markers_cleanly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            asar_path = Path(tmp) / "app.asar"
            build_synthetic_asar(asar_path)

            with redirect_stdout(io.StringIO()):
                asar_patch.do_patch(asar_path, REPO_ROOT)
            asar_path.with_suffix(".asar.bak").unlink()

            with redirect_stdout(io.StringIO()):
                asar_patch.do_unpatch(asar_path)

            self.assertEqual(asar_patch.check_status(asar_path), (False, False, False))
            hdr, _off, payload = asar_patch.read_asar(asar_path)
            for rel in ("dist/utils.js", "dist/preload.js", "dist/ipcHandlers.js"):
                text = asar_patch.read_asar_file(hdr, payload, rel).decode("utf-8")
                self.assertNotIn(asar_patch.MARKER_START, text)
                self.assertNotIn(asar_patch.CTX_START, text)

    def test_doctor_reports_healthy_and_detects_errors(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            mod_dir = tmp_dir / "mod"
            mod_dir.mkdir()
            for fname in ("main_hook.js", "mod.js", "mod.css"):
                (mod_dir / fname).write_text("// ok\n", encoding="utf-8")
            (mod_dir / "icons_catalog.json").write_text(
                json.dumps({"version": 1, "categories": [], "icons": [{"id": "file:python"}]}),
                encoding="utf-8",
            )
            (mod_dir / "styles.json").write_text(
                json.dumps({"version": 2, "chats": {}, "projects": {}, "settings": {"projectGuides": True}}),
                encoding="utf-8",
            )
            build_synthetic_asar(asar_path)
            with redirect_stdout(io.StringIO()):
                asar_patch.do_patch(asar_path, mod_dir)

            out = io.StringIO()
            with redirect_stdout(out):
                rc = asar_patch.do_doctor(asar_path, mod_dir)
            self.assertEqual(rc, 0)
            self.assertIn("PATCHED", out.getvalue())
            self.assertIn("styles.json: [OK]", out.getvalue())
            self.assertIn("Catalog    : [OK]", out.getvalue())

            # Missing custom icon file referenced in styles.json -> doctor warns cleanly
            (mod_dir / "styles.json").write_text(
                json.dumps({"version": 2, "chats": {}, "projects": {"id:p1": {"icon": "custom:gone.svg"}}}),
                encoding="utf-8",
            )
            out_warn = io.StringIO()
            with redirect_stdout(out_warn):
                rc_warn = asar_patch.do_doctor(asar_path, mod_dir)
            self.assertEqual(rc_warn, 0)
            self.assertIn("missing custom icon(s): gone.svg", out_warn.getvalue())

            # Invalid v2 field type -> doctor exits non-zero
            (mod_dir / "styles.json").write_text(
                json.dumps({"version": 2, "chats": "not-an-object", "projects": {}}),
                encoding="utf-8",
            )
            out_bad_type = io.StringIO()
            with redirect_stdout(out_bad_type):
                rc_bad_type = asar_patch.do_doctor(asar_path, mod_dir)
            self.assertEqual(rc_bad_type, 1)
            self.assertIn("styles.json: [ERR]", out_bad_type.getvalue())

            # Corrupt styles.json -> doctor must exit non-zero and report error
            (mod_dir / "styles.json").write_text("{broken json", encoding="utf-8")
            out2 = io.StringIO()
            with redirect_stdout(out2):
                rc2 = asar_patch.do_doctor(asar_path, mod_dir)
            self.assertEqual(rc2, 1)
            self.assertIn("styles.json: [ERR]", out2.getvalue())

            # Missing ASAR -> doctor must exit non-zero
            out3 = io.StringIO()
            with redirect_stdout(out3):
                rc3 = asar_patch.do_doctor(tmp_dir / "missing.asar", mod_dir)
            self.assertEqual(rc3, 1)

    def test_targeted_reads_streaming_rebuild_and_integrity_edges(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            build_synthetic_asar(asar_path)

            # Targeted header & file reads match full read_asar byte-for-byte
            full_hdr, full_off, full_payload = asar_patch.read_asar(asar_path)
            hdr_only, off_only = asar_patch.read_asar_header(asar_path)
            self.assertEqual(hdr_only, full_hdr)
            self.assertEqual(off_only, full_off)

            _h, _o, targeted = asar_patch.read_asar_files(
                asar_path, ("package.json", "dist/utils.js")
            )
            self.assertEqual(
                targeted["package.json"],
                asar_patch.read_asar_file(full_hdr, full_payload, "package.json"),
            )
            self.assertEqual(
                targeted["dist/utils.js"],
                asar_patch.read_asar_file(full_hdr, full_payload, "dist/utils.js"),
            )

            # Reading an unpacked entry must raise ValueError
            with self.assertRaises(ValueError):
                asar_patch.read_asar_files(asar_path, ("dist/native.node",))

            # rebuild_asar_from_file must produce byte-identical output to in-memory rebuild_asar
            repl = {"dist/utils.js": b"'use strict';\nmodule.exports = { ok: true };\n"}
            out_mem = tmp_dir / "mem.asar"
            out_stream = tmp_dir / "stream.asar"
            asar_patch.rebuild_asar(full_hdr, full_payload, repl, out_mem)
            asar_patch.rebuild_asar_from_file(asar_path, full_hdr, full_off, repl, out_stream)
            self.assertEqual(out_mem.read_bytes(), out_stream.read_bytes())

            # Integrity hashes for empty, single-block, and multi-block (>4MB) data
            int_empty = asar_patch.compute_integrity(b"")
            self.assertEqual(len(int_empty["blocks"]), 1)
            self.assertEqual(int_empty["hash"], int_empty["blocks"][0])

            int_small = asar_patch.compute_integrity(b"hello")
            self.assertEqual(len(int_small["blocks"]), 1)
            self.assertEqual(int_small["hash"], int_small["blocks"][0])

            big_data = b"A" * (asar_patch.BLOCK_SIZE + 17)
            int_big = asar_patch.compute_integrity(big_data)
            self.assertEqual(len(int_big["blocks"]), 2)
            self.assertEqual(int_big["hash"], hashlib.sha256(big_data).hexdigest())

            # Parallel JS syntax verifier catches invalid syntax cleanly
            with self.assertRaises(RuntimeError):
                asar_patch.verify_js_files_syntax(
                    {"ok.js": "const x = 1;\n", "bad.js": "function (\n"}
                )

    def test_streaming_rebuild_zero_byte_shared_offset_large_file_and_same_path_guard(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            src = tmp_dir / "edge.asar"
            shared_data = b"SHARED_PAYLOAD_BYTES_123456"
            u_js = b"console.log('orig');\n"
            payload = shared_data + u_js
            header = {
                "files": {
                    "empty.txt": {"size": 0, "offset": "0", "integrity": asar_patch.compute_integrity(b"")},
                    "a.txt": {"size": len(shared_data), "offset": "0", "integrity": asar_patch.compute_integrity(shared_data)},
                    "b.txt": {"size": len(shared_data), "offset": "0", "integrity": asar_patch.compute_integrity(shared_data)},
                    "dist": {
                        "files": {
                            "utils.js": {
                                "size": len(u_js),
                                "offset": str(len(shared_data)),
                                "integrity": asar_patch.compute_integrity(u_js),
                            }
                        }
                    },
                }
            }
            hb = json.dumps(header, separators=(",", ":")).encode("utf-8")
            pad = (4 - len(hb) % 4) % 4
            p2 = 4 + len(hb) + pad
            p1 = 4 + p2
            src.write_bytes(struct.pack("<IIII", 4, p1, p2, len(hb)) + hb + (b"\x00" * pad) + payload)

            h, poff, full_payload = asar_patch.read_asar(src)

            # Same-path guard prevents truncating source archive
            with self.assertRaises(ValueError):
                asar_patch.rebuild_asar_from_file(src, h, poff, {}, src)

            big_repl = b"X" * (asar_patch.BLOCK_SIZE + 123)
            out_mem = tmp_dir / "mem.asar"
            out_stream = tmp_dir / "stream.asar"
            asar_patch.rebuild_asar(h, full_payload, {"dist/utils.js": big_repl}, out_mem)
            asar_patch.rebuild_asar_from_file(src, h, poff, {"dist/utils.js": big_repl}, out_stream)
            self.assertEqual(out_mem.read_bytes(), out_stream.read_bytes())

            h2, _o2, f2 = asar_patch.read_asar_files(
                out_stream, ("empty.txt", "a.txt", "b.txt", "dist/utils.js")
            )
            self.assertEqual(f2["empty.txt"], b"")
            self.assertEqual(f2["a.txt"], shared_data)
            self.assertEqual(f2["b.txt"], shared_data)
            self.assertEqual(f2["dist/utils.js"], big_repl)
            self.assertEqual(len(asar_patch.get_node(h2, "dist/utils.js")["integrity"]["blocks"]), 2)

    def test_do_patch_creates_backup_atomically_and_cleans_tmp_on_failure(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            orig_bytes = build_synthetic_asar(asar_path)
            bak_path = asar_path.with_suffix(".asar.bak")
            tmp_bak = bak_path.with_name(bak_path.name + ".tmp")

            real_replace = os.replace

            def fail_bak_replace(src, dst):
                if Path(dst) == bak_path:
                    raise OSError("simulated disk full during backup replace")
                return real_replace(src, dst)

            with mock.patch.object(os, "replace", side_effect=fail_bak_replace):
                with self.assertRaises(OSError):
                    asar_patch.do_patch(asar_path, REPO_ROOT)

            self.assertFalse(bak_path.exists(), "failed atomic backup must not leave partial .asar.bak")
            self.assertFalse(tmp_bak.exists(), "failed atomic backup must clean up .asar.bak.tmp")
            self.assertEqual(asar_path.read_bytes(), orig_bytes, "app.asar must remain untouched on backup failure")

            # Normal patch succeeds cleanly with no leftover .tmp files
            with redirect_stdout(io.StringIO()):
                asar_patch.do_patch(asar_path, REPO_ROOT)
            self.assertTrue(bak_path.exists())
            self.assertFalse(tmp_bak.exists())
            self.assertEqual(bak_path.read_bytes(), orig_bytes)

    def test_doctor_warning_count_matches_printed_warns_including_missing_language_server(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            asar_path = tmp_dir / "app.asar"
            mod_dir = tmp_dir / "mod"
            mod_dir.mkdir()
            (mod_dir / "tools").mkdir()
            for fname in ("main_hook.js", "mod.js", "mod.css", "repatch_after_update.py", "tools/build_icon_catalog.py"):
                (mod_dir / fname).write_text("// ok\n", encoding="utf-8")
            (mod_dir / "icons_catalog.json").write_text(
                json.dumps({"version": 1, "categories": [], "icons": [{"id": "file:python"}]}),
                encoding="utf-8",
            )
            (mod_dir / "styles.json").write_text(
                json.dumps({"version": 2, "chats": {}, "projects": {}, "settings": {"projectGuides": True}}),
                encoding="utf-8",
            )
            build_synthetic_asar(asar_path)
            with redirect_stdout(io.StringIO()):
                asar_patch.do_patch(asar_path, mod_dir)

            # 1. language_server missing -> [WARN] printed AND counted in Summary
            out_missing_ls = io.StringIO()
            with redirect_stdout(out_missing_ls):
                rc1 = asar_patch.do_doctor(asar_path, mod_dir)
            text1 = out_missing_ls.getvalue()
            self.assertEqual(rc1, 0)
            self.assertIn("LangServer : [WARN]", text1)
            warn_lines_1 = sum(1 for line in text1.splitlines() if "[WARN]" in line)
            m1 = re.search(r"Summary\s*:\s*(\d+) error\(s\),\s*(\d+) warning\(s\)", text1)
            self.assertIsNotNone(m1)
            self.assertEqual(int(m1.group(1)), 0)
            self.assertEqual(int(m1.group(2)), warn_lines_1)

            # 2. language_server present -> [OK] and 0 warnings (if node is present)
            ls_name = "language_server.exe" if sys.platform == "win32" else "language_server"
            ls_path = tmp_dir / "bin" / ls_name
            ls_path.parent.mkdir(parents=True, exist_ok=True)
            ls_path.write_bytes(b"fake-ls")

            out_with_ls = io.StringIO()
            with redirect_stdout(out_with_ls):
                rc2 = asar_patch.do_doctor(asar_path, mod_dir)
            text2 = out_with_ls.getvalue()
            self.assertEqual(rc2, 0)
            self.assertIn("LangServer : [OK]", text2)
            warn_lines_2 = sum(1 for line in text2.splitlines() if "[WARN]" in line)
            m2 = re.search(r"Summary\s*:\s*(\d+) error\(s\),\s*(\d+) warning\(s\)", text2)
            self.assertIsNotNone(m2)
            self.assertEqual(int(m2.group(2)), warn_lines_2)
            self.assertEqual(int(m1.group(2)) - int(m2.group(2)), 1)

            # 3. Missing node on PATH -> prints [WARN] AND counts it in Summary consistently
            out_no_node = io.StringIO()
            with mock.patch.object(asar_patch.shutil, "which", return_value=None):
                with redirect_stdout(out_no_node):
                    rc3 = asar_patch.do_doctor(asar_path, mod_dir)
            text3 = out_no_node.getvalue()
            self.assertEqual(rc3, 0)
            self.assertIn("Node       : [WARN]", text3)
            warn_lines_3 = sum(1 for line in text3.splitlines() if "[WARN]" in line)
            m3 = re.search(r"Summary\s*:\s*(\d+) error\(s\),\s*(\d+) warning\(s\)", text3)
            self.assertIsNotNone(m3)
            self.assertEqual(int(m3.group(2)), warn_lines_3)
            self.assertEqual(int(m3.group(2)), 1)


if __name__ == "__main__":
    unittest.main()
