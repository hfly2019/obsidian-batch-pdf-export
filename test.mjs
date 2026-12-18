import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Module from "node:module";

class MockTAbstractFile {
  constructor(filePath, name) {
    this.path = filePath;
    this.name = name || path.basename(filePath);
  }
}

class MockTFile extends MockTAbstractFile {
  constructor(filePath) {
    super(filePath, path.basename(filePath));
    const ext = path.extname(filePath);
    this.extension = ext.startsWith(".") ? ext.slice(1) : ext;
    this.basename = path.basename(filePath, ext);
    this.parent = null;
  }
}

class MockTFolder extends MockTAbstractFile {
  constructor(folderPath, children = []) {
    super(folderPath, path.basename(folderPath) || "/");
    this.children = children;
    for (const c of children) c.parent = this;
  }
}

class MockModal {
  constructor(app) {
    this.app = app;
  }
  open() {
    this.opened = true;
    return this;
  }
  close() {
    this.closed = true;
  }
}

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "obsidian") {
    class Dummy {}
    return {
      App: Dummy,
      Plugin: class {
        app = {};
        async loadData() {
          return {};
        }
        async saveData() {}
        registerEvent() {}
        addCommand() {}
        addSettingTab() {}
      },
      PluginSettingTab: Dummy,
      Setting: Dummy,
      Modal: MockModal,
      Notice: class {
        setMessage() {}
        hide() {}
      },
      TFile: MockTFile,
      TFolder: MockTFolder,
      TAbstractFile: MockTAbstractFile,
      Menu: Dummy,
      WorkspaceLeaf: Dummy,
      Platform: { isDesktop: true, isWin: false, isMacOS: true },
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

const mod = await import("./main.js");
const exportsObj = mod.default && typeof mod.default === "object" ? mod.default : mod;
const BatchPdfExportPlugin = exportsObj.default;
const {
  DEFAULT_SETTINGS,
  expandHomeDir,
  disambiguatePdfPath,
  formatDuration,
  formatEtaSeconds,
  formatEtaText,
  isNonEmptyFile,
  isValidPdfFile,
  verifyExportedPdf,
  buildPrintOptions,
  sanitizeSettings,
  extractSelectedPathsFromExplorerView,
  findPrintableMarkdownLeaf,
} = exportsObj;

test("disambiguatePdfPath deduplicates flat-mode and macOS/Win case-insensitive collisions", () => {
  const usedCI = new Set();
  assert.equal(disambiguatePdfPath("/tmp/out/README.pdf", usedCI, true), "/tmp/out/README.pdf");
  assert.equal(disambiguatePdfPath("/tmp/out/README.pdf", usedCI, true), "/tmp/out/README_1.pdf");
  assert.equal(disambiguatePdfPath("/tmp/out/readme.pdf", usedCI, true), "/tmp/out/readme_2.pdf");

  const usedCS = new Set();
  assert.equal(disambiguatePdfPath("/tmp/out/Note.pdf", usedCS, false), "/tmp/out/Note.pdf");
  assert.equal(disambiguatePdfPath("/tmp/out/note.pdf", usedCS, false), "/tmp/out/note.pdf");
});

test("formatDuration, formatEtaSeconds, and formatEtaText avoid ugly —s output", () => {
  assert.equal(formatDuration(0), "0s");
  assert.equal(formatDuration(45.9), "45s");
  assert.equal(formatDuration(125), "2m 05s");
  assert.equal(formatDuration(3665), "1h 01m");

  assert.equal(formatEtaSeconds(0, 0, 10), "—");
  assert.equal(formatEtaSeconds(2, 4000, 0), "—");
  assert.equal(formatEtaSeconds(2, 4000, 3), 6);

  assert.equal(formatEtaText(0, 0, 10), "—");
  assert.equal(formatEtaText(2, 4000, 3), "6s");
  assert.equal(formatEtaText(1, 70000, 2), "2m 20s");
});

test("isValidPdfFile & verifyExportedPdf catch missing, empty, non-PDF, and stale overwrite files", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "batch-pdf-test-"));
  try {
    const missing = path.join(tmpDir, "missing.pdf");
    const empty = path.join(tmpDir, "empty.pdf");
    const bogus = path.join(tmpDir, "bogus.pdf");
    const valid = path.join(tmpDir, "valid.pdf");

    fs.writeFileSync(empty, "");
    fs.writeFileSync(bogus, "<html>Not a PDF</html>");
    fs.writeFileSync(valid, "%PDF-1.7\n%mock\n");

    assert.equal(isNonEmptyFile(missing), false);
    assert.equal(isNonEmptyFile(empty), false);
    assert.equal(isNonEmptyFile(bogus), true);
    assert.equal(isNonEmptyFile(valid), true);

    assert.equal(isValidPdfFile(missing), false);
    assert.equal(isValidPdfFile(empty), false);
    assert.equal(isValidPdfFile(bogus), false);
    assert.equal(isValidPdfFile(valid), true);

    // New export (no previous file)
    assert.equal(verifyExportedPdf(valid, null), true);
    assert.equal(verifyExportedPdf(bogus, null), false);

    // Overwrite silent failure: pre-existing file was NOT touched
    const prevStat = fs.statSync(valid);
    assert.equal(
      verifyExportedPdf(valid, { mtimeMs: prevStat.mtimeMs, size: prevStat.size }),
      false
    );

    // Overwrite success: file updated with new content/mtime
    fs.writeFileSync(valid, "%PDF-1.7\n%updated content\n");
    assert.equal(
      verifyExportedPdf(valid, { mtimeMs: prevStat.mtimeMs, size: prevStat.size }),
      true
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("buildPrintOptions distinguishes None (1) from Minimal (2) margins and enforces open=false", () => {
  const optDefault = buildPrintOptions({ ...DEFAULT_SETTINGS, marginType: "0" }, {}, "/tmp/a.pdf");
  assert.equal(optDefault.marginsType, 0);
  assert.equal(optDefault.margins, undefined);
  assert.equal(optDefault.open, false);

  const optNone = buildPrintOptions({ ...DEFAULT_SETTINGS, marginType: "1" }, {}, "/tmp/b.pdf");
  assert.equal(optNone.marginsType, 1);
  assert.deepEqual(optNone.margins, { marginType: "none", top: 0, left: 0, bottom: 0, right: 0 });

  const optMinimal = buildPrintOptions({ ...DEFAULT_SETTINGS, marginType: "2" }, {}, "/tmp/c.pdf");
  assert.equal(optMinimal.marginsType, 2);
  assert.deepEqual(optMinimal.margins, {
    marginType: "minimum",
    top: 0.2,
    left: 0.2,
    bottom: 0.2,
    right: 0.2,
  });
  assert.notDeepEqual(optMinimal.margins, optNone.margins);
});

test("sanitizeSettings strips legacy keys, validates enums, and clamps numeric bounds", () => {
  const sanitized = sanitizeSettings({
    exportMode: "invalid-mode",
    customExportPath: "  /tmp/out  ",
    queueDelay: -999,
    exportTimeoutSec: 9999,
    scalePercent: 3,
    pageSize: "B5",
    marginType: "9",
    openAfterExport: true,
    exportPath: "/Users/legacy/path",
  });

  assert.equal(sanitized.exportMode, "same-dir");
  assert.equal(sanitized.customExportPath, "/tmp/out");
  assert.equal(sanitized.queueDelay, 0);
  assert.equal(sanitized.exportTimeoutSec, 300);
  assert.equal(sanitized.scalePercent, 10);
  assert.equal(sanitized.pageSize, "A4");
  assert.equal(sanitized.marginType, "0");
  assert.equal("openAfterExport" in sanitized, false);
  assert.equal("exportPath" in sanitized, false);

  // Regression: null, empty string, and booleans must fall back to defaults instead of coercing to 0/1
  const coerced = sanitizeSettings({
    queueDelay: null,
    exportTimeoutSec: "",
    scalePercent: false,
  });
  assert.equal(coerced.queueDelay, DEFAULT_SETTINGS.queueDelay);
  assert.equal(coerced.exportTimeoutSec, DEFAULT_SETTINGS.exportTimeoutSec);
  assert.equal(coerced.scalePercent, DEFAULT_SETTINGS.scalePercent);
});

test("extractSelectedPathsFromExplorerView supports Obsidian 1.5+ tree.selectedDoms and legacy fields", () => {
  const modernView = {
    tree: {
      selectedDoms: new Set([
        { file: { path: "notes/a.md" } },
        { file: { path: "notes/b.md" } },
      ]),
    },
  };
  assert.deepEqual(extractSelectedPathsFromExplorerView(modernView), ["notes/a.md", "notes/b.md"]);

  const mixedView = {
    tree: { selectedDoms: new Set([{ file: { path: "notes/a.md" } }]) },
    selectedFiles: [{ path: "notes/a.md" }, { path: "notes/c.md" }],
  };
  assert.deepEqual(extractSelectedPathsFromExplorerView(mixedView), ["notes/a.md", "notes/c.md"]);
});

test("findPrintableMarkdownLeaf skips Obsidian 1.7.2+ DeferredView leaves", () => {
  const deferredLeaf = { view: { getViewType: () => "markdown" } };
  const loadedLeaf = { view: { getViewType: () => "markdown", printToPdf: () => {} } };
  const activeLoadedLeaf = { view: { getViewType: () => "markdown", printToPdf: () => {} } };

  const wsWithDeferredFirst = {
    activeLeaf: deferredLeaf,
    getLeavesOfType: () => [deferredLeaf, loadedLeaf],
  };
  assert.equal(findPrintableMarkdownLeaf(wsWithDeferredFirst), loadedLeaf);

  const wsWithActiveLoaded = {
    activeLeaf: activeLoadedLeaf,
    getLeavesOfType: () => [deferredLeaf, loadedLeaf, activeLoadedLeaf],
  };
  assert.equal(findPrintableMarkdownLeaf(wsWithActiveLoaded), activeLoadedLeaf);

  const wsAllDeferred = {
    activeLeaf: deferredLeaf,
    getLeavesOfType: () => [deferredLeaf],
  };
  assert.equal(findPrintableMarkdownLeaf(wsAllDeferred), null);
});

test("resolveNativeExportModalClass only caches modals with printToPdf and restores Modal.prototype.open", async () => {
  class UnrelatedModal extends MockModal {}
  class RealExportModal extends MockModal {
    printToPdf() {}
  }

  const plugin = new BatchPdfExportPlugin();
  plugin.settings = { ...DEFAULT_SETTINGS };

  let modalToOpen = UnrelatedModal;
  const fakeLeaf = {
    view: {
      getViewType: () => "markdown",
      printToPdf: () => {
        const m = new modalToOpen(plugin.app);
        m.open();
      },
    },
  };
  plugin.app = {
    workspace: {
      activeLeaf: fakeLeaf,
      getLeavesOfType: () => [fakeLeaf],
    },
  };

  const origOpen = MockModal.prototype.open;

  // Unrelated modal should NOT be cached
  const failedResult = await plugin.resolveNativeExportModalClass(new MockTFile("a.md"));
  assert.equal(failedResult, null);
  assert.equal(MockModal.prototype.open, origOpen);

  // Real export modal SHOULD be captured and cached
  modalToOpen = RealExportModal;
  const captured = await plugin.resolveNativeExportModalClass(new MockTFile("a.md"));
  assert.equal(captured, RealExportModal);
  assert.equal(MockModal.prototype.open, origOpen);
});

test("collectMarkdownFilesFromFolder sorts naturally and respects includeSubfolders", () => {
  const f10 = new MockTFile("docs/note10.md");
  const f2 = new MockTFile("docs/note2.md");
  const img = new MockTFile("docs/pic.png");
  const nested = new MockTFile("docs/sub/a.md");
  const subFolder = new MockTFolder("docs/sub", [nested]);
  const root = new MockTFolder("docs", [f10, subFolder, img, f2]);

  const plugin = new BatchPdfExportPlugin();
  plugin.settings = { ...DEFAULT_SETTINGS, includeSubfolders: true };
  assert.deepEqual(
    plugin.collectMarkdownFilesFromFolder(root).map((f) => f.path),
    ["docs/note2.md", "docs/note10.md", "docs/sub/a.md"]
  );

  plugin.settings = { ...DEFAULT_SETTINGS, includeSubfolders: false };
  assert.deepEqual(
    plugin.collectMarkdownFilesFromFolder(root).map((f) => f.path),
    ["docs/note2.md", "docs/note10.md"]
  );
});

test("onunload immediately cancels pending queueDelay sleep", async () => {
  const plugin = new BatchPdfExportPlugin();
  plugin.settings = { ...DEFAULT_SETTINGS };

  const start = Date.now();
  const sleeping = plugin.sleep(5000);
  setTimeout(() => plugin.onunload(), 30);
  await sleeping;
  const elapsed = Date.now() - start;

  assert.ok(elapsed < 500, `Expected immediate cancel, but waited ${elapsed}ms`);
});

test("expandHomeDir resolves leading ~ paths cleanly", () => {
  assert.equal(expandHomeDir(""), "");
  assert.equal(expandHomeDir("~"), os.homedir());
  assert.equal(expandHomeDir("~/Documents/PDFs"), path.join(os.homedir(), "Documents/PDFs"));
  assert.equal(expandHomeDir("/tmp/exports"), "/tmp/exports");
});

test("executeBatchExport handles skipExisting, corrupt PDF re-export, and silent overwrite failures", async () => {
  const tmpVault = fs.mkdtempSync(path.join(os.tmpdir(), "batch-pdf-vault-"));
  const outDir = path.join(tmpVault, "exports");
  try {
    fs.mkdirSync(outDir, { recursive: true });
    // Pre-existing valid PDF (should be skipped when skipExisting=true)
    const skippedPdf = path.join(outDir, "already-done.pdf");
    fs.writeFileSync(skippedPdf, "%PDF-1.7\nvalid existing\n");

    // Pre-existing corrupt file (should NOT be skipped, should be re-exported)
    const corruptPdf = path.join(outDir, "corrupt.pdf");
    fs.writeFileSync(corruptPdf, "not-a-pdf");

    // Pre-existing valid PDF that will fail silently on overwrite
    const stalePdf = path.join(outDir, "silent-fail.pdf");
    fs.writeFileSync(stalePdf, "%PDF-1.7\nold content\n");

    const exportedPaths = [];
    class FakeExportModal extends MockModal {
      constructor(app, file) {
        super(app);
        this.file = file;
      }
      async printToPdf(options) {
        exportedPaths.push(options.filepath);
        if (this.file.basename === "silent-fail") {
          // Simulate silent failure without writing anything
          return;
        }
        fs.writeFileSync(options.filepath, "%PDF-1.7\nnewly generated pdf content\n");
      }
    }

    const plugin = new BatchPdfExportPlugin();
    plugin.settings = {
      ...DEFAULT_SETTINGS,
      exportMode: "custom-dir",
      customExportPath: outDir,
      preserveStructure: false,
      skipExisting: true,
      queueDelay: 0,
      showProgress: false,
    };

    const fakeLeaf = {
      view: {
        getViewType: () => "markdown",
        printToPdf: () => new FakeExportModal(plugin.app, null).open(),
      },
    };
    plugin.app = {
      vault: {
        adapter: { getBasePath: () => tmpVault },
        getConfig: () => ({}),
      },
      workspace: {
        activeLeaf: fakeLeaf,
        getLeavesOfType: () => [fakeLeaf],
      },
    };

    const f1 = new MockTFile("already-done.md");
    const f2 = new MockTFile("corrupt.md");
    const f3 = new MockTFile("fresh.md");

    await plugin.executeBatchExport([f1, f2, f3]);

    // already-done.pdf skipped; corrupt.pdf & fresh.pdf exported
    assert.deepEqual(exportedPaths, [corruptPdf, path.join(outDir, "fresh.pdf")]);
    assert.equal(isValidPdfFile(corruptPdf), true);
    assert.equal(isValidPdfFile(path.join(outDir, "fresh.pdf")), true);

    // Now test overwrite mode with silent-fail.md
    plugin.settings.skipExisting = false;
    const f4 = new MockTFile("silent-fail.md");
    const ok = await plugin.exportFileUsingNativeModal(FakeExportModal, f4, stalePdf);
    assert.equal(ok, false);
  } finally {
    fs.rmSync(tmpVault, { recursive: true, force: true });
  }
});
