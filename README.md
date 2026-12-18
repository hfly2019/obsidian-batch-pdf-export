# Batch PDF Export for Obsidian

**English** | [简体中文](README_CN.md)

[![GitHub release](https://img.shields.io/github/v/release/hfly2019/obsidian-batch-pdf-export?style=flat-square)](https://github.com/hfly2019/obsidian-batch-pdf-export/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Obsidian Min Version](https://img.shields.io/badge/Obsidian-1.5.0%2B-purple.svg?style=flat-square)](https://obsidian.md)

**Batch PDF Export** is a silent, zero-popup batch PDF exporter for Obsidian Desktop. It drives Obsidian's built-in **Export to PDF** core engine directly, guaranteeing 100% identical layout and styling to manual single-note exports — including custom themes, syntax highlighting, MathJax equations, Mermaid diagrams, and Callouts.

---

## ✨ Features

- 🎯 **100% Native Obsidian PDF Fidelity**: Directly drives Obsidian's official PDF rendering & Electron IPC pipeline — no third-party HTML/CSS re-implementation drift.
- ⚡ **Silent Zero-Popup Batch Queue**: Export dozens or hundreds of Markdown notes sequentially in the background without clicking through repetitive OS "Save" dialogs.
- 📁 **One-Click Folder & Multi-Select Export**:
  - Right-click any folder in the File Explorer to export all Markdown notes inside (with optional recursive subfolder traversal).
  - Multi-select any mix of `.md` notes and folders (`Cmd / Ctrl + Click` or `Shift + Click`), then export via the right-click menu or Command Palette.
  - Quick single-note export from the context menu or Command Palette (`Export active note to PDF`).
- 📂 **Three Flexible Output Strategies**:
  1. **Same Directory (`same-dir`)**: Save `note.pdf` right next to `note.md` (default).
  2. **Fixed Directory (`custom-dir`)**: Export into a configured folder, optionally mirroring the Vault's relative folder hierarchy (`preserveStructure`) or flattening with automatic filename collision disambiguation (`_1`, `_2`, ...).
  3. **Ask Each Time (`ask-each-time`)**: Prompt once via the native OS directory picker before starting the batch.
- 🛡️ **Reliable & Cancellable Execution**:
  - Live progress bar (`[████░░░░░░] 40%`), elapsed time, accurate ETA (excluding skipped files), and an interactive **Cancel** button that interrupts delays immediately.
  - Per-file timeout guard (`exportTimeoutSec`, default 30s) so a hung render never stalls the queue.
  - Magic-byte `%PDF-` validation and overwrite freshness verification so silent failures never count as false positives.
  - Incremental export (`skipExisting`) automatically skips existing valid PDFs while re-exporting empty or corrupted files.

---

## 🚀 Installation

### Option 1: Via BRAT (Recommended)
1. Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) community plugin in Obsidian.
2. Open BRAT settings → **Add Beta plugin**.
3. Enter `https://github.com/hfly2019/obsidian-batch-pdf-export` and click **Add Plugin**.
4. Enable **Batch PDF Export** in **Settings → Community plugins**.

### Option 2: Manual Installation from GitHub Releases
1. Download `main.js` and `manifest.json` (or `batch-pdf-export-1.3.0.zip`) from the [Latest Release](https://github.com/hfly2019/obsidian-batch-pdf-export/releases/latest).
2. Place the files inside `<your-vault>/.obsidian/plugins/batch-pdf-export/`.
3. Reload Obsidian and enable **Batch PDF Export** in **Settings → Community plugins**.

---

## 📖 Usage

1. **Export an Entire Folder**: Right-click any folder in the File Explorer and click **`📁 批量导出此文件夹内所有笔记为 PDF (X 篇)`**.
2. **Multi-Select Batch Export**: Select multiple `.md` notes or folders in the File Explorer (`Cmd/Ctrl` or `Shift`), right-click and choose **`📄 批量导出选中的 X 篇笔记为 PDF`**, or run **`批量导出选中的文件/文件夹为 PDF`** from the Command Palette (`Cmd/Ctrl + P`).
3. **Single Note Export**: Right-click any `.md` file and select **`📄 导出为 PDF (原生批量增强)`**, or run **`导出当前活动笔记为 PDF`** from the Command Palette.

> **Prerequisite**: Ensure Obsidian's built-in core plugin **Export PDF** is enabled.

---

## ⚙️ Settings Overview

| Setting | Description | Default |
| --- | --- | :---: |
| **Export Path Mode** | `same-dir` (alongside `.md`), `custom-dir` (fixed folder), or `ask-each-time` | `same-dir` |
| **Custom Export Path** | Absolute destination folder used in `custom-dir` mode (with Browse button) | Empty |
| **Preserve Folder Structure** | Mirror relative Vault subfolders when exporting to an external directory | On |
| **Skip Existing PDFs** | Incremental export: skip valid existing `%PDF-` files at target path | Off |
| **Page Size** | `A4`, `A3`, `Letter`, `Legal`, `Tabloid` | `A4` |
| **Landscape** | Export pages in landscape orientation | Off |
| **Margins** | `Default` (`0`), `None` (`1`), `Minimal` (`2`) | `Default` |
| **Downscale Percent** | Content rendering scale (`10%` – `100%`) | `100%` |
| **Include File Name** | Render note title (`H1`) at the top of the first page | Off |
| **Include Subfolders** | Recursively include Markdown notes inside nested subfolders | On |
| **Queue Delay (ms)** | Safety cooldown between consecutive exports (`100` – `3000` ms) | `500ms` |
| **Per-File Timeout (s)** | Maximum wait per note before marking failed and continuing (`10` – `120` s) | `30s` |
| **Live Progress Notice** | Persistent progress bar with elapsed time, ETA, and Cancel button | On |
| **Open Folder After Export** | Automatically reveal destination folder in Finder / Explorer on completion | Off |

---

## 🛠️ Development & Verification

```bash
npm install
npm run typecheck
npm run build
npm test
```

## 📋 Limitations

- **Desktop Only**: Requires Obsidian Desktop (macOS / Windows / Linux) because it drives Electron's native PDF export pipeline.

## 📄 License

[MIT License](LICENSE) © 2026 [hfly2019](https://github.com/hfly2019)
