# FolioForge — Architectural Specification & System Design

**Version:** 0.1.0-alpha  
**Document Status:** Foundation Architecture & Core Specification  
**Target:** Desktop (Tauri/Electron) & Web Hybrid Book Layout Engine

---

## 1. Executive Summary & Vision

**FolioForge** is a purpose-built desktop and web application designed strictly for long-form book layout and multi-format publishing (novels, narrative non-fiction, memoirs, essays). 

Existing tools present an unproductive dichotomy:
- **Adobe InDesign / QuarkXPress:** Overly complex desktop publishing suites designed for multi-column magazines, brochures, and freeform graphic layouts. Long-form book features (running heads, book-level pagination, chapter threading) are cumbersome and prone to reflow breakage.
- **Kindle Create / Vellum / Atticus:** Either vendor-locked (Kindle Create), platform-locked (Vellum is macOS-only), or cloud-dependent with rigid styling engines (Atticus).
- **LaTeX / Typst:** Excellent typography, but steep learning curves requiring coding skills rather than visual book formatting workflows.

FolioForge fills this gap: **a focused, lightweight, hybrid visual and programmatic book publishing studio**. It strips away multi-column graphic design overhead in favor of pure semantic document structuring, CSS Paged Media pagination, and instant dual-target compilation to **print-ready PDF** and **validated EPUB 3**.

---

## 2. High-Level Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                FolioForge Client                                  |
|   (React 18+ / TypeScript / Tailwind CSS / Web or Tauri Desktop Shell)           |
+-----------------------------------------------------------------------------------+
       |                                      |                                |
       v                                      v                                v
+----------------------+     +--------------------------------+     +---------------+
| Ingestion & Cleaning |     | Project & State Engine         |     | Theme Studio  |
| - Google Docs OAuth  |     | - Normalized Book Project AST  |     | - Trim Presets|
| - DOCX (mammoth.js)  |     | - Section Tree (Front/Body/Back|     | - Gutter/Bleed|
| - Markdown Parser    |     | - Metadata (ISBN, Dublin Core) |     | - Typography  |
| - Semantic Filter    |     | - JSON Persistence Store       |     | - Drop Caps   |
+----------------------+     +--------------------------------+     +---------------+
                                              |
                     +------------------------+------------------------+
                     |                                                 |
                     v                                                 v
   +----------------------------------+              +----------------------------------+
   |      Digital Pipeline (EPUB)     |              |       Print Pipeline (PDF)       |
   +----------------------------------+              +----------------------------------+
   | - EPUB 3 Package Compiler        |              | - CSS Paged Media Transpiler     |
   | - Semantic XHTML 5 Generator     |              | - Facing Pages & Gutter Margins  |
   | - OPF Manifest & Spine Assembler |              | - Alternating Running Headers    |
   | - EPUB 3 Navigation & NCX (EPUB2)|              | - Paged.js Live Canvas Preview   |
   | - Zero-defect ZIP Archiving      |              | - Puppeteer / Chromium PDF Print |
   |   (uncompressed mimetype first)  |              |   (Exact trim, crop marks, bleed)|
   +----------------------------------+              +----------------------------------+
                     |                                                 |
                     v                                                 v
             Standard EPUB 3 / KDP                           Press-Ready PDF
```

---

## 3. Core Document Model (`BookProject`)

A book is not a flat string or an arbitrary collection of canvas nodes. It is an ordered hierarchy of **front matter**, **body chapters**, and **back matter**, governed by global book metadata and a unified design theme.

### 3.1 Schema Overview

```typescript
interface BookProject {
  id: string;                      // UUID
  version: "1.0.0";
  metadata: BookMetadata;
  theme: BookTheme;
  sections: BookSection[];
}
```

### 3.2 Metadata Structure
Conforms to Dublin Core Metadata Element Set (ISO 15836) and EPUB 3 specifications:
- `title`, `subtitle`, `series`, `seriesVolume`
- `creators`: Array of contributors with role (`author`, `editor`, `illustrator`, `translator`)
- `publisher`, `publicationDate`, `edition`
- `identifiers`: ISBN-13 (Print), eISBN (Digital), ASIN, UUID
- `language`: BCP 47 language code (e.g., `en-US`, `fr-FR`)
- `rights`: Copyright text and licensing statement
- `description`: Book blurb / synopsis
- `coverImage`: URI / relative path to high-resolution cover

### 3.3 Section Taxonomy
Each section belongs to one of three semantic zones:
1. **Front Matter (`frontmatter`)**:
   - `half-title`: Bastard title page.
   - `title-page`: Full title, subtitle, author, publisher.
   - `copyright`: Colophon, publisher info, ISBN, rights reservations, CIP data.
   - `dedication`: Brief dedication prose.
   - `epigraph`: Introductory quotation and citation.
   - `table-of-contents`: Dynamic or manual TOC.
   - `foreword`: Introduction by someone other than the author.
   - `preface`: Author's introduction.
2. **Body Matter (`body`)**:
   - `part-banner`: Part divider page (e.g., "Part One: The Awakening").
   - `chapter`: Primary narrative division.
   - `subchapter`: Numbered sub-division (for non-fiction).
3. **Back Matter (`backmatter`)**:
   - `acknowledgments`: Author acknowledgments.
   - `about-author`: Biographical note with optional photo.
   - `afterword`: Concluding commentary.
   - `appendix`: Supplemental tables or essays.
   - `glossary`: Terms and definitions.
   - `index`: Index entries.
   - `colophon`: Note on typographic design and printing.

---

## 4. Book Formatting & Theme Engine

Book typography requires specialized micro-typographic rules distinct from standard web layouts:

### 4.1 Trim Sizes & Geometry Presets
| Name | Dimensions (inches) | Dimensions (mm) | Common Use Cases |
| :--- | :--- | :--- | :--- |
| **Digest** | 5.0" x 8.0" | 127.0 x 203.2 mm | Literary fiction, poetry |
| **Trade Paperback** | 5.5" x 8.5" | 139.7 x 215.9 mm | US standard general fiction, memoirs |
| **US Trade** | 6.0" x 9.0" | 152.4 x 228.6 mm | Non-fiction, business, textbooks, thrillers |
| **Mass Market** | 4.25" x 6.87" | 108.0 x 174.5 mm | Pocket paperbacks |
| **A5** | 5.83" x 8.27" | 148.0 x 210.0 mm | European standard trade |
| **Royal** | 6.14" x 9.21" | 156.0 x 234.0 mm | UK hardcovers and trade |

### 4.2 Page Geometry & Margins
- **Inner Margin (Gutter):** Extra width added to the binding edge (verso right, recto left) to prevent text from disappearing into the spine fold (typically 0.75" - 0.90").
- **Outer Margin:** Edge away from spine (typically 0.50" - 0.625").
- **Top / Bottom Margins:** Includes accommodation for running headers and footers.
- **Bleed & Crop Marks:** 0.125" (3.175 mm) bleed boundary for covers and full-bleed art sections.

### 4.3 Micro-Typographic Rules
1. **Paragraph Indentation vs. Spacing:**
   - Books do not use vertical margins between standard narrative paragraphs.
   - First-line indent (`1.2em` to `1.5em`).
   - First paragraph following a heading, scene break, or drop cap has **zero indent** (`text-indent: 0`).
2. **Drop Caps:**
   - Visual anchor on chapter opening paragraph.
   - Configurable line span (typically 2 to 4 lines).
   - Alignment with cap height of the first line and baseline of the anchor line.
3. **Orphan & Widow Control:**
   - Strict CSS rules: `orphans: 2; widows: 2;` (or `3`), preventing single-line stragglers at the bottom or top of a page.
4. **Hyphenation & Justification (H&J):**
   - Full justification (`text-align: justify; text-justify: inter-word;`) with automatic hyphenation (`hyphens: auto;`) for proportional column density without unsightly "rivers" of whitespace.
5. **Ornamental Scene Breaks:**
   - Fleuron, asterism (`* * *`), dingbat, or custom SVG symbol.

---

## 5. Output Pipelines

### 5.1 Print Engine: CSS Paged Media + Paged.js + Chromium
- **Why CSS Paged Media?** The W3C CSS Paged Media Module Level 3 standardizes print rules: `@page`, margin boxes (`@top-left`, `@top-right`, `@bottom-center`), counters (`counter(page)`), and string-sets (`string-set: chapter-title content()`).
- **Paged.js Polyfill:** Renders the CSS Paged Media directly inside standard browsers and headless Chromium. This enables **instant WYSIWYG live layout preview** in the application canvas and deterministic PDF printing via Puppeteer (`page.pdf({ preferCSSPageSize: true })`).

### 5.2 Digital Engine: Validated EPUB 3
- Adheres to the IDPF / W3C EPUB 3.3 specification.
- Generates:
  1. `mimetype` (uncompressed, exactly 20 bytes at byte offset 0).
  2. `META-INF/container.xml` pointing to OPF.
  3. `OEBPS/content.opf` with complete metadata, manifest, and linear spine.
  4. `OEBPS/toc.xhtml` (HTML5 `<nav epub:type="toc">` and landmarks).
  5. `OEBPS/toc.ncx` (backward compatibility for EPUB 2 devices and older e-readers).
  6. Semantic XHTML5 chapters (`application/xhtml+xml`) styled with responsive book CSS.

---

## 6. Directory Layout & Module Structure

```
folioforge/
├── ARCHITECTURE.md                  # This architectural specification
├── README.md                        # Project overview and quickstart guide
├── package.json                     # Dependency manifests & build scripts
├── tsconfig.json                    # Strict TypeScript configuration
├── docs/
│   ├── SCHEMA.md                    # Data schema documentation
│   └── PIPELINES.md                 # Detailed pipeline implementation guides
├── src/
│   ├── index.ts                     # Public API exports
│   ├── types/
│   │   ├── book.ts                  # TypeScript interfaces for BookProject
│   │   └── schema.json              # Formal JSON schema definition
│   ├── schema/
│   │   └── validator.ts             # Runtime validator and default generator
│   ├── ingestion/
│   │   ├── markdown-parser.ts       # Markdown ingestion and AST sectioning
│   │   └── semantic-normalizer.ts   # HTML & DOCX semantic normalization
│   ├── engine/
│   │   ├── theme-engine.ts          # Trim presets, unit calculations, CSS generator
│   │   └── css-paged-media.ts       # Print CSS compiler (@page, facing pages, running headers)
│   ├── pipelines/
│   │   ├── epub/
│   │   │   ├── epub-builder.ts      # EPUB 3 compiler (OPF, TOC, XHTML)
│   │   │   └── zip-packager.ts      # Zero-dependency, compliant ZIP engine
│   │   └── pdf/
│   │       ├── paged-media-html.ts  # Compiles complete Paged.js preview documents
│   │       └── puppeteer-runner.ts  # Headless PDF printer runner script
│   └── sample/
│       ├── sample-project.json      # Complete working book project definition
│       └── sample-novel.md          # Sample raw prose input with front/back matter
├── cli/
│   └── folioforge-cli.ts            # Command-line interface for batch builds
├── tests/
│   ├── test-validator.ts            # Unit tests for schema validation
│   ├── test-epub-builder.ts         # Unit tests for EPUB generation
│   ├── test-paged-media.ts          # Unit tests for CSS Paged Media compilation
│   └── run-tests.js                 # Standalone test runner executable
└── web-preview/
    └── index.html                   # Interactive browser & Electron desktop preview studio
└── bunfig.toml                      # Bun runtime and testing configuration
```

---

## 7. Electron Desktop Architecture

FolioForge is engineered as a secure, high-performance desktop application leveraging Electron:

### 7.1 Process Isolation & Security
- **Main Process (`src/electron/main.ts`):** Controls application lifecycle, native multi-window lifecycle, system menus, file dialogs, and native filesystem operations. Node integration is strictly disabled in renderer web preferences (`nodeIntegration: false`, `contextIsolation: true`, `sandbox: false`).
- **Preload Script (`src/electron/preload.ts`):** Uses Electron's `contextBridge` to expose a typed, strictly bounded `window.folioforgeNative` API. No raw `require()` or arbitrary child process execution is exposed to the renderer.
- **Desktop Bridge (`src/electron/desktop-bridge.ts`):** Isolates the core publishing engine from Electron GUI primitives. Provides headless, unit-testable services for project saving, schema normalization, markdown ingestion, and EPUB compilation.

### 7.2 Native Desktop IPC Contract
| Channel / Invocation | Direction | Payload | Return Value | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `folioforge:open-project-dialog` | Renderer -> Main | None | `{ canceled, filePath, project, error }` | Triggers OS file dialog; loads & parses `.json` or `.md`. |
| `folioforge:save-project` | Renderer -> Main | `{ project, filePath? }` | `{ canceled, filePath, error }` | Prompts native save dialog (if needed); writes normalized JSON. |
| `folioforge:export-epub` | Renderer -> Main | `{ project, targetPath? }` | `{ canceled, filePath, sizeBytes, warnings, error }` | Compiles store-compliant EPUB 3 with uncompressed mimetype at byte 0. |
| `folioforge:export-pdf` | Renderer -> Main | `{ project, targetPath? }` | `{ canceled, filePath, sizeBytes, error }` | Invokes Chromium `webContents.printToPDF` with `@page` CSS dimensions. |
| `folioforge:load-sample-project` | Renderer -> Main | None | `{ success, project, error }` | Loads bundled long-form novel project. |
| `folioforge:reveal-item` | Renderer -> Main | `filePath: string` | `void` | Reveals generated book file in OS file explorer (Windows Explorer / macOS Finder). |
| `folioforge:menu-action` | Main -> Renderer | `action: string` | `void` | Dispatches native accelerator shortcuts (`Ctrl+O`, `Ctrl+S`, `Ctrl+E`, `Ctrl+P`, `Ctrl+D`). |

---

## 8. Bun Tooling, Bundling & Distribution Packaging

FolioForge incorporates native Bun support across build, development, and standalone distribution:

### 8.1 Native Bundler (`Bun.build`)
Through `scripts/build-bun.ts`, Bun's fast native bundler compiles:
1. **Core Library:** `src/index.ts` -> `dist/bun/folioforge-core.js` (Target: Node/Bun, ESM format).
2. **CLI Executable:** `cli/folioforge-cli.ts` -> `dist/bun/folioforge-cli.js`.
3. **Electron Main & Preload:** `src/electron/main.ts` -> `dist/electron/main.js` and `dist/electron/preload.js`.
4. **Asset Staging:** Syncs sample projects and HTML studio preview files.

### 8.2 Standalone Native Executables (`bun build --compile`)
Bun compiles the FolioForge CLI into a self-contained, zero-dependency native OS binary:
```bash
bun build ./cli/folioforge-cli.ts --compile --outfile dist/bin/folioforge
```
This enables publishing workflows on CI/CD systems without requiring Node or npm installations.

### 8.3 Release Packager (`scripts/package-electron.ts`)
Stages production desktop application bundles into `dist/package/`:
- Isolates desktop runtime manifest (`dist/package/package.json`).
- Stages pre-compiled ESM bundles and Paged.js assets.
- Emits release manifest (`release-manifest.json`) containing build metadata, architecture, platform, and startup entrypoints.

### 8.4 Resilient Desktop Application Runner (`scripts/run-electron.ts` / `run-electron.js`)
Guarantees seamless startup across development environments and operating systems (Windows, macOS, Linux):
- **Cross-Platform Binary Discovery:** Resolves native Electron binaries across `node_modules/electron/dist/` (`electron.exe` on Windows, `Electron.app` on macOS, binary on Linux), `path.txt` pointer, `node_modules/.bin/` wrappers (`.cmd`, `.exe`, `.bat`, shell scripts), Node module export, and system PATH.
- **Dependency Diagnostics & Auto-Resolution:** Detects missing `node_modules` or uninstalled Electron dependencies. Triggers or recommends `bun install` / `npm install` with formatted, actionable diagnostics, and automatically runs `node_modules/electron/install.js` if lifecycle scripts were blocked by Bun. Configured with `"trustedDependencies": ["electron"]` in `package.json` and `bunfig.toml`.
- **Pre-Flight Build Verification:** Ensures Electron main entrypoint (`dist/electron/main.js`) exists, automatically running the build pipeline if not yet compiled.
- **CLI Argument & Flag Preservation (`prepareLaunchArgs`):** Correctly parses flags (`--dev`, `--inspect`, `--remote-debugging-port`) and target directory paths without dropping the root application directory.


