# Antigravity Better Projects

**Arbitrary color palette & 585 categorized searchable icons for both Project Folders and Sidebar Chats in Google Antigravity.**

*Read in other languages: [Русский](README.ru.md)*

A fork of `antigravity-color-labels` expanded to customize both **project folders** and **conversations** in Antigravity's sidebar.

<p align="center">
  <img src="docs/preview-palette.png" alt="Antigravity Better Projects — Arbitrary Color Palette &amp; Fill Styles" width="708" />
  <br />
  <sub><em>Interactive 2D color palette, HEX input, 4 fill modes (Soft, Classic, Vivid, Icon Only), and customized sidebar projects</em></sub>
</p>

<p align="center">
  <img src="docs/preview-icons.png" alt="Antigravity Better Projects — 585 Categorized Searchable Icons" width="848" />
  <br />
  <sub><em>585 built-in Antigravity icons across 7 categories with instant EN / RU search</em></sub>
</p>

## Features

- **Project Folders & Chats**: Customize colors and icons for both project folders (`Projects`) and individual conversations (with automatic project icon/color sync in `Pinned Conversations` subtitles).
- **Arbitrary Color Palette Picker**:
  - Interactive 2D Saturation/Value canvas + 360° Hue spectrum slider, direct `#HEX` input, native system color picker / eyedropper, quick presets, and recent colors history.
  - 4 fill styles: **Soft**, **Classic** (muted Photoshop-style dark & light theme fills with automatic contrast-aware text), **Vivid**, and **Icon Only** (accent stripe + icon tint without full row fill).
- **All 585 Built-in Antigravity Icons with Categories & Search**:
  - **Folders** (41), **Project Folders** (45), **Languages** (113), **Frameworks & Tools** (99), **Dev & AI** (87), **Chats & Work** (86), and **Media & UI** (114), plus **Recent**.
  - Instant bilingual (English / Russian) keyword search with live per-category counts.
- **Native Right-Click Menu + `⋮` Dropdown**:
  - Adds a single concise **Appearance ▸** submenu (with **Palette…**, **Icon…**, quick HiDPI color swatches, and conditional reset actions) to both project and conversation menus.
  - Injects quick swatches, a palette button, and an icon picker button into both project and chat `⋮` dropdowns.
- **Persistent & Synced Storage**: Saves to `styles.json` (with automatic migration from legacy `colors.json`) and stays synced across windows.
- **Safe Reversible Patcher + Auto-Repatch**: Zero-dependency Python ASAR patcher (`asar_patch.py`), `node --check` validation, `app.asar.bak` backup, and post-update `repatch_after_update.py`.

## Installation

### Windows

```powershell
powershell -ExecutionPolicy Bypass -File .\patch.ps1 -ForceClose
```

Or double-click **`Install.cmd`**.

### macOS / Linux

Close Antigravity first, then run:

```bash
python3 asar_patch.py --action patch
```

## Rebuilding the Icon Catalog

After future Antigravity updates that add new built-in icons, regenerate `icons_catalog.json`:

```bash
python tools/build_icon_catalog.py
```

## Uninstall / Rollback

Double-click **`Uninstall.cmd`** or run:

```powershell
powershell -ExecutionPolicy Bypass -File .\unpatch.ps1 -ForceClose
```

## License

[MIT](LICENSE)

---

<p align="center">
  If you enjoy using <strong>Antigravity Better Projects</strong>, consider supporting the project:<br /><br />
  <a href="https://ko-fi.com/vadson"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Support me on Ko-fi" height="54" /></a>
  &nbsp;&nbsp;
  <a href="https://buymeacoffee.com/vadson"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="54" /></a>
</p>
