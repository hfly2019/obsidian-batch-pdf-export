# Batch PDF Export (原生批量增强版)

[English](README.md) | **简体中文**

[![GitHub release](https://img.shields.io/github/v/release/hfly2019/obsidian-batch-pdf-export?style=flat-square)](https://github.com/hfly2019/obsidian-batch-pdf-export/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)
[![Obsidian Min Version](https://img.shields.io/badge/Obsidian-1.5.0%2B-purple.svg?style=flat-square)](https://obsidian.md)

专为 Obsidian 桌面端打造的**无弹窗、全自动批量 PDF 导出插件**。底层**直接驱动 Obsidian 官方核心插件「导出 PDF」**的渲染与 Electron IPC 打印引擎，导出排版与样式与手动单篇导出 100% 一致。

---

## ✨ 核心特性

- 🎯 **100% 官方原生排版一致**：直接驱动 Obsidian 官方原生导出引擎，完整保留当前主题样式、代码高亮、MathJax 数学公式、Mermaid 图表与 Callout 引述块。
- ⚡ **无弹窗静默批量流水线**：零弹窗打扰，无需每导出一篇就点击一次「保存」，后台自动串行完成整批导出。
- 📁 **文件夹一键整包 & 多选精准导出**：
  - 在左侧文件树右键任意文件夹，一键递归导出其下所有 Markdown 笔记（按自然顺序稳定排列）。
  - 按住 `Cmd / Ctrl` 或 `Shift` 多选任意多个 `.md` 笔记或文件夹，通过右键菜单或命令面板一键批量导出（完整兼容 Obsidian 1.5+ 文件树选区与 1.7.2+ 延迟视图）。
  - 支持右键单篇笔记或通过命令面板快速静默导出当前活动笔记。
- 📂 **三种灵活保存路径策略**：
  1. **与源文件同目录（就地保存）**：`note.pdf` 直接生成在对应的 `note.md` 同级目录下（默认模式）。
  2. **指定固定保存目录**：统一导出至指定文件夹，支持「保持相对目录层级」；关闭保持层级时自动为同名冲突文件追加 `_1`、`_2` 后缀（兼容 Windows / macOS 大小写不敏感文件系统）。
  3. **每次批量导出前询问**：启动批量任务前仅弹出一次系统目录选择框，确认后全量导出至该目录。
- 🛡️ **高可靠队列与可中断控制**：
  - 右上角持久通知实时展示进度条 `[████░░░░░░] 40%`、已耗时、剩余时间预估（自动剔除跳过项），内置 **`⏹ 取消导出`** 按钮，可即时打断间隔等待。
  - 支持单篇超时保护（默认 30 秒，可配 10–120 秒），单篇异常或权限问题不拖垮整批任务。
  - 内置 `%PDF-` 文件头校验与覆盖时间戳验证，防止静默失败误报成功；增量导出（跳过已存在）仅跳过有效 PDF，自动重导空文件或损坏文件。

---

## 🚀 安装方式

### 方式一：通过 BRAT 安装（推荐）
1. 在 Obsidian 社区插件中安装 [BRAT](https://github.com/TfTHacker/obsidian42-brat)。
2. 打开 BRAT 设置 ➔ **Add Beta plugin**。
3. 输入仓库地址 `https://github.com/hfly2019/obsidian-batch-pdf-export`，点击 **Add Plugin**。
4. 在 **设置 ➔ 第三方插件** 中启用 **Batch PDF Export**。

### 方式二：从 GitHub Releases 手动安装
1. 前往 [Latest Release](https://github.com/hfly2019/obsidian-batch-pdf-export/releases/latest) 下载 `main.js` 和 `manifest.json`（或 `batch-pdf-export-1.3.0.zip`）。
2. 解压并放入 `<你的 Vault>/.obsidian/plugins/batch-pdf-export/` 目录。
3. 重启或重载 Obsidian，在 **设置 ➔ 第三方插件** 中启用 **Batch PDF Export**。

---

## 📖 使用方法

### 1. 批量导出文件夹内的所有笔记
1. 在 Obsidian 左侧文件树中右键目标文件夹；
2. 点击 **`📁 批量导出此文件夹内所有笔记为 PDF (X 篇)`**；
3. 插件自动在后台静默完成整包导出并汇总结果。

### 2. 多选文件/文件夹批量导出
1. 按住 `Cmd` (macOS) 或 `Ctrl` (Windows) 在文件树中多选任意 `.md` 笔记或文件夹；
2. 右键选中项点击 **`📄 批量导出选中的 X 篇笔记为 PDF`**，或在命令面板（`Cmd/Ctrl + P`）执行 **`批量导出选中的文件/文件夹为 PDF`**。

### 3. 单文件快速导出
- 右键任意 `.md` 笔记点击 **`📄 导出为 PDF (原生批量增强)`**；
- 或在命令面板执行 **`导出当前活动笔记为 PDF`**。

> **前置要求**：请确保已在 Obsidian 核心插件中启用官方「导出 PDF」功能。

---

## ⚙️ 设置选项说明

在 **Obsidian 设置 ➔ 第三方插件 ➔ Batch PDF Export** 中可自定义：

| 设置项 | 说明 | 默认值 |
| --- | --- | :---: |
| **导出路径模式** | 支持「与源文件同目录」、「指定固定目录」、「每次导出前询问」 | 与源文件同目录 |
| **固定导出绝对路径** | 仅在指定固定目录模式下生效，支持手动填写或点击浏览选择 | 空 |
| **保持原始目录结构** | 导出到外部目录时，按笔记在 Vault 中的相对层级创建子文件夹 | 开启 |
| **跳过已存在的 PDF 文件** | 增量导出模式，若目标路径已存在有效 `%PDF-` 文件则跳过 | 关闭 |
| **纸张尺寸** | A4、A3、US Letter、US Legal、Tabloid | A4 |
| **页面方向** | 纵向或横向（Landscape） | 纵向 |
| **页边距** | 默认边距、无边距（None）、紧凑微边距（Minimal） | 默认边距 |
| **缩放比例** | 10% – 100% 渲染缩放百分比 | 100% |
| **在首页顶部包含文件名** | 在 PDF 首页顶部自动渲染笔记标题（H1） | 关闭 |
| **包含子文件夹** | 导出文件夹时是否递归包含所有子目录中的 Markdown 笔记 | 开启 |
| **文件间隔延迟** | 每篇笔记渲染完成后的安全缓冲时间（100 – 3000 毫秒） | 500ms |
| **单篇导出超时** | 单篇等待原生渲染的最大超时时间（10 – 120 秒） | 30s |
| **实时进度通知** | 显示进度条、百分比、耗时、ETA 与「取消导出」按钮 | 开启 |
| **完成后打开目录** | 全部导出完成后自动在 Finder / 资源管理器中打开目标目录 | 关闭 |

---

## 🛠️ 本地开发与验证

```bash
npm install
npm run typecheck
npm run build
npm test
```

## 📋 限制说明

- **仅支持桌面端**：依赖 Obsidian 桌面端（macOS / Windows / Linux）的 Electron 原生 PDF 导出通道。

## 📄 许可证

[MIT License](LICENSE) © 2026 [hfly2019](https://github.com/hfly2019)
