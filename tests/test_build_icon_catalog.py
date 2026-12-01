#!/usr/bin/env python3
"""Tests for structural Material Symbols extraction & catalog rebuild in build_icon_catalog.py."""

from __future__ import annotations

import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest import mock

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "tools"))
import build_icon_catalog  # noqa: E402


SAMPLE_DEFS = (
    'var fooA=memo(()=>createElement("svg",{d:"M999"}));'
    'var A=memo(()=>createElement("svg",{viewBox:"0 -960 960 960"},createElement("path",{d:"M10-20h30"})));'
    'A.displayName="FolderIcon";'
    'var B=memo(()=>createElement("svg",{viewBox:"0 0 24 24"},createElement("path",{d:"M1 2L3 4"})));'
    'B.displayName="RocketLaunchIcon";'
    'var C=memo(()=>createElement("svg",{viewBox:"0 -960 960 960"},createElement("path",{d:"M50-60z"})));'
    'C.displayName="SettingsIcon";'
)


def make_fake_language_server(out_path: Path, main_js: str, extra_file_svg: str = "<svg/>") -> None:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("main.js", main_js)
        zf.writestr("symbols-icons/symbol-icon-theme.json", "{}")
        zf.writestr("symbols-icons/icons/folders/folder-blue.svg", "<svg/>")
        zf.writestr("symbols-icons/icons/files/python.svg", extra_file_svg)
    # Prepend dummy ELF/PE prefix bytes just like the real embedded-ZIP binary
    out_path.write_bytes(b"FAKE_BINARY_PREFIX_DATA" + buf.getvalue())


class BuildIconCatalogTests(unittest.TestCase):
    def test_structural_registry_finder_handles_renamed_minified_vars(self) -> None:
        variants = [
            f"{SAMPLE_DEFS}var JSa={{FolderIcon:A,RocketLaunchIcon:B,SettingsIcon:C}};",
            f"{SAMPLE_DEFS}const _renamed99={{FolderIcon:A,RocketLaunchIcon:B,SettingsIcon:C}};",
            f"{SAMPLE_DEFS}let x=1,qR={{\"FolderIcon\":A,\"RocketLaunchIcon\":B,\"SettingsIcon\":C}};",
            f"{SAMPLE_DEFS}function helper(){{A=0;}}const z={{FolderIcon:A,RocketLaunchIcon:B,SettingsIcon:C}};",
        ]
        for js in variants:
            icons = build_icon_catalog.extract_material_symbols(js)
            by_id = {ic["id"]: ic for ic in icons}
            self.assertEqual(set(by_id.keys()), {"mat:FolderIcon", "mat:RocketLaunchIcon", "mat:SettingsIcon"})
            # Must match exact boundary `A=` and NOT `fooA=` or shadowed `A=0`
            self.assertEqual(by_id["mat:FolderIcon"]["d"], "M10-20h30")
            self.assertEqual(by_id["mat:RocketLaunchIcon"]["vb"], "0 0 24 24")
            self.assertEqual(by_id["mat:RocketLaunchIcon"]["cat"], "dev")
            self.assertEqual(by_id["mat:FolderIcon"]["cat"], "folders")

    def test_function_declaration_icon_components_are_extracted(self) -> None:
        js = (
            'function A(){return createElement("svg",{viewBox:"0 0 24 24"},createElement("path",{d:"M1 1"}))}'
            'function B(){return createElement("svg",{viewBox:"0 -960 960 960"},createElement("path",{d:"M2 2"}))}'
            'const Reg = { FolderIcon: A, RocketLaunchIcon: B };'
        )
        icons = build_icon_catalog.extract_material_symbols(js)
        by_id = {ic["id"]: ic for ic in icons}
        self.assertEqual(set(by_id.keys()), {"mat:FolderIcon", "mat:RocketLaunchIcon"})
        self.assertEqual(by_id["mat:FolderIcon"]["d"], "M1 1")
        self.assertEqual(by_id["mat:RocketLaunchIcon"]["d"], "M2 2")

    def test_missing_registry_raises_runtime_error(self) -> None:
        with self.assertRaises(RuntimeError):
            build_icon_catalog.extract_material_symbols("var x = { foo: 1, bar: 2 };")

    def test_rebuild_catalog_if_needed_tracks_language_server_sha256(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            ls_bin = tmp_dir / "language_server"
            out_json = tmp_dir / "icons_catalog.json"
            js_v1 = f"{SAMPLE_DEFS}const Z9={{FolderIcon:A,RocketLaunchIcon:B,SettingsIcon:C}};"
            make_fake_language_server(ls_bin, js_v1)

            # First run builds catalog
            self.assertTrue(build_icon_catalog.rebuild_catalog_if_needed(ls_bin, out_json))
            cat1 = json.loads(out_json.read_text(encoding="utf-8"))
            self.assertEqual(cat1["total"], 5)
            self.assertEqual(cat1["sourceSha256"], build_icon_catalog.sha256_file(ls_bin))

            # Second run with unchanged binary is a no-op
            self.assertFalse(build_icon_catalog.rebuild_catalog_if_needed(ls_bin, out_json))

            # After simulated Antigravity update (binary changed), rebuilds automatically
            make_fake_language_server(ls_bin, js_v1, extra_file_svg="<svg viewBox='0 0 16 16'/>")
            sha_calls = 0
            orig_sha = build_icon_catalog.sha256_file

            def counting_sha(p: Path) -> str:
                nonlocal sha_calls
                sha_calls += 1
                return orig_sha(p)

            build_icon_catalog.sha256_file = counting_sha
            try:
                self.assertTrue(build_icon_catalog.rebuild_catalog_if_needed(ls_bin, out_json))
            finally:
                build_icon_catalog.sha256_file = orig_sha

            self.assertEqual(sha_calls, 1, "rebuild_catalog_if_needed must hash language_server only once")
            cat2 = json.loads(out_json.read_text(encoding="utf-8"))
            self.assertNotEqual(cat2["sourceSha256"], cat1["sourceSha256"])

    def test_empty_or_invalid_binary_raises_runtime_error_safely(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            empty_bin = Path(tmp) / "empty_ls"
            empty_bin.write_bytes(b"")
            with self.assertRaises(RuntimeError):
                build_icon_catalog.open_embedded_web_zip(empty_bin)

            junk_bin = Path(tmp) / "junk_ls"
            junk_bin.write_bytes(b"NOT_A_ZIP_ARCHIVE" * 10)
            with self.assertRaises(RuntimeError):
                build_icon_catalog.open_embedded_web_zip(junk_bin)

    def test_dollar_minified_vars_and_zip_comment_with_false_eocd(self) -> None:
        # Minified identifiers like `$` and `$$` must match without relying on `\b`
        js = (
            'var $=memo(()=>createElement("svg",{viewBox:"0 0 24 24"},createElement("path",{d:"M1 1"})));'
            'var $$=memo(()=>createElement("svg",{viewBox:"0 0 24 24"},createElement("path",{d:"M2 2"})));'
            'const Reg={FolderIcon:$,RocketLaunchIcon:$$};'
        )
        icons = build_icon_catalog.extract_material_symbols(js)
        by_id = {ic["id"]: ic for ic in icons}
        self.assertEqual(set(by_id.keys()), {"mat:FolderIcon", "mat:RocketLaunchIcon"})
        self.assertEqual(by_id["mat:FolderIcon"]["d"], "M1 1")
        self.assertEqual(by_id["mat:RocketLaunchIcon"]["d"], "M2 2")

        # Embedded ZIP with archive comment + trailing bogus EOCD signature
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "ls_with_comment"
            buf = io.BytesIO()
            with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
                zf.comment = b"antigravity-web-bundle"
                zf.writestr("main.js", js)
                zf.writestr("symbols-icons/symbol-icon-theme.json", "{}")
            p.write_bytes(b"ELF_HEADER_BYTES" + buf.getvalue() + b"PK\x05\x06" + b"\x00" * 18)
            with build_icon_catalog.open_embedded_web_zip(p) as zf:
                self.assertEqual(zf.comment, b"antigravity-web-bundle")
                self.assertIn("main.js", zf.namelist())

    def test_write_catalog_atomic_unlinks_tmp_on_failure(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_path = Path(tmp) / "icons_catalog.json"
            tmp_path = out_path.with_suffix(".json.tmp")
            out_path.write_text('{"version":1,"icons":[]}', encoding="utf-8")

            with mock.patch.object(os, "replace", side_effect=OSError("simulated replace failure")):
                with self.assertRaises(OSError):
                    build_icon_catalog.write_catalog_atomic({"version": 1, "icons": [{"id": "file:go"}]}, out_path)

            self.assertFalse(tmp_path.exists(), "write_catalog_atomic must unlink .json.tmp on failure")
            self.assertEqual(json.loads(out_path.read_text(encoding="utf-8")), {"version": 1, "icons": []})


if __name__ == "__main__":
    unittest.main()
