#!/usr/bin/env python3
"""Idempotent ASAR patcher for Antigravity Better Projects.

Adds minimal loader hooks into dist/utils.js, dist/preload.js, and
dist/ipcHandlers.js inside app.asar, delegating all logic to external files
in the mod directory (main_hook.js, mod.js, mod.css, icons_catalog.json).

Preserves all unpacked entries, Chromium pickle header alignment, and SHA256
integrity metadata. Validates patched JS syntax with `node --check` before
replacing the target ASAR.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

MARKER_START = "/* AG_COLOR_MOD_START */"
MARKER_END = "/* AG_COLOR_MOD_END */"
CALL_START = "/* AG_COLOR_MOD_CALL_START */"
CALL_END = "/* AG_COLOR_MOD_CALL_END */"
CTX_START = "/* AG_COLOR_MOD_CTX_START */"
CTX_END = "/* AG_COLOR_MOD_CTX_END */"
BLOCK_SIZE = 4 * 1024 * 1024


def find_default_asar() -> Path:
    """Locate Antigravity's app.asar across Windows, macOS, and Linux."""
    candidates: list[Path] = []
    if sys.platform == "win32":
        local_app_data = os.environ.get("LOCALAPPDATA")
        if local_app_data:
            candidates.extend([
                Path(local_app_data) / "Programs" / "Antigravity" / "resources" / "app.asar",
                Path(local_app_data) / "Programs" / "antigravity" / "resources" / "app.asar",
            ])
        candidates.append(
            Path.home() / "AppData" / "Local" / "Programs" / "Antigravity" / "resources" / "app.asar"
        )
    elif sys.platform == "darwin":
        candidates.extend([
            Path("/Applications/Antigravity.app/Contents/Resources/app.asar"),
            Path.home() / "Applications" / "Antigravity.app" / "Contents" / "Resources" / "app.asar",
        ])
    else:
        candidates.extend([
            Path("/opt/Antigravity/resources/app.asar"),
            Path("/usr/lib/antigravity/resources/app.asar"),
            Path.home() / ".local" / "share" / "antigravity" / "resources" / "app.asar",
        ])

    for cand in candidates:
        if cand.exists():
            return cand
    return candidates[0]


DEFAULT_ASAR = find_default_asar()
DEFAULT_MOD_DIR = Path(__file__).resolve().parent


def _read_asar_header_from_file(f, asar_path: Path) -> tuple[dict, int]:
    header_prefix = f.read(16)
    if len(header_prefix) < 16:
        raise ValueError(f"Invalid ASAR file (too short): {asar_path}")
    p0, p1, _p2, p3 = struct.unpack("<IIII", header_prefix)
    if p0 != 4:
        raise ValueError(f"Unexpected ASAR pickle header size: {p0}")
    hdr_json_bytes = f.read(p3)
    if len(hdr_json_bytes) < p3:
        raise ValueError(f"Invalid ASAR file (truncated header): {asar_path}")
    payload_offset = 8 + p1
    header = json.loads(hdr_json_bytes.decode("utf-8"))
    return header, payload_offset


def read_asar_header(asar_path: Path) -> tuple[dict, int]:
    """Read only the ASAR JSON header and payload offset without loading the payload."""
    with asar_path.open("rb") as f:
        return _read_asar_header_from_file(f, asar_path)


def read_asar_files(
    asar_path: Path, rel_paths: tuple[str, ...] | list[str]
) -> tuple[dict, int, dict[str, bytes]]:
    """Read only specific packed files from an ASAR archive via direct seeks."""
    with asar_path.open("rb") as f:
        header, payload_offset = _read_asar_header_from_file(f, asar_path)
        result: dict[str, bytes] = {}
        for rel in rel_paths:
            node = get_node(header, rel)
            if node.get("unpacked"):
                raise ValueError(f"Expected packed ASAR entry, got unpacked: {rel}")
            off = int(node["offset"])
            size = int(node["size"])
            f.seek(payload_offset + off)
            data = f.read(size)
            if len(data) != size:
                raise ValueError(f"Truncated ASAR entry {rel}: expected {size} bytes, got {len(data)}")
            result[rel] = data
    return header, payload_offset, result


def read_asar(asar_path: Path) -> tuple[dict, int, bytes]:
    with asar_path.open("rb") as f:
        header, payload_offset = _read_asar_header_from_file(f, asar_path)
        f.seek(payload_offset)
        payload = f.read()
    return header, payload_offset, payload


def get_node(header: dict, rel_path: str) -> dict:
    node = header
    for part in rel_path.split("/"):
        node = node["files"][part]
    return node


def read_asar_file(header: dict, payload: bytes, rel_path: str) -> bytes:
    node = get_node(header, rel_path)
    if node.get("unpacked"):
        raise ValueError(f"Expected packed ASAR entry, got unpacked: {rel_path}")
    off = int(node["offset"])
    size = int(node["size"])
    return payload[off : off + size]


def compute_integrity(data: bytes) -> dict:
    full_hash = hashlib.sha256(data).hexdigest()
    n = len(data)
    if n <= BLOCK_SIZE:
        blocks = [full_hash]
    else:
        mv = memoryview(data)
        blocks = [
            hashlib.sha256(mv[i : i + BLOCK_SIZE]).hexdigest()
            for i in range(0, n, BLOCK_SIZE)
        ]
    return {
        "algorithm": "SHA256",
        "hash": full_hash,
        "blockSize": BLOCK_SIZE,
        "blocks": blocks,
    }


def _clone_header_node(obj):
    if isinstance(obj, dict):
        return {k: _clone_header_node(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_clone_header_node(x) for x in obj]
    return obj


def _plan_asar_rebuild(
    orig_header: dict,
    replacements: dict[str, bytes],
) -> tuple[bytes, list[tuple]]:
    """Build updated ASAR header bytes + coalesced write operations."""
    new_header = _clone_header_node(orig_header)
    ops: list[tuple] = []
    cursor = 0

    def walk(node: dict, prefix: str = "") -> None:
        nonlocal cursor
        files = node.get("files")
        if not isinstance(files, dict):
            return
        for name, entry in files.items():
            rel = f"{prefix}/{name}" if prefix else name
            if "files" in entry:
                walk(entry, rel)
            elif entry.get("unpacked"):
                continue
            elif "link" in entry:
                continue
            else:
                if rel in replacements:
                    data = replacements[rel]
                    size = len(data)
                    entry["size"] = size
                    entry["offset"] = str(cursor)
                    if "integrity" in entry:
                        entry["integrity"] = compute_integrity(data)
                    ops.append(("bytes", data))
                    cursor += size
                else:
                    old_off = int(entry["offset"])
                    old_size = int(entry["size"])
                    entry["offset"] = str(cursor)
                    if old_size > 0:
                        if ops and ops[-1][0] == "copy" and ops[-1][1] + ops[-1][2] == old_off:
                            ops[-1] = ("copy", ops[-1][1], ops[-1][2] + old_size)
                        else:
                            ops.append(("copy", old_off, old_size))
                    cursor += old_size

    walk(new_header)

    hdr_bytes = json.dumps(new_header, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    json_len = len(hdr_bytes)
    pad_len = (4 - (json_len % 4)) % 4
    aligned_len = json_len + pad_len

    p2 = 4 + aligned_len
    p1 = 4 + p2
    prefix = struct.pack("<IIII", 4, p1, p2, json_len)
    header_blob = prefix + hdr_bytes + (b"\x00" * pad_len if pad_len else b"")
    return header_blob, ops


def rebuild_asar(
    orig_header: dict,
    orig_payload: bytes,
    replacements: dict[str, bytes],
    out_path: Path,
) -> None:
    header_blob, ops = _plan_asar_rebuild(orig_header, replacements)
    mv = memoryview(orig_payload)
    with out_path.open("wb") as f:
        f.write(header_blob)
        for op in ops:
            if op[0] == "bytes":
                f.write(op[1])
            else:
                _, off, size = op
                f.write(mv[off : off + size])


def rebuild_asar_from_file(
    src_asar_path: Path,
    orig_header: dict,
    payload_offset: int,
    replacements: dict[str, bytes],
    out_path: Path,
) -> None:
    """Stream-rebuild an ASAR archive directly from source file using constant (~1 MB) RAM."""
    if src_asar_path.resolve() == out_path.resolve():
        raise ValueError("rebuild_asar_from_file requires out_path to differ from src_asar_path")
    header_blob, ops = _plan_asar_rebuild(orig_header, replacements)
    buf = bytearray(1024 * 1024)
    mv = memoryview(buf)
    with src_asar_path.open("rb") as src_f, out_path.open("wb") as dst_f:
        dst_f.write(header_blob)
        for op in ops:
            if op[0] == "bytes":
                dst_f.write(op[1])
            else:
                _, off, remaining = op
                src_f.seek(payload_offset + off)
                while remaining > 0:
                    chunk_len = remaining if remaining < len(buf) else len(buf)
                    nread = src_f.readinto(mv[:chunk_len])
                    if not nread:
                        raise IOError(f"Unexpected EOF while copying ASAR payload from {src_asar_path}")
                    dst_f.write(mv[:nread])
                    remaining -= nread


def build_utils_hook_block(mod_dir: Path) -> str:
    main_hook_js = json.dumps(str(mod_dir / "main_hook.js"))
    return f"""
{MARKER_START}
function __agAttachColorMod(win, hubContents) {{
    try {{
        const __mod = require({main_hook_js});
        __mod?.attach?.(win, hubContents, require('electron'));
    }} catch (err) {{
        console.warn('[AgBetterProjects] Failed to load main_hook.js:', err?.message || err);
    }}
}}
{MARKER_END}
"""


def build_preload_hook_block() -> str:
    return f"""
{MARKER_START}
try {{
    const __agElectron = require('electron');
    __agElectron.contextBridge.exposeInMainWorld('__agColorMod', {{
        // V2 unified styles API (chats + projects, custom hex colors, icons, emoji, custom uploads, badges, aliases)
        loadState: () => __agElectron.ipcRenderer.invoke('ag-color-mod:load-state'),
        saveState: (state) => __agElectron.ipcRenderer.invoke('ag-color-mod:save-state', state),
        getCatalog: () => __agElectron.ipcRenderer.invoke('ag-color-mod:get-catalog'),
        listCustomIcons: () => __agElectron.ipcRenderer.invoke('ag-color-mod:list-custom-icons'),
        pickCustomIcon: () => __agElectron.ipcRenderer.invoke('ag-color-mod:pick-custom-icon'),
        importCustomIcon: (payload) => __agElectron.ipcRenderer.invoke('ag-color-mod:import-custom-icon', payload),
        deleteCustomIcon: (iconId) => __agElectron.ipcRenderer.invoke('ag-color-mod:delete-custom-icon', iconId),
        detectProjectIcon: (payload) => __agElectron.ipcRenderer.invoke('ag-color-mod:detect-project-icon', payload),
        pickProjectFolder: () => __agElectron.ipcRenderer.invoke('ag-color-mod:pick-project-folder'),
        onStateChanged: (callback) => {{
            const handler = (_event, state) => {{
                try {{ callback(state); }} catch {{}}
            }};
            __agElectron.ipcRenderer.on('ag-color-mod:state-changed', handler);
            return () => {{
                __agElectron.ipcRenderer.removeListener('ag-color-mod:state-changed', handler);
            }};
        }},
        onOpenPicker: (callback) => {{
            const handler = (_event, payload) => {{
                try {{ callback(payload); }} catch {{}}
            }};
            __agElectron.ipcRenderer.on('ag-color-mod:open-picker', handler);
            return () => {{
                __agElectron.ipcRenderer.removeListener('ag-color-mod:open-picker', handler);
            }};
        }},
        setCtxTarget: (target) => __agElectron.ipcRenderer.send('ag-color-mod:set-ctx-target', target),
        // Legacy V1 compatibility aliases
        load: () => __agElectron.ipcRenderer.invoke('ag-color-mod:load'),
        save: (colors) => __agElectron.ipcRenderer.invoke('ag-color-mod:save', colors),
        onChanged: (callback) => {{
            const handler = (_event, colors) => {{
                try {{ callback(colors); }} catch {{}}
            }};
            __agElectron.ipcRenderer.on('ag-color-mod:changed', handler);
            return () => {{
                __agElectron.ipcRenderer.removeListener('ag-color-mod:changed', handler);
            }};
        }},
    }});

    const __agResolveCtxTarget = (e) => {{
        try {{
            const raw = e?.target;
            const el = raw instanceof Element ? raw : raw?.parentElement;
            if (!el) return null;

            const chatRow = el.closest?.('[data-cascade-id]');
            if (chatRow) {{
                const id = chatRow.getAttribute('data-cascade-id');
                if (id) {{
                    const link = chatRow.querySelector('a[aria-label]');
                    const titleSpan = chatRow.querySelector('.truncate:not(.ag-bp-alias):not(.ag-bp-badge)');
                    const label = (link?.getAttribute('aria-label') || titleSpan?.textContent || '').trim().slice(0, 120);
                    return {{ kind: 'chat', id, label, x: e?.clientX || 0, y: e?.clientY || 0 }};
                }}
            }}

            const projContainer = el.closest?.('[data-testid="project-header-container"]')
                || el.closest?.('[data-testid="project-header"]')?.closest?.('[data-testid="project-header-container"]')
                || el.closest?.('[data-testid="project-header"]');
            if (projContainer) {{
                const headerBtn = projContainer.matches?.('[data-testid="project-header"]')
                    ? projContainer
                    : projContainer.querySelector?.('[data-testid="project-header"]');
                const label = (
                    headerBtn?.getAttribute('data-project-label')
                    || headerBtn?.querySelector?.('.truncate:not(.ag-bp-alias):not(.ag-bp-badge)')?.textContent
                    || headerBtn?.querySelector?.('.truncate')?.textContent
                    || ''
                ).trim();
                let projectId = null;
                const addLink = projContainer.querySelector?.('[data-testid="project-header-actions"] a[href*="project="]')
                    || projContainer.querySelector?.('a[href*="project="]');
                if (addLink) {{
                    try {{
                        const href = addLink.getAttribute('href') || '';
                        const hashIdx = href.indexOf('#');
                        const queryPart = hashIdx === -1 ? href : href.slice(0, hashIdx);
                        if (queryPart.includes('?')) {{
                            const pm = /[?&]project=([^&]+)/.exec(queryPart);
                            if (pm) {{
                                const rawPid = pm[1];
                                projectId = rawPid.includes('%') || rawPid.includes('+')
                                    ? decodeURIComponent(rawPid.replace(/\\+/g, ' '))
                                    : rawPid;
                            }}
                        }}
                    }} catch {{}}
                }}
                if (!projectId) {{
                    const dropHolder = projContainer.closest?.('[data-sidebar-section-drop-id]');
                    const dropId = dropHolder?.getAttribute('data-sidebar-section-drop-id');
                    if (dropId && dropId !== 'all' && dropId !== 'outside-of-project' && !dropId.startsWith('convgroup:')) {{
                        projectId = dropId;
                    }}
                }}
                const id = projectId ? ('id:' + projectId) : (label ? ('label:' + label) : null);
                if (id) {{
                    return {{ kind: 'project', id, label, x: e?.clientX || 0, y: e?.clientY || 0 }};
                }}
            }}
        }} catch {{}}
        return null;
    }};

    let __agHasCtxTarget = false;
    const __agSendCtxTarget = (e) => {{
        try {{
            const target = __agResolveCtxTarget(e);
            __agHasCtxTarget = Boolean(target);
            __agElectron.ipcRenderer.send('ag-color-mod:set-ctx-target', target);
        }} catch {{}}
    }};

    const __agAttachCtxCapture = () => {{
        try {{
            document.addEventListener('contextmenu', __agSendCtxTarget, true);
            document.addEventListener('pointerdown', (e) => {{
                if (!e) return;
                if (e.button === 2) {{
                    __agSendCtxTarget(e);
                }} else if (e.button === 0 && __agHasCtxTarget) {{
                    const raw = e.target;
                    const el = raw instanceof Element ? raw : raw?.parentElement;
                    if (!el?.closest?.('[data-testid="conversation-kebab"], [data-testid="project-header-actions"]')) {{
                        __agHasCtxTarget = false;
                        __agElectron.ipcRenderer.send('ag-color-mod:set-ctx-target', null);
                    }}
                }}
            }}, true);
        }} catch {{}}
    }};

    if (typeof document !== 'undefined') {{
        __agAttachCtxCapture();
    }} else if (typeof window !== 'undefined') {{
        window.addEventListener('DOMContentLoaded', __agAttachCtxCapture, {{ once: true }});
    }}
}} catch {{}}
{MARKER_END}
"""


def strip_block(text: str, start_marker: str, end_marker: str) -> str:
    pattern = re.compile(
        r"\r?\n?[ \t]*" + re.escape(start_marker) + r".*?" + re.escape(end_marker) + r"\r?\n?",
        re.DOTALL,
    )
    return pattern.sub("\n", text)


def patch_utils_js(text: str, mod_dir: Path) -> str:
    clean = strip_block(text, CALL_START, CALL_END)
    clean = strip_block(clean, MARKER_START, MARKER_END)

    call_snippet = (
        f"    {CALL_START}\n"
        f"    try {{ __agAttachColorMod(win, hubContents); }} catch {{}}\n"
        f"    {CALL_END}\n"
    )

    anchor_patterns = [
        r"([ \t]*void loadHubWindowUrl\(win,\s*url[^\n]*;\r?\n)",
        r"([ \t]*\(0,\s*previewViewers_1\.registerPreviewViewer\)\(hubContents\);\r?\n)",
        r"([ \t]*hubContents\.on\(['\"]did-finish-load['\"][^\n]*;\r?\n)",
    ]
    replaced = False
    for pat in anchor_patterns:
        m = re.search(pat, clean)
        if m:
            clean = clean[: m.start()] + call_snippet + clean[m.start() :]
            replaced = True
            break
    if not replaced:
        raise RuntimeError(
            "Could not find Hub window anchor in dist/utils.js. "
            "Antigravity internals may have changed."
        )

    clean = clean.rstrip() + "\n" + build_utils_hook_block(mod_dir)
    return clean


def patch_preload_js(text: str) -> str:
    clean = strip_block(text, MARKER_START, MARKER_END)
    return clean.rstrip() + "\n" + build_preload_hook_block()


def patch_ipc_handlers_js(text: str) -> str:
    clean = strip_block(text, CTX_START, CTX_END)

    ctx_snippet = (
        f"            {CTX_START}\n"
        f"            try {{\n"
        f"                global.__agColorMod?.augmentContextMenu?.(event?.sender, items, template, () => {{\n"
        f"                    if (!settled) {{\n"
        f"                        settled = true;\n"
        f"                        activeContextMenu = null;\n"
        f"                        activeContextMenuOwner = undefined;\n"
        f"                        resolve(null);\n"
        f"                    }}\n"
        f"                }});\n"
        f"            }} catch {{}}\n"
        f"            {CTX_END}\n"
    )

    anchor_re = re.compile(
        r"([ \t]*const menu = electron_1\.Menu\.buildFromTemplate\(template\);\r?\n)"
    )
    m = anchor_re.search(clean)
    if not m:
        raise RuntimeError(
            "Could not find Menu.buildFromTemplate(template) anchor in dist/ipcHandlers.js."
        )
    return clean[: m.start()] + ctx_snippet + clean[m.start() :]


def verify_js_files_syntax(files: dict[str, str]) -> None:
    """Validate JS syntax for one or more files in parallel using `node --check`."""
    node = shutil.which("node")
    if not node or not files:
        return
    tmp_entries: list[tuple[str, Path]] = []
    procs: list[tuple[str, subprocess.Popen]] = []
    try:
        for name, code in files.items():
            with tempfile.NamedTemporaryFile(
                mode="w", suffix=f"_{Path(name).name}", encoding="utf-8", delete=False
            ) as tf:
                tf.write(code)
                tmp_js = Path(tf.name)
            tmp_entries.append((name, tmp_js))
            procs.append(
                (
                    name,
                    subprocess.Popen(
                        [node, "--check", str(tmp_js)],
                        stdout=subprocess.PIPE,
                        stderr=subprocess.PIPE,
                        text=True,
                    ),
                )
            )
        for name, proc in procs:
            try:
                stdout, stderr = proc.communicate(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.communicate()
                raise RuntimeError(f"node --check timed out for {name}")
            if proc.returncode != 0:
                raise RuntimeError(
                    f"node --check failed for {name}:\n{stderr or stdout}"
                )
    finally:
        for _name, proc in procs:
            if proc.poll() is None:
                proc.kill()
                try:
                    proc.communicate(timeout=2)
                except Exception:
                    pass
        for _name, tmp_js in tmp_entries:
            tmp_js.unlink(missing_ok=True)


def verify_js_syntax(name: str, code: str) -> None:
    verify_js_files_syntax({name: code})


TARGET_JS_FILES = ("dist/utils.js", "dist/preload.js", "dist/ipcHandlers.js")


def check_status(asar_path: Path) -> tuple[bool, bool, bool]:
    _header, _off, files = read_asar_files(asar_path, TARGET_JS_FILES)
    utils_js = files["dist/utils.js"].decode("utf-8", errors="replace")
    preload_js = files["dist/preload.js"].decode("utf-8", errors="replace")
    ipc_js = files["dist/ipcHandlers.js"].decode("utf-8", errors="replace")
    return (
        (MARKER_START in utils_js and CALL_START in utils_js),
        (
            MARKER_START in preload_js
            and "ag-color-mod:load-state" in preload_js
            and "ag-color-mod:set-ctx-target" in preload_js
            and "ag-color-mod:detect-project-icon" in preload_js
        ),
        (CTX_START in ipc_js),
    )


def do_patch(asar_path: Path, mod_dir: Path) -> None:
    if not asar_path.exists():
        raise FileNotFoundError(f"app.asar not found: {asar_path}")

    header, payload_offset, orig_files = read_asar_files(asar_path, TARGET_JS_FILES)
    orig_utils = orig_files["dist/utils.js"].decode("utf-8")
    orig_preload = orig_files["dist/preload.js"].decode("utf-8")
    orig_ipc = orig_files["dist/ipcHandlers.js"].decode("utf-8")

    already_patched = (
        MARKER_START in orig_utils
        or MARKER_START in orig_preload
        or CTX_START in orig_ipc
    )
    bak_path = asar_path.with_suffix(".asar.bak")

    if not already_patched:
        tmp_bak = bak_path.with_name(bak_path.name + ".tmp")
        try:
            shutil.copy2(asar_path, tmp_bak)
            os.replace(tmp_bak, bak_path)
        except Exception:
            tmp_bak.unlink(missing_ok=True)
            raise
        print(f"[OK] Saved clean backup: {bak_path}")
    elif not bak_path.exists():
        print("[WARN] app.asar already patched and no .bak found; updating patch in-place.")

    new_utils = patch_utils_js(orig_utils, mod_dir)
    new_preload = patch_preload_js(orig_preload)
    new_ipc = patch_ipc_handlers_js(orig_ipc)

    verify_js_files_syntax(
        {
            "dist/utils.js": new_utils,
            "dist/preload.js": new_preload,
            "dist/ipcHandlers.js": new_ipc,
        }
    )
    print("[OK] Patched JS syntax verified with node --check")

    tmp_asar = asar_path.with_suffix(".asar.tmp")
    try:
        rebuild_asar_from_file(
            asar_path,
            header,
            payload_offset,
            {
                "dist/utils.js": new_utils.encode("utf-8"),
                "dist/preload.js": new_preload.encode("utf-8"),
                "dist/ipcHandlers.js": new_ipc.encode("utf-8"),
            },
            tmp_asar,
        )

        u_ok, p_ok, i_ok = check_status(tmp_asar)
        if not (u_ok and p_ok and i_ok):
            raise RuntimeError(f"Sanity check failed on rebuilt ASAR: {(u_ok, p_ok, i_ok)}")

        os.replace(tmp_asar, asar_path)
    except Exception:
        tmp_asar.unlink(missing_ok=True)
        raise
    print(f"[OK] Patched successfully: {asar_path}")


def do_unpatch(asar_path: Path) -> None:
    bak_path = asar_path.with_suffix(".asar.bak")
    if bak_path.exists():
        tmp_asar = asar_path.with_suffix(".asar.tmp")
        try:
            shutil.copy2(bak_path, tmp_asar)
            os.replace(tmp_asar, asar_path)
        except Exception:
            tmp_asar.unlink(missing_ok=True)
            raise
        print(f"[OK] Restored original app.asar from {bak_path}")
        return

    header, payload_offset, orig_files = read_asar_files(asar_path, TARGET_JS_FILES)
    orig_utils = orig_files["dist/utils.js"].decode("utf-8")
    orig_preload = orig_files["dist/preload.js"].decode("utf-8")
    orig_ipc = orig_files["dist/ipcHandlers.js"].decode("utf-8")
    if (
        MARKER_START not in orig_utils
        and MARKER_START not in orig_preload
        and CTX_START not in orig_ipc
    ):
        print("[OK] app.asar is already clean.")
        return

    clean_utils = strip_block(strip_block(orig_utils, CALL_START, CALL_END), MARKER_START, MARKER_END)
    clean_preload = strip_block(orig_preload, MARKER_START, MARKER_END)
    clean_ipc = strip_block(orig_ipc, CTX_START, CTX_END)
    verify_js_files_syntax(
        {
            "dist/utils.js": clean_utils,
            "dist/preload.js": clean_preload,
            "dist/ipcHandlers.js": clean_ipc,
        }
    )

    tmp_asar = asar_path.with_suffix(".asar.tmp")
    try:
        rebuild_asar_from_file(
            asar_path,
            header,
            payload_offset,
            {
                "dist/utils.js": clean_utils.encode("utf-8"),
                "dist/preload.js": clean_preload.encode("utf-8"),
                "dist/ipcHandlers.js": clean_ipc.encode("utf-8"),
            },
            tmp_asar,
        )
        os.replace(tmp_asar, asar_path)
    except Exception:
        tmp_asar.unlink(missing_ok=True)
        raise
    print(f"[OK] Stripped patch markers from {asar_path}")


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def do_doctor(asar_path: Path, mod_dir: Path) -> int:
    """Print diagnostic report covering ASAR patch state, backup, styles, and icon catalog."""
    errors: list[str] = []
    warnings: list[str] = []

    print("=== Antigravity Better Projects Doctor ===")
    print(f"Platform   : {sys.platform}")
    print(f"Python     : {sys.version.split()[0]}")
    node_bin = shutil.which("node")
    if node_bin:
        try:
            nv = subprocess.run([node_bin, "--version"], capture_output=True, text=True, timeout=5)
            node_info = (nv.stdout or nv.stderr).strip() or node_bin
        except Exception:
            node_info = node_bin
        print(f"Node       : {node_info}")
    else:
        print("Node       : [WARN] NOT FOUND (syntax verification skipped during patch)")
        warnings.append("node not found on PATH")

    print(f"Mod dir    : {mod_dir}")
    required_files = ("main_hook.js", "mod.js", "mod.css")
    optional_files = ("repatch_after_update.py", "tools/build_icon_catalog.py")
    for rel in required_files:
        p = mod_dir / rel
        if p.exists():
            print(f"  [OK] {rel} ({p.stat().st_size:,} bytes)")
        else:
            print(f"  [ERR] Missing required mod file: {rel}")
            errors.append(f"Missing required mod file: {rel}")
    for rel in optional_files:
        p = mod_dir / rel
        status_tag = "OK" if p.exists() else "WARN"
        print(f"  [{status_tag}] {rel}" + ("" if p.exists() else " (missing)"))
        if not p.exists():
            warnings.append(f"Missing optional helper: {rel}")

    print(f"ASAR path  : {asar_path}")
    if not asar_path.exists():
        print("  [ERR] app.asar not found")
        errors.append(f"app.asar not found: {asar_path}")
    else:
        asar_size = asar_path.stat().st_size
        asar_sha = _sha256_file(asar_path)
        print(f"  Size     : {asar_size:,} bytes")
        print(f"  SHA256   : {asar_sha[:16]}...")
        try:
            u_ok, p_ok, i_ok = check_status(asar_path)
            if u_ok and p_ok and i_ok:
                print("  Patch    : [OK] PATCHED (utils=True, preload=True, ipc=True)")
            else:
                print(f"  Patch    : [WARN] UNPATCHED / OUTDATED (utils={u_ok}, preload={p_ok}, ipc={i_ok})")
                warnings.append("app.asar is not patched with the latest hooks")
        except Exception as exc:
            print(f"  Patch    : [ERR] Failed to inspect app.asar: {exc}")
            errors.append(f"Failed to inspect app.asar: {exc}")

    bak_path = asar_path.with_suffix(".asar.bak")
    if bak_path.exists():
        print(f"Backup     : [OK] {bak_path} ({bak_path.stat().st_size:,} bytes)")
    else:
        print(f"Backup     : [WARN] Not found ({bak_path})")
        warnings.append("No app.asar.bak backup found")

    styles_path = mod_dir / "styles.json"
    legacy_path = mod_dir / "colors.json"
    styles_data = None
    if styles_path.exists():
        try:
            styles_data = json.loads(styles_path.read_text(encoding="utf-8"))
            if not isinstance(styles_data, dict):
                raise ValueError("styles.json root must be a JSON object")
            version = styles_data.get("version")
            if version == 2:
                for key in ("chats", "projects", "settings"):
                    if key in styles_data and not isinstance(styles_data[key], dict):
                        raise ValueError(f"styles.json field '{key}' must be a JSON object")
            chats_n = len(styles_data.get("chats") or {}) if isinstance(styles_data.get("chats"), dict) else 0
            projs_n = len(styles_data.get("projects") or {}) if isinstance(styles_data.get("projects"), dict) else 0
            guides_on = (
                styles_data.get("settings", {}).get("projectGuides", True)
                if isinstance(styles_data.get("settings"), dict)
                else True
            )
            print(
                f"styles.json: [OK] valid (v{version}, chats={chats_n}, projects={projs_n}, "
                f"projectGuides={bool(guides_on)})"
            )
        except Exception as exc:
            styles_data = None
            print(f"styles.json: [ERR] invalid JSON/schema: {exc}")
            errors.append(f"Invalid styles.json: {exc}")
    elif legacy_path.exists():
        print(f"styles.json: [OK] not created yet (legacy colors.json present, will auto-migrate)")
    else:
        print("styles.json: [OK] not created yet (defaults will be used)")

    custom_dir = mod_dir / "custom_icons"
    existing_custom_names: set[str] = set()
    if custom_dir.exists() and custom_dir.is_dir():
        custom_files = [
            p for p in custom_dir.iterdir()
            if p.is_file() and p.suffix.lower() in (".svg", ".png", ".webp", ".ico")
        ]
        existing_custom_names = {p.name for p in custom_files}
        total_kb = sum(p.stat().st_size for p in custom_files) / 1024.0
        print(f"custom_icons: [OK] {len(custom_files)} file(s) ({total_kb:.1f} KB)")
    else:
        print("custom_icons: [OK] none uploaded yet")

    if isinstance(styles_data, dict):
        missing_custom: set[str] = set()
        for bucket_name in ("chats", "projects"):
            bucket = styles_data.get(bucket_name)
            if not isinstance(bucket, dict):
                continue
            for entry in bucket.values():
                if isinstance(entry, dict):
                    ic = entry.get("icon")
                    if isinstance(ic, str) and ic.startswith("custom:"):
                        fname = ic[7:]
                        if fname not in existing_custom_names:
                            missing_custom.add(fname)
        if missing_custom:
            print(f"  [WARN] styles.json references missing custom icon(s): {', '.join(sorted(missing_custom))}")
            warnings.append(f"Missing custom icon files: {', '.join(sorted(missing_custom))}")

    catalog_path = mod_dir / "icons_catalog.json"
    if not catalog_path.exists():
        print(f"Catalog    : [ERR] icons_catalog.json missing ({catalog_path})")
        errors.append("icons_catalog.json is missing")
    else:
        try:
            cat_data = json.loads(catalog_path.read_text(encoding="utf-8"))
            if not isinstance(cat_data, dict) or not isinstance(cat_data.get("icons"), list):
                raise ValueError("icons_catalog.json missing 'icons' array")
            n_icons = len(cat_data["icons"])
            n_cats = len(cat_data.get("categories") or [])
            src_sha = cat_data.get("sourceSha256")
            sha_note = f", sourceSha={src_sha[:12]}..." if isinstance(src_sha, str) and src_sha else ""
            if n_icons == 0:
                print(f"Catalog    : [WARN] empty catalog (0 icons{sha_note})")
                warnings.append("icons_catalog.json contains 0 icons")
            else:
                print(f"Catalog    : [OK] valid ({n_icons} icons, {n_cats} categories{sha_note})")
        except Exception as exc:
            print(f"Catalog    : [ERR] invalid icons_catalog.json: {exc}")
            errors.append(f"Invalid icons_catalog.json: {exc}")

    ls_name = "language_server.exe" if sys.platform == "win32" else "language_server"
    ls_path = asar_path.parent / "bin" / ls_name
    if ls_path.exists():
        print(f"LangServer : [OK] {ls_path}")
    else:
        print(f"LangServer : [WARN] Not found next to ASAR ({ls_path})")
        warnings.append(f"language_server not found next to ASAR ({ls_path})")

    print(f"Summary    : {len(errors)} error(s), {len(warnings)} warning(s)")
    return 1 if errors else 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Antigravity Better Projects ASAR patcher")
    parser.add_argument(
        "--action",
        choices=("patch", "unpatch", "status", "doctor"),
        required=True,
    )
    parser.add_argument("--asar", type=Path, default=DEFAULT_ASAR)
    parser.add_argument("--mod-dir", type=Path, default=DEFAULT_MOD_DIR)
    args = parser.parse_args()

    try:
        if args.action == "status":
            u_ok, p_ok, i_ok = check_status(args.asar)
            if u_ok and p_ok and i_ok:
                print("PATCHED")
                return 0
            print(f"UNPATCHED (utils={u_ok}, preload={p_ok}, ipc={i_ok})")
            return 2
        elif args.action == "doctor":
            return do_doctor(args.asar, args.mod_dir.resolve())
        elif args.action == "patch":
            do_patch(args.asar, args.mod_dir.resolve())
            return 0
        elif args.action == "unpatch":
            do_unpatch(args.asar)
            return 0
    except PermissionError as exc:
        print(
            f"[ERROR] File locked (close Antigravity first): {exc}",
            file=sys.stderr,
        )
        return 3
    except Exception as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
