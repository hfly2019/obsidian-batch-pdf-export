"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// main.ts
var main_exports = {};
__export(main_exports, {
  DEFAULT_SETTINGS: () => DEFAULT_SETTINGS,
  buildPrintOptions: () => buildPrintOptions,
  default: () => BatchPdfExportPlugin,
  disambiguatePdfPath: () => disambiguatePdfPath,
  expandHomeDir: () => expandHomeDir,
  extractSelectedPathsFromExplorerView: () => extractSelectedPathsFromExplorerView,
  findPrintableMarkdownLeaf: () => findPrintableMarkdownLeaf,
  formatDuration: () => formatDuration,
  formatEtaSeconds: () => formatEtaSeconds,
  formatEtaText: () => formatEtaText,
  isNonEmptyFile: () => isNonEmptyFile,
  isValidPdfFile: () => isValidPdfFile,
  sanitizeSettings: () => sanitizeSettings,
  verifyExportedPdf: () => verifyExportedPdf
});
module.exports = __toCommonJS(main_exports);
var import_obsidian = require("obsidian");
var fs = __toESM(require("fs"));
var os = __toESM(require("os"));
var path = __toESM(require("path"));
var DEFAULT_SETTINGS = {
  exportMode: "same-dir",
  customExportPath: "",
  preserveStructure: true,
  includeSubfolders: true,
  skipExisting: false,
  queueDelay: 500,
  exportTimeoutSec: 30,
  showProgress: true,
  openDirAfterExport: false,
  pageSize: "A4",
  landscape: false,
  marginType: "0",
  scalePercent: 100,
  includeName: false
};
var VALID_EXPORT_MODES = /* @__PURE__ */ new Set(["same-dir", "custom-dir", "ask-each-time"]);
var VALID_PAGE_SIZES = /* @__PURE__ */ new Set(["A4", "A3", "Letter", "Legal", "Tabloid"]);
var VALID_MARGIN_TYPES = /* @__PURE__ */ new Set(["0", "1", "2"]);
var PDF_MAGIC_BYTES = [37, 80, 68, 70, 45];
function clampInt(value, min, max, fallback) {
  if (value === null || value === void 0 || typeof value === "boolean")
    return fallback;
  if (typeof value === "string" && value.trim() === "")
    return fallback;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num))
    return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}
function sanitizeSettings(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const exportMode = VALID_EXPORT_MODES.has(input.exportMode) ? input.exportMode : DEFAULT_SETTINGS.exportMode;
  const pageSize = VALID_PAGE_SIZES.has(input.pageSize) ? input.pageSize : DEFAULT_SETTINGS.pageSize;
  const rawMargin = input.marginType != null ? String(input.marginType) : "";
  const marginType = VALID_MARGIN_TYPES.has(rawMargin) ? rawMargin : DEFAULT_SETTINGS.marginType;
  return {
    exportMode,
    customExportPath: typeof input.customExportPath === "string" ? input.customExportPath.trim() : DEFAULT_SETTINGS.customExportPath,
    preserveStructure: typeof input.preserveStructure === "boolean" ? input.preserveStructure : DEFAULT_SETTINGS.preserveStructure,
    includeSubfolders: typeof input.includeSubfolders === "boolean" ? input.includeSubfolders : DEFAULT_SETTINGS.includeSubfolders,
    skipExisting: typeof input.skipExisting === "boolean" ? input.skipExisting : DEFAULT_SETTINGS.skipExisting,
    queueDelay: clampInt(input.queueDelay, 0, 1e4, DEFAULT_SETTINGS.queueDelay),
    exportTimeoutSec: clampInt(input.exportTimeoutSec, 5, 300, DEFAULT_SETTINGS.exportTimeoutSec),
    showProgress: typeof input.showProgress === "boolean" ? input.showProgress : DEFAULT_SETTINGS.showProgress,
    openDirAfterExport: typeof input.openDirAfterExport === "boolean" ? input.openDirAfterExport : DEFAULT_SETTINGS.openDirAfterExport,
    pageSize,
    landscape: typeof input.landscape === "boolean" ? input.landscape : DEFAULT_SETTINGS.landscape,
    marginType,
    scalePercent: clampInt(input.scalePercent, 10, 100, DEFAULT_SETTINGS.scalePercent),
    includeName: typeof input.includeName === "boolean" ? input.includeName : DEFAULT_SETTINGS.includeName
  };
}
function expandHomeDir(inputPath) {
  const trimmed = inputPath.trim();
  if (!trimmed)
    return "";
  if (trimmed === "~")
    return os.homedir();
  if (trimmed.startsWith("~/") || trimmed.startsWith("~\\")) {
    return path.join(os.homedir(), trimmed.slice(2));
  }
  return trimmed;
}
function disambiguatePdfPath(desiredPath, usedPaths, caseInsensitive = Boolean(import_obsidian.Platform.isWin || import_obsidian.Platform.isMacOS)) {
  const toKey = (p) => caseInsensitive ? p.toLowerCase() : p;
  const key = toKey(desiredPath);
  if (!usedPaths.has(key)) {
    usedPaths.add(key);
    return desiredPath;
  }
  const dir = path.dirname(desiredPath);
  const ext = path.extname(desiredPath);
  const base = path.basename(desiredPath, ext);
  let counter = 1;
  while (true) {
    const candidate = path.join(dir, `${base}_${counter}${ext}`);
    const candKey = toKey(candidate);
    if (!usedPaths.has(candKey)) {
      usedPaths.add(candKey);
      return candidate;
    }
    counter++;
  }
}
function formatDuration(totalSeconds) {
  const sec = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  if (sec < 60)
    return `${sec}s`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor(sec % 3600 / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${mins}m ${String(remSec).padStart(2, "0")}s`;
}
function formatEtaSeconds(processedCount, processedElapsedMs, remainingFiles) {
  if (processedCount <= 0 || remainingFiles <= 0)
    return "\u2014";
  const avgMs = processedElapsedMs / processedCount;
  return Math.max(1, Math.ceil(avgMs * remainingFiles / 1e3));
}
function formatEtaText(processedCount, processedElapsedMs, remainingFiles) {
  const eta = formatEtaSeconds(processedCount, processedElapsedMs, remainingFiles);
  return typeof eta === "number" ? formatDuration(eta) : eta;
}
function isNonEmptyFile(filePath) {
  try {
    if (!fs.existsSync(filePath))
      return false;
    const stat = fs.statSync(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}
function isValidPdfFile(filePath) {
  let fd = null;
  try {
    if (!fs.existsSync(filePath))
      return false;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < PDF_MAGIC_BYTES.length)
      return false;
    const header = new Uint8Array(PDF_MAGIC_BYTES.length);
    fd = fs.openSync(filePath, "r");
    const bytesRead = fs.readSync(fd, header, 0, PDF_MAGIC_BYTES.length, 0);
    if (bytesRead < PDF_MAGIC_BYTES.length)
      return false;
    for (let i = 0; i < PDF_MAGIC_BYTES.length; i++) {
      if (header[i] !== PDF_MAGIC_BYTES[i])
        return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
      }
    }
  }
}
function verifyExportedPdf(filePath, prevStat) {
  if (!isValidPdfFile(filePath))
    return false;
  if (!prevStat)
    return true;
  try {
    const stat = fs.statSync(filePath);
    return stat.mtimeMs !== prevStat.mtimeMs || stat.size !== prevStat.size;
  } catch {
    return false;
  }
}
function buildPrintOptions(settings, officialPdfSettings, outputPath) {
  const official = officialPdfSettings || {};
  const parsedMargin = parseInt(String(settings.marginType || official.margin || "0"), 10);
  const marginTypeNum = Number.isNaN(parsedMargin) ? 0 : parsedMargin;
  const scaleFactorNum = clampInt(
    settings.scalePercent || official.downscalePercent || 100,
    10,
    100,
    100
  );
  const options = {
    filepath: outputPath,
    pageSize: settings.pageSize || official.pageSize || "A4",
    landscape: settings.landscape ?? official.landscape ?? false,
    marginsType: marginTypeNum,
    scaleFactor: scaleFactorNum,
    scale: Math.max(0.1, Math.min(2, scaleFactorNum / 100)),
    includeName: settings.includeName ?? official.includeName ?? false,
    open: false
    // 批量导出严禁自动打开每个 PDF
  };
  if (marginTypeNum === 1) {
    options.margins = { marginType: "none", top: 0, left: 0, bottom: 0, right: 0 };
  } else if (marginTypeNum === 2) {
    options.margins = { marginType: "minimum", top: 0.2, left: 0.2, bottom: 0.2, right: 0.2 };
  }
  return options;
}
function extractSelectedPathsFromExplorerView(view) {
  if (!view || typeof view !== "object")
    return [];
  const paths = [];
  const seen = /* @__PURE__ */ new Set();
  const pushPath = (candidate) => {
    if (typeof candidate === "string" && candidate.length > 0 && !seen.has(candidate)) {
      seen.add(candidate);
      paths.push(candidate);
    }
  };
  const selectedDoms = view.tree?.selectedDoms;
  if (selectedDoms && typeof selectedDoms[Symbol.iterator] === "function") {
    for (const dom of selectedDoms) {
      pushPath(dom?.file?.path ?? dom?.path);
    }
  }
  const legacyCollections = [view.selectedFiles, view.selectedItems, view.selection];
  for (const collection of legacyCollections) {
    if (!collection || typeof collection[Symbol.iterator] !== "function")
      continue;
    for (const item of collection) {
      if (typeof item === "string") {
        pushPath(item);
      } else if (item && typeof item === "object") {
        pushPath(item.path ?? item.file?.path);
      }
    }
  }
  return paths;
}
function findPrintableMarkdownLeaf(workspace) {
  if (!workspace)
    return null;
  const isPrintableLeaf = (leaf) => Boolean(leaf?.view && typeof leaf.view.printToPdf === "function");
  const activeLeaf = workspace.activeLeaf;
  if (activeLeaf?.view?.getViewType?.() === "markdown" && isPrintableLeaf(activeLeaf)) {
    return activeLeaf;
  }
  const markdownLeaves = typeof workspace.getLeavesOfType === "function" ? workspace.getLeavesOfType("markdown") : [];
  for (const leaf of markdownLeaves) {
    if (isPrintableLeaf(leaf)) {
      return leaf;
    }
  }
  return null;
}
function compareNamesNaturally(a, b) {
  return a.localeCompare(b, void 0, { numeric: true, sensitivity: "base" });
}
var BatchPdfExportPlugin = class extends import_obsidian.Plugin {
  progressNotice = null;
  progressTextEl = null;
  nativeExportModalClass = null;
  isExporting = false;
  isCancelled = false;
  cancelResolvers = /* @__PURE__ */ new Set();
  async onload() {
    await this.loadSettings();
    this.registerCommands();
    this.registerFileMenu();
    this.addSettingTab(new BatchExportSettingTab(this.app, this));
  }
  onunload() {
    this.requestCancel();
    this.hideProgressNotice();
  }
  requestCancel() {
    this.isCancelled = true;
    for (const resolve of this.cancelResolvers) {
      resolve();
    }
    this.cancelResolvers.clear();
  }
  // ─── Commands ───────────────────────────────────────────────────────────────
  registerCommands() {
    this.addCommand({
      id: "batch-export-selected-to-pdf",
      name: "\u6279\u91CF\u5BFC\u51FA\u9009\u4E2D\u7684\u6587\u4EF6/\u6587\u4EF6\u5939\u4E3A PDF",
      checkCallback: (checking) => {
        const selected = this.getCurrentlySelectedFiles();
        const files = this.resolveSelectedItems(selected);
        if (!files.length)
          return false;
        if (!checking) {
          this.executeBatchExport(files);
        }
        return true;
      }
    });
    this.addCommand({
      id: "export-active-note-to-pdf",
      name: "\u5BFC\u51FA\u5F53\u524D\u6D3B\u52A8\u7B14\u8BB0\u4E3A PDF",
      checkCallback: (checking) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile || activeFile.extension !== "md")
          return false;
        if (!checking) {
          this.executeBatchExport([activeFile]);
        }
        return true;
      }
    });
  }
  // ─── File Explorer Context Menus ───────────────────────────────────────────
  registerFileMenu() {
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file, source) => {
        if (source === "file-explorer-context-menu") {
          const selectedFiles = this.getCurrentlySelectedFiles();
          if (selectedFiles.length > 1 && selectedFiles.some((f) => f.path === file.path)) {
            const resolvedFiles = this.resolveSelectedItems(selectedFiles);
            if (!resolvedFiles.length)
              return;
            menu.addSeparator();
            menu.addItem(
              (item) => item.setTitle(`\u{1F4C4} \u6279\u91CF\u5BFC\u51FA\u9009\u4E2D\u7684 ${resolvedFiles.length} \u7BC7\u7B14\u8BB0\u4E3A PDF`).setIcon("file-down").setSection("action").onClick(() => this.executeBatchExport(resolvedFiles))
            );
            return;
          }
        }
        if (file instanceof import_obsidian.TFolder) {
          const folderFiles = this.collectMarkdownFilesFromFolder(file);
          menu.addSeparator();
          menu.addItem(
            (item) => item.setTitle(`\u{1F4C1} \u6279\u91CF\u5BFC\u51FA\u6B64\u6587\u4EF6\u5939\u5185\u6240\u6709\u7B14\u8BB0\u4E3A PDF (${folderFiles.length} \u7BC7)`).setIcon("folder-down").setSection("action").onClick(() => {
              if (!folderFiles.length) {
                new import_obsidian.Notice("\u26A0\uFE0F \u8BE5\u6587\u4EF6\u5939\u4E2D\u6CA1\u6709\u627E\u5230\u4EFB\u4F55 Markdown \u7B14\u8BB0");
                return;
              }
              this.executeBatchExport(folderFiles);
            })
          );
          return;
        }
        if (file instanceof import_obsidian.TFile && file.extension === "md") {
          menu.addSeparator();
          menu.addItem(
            (item) => item.setTitle("\u{1F4C4} \u5BFC\u51FA\u4E3A PDF (\u539F\u751F\u6279\u91CF\u589E\u5F3A)").setIcon("file-down").setSection("action").onClick(() => this.executeBatchExport([file]))
          );
        }
      })
    );
    this.registerEvent(
      this.app.workspace.on("files-menu", (menu, files) => {
        if (!files || files.length <= 1)
          return;
        const resolvedFiles = this.resolveSelectedItems(files);
        if (!resolvedFiles.length)
          return;
        menu.addSeparator();
        menu.addItem(
          (item) => item.setTitle(`\u{1F4C4} \u6279\u91CF\u5BFC\u51FA\u9009\u4E2D\u7684 ${resolvedFiles.length} \u7BC7\u7B14\u8BB0\u4E3A PDF`).setIcon("file-down").setSection("action").onClick(() => this.executeBatchExport(resolvedFiles))
        );
      })
    );
  }
  // ─── Batch Export Core Pipeline ───────────────────────────────────────────
  async executeBatchExport(items) {
    if (!import_obsidian.Platform.isDesktop) {
      new import_obsidian.Notice("\u26A0\uFE0F \u6279\u91CF\u5BFC\u51FA PDF \u4EC5\u652F\u6301\u684C\u9762\u7AEF Obsidian");
      return;
    }
    if (this.isExporting) {
      new import_obsidian.Notice("\u23F3 \u5DF2\u6709\u6279\u91CF\u5BFC\u51FA\u4EFB\u52A1\u6B63\u5728\u8FDB\u884C\u4E2D\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u6216\u5148\u53D6\u6D88");
      return;
    }
    const files = this.resolveSelectedItems(items);
    if (!files.length) {
      new import_obsidian.Notice("\u26A0\uFE0F \u6CA1\u6709\u627E\u5230\u53EF\u5BFC\u51FA\u7684 Markdown \u7B14\u8BB0");
      return;
    }
    this.isExporting = true;
    this.isCancelled = false;
    try {
      let targetBaseDir = null;
      const vaultBasePath = this.getVaultBasePath();
      if (this.settings.exportMode === "same-dir") {
        if (!vaultBasePath) {
          new import_obsidian.Notice("\u274C \u65E0\u6CD5\u83B7\u53D6\u5F53\u524D Vault \u7684\u672C\u5730\u78C1\u76D8\u8DEF\u5F84\uFF0C\u5DF2\u4E2D\u6B62\u5BFC\u51FA");
          return;
        }
      } else if (this.settings.exportMode === "custom-dir") {
        targetBaseDir = expandHomeDir(this.settings.customExportPath);
        if (!targetBaseDir) {
          new import_obsidian.Notice("\u274C \u672A\u8BBE\u7F6E\u56FA\u5B9A\u5BFC\u51FA\u8DEF\u5F84\uFF0C\u8BF7\u5728\u63D2\u4EF6\u8BBE\u7F6E\u4E2D\u586B\u5199\u6216\u5207\u6362\u4E3A\u5176\u4ED6\u6A21\u5F0F");
          return;
        }
        if (fs.existsSync(targetBaseDir) && !fs.statSync(targetBaseDir).isDirectory()) {
          new import_obsidian.Notice(`\u274C \u6307\u5B9A\u5BFC\u51FA\u8DEF\u5F84\u4E0D\u662F\u6587\u4EF6\u5939: ${targetBaseDir}`);
          return;
        }
        if (!fs.existsSync(targetBaseDir)) {
          try {
            fs.mkdirSync(targetBaseDir, { recursive: true });
          } catch (e) {
            console.error("[BatchPDF] \u65E0\u6CD5\u521B\u5EFA\u5BFC\u51FA\u76EE\u5F55:", e);
            new import_obsidian.Notice(`\u274C \u65E0\u6CD5\u521B\u5EFA\u6307\u5B9A\u5BFC\u51FA\u76EE\u5F55: ${targetBaseDir}`);
            return;
          }
        }
      } else if (this.settings.exportMode === "ask-each-time") {
        targetBaseDir = await this.selectDirectoryDialog();
        if (!targetBaseDir || this.isCancelled) {
          new import_obsidian.Notice("\u26A0\uFE0F \u5DF2\u53D6\u6D88\u5BFC\u51FA");
          return;
        }
      }
      const modalClass = await this.resolveNativeExportModalClass(files[0]);
      if (this.isCancelled) {
        return;
      }
      if (!modalClass) {
        new import_obsidian.Notice(
          "\u274C \u65E0\u6CD5\u6302\u94A9 Obsidian \u539F\u751F PDF \u5BFC\u51FA\u6838\u5FC3\u63D2\u4EF6\uFF0C\u8BF7\u786E\u8BA4\u5DF2\u5728\u6838\u5FC3\u63D2\u4EF6\u4E2D\u542F\u7528\u300C\u5BFC\u51FA PDF\u300D"
        );
        return;
      }
      new import_obsidian.Notice(`\u{1F680} \u5F00\u59CB\u6279\u91CF\u5BFC\u51FA ${files.length} \u7BC7\u7B14\u8BB0\u4E3A PDF\u2026`, 3e3);
      let successCount = 0;
      let skippedCount = 0;
      let failedCount = 0;
      let firstExportedDir = null;
      const failedFiles = [];
      const usedOutputPaths = /* @__PURE__ */ new Set();
      const startTime = Date.now();
      let processedCount = 0;
      let processedElapsedMs = 0;
      for (let i = 0; i < files.length; i++) {
        if (this.isCancelled) {
          break;
        }
        const file = files[i];
        const curIndex = i + 1;
        let outputPath;
        try {
          const desiredPath = this.computeDesiredOutputPath(file, vaultBasePath, targetBaseDir);
          outputPath = disambiguatePdfPath(desiredPath, usedOutputPaths);
        } catch (err) {
          console.error(`[BatchPDF] \u8BA1\u7B97\u5BFC\u51FA\u8DEF\u5F84\u51FA\u9519 [${file.path}]:`, err);
          failedCount++;
          failedFiles.push(file.basename);
          continue;
        }
        if (this.settings.skipExisting && isValidPdfFile(outputPath)) {
          skippedCount++;
          if (curIndex === 1 || curIndex === files.length || curIndex % 20 === 0) {
            const elapsedText2 = formatDuration((Date.now() - startTime) / 1e3);
            const etaText2 = formatEtaText(processedCount, processedElapsedMs, files.length - curIndex);
            this.showProgressNotice(
              `[${curIndex}/${files.length}] \u5DF2\u8DF3\u8FC7\uFF1A${file.basename}.pdf
\u23F1 \u5DF2\u8017\u65F6 ${elapsedText2} / \u9884\u8BA1\u5269\u4F59 ${etaText2}`,
              curIndex,
              files.length
            );
          }
          continue;
        }
        const elapsedText = formatDuration((Date.now() - startTime) / 1e3);
        const etaText = formatEtaText(processedCount, processedElapsedMs, files.length - i);
        this.showProgressNotice(
          `[${curIndex}/${files.length}] \u6B63\u5728\u5BFC\u51FA\uFF1A${file.basename}.pdf
\u23F1 \u5DF2\u8017\u65F6 ${elapsedText} / \u9884\u8BA1\u5269\u4F59 ${etaText}`,
          curIndex,
          files.length
        );
        const fileStart = Date.now();
        try {
          const ok = await this.exportFileUsingNativeModal(modalClass, file, outputPath);
          if (ok) {
            successCount++;
            if (!firstExportedDir) {
              firstExportedDir = path.dirname(outputPath);
            }
          } else {
            failedCount++;
            failedFiles.push(file.basename);
          }
        } catch (err) {
          console.error(`[BatchPDF] \u5BFC\u51FA\u7B14\u8BB0\u51FA\u9519 [${file.path}]:`, err);
          failedCount++;
          failedFiles.push(file.basename);
        } finally {
          processedCount++;
          processedElapsedMs += Date.now() - fileStart;
        }
        if (!this.isCancelled && i < files.length - 1 && this.settings.queueDelay > 0) {
          await this.sleep(this.settings.queueDelay);
        }
      }
      const prefix = this.isCancelled ? "\u23F9\uFE0F \u6279\u91CF\u5BFC\u51FA\u5DF2\u53D6\u6D88\uFF01" : "\u{1F389} \u6279\u91CF\u5BFC\u51FA\u5B8C\u6210\uFF01";
      let summaryMsg = `${prefix}
\u2705 \u6210\u529F\uFF1A${successCount} \u7BC7`;
      if (skippedCount > 0) {
        summaryMsg += `
\u23ED\uFE0F \u8DF3\u8FC7\uFF08\u5DF2\u5B58\u5728\uFF09\uFF1A${skippedCount} \u7BC7`;
      }
      if (failedCount > 0) {
        const preview = failedFiles.length > 8 ? `${failedFiles.slice(0, 8).join(", ")} \u7B49 ${failedFiles.length} \u7BC7` : failedFiles.join(", ");
        summaryMsg += `
\u274C \u5931\u8D25\uFF1A${failedCount} \u7BC7 (${preview})`;
      }
      new import_obsidian.Notice(summaryMsg, 9e3);
      if (!this.isCancelled && successCount > 0 && this.settings.openDirAfterExport && import_obsidian.Platform.isDesktop) {
        try {
          const openTarget = targetBaseDir || firstExportedDir;
          if (openTarget) {
            const electron = this.getElectron();
            if (electron?.shell?.openPath) {
              const openErr = await electron.shell.openPath(openTarget);
              if (openErr) {
                console.warn("[BatchPDF] \u65E0\u6CD5\u81EA\u52A8\u6253\u5F00\u5BFC\u51FA\u76EE\u5F55:", openErr);
              }
            }
          }
        } catch (e) {
          console.warn("[BatchPDF] \u65E0\u6CD5\u81EA\u52A8\u6253\u5F00\u5BFC\u51FA\u76EE\u5F55:", e);
        }
      }
    } finally {
      this.isExporting = false;
      this.isCancelled = false;
      this.cancelResolvers.clear();
      this.hideProgressNotice();
    }
  }
  computeDesiredOutputPath(file, vaultBasePath, targetBaseDir) {
    if (this.settings.exportMode === "same-dir") {
      const mdAbsPath = path.join(vaultBasePath, file.path);
      const mdDir = path.dirname(mdAbsPath);
      return path.join(mdDir, `${file.basename}.pdf`);
    }
    if (!targetBaseDir) {
      throw new Error("Target base directory is empty");
    }
    if (this.settings.preserveStructure && file.parent) {
      const relFolder = file.parent.path === "/" ? "" : file.parent.path;
      const destDir = path.join(targetBaseDir, relFolder);
      return path.join(destDir, `${file.basename}.pdf`);
    }
    return path.join(targetBaseDir, `${file.basename}.pdf`);
  }
  // ─── Native Modal Class Hooking & Driving ─────────────────────────────────
  /**
   * 优雅捕获 Obsidian 核心 PDF 导出插件的 Modal 类构造器。
   * 采用无侵入式的短暂 hook，整个过程 0 弹窗、无界面闪烁。
   */
  async resolveNativeExportModalClass(sampleFile) {
    if (this.nativeExportModalClass) {
      return this.nativeExportModalClass;
    }
    let targetLeaf = findPrintableMarkdownLeaf(this.app.workspace);
    let openedTempLeaf = false;
    if (!targetLeaf) {
      targetLeaf = this.app.workspace.getLeaf("tab");
      await targetLeaf.openFile(sampleFile);
      openedTempLeaf = true;
      await this.sleep(300);
    }
    const view = targetLeaf?.view;
    if (!view || typeof view.printToPdf !== "function") {
      console.error("[BatchPDF] \u5F53\u524D View \u672A\u63D0\u4F9B printToPdf \u65B9\u6CD5:", view);
      if (openedTempLeaf && targetLeaf)
        targetLeaf.detach();
      return null;
    }
    let capturedInstance = null;
    const originalModalOpen = import_obsidian.Modal.prototype.open;
    import_obsidian.Modal.prototype.open = function() {
      if (!capturedInstance && typeof this?.printToPdf === "function") {
        capturedInstance = this;
        return this;
      }
      return originalModalOpen.call(this);
    };
    try {
      view.printToPdf();
    } catch (e) {
      console.warn("[BatchPDF] \u6302\u94A9 printToPdf \u6355\u83B7\u65F6\u53D1\u751F\u5F02\u5E38:", e);
    } finally {
      import_obsidian.Modal.prototype.open = originalModalOpen;
      if (openedTempLeaf && targetLeaf) {
        targetLeaf.detach();
      }
    }
    if (capturedInstance && typeof capturedInstance.constructor === "function" && typeof capturedInstance.printToPdf === "function") {
      this.nativeExportModalClass = capturedInstance.constructor;
      console.log("[BatchPDF] \u6210\u529F\u6302\u94A9\u5B98\u65B9\u539F\u751F ExportPdfModalClass");
      return this.nativeExportModalClass;
    }
    console.error("[BatchPDF] \u672A\u80FD\u6355\u83B7\u5230\u5305\u542B printToPdf \u65B9\u6CD5\u7684 ExportPdfModal \u5B9E\u4F8B");
    return null;
  }
  /**
   * 直接驱动官方原生 ExportPdfModal 的 printToPdf 渲染与保存引擎
   */
  async exportFileUsingNativeModal(ModalClass, file, outputPath) {
    const targetDir = path.dirname(outputPath);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    let prevStat = null;
    try {
      if (fs.existsSync(outputPath)) {
        const st = fs.statSync(outputPath);
        if (st.isFile()) {
          prevStat = { mtimeMs: st.mtimeMs, size: st.size };
        }
      }
    } catch {
      prevStat = null;
    }
    const officialPdfSettings = this.app.vault.getConfig?.("pdfExportSettings") || {};
    const options = buildPrintOptions(this.settings, officialPdfSettings, outputPath);
    const timeoutMs = Math.max(5e3, (this.settings.exportTimeoutSec || 30) * 1e3);
    const modal = new ModalClass(this.app, file);
    let timerId = null;
    try {
      const printPromise = Promise.resolve().then(() => modal.printToPdf(options));
      printPromise.catch(() => void 0);
      await Promise.race([
        printPromise,
        new Promise((_, reject) => {
          timerId = setTimeout(
            () => reject(new Error(`PDF \u5BFC\u51FA\u8D85\u65F6 (${Math.round(timeoutMs / 1e3)}s)`)),
            timeoutMs
          );
        })
      ]);
      return verifyExportedPdf(outputPath, prevStat);
    } catch (err) {
      console.error(`[BatchPDF] \u539F\u751F\u5BFC\u51FA\u65B9\u6CD5\u6267\u884C\u51FA\u9519 [${file.path}]:`, err);
      return false;
    } finally {
      if (timerId !== null)
        clearTimeout(timerId);
    }
  }
  // ─── File & Electron Utilities ────────────────────────────────────────────
  getElectron() {
    try {
      return window.electron || window.require?.("electron") || require("electron");
    } catch {
      return null;
    }
  }
  /** 获取 Vault 在本机的绝对根目录路径 */
  getVaultBasePath() {
    const adapter = this.app.vault.adapter;
    if (typeof adapter.getBasePath === "function") {
      return adapter.getBasePath();
    }
    return adapter.basePath || "";
  }
  /** 将外部传入的一组文件/文件夹展开为去重后的 Markdown TFile 列表 */
  resolveSelectedItems(items) {
    const files = [];
    const visitedPaths = /* @__PURE__ */ new Set();
    for (const item of items) {
      if (item instanceof import_obsidian.TFile && item.extension === "md") {
        if (!visitedPaths.has(item.path)) {
          visitedPaths.add(item.path);
          files.push(item);
        }
      } else if (item instanceof import_obsidian.TFolder) {
        const folderFiles = this.collectMarkdownFilesFromFolder(item);
        for (const f of folderFiles) {
          if (!visitedPaths.has(f.path)) {
            visitedPaths.add(f.path);
            files.push(f);
          }
        }
      }
    }
    return files;
  }
  /** 按自然排序递归或单层搜集文件夹中的所有 Markdown 文件 */
  collectMarkdownFilesFromFolder(folder) {
    const results = [];
    const walk = (f) => {
      const sortedChildren = [...f.children].sort((a, b) => compareNamesNaturally(a.name, b.name));
      for (const child of sortedChildren) {
        if (child instanceof import_obsidian.TFile && child.extension === "md") {
          results.push(child);
        } else if (child instanceof import_obsidian.TFolder && this.settings.includeSubfolders) {
          walk(child);
        }
      }
    };
    walk(folder);
    return results;
  }
  /** 获取文件树中当前选中的全部条目（兼容 Obsidian 1.5+ tree.selectedDoms 及旧字段） */
  getCurrentlySelectedFiles() {
    const items = [];
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view.getViewType() === "file-explorer") {
        const paths = extractSelectedPathsFromExplorerView(leaf.view);
        for (const filePath of paths) {
          const file = this.app.vault.getAbstractFileByPath(filePath);
          if (file)
            items.push(file);
        }
      }
    });
    const uniqueMap = /* @__PURE__ */ new Map();
    for (const it of items)
      uniqueMap.set(it.path, it);
    return Array.from(uniqueMap.values());
  }
  /** 弹出系统原生选择文件夹对话框 */
  async selectDirectoryDialog() {
    if (!import_obsidian.Platform.isDesktop) {
      return this.getVaultBasePath();
    }
    try {
      const electron = this.getElectron();
      let remote = electron?.remote;
      if (!remote) {
        try {
          remote = window.require?.("@electron/remote") || require("@electron/remote");
        } catch {
        }
      }
      const dialog = remote?.dialog || electron?.dialog;
      const defaultPath = expandHomeDir(this.settings.customExportPath) || this.getVaultBasePath();
      if (dialog) {
        if (typeof dialog.showOpenDialog === "function") {
          const result = await dialog.showOpenDialog({
            title: "\u9009\u62E9 PDF \u6279\u91CF\u5BFC\u51FA\u4FDD\u5B58\u76EE\u5F55",
            defaultPath,
            properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
            buttonLabel: "\u786E\u8BA4\u5BFC\u51FA\u81F3\u6B64\u76EE\u5F55"
          });
          if (result && !result.canceled && result.filePaths?.length > 0) {
            return result.filePaths[0];
          }
          return null;
        }
        if (typeof dialog.showOpenDialogSync === "function") {
          const syncResult = dialog.showOpenDialogSync({
            title: "\u9009\u62E9 PDF \u6279\u91CF\u5BFC\u51FA\u4FDD\u5B58\u76EE\u5F55",
            defaultPath,
            properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
            buttonLabel: "\u786E\u8BA4\u5BFC\u51FA\u81F3\u6B64\u76EE\u5F55"
          });
          if (syncResult && Array.isArray(syncResult) && syncResult.length > 0) {
            return syncResult[0];
          }
          return null;
        }
      }
      new import_obsidian.Notice("\u274C \u65E0\u6CD5\u8C03\u8D77\u7CFB\u7EDF\u6587\u4EF6\u5939\u9009\u62E9\u7A97\u53E3\uFF0C\u8BF7\u5207\u6362\u4E3A\u300C\u6307\u5B9A\u56FA\u5B9A\u4FDD\u5B58\u76EE\u5F55\u300D\u6216\u300C\u540C\u76EE\u5F55\u300D\u6A21\u5F0F");
      return null;
    } catch (err) {
      console.error("[BatchPDF] \u6253\u5F00\u6587\u4EF6\u5939\u9009\u62E9\u7A97\u53E3\u51FA\u9519:", err);
      new import_obsidian.Notice("\u274C \u6253\u5F00\u76EE\u5F55\u9009\u62E9\u5BF9\u8BDD\u6846\u51FA\u9519\uFF0C\u5DF2\u4E2D\u6B62\u5BFC\u51FA");
      return null;
    }
  }
  showProgressNotice(message, current, total) {
    if (!this.settings.showProgress)
      return;
    const safeTotal = Math.max(1, total);
    const pct = Math.min(100, Math.max(0, Math.round(current / safeTotal * 100)));
    const barBlocks = Math.round(pct / 10);
    const bar = "\u2588".repeat(barBlocks) + "\u2591".repeat(10 - barBlocks);
    const content = `\u{1F4C4} [${bar}] ${pct}%
${message}`;
    if (this.progressNotice && this.progressTextEl) {
      this.progressTextEl.setText(content);
    } else {
      this.progressNotice = new import_obsidian.Notice("", 0);
      const container = this.progressNotice.noticeEl;
      if (container) {
        container.empty();
        this.progressTextEl = container.createDiv({ text: content });
        this.progressTextEl.style.whiteSpace = "pre-line";
        const btnWrap = container.createDiv();
        btnWrap.style.marginTop = "8px";
        const cancelBtn = btnWrap.createEl("button", { text: "\u23F9 \u53D6\u6D88\u5BFC\u51FA" });
        cancelBtn.style.fontSize = "12px";
        cancelBtn.style.cursor = "pointer";
        cancelBtn.addEventListener("click", () => {
          this.requestCancel();
          cancelBtn.disabled = true;
          cancelBtn.setText("\u6B63\u5728\u53D6\u6D88\u2026");
        });
      } else {
        this.progressNotice.setMessage(content);
      }
    }
  }
  hideProgressNotice() {
    if (this.progressNotice) {
      this.progressNotice.hide();
      this.progressNotice = null;
    }
    this.progressTextEl = null;
  }
  sleep(ms) {
    if (ms <= 0 || this.isCancelled)
      return Promise.resolve();
    return new Promise((resolve) => {
      const onCancel = () => {
        clearTimeout(timer);
        this.cancelResolvers.delete(onCancel);
        resolve();
      };
      const timer = setTimeout(() => {
        this.cancelResolvers.delete(onCancel);
        resolve();
      }, ms);
      this.cancelResolvers.add(onCancel);
    });
  }
  async loadSettings() {
    this.settings = sanitizeSettings(await this.loadData());
  }
  async saveSettings() {
    this.settings = sanitizeSettings(this.settings);
    await this.saveData(this.settings);
  }
};
var BatchExportSettingTab = class extends import_obsidian.PluginSettingTab {
  plugin;
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    new import_obsidian.Setting(containerEl).setName("Batch PDF Export (\u539F\u751F\u6279\u91CF\u589E\u5F3A)").setDesc(
      "\u57FA\u4E8E Obsidian \u5B98\u65B9\u6838\u5FC3\u63D2\u4EF6\u300C\u5BFC\u51FA PDF\u300D\u7684\u6279\u91CF\u589E\u5F3A\u5DE5\u5177\u3002\u65E0\u754C\u9762\u5F39\u7A97\u6253\u6270\uFF0C\u4E00\u952E\u81EA\u52A8\u6279\u91CF\u5904\u7406\u6587\u4EF6\u5939\u6216\u591A\u9009\u7B14\u8BB0\u3002"
    ).setHeading();
    new import_obsidian.Setting(containerEl).setName("\u{1F4C1} \u5BFC\u51FA\u8DEF\u5F84\u4E0E\u76EE\u6807\u7B56\u7565").setHeading();
    new import_obsidian.Setting(containerEl).setName("\u5BFC\u51FA\u8DEF\u5F84\u6A21\u5F0F").setDesc("\u9009\u62E9\u5BFC\u51FA\u7684 PDF \u6587\u4EF6\u4FDD\u5B58\u4F4D\u7F6E\u3002\u652F\u6301\u4E0E\u6E90\u6587\u4EF6\u540C\u76EE\u5F55\u3001\u6307\u5B9A\u56FA\u5B9A\u76EE\u5F55\u6216\u6BCF\u6B21\u8BE2\u95EE\u3002").addDropdown(
      (drop) => drop.addOptions({
        "same-dir": "\u4E0E Markdown \u6E90\u6587\u4EF6\u540C\u76EE\u5F55\uFF08\u5C31\u5730\u4FDD\u5B58\uFF09",
        "custom-dir": "\u6307\u5B9A\u56FA\u5B9A\u4FDD\u5B58\u76EE\u5F55",
        "ask-each-time": "\u6BCF\u6B21\u6279\u91CF\u5BFC\u51FA\u524D\u5F39\u51FA\u9009\u62E9\u76EE\u5F55"
      }).setValue(this.plugin.settings.exportMode).onChange(async (val) => {
        this.plugin.settings.exportMode = val;
        await this.plugin.saveSettings();
        this.display();
      })
    );
    if (this.plugin.settings.exportMode === "custom-dir") {
      new import_obsidian.Setting(containerEl).setName("\u56FA\u5B9A\u5BFC\u51FA\u7EDD\u5BF9\u8DEF\u5F84").setDesc("\u586B\u5199\u6216\u9009\u62E9 PDF \u4FDD\u5B58\u7684\u76EE\u6807\u6587\u4EF6\u5939\u7EDD\u5BF9\u8DEF\u5F84\uFF08\u4F8B\u5982 /Users/yourname/Documents/PDFs\uFF09").addText(
        (txt) => txt.setPlaceholder("/path/to/export/dir").setValue(this.plugin.settings.customExportPath).onChange(async (val) => {
          this.plugin.settings.customExportPath = val.trim();
          await this.plugin.saveSettings();
        })
      ).addButton(
        (btn) => btn.setButtonText("\u6D4F\u89C8\u9009\u62E9\u2026").setIcon("folder").onClick(async () => {
          const selected = await this.plugin.selectDirectoryDialog();
          if (selected) {
            this.plugin.settings.customExportPath = selected;
            await this.plugin.saveSettings();
            this.display();
          }
        })
      );
    }
    if (this.plugin.settings.exportMode !== "same-dir") {
      new import_obsidian.Setting(containerEl).setName("\u4FDD\u6301\u539F\u59CB\u76EE\u5F55\u7ED3\u6784").setDesc("\u5F00\u542F\u540E\uFF0C\u5BFC\u51FA\u65F6\u5728\u76EE\u6807\u6587\u4EF6\u5939\u5185\u81EA\u52A8\u521B\u5EFA\u6E90\u7B14\u8BB0\u5728 Vault \u4E2D\u7684\u76F8\u5BF9\u5C42\u7EA7\u5B50\u6587\u4EF6\u5939").addToggle(
        (toggle) => toggle.setValue(this.plugin.settings.preserveStructure).onChange(async (val) => {
          this.plugin.settings.preserveStructure = val;
          await this.plugin.saveSettings();
        })
      );
    }
    new import_obsidian.Setting(containerEl).setName("\u8DF3\u8FC7\u5DF2\u5B58\u5728\u7684 PDF \u6587\u4EF6").setDesc("\u5F00\u542F\u540E\uFF0C\u82E5\u53D1\u73B0\u76EE\u6807\u8DEF\u5F84\u5DF2\u5B58\u5728\u6709\u6548\u540C\u540D PDF\uFF0C\u5219\u8DF3\u8FC7\u5BFC\u51FA\uFF08\u589E\u91CF\u5BFC\u51FA\u6A21\u5F0F\uFF09").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.skipExisting).onChange(async (val) => {
        this.plugin.settings.skipExisting = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u{1F4C4} PDF \u6253\u5370\u4E0E\u6392\u7248\u89C4\u5219 (\u540C\u6B65\u539F\u751F\u53C2\u6570)").setHeading();
    new import_obsidian.Setting(containerEl).setName("\u7EB8\u5F20\u5C3A\u5BF8 (Page Size)").setDesc("\u9009\u62E9\u6253\u5370\u6392\u7248\u7684\u7EB8\u5F20\u89C4\u683C").addDropdown(
      (drop) => drop.addOptions({
        A4: "A4 (\u56FD\u9645\u901A\u7528\u6807\u51C6)",
        A3: "A3",
        Letter: "US Letter",
        Legal: "US Legal",
        Tabloid: "Tabloid"
      }).setValue(this.plugin.settings.pageSize).onChange(async (val) => {
        this.plugin.settings.pageSize = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u9875\u9762\u65B9\u5411").setDesc("\u5F00\u542F\u540E\u4EE5\u6A2A\u5411 (Landscape) \u5BFC\u51FA").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.landscape).onChange(async (val) => {
        this.plugin.settings.landscape = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u9875\u8FB9\u8DDD (Margins)").setDesc("\u9009\u62E9\u9875\u8FB9\u8DDD\u9884\u8BBE").addDropdown(
      (drop) => drop.addOptions({
        "0": "\u9ED8\u8BA4\u8FB9\u8DDD (Default)",
        "1": "\u65E0\u8FB9\u8DDD (None)",
        "2": "\u7D27\u51D1\u5FAE\u8FB9\u8DDD (Minimal)"
      }).setValue(this.plugin.settings.marginType).onChange(async (val) => {
        this.plugin.settings.marginType = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u7F29\u653E\u6BD4\u4F8B (Downscale Percent)").setDesc("\u9875\u9762\u5185\u5BB9\u6E32\u67D3\u7F29\u653E\u767E\u5206\u6BD4 (10% - 100%)").addSlider(
      (slider) => slider.setLimits(10, 100, 5).setValue(this.plugin.settings.scalePercent).setDynamicTooltip().onChange(async (val) => {
        this.plugin.settings.scalePercent = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5728\u9996\u9875\u9876\u90E8\u5305\u542B\u6587\u4EF6\u540D").setDesc("\u5F00\u542F\u540E\u5728 PDF \u9875\u9762\u6700\u5F00\u59CB\u6E32\u67D3\u7B14\u8BB0\u6807\u9898 (H1)").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeName).onChange(async (val) => {
        this.plugin.settings.includeName = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u2699\uFE0F \u961F\u5217\u63A7\u5236\u4E0E\u901A\u77E5\u53CD\u9988").setHeading();
    new import_obsidian.Setting(containerEl).setName("\u5305\u542B\u5B50\u6587\u4EF6\u5939").setDesc("\u5BFC\u51FA\u6574\u4E2A\u6587\u4EF6\u5939\u65F6\uFF0C\u662F\u5426\u9012\u5F52\u5305\u542B\u6240\u6709\u5B50\u76EE\u5F55\u4E2D\u7684 Markdown \u7B14\u8BB0").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.includeSubfolders).onChange(async (val) => {
        this.plugin.settings.includeSubfolders = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u6587\u4EF6\u95F4\u9694\u5EF6\u8FDF (\u6BEB\u79D2)").setDesc("\u6BCF\u7BC7\u7B14\u8BB0\u5BFC\u51FA\u4E4B\u95F4\u7684\u5B89\u5168\u95F4\u9694\u7F13\u51B2\uFF08\u9ED8\u8BA4 500ms\uFF0C\u786E\u4FDD\u540E\u53F0\u9690\u85CF\u7A97\u53E3\u5B8C\u6210\u91CA\u653E\uFF09").addSlider(
      (slider) => slider.setLimits(100, 3e3, 100).setValue(this.plugin.settings.queueDelay).setDynamicTooltip().onChange(async (val) => {
        this.plugin.settings.queueDelay = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5355\u7BC7\u5BFC\u51FA\u8D85\u65F6 (\u79D2)").setDesc(
      "\u5355\u7BC7\u7B14\u8BB0\u7B49\u5F85\u539F\u751F PDF \u6E32\u67D3\u7684\u6700\u5927\u8D85\u65F6\u65F6\u95F4\uFF08\u9ED8\u8BA4 30 \u79D2\uFF0C\u8D85\u65F6\u540E\u8DF3\u8FC7\u5E76\u8BB0\u5F55\u5931\u8D25\uFF0C\u907F\u514D\u961F\u5217\u5361\u6B7B\uFF09"
    ).addSlider(
      (slider) => slider.setLimits(10, 120, 5).setValue(this.plugin.settings.exportTimeoutSec).setDynamicTooltip().onChange(async (val) => {
        this.plugin.settings.exportTimeoutSec = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5B9E\u65F6\u8FDB\u5EA6\u901A\u77E5").setDesc("\u5BFC\u51FA\u65F6\u663E\u793A\u5B9E\u65F6\u8FDB\u5EA6\u6761\u3001\u5B8C\u6210\u767E\u5206\u6BD4\u4E0E\u5269\u4F59\u65F6\u95F4\u9884\u4F30").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.showProgress).onChange(async (val) => {
        this.plugin.settings.showProgress = val;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5B8C\u6210\u540E\u6253\u5F00\u76EE\u5F55").setDesc("\u5168\u90E8\u5BFC\u51FA\u6210\u529F\u540E\u5728\u7CFB\u7EDF Finder / \u8D44\u6E90\u7BA1\u7406\u5668\u4E2D\u9AD8\u4EAE\u6253\u5F00\u76EE\u6807\u76EE\u5F55").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.openDirAfterExport).onChange(async (val) => {
        this.plugin.settings.openDirAfterExport = val;
        await this.plugin.saveSettings();
      })
    );
  }
};
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  DEFAULT_SETTINGS,
  buildPrintOptions,
  disambiguatePdfPath,
  expandHomeDir,
  extractSelectedPathsFromExplorerView,
  findPrintableMarkdownLeaf,
  formatDuration,
  formatEtaSeconds,
  formatEtaText,
  isNonEmptyFile,
  isValidPdfFile,
  sanitizeSettings,
  verifyExportedPdf
});
