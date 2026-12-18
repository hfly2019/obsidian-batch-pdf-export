# Changelog

## [1.3.0] - 2026-12-17

### Fixed
- **Obsidian 1.7.2+ Deferred View Compatibility**: `findPrintableMarkdownLeaf` now checks the active markdown leaf and scans all loaded markdown leaves for a real `printToPdf` method instead of blindly picking the first leaf (which may be a `DeferredView`).
- **Native Export Modal Hook Validation**: `Modal.prototype.open` interception now captures only modal instances implementing `printToPdf` and delegates unrelated modals back to the original `open`, preventing false class caching.
- **Minimal Margin Preset**: Fixed `"2"` (Minimal) margins previously being overridden to `{ top: 0, left: 0, bottom: 0, right: 0 }` (identical to None); it now emits `{ marginType: "minimum", top: 0.2, left: 0.2, bottom: 0.2, right: 0.2 }`.
- **Overwrite Verification & PDF Magic-Byte Check**: Added `isValidPdfFile` (`%PDF-` header check) and `verifyExportedPdf` (compares pre-export `mtimeMs`/`size` snapshot) so silent failures during overwrite exports no longer report false positives, and corrupted non-PDF files are re-exported instead of skipped.
- **File Explorer Multi-Selection (Obsidian 1.5+)**: Added support for `view.tree.selectedDoms` in `extractSelectedPathsFromExplorerView` so the Command Palette batch command and right-click multi-selection menu work accurately, filtering out non-Markdown items and showing exact note counts.
- **macOS Case-Insensitive Path Disambiguation & Error Isolation**: Extended `disambiguatePdfPath` case-insensitive deduplication to macOS (`Platform.isWin || Platform.isMacOS`), added `~` home-directory expansion and non-directory guards for `customExportPath`, moved per-file directory creation inside the per-file error boundary, validated non-empty vault base path in `same-dir` mode, and sorted collected folder items naturally.
- **Immediate Cancellation & UI/Settings Hygiene**: Replaced blocking `queueDelay` sleep with cancellable timers woken immediately on cancel or `onunload()`, fixed empty ETA displaying `—s` (`formatDuration`/`formatEtaText`), migrated the remaining raw `<h3>` heading in Settings to `Setting.setHeading()`, removed hardcoded local example path, sanitized persisted settings against legacy/out-of-range fields, and handled async `shell.openPath` errors.

### Added
- **Engineering & Release Tooling**: Added `tsconfig.json` (`strict: true`), `npm run typecheck`, `npm test`, `versions.json`, `LICENSE`, `.gitignore`, GitHub Actions release workflow, bilingual `README.md` / `README_CN.md`, and expanded unit test coverage in `test.mjs`.

## [1.2.0] - 2026-11-26

### Added
- **Cancellation & Lifecycle Safety**: Added an interactive `⏹ 取消导出` button on the progress notice, `isExporting` mutual-exclusion guard, and `onunload()` cleanup to abort active queues safely.
- **Per-File Export Timeout & Output Verification**: Added configurable `exportTimeoutSec` (10–120s, default 30s) via `Promise.race` and verified non-empty PDF output (`size > 0`) before counting success.
- **Flat-Mode Path Disambiguation**: Added `disambiguatePdfPath` to automatically suffix colliding filenames (`_1`, `_2`, ...) when `preserveStructure` is disabled.

### Fixed
- **Build Pipeline**: Added `--platform=node --external:electron` to `package.json` `build` and `dev` scripts so `npm run build` compiles cleanly.
- **Stuck Progress Notice**: Wrapped `executeBatchExport` in `try/finally` so `hideProgressNotice()` and `isExporting` reset are always executed even on early errors.
- **ETA & Skip Accuracy**: Excluded instant `skipExisting` iterations from ETA average calculation and checked `size > 0` so 0-byte failed PDFs are re-exported instead of skipped.
- **Directory Picker Safety**: Preferred non-blocking `dialog.showOpenDialog` over `showOpenDialogSync` and stopped silently falling back to the vault root when the dialog fails or is unavailable.
- **Settings UI**: Migrated section headings to `Setting.setHeading()`.
