# Technical Documentation & Developer Guide

This document contains the technical architecture, repository layout, build pipelines, and CLI instructions for **Kerning**. For user-facing feature overviews, refer to the root [README.md](../README.md).

---

## 📁 Repository Structure

```
press-work/
├── ARCHITECTURE.md                  # Comprehensive architectural specification & system design
├── README.md                        # Public-facing product guide & feature overview
├── package.json                     # Project manifest and npm scripts (Electron main + exports)
├── bunfig.toml                      # Bun runtime and testing configuration
├── tsconfig.json                    # Strict TypeScript compiler options
├── docs/
│   ├── TECHNICAL_README.md          # Technical developer guide, CLI, and quickstart (this file)
│   ├── SCHEMA.md                    # Data schema documentation (metadata, themes, sections)
│   └── PIPELINES.md                 # Technical details on EPUB 3 and CSS Paged Media pipelines
├── scripts/
│   ├── build-bun.ts                 # High-speed native Bun bundler pipeline (Bun.build)
│   ├── run-electron.ts              # Resilient cross-platform Electron launcher & dependency resolver
│   ├── package-electron.ts          # Desktop application staging and release packager
│   └── dev.ts                       # Hot-reloading development runner
├── src/
│   ├── index.ts                     # Core public API exports
│   ├── types/
│   │   ├── book.ts                  # TypeScript types for BookProject, Theme, Section, etc.
│   │   └── schema.json              # Draft-07 JSON Schema definition
│   ├── schema/
│   │   └── validator.ts             # Runtime schema validation, sanitization & defaults
│   ├── ingestion/
│   │   ├── semantic-normalizer.ts   # HTML & DOCX semantic cleaner & typographer's quotes
│   │   └── markdown-parser.ts       # Markdown ingestion and chapter segmenter
│   ├── engine/
│   │   ├── theme-engine.ts          # Typographic styling, scales, and drop cap generator
│   │   └── css-paged-media.ts       # Print CSS compiler (@page, gutters, running heads)
│   ├── pipelines/
│   │   ├── epub/
│   │   │   ├── epub-builder.ts      # EPUB 3 generator (OPF, TOC, NCX, XHTML chapters)
│   │   │   └── zip-packager.ts      # Zero-dependency, compliant ZIP engine (uncompressed mimetype)
│   │   └── pdf/
│   │       ├── paged-media-html.ts  # Compiles complete Paged.js preview documents
│   │       └── puppeteer-runner.ts  # Headless Chromium PDF renderer
│   ├── electron/
│   │   ├── main.ts                  # Electron main process (window, native menus, IPC handlers)
│   │   ├── preload.ts               # Secure contextBridge exposing window.kerningNative
│   │   └── desktop-bridge.ts        # Pure desktop engine operations (file I/O, EPUB/PDF export)
│   └── sample/
│       ├── sample-project.json      # Standardized JSON document model of a complete novel
│       └── sample-novel.md          # Sample long-form book in Markdown with YAML header
├── cli/
│   ├── kerning-cli.ts               # Kerning CLI build tool for batch publishing
│   └── folioforge-cli.ts            # Compatibility forwarder
├── dist/                            # Pre-compiled ESM distribution ready for Node.js, Electron & Bun
├── tests/
│   ├── test-validator.ts            # Unit tests for schema validation
│   ├── test-epub-builder.ts         # Unit tests for EPUB 3 byte-level invariants
│   ├── test-paged-media.ts          # Unit tests for CSS Paged Media rules
│   ├── test-electron-bun.ts         # Unit tests for Electron Desktop bridge & Bun tooling
│   └── run-tests.js                 # Standalone, zero-dependency test runner & build verifier
├── web-preview/
│   └── index.html                   # Interactive browser & Electron desktop studio
└── output/                          # Build artifacts (EPUB and Print Preview HTML)
    └── template-title-print-preview.html
```

---

## 🚀 Quickstart & Development

### 1. Prerequisites & Installation

Install dependencies using Bun or Node.js:

```bash
bun install    # (or: npm install)
```

### 2. Running the Desktop Application (Electron)

```bash
# Live development mode (watches files, auto-rebuilds, and auto-refreshes):
bun run dev       # (or simply: bun dev)

# Launch standard production desktop studio:
bun run bun:desktop
# or quick launcher without full rebuild:
bun run bun:start

# Using Node.js runtime:
npm start
# or standard Electron script:
npm run electron
```

**Desktop Capabilities:**
- **Native OS File Dialogs:** Open and save `.kerning` project files, and link external Markdown manuscripts (`.md`).
- **Direct EPUB 3 Compilation:** Export byte-exact, store-compliant `.epub` packages to disk (`Ctrl+E`).
- **Chromium Native Print to PDF:** Output press-ready PDFs matching exact book trim geometry via Chromium's print pipeline (`Ctrl+P`).
- **Live Paged.js Layout Preview:** Dynamic reflow across trim sizes, asymmetric gutter margins, drop caps, and facing book spreads (`Ctrl+D`).
- **Output Explorer Integration:** One-click directory opening and file revealing in native file explorers.

### 3. Tooling with Bun

Kerning provides first-class support for Bun as a high-speed runtime, bundler, and compiler:

```bash
# Native fast bundling of Core library, CLI, and Electron scripts via Bun.build:
bun run bun:build

# Compile standalone, zero-dependency native executable of the CLI:
bun run bun:compile-cli

# Package the complete Electron desktop distribution ready for release:
bun run package:bun

# Run test verification suite via Bun:
bun run bun:test
```

### 4. Web Studio Preview (Browser Mode)

Open `web-preview/index.html` directly in any modern browser:
- Real-time Paged.js book pagination.
- Switch trim sizes and watch pages reflow instantly.
- Adjust spine gutter margins, outer margins, fonts, and drop caps dynamically.
- Toggle facing book spread mode vs. single-page mode.
- Trigger browser "Print to PDF" with exact dimensions and crop marks.

### 5. Running the Test Suite

Execute the test runner:

```bash
npm test
# Or with Bun:
bun run bun:test
```

This verifies:
1. TypeScript compilation integrity & distribution artifacts.
2. BookProject Schema validator & standard trim geometry presets.
3. Semantic normalizer (Word/Docs styling conversion, smart typography).
4. Markdown manuscript parser & chapter segmenter.
5. CSS Paged Media print compiler (asymmetric gutters, recto/verso headers).
6. EPUB 3 byte-level ZIP invariants (uncompressed `mimetype` at byte 0, Dublin Core).
7. End-to-end CLI batch publishing pipeline.
8. Electron DesktopBridge service (native file I/O, IPC operations, project slugify).
9. Bun build bundling & desktop release staging.

---

## 💻 CLI Publishing

Build an EPUB and Print Preview directly from project JSON or Markdown:

```bash
# From a project JSON or .kerning file:
node dist/cli/kerning-cli.js src/sample/sample-project.json --out output

# From a raw Markdown manuscript:
node dist/cli/kerning-cli.js src/sample/sample-novel.md --out output
```

---

## 📐 Trim Geometry Specifications

| Preset | Dimensions (inches) | Dimensions (mm) | Description |
| :--- | :--- | :--- | :--- |
| `trade_5.5x8.5` | 5.5" × 8.5" | 139.7 × 215.9 mm | Standard US trade fiction, memoirs |
| `digest_5x8` | 5.0" × 8.0" | 127.0 × 203.2 mm | Literary novels, poetry collections |
| `us_trade_6x9` | 6.0" × 9.0" | 152.4 × 228.6 mm | Non-fiction, business, textbooks |
| `mass_market_4.25x6.87` | 4.25" × 6.87" | 108.0 × 174.5 mm | Pocket mass market paperbacks |
| `a5` | 5.83" × 8.27" | 148.0 × 210.0 mm | European standard book trim |
| `royal_6.14x9.21` | 6.14" × 9.21" | 156.0 × 234.0 mm | UK hardcovers & large trade |

---

## 📚 Related Documentation

- [ARCHITECTURE.md](../ARCHITECTURE.md) - Deep architectural specification and module breakdown
- [SCHEMA.md](./SCHEMA.md) - Complete data model, theme options, and section types
- [PIPELINES.md](./PIPELINES.md) - EPUB 3 and CSS Paged Media pipeline details
