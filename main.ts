import {
  App,
  Menu,
  Modal,
  Notice,
  Platform,
  Plugin,
  PluginSettingTab,
  Setting,
  TAbstractFile,
  TFile,
  TFolder,
  WorkspaceLeaf,
} from "obsidian";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";

export type ExportPathMode = "same-dir" | "custom-dir" | "ask-each-time";
export type PageSizeOption = "A4" | "A3" | "Letter" | "Legal" | "Tabloid";
export type MarginTypeOption = "0" | "1" | "2";

export interface BatchExportSettings {
  exportMode: ExportPathMode;
  customExportPath: string;
  preserveStructure: boolean;
  includeSubfolders: boolean;
  skipExisting: boolean;
  queueDelay: number;
  exportTimeoutSec: number;
  showProgress: boolean;
  openDirAfterExport: boolean;
  pageSize: PageSizeOption;
  landscape: boolean;
  marginType: MarginTypeOption;
  scalePercent: number;
  includeName: boolean;
}

export interface FileStatSnapshot {
  mtimeMs: number;
  size: number;
}

export const DEFAULT_SETTINGS: BatchExportSettings = {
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
  includeName: false,
};

const VALID_EXPORT_MODES = new Set<ExportPathMode>(["same-dir", "custom-dir", "ask-each-time"]);
const VALID_PAGE_SIZES = new Set<PageSizeOption>(["A4", "A3", "Letter", "Legal", "Tabloid"]);
const VALID_MARGIN_TYPES = new Set<MarginTypeOption>(["0", "1", "2"]);

const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // %PDF-

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (value === null || value === undefined || typeof value === "boolean") return fallback;
  if (typeof value === "string" && value.trim() === "") return fallback;
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function sanitizeSettings(raw: unknown): BatchExportSettings {
  const input = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const exportMode = VALID_EXPORT_MODES.has(input.exportMode as ExportPathMode)
    ? (input.exportMode as ExportPathMode)
    : DEFAULT_SETTINGS.exportMode;

  const pageSize = VALID_PAGE_SIZES.has(input.pageSize as PageSizeOption)
    ? (input.pageSize as PageSizeOption)
    : DEFAULT_SETTINGS.pageSize;

  const rawMargin = input.marginType != null ? String(input.marginType) : "";
  const marginType = VALID_MARGIN_TYPES.has(rawMargin as MarginTypeOption)
    ? (rawMargin as MarginTypeOption)
    : DEFAULT_SETTINGS.marginType;

  return {
    exportMode,
    customExportPath:
      typeof input.customExportPath === "string"
        ? input.customExportPath.trim()
        : DEFAULT_SETTINGS.customExportPath,
    preserveStructure:
      typeof input.preserveStructure === "boolean"
        ? input.preserveStructure
        : DEFAULT_SETTINGS.preserveStructure,
    includeSubfolders:
      typeof input.includeSubfolders === "boolean"
        ? input.includeSubfolders
        : DEFAULT_SETTINGS.includeSubfolders,
    skipExisting:
      typeof input.skipExisting === "boolean" ? input.skipExisting : DEFAULT_SETTINGS.skipExisting,
    queueDelay: clampInt(input.queueDelay, 0, 10000, DEFAULT_SETTINGS.queueDelay),
    exportTimeoutSec: clampInt(input.exportTimeoutSec, 5, 300, DEFAULT_SETTINGS.exportTimeoutSec),
    showProgress:
      typeof input.showProgress === "boolean" ? input.showProgress : DEFAULT_SETTINGS.showProgress,
    openDirAfterExport:
      typeof input.openDirAfterExport === "boolean"
        ? input.openDirAfterExport
        : DEFAULT_SETTINGS.openDirAfterExport,
    pageSize,
    landscape: typeof input.landscape === "boolean" ? input.landscape : DEFAULT_SETTINGS.landscape,
    marginType,
    scalePercent: clampInt(input.scalePercent, 10, 100, DEFAULT_SETTINGS.scalePercent),
    includeName:
      typeof input.includeName === "boolean" ? input.includeName : DEFAULT_SETTINGS.includeName,
  };
}

export function expandHomeDir(inputPath: string): string {
  const trimmed = inputPath.trim();
  if (!trimmed) return "";
  if (trimmed === "~") return os.homedir();
  if (trimmed.startsWith("~/") || trimmed.startsWith("~\\")) {
    return path.join(os.homedir(), trimmed.slice(2));
  }
  return trimmed;
}

export function disambiguatePdfPath(
  desiredPath: string,
  usedPaths: Set<string>,
  caseInsensitive: boolean = Boolean(Platform.isWin || Platform.isMacOS)
): string {
  const toKey = (p: string) => (caseInsensitive ? p.toLowerCase() : p);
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

export function formatDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  if (sec < 60) return `${sec}s`;
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${mins}m ${String(remSec).padStart(2, "0")}s`;
}

export function formatEtaSeconds(
  processedCount: number,
  processedElapsedMs: number,
  remainingFiles: number
): string | number {
  if (processedCount <= 0 || remainingFiles <= 0) return "—";
  const avgMs = processedElapsedMs / processedCount;
  return Math.max(1, Math.ceil((avgMs * remainingFiles) / 1000));
}

export function formatEtaText(
  processedCount: number,
  processedElapsedMs: number,
  remainingFiles: number
): string {
  const eta = formatEtaSeconds(processedCount, processedElapsedMs, remainingFiles);
  return typeof eta === "number" ? formatDuration(eta) : eta;
}

export function isNonEmptyFile(filePath: string): boolean {
  try {
    if (!fs.existsSync(filePath)) return false;
    const stat = fs.statSync(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

export function isValidPdfFile(filePath: string): boolean {
  let fd: number | null = null;
  try {
    if (!fs.existsSync(filePath)) return false;
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < PDF_MAGIC_BYTES.length) return false;

    const header = new Uint8Array(PDF_MAGIC_BYTES.length);
    fd = fs.openSync(filePath, "r");
    const bytesRead = fs.readSync(fd, header, 0, PDF_MAGIC_BYTES.length, 0);
    if (bytesRead < PDF_MAGIC_BYTES.length) return false;
    for (let i = 0; i < PDF_MAGIC_BYTES.length; i++) {
      if (header[i] !== PDF_MAGIC_BYTES[i]) return false;
    }
    return true;
  } catch {
    return false;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close error
      }
    }
  }
}

export function verifyExportedPdf(
  filePath: string,
  prevStat?: FileStatSnapshot | null
): boolean {
  if (!isValidPdfFile(filePath)) return false;
  if (!prevStat) return true;
  try {
    const stat = fs.statSync(filePath);
    return stat.mtimeMs !== prevStat.mtimeMs || stat.size !== prevStat.size;
  } catch {
    return false;
  }
}

export function buildPrintOptions(
  settings: BatchExportSettings,
  officialPdfSettings: Record<string, any> | null | undefined,
  outputPath: string
): Record<string, any> {
  const official = officialPdfSettings || {};
  const parsedMargin = parseInt(String(settings.marginType || official.margin || "0"), 10);
  const marginTypeNum = Number.isNaN(parsedMargin) ? 0 : parsedMargin;
  const scaleFactorNum = clampInt(
    settings.scalePercent || official.downscalePercent || 100,
    10,
    100,
    100
  );

  const options: Record<string, any> = {
    filepath: outputPath,
    pageSize: settings.pageSize || official.pageSize || "A4",
    landscape: settings.landscape ?? official.landscape ?? false,
    marginsType: marginTypeNum,
    scaleFactor: scaleFactorNum,
    scale: Math.max(0.1, Math.min(2, scaleFactorNum / 100)),
    includeName: settings.includeName ?? official.includeName ?? false,
    open: false, // 批量导出严禁自动打开每个 PDF
  };

  if (marginTypeNum === 1) {
    options.margins = { marginType: "none", top: 0, left: 0, bottom: 0, right: 0 };
  } else if (marginTypeNum === 2) {
    options.margins = { marginType: "minimum", top: 0.2, left: 0.2, bottom: 0.2, right: 0.2 };
  }

  return options;
}

export function extractSelectedPathsFromExplorerView(view: any): string[] {
  if (!view || typeof view !== "object") return [];

  const paths: string[] = [];
  const seen = new Set<string>();
  const pushPath = (candidate: unknown) => {
    if (typeof candidate === "string" && candidate.length > 0 && !seen.has(candidate)) {
      seen.add(candidate);
      paths.push(candidate);
    }
  };

  // Obsidian 1.5+ File Explorer 使用 tree.selectedDoms (Set<{ file: TAbstractFile }>)
  const selectedDoms = view.tree?.selectedDoms;
  if (selectedDoms && typeof selectedDoms[Symbol.iterator] === "function") {
    for (const dom of selectedDoms) {
      pushPath(dom?.file?.path ?? dom?.path);
    }
  }

  // 兼容旧版本或其他文件树视图的选区字段
  const legacyCollections = [view.selectedFiles, view.selectedItems, view.selection];
  for (const collection of legacyCollections) {
    if (!collection || typeof collection[Symbol.iterator] !== "function") continue;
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

export function findPrintableMarkdownLeaf(workspace: any): WorkspaceLeaf | null {
  if (!workspace) return null;

  const isPrintableLeaf = (leaf: any): leaf is WorkspaceLeaf =>
    Boolean(leaf?.view && typeof leaf.view.printToPdf === "function");

  // 优先复用当前已激活的 Markdown 视图（避免命中 Obsidian 1.7.2+ 的 DeferredView）
  const activeLeaf = workspace.activeLeaf;
  if (activeLeaf?.view?.getViewType?.() === "markdown" && isPrintableLeaf(activeLeaf)) {
    return activeLeaf;
  }

  const markdownLeaves: WorkspaceLeaf[] =
    typeof workspace.getLeavesOfType === "function" ? workspace.getLeavesOfType("markdown") : [];
  for (const leaf of markdownLeaves) {
    if (isPrintableLeaf(leaf)) {
      return leaf;
    }
  }

  return null;
}

function compareNamesNaturally(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export default class BatchPdfExportPlugin extends Plugin {
  declare settings: BatchExportSettings;
  private progressNotice: Notice | null = null;
  private progressTextEl: HTMLElement | null = null;
  private nativeExportModalClass: any = null;
  private isExporting = false;
  private isCancelled = false;
  private cancelResolvers: Set<() => void> = new Set();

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

  private requestCancel(): void {
    this.isCancelled = true;
    for (const resolve of this.cancelResolvers) {
      resolve();
    }
    this.cancelResolvers.clear();
  }

  // ─── Commands ───────────────────────────────────────────────────────────────

  private registerCommands() {
    this.addCommand({
      id: "batch-export-selected-to-pdf",
      name: "批量导出选中的文件/文件夹为 PDF",
      checkCallback: (checking: boolean) => {
        const selected = this.getCurrentlySelectedFiles();
        const files = this.resolveSelectedItems(selected);
        if (!files.length) return false;
        if (!checking) {
          this.executeBatchExport(files);
        }
        return true;
      },
    });

    this.addCommand({
      id: "export-active-note-to-pdf",
      name: "导出当前活动笔记为 PDF",
      checkCallback: (checking: boolean) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile || activeFile.extension !== "md") return false;
        if (!checking) {
          this.executeBatchExport([activeFile]);
        }
        return true;
      },
    });
  }

  // ─── File Explorer Context Menus ───────────────────────────────────────────

  private registerFileMenu() {
    // 监听单个文件/文件夹右键事件
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu: Menu, file: TAbstractFile, source: string) => {
        // 场景 1：仅在左侧文件树右键菜单触发时，检查多选集合，避免干扰编辑器/标签页的单篇菜单
        if (source === "file-explorer-context-menu") {
          const selectedFiles = this.getCurrentlySelectedFiles();
          if (selectedFiles.length > 1 && selectedFiles.some((f) => f.path === file.path)) {
            const resolvedFiles = this.resolveSelectedItems(selectedFiles);
            if (!resolvedFiles.length) return;

            menu.addSeparator();
            menu.addItem((item) =>
              item
                .setTitle(`📄 批量导出选中的 ${resolvedFiles.length} 篇笔记为 PDF`)
                .setIcon("file-down")
                .setSection("action")
                .onClick(() => this.executeBatchExport(resolvedFiles))
            );
            return;
          }
        }

        // 场景 2：右键单个文件夹
        if (file instanceof TFolder) {
          const folderFiles = this.collectMarkdownFilesFromFolder(file);
          menu.addSeparator();
          menu.addItem((item) =>
            item
              .setTitle(`📁 批量导出此文件夹内所有笔记为 PDF (${folderFiles.length} 篇)`)
              .setIcon("folder-down")
              .setSection("action")
              .onClick(() => {
                if (!folderFiles.length) {
                  new Notice("⚠️ 该文件夹中没有找到任何 Markdown 笔记");
                  return;
                }
                this.executeBatchExport(folderFiles);
              })
          );
          return;
        }

        // 场景 3：右键单个 md 文件
        if (file instanceof TFile && file.extension === "md") {
          menu.addSeparator();
          menu.addItem((item) =>
            item
              .setTitle("📄 导出为 PDF (原生批量增强)")
              .setIcon("file-down")
              .setSection("action")
              .onClick(() => this.executeBatchExport([file]))
          );
        }
      })
    );

    // 监听多选菜单事件 (Obsidian 原生多选支持)
    this.registerEvent(
      this.app.workspace.on("files-menu", (menu: Menu, files: TAbstractFile[]) => {
        if (!files || files.length <= 1) return;

        // 展开包含的文件夹与文件
        const resolvedFiles = this.resolveSelectedItems(files);
        if (!resolvedFiles.length) return;

        menu.addSeparator();
        menu.addItem((item) =>
          item
            .setTitle(`📄 批量导出选中的 ${resolvedFiles.length} 篇笔记为 PDF`)
            .setIcon("file-down")
            .setSection("action")
            .onClick(() => this.executeBatchExport(resolvedFiles))
        );
      })
    );
  }

  // ─── Batch Export Core Pipeline ───────────────────────────────────────────

  async executeBatchExport(items: TAbstractFile[]): Promise<void> {
    if (!Platform.isDesktop) {
      new Notice("⚠️ 批量导出 PDF 仅支持桌面端 Obsidian");
      return;
    }

    if (this.isExporting) {
      new Notice("⏳ 已有批量导出任务正在进行中，请等待完成或先取消");
      return;
    }

    const files = this.resolveSelectedItems(items);
    if (!files.length) {
      new Notice("⚠️ 没有找到可导出的 Markdown 笔记");
      return;
    }

    this.isExporting = true;
    this.isCancelled = false;

    try {
      // 确定目标基础路径
      let targetBaseDir: string | null = null;
      const vaultBasePath = this.getVaultBasePath();

      if (this.settings.exportMode === "same-dir") {
        if (!vaultBasePath) {
          new Notice("❌ 无法获取当前 Vault 的本地磁盘路径，已中止导出");
          return;
        }
      } else if (this.settings.exportMode === "custom-dir") {
        targetBaseDir = expandHomeDir(this.settings.customExportPath);
        if (!targetBaseDir) {
          new Notice("❌ 未设置固定导出路径，请在插件设置中填写或切换为其他模式");
          return;
        }
        if (fs.existsSync(targetBaseDir) && !fs.statSync(targetBaseDir).isDirectory()) {
          new Notice(`❌ 指定导出路径不是文件夹: ${targetBaseDir}`);
          return;
        }
        if (!fs.existsSync(targetBaseDir)) {
          try {
            fs.mkdirSync(targetBaseDir, { recursive: true });
          } catch (e) {
            console.error("[BatchPDF] 无法创建导出目录:", e);
            new Notice(`❌ 无法创建指定导出目录: ${targetBaseDir}`);
            return;
          }
        }
      } else if (this.settings.exportMode === "ask-each-time") {
        targetBaseDir = await this.selectDirectoryDialog();
        if (!targetBaseDir || this.isCancelled) {
          new Notice("⚠️ 已取消导出");
          return;
        }
      }

      // 预热获取官方原生导出 PDF 的底层 Modal 类
      const modalClass = await this.resolveNativeExportModalClass(files[0]);
      if (this.isCancelled) {
        return;
      }
      if (!modalClass) {
        new Notice(
          "❌ 无法挂钩 Obsidian 原生 PDF 导出核心插件，请确认已在核心插件中启用「导出 PDF」"
        );
        return;
      }

      new Notice(`🚀 开始批量导出 ${files.length} 篇笔记为 PDF…`, 3000);

      let successCount = 0;
      let skippedCount = 0;
      let failedCount = 0;
      let firstExportedDir: string | null = null;
      const failedFiles: string[] = [];
      const usedOutputPaths = new Set<string>();
      const startTime = Date.now();
      let processedCount = 0;
      let processedElapsedMs = 0;

      for (let i = 0; i < files.length; i++) {
        if (this.isCancelled) {
          break;
        }

        const file = files[i];
        const curIndex = i + 1;

        let outputPath: string;
        try {
          const desiredPath = this.computeDesiredOutputPath(file, vaultBasePath, targetBaseDir);
          outputPath = disambiguatePdfPath(desiredPath, usedOutputPaths);
        } catch (err) {
          console.error(`[BatchPDF] 计算导出路径出错 [${file.path}]:`, err);
          failedCount++;
          failedFiles.push(file.basename);
          continue;
        }

        // 如果开启了“跳过已存在文件”（仅跳过包含有效 %PDF- 头部的非空 PDF）
        if (this.settings.skipExisting && isValidPdfFile(outputPath)) {
          skippedCount++;
          if (curIndex === 1 || curIndex === files.length || curIndex % 20 === 0) {
            const elapsedText = formatDuration((Date.now() - startTime) / 1000);
            const etaText = formatEtaText(processedCount, processedElapsedMs, files.length - curIndex);
            this.showProgressNotice(
              `[${curIndex}/${files.length}] 已跳过：${file.basename}.pdf\n⏱ 已耗时 ${elapsedText} / 预计剩余 ${etaText}`,
              curIndex,
              files.length
            );
          }
          continue;
        }

        const elapsedText = formatDuration((Date.now() - startTime) / 1000);
        const etaText = formatEtaText(processedCount, processedElapsedMs, files.length - i);
        this.showProgressNotice(
          `[${curIndex}/${files.length}] 正在导出：${file.basename}.pdf\n⏱ 已耗时 ${elapsedText} / 预计剩余 ${etaText}`,
          curIndex,
          files.length
        );

        // 执行单个导出（使用官方核心插件同一渲染通道与 IPC 引擎）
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
          console.error(`[BatchPDF] 导出笔记出错 [${file.path}]:`, err);
          failedCount++;
          failedFiles.push(file.basename);
        } finally {
          processedCount++;
          processedElapsedMs += Date.now() - fileStart;
        }

        // 队列缓冲休眠（可被取消按钮即时打断），避免 Electron 打印渲染通道过载
        if (!this.isCancelled && i < files.length - 1 && this.settings.queueDelay > 0) {
          await this.sleep(this.settings.queueDelay);
        }
      }

      // 总结反馈通知
      const prefix = this.isCancelled ? "⏹️ 批量导出已取消！" : "🎉 批量导出完成！";
      let summaryMsg = `${prefix}\n✅ 成功：${successCount} 篇`;
      if (skippedCount > 0) {
        summaryMsg += `\n⏭️ 跳过（已存在）：${skippedCount} 篇`;
      }
      if (failedCount > 0) {
        const preview =
          failedFiles.length > 8
            ? `${failedFiles.slice(0, 8).join(", ")} 等 ${failedFiles.length} 篇`
            : failedFiles.join(", ");
        summaryMsg += `\n❌ 失败：${failedCount} 篇 (${preview})`;
      }
      new Notice(summaryMsg, 9000);

      // 完成后是否打开目录
      if (!this.isCancelled && successCount > 0 && this.settings.openDirAfterExport && Platform.isDesktop) {
        try {
          const openTarget = targetBaseDir || firstExportedDir;
          if (openTarget) {
            const electron = this.getElectron();
            if (electron?.shell?.openPath) {
              const openErr = await electron.shell.openPath(openTarget);
              if (openErr) {
                console.warn("[BatchPDF] 无法自动打开导出目录:", openErr);
              }
            }
          }
        } catch (e) {
          console.warn("[BatchPDF] 无法自动打开导出目录:", e);
        }
      }
    } finally {
      this.isExporting = false;
      this.isCancelled = false;
      this.cancelResolvers.clear();
      this.hideProgressNotice();
    }
  }

  private computeDesiredOutputPath(
    file: TFile,
    vaultBasePath: string,
    targetBaseDir: string | null
  ): string {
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
  private async resolveNativeExportModalClass(sampleFile: TFile): Promise<any> {
    if (this.nativeExportModalClass) {
      return this.nativeExportModalClass;
    }

    let targetLeaf: WorkspaceLeaf | null = findPrintableMarkdownLeaf(this.app.workspace);
    let openedTempLeaf = false;

    if (!targetLeaf) {
      // 临时在后台打开一个 leaf 以挂钩类引用
      targetLeaf = this.app.workspace.getLeaf("tab");
      await targetLeaf.openFile(sampleFile);
      openedTempLeaf = true;
      await this.sleep(300);
    }

    const view = targetLeaf?.view as any;
    if (!view || typeof view.printToPdf !== "function") {
      console.error("[BatchPDF] 当前 View 未提供 printToPdf 方法:", view);
      if (openedTempLeaf && targetLeaf) targetLeaf.detach();
      return null;
    }

    // 关键拦截：直接对官方导出的 Modal 原型 open 进行挂钩
    // 仅拦截带 printToPdf 方法的导出弹窗实例，其他弹窗正常放行，防止误捕获无关类
    let capturedInstance: any = null;
    const originalModalOpen = Modal.prototype.open;

    Modal.prototype.open = function (this: any) {
      if (!capturedInstance && typeof this?.printToPdf === "function") {
        capturedInstance = this;
        return this; // 阻断实际界面渲染，不向 DOM 添加元素
      }
      return originalModalOpen.call(this);
    };

    try {
      view.printToPdf();
    } catch (e) {
      console.warn("[BatchPDF] 挂钩 printToPdf 捕获时发生异常:", e);
    } finally {
      // 无论成功与否，立即恢复原生 Modal 原型
      Modal.prototype.open = originalModalOpen;
      if (openedTempLeaf && targetLeaf) {
        targetLeaf.detach();
      }
    }

    if (
      capturedInstance &&
      typeof capturedInstance.constructor === "function" &&
      typeof capturedInstance.printToPdf === "function"
    ) {
      this.nativeExportModalClass = capturedInstance.constructor;
      console.log("[BatchPDF] 成功挂钩官方原生 ExportPdfModalClass");
      return this.nativeExportModalClass;
    }

    console.error("[BatchPDF] 未能捕获到包含 printToPdf 方法的 ExportPdfModal 实例");
    return null;
  }

  /**
   * 直接驱动官方原生 ExportPdfModal 的 printToPdf 渲染与保存引擎
   */
  private async exportFileUsingNativeModal(
    ModalClass: any,
    file: TFile,
    outputPath: string
  ): Promise<boolean> {
    // 确保目标文件的父目录存在
    const targetDir = path.dirname(outputPath);
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    // 记录导出前的旧文件快照，防止覆盖失败时误将旧文件判定为成功
    let prevStat: FileStatSnapshot | null = null;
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

    // 读取官方配置作为底色，优先以本插件设置为准
    const officialPdfSettings = (this.app.vault as any).getConfig?.("pdfExportSettings") || {};
    const options = buildPrintOptions(this.settings, officialPdfSettings, outputPath);

    const timeoutMs = Math.max(5000, (this.settings.exportTimeoutSec || 30) * 1000);
    const modal = new ModalClass(this.app, file);
    let timerId: ReturnType<typeof setTimeout> | null = null;

    try {
      const printPromise = Promise.resolve().then(() => modal.printToPdf(options));
      // 防止超时后底层 Promise 晚到 reject 造成 UnhandledPromiseRejection
      printPromise.catch(() => undefined);

      await Promise.race([
        printPromise,
        new Promise<never>((_, reject) => {
          timerId = setTimeout(
            () => reject(new Error(`PDF 导出超时 (${Math.round(timeoutMs / 1000)}s)`)),
            timeoutMs
          );
        }),
      ]);

      return verifyExportedPdf(outputPath, prevStat);
    } catch (err) {
      console.error(`[BatchPDF] 原生导出方法执行出错 [${file.path}]:`, err);
      return false;
    } finally {
      if (timerId !== null) clearTimeout(timerId);
    }
  }

  // ─── File & Electron Utilities ────────────────────────────────────────────

  private getElectron(): any {
    try {
      return (window as any).electron || (window as any).require?.("electron") || require("electron");
    } catch {
      return null;
    }
  }

  /** 获取 Vault 在本机的绝对根目录路径 */
  getVaultBasePath(): string {
    const adapter = this.app.vault.adapter as any;
    if (typeof adapter.getBasePath === "function") {
      return adapter.getBasePath();
    }
    return adapter.basePath || "";
  }

  /** 将外部传入的一组文件/文件夹展开为去重后的 Markdown TFile 列表 */
  resolveSelectedItems(items: TAbstractFile[]): TFile[] {
    const files: TFile[] = [];
    const visitedPaths = new Set<string>();

    for (const item of items) {
      if (item instanceof TFile && item.extension === "md") {
        if (!visitedPaths.has(item.path)) {
          visitedPaths.add(item.path);
          files.push(item);
        }
      } else if (item instanceof TFolder) {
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
  collectMarkdownFilesFromFolder(folder: TFolder): TFile[] {
    const results: TFile[] = [];
    const walk = (f: TFolder) => {
      const sortedChildren = [...f.children].sort((a, b) => compareNamesNaturally(a.name, b.name));
      for (const child of sortedChildren) {
        if (child instanceof TFile && child.extension === "md") {
          results.push(child);
        } else if (child instanceof TFolder && this.settings.includeSubfolders) {
          walk(child);
        }
      }
    };
    walk(folder);
    return results;
  }

  /** 获取文件树中当前选中的全部条目（兼容 Obsidian 1.5+ tree.selectedDoms 及旧字段） */
  getCurrentlySelectedFiles(): TAbstractFile[] {
    const items: TAbstractFile[] = [];
    this.app.workspace.iterateAllLeaves((leaf) => {
      if (leaf.view.getViewType() === "file-explorer") {
        const paths = extractSelectedPathsFromExplorerView(leaf.view as any);
        for (const filePath of paths) {
          const file = this.app.vault.getAbstractFileByPath(filePath);
          if (file) items.push(file);
        }
      }
    });

    const uniqueMap = new Map<string, TAbstractFile>();
    for (const it of items) uniqueMap.set(it.path, it);
    return Array.from(uniqueMap.values());
  }

  /** 弹出系统原生选择文件夹对话框 */
  async selectDirectoryDialog(): Promise<string | null> {
    if (!Platform.isDesktop) {
      return this.getVaultBasePath();
    }

    try {
      const electron = this.getElectron();
      let remote = electron?.remote;
      if (!remote) {
        try {
          remote = (window as any).require?.("@electron/remote") || require("@electron/remote");
        } catch {
          // ignore
        }
      }

      const dialog = remote?.dialog || electron?.dialog;
      const defaultPath = expandHomeDir(this.settings.customExportPath) || this.getVaultBasePath();

      if (dialog) {
        // 1. 优先使用非阻塞的 showOpenDialog
        if (typeof dialog.showOpenDialog === "function") {
          const result = await dialog.showOpenDialog({
            title: "选择 PDF 批量导出保存目录",
            defaultPath,
            properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
            buttonLabel: "确认导出至此目录",
          });
          if (result && !result.canceled && result.filePaths?.length > 0) {
            return result.filePaths[0];
          }
          return null;
        }

        // 2. 降级使用 showOpenDialogSync
        if (typeof dialog.showOpenDialogSync === "function") {
          const syncResult = dialog.showOpenDialogSync({
            title: "选择 PDF 批量导出保存目录",
            defaultPath,
            properties: ["openDirectory", "createDirectory", "dontAddToRecent"],
            buttonLabel: "确认导出至此目录",
          });
          if (syncResult && Array.isArray(syncResult) && syncResult.length > 0) {
            return syncResult[0];
          }
          return null;
        }
      }

      new Notice("❌ 无法调起系统文件夹选择窗口，请切换为「指定固定保存目录」或「同目录」模式");
      return null;
    } catch (err) {
      console.error("[BatchPDF] 打开文件夹选择窗口出错:", err);
      new Notice("❌ 打开目录选择对话框出错，已中止导出");
      return null;
    }
  }

  private showProgressNotice(message: string, current: number, total: number): void {
    if (!this.settings.showProgress) return;
    const safeTotal = Math.max(1, total);
    const pct = Math.min(100, Math.max(0, Math.round((current / safeTotal) * 100)));
    const barBlocks = Math.round(pct / 10);
    const bar = "█".repeat(barBlocks) + "░".repeat(10 - barBlocks);
    const content = `📄 [${bar}] ${pct}%\n${message}`;

    if (this.progressNotice && this.progressTextEl) {
      this.progressTextEl.setText(content);
    } else {
      this.progressNotice = new Notice("", 0);
      const container = (this.progressNotice as any).noticeEl as HTMLElement | undefined;
      if (container) {
        container.empty();
        this.progressTextEl = container.createDiv({ text: content });
        this.progressTextEl.style.whiteSpace = "pre-line";
        const btnWrap = container.createDiv();
        btnWrap.style.marginTop = "8px";
        const cancelBtn = btnWrap.createEl("button", { text: "⏹ 取消导出" });
        cancelBtn.style.fontSize = "12px";
        cancelBtn.style.cursor = "pointer";
        cancelBtn.addEventListener("click", () => {
          this.requestCancel();
          cancelBtn.disabled = true;
          cancelBtn.setText("正在取消…");
        });
      } else {
        this.progressNotice.setMessage(content);
      }
    }
  }

  private hideProgressNotice(): void {
    if (this.progressNotice) {
      this.progressNotice.hide();
      this.progressNotice = null;
    }
    this.progressTextEl = null;
  }

  private sleep(ms: number): Promise<void> {
    if (ms <= 0 || this.isCancelled) return Promise.resolve();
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
}

// ─── Settings Tab ─────────────────────────────────────────────────────────────

class BatchExportSettingTab extends PluginSettingTab {
  plugin: BatchPdfExportPlugin;

  constructor(app: App, plugin: BatchPdfExportPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Batch PDF Export (原生批量增强)")
      .setDesc(
        "基于 Obsidian 官方核心插件「导出 PDF」的批量增强工具。无界面弹窗打扰，一键自动批量处理文件夹或多选笔记。"
      )
      .setHeading();

    // ── 导出路径模式 ──
    new Setting(containerEl).setName("📁 导出路径与目标策略").setHeading();

    new Setting(containerEl)
      .setName("导出路径模式")
      .setDesc("选择导出的 PDF 文件保存位置。支持与源文件同目录、指定固定目录或每次询问。")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "same-dir": "与 Markdown 源文件同目录（就地保存）",
            "custom-dir": "指定固定保存目录",
            "ask-each-time": "每次批量导出前弹出选择目录",
          })
          .setValue(this.plugin.settings.exportMode)
          .onChange(async (val) => {
            this.plugin.settings.exportMode = val as ExportPathMode;
            await this.plugin.saveSettings();
            this.display(); // 刷新界面以控制下方输入框的显隐
          })
      );

    if (this.plugin.settings.exportMode === "custom-dir") {
      new Setting(containerEl)
        .setName("固定导出绝对路径")
        .setDesc("填写或选择 PDF 保存的目标文件夹绝对路径（例如 /Users/yourname/Documents/PDFs）")
        .addText((txt) =>
          txt
            .setPlaceholder("/path/to/export/dir")
            .setValue(this.plugin.settings.customExportPath)
            .onChange(async (val) => {
              this.plugin.settings.customExportPath = val.trim();
              await this.plugin.saveSettings();
            })
        )
        .addButton((btn) =>
          btn
            .setButtonText("浏览选择…")
            .setIcon("folder")
            .onClick(async () => {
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
      new Setting(containerEl)
        .setName("保持原始目录结构")
        .setDesc("开启后，导出时在目标文件夹内自动创建源笔记在 Vault 中的相对层级子文件夹")
        .addToggle((toggle) =>
          toggle
            .setValue(this.plugin.settings.preserveStructure)
            .onChange(async (val) => {
              this.plugin.settings.preserveStructure = val;
              await this.plugin.saveSettings();
            })
        );
    }

    new Setting(containerEl)
      .setName("跳过已存在的 PDF 文件")
      .setDesc("开启后，若发现目标路径已存在有效同名 PDF，则跳过导出（增量导出模式）")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.skipExisting)
          .onChange(async (val) => {
            this.plugin.settings.skipExisting = val;
            await this.plugin.saveSettings();
          })
      );

    // ── PDF 页面与格式设置 ──
    new Setting(containerEl).setName("📄 PDF 打印与排版规则 (同步原生参数)").setHeading();

    new Setting(containerEl)
      .setName("纸张尺寸 (Page Size)")
      .setDesc("选择打印排版的纸张规格")
      .addDropdown((drop) =>
        drop
          .addOptions({
            A4: "A4 (国际通用标准)",
            A3: "A3",
            Letter: "US Letter",
            Legal: "US Legal",
            Tabloid: "Tabloid",
          })
          .setValue(this.plugin.settings.pageSize)
          .onChange(async (val) => {
            this.plugin.settings.pageSize = val as PageSizeOption;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("页面方向")
      .setDesc("开启后以横向 (Landscape) 导出")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.landscape)
          .onChange(async (val) => {
            this.plugin.settings.landscape = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("页边距 (Margins)")
      .setDesc("选择页边距预设")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "0": "默认边距 (Default)",
            "1": "无边距 (None)",
            "2": "紧凑微边距 (Minimal)",
          })
          .setValue(this.plugin.settings.marginType)
          .onChange(async (val) => {
            this.plugin.settings.marginType = val as MarginTypeOption;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("缩放比例 (Downscale Percent)")
      .setDesc("页面内容渲染缩放百分比 (10% - 100%)")
      .addSlider((slider) =>
        slider
          .setLimits(10, 100, 5)
          .setValue(this.plugin.settings.scalePercent)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.scalePercent = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("在首页顶部包含文件名")
      .setDesc("开启后在 PDF 页面最开始渲染笔记标题 (H1)")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.includeName)
          .onChange(async (val) => {
            this.plugin.settings.includeName = val;
            await this.plugin.saveSettings();
          })
      );

    // ── 性能与行为控制 ──
    new Setting(containerEl).setName("⚙️ 队列控制与通知反馈").setHeading();

    new Setting(containerEl)
      .setName("包含子文件夹")
      .setDesc("导出整个文件夹时，是否递归包含所有子目录中的 Markdown 笔记")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.includeSubfolders)
          .onChange(async (val) => {
            this.plugin.settings.includeSubfolders = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("文件间隔延迟 (毫秒)")
      .setDesc("每篇笔记导出之间的安全间隔缓冲（默认 500ms，确保后台隐藏窗口完成释放）")
      .addSlider((slider) =>
        slider
          .setLimits(100, 3000, 100)
          .setValue(this.plugin.settings.queueDelay)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.queueDelay = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("单篇导出超时 (秒)")
      .setDesc(
        "单篇笔记等待原生 PDF 渲染的最大超时时间（默认 30 秒，超时后跳过并记录失败，避免队列卡死）"
      )
      .addSlider((slider) =>
        slider
          .setLimits(10, 120, 5)
          .setValue(this.plugin.settings.exportTimeoutSec)
          .setDynamicTooltip()
          .onChange(async (val) => {
            this.plugin.settings.exportTimeoutSec = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("实时进度通知")
      .setDesc("导出时显示实时进度条、完成百分比与剩余时间预估")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showProgress)
          .onChange(async (val) => {
            this.plugin.settings.showProgress = val;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("完成后打开目录")
      .setDesc("全部导出成功后在系统 Finder / 资源管理器中高亮打开目标目录")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.openDirAfterExport)
          .onChange(async (val) => {
            this.plugin.settings.openDirAfterExport = val;
            await this.plugin.saveSettings();
          })
      );
  }
}
