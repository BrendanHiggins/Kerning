# Kerning 📖⚡

> The Easy Book Formatter — A purpose-built book layout and multi-format publishing studio for long-form literature.

Kerning is designed as a focused, lightweight hybrid of dedicated **E-Reader formatters** and **Adobe InDesign**: purpose-built strictly for books and narrative prose (novels, memoirs, non-fiction), stripping away complex magazine/advertising workflows in favor of micro-typographic book layout, instant **EPUB 3** compilation, and **print-ready PDF** generation via CSS Paged Media.

---

## 🌟 Core Highlights

- **Standardized Book Model (`BookProject`):** Semantic taxonomy cleanly separating Front Matter (half-title, copyright, dedication, epigraph), Body Matter (chapters, scene breaks), and Back Matter (acknowledgments, about the author).
- **Physical Book Formatting Engine:** Native trim size presets (Digest 5×8, Trade Paperback 5.5×8.5, US Trade 6×9, Mass Market 4.25×6.87, A5, Royal), asymmetrical gutter/inner margins for book binding, running headers with W3C `string-set`, drop caps, and fleuron scene breaks (`❦`).
- **Validated EPUB 3 Pipeline:** Zero-dependency, byte-exact EPUB packaging ensuring uncompressed `mimetype` at byte 0, Dublin Core OPF metadata, EPUB 3 Navigation Document (`<nav epub:type="toc">`), and EPUB 2 NCX backward compatibility for older e-readers.
- **Press-Ready PDF Pipeline:** True W3C CSS Paged Media (`@page`, `@page :left`, `@page :right`, `@page :blank`, `@page chapter-page:first`), facing pages spreads, and live browser pagination preview via **Paged.js**.
- **Ingestion & Semantic Cleaning:** Cleans messy Google Docs, DOCX, and web exports into semantic book HTML, converting straight typewriter quotes into typographic curly quotes and em-dashes.

---

## 📁 Repository Structure

```
press-work/
├── ARCHITECTURE.md                  # Comprehensive architectural specification & system design
├── README.md                        # Project guide & quickstart
├── package.json                     # Project manifest and npm scripts (Electron main + exports)
├── bunfig.toml                      # Bun runtime and testing configuration
├── tsconfig.json                    # Strict TypeScript compiler options
├── docs/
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

## 🚀 Quickstart

### 1. Kerning Desktop Application (Electron + Bun)
First ensure dependencies are installed:
```bash
bun install    # (or: npm install)
```

Launch the native desktop studio application:
```bash
# Live development mode (watches files, auto-rebuilds, and auto-refreshes):
bun run dev       # (or simply: bun dev)

# Or launch standard production desktop studio:
bun run bun:desktop
# or quick launcher without full rebuild:
bun run bun:start

# Using Node.js runtime:
npm start
# or standard Electron script:
npm run electron
```
**Desktop Studio Capabilities:**
- **Native OS File Dialogs:** Open project files (`.kerning` / `.json`) or Markdown manuscripts (`.md`) directly with `Ctrl+O`.
- **Direct EPUB 3 Compilation:** Export byte-exact, store-compliant `.epub` packages to disk with `Ctrl+E`.
- **Chromium Native Print to PDF:** Output press-ready PDFs matching exact book trim geometry via Chromium's internal print pipeline (`Ctrl+P`).
- **Live Paged.js Layout Preview:** Dynamic reflow across trim sizes, asymmetric gutter margins, drop caps, and bookspreads (`Ctrl+D`).
- **Output Explorer Integration:** One-click "Reveal in Folder" for generated publication artifacts.

### 2. High-Performance Tooling with Bun
Kerning provides first-class support for Bun as a high-speed runtime, bundler, and compiler:
```bash
# 1. Native fast bundling of Core library, CLI, and Electron scripts via Bun.build:
bun run bun:build

# 2. Compile standalone, zero-dependency native executable of the CLI:
bun run bun:compile-cli

# 3. Package the complete Electron desktop distribution ready for release:
bun run package:bun

# 4. Run test verification suite via Bun:
bun run bun:test
```

### 3. Web Studio Preview (Browser Fallback)
Open `web-preview/index.html` directly in any web browser:
- Real-time Paged.js book pagination.
- Switch trim sizes (Digest, Trade 5.5×8.5, US Trade 6×9, A5) and watch pages reflow instantly.
- Adjust spine gutter margins, outer margins, fonts, and drop caps dynamically.
- Toggle facing bookspread mode vs. single-page mode.
- Trigger browser "Print to PDF" with exact dimensions and crop marks.

### 4. Run Full Test Suite & Build Verification
Execute the test runner:
```bash
npm test
# Or with Bun:
bun run bun:test
```
This verifies:
1. TypeScript compilation integrity & distribution artifacts.
2. BookProject Schema validator & 7 trim geometry presets.
3. Semantic normalizer (Word/Docs styling conversion, smart typography).
4. Markdown manuscript parser & chapter segmenter.
5. CSS Paged Media print compiler (asymmetric gutters, recto/verso headers).
6. EPUB 3 byte-level ZIP invariants (uncompressed `mimetype` at byte 0, Dublin Core).
7. End-to-end CLI batch publishing pipeline.
8. Electron DesktopBridge service (native file I/O, IPC operations, project slugify).
9. Bun build bundling & desktop release staging.

### 5. CLI Publishing
Build an EPUB and Print Preview from project JSON or Markdown:
```bash
node dist/cli/kerning-cli.js src/sample/sample-project.json --out output
```
Or from raw Markdown:
```bash
node dist/cli/kerning-cli.js src/sample/sample-novel.md --out output
```

---

## 📐 Trim Geometry Presets

| Preset | Dimensions (inches) | Dimensions (mm) | Description |
| :--- | :--- | :--- | :--- |
| `trade_5.5x8.5` | 5.5" × 8.5" | 139.7 × 215.9 mm | Standard US trade fiction, memoirs |
| `digest_5x8` | 5.0" × 8.0" | 127.0 × 203.2 mm | Literary novels, poetry collections |
| `us_trade_6x9` | 6.0" × 9.0" | 152.4 × 228.6 mm | Non-fiction, business, textbooks |
| `mass_market_4.25x6.87` | 4.25" × 6.87" | 108.0 × 174.5 mm | Pocket mass market paperbacks |
| `a5` | 5.83" × 8.27" | 148.0 × 210.0 mm | European standard book trim |
| `royal_6.14x9.21` | 6.14" × 9.21" | 156.0 × 234.0 mm | UK hardcovers & large trade |

---

## 📄 License
MIT License. Created for authors, typographers, and independent publishers.
