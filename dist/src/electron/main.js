// src/electron/main.ts
import { app, BrowserWindow, Menu, ipcMain, dialog, shell, protocol, net } from "electron";
import * as path2 from "path";
import * as fs2 from "fs";
import { fileURLToPath as fileURLToPath2, pathToFileURL } from "url";

// src/electron/desktop-bridge.ts
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

// src/schema/validator.ts
var TRIM_PRESETS = {
  us_trade_6x9: { width: "6.0in", height: "9.0in", name: '6.0" × 9.0" (US Trade)' },
  "trade_5.5x8.5": { width: "5.5in", height: "8.5in", name: '5.5" × 8.5" (Digest)' },
  "trade_5.25x8": { width: "5.25in", height: "8.0in", name: '5.25" × 8.0" (Trade Standard)' },
  digest_5x8: { width: "5.0in", height: "8.0in", name: '5.0" × 8.0" (Trade Small)' },
  "mass_market_4.25x6.87": { width: "4.25in", height: "6.87in", name: '4.25" × 6.87" (Mass Market)' },
  a5: { width: "148mm", height: "210mm", name: "A5 Standard (148 × 210 mm)" },
  "royal_6.14x9.21": { width: "156mm", height: "234mm", name: "Royal (156 × 234 mm)" },
  custom: { width: "6.0in", height: "9.0in", name: "Custom Dimensions" }
};
function createDefaultTheme(preset = "us_trade_6x9") {
  const trimData = TRIM_PRESETS[preset] || TRIM_PRESETS["us_trade_6x9"];
  return {
    name: "Classic Elegant",
    trim: {
      preset,
      width: trimData.width,
      height: trimData.height,
      bleed: "0in",
      bleedEnabled: false
    },
    margins: {
      inner: "0.85in",
      outer: "0.55in",
      top: "0.75in",
      bottom: "0.75in"
    },
    typography: {
      bodyFont: '"EB Garamond", "Tinos", "Georgia", serif',
      headingFont: '"Arimo", "Inter", sans-serif',
      insetFont: '"Inconsolata", "Roboto Mono", monospace',
      decorativeFont: '"EB Garamond", serif',
      baseFontSize: "10.5pt",
      headingFontSize: "18pt",
      insetFontSize: "9.5pt",
      baseLineHeight: 1.45,
      letterSpacing: "0em",
      textIndent: "1.5em",
      paragraphSpacing: "0em",
      paragraphStyle: "indented",
      chapterTopDrop: "0.5in",
      chapterTitleAlign: "center",
      justifyText: true,
      hyphenation: true,
      orphans: 2,
      widows: 2,
      customFonts: []
    },
    dropCaps: {
      enabled: true,
      style: "classic",
      lines: 3,
      font: '"Cinzel", "Playfair Display", serif',
      color: "#111827",
      paddingRight: "0.12em"
    },
    sceneBreak: {
      type: "symbol",
      symbol: "* * *",
      glyph: "*",
      count: 3,
      verticalSpace: "1.5em"
    },
    runningHeaders: {
      enabled: true,
      rectoContent: "chapter_title",
      versoContent: "book_title",
      showRule: true,
      fontSize: "8.5pt",
      letterSpacing: "0.12em"
    },
    pageNumbers: {
      position: "footer_center",
      frontmatterFormat: "roman",
      bodyFormat: "arabic",
      startOnFirstChapter: true,
      suppressOnFirstPageOfSection: true,
      forcePartRecto: true,
      forceChapterRecto: false
    },
    toc: {
      enabled: true,
      includePartBreakers: true,
      omitInPdf: false,
      title: "Contents"
    }
  };
}
function createDefaultMetadata(title = "Untitled Work", author = "Anonymous") {
  return {
    title,
    authors: [author],
    language: "en-US",
    publicationDate: new Date().toISOString().split("T")[0],
    rights: `Copyright © ${new Date().getFullYear()} ${author}. All rights reserved.`
  };
}
function validateAndNormalizeBookProject(input) {
  const issues = [];
  const id = input.id || `book-${Date.now()}`;
  const schemaVersion = "1.0.0";
  const now = new Date().toISOString();
  const createdAt = input.createdAt || now;
  const updatedAt = now;
  const metaInput = input.metadata || {};
  if (!metaInput.title || metaInput.title.trim() === "") {
    issues.push({ field: "metadata.title", message: "Book title is required", severity: "error" });
  }
  if (!metaInput.authors || metaInput.authors.length === 0) {
    issues.push({ field: "metadata.authors", message: "At least one author is required", severity: "error" });
  }
  const metadata = {
    title: metaInput.title?.trim() || "Untitled Work",
    subtitle: metaInput.subtitle?.trim(),
    series: metaInput.series,
    authors: metaInput.authors && metaInput.authors.length > 0 ? metaInput.authors : ["Anonymous"],
    contributors: metaInput.contributors || [],
    publisher: metaInput.publisher?.trim(),
    publisherUrl: metaInput.publisherUrl?.trim(),
    publicationDate: metaInput.publicationDate || new Date().toISOString().split("T")[0],
    edition: metaInput.edition,
    language: metaInput.language || "en-US",
    isbn13Print: metaInput.isbn13Print?.trim(),
    isbn13Ebook: metaInput.isbn13Ebook?.trim(),
    asin: metaInput.asin?.trim(),
    rights: metaInput.rights || `Copyright © ${new Date().getFullYear()} ${metaInput.authors?.[0] || "Author"}. All rights reserved.`,
    description: metaInput.description?.trim(),
    genres: metaInput.genres || [],
    keywords: metaInput.keywords || [],
    coverImage: metaInput.coverImage,
    ...typeof metaInput.downscaleCoverOnExport === "boolean" ? { downscaleCoverOnExport: metaInput.downscaleCoverOnExport } : {}
  };
  let theme;
  if (!input.theme) {
    theme = createDefaultTheme();
    issues.push({ field: "theme", message: "Default theme applied", severity: "warning" });
  } else {
    const preset = input.theme.trim?.preset || "us_trade_6x9";
    const defaultForPreset = createDefaultTheme(preset);
    theme = {
      name: input.theme.name || defaultForPreset.name,
      trim: {
        preset,
        width: input.theme.trim?.width || defaultForPreset.trim.width,
        height: input.theme.trim?.height || defaultForPreset.trim.height,
        bleed: input.theme.trim?.bleedEnabled ? input.theme.trim?.bleed || "0.125in" : "0in",
        ...typeof input.theme.trim?.bleedEnabled === "boolean" ? { bleedEnabled: input.theme.trim.bleedEnabled } : {}
      },
      margins: {
        inner: input.theme.margins?.inner || defaultForPreset.margins.inner,
        outer: input.theme.margins?.outer || defaultForPreset.margins.outer,
        top: input.theme.margins?.top || defaultForPreset.margins.top,
        bottom: input.theme.margins?.bottom || defaultForPreset.margins.bottom
      },
      typography: {
        ...defaultForPreset.typography,
        ...input.theme.typography || {},
        baseLineHeight: input.theme.typography?.baseLineHeight ?? input.theme.typography?.lineHeight ?? defaultForPreset.typography.baseLineHeight,
        letterSpacing: input.theme.typography?.letterSpacing ?? defaultForPreset.typography.letterSpacing,
        textIndent: input.theme.typography?.textIndent ?? input.theme.typography?.paragraphIndent ?? defaultForPreset.typography.textIndent
      },
      dropCaps: {
        ...defaultForPreset.dropCaps,
        ...input.theme.dropCaps || {}
      },
      sceneBreak: {
        ...defaultForPreset.sceneBreak,
        ...input.theme.sceneBreak || {},
        ...input.theme.sceneBreakSymbol && !input.theme.sceneBreak?.symbol ? { symbol: input.theme.sceneBreakSymbol } : {}
      },
      runningHeaders: {
        ...defaultForPreset.runningHeaders,
        ...input.theme.runningHeaders || {}
      },
      pageNumbers: {
        ...defaultForPreset.pageNumbers,
        ...input.theme.pageNumbers || {},
        forcePartRecto: typeof input.theme.pageNumbers?.forcePartRecto === "boolean" ? input.theme.pageNumbers.forcePartRecto : defaultForPreset.pageNumbers.forcePartRecto ?? true,
        forceChapterRecto: typeof input.theme.pageNumbers?.forceChapterRecto === "boolean" ? input.theme.pageNumbers.forceChapterRecto : defaultForPreset.pageNumbers.forceChapterRecto ?? false
      },
      toc: {
        enabled: (input.theme.toc?.enabled !== undefined ? input.theme.toc.enabled : defaultForPreset.toc?.enabled) ?? true,
        includePartBreakers: (input.theme.toc?.includePartBreakers !== undefined ? input.theme.toc.includePartBreakers : defaultForPreset.toc?.includePartBreakers) ?? true,
        omitInPdf: (input.theme.toc?.omitInPdf !== undefined ? input.theme.toc.omitInPdf : defaultForPreset.toc?.omitInPdf) ?? false,
        title: input.theme.toc?.title || defaultForPreset.toc?.title || "Contents"
      },
      customCss: input.theme.customCss || ""
    };
  }
  const rawSections = Array.isArray(input.sections) ? input.sections : [];
  if (rawSections.length === 0) {
    issues.push({ field: "sections", message: "Book contains no sections", severity: "warning" });
  }
  let chapterCounter = 1;
  const sections = rawSections.map((sec, idx) => {
    const type = sec.type || (idx === 0 ? "frontmatter" : "body");
    let subType;
    if (sec.subType) {
      subType = sec.subType;
    } else if (type === "frontmatter") {
      subType = "preface";
    } else if (type === "backmatter") {
      subType = "afterword";
    } else {
      subType = "chapter";
    }
    const isChapter = type === "body" && subType === "chapter";
    const assignedNumber = sec.number ?? (isChapter ? chapterCounter++ : undefined);
    const slug = sec.slug || `sec-${idx + 1}-${(sec.title || "untitled").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;
    const isSilentFrontmatter = ["title_page", "copyright", "dedication", "epigraph", "half_title", "table_of_contents"].includes(subType);
    const defaultShowInToc = !isSilentFrontmatter;
    const defaultShowTitle = !isSilentFrontmatter && subType !== "part_banner";
    return {
      id: sec.id || `section-${idx + 1}`,
      type,
      subType,
      title: sec.title || (isChapter ? `Chapter ${assignedNumber}` : "Untitled Section"),
      subtitle: sec.subtitle,
      slug,
      number: assignedNumber,
      headerArt: sec.headerArt,
      htmlContent: sec.htmlContent || (sec.markdownContent ? `<p>${sec.markdownContent}</p>` : "<p></p>"),
      markdownContent: sec.markdownContent,
      pageBreakBefore: sec.pageBreakBefore || (type === "body" ? "right" : "always"),
      dropCap: sec.dropCap ?? isChapter,
      showInToc: sec.showInToc ?? defaultShowInToc,
      showTitleInPrint: sec.showTitleInPrint ?? defaultShowTitle,
      ...sec.suppressRunningHeaders ? { suppressRunningHeaders: true } : {},
      ...sec.excludeFromToc ? { excludeFromToc: true } : {},
      ...sec.startArabicNumbering ? { startArabicNumbering: true } : {},
      ...sec._subTypeOverridden ? { _subTypeOverridden: true } : {}
    };
  });
  const valid = issues.filter((i) => i.severity === "error").length === 0;
  const project = {
    id,
    schemaVersion,
    createdAt,
    updatedAt,
    metadata,
    theme,
    sections
  };
  if (input.rawMarkdown) {
    project.rawMarkdown = input.rawMarkdown;
  }
  const manuscript = input.manuscript;
  if (manuscript && typeof manuscript === "object" && (manuscript.path || manuscript.absolutePath)) {
    project.manuscript = {
      path: String(manuscript.path || ""),
      ...manuscript.absolutePath ? { absolutePath: String(manuscript.absolutePath) } : {}
    };
  }
  if (typeof input.autoSaveDisabled === "boolean") {
    project.autoSaveDisabled = input.autoSaveDisabled;
  }
  if (input.assets && typeof input.assets === "object") {
    project.assets = { ...input.assets };
  }
  if (input.sectionOverrides && typeof input.sectionOverrides === "object") {
    project.sectionOverrides = { ...input.sectionOverrides };
  }
  return { valid, issues, project };
}

// src/engine/theme-engine.ts
class ThemeEngine {
  generateBaseStyles(theme) {
    const { typography, dropCaps, sceneBreak, runningHeaders } = theme;
    let fontFaceCss = "";
    if (Array.isArray(typography.customFonts)) {
      for (const font of typography.customFonts) {
        if (font.dataUrl || font.path) {
          const src = font.dataUrl || font.path;
          const formatStr = font.format ? `format("${font.format}")` : "";
          fontFaceCss += `
@font-face {
  font-family: "${font.name}";
  src: url("${src}") ${formatStr};
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}
`;
        }
      }
    }
    return `
/* FolioForge Base Book Typography */
${fontFaceCss}

:root {
  --body-font: ${typography.bodyFont};
  --heading-font: ${typography.headingFont};
  --inset-font: ${typography.insetFont || '"Courier Prime", "JetBrains Mono", monospace'};
  --header-font: ${runningHeaders?.font || "var(--heading-font)"};
  --base-font-size: ${typography.baseFontSize};
  --heading-font-size: ${typography.headingFontSize || "18pt"};
  --inset-font-size: ${typography.insetFontSize || "9.5pt"};
  --header-font-size: ${runningHeaders?.fontSize || "8.5pt"};
  --base-line-height: ${typography.baseLineHeight};
  --body-letter-spacing: ${typography.letterSpacing || "0em"};
  --text-indent: ${typography.paragraphStyle === "block" ? "0em" : typography.textIndent};
  --para-spacing: ${typography.paragraphStyle === "block" ? typography.paragraphSpacing || "0.7em" : typography.paragraphSpacing || "0em"};
  --chapter-top-drop: ${typography.chapterTopDrop || "0.5in"};
  --chapter-title-align: ${typography.chapterTitleAlign || "center"};
  --chapter-title-decoration: ${typography.chapterTitleUnderline ? "underline" : "none"};
  --body-numeric-variant: ${typography.oldstyleFigures ? "oldstyle-nums proportional-nums" : "lining-nums proportional-nums"};
  --drop-cap-color: ${dropCaps.color || "#111827"};
  --scene-break-symbol: "${sceneBreak.type === "symbol" ? sceneBreak.symbol || "* * *" : "***"}";
}

body {
  font-family: var(--body-font);
  font-size: var(--base-font-size);
  line-height: var(--base-line-height);
  color: #1a1a1a;
  background-color: transparent;
  margin: 0;
  padding: 0;
  text-rendering: optimizeLegibility;
  font-kerning: normal;
  font-variant-numeric: proportional-nums;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  orphans: ${typography.orphans};
  widows: ${typography.widows};
}

/* Headings */
h1, h2, h3, h4 {
  font-family: var(--heading-font);
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  hyphens: none;
  -webkit-hyphens: none;
  break-after: avoid;
  page-break-after: avoid;
}

.section-header {
  padding-top: var(--chapter-top-drop, 0.5in);
  text-align: var(--chapter-title-align, center);
}

.section-header.has-header-art {
  padding-top: calc(var(--chapter-top-drop, 0.5in) * 0.4);
}

.chapter-header-art {
  display: flex;
  margin-bottom: 0.75em;
  width: 100%;
  max-width: 100%;
}

.chapter-header-art.align-center {
  justify-content: center;
  text-align: center;
}

.chapter-header-art.align-left {
  justify-content: flex-start;
  text-align: left;
}

.chapter-header-art.align-right {
  justify-content: flex-end;
  text-align: right;
}

.chapter-header-art img,
.chapter-header-art .folio-image {
  display: inline-block;
  object-fit: contain;
  max-width: 100%;
  height: auto;
}

h1.chapter-title {
  font-size: var(--heading-font-size, 18pt);
  margin-top: 0.2em;
  margin-bottom: 0.8em;
  text-align: var(--chapter-title-align, center);
  letter-spacing: 0.05em;
  text-transform: uppercase;
  ${typography.chapterTitleUnderline ? `text-decoration: underline;
  text-underline-offset: 4px;
  text-decoration-thickness: 1.25px;` : ""}
}

h2.chapter-subtitle {
  font-size: calc(var(--heading-font-size, 18pt) * 0.65);
  font-style: italic;
  font-weight: normal;
  text-align: var(--chapter-title-align, center);
  margin-top: -0.4em;
  margin-bottom: 2em;
  color: #4b5563;
}

h3 {
  font-size: 1.2em;
  margin-top: 1.8em;
  margin-bottom: 0.6em;
}

/* Standard Paragraphs & Indentation Rules */
p {
  margin-top: 0;
  margin-bottom: var(--para-spacing, 0);
  text-indent: var(--text-indent);
  letter-spacing: var(--body-letter-spacing, 0em);
  font-kerning: normal;
  font-feature-settings: "kern" 1, "liga" 1;
  font-variant-numeric: var(--body-numeric-variant, lining-nums proportional-nums);
  text-wrap: pretty;
  ${typography.justifyText ? "text-align: justify;" : "text-align: left;"}
  ${typography.hyphenation ? "hyphens: auto; -webkit-hyphens: auto;" : "hyphens: none; -webkit-hyphens: none;"}
}

em.italic-punct-kern,
i.italic-punct-kern {
  padding-right: 0.07em;
}

h1, h2, h3, h4, blockquote, .inset-text, table, code, pre {
  font-variant-numeric: lining-nums tabular-nums;
}

/* Unordered & Ordered Lists */
ul:not(.toc-list),
ol:not(.toc-list) {
  color: #1a1a1a;
  font-family: var(--body-font);
  font-size: var(--base-font-size);
  line-height: var(--base-line-height);
  margin-top: 0.5em;
  margin-bottom: 0.8em;
  padding-left: 1.6em;
}

ul:not(.toc-list) {
  list-style-type: disc;
}

ol:not(.toc-list) {
  list-style-type: decimal;
}

li:not(.toc-entry) {
  color: #1a1a1a;
  font-family: inherit;
  font-size: 1em;
  line-height: inherit;
  margin-top: 0.2em;
  margin-bottom: 0.25em;
  text-indent: 0 !important;
}

li:not(.toc-entry)::marker {
  color: #1a1a1a;
  font-size: 1em;
}

/* Tables & Footnotes */
table.folio-table {
  width: 100%;
  border-collapse: collapse;
  margin: 1.2em 0;
  font-size: 0.92em;
  line-height: 1.35;
  text-indent: 0;
  break-inside: avoid;
}
table.folio-table th,
table.folio-table td {
  border-bottom: 1px solid #d1d5db;
  padding: 0.45em 0.6em;
  text-indent: 0;
}
table.folio-table th {
  border-top: 1.5px solid #374151;
  border-bottom: 1.5px solid #374151;
  font-weight: 700;
}
table.folio-table .align-left { text-align: left; }
table.folio-table .align-center { text-align: center; }
table.folio-table .align-right { text-align: right; }

sup.footnote-ref {
  font-size: 0.72em;
  line-height: 0;
  vertical-align: super;
}
sup.footnote-ref a {
  text-decoration: none;
  color: inherit;
}
aside.section-footnotes {
  margin-top: 2em;
  font-size: 0.85em;
  line-height: 1.4;
}
hr.footnotes-rule {
  width: 32%;
  border: none;
  border-top: 1px solid #9ca3af;
  margin: 0 0 0.8em 0;
}
aside.section-footnotes ol.footnotes-list {
  padding-left: 1.4em;
  margin: 0;
}
aside.section-footnotes li p {
  text-indent: 0 !important;
  margin-bottom: 0.35em;
}

/* The first paragraph of any chapter or after a heading, spacer, or scene break has NO indent */
h1 + p,
h2 + p,
h3 + p,
header + .section-content > p:first-of-type,
.section-content > p:first-of-type,
.has-drop-cap .section-content > p:first-of-type,
.chapter-opening > p:first-of-type,
hr.scene-break + p,
p.paragraph-spacer + p,
p:has(br) {
  text-indent: 0 !important;
}

/* Drop Caps / Chapter Opening Initial */
${dropCaps.enabled ? dropCaps.style === "inline_bold" ? `
/* Inline Bold Initial (1 line tall) */
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter,
.has-drop-cap-inline .section-content > p:first-of-type::first-letter,
.has-drop-cap-inline .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  display: inline !important;
  font-family: ${dropCaps.font || "var(--heading-font)"};
  font-size: 1.25em !important;
  line-height: inherit !important;
  padding: 0 0.05em 0 0 !important;
  margin: 0 !important;
  font-weight: 800 !important;
  color: var(--drop-cap-color, inherit);
}
` : dropCaps.style?.startsWith("smallcaps") ? `
/* Small Capitals Lead-in Words */
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  font-size: inherit !important;
  line-height: inherit !important;
  font-family: inherit !important;
  padding: 0 !important;
}
` : `
/* Classic Drop Cap (2–3 lines tall) */
.has-drop-cap:not(.dropcap-inline):not(.dropcap-smallcaps) .section-content > p:first-of-type::first-letter,
.has-drop-cap:not(.dropcap-inline):not(.dropcap-smallcaps) .chapter-opening > p:first-of-type::first-letter,
.has-drop-cap-classic .section-content > p:first-of-type::first-letter,
.has-drop-cap-classic .chapter-opening > p:first-of-type::first-letter {
  float: left;
  font-family: ${dropCaps.font || "var(--heading-font)"};
  font-size: ${(dropCaps.lines || 2) * 1.15}em;
  line-height: 0.8;
  padding-top: 0.08em;
  padding-right: ${dropCaps.paddingRight || "0.12em"};
  padding-bottom: 0;
  color: var(--drop-cap-color);
  font-weight: bold;
}
` : `
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  font-size: inherit !important;
  line-height: inherit !important;
  font-family: inherit !important;
  padding: 0 !important;
}
`}

/* Small Capitals Lead-in Words */
.chapter-lead-in-words {
  font-variant: small-caps;
  font-feature-settings: "smcp", "c2sc";
  letter-spacing: 0.06em;
}

.chapter-lead-in-words.lead-in-bold {
  font-weight: 700;
}

/* Blockquotes, Inset text, Alignment blocks, Vertical Position blocks, Pre, and Code must NEVER be dropcapped */
blockquote p::first-letter,
blockquote::first-letter,
.inset-text p::first-letter,
.inset-text::first-letter,
.align-block p::first-letter,
.align-block::first-letter,
p:has(> .align-block)::first-letter,
p:has(> .inset-text)::first-letter,
.no-indent-block p::first-letter,
.no-indent-block::first-letter,
.keep-together-block p::first-letter,
.keep-together-block::first-letter,
p.no-indent::first-letter,
p:has(> .no-indent-block)::first-letter,
.vpos-block p::first-letter,
.vpos-block::first-letter,
p.paragraph-spacer::first-letter,
pre p::first-letter,
pre::first-letter,
code p::first-letter,
code::first-letter,
ul li::first-letter,
ol li::first-letter,
li::first-letter {
  float: none !important;
  display: inline !important;
  font-size: inherit !important;
  line-height: inherit !important;
  font-family: inherit !important;
  padding: 0 !important;
  margin: 0 !important;
  font-weight: inherit !important;
  color: inherit !important;
}

/* Ornamental Scene Breaks */
hr.scene-break {
  display: block !important;
  border: none !important;
  text-align: center !important;
  margin: ${sceneBreak.verticalSpace || "1.5em"} auto !important;
  height: auto !important;
  min-height: 1.6em !important;
  line-height: 1.6em !important;
  overflow: visible !important;
  color: #4b5563 !important;
  clear: both !important;
  background: transparent !important;
  box-sizing: content-box !important;
  break-inside: avoid;
  page-break-inside: avoid;
}

hr.scene-break::before {
  content: "${sceneBreak.type === "symbol" ? sceneBreak.symbol || "* * *" : "***"}" !important;
  display: block !important;
  text-align: center !important;
  font-family: var(--heading-font, inherit) !important;
  font-size: 1.15em !important;
  line-height: 1.2 !important;
  color: #4b5563 !important;
  letter-spacing: 0.35em !important;
  padding-left: 0.35em !important;
}

/* Simple Horizontal Rules / Divider Lines */
hr.plain-rule,
hr.rule,
hr.divider,
hr:not(.scene-break) {
  display: block !important;
  border: none !important;
  border-top: 0.75pt solid #d1d5db !important;
  height: 0 !important;
  min-height: 0 !important;
  line-height: 0 !important;
  margin: 1.5em auto !important;
  width: 100% !important;
  clear: both !important;
  box-sizing: content-box !important;
  overflow: visible !important;
  background: transparent !important;
}

hr.plain-rule::before,
hr.rule::before,
hr.divider::before,
hr:not(.scene-break)::before {
  content: none !important;
  display: none !important;
}

hr.plain-rule + p,
hr.rule + p,
hr.divider + p,
hr:not(.scene-break) + p {
  text-indent: 0 !important;
}

/* Blockquotes & Inset Reading Sections */
blockquote, .inset-text, pre, code {
  font-family: var(--inset-font);
  font-size: var(--inset-font-size, 9.5pt);
  font-style: normal;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  font-variant-ligatures: none;
  font-feature-settings: "liga" 0;
  letter-spacing: 0;
}

blockquote {
  margin: 1.4em 2em;
  padding: 0.4em 0;
  border: none;
  background: transparent;
  font-style: normal;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  break-inside: auto;
  page-break-inside: auto;
  orphans: 2;
  widows: 2;
}

blockquote p {
  text-indent: 0;
  margin-bottom: 0.5em;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  font-style: normal;
}

.keep-together-block {
  display: block;
  width: 100%;
  break-inside: avoid !important;
  page-break-inside: avoid !important;
}

/* 1-Line Vertical Spacer Breaks (Single backslash  in manuscript) */
p.paragraph-spacer {
  text-indent: 0 !important;
  margin: 0 !important;
  height: 1.2em;
  min-height: 1.2em;
  line-height: 1.2em;
}

/* Custom Markdown Alignment, Vertical Placement, Casing & Images */
.no-indent,
p.no-indent,
.no-indent-block,
.no-indent-block p,
p:has(> .no-indent-block) {
  text-indent: 0 !important;
}
.no-indent-block {
  display: block;
  width: 100%;
}

.align-block {
  display: block;
  width: 100%;
  text-indent: 0 !important;
}
.align-left, .align-left p { text-align: left !important; text-indent: 0 !important; }
.align-center,
.align-center p,
.align-center div,
.align-center h1,
.align-center h2,
.align-center h3,
[class*="align-center"] p,
.vpos-block.align-center,
.vpos-block.align-center p,
.vpos-block.align-center div {
  text-align: center !important;
  text-indent: 0 !important;
}
.align-right, .align-right p { text-align: right !important; text-indent: 0 !important; }
.align-justify,
.align-justify p,
.align-justify blockquote,
.align-justify blockquote p,
blockquote.align-justify,
blockquote.align-justify p {
  text-align: justify !important;
}

.vpos-block {
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.vpos-block p {
  text-indent: 0 !important;
}
.vpos-0 { margin-top: 0 !important; }
.vpos-25 { margin-top: 18vh !important; }
.vpos-50 { margin-top: 36vh !important; }
.vpos-75 { margin-top: 54vh !important; }
.vpos-100 { margin-top: 68vh !important; }

.text-uppercase { text-transform: uppercase; letter-spacing: 0.04em; }
.text-smallcaps { font-variant: small-caps; font-feature-settings: "smcp"; letter-spacing: 0.03em; }
.text-underline { text-decoration: underline; text-underline-offset: 2px; }

.page-break {
  break-after: page;
  page-break-after: always;
  height: 0;
  margin: 0;
  border: none;
}

figure.folio-figure {
  margin: 1.2em auto;
  text-align: center;
  break-inside: avoid;
  page-break-inside: avoid;
}
figure.folio-figure.align-left { text-align: left; margin-left: 0; }
figure.folio-figure.align-right { text-align: right; margin-right: 0; }
figure.folio-figure img.folio-image {
  max-width: 100%;
  height: auto;
  display: inline-block;
}
figure.folio-figure.is-oversized {
  overflow: visible;
}
figure.folio-figure.is-oversized.align-center {
  display: flex;
  justify-content: center;
  align-items: center;
}
figure.folio-figure.is-oversized.align-left {
  display: flex;
  justify-content: flex-start;
}
figure.folio-figure.is-oversized.align-right {
  display: flex;
  justify-content: flex-end;
}
figure.folio-figure.is-oversized img.folio-image,
.chapter-header-art.is-oversized img.folio-image {
  max-width: none !important;
  max-height: none;
  flex-shrink: 0;
}
.section-title_page img.folio-image,
.title-page-container img.folio-image {
  max-height: none;
}

/* Part Banner / Section Breakers (Isolated Centered Page) */
.section-part_banner,
.part-banner-container {
  height: 100%;
  min-height: 55vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  padding: 25% 10%;
  page-break-before: right;
  break-before: right;
}

.part-banner-title {
  font-family: var(--heading-font);
  font-size: 2.2em;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin: 0;
  line-height: 1.25;
}

.part-banner-subtitle {
  font-family: var(--heading-font);
  font-size: 1.2em;
  font-style: italic;
  font-weight: normal;
  color: #4b5563;
  margin-top: 0.8em;
}

/* Table of Contents */
.section-table_of_contents {
  page-break-before: right;
  break-before: right;
}

.toc-title {
  font-family: var(--heading-font);
  font-size: 1.85em;
  margin-top: 2.5em;
  margin-bottom: 1.5em;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  break-after: avoid;
  page-break-after: avoid;
}

.toc-container,
.toc-list,
.toc-entry {
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
}

.toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.toc-entry {
  margin-bottom: 0.6em;
  font-size: 0.95em;
}

.toc-entry.toc-part-banner {
  margin-top: 1.4em;
  margin-bottom: 0.4em;
  font-family: var(--heading-font);
  font-weight: bold;
  font-size: 1.05em;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  break-after: avoid;
  page-break-after: avoid;
}

.toc-link {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  text-decoration: none;
  color: inherit;
  width: 100%;
}

.toc-text {
  flex: 0 1 auto;
}

.toc-leader {
  flex: 1 1 auto;
  border-bottom: 1px dotted #888;
  margin: 0 8px;
  transform: translateY(-4px);
}

.toc-page {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}

.toc-page::after {
  content: target-counter(attr(href), page);
}

/* Front & Back Matter Specifics */
.section-title_page,
.folio-section-title_page {
  text-align: center;
}

.section-title_page p,
.folio-section-title_page p,
.section-epigraph p,
.folio-section-epigraph p,
.section-part_banner p,
.folio-section-part_banner p {
  text-indent: 0 !important;
}

.title-page-title {
  font-size: 2.4em;
  margin-top: 30%;
  margin-bottom: 0.3em;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.title-page-subtitle {
  font-size: 1.3em;
  font-style: italic;
  font-weight: 300;
  margin-bottom: 2em;
  color: #4b5563;
}

.title-page-author {
  font-size: 1.4em;
  margin-top: 2em;
  letter-spacing: 0.04em;
}

.title-page-publisher {
  font-size: 0.9em;
  letter-spacing: 0.08em;
  margin-top: 35%;
  text-transform: uppercase;
  color: #6b7280;
}

.section-copyright,
.folio-section-copyright {
  font-size: 0.85em;
  line-height: 1.4;
  margin-top: 50%;
  text-align: left;
}

.folio-section-copyright .section-copyright {
  margin-top: 0;
  font-size: 1em;
}

.section-copyright p:not(.align-center):not([class*="align-center"]),
.folio-section-copyright p:not(.align-center):not([class*="align-center"]) {
  text-indent: 0 !important;
  margin-bottom: 0.8em;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
}

.section-dedication,
.folio-section-dedication {
  text-align: center;
  font-style: italic;
  margin-top: 40%;
}

.folio-section-dedication .section-dedication {
  margin-top: 0;
}

.section-dedication p,
.folio-section-dedication p {
  text-indent: 0 !important;
  text-align: center;
}

/* User Custom CSS Overrides */
${theme.customCss || ""}
`;
  }
}

// src/engine/micro-typography.ts
var SKIP_TAGS = new Set([
  "blockquote",
  "pre",
  "code",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "script",
  "style",
  "svg",
  "table",
  "th",
  "td"
]);
var SKIP_CLASS_RE = /\b(?:inset-text|toc-container|toc-list|toc-entry|section-copyright|title-page-container|part-banner-container|chapter-title|chapter-subtitle|section-dedication|no-microtype)\b/i;
var HONORIFIC_RE = /\b(Mr|Mrs|Ms|Miss|Dr|Prof|Rev|St|Sgt|Lt|Capt|Maj|Col|Gen|Cmdr|Adm|Cpl|Pvt|Hon|Sen|Rep)\.\s+(?=[A-Z])/g;
var INITIAL_RE = /(?<=^|[\s(\u201C\u2018"'\u00A0])([A-Z])\.\s+(?=[A-Z])/g;
function applyProseTextMicroType(text) {
  if (!text)
    return text;
  let out = text;
  out = out.replace(HONORIFIC_RE, "$1. ");
  out = out.replace(INITIAL_RE, "$1. ");
  out = out.replace(/(?:\.\s+){2}\./g, "…");
  out = out.replace(/(^|[^.])\.{3}(?!\.)/g, "$1…");
  out = out.replace(/[ \t]+\u2026/g, "…");
  out = out.replace(/[ \t]+\u2014[ \t]+/g, "—");
  return out;
}
function addItalicPunctKernClass(attrs) {
  if (/\bitalic-punct-kern\b/i.test(attrs))
    return attrs;
  if (/\bclass\s*=\s*"([^"]*)"/i.test(attrs)) {
    return attrs.replace(/\bclass\s*=\s*"([^"]*)"/i, (_m, cls) => `class="${cls ? cls + " " : ""}italic-punct-kern"`);
  }
  if (/\bclass\s*=\s*'([^']*)'/i.test(attrs)) {
    return attrs.replace(/\bclass\s*=\s*'([^']*)'/i, (_m, cls) => `class='${cls ? cls + " " : ""}italic-punct-kern'`);
  }
  return `${attrs} class="italic-punct-kern"`;
}
function preventParagraphRunt(pInnerHtml) {
  if (!pInnerHtml || /<(?:br|img)\b/i.test(pInnerHtml))
    return pInnerHtml;
  const plain = pInnerHtml.replace(/<[^>]+>/g, "").replace(/\u00AD/g, "").trim();
  const allWords = plain.split(/\s+/).filter(Boolean);
  if (allWords.length < 4)
    return pInnerHtml;
  const tailMatch = pInnerHtml.match(/^([\s\S]*?\S)([ \t]+)((?:<[a-zA-Z0-9]+\b[^>]*>)*[^\s<>]+(?:\s*<\/[a-zA-Z0-9]+>)*)$/);
  if (!tailMatch)
    return pInnerHtml;
  const [, head, _space, tail] = tailMatch;
  if (/<[^>]*$/.test(head))
    return pInnerHtml;
  const lastPlain = tail.replace(/<[^>]+>/g, "").replace(/\u00AD/g, "").trim();
  const headPlain = head.replace(/<[^>]+>/g, "").replace(/\u00AD/g, "");
  const prevMatch = headPlain.match(/([^\s]+)$/);
  const prevPlain = prevMatch ? prevMatch[1] : "";
  if (lastPlain.length > 0 && lastPlain.length <= 9 && /[A-Za-z0-9]/.test(lastPlain) && prevPlain.length > 0 && prevPlain.length <= 12) {
    return `${head} ${tail}`;
  }
  return pInnerHtml;
}
function enhanceParagraphMarkup(pInnerHtml) {
  let out = pInnerHtml.replace(/<(em|i)\b([^>]*)>((?:(?!<\/?(?:em|i)\b)[\s\S])*?)<\/\1>(?=[?!\u201D"\u2019'\)\];:])/gi, (_m, tag, attrs, inner) => `<${tag}${addItalicPunctKernClass(attrs)}>${inner}</${tag}>`);
  out = preventParagraphRunt(out);
  return out;
}
function applyMicroTypography(html) {
  if (!html)
    return html;
  const tokens = html.split(/(<[^>]+>)/g);
  const skipStack = [];
  const outTokens = [];
  for (const tok of tokens) {
    if (!tok)
      continue;
    if (tok.startsWith("<") && tok.endsWith(">")) {
      outTokens.push(tok);
      const isSelfClosing = tok.endsWith("/>") || /^<(?:br|hr|img|meta|link|input)\b/i.test(tok);
      const closeMatch = tok.match(/^<\/([a-zA-Z0-9:-]+)/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        for (let i = skipStack.length - 1;i >= 0; i--) {
          if (skipStack[i] === tag) {
            skipStack.splice(i, 1);
            break;
          }
        }
        continue;
      }
      if (!isSelfClosing && !tok.startsWith("<!")) {
        const openMatch = tok.match(/^<([a-zA-Z0-9:-]+)/);
        if (openMatch) {
          const tag = openMatch[1].toLowerCase();
          const classMatch = tok.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          const classVal = classMatch ? classMatch[1] ?? classMatch[2] ?? "" : "";
          if (SKIP_TAGS.has(tag) || SKIP_CLASS_RE.test(classVal)) {
            skipStack.push(tag);
          } else if (skipStack.length > 0 && skipStack[skipStack.length - 1] === tag) {
            skipStack.push(tag);
          }
        }
      }
      continue;
    }
    outTokens.push(skipStack.length > 0 ? tok : applyProseTextMicroType(tok));
  }
  const textTransformed = outTokens.join("");
  const paraTokens = textTransformed.split(/(<[^>]+>)/g);
  const pSkipStack = [];
  let result = "";
  let inEligibleP = false;
  let pOpenTag = "";
  let pBuf = "";
  for (const tok of paraTokens) {
    if (!tok)
      continue;
    if (tok.startsWith("<") && tok.endsWith(">")) {
      const isSelfClosing = tok.endsWith("/>") || /^<(?:br|hr|img|meta|link|input)\b/i.test(tok);
      const closeMatch = tok.match(/^<\/([a-zA-Z0-9:-]+)/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        if (tag === "p" && inEligibleP && pSkipStack.length === 0) {
          result += `${pOpenTag}${enhanceParagraphMarkup(pBuf)}</p>`;
          inEligibleP = false;
          pOpenTag = "";
          pBuf = "";
          continue;
        }
        for (let i = pSkipStack.length - 1;i >= 0; i--) {
          if (pSkipStack[i] === tag) {
            pSkipStack.splice(i, 1);
            break;
          }
        }
        if (inEligibleP)
          pBuf += tok;
        else
          result += tok;
        continue;
      }
      if (!isSelfClosing && !tok.startsWith("<!")) {
        const openMatch = tok.match(/^<([a-zA-Z0-9:-]+)/);
        if (openMatch) {
          const tag = openMatch[1].toLowerCase();
          const classMatch = tok.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          const classVal = classMatch ? classMatch[1] ?? classMatch[2] ?? "" : "";
          if (tag === "p" && pSkipStack.length === 0 && !/\bparagraph-spacer\b/i.test(classVal) && !SKIP_CLASS_RE.test(classVal)) {
            inEligibleP = true;
            pOpenTag = tok;
            pBuf = "";
            continue;
          }
          if (SKIP_TAGS.has(tag) || SKIP_CLASS_RE.test(classVal)) {
            pSkipStack.push(tag);
          } else if (pSkipStack.length > 0 && pSkipStack[pSkipStack.length - 1] === tag) {
            pSkipStack.push(tag);
          }
        }
      }
      if (inEligibleP)
        pBuf += tok;
      else
        result += tok;
      continue;
    }
    if (inEligibleP)
      pBuf += tok;
    else
      result += tok;
  }
  if (inEligibleP) {
    result += `${pOpenTag}${enhanceParagraphMarkup(pBuf)}`;
  }
  return result;
}

// src/pipelines/epub/zip-packager.ts
import * as zlib from "zlib";
var CRC_TABLE = new Uint32Array(256);
for (let i = 0;i < 256; i++) {
  let c = i;
  for (let k = 0;k < 8; k++) {
    c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}
function calculateCrc32(data) {
  let crc = 4294967295;
  for (let i = 0;i < data.length; i++) {
    crc = crc >>> 8 ^ CRC_TABLE[(crc ^ data[i]) & 255];
  }
  return (crc ^ 4294967295) >>> 0;
}
function stringToUtf8(str) {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const utf8 = [];
  for (let i = 0;i < str.length; i++) {
    let charcode = str.charCodeAt(i);
    if (charcode < 128)
      utf8.push(charcode);
    else if (charcode < 2048) {
      utf8.push(192 | charcode >> 6, 128 | charcode & 63);
    } else if (charcode < 55296 || charcode >= 57344) {
      utf8.push(224 | charcode >> 12, 128 | charcode >> 6 & 63, 128 | charcode & 63);
    } else {
      i++;
      charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
      utf8.push(240 | charcode >> 18, 128 | charcode >> 12 & 63, 128 | charcode >> 6 & 63, 128 | charcode & 63);
    }
  }
  return new Uint8Array(utf8);
}

class ZipPackager {
  entries = [];
  addFile(path, content, options = {}) {
    this.entries.push({
      path,
      data: content,
      uncompressed: options.uncompressed ?? false
    });
  }
  build() {
    const mimetypeIdx = this.entries.findIndex((e) => e.path === "mimetype");
    if (mimetypeIdx > 0) {
      const [mimetypeEntry] = this.entries.splice(mimetypeIdx, 1);
      this.entries.unshift(mimetypeEntry);
    }
    const processed = [];
    const localChunks = [];
    let currentOffset = 0;
    for (const entry of this.entries) {
      const pathBytes = stringToUtf8(entry.path);
      const dataBytes = typeof entry.data === "string" ? stringToUtf8(entry.data) : entry.data;
      const crc = calculateCrc32(dataBytes);
      let compressionMethod = 0;
      let payloadBytes = dataBytes;
      const shouldCompress = entry.path !== "mimetype" && !entry.uncompressed && dataBytes.length > 0;
      if (shouldCompress) {
        try {
          const deflated = new Uint8Array(zlib.deflateRawSync(dataBytes, { level: 6 }));
          if (deflated.length < dataBytes.length) {
            compressionMethod = 8;
            payloadBytes = deflated;
          }
        } catch {}
      }
      const compressedSize = payloadBytes.length;
      const uncompressedSize = dataBytes.length;
      const recordOffset = currentOffset;
      const header = new Uint8Array(30 + pathBytes.length);
      const view = new DataView(header.buffer);
      view.setUint32(0, 67324752, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 2048, true);
      view.setUint16(8, compressionMethod, true);
      view.setUint16(10, 0, true);
      view.setUint16(12, 33, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, compressedSize, true);
      view.setUint32(22, uncompressedSize, true);
      view.setUint16(26, pathBytes.length, true);
      view.setUint16(28, 0, true);
      header.set(pathBytes, 30);
      localChunks.push(header);
      localChunks.push(payloadBytes);
      currentOffset += header.length + payloadBytes.length;
      processed.push({
        pathBytes,
        dataBytes,
        crc,
        offset: recordOffset,
        compressedSize,
        uncompressedSize,
        compressionMethod
      });
    }
    const centralChunks = [];
    let centralDirSize = 0;
    for (const item of processed) {
      const cdRecord = new Uint8Array(46 + item.pathBytes.length);
      const view = new DataView(cdRecord.buffer);
      view.setUint32(0, 33639248, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 20, true);
      view.setUint16(8, 2048, true);
      view.setUint16(10, item.compressionMethod, true);
      view.setUint16(12, 0, true);
      view.setUint16(14, 33, true);
      view.setUint32(16, item.crc, true);
      view.setUint32(20, item.compressedSize, true);
      view.setUint32(24, item.uncompressedSize, true);
      view.setUint16(28, item.pathBytes.length, true);
      view.setUint16(30, 0, true);
      view.setUint16(32, 0, true);
      view.setUint16(34, 0, true);
      view.setUint16(36, 0, true);
      view.setUint32(38, 0, true);
      view.setUint32(42, item.offset, true);
      cdRecord.set(item.pathBytes, 46);
      centralChunks.push(cdRecord);
      centralDirSize += cdRecord.length;
    }
    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 101010256, true);
    eocdView.setUint16(4, 0, true);
    eocdView.setUint16(6, 0, true);
    eocdView.setUint16(8, processed.length, true);
    eocdView.setUint16(10, processed.length, true);
    eocdView.setUint32(12, centralDirSize, true);
    eocdView.setUint32(16, currentOffset, true);
    eocdView.setUint16(20, 0, true);
    const totalLength = currentOffset + centralDirSize + eocd.length;
    const finalZip = new Uint8Array(totalLength);
    let writePos = 0;
    for (const chunk of localChunks) {
      finalZip.set(chunk, writePos);
      writePos += chunk.length;
    }
    for (const chunk of centralChunks) {
      finalZip.set(chunk, writePos);
      writePos += chunk.length;
    }
    finalZip.set(eocd, writePos);
    return finalZip;
  }
}

// src/pipelines/epub/epub-builder.ts
var HTML_TO_XML_ENTITIES = {
  nbsp: "&#160;",
  iexcl: "&#161;",
  cent: "&#162;",
  pound: "&#163;",
  curren: "&#164;",
  yen: "&#165;",
  brvbar: "&#166;",
  sect: "&#167;",
  uml: "&#168;",
  copy: "&#169;",
  ordf: "&#170;",
  laquo: "&#171;",
  not: "&#172;",
  shy: "&#173;",
  reg: "&#174;",
  macr: "&#175;",
  deg: "&#176;",
  plusmn: "&#177;",
  sup2: "&#178;",
  sup3: "&#179;",
  acute: "&#180;",
  micro: "&#181;",
  para: "&#182;",
  middot: "&#183;",
  cedil: "&#184;",
  sup1: "&#185;",
  ordm: "&#186;",
  raquo: "&#187;",
  frac14: "&#188;",
  frac12: "&#189;",
  frac34: "&#190;",
  iquest: "&#191;",
  Agrave: "&#192;",
  Aacute: "&#193;",
  Acirc: "&#194;",
  Atilde: "&#195;",
  Auml: "&#196;",
  Aring: "&#197;",
  AElig: "&#198;",
  Ccedil: "&#199;",
  Egrave: "&#200;",
  Eacute: "&#201;",
  Ecirc: "&#202;",
  Euml: "&#203;",
  Igrave: "&#204;",
  Iacute: "&#205;",
  Icirc: "&#206;",
  Iuml: "&#207;",
  ETH: "&#208;",
  Ntilde: "&#209;",
  Ograve: "&#210;",
  Oacute: "&#211;",
  Ocirc: "&#212;",
  Otilde: "&#213;",
  Ouml: "&#214;",
  times: "&#215;",
  Oslash: "&#216;",
  Ugrave: "&#217;",
  Uacute: "&#218;",
  Ucirc: "&#219;",
  Uuml: "&#220;",
  Yacute: "&#221;",
  THORN: "&#222;",
  szlig: "&#223;",
  agrave: "&#224;",
  aacute: "&#225;",
  acirc: "&#226;",
  atilde: "&#227;",
  auml: "&#228;",
  aring: "&#229;",
  aelig: "&#230;",
  ccedil: "&#231;",
  egrave: "&#232;",
  eacute: "&#233;",
  ecirc: "&#234;",
  euml: "&#235;",
  igrave: "&#236;",
  iacute: "&#237;",
  icirc: "&#238;",
  iuml: "&#239;",
  eth: "&#240;",
  ntilde: "&#241;",
  ograve: "&#242;",
  oacute: "&#243;",
  ocirc: "&#244;",
  otilde: "&#245;",
  ouml: "&#246;",
  divide: "&#247;",
  oslash: "&#248;",
  ugrave: "&#249;",
  uacute: "&#250;",
  ucirc: "&#251;",
  uuml: "&#252;",
  yacute: "&#253;",
  thorn: "&#254;",
  yuml: "&#255;",
  OElig: "&#338;",
  oelig: "&#339;",
  Scaron: "&#352;",
  scaron: "&#353;",
  Yuml: "&#376;",
  fnof: "&#402;",
  circ: "&#710;",
  tilde: "&#732;",
  ensp: "&#8194;",
  emsp: "&#8195;",
  thinsp: "&#8201;",
  zwnj: "&#8204;",
  zwj: "&#8205;",
  lrm: "&#8206;",
  rlm: "&#8207;",
  ndash: "&#8211;",
  mdash: "&#8212;",
  lsquo: "&#8216;",
  rsquo: "&#8217;",
  sbquo: "&#8218;",
  ldquo: "&#8220;",
  rdquo: "&#8221;",
  bdquo: "&#8222;",
  dagger: "&#8224;",
  Dagger: "&#8225;",
  ddagger: "&#8225;",
  bull: "&#8226;",
  hellip: "&#8230;",
  permil: "&#8240;",
  prime: "&#8242;",
  Prime: "&#8243;",
  lsaquo: "&#8249;",
  rsaquo: "&#8250;",
  oline: "&#8254;",
  frasl: "&#8260;",
  euro: "&#8364;",
  trade: "&#8482;",
  larr: "&#8592;",
  uarr: "&#8593;",
  rarr: "&#8594;",
  darr: "&#8595;",
  harr: "&#8596;",
  minus: "&#8722;",
  le: "&#8804;",
  ge: "&#8805;",
  ne: "&#8800;",
  asymp: "&#8776;",
  infin: "&#8734;",
  loz: "&#9674;",
  spades: "&#9824;",
  clubs: "&#9827;",
  hearts: "&#9829;",
  diams: "&#9830;"
};
var XML_CORE_ENTITIES = new Set(["amp", "lt", "gt", "quot", "apos"]);

class EpubBuilder {
  themeEngine;
  constructor() {
    this.themeEngine = new ThemeEngine;
  }
  build(project) {
    const warnings = [];
    const zip = new ZipPackager;
    const fileEntries = {};
    const mimetypeContent = "application/epub+zip";
    zip.addFile("mimetype", mimetypeContent, { uncompressed: true });
    fileEntries["mimetype"] = mimetypeContent;
    const containerXml = this.generateContainerXml();
    zip.addFile("META-INF/container.xml", containerXml);
    fileEntries["META-INF/container.xml"] = containerXml;
    const packagedImages = [];
    const imageCache = new Map;
    let imageCounter = 1;
    const registerImageBinary = (cacheKey, bytes, mediaType, ext, explicitFilename, explicitId) => {
      const existing = imageCache.get(cacheKey);
      if (existing)
        return existing;
      const dims = this.getImageDimensions(bytes, mediaType);
      const id = explicitId || `img_${String(imageCounter).padStart(2, "0")}`;
      const href = explicitFilename || `images/img_${String(imageCounter).padStart(2, "0")}.${ext}`;
      if (!explicitFilename)
        imageCounter++;
      const entry = {
        id,
        href,
        mediaType,
        width: dims.width,
        height: dims.height
      };
      imageCache.set(cacheKey, entry);
      packagedImages.push(entry);
      zip.addFile(`OEBPS/${href}`, bytes);
      fileEntries[`OEBPS/${href}`] = bytes;
      return entry;
    };
    const packageImageSource = (rawSrc, preferredName, preferredId) => {
      const resolved = this.resolveImageBytes(rawSrc, project);
      if (!resolved)
        return null;
      const cacheKey = `${resolved.mediaType}:${resolved.bytes.length}:${this.quickBytesDigest(resolved.bytes)}`;
      const explicitHref = preferredName ? `images/${preferredName}.${resolved.ext}` : undefined;
      return registerImageBinary(cacheKey, resolved.bytes, resolved.mediaType, resolved.ext, explicitHref, preferredId);
    };
    let coverImage = null;
    if (project.metadata.coverImage) {
      const resolvedCover = this.resolveImageBytes(project.metadata.coverImage, project);
      if (resolvedCover) {
        const dims = this.getImageDimensions(resolvedCover.bytes, resolvedCover.mediaType);
        const coverHref = `images/cover.${resolvedCover.ext}`;
        coverImage = {
          id: "cover-image",
          href: coverHref,
          mediaType: resolvedCover.mediaType,
          width: dims.width,
          height: dims.height
        };
        zip.addFile(`OEBPS/${coverHref}`, resolvedCover.bytes);
        fileEntries[`OEBPS/${coverHref}`] = resolvedCover.bytes;
        const coverXhtml = this.generateCoverXhtml(coverImage, project);
        zip.addFile("OEBPS/cover.xhtml", coverXhtml);
        fileEntries["OEBPS/cover.xhtml"] = coverXhtml;
      } else {
        warnings.push("Cover image was specified but could not be decoded into binary image data.");
      }
    }
    const packagedFonts = [];
    const customFonts = project.theme?.typography?.customFonts || [];
    const usedFontHrefs = new Set;
    customFonts.forEach((font, idx) => {
      if (!font.dataUrl || typeof font.dataUrl !== "string")
        return;
      const decoded = this.decodeFontDataUrl(font.dataUrl, font.format);
      if (!decoded)
        return;
      const cleanName = (font.name || `font_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, "_");
      let fontHref = `fonts/${cleanName}.${decoded.ext}`;
      if (usedFontHrefs.has(fontHref)) {
        fontHref = `fonts/${cleanName}_${idx + 1}.${decoded.ext}`;
      }
      usedFontHrefs.add(fontHref);
      zip.addFile(`OEBPS/${fontHref}`, decoded.bytes);
      fileEntries[`OEBPS/${fontHref}`] = decoded.bytes;
      packagedFonts.push({
        id: `font_${idx + 1}`,
        name: font.name,
        href: fontHref,
        mediaType: decoded.mediaType,
        format: font.format || decoded.format,
        weight: font.weight,
        style: font.style
      });
    });
    const stylesCss = this.generateEpubStyles(project, packagedFonts);
    zip.addFile("OEBPS/styles.css", stylesCss);
    fileEntries["OEBPS/styles.css"] = stylesCss;
    const sectionFiles = [];
    project.sections.forEach((section, index) => {
      const padIndex = String(index + 1).padStart(2, "0");
      const safeSlug = (section.slug || section.id || `sec-${padIndex}`).replace(/[^a-zA-Z0-9._-]/g, "-");
      const filename2 = `section_${padIndex}_${safeSlug}.xhtml`;
      const processedHeaderArt = section.headerArt ? this.rewriteImagesInHtml(section.headerArt, packageImageSource, warnings) : undefined;
      const processedSection = {
        ...section,
        headerArt: processedHeaderArt,
        htmlContent: this.rewriteImagesInHtml(section.htmlContent || "", packageImageSource, warnings)
      };
      const { xhtml, hasSvg } = this.generateSectionXhtml(processedSection, project, packagedImages);
      zip.addFile(`OEBPS/sections/${filename2}`, xhtml);
      fileEntries[`OEBPS/sections/${filename2}`] = xhtml;
      sectionFiles.push({
        id: `sec_${padIndex}`,
        filename: `sections/${filename2}`,
        title: section.title,
        section: processedSection,
        hasSvg
      });
    });
    const includePartBreakers = project.theme?.toc?.includePartBreakers !== false;
    const tocTree = this.buildTocTree(sectionFiles, includePartBreakers);
    const hasNestedToc = tocTree.some((node) => node.children.length > 0);
    const hasExplicitTocSection = sectionFiles.some((s) => s.section.subType === "table_of_contents");
    const includeTocInSpine = project.theme?.toc?.enabled !== false && !hasExplicitTocSection && sectionFiles.length > 1;
    const tocXhtml = this.generateNavXhtml(project, sectionFiles, tocTree, Boolean(coverImage));
    zip.addFile("OEBPS/toc.xhtml", tocXhtml);
    fileEntries["OEBPS/toc.xhtml"] = tocXhtml;
    const tocNcx = this.generateNcx(project, tocTree, hasNestedToc);
    zip.addFile("OEBPS/toc.ncx", tocNcx);
    fileEntries["OEBPS/toc.ncx"] = tocNcx;
    const opfXml = this.generateOpf(project, sectionFiles, {
      coverImage,
      packagedImages,
      packagedFonts,
      includeTocInSpine
    });
    zip.addFile("OEBPS/content.opf", opfXml);
    fileEntries["OEBPS/content.opf"] = opfXml;
    const buffer = zip.build();
    const safeTitle = (project.metadata.title || "book").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const filename = `${safeTitle || "book"}.epub`;
    return {
      filename,
      buffer,
      fileEntries,
      warnings
    };
  }
  generateContainerXml() {
    return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`.trim();
  }
  generateCoverXhtml(coverImage, project) {
    const lang = this.escapeXml(project.metadata.language || "en");
    const w = coverImage.width || 1600;
    const h = coverImage.height || 2560;
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>Cover</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body epub:type="cover" class="cover-page-body">
  <div class="svg-fullpage-cover">
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
      <image width="${w}" height="${h}" xlink:href="${coverImage.href}" href="${coverImage.href}" />
    </svg>
  </div>
</body>
</html>`.trim();
  }
  generateOpf(project, sections, opts) {
    const { metadata } = project;
    const { coverImage, packagedImages, packagedFonts, includeTocInSpine } = opts;
    const modifiedTime = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
    const titleFileAs = this.toFileAsTitle(metadata.title);
    const prelimSubTypes = new Set(["title_page", "half_title", "copyright", "dedication", "epigraph"]);
    const spineItems = [];
    if (coverImage) {
      spineItems.push(`<itemref idref="cover" linear="yes"/>`);
    }
    let insertedToc = false;
    for (const s of sections) {
      if (includeTocInSpine && !insertedToc && !prelimSubTypes.has(s.section.subType)) {
        spineItems.push(`<itemref idref="nav"/>`);
        insertedToc = true;
      }
      spineItems.push(`<itemref idref="${s.id}"/>`);
    }
    if (includeTocInSpine && !insertedToc) {
      spineItems.push(`<itemref idref="nav"/>`);
    }
    const startSection = sections.find((s) => s.section.subType === "chapter") || sections.find((s) => s.section.type === "body") || sections.find((s) => s.section.subType === "prologue") || sections[0];
    const guideRefs = [];
    if (coverImage) {
      guideRefs.push(`<reference type="cover" title="Cover" href="cover.xhtml"/>`);
    }
    guideRefs.push(`<reference type="toc" title="${this.escapeXml(project.theme?.toc?.title || "Table of Contents")}" href="toc.xhtml"/>`);
    if (startSection) {
      guideRefs.push(`<reference type="text" title="Start of Content" href="${startSection.filename}"/>`);
    }
    const creatorLines = (metadata.authors || []).map((a, idx) => {
      const id = `creator-${idx}`;
      const fileAs = this.toFileAsAuthor(a);
      return `<dc:creator id="${id}">${this.escapeXml(a)}</dc:creator>
    <meta refines="#${id}" property="role" scheme="marc:relators">aut</meta>${fileAs ? `
    <meta refines="#${id}" property="file-as">${this.escapeXml(fileAs)}</meta>` : ""}`;
    }).join(`
    `);
    const nonCoverImages = packagedImages.filter((img) => !coverImage || img.id !== coverImage.id);
    return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${this.escapeXml(bookId)}</dc:identifier>
    <dc:title${titleFileAs ? ' id="book-title"' : ""}>${this.escapeXml(metadata.title)}</dc:title>${titleFileAs ? `
    <meta refines="#book-title" property="file-as">${this.escapeXml(titleFileAs)}</meta>` : ""}
    <dc:language>${this.escapeXml(metadata.language || "en")}</dc:language>
    <meta property="dcterms:modified">${modifiedTime}</meta>
    ${coverImage ? `<meta name="cover" content="${coverImage.id}"/>` : ""}
    ${creatorLines}
    ${metadata.publisher ? `<dc:publisher>${this.escapeXml(metadata.publisher)}</dc:publisher>` : ""}
    ${metadata.publicationDate ? `<dc:date>${this.escapeXml(metadata.publicationDate)}</dc:date>` : ""}
    ${metadata.rights ? `<dc:rights>${this.escapeXml(metadata.rights)}</dc:rights>` : ""}
    ${metadata.description ? `<dc:description>${this.escapeXml(metadata.description)}</dc:description>` : ""}
  </metadata>

  <manifest>
    <!-- Stylesheet -->
    <item id="style" href="styles.css" media-type="text/css"/>

    <!-- EPUB 3 Navigation Document -->
    <item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>

    <!-- EPUB 2 NCX Fallback -->
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>

    ${coverImage ? `<!-- Amazon KDP / EPUB 3 Cover -->
    <item id="${coverImage.id}" href="${coverImage.href}" media-type="${coverImage.mediaType}" properties="cover-image"/>
    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml" properties="svg"/>` : ""}

    <!-- Packaged Images -->
    ${nonCoverImages.map((img) => `<item id="${img.id}" href="${img.href}" media-type="${img.mediaType}"/>`).join(`
    `)}

    <!-- Embedded Fonts -->
    ${packagedFonts.map((f) => `<item id="${f.id}" href="${f.href}" media-type="${f.mediaType}"/>`).join(`
    `)}

    <!-- Section Documents -->
    ${sections.map((s) => `<item id="${s.id}" href="${s.filename}" media-type="application/xhtml+xml"${s.hasSvg ? ' properties="svg"' : ""}/>`).join(`
    `)}
  </manifest>

  <spine toc="ncx">
    ${spineItems.join(`
    `)}
  </spine>

  <guide>
    ${guideRefs.join(`
    `)}
  </guide>
</package>`.trim();
  }
  buildTocTree(sections, includePartBreakers) {
    const tocItems = sections.filter((s) => {
      if (s.section.showInToc === false)
        return false;
      if (s.section.subType === "title_page" || s.section.subType === "copyright" || s.section.subType === "table_of_contents")
        return false;
      if (this.isPartSection(s.section) && !includePartBreakers)
        return false;
      return true;
    });
    const roots = [];
    let currentPart = null;
    for (const item of tocItems) {
      if (includePartBreakers && this.isPartSection(item.section)) {
        currentPart = { entry: item, isPart: true, children: [] };
        roots.push(currentPart);
      } else if (currentPart && !this.isBackmatterSection(item.section)) {
        currentPart.children.push({ entry: item, isPart: false, children: [] });
      } else {
        currentPart = null;
        roots.push({ entry: item, isPart: false, children: [] });
      }
    }
    return roots;
  }
  isPartSection(sec) {
    if (sec.subType === "part_banner")
      return true;
    return /^(part|book|act|volume)\b/i.test((sec.title || "").trim());
  }
  isBackmatterSection(sec) {
    if (sec.type === "backmatter")
      return true;
    return /^(afterword|appendix|acknowledgments?|about the author|colophon|glossary|bibliography|index)\b/i.test((sec.title || "").toLowerCase().trim());
  }
  generateNavXhtml(project, sections, tocTree, hasCoverPage) {
    const lang = this.escapeXml(project.metadata.language || "en");
    const tocTitle = project.theme?.toc?.title || "Table of Contents";
    const renderNodes = (nodes) => {
      return nodes.map((node) => {
        const cls = node.isPart ? ' class="toc-item toc-part"' : ' class="toc-item toc-chapter"';
        if (node.children.length > 0) {
          return `<li${cls}><a href="${node.entry.filename}">${this.escapeXml(node.entry.title)}</a>
        <ol class="toc-sublist">
          ${renderNodes(node.children)}
        </ol>
      </li>`;
        }
        return `<li${cls}><a href="${node.entry.filename}">${this.escapeXml(node.entry.title)}</a></li>`;
      }).join(`
      `);
    };
    const bodyStart = sections.find((s) => s.section.subType === "chapter") || sections.find((s) => s.section.type === "body") || sections.find((s) => s.section.subType === "prologue");
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${this.escapeXml(tocTitle)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body epub:type="frontmatter">
  <nav epub:type="toc" id="toc">
    <h1 class="toc-title">${this.escapeXml(tocTitle)}</h1>
    <ol class="toc-list">
      ${renderNodes(tocTree)}
    </ol>
  </nav>

  <nav epub:type="landmarks" hidden="hidden" style="display: none;">
    <h2>Landmarks</h2>
    <ol>
      ${hasCoverPage ? `<li><a epub:type="cover" href="cover.xhtml">Cover</a></li>` : ""}
      ${bodyStart ? `<li><a epub:type="bodymatter" href="${bodyStart.filename}">Start of Content</a></li>` : ""}
      <li><a epub:type="toc" href="toc.xhtml">${this.escapeXml(tocTitle)}</a></li>
    </ol>
  </nav>
</body>
</html>`.trim();
  }
  generateNcx(project, tocTree, hasNestedToc) {
    const { metadata } = project;
    const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
    let playOrder = 1;
    const renderNavPoints = (nodes, indent = "    ") => {
      return nodes.map((node) => {
        const currentOrder = playOrder++;
        const childXml = node.children.length > 0 ? `
${renderNavPoints(node.children, indent + "  ")}
${indent}` : "";
        return `${indent}<navPoint id="navPoint-${currentOrder}" playOrder="${currentOrder}">
${indent}  <navLabel>
${indent}    <text>${this.escapeXml(node.entry.title)}</text>
${indent}  </navLabel>
${indent}  <content src="${node.entry.filename}"/>${childXml}
${indent}</navPoint>`;
      }).join(`
`);
    };
    return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${this.escapeXml(bookId)}"/>
    <meta name="dtb:depth" content="${hasNestedToc ? 2 : 1}"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle>
    <text>${this.escapeXml(metadata.title)}</text>
  </docTitle>
  <docAuthor>
    <text>${this.escapeXml(metadata.authors.join(", "))}</text>
  </docAuthor>
  <navMap>
${renderNavPoints(tocTree, "    ")}
  </navMap>
</ncx>`.trim();
  }
  generateSectionXhtml(section, project, packagedImages) {
    const { metadata } = project;
    const lang = this.escapeXml(metadata.language || "en");
    const epubType = this.resolveEpubType(section.subType);
    const dropCapSetting = project.theme?.dropCaps;
    const isChapter = section.dropCap ?? section.type === "body";
    const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith("smallcaps");
    const dropCapClass = isChapter ? isSmallCaps ? "has-drop-cap dropcap-smallcaps" : dropCapSetting?.style === "inline_bold" ? "has-drop-cap dropcap-inline" : "has-drop-cap dropcap-classic" : "";
    let contentHtml = section.htmlContent || "";
    let hasSvg = false;
    const sb = project.theme?.sceneBreak;
    const isBlankSceneBreak = sb?.type === "space" || sb?.glyph === "blank" || sb?.symbol !== undefined && !sb.symbol.trim();
    const sceneBreakSymbol = isBlankSceneBreak ? "" : sb?.symbol || "* * *";
    contentHtml = contentHtml.replace(/<hr\b[^>]*class=["'][^"']*scene-break[^"']*["'][^>]*\/?>/gi, () => {
      if (isBlankSceneBreak) {
        return '<div class="scene-break scene-break-space" role="separator" aria-label="Scene break">&#160;</div>';
      }
      return `<div class="scene-break" role="separator" aria-label="Scene break">${this.escapeXml(sceneBreakSymbol)}</div>`;
    });
    if (section.subType === "title_page") {
      const textWithoutTags = contentHtml.replace(/<[^>]+>/g, "").trim();
      const imgMatches = [...contentHtml.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)];
      if (!textWithoutTags && imgMatches.length === 1) {
        const imgSrc = imgMatches[0][1];
        const relHref = imgSrc.replace(/^\.\.\//, "");
        const pkgImg = packagedImages.find((p) => p.href === relHref);
        const w = pkgImg?.width || 1600;
        const h = pkgImg?.height || 2560;
        contentHtml = `<div class="svg-fullpage-cover">
  <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
    <image width="${w}" height="${h}" xlink:href="${imgSrc}" href="${imgSrc}" />
  </svg>
</div>`;
        hasSvg = true;
      }
    }
    if (isSmallCaps && dropCapSetting) {
      const count = dropCapSetting.style?.includes("5") ? 5 : 3;
      const isBold = !!dropCapSetting.style?.includes("bold");
      contentHtml = this.wrapLeadInWords(contentHtml, count, isBold);
    }
    const nonMicroTypeSubTypes = new Set(["title_page", "copyright", "part_banner", "table_of_contents", "half_title", "dedication"]);
    if (contentHtml && !nonMicroTypeSubTypes.has(section.subType || "")) {
      contentHtml = applyMicroTypography(contentHtml);
    }
    contentHtml = this.sanitizeHtmlForXhtml(contentHtml);
    const headerHtml = this.sanitizeHtmlForXhtml(this.generateSectionHeader(section, project));
    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${this.escapeXml(section.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles.css" />
</head>
<body epub:type="${epubType}"${hasSvg ? ' class="cover-page-body"' : ""}>
  <section class="folio-section folio-section-${this.escapeXml(section.subType)} ${dropCapClass}" epub:type="${epubType}">
    ${headerHtml}
    <div class="section-content">
      ${contentHtml}
    </div>
  </section>
</body>
</html>`.trim();
    return { xhtml, hasSvg };
  }
  wrapLeadInWords(html, wordCount, isBold) {
    if (!html || !wordCount)
      return html;
    const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let pMatch;
    while ((pMatch = pRegex.exec(html)) !== null) {
      const attrs = pMatch[1] || "";
      const pInner = pMatch[2] || "";
      if (/(?:paragraph-spacer|scene-break|inset-text|blockquote|align-center|align-right|align-block|no-indent)/i.test(attrs)) {
        continue;
      }
      const beforeHtml = html.substring(0, pMatch.index);
      const bqOpens = (beforeHtml.match(/<blockquote\b/gi) || []).length;
      const bqCloses = (beforeHtml.match(/<\/blockquote>/gi) || []).length;
      if (bqOpens > bqCloses)
        continue;
      const vposOpens = (beforeHtml.match(/<div\s+class="[^"]*(?:vpos-block|align-block|no-indent-block)[^"]*"/gi) || []).length;
      const divCloses = (beforeHtml.match(/<\/div>/gi) || []).length;
      if (vposOpens > 0 && vposOpens > divCloses)
        continue;
      const listOpens = (beforeHtml.match(/<(?:ul|ol|li)\b/gi) || []).length;
      const listCloses = (beforeHtml.match(/<\/(?:ul|ol|li)>/gi) || []).length;
      if (listOpens > listCloses)
        continue;
      const trimmedInner = pInner.trim();
      if (!trimmedInner || /^<(?:span\s+class="[^"]*(?:align-block|inset-text|no-indent-block)|figure\b|img\b|br\b|svg\b)/i.test(trimmedInner)) {
        continue;
      }
      if (pInner.includes("chapter-lead-in-words"))
        return html;
      const pStartIndex = pMatch.index + pMatch[0].indexOf(">") + 1;
      const pEndIndex = pStartIndex + pInner.length;
      let wordsSeen = 0;
      let cutIndex = 0;
      let inTag = false;
      let inWord = false;
      let currentTag = "";
      const openTags = [];
      for (let i = 0;i < pInner.length; i++) {
        const ch = pInner[i];
        if (ch === "<") {
          inTag = true;
          currentTag = "<";
        } else if (ch === ">") {
          inTag = false;
          currentTag += ">";
          const closeMatch = currentTag.match(/^<\/([a-zA-Z0-9]+)\s*>$/);
          if (closeMatch) {
            const cName = closeMatch[1].toLowerCase();
            for (let k = openTags.length - 1;k >= 0; k--) {
              if (openTags[k].name === cName) {
                openTags.splice(k, 1);
                break;
              }
            }
          } else if (!/\/\s*>$/.test(currentTag)) {
            const openMatch = currentTag.match(/^<([a-zA-Z0-9]+)\b/);
            if (openMatch) {
              const oName = openMatch[1].toLowerCase();
              if (!["br", "hr", "img"].includes(oName)) {
                openTags.push({ name: oName, openTag: currentTag });
              }
            }
          }
          currentTag = "";
        } else if (inTag) {
          currentTag += ch;
        } else {
          if (/\s/.test(ch)) {
            if (inWord) {
              inWord = false;
              wordsSeen++;
              if (wordsSeen === wordCount) {
                cutIndex = i;
                break;
              }
            }
          } else {
            inWord = true;
          }
        }
      }
      if (inWord && wordsSeen < wordCount) {
        wordsSeen++;
        if (wordsSeen === wordCount) {
          cutIndex = pInner.length;
        }
      }
      if (cutIndex === 0) {
        cutIndex = pInner.length;
        openTags.length = 0;
      }
      const leadInPart = pInner.substring(0, cutIndex);
      const remainingPart = pInner.substring(cutIndex);
      const closingTags = openTags.slice().reverse().map((t) => `</${t.name}>`).join("");
      const reopeningTags = openTags.map((t) => t.openTag).join("");
      const spanClass = isBold ? "chapter-lead-in-words lead-in-bold" : "chapter-lead-in-words";
      const modifiedP = `<span class="${spanClass}">${leadInPart}${closingTags}</span>${reopeningTags}${remainingPart}`;
      return html.substring(0, pStartIndex) + modifiedP + html.substring(pEndIndex);
    }
    return html;
  }
  generateSectionHeader(section, _project) {
    if (section.showTitleInPrint === false)
      return "";
    if (section.subType === "title_page" || section.subType === "copyright" || section.subType === "table_of_contents") {
      return "";
    }
    if (section.subType === "part_banner") {
      if (section.htmlContent && section.htmlContent.includes("part-banner-container")) {
        return "";
      }
    }
    return `
      <header class="section-header${section.headerArt ? " has-header-art" : ""}">
        ${section.headerArt ? `<div class="chapter-header-art">${section.headerArt}</div>` : ""}
        <h1 class="chapter-title">${this.escapeXml(section.title)}</h1>
        ${section.subtitle ? `<h2 class="chapter-subtitle">${this.escapeXml(section.subtitle)}</h2>` : ""}
      </header>`;
  }
  resolveEpubType(subType) {
    switch (subType) {
      case "title_page":
        return "titlepage";
      case "copyright":
        return "copyright-page";
      case "dedication":
        return "dedication";
      case "epigraph":
        return "epigraph";
      case "table_of_contents":
        return "toc";
      case "foreword":
        return "foreword";
      case "preface":
        return "preface";
      case "prologue":
        return "prologue";
      case "chapter":
        return "chapter";
      case "part_banner":
        return "part";
      case "epilogue":
        return "epilogue";
      case "acknowledgments":
        return "acknowledgments";
      case "about_author":
        return "biography";
      case "afterword":
        return "afterword";
      case "appendix":
        return "appendix";
      case "colophon":
        return "colophon";
      default:
        return "chapter";
    }
  }
  generateEpubStyles(project, packagedFonts) {
    const { typography, dropCaps, sceneBreak } = project.theme;
    const bodyFont = typography.bodyFont || "Georgia, serif";
    const headingFont = typography.headingFont || "sans-serif";
    const insetFont = typography.insetFont || '"Courier Prime", monospace';
    const headingFontSize = typography.headingFontSize || "1.75em";
    const insetFontSize = typography.insetFontSize || "0.9em";
    const lineHeight = typography.baseLineHeight || 1.45;
    const isBlockStyle = typography.paragraphStyle === "block";
    const textIndent = isBlockStyle ? "0" : typography.textIndent || "1.5em";
    const paraSpacing = isBlockStyle ? typography.paragraphSpacing || "0.7em" : typography.paragraphSpacing || "0";
    const chapterTopDrop = typography.chapterTopDrop || "0.5in";
    const chapterTitleAlign = typography.chapterTitleAlign || "center";
    const fontFaceCss = packagedFonts.map((f) => {
      const formatStr = f.format ? ` format("${f.format}")` : "";
      return `@font-face {
  font-family: "${f.name}";
  src: url("${f.href}")${formatStr};
  font-weight: ${f.weight ?? "normal"};
  font-style: ${f.style || "normal"};
}`;
    }).join(`

`);
    return `
/* FolioForge EPUB 3 E-Reader Stylesheet (Static, Dark-Mode Safe) */
${fontFaceCss}

body {
  font-family: ${bodyFont};
  font-size: 1em;
  line-height: ${lineHeight};
  color: inherit;
  background-color: transparent;
  margin: 0;
  padding: 0;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  orphans: ${typography.orphans || 2};
  widows: ${typography.widows || 2};
}

body.cover-page-body {
  margin: 0;
  padding: 0;
  text-indent: 0;
  text-align: center;
}

.svg-fullpage-cover {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  text-align: center;
  text-indent: 0;
}

h1, h2, h3, h4 {
  font-family: ${headingFont};
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  color: inherit;
  break-after: avoid;
  page-break-after: avoid;
}

.section-header {
  padding-top: ${chapterTopDrop};
  text-align: ${chapterTitleAlign};
}

.section-header.has-header-art {
  padding-top: 0.35in;
}

.chapter-header-art {
  display: block;
  margin-bottom: 0.75em;
  width: 100%;
  text-align: center;
}

.chapter-header-art.align-left { text-align: left; }
.chapter-header-art.align-right { text-align: right; }

.chapter-header-art img,
.chapter-header-art .folio-image {
  display: inline-block;
  max-width: 100%;
  height: auto;
}

h1.chapter-title {
  font-size: ${headingFontSize};
  margin-top: 0.2em;
  margin-bottom: 0.8em;
  text-align: ${chapterTitleAlign};
  letter-spacing: 0.05em;
  text-transform: uppercase;
  ${typography.chapterTitleUnderline ? `text-decoration: underline;
  text-underline-offset: 4px;` : ""}
}

h2.chapter-subtitle {
  font-size: 0.95em;
  font-style: italic;
  font-weight: normal;
  text-align: ${chapterTitleAlign};
  margin-top: -0.4em;
  margin-bottom: 1.8em;
  opacity: 0.8;
}

h3 {
  font-size: 1.15em;
  margin-top: 1.6em;
  margin-bottom: 0.6em;
}

/* Standard Paragraphs & Indentation Rules */
p {
  margin-top: 0;
  margin-bottom: ${paraSpacing};
  text-indent: ${textIndent};
  color: inherit;
  ${typography.oldstyleFigures ? "font-variant-numeric: oldstyle-nums proportional-nums;" : ""}
  ${typography.justifyText ? "text-align: justify;" : "text-align: left;"}
  ${typography.hyphenation ? "hyphens: auto; -webkit-hyphens: auto;" : "hyphens: none; -webkit-hyphens: none;"}
}

em.italic-punct-kern,
i.italic-punct-kern {
  padding-right: 0.07em;
}

h1, h2, h3, h4, blockquote, .inset-text, table, code, pre {
  font-variant-numeric: lining-nums;
}

ul, ol {
  font-family: ${bodyFont};
  font-size: 1em;
  line-height: ${lineHeight};
  color: inherit;
  margin-top: 0.6em;
  margin-bottom: 0.8em;
  padding-left: 1.8em;
  text-indent: 0;
}

li {
  font-size: 1em;
  color: inherit;
  margin-bottom: 0.25em;
  text-indent: 0;
}

/* Tables & Footnotes */
table.folio-table {
  width: 100%;
  border-collapse: collapse;
  margin: 1.2em 0;
  font-size: 0.92em;
  line-height: 1.35;
  text-indent: 0;
}
table.folio-table th,
table.folio-table td {
  border-bottom: 1px solid currentColor;
  padding: 0.4em 0.55em;
  text-indent: 0;
}
table.folio-table th {
  border-top: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  font-weight: 700;
}
table.folio-table .align-left { text-align: left; }
table.folio-table .align-center { text-align: center; }
table.folio-table .align-right { text-align: right; }

sup.footnote-ref {
  font-size: 0.72em;
  line-height: 0;
  vertical-align: super;
}
sup.footnote-ref a {
  text-decoration: none;
  color: inherit;
}
aside.section-footnotes {
  margin-top: 2em;
  font-size: 0.85em;
  line-height: 1.4;
}
hr.footnotes-rule {
  width: 32%;
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.4;
  margin: 0 0 0.8em 0;
}
aside.section-footnotes ol.footnotes-list {
  padding-left: 1.4em;
  margin: 0;
}
aside.section-footnotes li p {
  text-indent: 0 !important;
  margin-bottom: 0.35em;
}

/* Disable indent after chapter headers, subheadings, scene breaks, and blockquotes */
.section-header + .section-content > p:first-child,
.section-header + .section-content > .chapter-opening > p:first-child,
.chapter-opening > p:first-child,
h1 + p, h2 + p, h3 + p,
hr + p, .scene-break + p, .plain-rule + p, blockquote + p,
.paragraph-continuation {
  text-indent: 0 !important;
}

/* Drop Caps & Small Capitals Chapter Opening */
.has-drop-cap.dropcap-classic .chapter-opening > p:first-of-type::first-letter {
  float: left;
  font-size: 3.1em;
  line-height: 0.85;
  padding-top: 0.05em;
  padding-right: ${dropCaps?.paddingRight || "0.08em"};
  font-family: ${dropCaps?.font || bodyFont};
  color: inherit;
  font-weight: bold;
}

.has-drop-cap.dropcap-inline .chapter-opening > p:first-of-type::first-letter {
  font-size: 1.45em;
  line-height: 1;
  font-weight: bold;
  font-family: ${dropCaps?.font || bodyFont};
  color: inherit;
  letter-spacing: 0.03em;
}

.chapter-lead-in-words {
  font-variant: small-caps;
  letter-spacing: 0.04em;
}

.chapter-lead-in-words.lead-in-bold {
  font-weight: 700;
}

/* Scene Breaks (E-reader native text separator) */
.scene-break,
div.scene-break {
  display: block;
  border: none;
  margin: ${sceneBreak?.verticalSpace || "1.5em"} auto;
  text-align: center;
  text-indent: 0 !important;
  font-size: 1em;
  letter-spacing: 0.35em;
  color: inherit;
  opacity: 0.85;
  break-inside: avoid;
  page-break-inside: avoid;
}

div.scene-break.scene-break-space {
  min-height: 1.6em;
  letter-spacing: normal;
}

hr.plain-rule {
  display: block;
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.35;
  margin: 1.25em auto;
  width: 65%;
  height: 0;
}

/* Secondary / Inset Font (logs, letters, code, system UI) */
blockquote, .inset-text, pre, code {
  font-family: ${insetFont};
  font-size: ${insetFontSize};
  font-style: normal;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
}

p.no-indent,
.no-indent,
.no-indent-block,
.no-indent-block p {
  text-indent: 0 !important;
}

.align-left, .align-left p { text-align: left !important; text-indent: 0 !important; }
.align-center, .align-center p { text-align: center !important; text-indent: 0 !important; }
.align-right, .align-right p { text-align: right !important; text-indent: 0 !important; }
.align-justify,
.align-justify p,
.align-justify blockquote,
.align-justify blockquote p,
blockquote.align-justify,
blockquote.align-justify p {
  text-align: justify !important;
}

.keep-together-block {
  break-inside: avoid;
  page-break-inside: avoid;
}

.vpos-block {
  margin-top: 1.2em;
  margin-bottom: 1.2em;
}
.vpos-block.vpos-25 { margin-top: 12%; }
.vpos-block.vpos-50 { margin-top: 28%; }
.vpos-block.vpos-75 { margin-top: 42%; }

.paragraph-spacer {
  min-height: 1em;
  margin: 0;
  text-indent: 0 !important;
}

.page-break {
  page-break-before: always;
  break-before: page;
}

.text-uppercase { text-transform: uppercase; letter-spacing: 0.04em; }
.text-smallcaps { font-variant: small-caps; letter-spacing: 0.04em; }
.text-underline { text-decoration: underline; }

figure.folio-figure {
  margin: 1.2em auto;
  text-align: center;
  text-indent: 0;
}

figure.folio-figure img,
img.folio-image,
figure.folio-figure.is-oversized img.folio-image {
  max-width: 100% !important;
  height: auto;
}

blockquote {
  margin: 1.2em 1.6em;
  font-family: ${insetFont};
  font-size: ${insetFontSize};
  font-style: normal;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  break-inside: auto;
  page-break-inside: auto;
}
blockquote p {
  text-indent: 0 !important;
  margin-bottom: 0.5em;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  font-style: normal;
}

/* Frontmatter Specifics */
.section-copyright p,
.folio-section-copyright p {
  font-size: 0.88em;
  text-indent: 0 !important;
  text-align: center;
  margin-bottom: 0.75em;
}

.section-dedication p,
.folio-section-dedication p {
  text-indent: 0 !important;
  text-align: center;
  font-style: italic;
  margin-top: 3em;
}

.part-banner-container {
  text-align: center;
  margin-top: 25%;
}

h1.part-banner-title {
  font-family: ${headingFont};
  font-size: ${headingFontSize};
  text-transform: uppercase;
  letter-spacing: 0.12em;
  text-align: center;
}

/* Clickable E-Reader Table of Contents (toc.xhtml) */
nav#toc {
  margin: 0;
  padding: 0;
}

h1.toc-title {
  font-family: ${headingFont};
  font-size: ${headingFontSize};
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-top: 1em;
  margin-bottom: 1.4em;
  break-after: avoid;
  page-break-after: avoid;
}

nav#toc ol.toc-list,
nav#toc ol.toc-sublist {
  list-style: none !important;
  list-style-type: none !important;
  padding-left: 0;
  margin: 0;
  text-indent: 0;
}

nav#toc ol.toc-sublist {
  padding-left: 1.25em;
  margin-top: 0.35em;
}

nav#toc li.toc-item {
  margin-bottom: 0.45em;
  text-indent: 0;
}

nav#toc li.toc-part {
  margin-top: 1.1em;
  margin-bottom: 0.5em;
  font-family: ${headingFont};
  font-weight: 700;
  letter-spacing: 0.04em;
}

nav#toc li.toc-part > a {
  text-transform: uppercase;
}

nav#toc a {
  text-decoration: none;
  color: inherit;
}
`.trim();
  }
  rewriteImagesInHtml(html, packageImageSource, warnings) {
    if (!html)
      return html;
    return html.replace(/<img\b([^>]*?)src=(["'])([^"']+)\2([^>]*?)\/?>/gi, (full, pre, quote, src, post) => {
      if (src.startsWith("../images/") || src.startsWith("images/")) {
        return `<img${pre}src=${quote}${src}${quote}${post} />`;
      }
      const packaged = packageImageSource(src);
      if (!packaged) {
        if (src.startsWith("asset://")) {
          warnings.push(`Missing image asset during EPUB export: ${src}`);
        }
        return full;
      }
      return `<img${pre}src=${quote}../${packaged.href}${quote}${post} />`;
    });
  }
  resolveImageBytes(rawSrc, project) {
    if (!rawSrc || typeof rawSrc !== "string")
      return null;
    if (rawSrc.startsWith("data:image/")) {
      return this.decodeImageDataUrl(rawSrc);
    }
    if (rawSrc.startsWith("asset://") && project.assets) {
      const cleanName = rawSrc.replace(/^asset:\/\/+/i, "").trim();
      let decoded = cleanName;
      try {
        decoded = decodeURIComponent(cleanName);
      } catch {
        decoded = cleanName;
      }
      const tryKeys = [
        rawSrc,
        cleanName,
        decoded,
        decoded.replace(/\s+/g, "_"),
        decoded.replace(/_/g, " "),
        cleanName.replace(/_/g, " "),
        cleanName.replace(/\s+/g, "_")
      ];
      for (const k of tryKeys) {
        const val = project.assets[k];
        if (typeof val === "string" && val.startsWith("data:image/")) {
          return this.decodeImageDataUrl(val);
        }
      }
      const lowerSet = new Set(tryKeys.map((k) => k.toLowerCase()));
      for (const [assetKey, val] of Object.entries(project.assets)) {
        if (lowerSet.has(assetKey.toLowerCase()) && typeof val === "string" && val.startsWith("data:image/")) {
          return this.decodeImageDataUrl(val);
        }
      }
    }
    return null;
  }
  decodeImageDataUrl(dataUrl) {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
    if (!match)
      return null;
    const rawMime = match[1].toLowerCase();
    const mediaType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    const extMap = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif",
      "image/svg+xml": "svg"
    };
    const ext = extMap[mediaType] || "png";
    const bytes = this.base64ToBytes(match[2].replace(/\s+/g, ""));
    return { bytes, mediaType, ext };
  }
  decodeFontDataUrl(dataUrl, hintFormat) {
    const match = dataUrl.match(/^data:([^;,]+);base64,([\s\S]+)$/);
    if (!match)
      return null;
    const rawMime = match[1].toLowerCase();
    let ext = "ttf";
    let format = hintFormat || "truetype";
    let mediaType = "font/ttf";
    if (rawMime.includes("woff2") || format === "woff2") {
      ext = "woff2";
      format = "woff2";
      mediaType = "font/woff2";
    } else if (rawMime.includes("woff") || format === "woff") {
      ext = "woff";
      format = "woff";
      mediaType = "font/woff";
    } else if (rawMime.includes("otf") || rawMime.includes("opentype") || format === "opentype") {
      ext = "otf";
      format = "opentype";
      mediaType = "font/otf";
    }
    const bytes = this.base64ToBytes(match[2].replace(/\s+/g, ""));
    return { bytes, mediaType, ext, format };
  }
  base64ToBytes(base64) {
    if (typeof Buffer !== "undefined") {
      return new Uint8Array(Buffer.from(base64, "base64"));
    }
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0;i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  quickBytesDigest(bytes) {
    let h = 2166136261;
    const step = Math.max(1, Math.floor(bytes.length / 64));
    for (let i = 0;i < bytes.length; i += step) {
      h ^= bytes[i];
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }
  getImageDimensions(bytes, mediaType) {
    const fallback = { width: 1600, height: 2560 };
    try {
      if ((mediaType === "image/png" || bytes.length >= 24 && bytes[0] === 137 && bytes[1] === 80) && bytes.length >= 24) {
        if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
          const width = (bytes[16] << 24 | bytes[17] << 16 | bytes[18] << 8 | bytes[19]) >>> 0;
          const height = (bytes[20] << 24 | bytes[21] << 16 | bytes[22] << 8 | bytes[23]) >>> 0;
          if (width > 0 && height > 0)
            return { width, height };
        }
      }
      if (bytes.length >= 4 && bytes[0] === 255 && bytes[1] === 216) {
        let offset = 2;
        while (offset + 4 < bytes.length) {
          if (bytes[offset] !== 255) {
            offset++;
            continue;
          }
          while (offset < bytes.length && bytes[offset] === 255)
            offset++;
          if (offset >= bytes.length)
            break;
          const marker = bytes[offset++];
          if (marker === 217 || marker === 218)
            break;
          if (marker === 0 || marker === 1 || marker >= 208 && marker <= 215)
            continue;
          if (offset + 2 > bytes.length)
            break;
          const segLen = bytes[offset] << 8 | bytes[offset + 1];
          if (marker >= 192 && marker <= 207 && marker !== 196 && marker !== 200 && marker !== 204) {
            if (offset + 7 <= bytes.length) {
              const height = bytes[offset + 3] << 8 | bytes[offset + 4];
              const width = bytes[offset + 5] << 8 | bytes[offset + 6];
              if (width > 0 && height > 0)
                return { width, height };
            }
            break;
          }
          if (segLen < 2)
            break;
          offset += segLen;
        }
      }
    } catch {}
    return fallback;
  }
  sanitizeHtmlForXhtml(html) {
    if (!html)
      return "";
    let out = html.replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (full, name) => {
      if (XML_CORE_ENTITIES.has(name))
        return full;
      if (Object.prototype.hasOwnProperty.call(HTML_TO_XML_ENTITIES, name)) {
        return HTML_TO_XML_ENTITIES[name];
      }
      return `&amp;${name};`;
    });
    out = out.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, "&amp;");
    out = out.replace(/<(br|hr|img)(\b[^>]*?)>/gi, (m, tag, attrs) => {
      if (/\/\s*>$/.test(m))
        return m;
      return `<${tag.toLowerCase()}${attrs} />`;
    });
    return out;
  }
  toFileAsAuthor(name) {
    const trimmed = (name || "").trim();
    if (!trimmed || trimmed.includes(","))
      return trimmed;
    const parts = trimmed.split(/\s+/);
    if (parts.length < 2)
      return trimmed;
    const last = parts.pop();
    return `${last}, ${parts.join(" ")}`;
  }
  toFileAsTitle(title) {
    const trimmed = (title || "").trim();
    const m = trimmed.match(/^(The|An|A)\s+(.+)$/i);
    if (!m)
      return "";
    return `${m[2]}, ${m[1]}`;
  }
  escapeXml(str) {
    return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
}

// src/engine/css-paged-media.ts
class CssPagedMediaCompiler {
  themeEngine;
  constructor() {
    this.themeEngine = new ThemeEngine;
  }
  compile(project) {
    const { theme, metadata } = project;
    const baseTypography = this.themeEngine.generateBaseStyles(theme);
    const pagedMediaRules = this.generatePagedMediaRules(theme, metadata);
    return `
${baseTypography}

${pagedMediaRules}
    `.trim();
  }
  generatePagedMediaRules(theme, metadata) {
    const { trim, margins, runningHeaders, pageNumbers } = theme;
    const bookTitleEscaped = this.escapeCssString(metadata.title);
    const authorNameEscaped = this.escapeCssString(metadata.authors.join(", "));
    const versoHeaderText = runningHeaders.versoContent === "book_title" ? `"${bookTitleEscaped}"` : runningHeaders.versoContent === "author_name" ? `"${authorNameEscaped}"` : runningHeaders.versoContent === "chapter_title" ? "string(chapter-title)" : runningHeaders.versoContent === "custom" ? `"${this.escapeCssString(runningHeaders.versoCustomText || "")}"` : "none";
    const rectoHeaderText = runningHeaders.rectoContent === "chapter_title" ? "string(chapter-title)" : runningHeaders.rectoContent === "book_title" ? `"${bookTitleEscaped}"` : runningHeaders.rectoContent === "author_name" ? `"${authorNameEscaped}"` : runningHeaders.rectoContent === "custom" ? `"${this.escapeCssString(runningHeaders.rectoCustomText || "")}"` : "none";
    const headerFontCss = runningHeaders.font ? runningHeaders.font.includes(",") || runningHeaders.font.includes('"') || runningHeaders.font.includes("'") ? runningHeaders.font : `"${runningHeaders.font}", var(--heading-font)` : "var(--header-font, var(--heading-font))";
    return `
/* ==========================================================================
   CSS PAGED MEDIA RULES (W3C Paged Media Module Level 3)
   ========================================================================== */

@page {
  size: ${trim.width} ${trim.height};
  marks: crop;
  bleed: ${trim.bleed || "0.125in"};
  margin-top: ${margins.top};
  margin-bottom: ${margins.bottom};

  /* Default bottom-center page counter if configured */
  ${pageNumbers.position === "footer_center" ? `
  @bottom-center {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
    padding-bottom: 0.25in;
  }
  ` : ""}
}

/* Verso (Left / Even) Pages */
@page :left {
  margin-left: ${margins.outer};
  margin-right: ${margins.inner}; /* Binding Gutter on Right */

  ${runningHeaders.enabled ? `
  @top-left {
    ${pageNumbers.position === "header_outer" ? `
    content: counter(page);
    font-family: var(--body-font);
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    color: #4b5563;
    padding-top: 0.22in;
    ` : "content: none;"}
  }

  @top-center {
    content: ${versoHeaderText};
    font-family: ${headerFontCss};
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    letter-spacing: ${runningHeaders.letterSpacing || "0.12em"};
    text-transform: uppercase;
    color: #4b5563;
    padding-top: 0.22in;
  }
  ` : `
  @top-left { content: none; }
  @top-center { content: none; }
  `}

  ${pageNumbers.position === "footer_outer" ? `
  @bottom-left {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
    padding-bottom: 0.25in;
  }
  @bottom-right {
    content: none;
  }
  ` : ""}
}

/* Recto (Right / Odd) Pages */
@page :right {
  margin-left: ${margins.inner}; /* Binding Gutter on Left */
  margin-right: ${margins.outer};

  ${runningHeaders.enabled ? `
  @top-center {
    content: ${rectoHeaderText};
    font-family: ${headerFontCss};
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    letter-spacing: ${runningHeaders.letterSpacing || "0.12em"};
    text-transform: uppercase;
    color: #4b5563;
    padding-top: 0.22in;
  }

  @top-right {
    ${pageNumbers.position === "header_outer" ? `
    content: counter(page);
    font-family: var(--body-font);
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    color: #4b5563;
    padding-top: 0.22in;
    ` : "content: none;"}
  }
  ` : `
  @top-center { content: none; }
  @top-right { content: none; }
  `}

  ${pageNumbers.position === "footer_outer" ? `
  @bottom-right {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-left {
    content: none;
  }
  ` : ""}
}

/* Blank Pages (created automatically by break-before: right) */
@page :blank {
  @top-left { content: none; }
  @top-center { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-center { content: none; }
  @bottom-right { content: none; }
}

/* Named Page for Section Title / Opening Pages */
@page chapter-page:first {
  @top-left { content: none; }
  @top-center { content: none; }
  @top-right { content: none; }
  ${pageNumbers.suppressOnFirstPageOfSection ? `
  @bottom-center { content: none; }
  @bottom-left { content: none; }
  @bottom-right { content: none; }
  ` : ""}
}

/* Front Matter Page Numbering (Roman Numerals or Suppressed) */
${pageNumbers.frontmatterFormat === "roman" ? `
@page frontmatter-page {
  size: ${trim.width} ${trim.height};
  margin-top: ${margins.top};
  margin-bottom: ${margins.bottom};

  ${pageNumbers.position === "footer_center" ? `
  @bottom-center {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  ` : ""}
}

@page frontmatter-page:left {
  margin-left: ${margins.outer};
  margin-right: ${margins.inner};
  ${pageNumbers.position === "footer_outer" ? `
  @bottom-left {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-right { content: none; }
  ` : ""}
}

@page frontmatter-page:right {
  margin-left: ${margins.inner};
  margin-right: ${margins.outer};
  ${pageNumbers.position === "footer_outer" ? `
  @bottom-right {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-left { content: none; }
  ` : ""}
}

section.folio-section-type-frontmatter {
  page: frontmatter-page;
}
` : pageNumbers.frontmatterFormat === "none" ? `
section.folio-section-type-frontmatter {
  page: unnumbered-page;
}
` : ""}

/* String set mapping for dynamic running headers */
h1.chapter-title {
  string-set: chapter-title content();
}

/* Book Sections and Page Breaks */
section.folio-section {
  page: chapter-page;
}

section.section-break-right {
  break-before: right;
  page-break-before: right;
}

section.section-break-after-right {
  break-after: right;
  page-break-after: right;
}

section.section-break-always {
  break-before: page;
  page-break-before: always;
}

/* Page Counter Reset on First Body Chapter */
${pageNumbers.startOnFirstChapter ? `
section.folio-first-body-chapter,
section.folio-section-type-body:first-of-type {
  counter-reset: page 1;
}
` : ""}

/* Suppress headers and footers on title, copyright, part banners, and unnumbered pages */
section.folio-section-title_page,
section.folio-section-half_title,
section.folio-section-copyright,
section.folio-section-part_banner {
  page: unnumbered-page;
}

@page unnumbered-page {
  @top-left { content: none; }
  @top-center { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-center { content: none; }
  @bottom-right { content: none; }
}

/* Paged.js Header Rule Accent */
${runningHeaders.ruleAbove || runningHeaders.rulePosition === "above" ? `
.pagedjs_margin-top-center,
.pagedjs_margin-top-left,
.pagedjs_margin-top-right {
  border-top: 0.5pt solid #d1d5db;
  padding-top: 4pt;
}
` : runningHeaders.showRule ? `
.pagedjs_margin-top-center-corner,
.pagedjs_margin-top-center {
  border-bottom: 0.5pt solid #d1d5db;
  padding-bottom: 4pt;
}
` : ""}

/* Paged.js Footer Rule Accent (above page numbers) */
${theme?.pageNumbers?.showRule ? `
.pagedjs_margin-bottom-center,
.pagedjs_margin-bottom-left,
.pagedjs_margin-bottom-right {
  border-top: 0.5pt solid #d1d5db;
  padding-top: 4pt;
}
` : ""}
`;
  }
  escapeCssString(str) {
    return (str || "").replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
  }
}

// src/engine/hyphenator.ts
var SOFT_HYPHEN = "­";
var VOWELS = new Set(["a", "e", "i", "o", "u", "y"]);
var INSEPARABLE_CLUSTERS = new Set([
  "ch",
  "sh",
  "th",
  "ph",
  "wh",
  "ck",
  "gh",
  "ng",
  "qu",
  "dg",
  "bl",
  "br",
  "cl",
  "cr",
  "dr",
  "fl",
  "fr",
  "gl",
  "gr",
  "pl",
  "pr",
  "sc",
  "sk",
  "sl",
  "sm",
  "sn",
  "sp",
  "st",
  "sw",
  "tr",
  "tw",
  "wr",
  "scr",
  "shr",
  "spl",
  "spr",
  "str",
  "thr",
  "sch",
  "chr",
  "phr",
  "thr"
]);
var PREFIXES = [
  "counter",
  "electro",
  "pseudo",
  "intro",
  "macro",
  "micro",
  "multi",
  "super",
  "trans",
  "ultra",
  "under",
  "hyper",
  "inter",
  "anti",
  "auto",
  "over",
  "post",
  "semi",
  "non",
  "pre",
  "sub",
  "tele",
  "dis",
  "mis",
  "out",
  "un",
  "re",
  "de",
  "en",
  "em",
  "in",
  "im"
];
var SUFFIXES = [
  "ization",
  "isation",
  "ational",
  "fulness",
  "lessness",
  "ousness",
  "ibility",
  "ability",
  "ography",
  "ology",
  "metry",
  "sphere",
  "scope",
  "atious",
  "itious",
  "ative",
  "itive",
  "ement",
  "iness",
  "ation",
  "ition",
  "ution",
  "sion",
  "tion",
  "ment",
  "ness",
  "less",
  "able",
  "ible",
  "ical",
  "ious",
  "eous",
  "uous",
  "ally",
  "fully",
  "ingly",
  "ward",
  "wise",
  "ship",
  "hood",
  "like",
  "some",
  "ence",
  "ance",
  "ant",
  "ent",
  "ing",
  "est",
  "ism",
  "ist",
  "ity",
  "ize",
  "ise",
  "ous",
  "ive",
  "ary",
  "ory",
  "ful"
];
var EXCEPTION_MAP = {
  through: "through",
  thought: "thought",
  thoughts: "thoughts",
  though: "though",
  although: "al-though",
  against: "against",
  enough: "enough",
  brougham: "brougham",
  straight: "straight",
  strength: "strength",
  length: "length",
  breathe: "breathe",
  breathing: "breath-ing",
  people: "peo-ple",
  because: "be-cause",
  between: "be-tween",
  before: "be-fore",
  behind: "be-hind",
  around: "around",
  should: "should",
  would: "would",
  could: "could",
  friend: "friend",
  friends: "friends",
  change: "change",
  changed: "changed",
  changing: "chang-ing",
  strange: "strange",
  stranger: "stran-ger",
  strangers: "stran-gers",
  please: "please",
  someone: "some-one",
  something: "some-thing",
  somewhere: "some-where",
  everyone: "ev-ery-one",
  everything: "ev-ery-thing",
  everywhere: "ev-ery-where",
  nothing: "noth-ing",
  anything: "any-thing",
  another: "an-other",
  together: "to-geth-er",
  without: "with-out",
  within: "with-in",
  instead: "in-stead",
  towards: "to-wards",
  already: "al-ready",
  perhaps: "per-haps",
  whether: "wheth-er",
  neither: "nei-ther",
  further: "fur-ther",
  mother: "moth-er",
  father: "fa-ther",
  brother: "broth-er",
  sister: "sis-ter",
  daughter: "daugh-ter",
  shoulder: "shoul-der",
  shoulders: "shoul-ders",
  window: "win-dow",
  windows: "win-dows",
  shadow: "shad-ow",
  shadows: "shad-ows",
  follow: "fol-low",
  followed: "fol-lowed",
  following: "fol-low-ing",
  moment: "mo-ment",
  moments: "mo-ments",
  second: "sec-ond",
  seconds: "sec-onds",
  minute: "min-ute",
  minutes: "min-utes",
  silence: "si-lence",
  silent: "si-lent",
  silently: "si-lent-ly",
  sudden: "sud-den",
  suddenly: "sud-den-ly",
  slowly: "slow-ly",
  quickly: "quick-ly",
  quietly: "qui-et-ly",
  different: "dif-fer-ent",
  difference: "dif-fer-ence",
  important: "im-por-tant",
  possible: "pos-si-ble",
  possibly: "pos-si-bly",
  impossible: "im-pos-si-ble",
  probable: "prob-a-ble",
  probably: "prob-a-bly",
  actually: "ac-tu-ally",
  certain: "cer-tain",
  certainly: "cer-tain-ly",
  remember: "re-mem-ber",
  remembered: "re-mem-bered",
  question: "ques-tion",
  questions: "ques-tions",
  answer: "an-swer",
  answered: "an-swered",
  understand: "un-der-stand",
  understanding: "un-der-stand-ing",
  continue: "con-tin-ue",
  continued: "con-tin-ued",
  continuing: "con-tin-u-ing",
  appear: "ap-pear",
  appeared: "ap-peared",
  disappear: "dis-ap-pear",
  disappeared: "dis-ap-peared",
  whisper: "whis-per",
  whispered: "whis-pered",
  whispering: "whis-per-ing",
  morning: "morn-ing",
  evening: "eve-ning",
  tonight: "to-night",
  tomorrow: "to-mor-row",
  yesterday: "yes-ter-day",
  government: "gov-ern-ment",
  intelligence: "in-tel-li-gence",
  intelligent: "in-tel-li-gent",
  monitoring: "mon-i-tor-ing",
  monitored: "mon-i-tored",
  dominated: "dom-i-nated",
  dominating: "dom-i-nat-ing",
  punishment: "pun-ish-ment",
  information: "in-for-ma-tion",
  communication: "com-mu-ni-ca-tion",
  communications: "com-mu-ni-ca-tions",
  transmission: "trans-mis-sion",
  transmissions: "trans-mis-sions",
  consciousness: "con-scious-ness",
  surveillance: "sur-veil-lance",
  atmosphere: "at-mos-phere",
  atmospheric: "at-mos-pher-ic",
  temperature: "tem-per-a-ture",
  immediately: "im-me-di-ate-ly",
  unfortunately: "un-for-tu-nate-ly",
  approximately: "ap-prox-i-mate-ly",
  extraordinary: "ex-traor-di-nary",
  civilization: "civ-i-li-za-tion",
  civilizations: "civ-i-li-za-tions",
  infrastructure: "in-fra-struc-ture",
  electromagnetic: "elec-tro-mag-net-ic",
  chronological: "chron-o-log-i-cal",
  authorization: "au-tho-ri-za-tion",
  reconnaissance: "re-con-nais-sance",
  observation: "ob-ser-va-tion",
  observations: "ob-ser-va-tions",
  assessment: "as-sess-ment",
  deployment: "de-ploy-ment",
  residential: "res-i-den-tial",
  destruction: "de-struc-tion",
  evacuation: "evac-u-a-tion",
  perimeter: "pe-rim-e-ter",
  trajectory: "tra-jec-tory",
  velocity: "ve-loc-i-ty",
  protocol: "pro-to-col",
  protocols: "pro-to-cols",
  secondary: "sec-ond-ary",
  frequency: "fre-quen-cy",
  frequencies: "fre-quen-cies",
  artificial: "ar-ti-fi-cial",
  mechanical: "me-chan-i-cal",
  electronic: "elec-tron-ic",
  electronics: "elec-tron-ics",
  biological: "bi-o-log-i-cal",
  psychological: "psy-cho-log-i-cal",
  technological: "tech-no-log-i-cal",
  technology: "tech-nol-o-gy",
  international: "in-ter-na-tion-al",
  environmental: "en-vi-ron-men-tal",
  environment: "en-vi-ron-ment",
  neighborhood: "neigh-bor-hood",
  relationship: "re-la-tion-ship",
  relationships: "re-la-tion-ships",
  responsibility: "re-spon-si-bil-i-ty",
  automatically: "au-to-mat-i-cal-ly",
  simultaneously: "si-mul-ta-ne-ous-ly",
  characteristic: "char-ac-ter-is-tic",
  characteristics: "char-ac-ter-is-tics",
  designation: "des-ig-na-tion",
  coordinator: "co-or-di-na-tor",
  planetary: "plan-e-tary",
  galactic: "ga-lac-tic",
  gravity: "grav-i-ty",
  gravitational: "grav-i-ta-tion-al",
  signature: "sig-na-ture",
  signatures: "sig-na-tures",
  interference: "in-ter-fer-ence",
  navigation: "nav-i-ga-tion",
  propulsion: "pro-pul-sion",
  calibration: "cal-i-bra-tion",
  calibrated: "cal-i-brat-ed",
  interference_pattern: "in-ter-fer-ence",
  resilience: "re-sil-ience",
  population: "pop-u-la-tion",
  military: "mil-i-tary",
  authority: "au-thor-i-ty",
  authorities: "au-thor-i-ties",
  everything_else: "ev-ery-thing",
  hospital: "hos-pi-tal",
  building: "build-ing",
  buildings: "build-ings",
  attention: "at-ten-tion",
  condition: "con-di-tion",
  conditions: "con-di-tions",
  direction: "di-rec-tion",
  directions: "di-rec-tions",
  expression: "ex-pres-sion",
  impression: "im-pres-sion",
  confusion: "con-fu-sion",
  decision: "de-ci-sion",
  decisions: "de-ci-sions",
  distance: "dis-tance",
  distances: "dis-tances",
  presence: "pres-ence",
  existence: "ex-is-tence",
  experience: "ex-pe-ri-ence",
  experienced: "ex-pe-ri-enced",
  movement: "move-ment",
  movements: "move-ments",
  statement: "state-ment",
  instrument: "in-stru-ment",
  instruments: "in-stru-ments",
  experiment: "ex-per-i-ment",
  department: "de-part-ment",
  comfortable: "com-fort-able",
  uncomfortable: "un-com-fort-able",
  significant: "sig-nif-i-cant",
  significantly: "sig-nif-i-cant-ly",
  particular: "par-tic-u-lar",
  particularly: "par-tic-u-lar-ly",
  especially: "es-pe-cial-ly",
  eventually: "even-tu-ally",
  originally: "orig-i-nal-ly",
  completely: "com-plete-ly",
  obviously: "ob-vi-ous-ly",
  carefully: "care-ful-ly",
  desperately: "des-per-ate-ly",
  reluctantly: "re-luc-tant-ly",
  unexpectedly: "un-ex-pect-ed-ly",
  everything2: "ev-ery-thing"
};
function isVowel(ch) {
  return VOWELS.has(ch.toLowerCase());
}
function applyExceptionBreaks(originalWord, patterned) {
  if (!patterned.includes("-"))
    return originalWord;
  const parts = patterned.split("-");
  let offset = 0;
  const out = [];
  for (let i = 0;i < parts.length; i++) {
    const segLen = parts[i].length;
    out.push(originalWord.slice(offset, offset + segLen));
    offset += segLen;
  }
  return out.join(SOFT_HYPHEN);
}
function heuristicBreakIndices(lower) {
  const n = lower.length;
  const rawBreaks = new Set;
  for (const pre of PREFIXES) {
    if (lower.startsWith(pre) && pre.length >= 3 && n - pre.length >= 3) {
      const nextCh = lower[pre.length];
      if (!isVowel(pre[pre.length - 1]) || !isVowel(nextCh)) {
        rawBreaks.add(pre.length);
      }
    }
  }
  for (const suf of SUFFIXES) {
    if (lower.endsWith(suf) && suf.length >= 3 && n - suf.length >= 3) {
      const idx = n - suf.length;
      if ((suf === "tion" || suf === "sion") && !isVowel(lower[idx - 1]) && lower[idx - 1] !== "n" && lower[idx - 1] !== "r" && lower[idx - 1] !== "s") {
        rawBreaks.add(idx);
      } else {
        rawBreaks.add(idx);
      }
      if (suf === "ation" && idx >= 3 && isVowel(lower[idx - 1]) === false) {
        if (n - 4 >= 3)
          rawBreaks.add(n - 4);
      }
    }
  }
  let i = 0;
  while (i < n) {
    while (i < n && !isVowel(lower[i]))
      i++;
    while (i < n && isVowel(lower[i]))
      i++;
    const cStart = i;
    while (i < n && !isVowel(lower[i]))
      i++;
    const cEnd = i;
    const cLen = cEnd - cStart;
    const hasFollowingVowel = cEnd < n;
    if (!hasFollowingVowel || cStart === 0)
      continue;
    const remainder = lower.slice(cEnd);
    const isSilentEnding = remainder === "e" || remainder === "ed" || remainder === "es";
    if (isSilentEnding && cLen <= 1)
      continue;
    if ((remainder === "e" || remainder === "es") && cLen >= 2 && lower[cEnd - 1] === "l") {
      const preL = cEnd - 2;
      if (preL >= 3 && n - preL >= 3) {
        if (lower[preL - 1] === lower[preL]) {
          rawBreaks.add(preL);
        } else {
          rawBreaks.add(preL);
        }
      }
      continue;
    }
    if (cLen === 2) {
      const pair = lower.slice(cStart, cEnd);
      if (pair[0] === pair[1]) {
        rawBreaks.add(cStart + 1);
      } else if (!INSEPARABLE_CLUSTERS.has(pair)) {
        rawBreaks.add(cStart + 1);
      } else {
        if (cStart >= 3 && n - cStart >= 3) {
          rawBreaks.add(cStart);
        }
      }
    } else if (cLen >= 3) {
      const last3 = lower.slice(cEnd - 3, cEnd);
      const last2 = lower.slice(cEnd - 2, cEnd);
      if (cLen >= 4 && INSEPARABLE_CLUSTERS.has(last3)) {
        rawBreaks.add(cEnd - 3);
      } else if (INSEPARABLE_CLUSTERS.has(last2)) {
        rawBreaks.add(cEnd - 2);
      } else {
        rawBreaks.add(cStart + 1);
      }
    }
  }
  const sorted = Array.from(rawBreaks).filter((idx) => idx >= 3 && n - idx >= 3).sort((a, b) => a - b);
  const filtered = [];
  let last = 0;
  for (const idx of sorted) {
    if (idx - last >= 2) {
      filtered.push(idx);
      last = idx;
    }
  }
  return filtered;
}
function hyphenateWord(word) {
  if (!word || word.length < 6)
    return word;
  if (word.includes(SOFT_HYPHEN) || word.includes("-") || word.includes("–") || word.includes("—")) {
    return word;
  }
  if (/https?:\/\/|www\.|@/i.test(word))
    return word;
  if (/\d/.test(word))
    return word;
  const match = word.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
  if (!match)
    return word;
  const [, leading, core, trailing] = match;
  if (core.length < 6)
    return word;
  if (core === core.toUpperCase())
    return word;
  if (/[a-z][A-Z]/.test(core))
    return word;
  const lower = core.toLowerCase();
  const mapped = EXCEPTION_MAP[lower];
  if (mapped !== undefined) {
    const applied = applyExceptionBreaks(core, mapped);
    return `${leading}${applied}${trailing}`;
  }
  const indices = heuristicBreakIndices(lower);
  if (indices.length === 0)
    return word;
  let result = "";
  let prev = 0;
  for (const idx of indices) {
    result += core.slice(prev, idx) + SOFT_HYPHEN;
    prev = idx;
  }
  result += core.slice(prev);
  return `${leading}${result}${trailing}`;
}
var SKIP_TAGS2 = new Set([
  "blockquote",
  "pre",
  "code",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "script",
  "style",
  "svg",
  "table",
  "th",
  "td"
]);
var SKIP_CLASS_RE2 = /\b(?:inset-text|toc-container|toc-list|toc-entry|section-copyright|title-page-container|part-banner-container|chapter-title|chapter-subtitle|no-hyphen|section-dedication)\b/i;
function hyphenateHtml(html) {
  if (!html)
    return html;
  const tokens = html.split(/(<[^>]+>)/g);
  const skipStack = [];
  let output = "";
  for (const tok of tokens) {
    if (!tok)
      continue;
    if (tok.startsWith("<") && tok.endsWith(">")) {
      output += tok;
      const isSelfClosing = tok.endsWith("/>") || /^<(?:br|hr|img|meta|link|input)\b/i.test(tok);
      const closeMatch = tok.match(/^<\/([a-zA-Z0-9:-]+)/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        for (let i = skipStack.length - 1;i >= 0; i--) {
          if (skipStack[i] === tag) {
            skipStack.splice(i, 1);
            break;
          }
        }
        continue;
      }
      if (!isSelfClosing && !tok.startsWith("<!")) {
        const openMatch = tok.match(/^<([a-zA-Z0-9:-]+)/);
        if (openMatch) {
          const tag = openMatch[1].toLowerCase();
          const classMatch = tok.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          const classVal = classMatch ? classMatch[1] ?? classMatch[2] ?? "" : "";
          if (SKIP_TAGS2.has(tag) || SKIP_CLASS_RE2.test(classVal)) {
            skipStack.push(tag);
          } else if (skipStack.length > 0 && skipStack[skipStack.length - 1] === tag) {
            skipStack.push(tag);
          }
        }
      }
      continue;
    }
    if (skipStack.length > 0) {
      output += tok;
      continue;
    }
    const hyphenated = tok.replace(/(&[a-zA-Z0-9#]+;)|([A-Za-z]{6,})/g, (full, entity, alphaWord) => {
      if (entity)
        return entity;
      return hyphenateWord(alphaWord);
    });
    output += hyphenated;
  }
  return output;
}

// src/pipelines/pdf/paged-media-html.ts
class PagedMediaHtmlGenerator {
  pagedMediaCompiler;
  constructor() {
    this.pagedMediaCompiler = new CssPagedMediaCompiler;
  }
  generate(project, options = {}) {
    const {
      includePagedJsScript = true,
      pagedJsSourceUrl = "https://unpkg.com/pagedjs/dist/paged.polyfill.js",
      enablePreviewToolbar = true
    } = options;
    const printCss = this.pagedMediaCompiler.compile(project);
    const sectionsHtml = this.generateSectionsHtml(project);
    return `<!DOCTYPE html>
<html lang="${project.metadata.language || "en"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400..700;1,400..700&family=Crimson+Pro:ital,wght@0,400..900;1,400..900&family=EB+Garamond:ital,wght@0,400..800;1,400..800&family=Gelasio:ital,wght@0,400..700;1,400..700&family=Inconsolata:wght@400..700&family=Inter:wght@400..800&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&family=Roboto+Mono:ital,wght@0,400..700;1,400..700&family=Tinos:ital,wght@0,400;0,700;1,400;1,700&display=swap" />
  <style id="folioforge-print-styles">
${printCss}
  </style>

  ${enablePreviewToolbar ? `
  <style id="folioforge-preview-ui-styles">
    /* Screen Preview Shell & Bookspread Staging */
    @media screen {
      body {
        background-color: #2b2e38;
        margin: 0;
        padding: 40px 0 80px 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        min-height: 100vh;
        box-sizing: border-box;
      }

      #folio-toolbar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 52px;
        background: #18191f;
        border-bottom: 1px solid #3f4251;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 20px;
        color: #f3f4f6;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        z-index: 9999;
        box-shadow: 0 2px 10px rgba(0,0,0,0.3);
      }

      .toolbar-left, .toolbar-right {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .toolbar-title {
        font-weight: 600;
        color: #e5e7eb;
        letter-spacing: 0.02em;
      }

      .toolbar-badge {
        background: #374151;
        color: #93c5fd;
        padding: 3px 8px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 500;
      }

      .toolbar-button {
        background: #374151;
        color: #f3f4f6;
        border: 1px solid #4b5563;
        padding: 6px 14px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        transition: all 0.15s ease;
      }

      .toolbar-button:hover {
        background: #4b5563;
        border-color: #6b7280;
      }

      .toolbar-button.primary {
        background: #2563eb;
        border-color: #3b82f6;
      }

      .toolbar-button.primary:hover {
        background: #1d4ed8;
      }

      /* View mode segmented toggle in preview toolbar */
      .view-mode-group {
        display: inline-flex;
        background: #111827;
        border-radius: 6px;
        padding: 2px;
        gap: 2px;
        border: 1px solid #374151;
      }
      .view-mode-group .toolbar-button {
        background: transparent;
        border: none;
        border-radius: 4px;
        padding: 5px 10px;
        font-size: 11px;
      }
      .view-mode-group .toolbar-button.active {
        background: #2563eb;
        color: #ffffff;
      }
      .view-mode-group .toolbar-button:hover:not(.active) {
        background: rgba(255, 255, 255, 0.08);
      }

      /* Paged.js Generated Pages Base */
      .pagedjs_pages {
        display: flex;
        justify-content: center;
        align-items: flex-start;
        box-sizing: border-box;
      }

      .pagedjs_page {
        background: #ffffff;
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.45);
        border-radius: 1px;
        box-sizing: border-box;
        margin: 0;
        flex-shrink: 0;
      }

      /* 1. Spread Mode: Facing pages bound with center spine */
      body.view-mode-spread .pagedjs_pages,
      body.spread-mode .pagedjs_pages {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0;
        max-width: calc(2 * ${project.theme.trim.width} + 24px);
        margin: 30px auto;
      }
      body.view-mode-spread .pagedjs_left_page,
      body.spread-mode .pagedjs_left_page {
        box-shadow: -8px 8px 24px rgba(0,0,0,0.35);
        border-right: 1px solid #d4d4d8;
        margin-bottom: 28px;
      }
      body.view-mode-spread .pagedjs_right_page,
      body.spread-mode .pagedjs_right_page {
        box-shadow: 8px 8px 24px rgba(0,0,0,0.35);
        margin-bottom: 28px;
      }
      body.view-mode-spread .pagedjs_first_page,
      body.spread-mode .pagedjs_first_page {
        margin-left: ${project.theme.trim.width};
      }

      /* 2. Dynamic Grid Mode: Uniform margins reflowing to window */
      body.view-mode-dynamic .pagedjs_pages {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 28px;
        max-width: 100%;
        margin: 30px auto;
      }
      body.view-mode-dynamic .pagedjs_page {
        box-shadow: 0 8px 24px rgba(0,0,0,0.35);
        margin: 0;
      }

      /* 3. Single Page Mode: Centered vertical stream */
      body.view-mode-single .pagedjs_pages {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 32px;
        margin: 30px auto;
      }
      body.view-mode-single .pagedjs_page {
        box-shadow: 0 8px 24px rgba(0,0,0,0.35);
        margin: 0;
      }
    }

    @media print {
      #folio-toolbar {
        display: none !important;
      }
    }
  </style>
  ` : ""}

  ${includePagedJsScript ? `<script src="${pagedJsSourceUrl}"></script>` : ""}
  <script>
    function setPreviewMode(mode) {
      document.body.classList.remove('view-mode-single', 'view-mode-spread', 'view-mode-dynamic', 'spread-mode');
      document.body.classList.add('view-mode-' + mode);
      if (mode === 'spread') document.body.classList.add('spread-mode');
      document.querySelectorAll('.view-mode-group .toolbar-button').forEach(function(b) {
        b.classList.toggle('active', b.id === 'btn-mode-' + mode);
      });
    }
  </script>
</head>
<body class="view-mode-spread spread-mode">
  ${enablePreviewToolbar ? `
  <div id="folio-toolbar">
    <div class="toolbar-left">
      <span class="toolbar-title">FolioForge Print Preview</span>
      <span class="toolbar-badge">${project.theme.trim.preset.replace("_", " ").toUpperCase()} (${project.theme.trim.width} × ${project.theme.trim.height})</span>
      <span class="toolbar-badge">Gutter: ${project.theme.margins.inner}</span>
    </div>
    <div class="toolbar-right">
      <div class="view-mode-group" role="radiogroup" aria-label="View Mode">
        <button class="toolbar-button" id="btn-mode-single" onclick="setPreviewMode('single')">Single</button>
        <button class="toolbar-button active" id="btn-mode-spread" onclick="setPreviewMode('spread')">Facing Spread</button>
        <button class="toolbar-button" id="btn-mode-dynamic" onclick="setPreviewMode('dynamic')">Dynamic Grid</button>
      </div>
      <button class="toolbar-button primary" onclick="window.print()">Print / Export PDF</button>
    </div>
  </div>
  ` : ""}

  <div id="book-content">
${sectionsHtml}
  </div>
</body>
</html>`;
  }
  generateSectionsHtml(project) {
    const omitTocInPdf = project.theme?.toc?.omitInPdf === true;
    const sections = (project.sections || []).filter((sec) => {
      if (omitTocInPdf && sec.subType === "table_of_contents")
        return false;
      return true;
    });
    let isFirstBodySection = true;
    const dropCapSetting = project.theme?.dropCaps;
    const forcePartRecto = project.theme?.pageNumbers?.forcePartRecto ?? true;
    const forceChapterRecto = project.theme?.pageNumbers?.forceChapterRecto ?? false;
    const hyphenationEnabled = project.theme?.typography?.hyphenation !== false;
    const overrides = project.sectionOverrides || {};
    const nonHyphenatedSubTypes = new Set([
      "title_page",
      "copyright",
      "part_banner",
      "table_of_contents",
      "half_title",
      "dedication"
    ]);
    return sections.map((section) => {
      const ovKey = `${section.subType || ""}:${section.title || ""}`;
      const explicitOverride = overrides[ovKey]?.pageBreakBefore || overrides[section.id]?.pageBreakBefore;
      let effectiveBreak;
      if (explicitOverride && explicitOverride !== "auto") {
        effectiveBreak = explicitOverride;
      } else if (section.pageBreakBefore === "left") {
        effectiveBreak = "left";
      } else if (section.subType === "part_banner") {
        effectiveBreak = forcePartRecto ? "right" : "always";
      } else if (section.type === "body") {
        effectiveBreak = forceChapterRecto ? "right" : "always";
      } else {
        effectiveBreak = section.pageBreakBefore || "always";
      }
      const afterPartClass = section.subType === "part_banner" && forcePartRecto ? "section-break-after-right" : "";
      const breakClass = (effectiveBreak === "right" ? "section-break-right" : effectiveBreak === "always" ? "section-break-always" : "") + (afterPartClass ? ` ${afterPartClass}` : "");
      const isChapter = section.dropCap ?? section.type === "body";
      const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith("smallcaps");
      const dropCapClass = isChapter && dropCapSetting?.enabled !== false ? isSmallCaps ? "has-drop-cap dropcap-smallcaps" : dropCapSetting?.style === "inline_bold" ? "has-drop-cap dropcap-inline" : "has-drop-cap dropcap-classic" : "";
      const typeClass = `folio-section-type-${section.type}`;
      let firstBodyClass = "";
      if (section.type === "body" && isFirstBodySection) {
        firstBodyClass = "folio-first-body-chapter";
        isFirstBodySection = false;
      }
      let content = section.htmlContent;
      if (section.subType === "table_of_contents" && (!content || !content.includes("toc-list"))) {
        content = this.renderTableOfContents(project);
      } else if (isSmallCaps && dropCapSetting) {
        const count = dropCapSetting.style?.includes("5") ? 5 : 3;
        const isBold = !!dropCapSetting.style?.includes("bold");
        content = this.wrapLeadInWords(content, count, isBold);
      }
      if (content && !nonHyphenatedSubTypes.has(section.subType || "")) {
        content = applyMicroTypography(content);
      }
      if (hyphenationEnabled && content && !nonHyphenatedSubTypes.has(section.subType || "")) {
        content = hyphenateHtml(content);
      }
      return `
    <!-- Section: ${this.escapeHtml(section.title)} (${section.type}/${section.subType}) -->
    <section id="${section.id}" class="folio-section folio-section-${section.subType} ${typeClass} ${firstBodyClass} ${breakClass} ${dropCapClass}">
      ${this.renderSectionHeader(section, project)}
      <div class="section-content">
        ${content}
      </div>
    </section>
      `;
    }).join(`
`);
  }
  wrapLeadInWords(html, wordCount, isBold) {
    if (!html || !wordCount)
      return html;
    const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let pMatch;
    while ((pMatch = pRegex.exec(html)) !== null) {
      const attrs = pMatch[1] || "";
      const pInner = pMatch[2] || "";
      if (/(?:paragraph-spacer|scene-break|inset-text|blockquote|align-center|align-right|align-block|no-indent)/i.test(attrs)) {
        continue;
      }
      const beforeHtml = html.substring(0, pMatch.index);
      const bqOpens = (beforeHtml.match(/<blockquote\b/gi) || []).length;
      const bqCloses = (beforeHtml.match(/<\/blockquote>/gi) || []).length;
      if (bqOpens > bqCloses)
        continue;
      const vposOpens = (beforeHtml.match(/<div\s+class="[^"]*(?:vpos-block|align-block|no-indent-block)[^"]*"/gi) || []).length;
      const divCloses = (beforeHtml.match(/<\/div>/gi) || []).length;
      if (vposOpens > 0 && vposOpens > divCloses)
        continue;
      const listOpens = (beforeHtml.match(/<(?:ul|ol|li)\b/gi) || []).length;
      const listCloses = (beforeHtml.match(/<\/(?:ul|ol|li)>/gi) || []).length;
      if (listOpens > listCloses)
        continue;
      const trimmedInner = pInner.trim();
      if (!trimmedInner || /^<(?:span\s+class="[^"]*(?:align-block|inset-text|no-indent-block)|figure\b|img\b|br\b)/i.test(trimmedInner)) {
        continue;
      }
      if (pInner.includes("chapter-lead-in-words"))
        return html;
      const pStartIndex = pMatch.index + pMatch[0].indexOf(">") + 1;
      const pEndIndex = pStartIndex + pInner.length;
      let wordsSeen = 0;
      let cutIndex = 0;
      let inTag = false;
      let inWord = false;
      let currentTag = "";
      const openTags = [];
      for (let i = 0;i < pInner.length; i++) {
        const ch = pInner[i];
        if (ch === "<") {
          inTag = true;
          currentTag = "<";
        } else if (ch === ">") {
          inTag = false;
          currentTag += ">";
          const closeMatch = currentTag.match(/^<\/([a-zA-Z0-9]+)\s*>$/);
          if (closeMatch) {
            const cName = closeMatch[1].toLowerCase();
            for (let k = openTags.length - 1;k >= 0; k--) {
              if (openTags[k].name === cName) {
                openTags.splice(k, 1);
                break;
              }
            }
          } else if (!/\/\s*>$/.test(currentTag)) {
            const openMatch = currentTag.match(/^<([a-zA-Z0-9]+)\b/);
            if (openMatch) {
              const oName = openMatch[1].toLowerCase();
              if (!["br", "hr", "img"].includes(oName)) {
                openTags.push({ name: oName, openTag: currentTag });
              }
            }
          }
          currentTag = "";
        } else if (inTag) {
          currentTag += ch;
        } else {
          if (/\s/.test(ch)) {
            if (inWord) {
              inWord = false;
              wordsSeen++;
              if (wordsSeen === wordCount) {
                cutIndex = i;
                break;
              }
            }
          } else {
            inWord = true;
          }
        }
      }
      if (inWord && wordsSeen < wordCount) {
        wordsSeen++;
        if (wordsSeen === wordCount) {
          cutIndex = pInner.length;
        }
      }
      if (cutIndex === 0) {
        cutIndex = pInner.length;
        openTags.length = 0;
      }
      const leadInPart = pInner.substring(0, cutIndex);
      const remainingPart = pInner.substring(cutIndex);
      const closingTags = openTags.slice().reverse().map((t) => `</${t.name}>`).join("");
      const reopeningTags = openTags.map((t) => t.openTag).join("");
      const spanClass = isBold ? "chapter-lead-in-words lead-in-bold" : "chapter-lead-in-words";
      const modifiedP = `<span class="${spanClass}">${leadInPart}${closingTags}</span>${reopeningTags}${remainingPart}`;
      return html.substring(0, pStartIndex) + modifiedP + html.substring(pEndIndex);
    }
    return html;
  }
  renderSectionHeader(section, project) {
    if (section.showTitleInPrint === false)
      return "";
    if (section.subType === "title_page" || section.subType === "copyright" || section.subType === "part_banner" || section.subType === "table_of_contents") {
      return "";
    }
    return `
      <header class="section-header${section.headerArt ? " has-header-art" : ""}">
        ${section.headerArt ? `<div class="chapter-header-art">${section.headerArt}</div>` : ""}
        <h1 class="chapter-title">${this.escapeHtml(section.title)}</h1>
        ${section.subtitle ? `<h2 class="chapter-subtitle">${this.escapeHtml(section.subtitle)}</h2>` : ""}
      </header>`;
  }
  renderTableOfContents(project) {
    const includeParts = project.theme.toc?.includePartBreakers ?? true;
    const tocTitle = project.theme.toc?.title || "Contents";
    const entries = project.sections.filter((sec) => {
      if (!sec.showInToc)
        return false;
      if (sec.subType === "table_of_contents" || sec.subType === "title_page" || sec.subType === "copyright")
        return false;
      if (sec.subType === "part_banner" && !includeParts)
        return false;
      return true;
    }).map((sec) => {
      if (sec.subType === "part_banner") {
        return `      <li class="toc-entry toc-part-banner">
        <span class="toc-text">${this.escapeHtml(sec.title)}</span>
      </li>`;
      }
      return `      <li class="toc-entry">
        <a class="toc-link" href="#${sec.id}">
          <span class="toc-text">${this.escapeHtml(sec.title)}</span>
          <span class="toc-leader"></span>
          <span class="toc-page"></span>
        </a>
      </li>`;
    }).join(`
`);
    return `
      <div class="toc-container">
        <h1 class="toc-title">${this.escapeHtml(tocTitle)}</h1>
        <ul class="toc-list">
${entries}
        </ul>
      </div>`;
  }
  escapeHtml(str) {
    return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
}

// src/ingestion/semantic-normalizer.ts
class SemanticNormalizer {
  options;
  constructor(options = {}) {
    this.options = {
      preserveItalics: options.preserveItalics ?? true,
      preserveBold: options.preserveBold ?? true,
      normalizeQuotes: options.normalizeQuotes ?? true,
      detectSceneBreaks: options.detectSceneBreaks ?? true,
      stripEmptyParagraphs: options.stripEmptyParagraphs ?? true
    };
  }
  normalize(rawHtml) {
    if (!rawHtml || typeof rawHtml !== "string")
      return "";
    let html = rawHtml;
    html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
    html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
    html = html.replace(/<!--[\s\S]*?-->/g, "");
    html = html.replace(/<\/?\w+:[^>]*>/gi, "");
    html = html.replace(/<p[^>]*>\s*\[(?:rule|hr|line|divider|separator)(?::(\d+%?)|\|(\d+%?))?\]\s*<\/p>/gi, (m, w1, w2) => {
      const w = w1 || w2;
      return w ? `<hr class="plain-rule" style="width: ${w.endsWith("%") ? w : w + "%"};" />` : '<hr class="plain-rule" />';
    });
    if (this.options.detectSceneBreaks) {
      html = html.replace(/<p[^>]*>\s*(?:(?:\*[\s*]*\*)|(?:-[\s-]*-[-\s]*)|(?:_[\s_]*_[_\s]*)|(?:❦[\s❦]*)|(?:✦[\s✦]*)|###|\[scene[-_]?break\])\s*<\/p>/gi, '<hr class="scene-break" />');
      html = html.replace(/<hr(?![^>]*\bclass="(?:plain-rule|rule|divider|footnotes-rule)")\b[^>]*>/gi, '<hr class="scene-break" />');
    }
    html = html.replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/gi, (match, level, content) => {
      const cleanContent = this.cleanInlineElements(content).trim();
      return `<h${level}>${cleanContent}</h${level}>`;
    });
    html = this.cleanSpansAndAttributes(html);
    if (this.options.normalizeQuotes) {
      html = this.applySmartPunctuation(html);
    }
    html = this.normalizeParagraphs(html);
    if (this.options.stripEmptyParagraphs) {
      html = html.replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "");
    }
    html = this.ensureSelfClosingTags(html);
    return html.trim();
  }
  cleanSpansAndAttributes(html) {
    html = html.replace(/<span\b[^>]*\bstyle=(?:"([^"]*)"|'([^']*)')[^>]*>(.*?)<\/span>/gi, (match, s1, s2, content) => {
      const style = s1 || s2 || "";
      let result = content;
      if (/font-style:\s*italic/i.test(style) && this.options.preserveItalics) {
        result = `<em>${result}</em>`;
      }
      if (/font-weight:\s*(bold|[7-9]00)/i.test(style) && this.options.preserveBold) {
        result = `<strong>${result}</strong>`;
      }
      return result;
    });
    const kerningSpanRegex = /<span(\s+class="(?:text-uppercase|text-smallcaps|text-underline|align-block[^"]*|inset-text|no-indent-block)")>((?:(?!<span\b)[\s\S])*?)<\/span>/gi;
    while (kerningSpanRegex.test(html)) {
      html = html.replace(kerningSpanRegex, "<kerning-span$1>$2</kerning-span>");
    }
    html = html.replace(/<\/?span[^>]*>/gi, "");
    html = html.replace(/<(\/?)kerning-span\b/gi, "<$1span");
    html = html.replace(/<(?!img\b|hr\b)([a-z0-9]+)\b([^>]*?)\s+style=(?:"[^"]*"|'[^']*')([^>]*)>/gi, "<$1$2$3>");
    return html;
  }
  cleanInlineElements(text) {
    return text.replace(/<span[^>]*>(.*?)<\/span>/gi, "$1").replace(/&nbsp;/g, " ");
  }
  normalizeParagraphs(html) {
    html = html.replace(/<div(?![^>]*\bclass="(?:vpos-block|align-block|no-indent-block|keep-together-block|page-break|title-page-container|part-banner-container|section-copyright|section-dedication))[^>]*>(.*?)<\/div>/gis, "$1");
    const lines = html.split(`
`);
    const resultLines = [];
    let openBlockDepth = 0;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line)
        continue;
      const opens = (line.match(/<(p|blockquote|ul|ol|li|h[1-6]|div|section|header|footer|pre|figure|table|thead|tbody|tr|th|td|aside)\b/gi) || []).length;
      const closes = (line.match(/<\/(p|blockquote|ul|ol|li|h[1-6]|div|section|header|footer|pre|figure|table|thead|tbody|tr|th|td|aside)>/gi) || []).length;
      if (openBlockDepth > 0 || line.startsWith("<") || line.endsWith(">")) {
        resultLines.push(line);
      } else {
        resultLines.push(`<p>${line}</p>`);
      }
      openBlockDepth = Math.max(0, openBlockDepth + opens - closes);
    }
    return resultLines.join(`
`);
  }
  applySmartPunctuation(html) {
    const tokens = html.split(/(<[^>]+>)/g);
    return tokens.map((token) => {
      if (token.startsWith("<") && token.endsWith(">")) {
        return token;
      }
      let s = token;
      s = s.replace(/---/g, "—");
      s = s.replace(/--/g, "—");
      s = s.replace(/\.\.\./g, "…");
      s = s.replace(/(\w)'(\w)/g, "$1’$2");
      s = s.replace(/'(\d{2}s?)/g, "’$1");
      s = s.replace(/(^|[\s(\[{<—–])'(\S)/g, "$1‘$2");
      s = s.replace(/(\S)'(?=[\s)\]}>.,!?;:—–]|$)/g, "$1’");
      s = s.replace(/(^|[\s(\[{<—–])"(\S)/g, "$1“$2");
      s = s.replace(/(\S)"(?=[\s)\]}>.,!?;:—–]|$)/g, "$1”");
      return s;
    }).join("");
  }
  ensureSelfClosingTags(html) {
    let res = html;
    res = res.replace(/<br(?:\s*\/?>|\s+[^>]*\/?>)/gi, (m) => {
      const inside = m.replace(/^<br/i, "").replace(/\/?>$/, "").trim();
      return inside ? `<br ${inside} />` : "<br />";
    });
    res = res.replace(/<hr(?:\s*\/?>|\s+[^>]*\/?>)/gi, (m) => {
      const inside = m.replace(/^<hr/i, "").replace(/\/?>$/, "").trim();
      return inside ? `<hr ${inside} />` : '<hr class="scene-break" />';
    });
    res = res.replace(/<img\s+([^>]*?)(?:\s*\/?>)/gi, "<img $1 />");
    return res;
  }
}

// src/ingestion/markdown-parser.ts
class MarkdownParser {
  normalizer;
  constructor() {
    this.normalizer = new SemanticNormalizer;
  }
  parse(markdown, options = {}) {
    return this.parseToProject(markdown, options);
  }
  parseToProject(markdown, options = {}) {
    const { metadata: parsedMeta, bodyText } = this.extractFrontMatterYaml(markdown);
    const title = parsedMeta.title || options.defaultTitle || "Untitled Folio";
    const author = parsedMeta.author || parsedMeta.authors?.[0] || options.defaultAuthor || "Anonymous";
    const metadata = createDefaultMetadata(title, author);
    if (parsedMeta.subtitle)
      metadata.subtitle = parsedMeta.subtitle;
    if (parsedMeta.isbn)
      metadata.isbn13Print = parsedMeta.isbn;
    if (parsedMeta.publisher)
      metadata.publisher = parsedMeta.publisher;
    if (parsedMeta.language)
      metadata.language = parsedMeta.language;
    if (parsedMeta.description)
      metadata.description = parsedMeta.description;
    const sections = this.segmentSections(bodyText);
    const theme = createDefaultTheme();
    if (parsedMeta.headerRule === "above" || parsedMeta.headerRule === "below" || parsedMeta.headerRule === "true" || parsedMeta.headerRule === true || parsedMeta["header-rule"] === "above" || parsedMeta["header-rule"] === "below" || parsedMeta["header-rule"] === "true" || parsedMeta["header-rule"] === true) {
      theme.runningHeaders.ruleAbove = true;
    }
    if (parsedMeta.footerRule === "true" || parsedMeta.footerRule === true || parsedMeta["footer-rule"] === "true" || parsedMeta["footer-rule"] === true) {
      theme.pageNumbers = theme.pageNumbers || { position: "footer_center", frontmatterFormat: "roman", bodyFormat: "arabic", startOnFirstChapter: true, suppressOnFirstPageOfSection: true };
      theme.pageNumbers.showRule = true;
    }
    return validateAndNormalizeBookProject({
      metadata,
      theme,
      sections
    }).project;
  }
  extractFrontMatterYaml(text) {
    const yamlRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
    const match = text.match(yamlRegex);
    if (!match) {
      return { metadata: {}, bodyText: text };
    }
    const yamlBlock = match[1];
    const bodyText = text.slice(match[0].length);
    const metadata = {};
    yamlBlock.split(/\r?\n/).forEach((line) => {
      const colonIdx = line.indexOf(":");
      if (colonIdx !== -1) {
        const key = line.slice(0, colonIdx).trim();
        let val = line.slice(colonIdx + 1).trim();
        val = val.replace(/^["'](.*)["']$/, "$1");
        metadata[key] = val;
      }
    });
    return { metadata, bodyText };
  }
  segmentSections(bodyText) {
    const lines = bodyText.split(/\r?\n/);
    const rawSections = [];
    let currentHeading = "";
    let currentLines = [];
    for (const line of lines) {
      const headingMatch = line.match(/^#\s+(.+)$/);
      if (headingMatch) {
        const isHeaderArtOnly = currentHeading === "" && currentLines.length > 0 && currentLines.every((l) => !l.trim() || /\[\/?(above[-_]header|header[-_]image|header[-_]art|chapter[-_]header|chapter[-_]art|crest|vignette)\]/i.test(l) || /!\[[^\]]*\]\([^)]+\)/i.test(l));
        if (isHeaderArtOnly) {
          currentHeading = headingMatch[1].trim();
          continue;
        }
        if (currentHeading !== "" || currentLines.some((l) => l.trim() !== "")) {
          rawSections.push({ heading: currentHeading, lines: currentLines });
        }
        currentHeading = headingMatch[1].trim();
        currentLines = [];
      } else {
        currentLines.push(line);
      }
    }
    if (currentHeading !== "" || currentLines.some((l) => l.trim() !== "")) {
      rawSections.push({ heading: currentHeading, lines: currentLines });
    }
    const sections = [];
    let chapterIndex = 1;
    for (let i = 0;i < rawSections.length; i++) {
      const raw = rawSections[i];
      let rawContent = raw.lines.join(`
`).trim();
      const rawHeading = raw.heading.trim();
      const { type, subType } = this.categorizeSection(rawHeading, i, rawSections.length);
      const isChapter = subType === "chapter";
      const sectionTitle = rawHeading || (isChapter ? `Chapter ${chapterIndex}` : "Section");
      const number = isChapter ? chapterIndex++ : undefined;
      let headerArt;
      const wrapperRegex = /\[(above[-_]header|header[-_]image|header[-_]art|chapter[-_]header|chapter[-_]art|crest|vignette)\]\s*(!\[([^\]]*)\]\(([^)]+)\))\s*(?:\[\/\1\])?/i;
      const pipeImgRegex = /!\[([^\]]*\|(?:above[-_]header|header|header[-_]art|header[-_]image|chapter[-_]header|chapter[-_]art|crest|vignette)[^\]]*)\]\(([^)]+)\)/i;
      let artMatch = rawContent.match(wrapperRegex);
      if (artMatch) {
        headerArt = this.renderChapterHeaderArt(artMatch[3], artMatch[4]);
        rawContent = rawContent.replace(artMatch[0], "").trim();
      } else {
        artMatch = rawContent.match(pipeImgRegex);
        if (artMatch) {
          headerArt = this.renderChapterHeaderArt(artMatch[1], artMatch[2]);
          rawContent = rawContent.replace(artMatch[0], "").trim();
        }
      }
      let htmlContent = this.markdownToSemanticHtml(rawContent, subType, `sec-${i + 1}`);
      if (subType === "part_banner") {
        htmlContent = `<div class="part-banner-container"><h1 class="part-banner-title">${this.inlineMarkdown(sectionTitle)}</h1>${htmlContent ? `<div class="part-banner-subtitle">${htmlContent}</div>` : ""}</div>`;
      } else if (subType === "title_page") {
        htmlContent = `<div class="title-page-container">${htmlContent}</div>`;
      } else if (subType === "copyright") {
        htmlContent = `<div class="section-copyright">${htmlContent}</div>`;
      } else if (subType === "dedication") {
        htmlContent = `<div class="section-dedication">${htmlContent}</div>`;
      }
      const isSilentFrontmatter = ["title_page", "copyright", "dedication", "epigraph", "half_title", "table_of_contents"].includes(subType);
      const showInToc = !isSilentFrontmatter;
      const showTitleInPrint = !isSilentFrontmatter;
      sections.push({
        id: `sec-${i + 1}`,
        type,
        subType,
        title: sectionTitle,
        number,
        headerArt,
        htmlContent,
        markdownContent: rawContent,
        pageBreakBefore: subType === "part_banner" ? "right" : "always",
        dropCap: isChapter,
        showInToc,
        showTitleInPrint: subType !== "part_banner" ? showTitleInPrint : false
      });
    }
    return sections;
  }
  categorizeSection(heading, index, total) {
    const h = heading.toLowerCase().trim();
    if (/^(part|book|act|volume)\b/i.test(h)) {
      return { type: "body", subType: "part_banner" };
    }
    if (/half[\s-]*title/i.test(h))
      return { type: "frontmatter", subType: "half_title" };
    if (/title\s*page/i.test(h))
      return { type: "frontmatter", subType: "title_page" };
    if (/copyright/i.test(h))
      return { type: "frontmatter", subType: "copyright" };
    if (/dedication/i.test(h))
      return { type: "frontmatter", subType: "dedication" };
    if (/epigraph/i.test(h))
      return { type: "frontmatter", subType: "epigraph" };
    if (/contents|table of contents/i.test(h))
      return { type: "frontmatter", subType: "table_of_contents" };
    if (/foreword/i.test(h))
      return { type: "frontmatter", subType: "foreword" };
    if (/preface/i.test(h))
      return { type: "frontmatter", subType: "preface" };
    if (/prologue/i.test(h))
      return { type: "frontmatter", subType: "prologue" };
    if (/acknowledgments?/i.test(h))
      return { type: "backmatter", subType: "acknowledgments" };
    if (/about the author|author bio/i.test(h))
      return { type: "backmatter", subType: "about_author" };
    if (/afterword/i.test(h))
      return { type: "backmatter", subType: "afterword" };
    if (/appendix/i.test(h))
      return { type: "backmatter", subType: "appendix" };
    if (/glossary/i.test(h))
      return { type: "backmatter", subType: "glossary" };
    if (/colophon/i.test(h))
      return { type: "backmatter", subType: "colophon" };
    if (index === 0 && !heading) {
      return { type: "frontmatter", subType: "preface" };
    }
    return { type: "body", subType: "chapter" };
  }
  markdownToSemanticHtml(md, subType, sectionKey = "sec") {
    const footnoteDefs = new Map;
    const rawLines = md.split(/\r?\n/);
    const filteredLines = [];
    let activeFootnoteId = null;
    for (const line of rawLines) {
      const defMatch = line.match(/^\[\^([^\]]+)\]:\s*(.*)$/);
      if (defMatch) {
        activeFootnoteId = defMatch[1].trim();
        footnoteDefs.set(activeFootnoteId, defMatch[2].trim());
        continue;
      }
      if (activeFootnoteId && /^(?: {2,}|\t)\S/.test(line)) {
        footnoteDefs.set(activeFootnoteId, `${footnoteDefs.get(activeFootnoteId) || ""} ${line.trim()}`.trim());
        continue;
      }
      activeFootnoteId = null;
      filteredLines.push(line);
    }
    const usedFootnotes = [];
    const footnoteIndexById = new Map;
    let preMd = filteredLines.join(`
`).replace(/\[\^([^\]]+)\]/g, (full, rawId) => {
      const id = rawId.trim();
      if (!footnoteDefs.has(id))
        return full;
      let info = footnoteIndexById.get(id);
      if (!info) {
        const num = usedFootnotes.length + 1;
        const slug = `${sectionKey}-${id.toLowerCase().replace(/[^a-z0-9_-]/g, "-")}`;
        info = { num, slug };
        footnoteIndexById.set(id, info);
        usedFootnotes.push({ id, num, slug, text: footnoteDefs.get(id) || "" });
      }
      return `@@KERNINGFN:${info.num}@@`;
    });
    preMd = preMd.replace(/(\[(?:top|middle|bottom|pos:\d+%?|center-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?)|left|center|right|justify|no[-_]?indent|flush(?:-left)?|keep[-_]?together|no[-_]?break|keep)\])([\s\S]*?)(\[\/(?:top|middle|bottom|pos(?::\d+%?)?|center(?:-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))?|left|center|right|justify|no[-_]?indent|flush(?:-left)?|keep[-_]?together|no[-_]?break|keep)\])/gi, (_m, open, inner, close) => {
      const isKeep = /^\[(?:keep[-_]?together|no[-_]?break|keep)\]$/i.test(open);
      const joined = isKeep ? inner.trim().replace(/\r?\n\r?\n+/g, `
@@KERNING_PARA_BREAK@@
`) : inner.trim().replace(/\r?\n\r?\n/g, `<br /><br />
`);
      return `${open}${joined}${close}`;
    });
    const normalizedMd = preMd.replace(/^[ \t]*(?:\\|<br\s*\/?>)[ \t]*$/gim, `

\\

`).replace(/^[ \t]*(?:\[pagebreak\]|\[page-break\]|===+)[ \t]*$/gim, `

[pagebreak]

`);
    const paragraphs = normalizedMd.split(/(?:\r?\n){2,}/);
    const htmlBlocks = [];
    const preserveSingleNewlines = ["copyright", "title_page", "dedication", "epigraph", "half_title", "part_banner"].includes(subType || "");
    for (let para of paragraphs) {
      para = para.trim();
      if (!para)
        continue;
      if (para === "\\") {
        htmlBlocks.push('<p class="paragraph-spacer"><br /></p>');
        continue;
      }
      if (/^(?:\[pagebreak\]|\[page-break\]|===+)$/i.test(para)) {
        htmlBlocks.push('<div class="page-break" data-page-break="true"></div>');
        continue;
      }
      const imgMatch = para.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        htmlBlocks.push(this.renderMarkdownImage(imgMatch[1], imgMatch[2]));
        continue;
      }
      const vposMatch = para.match(/^\[(top|middle|bottom|pos:(?:0|25|50|75|100)%?|center-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))\]([\s\S]*)\[\/(?:top|middle|bottom|pos(?::(?:0|25|50|75|100)%?)?|center(?:-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))?)\]$/i);
      if (vposMatch) {
        const tag = vposMatch[1].toLowerCase();
        const inner = vposMatch[2].trim();
        let vClass = "vpos-0";
        if (tag.includes("25"))
          vClass = "vpos-25";
        else if (tag.includes("middle") || tag.includes("50"))
          vClass = "vpos-50";
        else if (tag.includes("75"))
          vClass = "vpos-75";
        else if (tag.includes("bottom") || tag.includes("100"))
          vClass = "vpos-100";
        const alignClass = tag.startsWith("center-") ? " align-center" : "";
        const formattedInner = this.inlineMarkdown(inner, true);
        const innerContent = formattedInner.includes("<figure") ? formattedInner.split(/(<figure[\s\S]*?<\/figure>)/gi).map((part) => {
          const p = part.trim();
          if (!p)
            return "";
          if (p.startsWith("<figure"))
            return p;
          return `<p>${p}</p>`;
        }).filter(Boolean).join(`
`) : `<p>${formattedInner}</p>`;
        htmlBlocks.push(`<div class="vpos-block ${vClass}${alignClass}">${innerContent}</div>`);
        continue;
      }
      if (para.startsWith("### ")) {
        htmlBlocks.push(`<h3>${this.inlineMarkdown(para.slice(4))}</h3>`);
        continue;
      }
      if (para.startsWith("## ")) {
        htmlBlocks.push(`<h2>${this.inlineMarkdown(para.slice(3))}</h2>`);
        continue;
      }
      const plainRuleMatch = para.match(/^\[(?:rule|hr|line|divider|separator)(?::(\d+%?)|\|(\d+%?))?\]$/i);
      if (plainRuleMatch) {
        const w = plainRuleMatch[1] || plainRuleMatch[2];
        htmlBlocks.push(w ? `<hr class="plain-rule" style="width: ${w.endsWith("%") ? w : w + "%"};" />` : '<hr class="plain-rule" />');
        continue;
      }
      if (/^<hr(?:\s+class="(?:plain-rule|rule|divider)")?\s*\/?>$/i.test(para)) {
        htmlBlocks.push('<hr class="plain-rule" />');
        continue;
      }
      if (/^(?:(?:\*[\s*]*\*)|(?:-[\s-]*-[-\s]*)|(?:_[\s_]*_[_\s]*)|(?:❦[\s❦]*)|(?:✦[\s✦]*)|###|\[scene[-_]?break\])$/i.test(para)) {
        htmlBlocks.push('<hr class="scene-break" />');
        continue;
      }
      if (para.startsWith(">")) {
        const quoteLines = para.split(/\r?\n/).map((l) => l.replace(/^>\s?/, ""));
        const quoteContent = quoteLines.join(`
`);
        htmlBlocks.push(`<blockquote><p>${this.inlineMarkdown(quoteContent, true)}</p></blockquote>`);
        continue;
      }
      const keepTogetherMatch = para.match(/^\[(keep[-_]?together|no[-_]?break|keep)\]([\s\S]*)\[\/(?:keep[-_]?together|no[-_]?break|keep)\]$/i);
      if (keepTogetherMatch) {
        const restoredInner = keepTogetherMatch[2].replace(/@@KERNING_PARA_BREAK@@/g, `

`).trim();
        const innerHtml = this.markdownToSemanticHtml(restoredInner, subType, sectionKey);
        htmlBlocks.push(`<div class="keep-together-block">${innerHtml}</div>`);
        continue;
      }
      const alignBlockMatch = para.match(/^\[(left|center|right|justify)\]([\s\S]*)\[\/\1\]$/i);
      if (alignBlockMatch) {
        const alignKind = alignBlockMatch[1].toLowerCase();
        const alignInner = alignBlockMatch[2].replace(/<br \/><br \/>/g, `

`).trim();
        if (/^\s*>/m.test(alignInner)) {
          const innerHtml = this.markdownToSemanticHtml(alignInner, subType, sectionKey);
          htmlBlocks.push(`<div class="align-block align-${alignKind}">${innerHtml}</div>`);
          continue;
        }
      }
      const noIndentMatch = para.match(/^\[(no[-_]?indent|flush(?:-left)?)\]([\s\S]*)\[\/\1\]$/i);
      if (noIndentMatch) {
        const inner = noIndentMatch[2].trim();
        const parts = inner.split(/(?:<br \/><br \/>|\r?\n\r?\n)/);
        const innerHtml = parts.map((p) => {
          const pt = p.trim();
          if (!pt)
            return "";
          return `<p class="no-indent">${this.inlineMarkdown(pt, preserveSingleNewlines)}</p>`;
        }).filter(Boolean).join(`
`);
        htmlBlocks.push(`<div class="no-indent-block">${innerHtml}</div>`);
        continue;
      }
      if (/^\d+\.\s+/.test(para)) {
        const lines = para.split(/\r?\n/);
        if (lines.every((l) => !l.trim() || /^\d+\.\s+/.test(l))) {
          const firstNumMatch = lines[0].match(/^(\d+)\.\s+/);
          const startNum = firstNumMatch ? parseInt(firstNumMatch[1], 10) : 1;
          const items = lines.map((l) => l.replace(/^\d+\.\s+/, "").trim()).filter(Boolean);
          const startAttr = startNum !== 1 ? ` start="${startNum}"` : "";
          htmlBlocks.push(`<ol${startAttr}>${items.map((item) => `<li>${this.inlineMarkdown(item)}</li>`).join("")}</ol>`);
          continue;
        }
      }
      if (para.startsWith("- ") || para.startsWith("* ")) {
        const items = para.split(/\r?\n/).map((l) => l.replace(/^[-*]\s+/, "").trim());
        const listHtml = `<ul>${items.map((item) => `<li>${this.inlineMarkdown(item)}</li>`).join("")}</ul>`;
        htmlBlocks.push(listHtml);
        continue;
      }
      const tableHtml = this.tryParseMarkdownTable(para);
      if (tableHtml) {
        htmlBlocks.push(tableHtml);
        continue;
      }
      const hasAlignBlock = /\[(?:left|center|right|justify)\]/i.test(para);
      const hasNoIndent = /\[(?:no[-_]?indent|flush(?:-left)?)\]/i.test(para);
      const pClass = hasNoIndent ? ' class="no-indent"' : "";
      htmlBlocks.push(`<p${pClass}>${this.inlineMarkdown(para, preserveSingleNewlines || hasAlignBlock || hasNoIndent)}</p>`);
    }
    if (usedFootnotes.length > 0) {
      const fnItems = usedFootnotes.map((fn) => `<li id="fn-${fn.slug}"><p>${this.inlineMarkdown(fn.text)} <a href="#fnref-${fn.slug}" class="footnote-backref" aria-label="Back to reference">&#8617;</a></p></li>`).join(`
`);
      htmlBlocks.push(`<aside class="section-footnotes" epub:type="footnotes">
<hr class="footnotes-rule" />
<ol class="footnotes-list">
${fnItems}
</ol>
</aside>`);
    }
    let rawResult = htmlBlocks.join(`
`);
    rawResult = this.normalizer.normalize(rawResult);
    if (usedFootnotes.length > 0) {
      rawResult = rawResult.replace(/@@KERNINGFN:(\d+)@@/g, (_m, nStr) => {
        const fn = usedFootnotes[Number(nStr) - 1];
        if (!fn)
          return "";
        return `<sup class="footnote-ref"><a href="#fn-${fn.slug}" id="fnref-${fn.slug}">${fn.num}</a></sup>`;
      });
    }
    return rawResult;
  }
  tryParseMarkdownTable(block) {
    const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2)
      return null;
    if (!lines[0].includes("|"))
      return null;
    if (!/^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/.test(lines[1]) && !/^\|?\s*:?-{3,}:?\s*\|$/.test(lines[1])) {
      return null;
    }
    const splitRow = (rowLine) => {
      let s = rowLine;
      if (s.startsWith("|"))
        s = s.slice(1);
      if (s.endsWith("|"))
        s = s.slice(0, -1);
      return s.split("|").map((c) => c.trim());
    };
    const headers = splitRow(lines[0]);
    const seps = splitRow(lines[1]);
    if (headers.length === 0 || seps.length !== headers.length)
      return null;
    const aligns = seps.map((cell) => {
      const left = cell.startsWith(":");
      const right = cell.endsWith(":");
      if (left && right)
        return "center";
      if (right)
        return "right";
      return "left";
    });
    const thHtml = headers.map((h, idx) => `<th class="align-${aligns[idx]}">${this.inlineMarkdown(h)}</th>`).join("");
    const bodyRows = lines.slice(2).map((rLine) => {
      const cells = splitRow(rLine);
      const tds = headers.map((_, idx) => `<td class="align-${aligns[idx]}">${this.inlineMarkdown(cells[idx] ?? "")}</td>`).join("");
      return `<tr>${tds}</tr>`;
    }).join(`
`);
    return `<table class="folio-table"><thead><tr>${thHtml}</tr></thead><tbody>
${bodyRows}
</tbody></table>`;
  }
  renderMarkdownImage(rawMeta, rawSrc) {
    const parts = rawMeta.split("|").map((s) => s.trim());
    const alt = (parts[0] || "").replace(/"/g, "&quot;");
    let width = "100%";
    let align = "center";
    for (let i = 1;i < parts.length; i++) {
      const p = parts[i].toLowerCase();
      if (p === "left" || p === "center" || p === "right") {
        align = p;
      } else if (/^\d+(?:\.\d+)?(?:%|px|in|em|rem|cm|mm)?$/.test(p)) {
        width = /^\d+$/.test(p) ? `${p}%` : p;
      }
    }
    const src = rawSrc.trim().replace(/"/g, "&quot;");
    const pctMatch = width.match(/^(\d+(?:\.\d+)?)%$/);
    const isOversized = Boolean(pctMatch && parseFloat(pctMatch[1]) > 100);
    const maxWidthCss = isOversized ? "none" : "100%";
    const oversizedClass = isOversized ? " is-oversized" : "";
    return `<figure class="folio-figure align-${align}${oversizedClass}"><img class="folio-image" src="${src}" alt="${alt}" style="width: ${width}; max-width: ${maxWidthCss};" /></figure>`;
  }
  renderChapterHeaderArt(rawMeta, rawSrc) {
    const parts = rawMeta.split("|").map((s) => s.trim());
    const alt = (parts[0] || "").replace(/"/g, "&quot;");
    let width = "50%";
    let align = "center";
    for (let i = 1;i < parts.length; i++) {
      const p = parts[i].toLowerCase();
      if (/^(above[-_]header|header|header[-_]art|header[-_]image|chapter[-_]header|chapter[-_]art|crest|vignette)$/i.test(p)) {
        continue;
      }
      if (p === "left" || p === "center" || p === "right") {
        align = p;
      } else if (/^\d+(?:\.\d+)?(?:%|px|in|em|rem|cm|mm|pt)?$/.test(p)) {
        width = /^\d+$/.test(p) ? `${p}%` : p;
      }
    }
    const src = rawSrc.trim().replace(/"/g, "&quot;");
    const pctMatch = width.match(/^(\d+(?:\.\d+)?)%$/);
    const isOversized = Boolean(pctMatch && parseFloat(pctMatch[1]) > 100);
    const maxWidthCss = isOversized ? "none" : "100%";
    const oversizedClass = isOversized ? " is-oversized" : "";
    return `<div class="chapter-header-art align-${align}${oversizedClass}"><img class="folio-image chapter-header-img" src="${src}" alt="${alt}" style="width: ${width}; max-width: ${maxWidthCss};" /></div>`;
  }
  inlineMarkdown(text, preserveSingleNewlines = false) {
    let t = text;
    t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, meta, src) => this.renderMarkdownImage(meta, src));
    t = t.replace(/<br\s*\/?>/gi, "<br />");
    t = t.replace(/\\\s*(?:\r?\n|$)/g, `<br />
`);
    if (preserveSingleNewlines) {
      t = t.replace(/(?<!<br \/>)\r?\n/g, `<br />
`);
    }
    t = t.replace(/\[left\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/left\]/gi, '<span class="align-block align-left">$1</span>');
    t = t.replace(/\[center\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/center\]/gi, '<span class="align-block align-center">$1</span>');
    t = t.replace(/\[right\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/right\]/gi, '<span class="align-block align-right">$1</span>');
    t = t.replace(/\[justify\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/justify\]/gi, '<span class="align-block align-justify">$1</span>');
    t = t.replace(/\[(?:no[-_]?indent|flush(?:-left)?)\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/(?:no[-_]?indent|flush(?:-left)?)\]/gi, '<span class="no-indent-block">$1</span>');
    t = t.replace(/\[(?:caps|upper|uppercase)\]([\s\S]*?)\[\/(?:caps|upper|uppercase)\]/gi, '<span class="text-uppercase">$1</span>');
    t = t.replace(/\[(?:smallcaps|sc)\]([\s\S]*?)\[\/(?:smallcaps|sc)\]/gi, '<span class="text-smallcaps">$1</span>');
    t = t.replace(/\[(?:u|underline)\]([\s\S]*?)\[\/(?:u|underline)\]/gi, '<span class="text-underline">$1</span>');
    t = t.replace(/\[(?:s|strike)\]([\s\S]*?)\[\/(?:s|strike)\]/gi, "<del>$1</del>");
    t = t.replace(/~~([\s\S]*?)~~/g, "<del>$1</del>");
    t = t.replace(/\[inset\]([\s\S]*?)\[\/inset\]/gi, '<span class="inset-text">$1</span>');
    t = t.replace(/\*\*\*(.*?)\*\*\*/g, "<strong><em>$1</em></strong>");
    t = t.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/__(.*?)__/g, "<strong>$1</strong>");
    t = t.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    t = t.replace(/_([^_]+)_/g, "<em>$1</em>");
    t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
    return t;
  }
}

// src/electron/desktop-bridge.ts
var __filename2 = fileURLToPath(import.meta.url);
var __dirname2 = path.dirname(__filename2);

class DesktopBridge {
  epubBuilder;
  pagedMediaGenerator;
  markdownParser;
  rootDir;
  constructor(rootDir) {
    this.epubBuilder = new EpubBuilder;
    this.pagedMediaGenerator = new PagedMediaHtmlGenerator;
    this.markdownParser = new MarkdownParser;
    this.rootDir = rootDir || process.cwd();
  }
  slugify(title) {
    return title.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-+|-+$/g, "");
  }
  loadSampleProject() {
    const candidates = [
      path.join(this.rootDir, "src/sample/sample-project.json"),
      path.join(this.rootDir, "dist/sample/sample-project.json"),
      path.join(__dirname2, "../sample/sample-project.json"),
      path.join(__dirname2, "../../src/sample/sample-project.json"),
      path.join(__dirname2, "../../../src/sample/sample-project.json")
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        const raw = fs.readFileSync(p, "utf8");
        const parsed = JSON.parse(raw);
        const validated = validateAndNormalizeBookProject(parsed);
        if (validated.project) {
          const templateCandidates = [
            path.join(this.rootDir, "template/template-book.md"),
            path.join(__dirname2, "../../template/template-book.md"),
            path.join(__dirname2, "../template/template-book.md"),
            path.join(this.rootDir, "dist/package/template/template-book.md")
          ];
          for (const tp of templateCandidates) {
            if (fs.existsSync(tp)) {
              try {
                validated.project.rawMarkdown = fs.readFileSync(tp, "utf8");
                break;
              } catch (_) {}
            }
          }
          return validated.project;
        }
      }
    }
    throw new Error("Sample project file not found in repository locations.");
  }
  saveProject(project, targetPath) {
    try {
      const val = validateAndNormalizeBookProject(project);
      if (!val.valid || !val.project) {
        const issues = val.issues.map((i) => `${i.field}: ${i.message}`).join(", ");
        return { success: false, filePath: targetPath, error: `Validation failed: ${issues}` };
      }
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      if (project.rawMarkdown) {
        val.project.rawMarkdown = project.rawMarkdown;
      }
      let manuscriptRel = project.manuscript?.path;
      let manuscriptAbs = project.manuscript?.absolutePath;
      if (manuscriptAbs && !path.isAbsolute(manuscriptAbs)) {
        manuscriptAbs = path.resolve(path.dirname(targetPath), manuscriptAbs);
      }
      if (!manuscriptRel && !manuscriptAbs && project.rawMarkdown) {
        const slug = this.slugify(val.project.metadata.title || "manuscript");
        manuscriptRel = `${slug}.md`;
        manuscriptAbs = path.resolve(path.dirname(targetPath), manuscriptRel);
      } else if (manuscriptAbs && !manuscriptRel) {
        manuscriptRel = path.relative(path.dirname(targetPath), manuscriptAbs).split(path.sep).join("/");
      } else if (manuscriptRel && !manuscriptAbs) {
        manuscriptAbs = path.resolve(path.dirname(targetPath), manuscriptRel);
      } else if (manuscriptRel && manuscriptAbs) {
        manuscriptRel = path.relative(path.dirname(targetPath), manuscriptAbs).split(path.sep).join("/");
        manuscriptAbs = path.resolve(manuscriptAbs);
      }
      if (manuscriptRel && manuscriptAbs) {
        val.project.manuscript = {
          path: manuscriptRel.split(path.sep).join("/"),
          absolutePath: manuscriptAbs
        };
        if (project.rawMarkdown) {
          const shouldWriteMd = project._saveManuscriptToDisk !== false || !fs.existsSync(manuscriptAbs);
          if (shouldWriteMd) {
            try {
              const mDir = path.dirname(manuscriptAbs);
              if (!fs.existsSync(mDir))
                fs.mkdirSync(mDir, { recursive: true });
              fs.writeFileSync(manuscriptAbs, project.rawMarkdown, "utf8");
            } catch (err) {
              console.warn("Could not update linked manuscript file:", err);
            }
          }
        }
      } else {
        delete val.project.manuscript;
      }
      val.project.updatedAt = new Date().toISOString();
      const targetDir = path.dirname(targetPath);
      const customFonts = val.project.theme?.typography?.customFonts || [];
      for (const font of customFonts) {
        if (font.path && font.dataUrl) {
          const fontDest = path.join(targetDir, font.path);
          const fontDestDir = path.dirname(fontDest);
          if (!fs.existsSync(fontDestDir))
            fs.mkdirSync(fontDestDir, { recursive: true });
          if (!fs.existsSync(fontDest)) {
            const base64Data = font.dataUrl.split(",")[1];
            if (base64Data) {
              fs.writeFileSync(fontDest, Buffer.from(base64Data, "base64"));
            }
          }
        }
      }
      const serializable = JSON.parse(JSON.stringify(val.project));
      for (const font of serializable.theme?.typography?.customFonts || []) {
        if (font.path)
          delete font.dataUrl;
      }
      if (serializable.metadata) {
        delete serializable.metadata.coverImagePath;
      }
      if (val.project.metadata?.coverImage && typeof val.project.metadata.coverImage === "string" && val.project.metadata.coverImage.startsWith("data:image/")) {
        const imgMatch = val.project.metadata.coverImage.match(/^data:image\/([a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
        if (imgMatch) {
          const rawSubtype = imgMatch[1].toLowerCase();
          const coverExt = rawSubtype === "png" ? "png" : rawSubtype === "webp" ? "webp" : rawSubtype === "gif" ? "gif" : "jpg";
          const imagesDir = path.join(targetDir, "images");
          if (!fs.existsSync(imagesDir))
            fs.mkdirSync(imagesDir, { recursive: true });
          const coverFileRel = `images/cover.${coverExt}`;
          const coverDest = path.join(targetDir, coverFileRel);
          fs.writeFileSync(coverDest, Buffer.from(imgMatch[2].replace(/\s+/g, ""), "base64"));
          serializable.metadata.coverImage = coverFileRel;
        }
      }
      delete serializable.rawMarkdown;
      delete serializable._saveManuscriptToDisk;
      delete serializable._hasCustomEdits;
      if (val.project.manuscript) {
        const existingOverrides = val.project.sectionOverrides && typeof val.project.sectionOverrides === "object" ? val.project.sectionOverrides : {};
        const overrides = { ...existingOverrides };
        for (const sec of val.project.sections || []) {
          const ov = {};
          const defaultPb = sec.type === "body" ? "right" : "always";
          const key = `${sec.subType || ""}:${sec.title || ""}`;
          if (sec.pageBreakBefore && (sec.pageBreakBefore !== defaultPb || existingOverrides[key]?.pageBreakBefore)) {
            ov.pageBreakBefore = sec.pageBreakBefore;
          }
          if (sec.suppressRunningHeaders)
            ov.suppressRunningHeaders = true;
          if (sec.excludeFromToc)
            ov.excludeFromToc = true;
          if (sec.startArabicNumbering)
            ov.startArabicNumbering = true;
          if (sec._subTypeOverridden)
            ov.subType = sec.subType;
          if (sec.subType === "chapter" && sec.showInToc === false)
            ov.showInToc = false;
          if (sec.subType === "chapter" && sec.showTitleInPrint === false)
            ov.showTitleInPrint = false;
          if (Object.keys(ov).length > 0) {
            overrides[key] = ov;
          } else {
            delete overrides[key];
          }
        }
        if (Object.keys(overrides).length > 0) {
          serializable.sectionOverrides = overrides;
        } else {
          delete serializable.sectionOverrides;
        }
        serializable.sections = [];
      }
      if (val.project.assets && typeof val.project.assets === "object") {
        const imagesDir = path.join(targetDir, "images");
        for (const [assetName, dataUrl] of Object.entries(val.project.assets)) {
          if (dataUrl && typeof dataUrl === "string" && dataUrl.startsWith("data:image/")) {
            if (!fs.existsSync(imagesDir))
              fs.mkdirSync(imagesDir, { recursive: true });
            const cleanFileName = assetName.replace(/[^a-zA-Z0-9._-]/g, "_");
            const destPath = path.join(imagesDir, cleanFileName);
            if (!fs.existsSync(destPath)) {
              const base64Data = dataUrl.split(",")[1];
              if (base64Data) {
                fs.writeFileSync(destPath, Buffer.from(base64Data, "base64"));
              }
            }
          }
        }
      }
      fs.writeFileSync(targetPath, JSON.stringify(serializable, null, 2), "utf8");
      return { success: true, filePath: targetPath, manuscript: val.project.manuscript };
    } catch (err) {
      return { success: false, filePath: targetPath, error: err.message };
    }
  }
  readMarkdownFile(filePath) {
    try {
      if (!fs.existsSync(filePath)) {
        return { success: false, filePath, error: `File not found: ${filePath}` };
      }
      return { success: true, filePath: path.resolve(filePath), content: fs.readFileSync(filePath, "utf8") };
    } catch (err) {
      return { success: false, filePath, error: err.message };
    }
  }
  relinkManuscript(project, newManuscriptPath, projectFilePath) {
    const res = this.readMarkdownFile(newManuscriptPath);
    if (!res.success)
      return { success: false, project, error: res.error };
    const absPath = res.filePath;
    const relPath = projectFilePath ? path.relative(path.dirname(projectFilePath), absPath).split(path.sep).join("/") : path.basename(absPath);
    project.manuscript = { path: relPath, absolutePath: absPath };
    project.rawMarkdown = res.content;
    if (res.content) {
      try {
        const parsedManuscript = this.markdownParser.parseToProject(res.content);
        if (parsedManuscript.sections && parsedManuscript.sections.length > 0) {
          project.sections = parsedManuscript.sections;
        }
      } catch (err) {
        console.warn("Could not parse sections from re-linked manuscript:", err);
      }
    }
    return { success: true, project };
  }
  relinkFont(project, fontName, newFontPath, projectFilePath) {
    try {
      const fonts = project.theme?.typography?.customFonts || [];
      const font = fonts.find((f) => f.name === fontName);
      if (!font)
        return { success: false, project, error: `Font not found in project: ${fontName}` };
      if (!fs.existsSync(newFontPath))
        return { success: false, project, error: `File not found: ${newFontPath}` };
      const ext = path.extname(newFontPath).toLowerCase();
      const projectDir = projectFilePath ? path.dirname(projectFilePath) : path.join(this.rootDir, "output");
      const relPath = font.path && path.extname(font.path).toLowerCase() === ext ? font.path : `fonts/${this.slugify(font.name)}${ext}`;
      const dest = path.resolve(projectDir, relPath);
      if (!fs.existsSync(path.dirname(dest)))
        fs.mkdirSync(path.dirname(dest), { recursive: true });
      if (path.resolve(newFontPath) !== dest)
        fs.copyFileSync(newFontPath, dest);
      const buf = fs.readFileSync(dest);
      const mime = ext === ".woff2" ? "font/woff2" : ext === ".woff" ? "font/woff" : ext === ".otf" ? "font/otf" : "font/ttf";
      font.path = relPath.split(path.sep).join("/");
      font.dataUrl = `data:${mime};base64,${buf.toString("base64")}`;
      return { success: true, project };
    } catch (err) {
      return { success: false, project, error: err.message };
    }
  }
  importCustomFont(fontSourcePath, projectFilePath) {
    try {
      if (!fs.existsSync(fontSourcePath)) {
        return { success: false, error: `Font file not found: ${fontSourcePath}` };
      }
      const fontExt = path.extname(fontSourcePath).toLowerCase();
      const allowedExts = {
        ".woff2": "woff2",
        ".woff": "woff",
        ".ttf": "truetype",
        ".otf": "opentype"
      };
      const format = allowedExts[fontExt];
      if (!format) {
        return { success: false, error: `Unsupported font format: ${fontExt}. Use .woff2, .woff, .ttf, or .otf` };
      }
      const rawBaseName = path.basename(fontSourcePath, fontExt);
      const fontName = rawBaseName.replace(/[-_]+/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()).trim() || "Custom Font";
      const targetFileName = `${this.slugify(fontName)}${fontExt}`;
      const projectDir = projectFilePath ? path.dirname(projectFilePath) : path.join(this.rootDir, "output");
      const fontsDir = path.join(projectDir, "fonts");
      if (!fs.existsSync(fontsDir)) {
        fs.mkdirSync(fontsDir, { recursive: true });
      }
      const targetPath = path.join(fontsDir, targetFileName);
      fs.copyFileSync(fontSourcePath, targetPath);
      const fontBuffer = fs.readFileSync(targetPath);
      const mime = fontExt === ".woff2" ? "font/woff2" : fontExt === ".woff" ? "font/woff" : fontExt === ".otf" ? "font/otf" : "font/ttf";
      const dataUrl = `data:${mime};base64,${fontBuffer.toString("base64")}`;
      return {
        success: true,
        font: {
          name: fontName,
          role: "all",
          path: `fonts/${targetFileName}`,
          dataUrl,
          format
        }
      };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  importCoverImage(imageSourcePath, projectFilePath) {
    try {
      if (!fs.existsSync(imageSourcePath)) {
        return { success: false, error: `Cover image not found: ${imageSourcePath}` };
      }
      const ext = path.extname(imageSourcePath).toLowerCase();
      const mimeMap = {
        ".jpg": { mime: "image/jpeg", outExt: "jpg" },
        ".jpeg": { mime: "image/jpeg", outExt: "jpg" },
        ".png": { mime: "image/png", outExt: "png" },
        ".webp": { mime: "image/webp", outExt: "webp" }
      };
      const info = mimeMap[ext];
      if (!info) {
        return { success: false, error: `Unsupported cover image format: ${ext}. Use .jpg, .jpeg, .png, or .webp` };
      }
      const buf = fs.readFileSync(imageSourcePath);
      const dataUrl = `data:${info.mime};base64,${buf.toString("base64")}`;
      const relPath = `images/cover.${info.outExt}`;
      if (projectFilePath) {
        const projectDir = path.dirname(projectFilePath);
        const imagesDir = path.join(projectDir, "images");
        if (!fs.existsSync(imagesDir)) {
          fs.mkdirSync(imagesDir, { recursive: true });
        }
        const destPath = path.join(projectDir, relPath);
        if (path.resolve(imageSourcePath) !== path.resolve(destPath)) {
          fs.copyFileSync(imageSourcePath, destPath);
        }
      }
      return {
        success: true,
        path: relPath,
        dataUrl,
        fileName: path.basename(imageSourcePath)
      };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  loadProjectFromFile(filePath) {
    try {
      if (!fs.existsSync(filePath)) {
        return { success: false, error: `File not found: ${filePath}` };
      }
      const content = fs.readFileSync(filePath, "utf8");
      const ext = path.extname(filePath).toLowerCase();
      if (ext === ".json" || ext === ".kerning") {
        const parsed = JSON.parse(content);
        const val = validateAndNormalizeBookProject(parsed);
        if (!val.valid || !val.project) {
          const issues = val.issues.map((i) => `${i.field}: ${i.message}`).join(", ");
          return { success: false, error: `Invalid project file: ${issues}` };
        }
        if (parsed.rawMarkdown) {
          val.project.rawMarkdown = parsed.rawMarkdown;
        }
        const projectDir = path.dirname(filePath);
        const kerningBase = path.basename(filePath, path.extname(filePath));
        const titleSlug = this.slugify(val.project.metadata.title || kerningBase || "manuscript");
        let missingManuscript;
        const ms = val.project.manuscript;
        let found;
        if (ms && (ms.path || ms.absolutePath)) {
          const candidates = [
            ms.path ? path.resolve(projectDir, ms.path) : undefined,
            ms.absolutePath ? path.isAbsolute(ms.absolutePath) ? ms.absolutePath : path.resolve(projectDir, ms.absolutePath) : undefined,
            ms.path ? path.join(projectDir, path.basename(ms.path)) : undefined,
            ms.absolutePath ? path.join(projectDir, path.basename(ms.absolutePath)) : undefined
          ].filter((p) => Boolean(p));
          found = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
          if (!found) {
            missingManuscript = { path: ms.path, absolutePath: ms.absolutePath };
          }
        } else if (ext === ".kerning") {
          const autoCandidates = [
            path.join(projectDir, `${kerningBase}.md`),
            path.join(projectDir, `${kerningBase}-kerning.md`),
            path.join(projectDir, `${titleSlug}.md`),
            path.join(projectDir, "manuscript.md")
          ];
          found = autoCandidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
        }
        if (found) {
          const rawContent = fs.readFileSync(found, "utf8");
          val.project.rawMarkdown = rawContent;
          const relPath = path.relative(projectDir, found).split(path.sep).join("/");
          val.project.manuscript = {
            path: relPath || path.basename(found),
            absolutePath: path.resolve(found)
          };
          try {
            const parsedBook = this.markdownParser.parseToProject(rawContent);
            if (parsedBook.sections && parsedBook.sections.length > 0) {
              const existingByTitle = new Map((val.project.sections || []).map((s) => [`${s.subType || ""}:${s.title || ""}`, s]));
              const existingByBareTitle = new Map;
              if (parsed.sectionOverrides && typeof parsed.sectionOverrides === "object") {
                for (const [key, ov] of Object.entries(parsed.sectionOverrides)) {
                  if (ov && typeof ov === "object") {
                    if (!existingByTitle.has(key)) {
                      existingByTitle.set(key, ov);
                    }
                    const colonIdx = key.indexOf(":");
                    const bare = colonIdx >= 0 ? key.slice(colonIdx + 1) : key;
                    if (bare && !existingByBareTitle.has(bare)) {
                      existingByBareTitle.set(bare, ov);
                    }
                  }
                }
              }
              val.project.sections = parsedBook.sections.map((sec) => {
                const existing = existingByTitle.get(`${sec.subType || ""}:${sec.title || ""}`) || existingByBareTitle.get(sec.title || "");
                if (existing) {
                  return {
                    ...sec,
                    ...existing.subType ? { subType: existing.subType, _subTypeOverridden: true } : {},
                    showInToc: existing.showInToc ?? sec.showInToc,
                    showTitleInPrint: existing.showTitleInPrint ?? sec.showTitleInPrint,
                    dropCap: existing.dropCap ?? sec.dropCap,
                    pageBreakBefore: existing.pageBreakBefore ?? sec.pageBreakBefore,
                    ...existing.suppressRunningHeaders ? { suppressRunningHeaders: true } : {},
                    ...existing.excludeFromToc ? { excludeFromToc: true } : {},
                    ...existing.startArabicNumbering ? { startArabicNumbering: true } : {}
                  };
                }
                return sec;
              });
            }
          } catch (err) {
            console.warn("Could not parse sections from linked markdown manuscript:", err);
          }
          if (ext === ".kerning" && (parsed.rawMarkdown !== undefined || Array.isArray(parsed.sections) && parsed.sections.length > 0 || !parsed.manuscript?.path)) {
            try {
              const slim = JSON.parse(JSON.stringify(val.project));
              delete slim.rawMarkdown;
              delete slim._saveManuscriptToDisk;
              delete slim._hasCustomEdits;
              const overrides = {};
              for (const sec of val.project.sections || []) {
                const ov = {};
                const defaultPb = sec.type === "body" ? "right" : "always";
                if (sec.pageBreakBefore && sec.pageBreakBefore !== defaultPb)
                  ov.pageBreakBefore = sec.pageBreakBefore;
                if (sec.suppressRunningHeaders)
                  ov.suppressRunningHeaders = true;
                if (sec.excludeFromToc)
                  ov.excludeFromToc = true;
                if (sec.startArabicNumbering)
                  ov.startArabicNumbering = true;
                if (sec._subTypeOverridden)
                  ov.subType = sec.subType;
                if (Object.keys(ov).length > 0) {
                  overrides[`${sec.subType || ""}:${sec.title || ""}`] = ov;
                }
              }
              if (Object.keys(overrides).length > 0)
                slim.sectionOverrides = overrides;
              else
                delete slim.sectionOverrides;
              slim.sections = [];
              for (const font of slim.theme?.typography?.customFonts || []) {
                if (font.path)
                  delete font.dataUrl;
              }
              fs.writeFileSync(filePath, JSON.stringify(slim, null, 2), "utf8");
            } catch {}
          }
        }
        const manuscriptFolder = val.project.manuscript?.absolutePath ? path.dirname(val.project.manuscript.absolutePath) : projectDir;
        this.enrichProjectAssets(val.project, projectDir, manuscriptFolder);
        if (val.project.metadata?.coverImage && typeof val.project.metadata.coverImage === "string" && !val.project.metadata.coverImage.startsWith("data:")) {
          const coverRaw = val.project.metadata.coverImage;
          val.project.metadata.coverImagePath = coverRaw;
          const coverCandidates = [
            path.isAbsolute(coverRaw) ? coverRaw : path.resolve(projectDir, coverRaw),
            manuscriptFolder ? path.resolve(manuscriptFolder, coverRaw) : ""
          ].filter(Boolean);
          let hydratedCover;
          for (const cp of coverCandidates) {
            if (fs.existsSync(cp) && fs.statSync(cp).isFile()) {
              const cExt = path.extname(cp).toLowerCase();
              const mime = cExt === ".png" ? "image/png" : cExt === ".webp" ? "image/webp" : cExt === ".gif" ? "image/gif" : "image/jpeg";
              hydratedCover = `data:${mime};base64,${fs.readFileSync(cp).toString("base64")}`;
              break;
            }
          }
          if (!hydratedCover) {
            const resolvedCover = this.resolveAsset(coverRaw, val.project.manuscript?.absolutePath || filePath);
            if (resolvedCover.success && resolvedCover.dataUrl) {
              hydratedCover = resolvedCover.dataUrl;
            }
          }
          if (hydratedCover) {
            val.project.metadata.coverImage = hydratedCover;
          }
        }
        const missingFonts = [];
        const missingFontDetails = [];
        const customFonts = val.project.theme?.typography?.customFonts || [];
        for (const font of customFonts) {
          if (font.path) {
            const fullPath = path.resolve(projectDir, font.path);
            let loaded = false;
            if (fs.existsSync(fullPath)) {
              try {
                const fontBuffer = fs.readFileSync(fullPath);
                const fExt = path.extname(fullPath).toLowerCase();
                const mime = fExt === ".woff2" ? "font/woff2" : fExt === ".woff" ? "font/woff" : fExt === ".otf" ? "font/otf" : "font/ttf";
                font.dataUrl = `data:${mime};base64,${fontBuffer.toString("base64")}`;
                loaded = true;
              } catch {
                loaded = false;
              }
            }
            if (!loaded) {
              missingFonts.push(font.name);
              missingFontDetails.push({ name: font.name, path: font.path });
            }
          }
        }
        return {
          success: true,
          project: val.project,
          missingFonts: missingFonts.length > 0 ? missingFonts : undefined,
          missingFontDetails: missingFontDetails.length > 0 ? missingFontDetails : undefined,
          missingManuscript
        };
      } else if (ext === ".md" || ext === ".markdown") {
        const parsedBook = this.markdownParser.parseToProject(content);
        const val = validateAndNormalizeBookProject(parsedBook);
        if (!val.valid || !val.project) {
          const issues = val.issues.map((i) => `${i.field}: ${i.message}`).join(", ");
          return { success: false, error: `Invalid markdown manuscript: ${issues}` };
        }
        val.project.rawMarkdown = content;
        val.project.manuscript = {
          path: path.basename(filePath),
          absolutePath: path.resolve(filePath)
        };
        const fileDir = path.dirname(filePath);
        this.enrichProjectAssets(val.project, fileDir, fileDir);
        return { success: true, project: val.project };
      } else {
        return { success: false, error: `Unsupported file format: ${ext}. Use .kerning, .json, or .md` };
      }
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  exportEpub(project, outputPath, projectFilePath) {
    try {
      const val = validateAndNormalizeBookProject(project);
      const proj = val.project;
      const slug = this.slugify(proj.metadata.title || "untitled-book");
      const projectDir = projectFilePath ? path.dirname(projectFilePath) : proj.manuscript?.absolutePath ? path.dirname(proj.manuscript.absolutePath) : outputPath ? path.dirname(outputPath) : this.rootDir;
      const manuscriptDir = proj.manuscript?.absolutePath ? path.dirname(proj.manuscript.absolutePath) : projectDir;
      this.enrichProjectAssets(proj, projectDir, manuscriptDir);
      if (proj.metadata.coverImage && typeof proj.metadata.coverImage === "string" && !proj.metadata.coverImage.startsWith("data:")) {
        const rawCover = proj.metadata.coverImage;
        const candidates = [
          path.isAbsolute(rawCover) ? rawCover : path.resolve(projectDir, rawCover),
          manuscriptDir ? path.resolve(manuscriptDir, rawCover) : ""
        ].filter(Boolean);
        let hydrated;
        for (const cp of candidates) {
          if (fs.existsSync(cp) && fs.statSync(cp).isFile()) {
            const ext = path.extname(cp).toLowerCase();
            const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : ext === ".gif" ? "image/gif" : "image/jpeg";
            hydrated = `data:${mime};base64,${fs.readFileSync(cp).toString("base64")}`;
            break;
          }
        }
        if (!hydrated) {
          const res = this.resolveAsset(rawCover, proj.manuscript?.absolutePath || projectFilePath);
          if (res.success && res.dataUrl)
            hydrated = res.dataUrl;
        }
        if (hydrated) {
          proj.metadata.coverImage = hydrated;
        }
      }
      for (const font of proj.theme?.typography?.customFonts || []) {
        if (font.path && !font.dataUrl) {
          const fontCandidates = [
            path.isAbsolute(font.path) ? font.path : path.resolve(projectDir, font.path),
            manuscriptDir ? path.resolve(manuscriptDir, font.path) : "",
            path.resolve(this.rootDir, font.path)
          ].filter(Boolean);
          for (const fp of fontCandidates) {
            if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
              const fExt = path.extname(fp).toLowerCase();
              const mime = fExt === ".woff2" ? "font/woff2" : fExt === ".woff" ? "font/woff" : fExt === ".otf" ? "font/otf" : "font/ttf";
              font.dataUrl = `data:${mime};base64,${fs.readFileSync(fp).toString("base64")}`;
              break;
            }
          }
        }
      }
      const manifestDirs = [
        path.join(this.rootDir, "web-preview/fonts"),
        path.join(this.rootDir, "dist/web-preview/fonts"),
        path.join(__dirname2, "../../web-preview/fonts"),
        path.join(__dirname2, "../../../web-preview/fonts")
      ];
      const bundledFontsDir = manifestDirs.find((d) => fs.existsSync(path.join(d, "font-manifest.json")));
      if (bundledFontsDir) {
        try {
          const manifest = JSON.parse(fs.readFileSync(path.join(bundledFontsDir, "font-manifest.json"), "utf8"));
          const activeFontStacks = [
            proj.theme?.typography?.bodyFont || "",
            proj.theme?.typography?.headingFont || "",
            proj.theme?.typography?.insetFont || "",
            proj.theme?.runningHeaders?.font || ""
          ].join(" ").toLowerCase();
          proj.theme.typography.customFonts = proj.theme.typography.customFonts || [];
          const existingFamilies = new Set(proj.theme.typography.customFonts.map((f) => (f.name || "").toLowerCase()));
          for (const [familyName, variants] of Object.entries(manifest)) {
            if (existingFamilies.has(familyName.toLowerCase()))
              continue;
            if (!activeFontStacks.includes(familyName.toLowerCase()))
              continue;
            for (const v of variants) {
              const fontFilePath = path.join(bundledFontsDir, v.file);
              if (fs.existsSync(fontFilePath) && fs.statSync(fontFilePath).isFile()) {
                const mime = v.format === "woff" ? "font/woff" : "font/woff2";
                proj.theme.typography.customFonts.push({
                  name: familyName,
                  role: "all",
                  path: `fonts/${v.file}`,
                  dataUrl: `data:${mime};base64,${fs.readFileSync(fontFilePath).toString("base64")}`,
                  format: v.format || "woff2",
                  weight: v.weight,
                  style: v.style
                });
              }
            }
          }
        } catch {}
      }
      const targetPath = outputPath || path.join(this.rootDir, "output", `${slug}.epub`);
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const epubResult = this.epubBuilder.build(proj);
      fs.writeFileSync(targetPath, epubResult.buffer);
      const stat = fs.statSync(targetPath);
      return {
        success: true,
        filePath: targetPath,
        sizeBytes: stat.size,
        warnings: epubResult.warnings
      };
    } catch (err) {
      return {
        success: false,
        filePath: outputPath || "",
        sizeBytes: 0,
        error: err.message
      };
    }
  }
  generatePrintHtml(project) {
    const val = validateAndNormalizeBookProject(project);
    return this.pagedMediaGenerator.generate(val.project);
  }
  importMarkdown(markdownContent, defaultMetadata) {
    const project = this.markdownParser.parseToProject(markdownContent);
    if (defaultMetadata) {
      project.metadata = { ...project.metadata, ...defaultMetadata };
    }
    const val = validateAndNormalizeBookProject(project);
    return val.project;
  }
  resolveAsset(assetName, contextFilePath) {
    try {
      const cleanName = assetName.replace(/^asset:\/\/+/i, "").trim();
      const decoded = decodeURIComponent(cleanName);
      const candidates = new Set([
        cleanName,
        decoded,
        cleanName.replace(/_/g, " "),
        cleanName.replace(/_-_/g, " - ").replace(/_/g, " "),
        decoded.replace(/_/g, " "),
        decoded.replace(/_-_/g, " - ").replace(/_/g, " ")
      ]);
      const dirsToSearch = new Set;
      if (contextFilePath) {
        let baseDir = contextFilePath;
        try {
          if (fs.existsSync(contextFilePath)) {
            baseDir = fs.statSync(contextFilePath).isDirectory() ? contextFilePath : path.dirname(contextFilePath);
          } else {
            baseDir = path.dirname(contextFilePath);
          }
        } catch (_) {
          baseDir = path.dirname(contextFilePath);
        }
        dirsToSearch.add(baseDir);
        dirsToSearch.add(path.join(baseDir, "images"));
        dirsToSearch.add(path.join(baseDir, "assets"));
      }
      dirsToSearch.add(path.join(this.rootDir, "output"));
      dirsToSearch.add(path.join(this.rootDir, "output", "images"));
      dirsToSearch.add(process.cwd());
      for (const dir of dirsToSearch) {
        if (!fs.existsSync(dir))
          continue;
        for (const candidate of candidates) {
          const direct = path.join(dir, candidate);
          if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
            return this.buildAssetResponse(direct);
          }
        }
        try {
          const entries = fs.readdirSync(dir);
          const normCandidates = Array.from(candidates).map((c) => c.toLowerCase().replace(/[-_\s]+/g, "_"));
          for (const entry of entries) {
            const normEntry = entry.toLowerCase().replace(/[-_\s]+/g, "_");
            if (normCandidates.includes(normEntry)) {
              const matchedPath = path.join(dir, entry);
              if (fs.statSync(matchedPath).isFile()) {
                return this.buildAssetResponse(matchedPath);
              }
            }
          }
        } catch (_) {}
      }
      return { success: false, error: `Asset not found: ${assetName}` };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  buildAssetResponse(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const mimeMap = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
      ".gif": "image/gif"
    };
    const mime = mimeMap[ext] || "image/png";
    const buf = fs.readFileSync(filePath);
    return {
      success: true,
      filePath: path.resolve(filePath),
      dataUrl: `data:${mime};base64,${buf.toString("base64")}`
    };
  }
  enrichProjectAssets(project, projectDir, manuscriptDir) {
    project.assets = project.assets || {};
    const assetRefs = new Set;
    const collectFromText = (txt) => {
      if (!txt)
        return;
      const matches = txt.matchAll(/asset:\/\/([^\s)"'>]+)/gi);
      for (const m of matches) {
        if (m[1])
          assetRefs.add(m[1]);
      }
    };
    if (project.rawMarkdown) {
      collectFromText(project.rawMarkdown);
    }
    for (const sec of project.sections || []) {
      if (sec.markdownContent)
        collectFromText(sec.markdownContent);
      if (sec.htmlContent)
        collectFromText(sec.htmlContent);
    }
    const contextPaths = [manuscriptDir, projectDir].filter(Boolean);
    for (const ref of assetRefs) {
      for (const ctx of contextPaths) {
        const res = this.resolveAsset(ref, ctx);
        if (res.success && res.dataUrl) {
          project.assets[ref] = res.dataUrl;
          const decoded = decodeURIComponent(ref);
          project.assets[decoded] = res.dataUrl;
          if (res.filePath) {
            project.assets[path.basename(res.filePath)] = res.dataUrl;
          }
          break;
        }
      }
    }
    for (const sec of project.sections || []) {
      if (sec.htmlContent && sec.htmlContent.includes("asset://")) {
        for (const [key, dataUrl] of Object.entries(project.assets)) {
          const target = `asset://${key}`;
          if (sec.htmlContent.includes(target)) {
            sec.htmlContent = sec.htmlContent.split(target).join(dataUrl);
          }
        }
      }
    }
  }
}

// src/electron/main.ts
protocol.registerSchemesAsPrivileged([
  {
    scheme: "asset",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      bypassCSP: true
    }
  }
]);
var __filename3 = fileURLToPath2(import.meta.url);
var __dirname3 = path2.dirname(__filename3);
var rootDir = fs2.existsSync(path2.join(__dirname3, "../../../web-preview/index.html")) ? path2.resolve(__dirname3, "../../..") : fs2.existsSync(path2.join(__dirname3, "../../web-preview/index.html")) ? path2.resolve(__dirname3, "../..") : fs2.existsSync(path2.join(__dirname3, "../web-preview/index.html")) ? path2.resolve(__dirname3, "..") : process.cwd();
var desktopBridge = new DesktopBridge(rootDir);
var mainWindow = null;
var lastOpenedFilePath = null;
function sanitizePreloadToCjs(raw) {
  return raw.replace(/^\s*import\s+\{\s*createRequire\s*\}\s+from\s+["']node:module["'];?\s*$/gm, "").replace(/^\s*(?:var|const|let)\s+__require\s*=.*createRequire.*$/gm, "").replace(/__require\(["']electron["']\)/g, 'require("electron")').replace(/^\s*import\s+\{\s*contextBridge\s*,\s*ipcRenderer\s*\}\s+from\s+["']electron["'];?\s*$/gm, 'const { contextBridge, ipcRenderer } = require("electron");').replace(/^\s*export\s*\{\s*\};?\s*$/gm, "");
}
function resolvePreloadScript() {
  const cjsCandidates = [
    path2.join(__dirname3, "preload.cjs"),
    path2.join(rootDir, "dist/electron/preload.cjs"),
    path2.join(rootDir, "dist/src/electron/preload.cjs"),
    path2.join(__dirname3, "../electron/preload.cjs")
  ];
  const jsCandidates = [
    path2.join(__dirname3, "preload.js"),
    path2.join(rootDir, "dist/electron/preload.js"),
    path2.join(rootDir, "dist/src/electron/preload.js"),
    path2.join(__dirname3, "../electron/preload.js")
  ];
  for (let i = 0;i < jsCandidates.length; i++) {
    const jsPath = jsCandidates[i];
    const cjsPath = cjsCandidates[i];
    try {
      if (!fs2.existsSync(jsPath))
        continue;
      const rawJs = fs2.readFileSync(jsPath, "utf8");
      const cjs = sanitizePreloadToCjs(rawJs);
      if (cjs !== rawJs) {
        try {
          fs2.writeFileSync(jsPath, cjs, "utf8");
        } catch {}
      }
      const needsCjsUpdate = !fs2.existsSync(cjsPath) || fs2.statSync(jsPath).mtimeMs > fs2.statSync(cjsPath).mtimeMs;
      if (needsCjsUpdate) {
        try {
          fs2.writeFileSync(cjsPath, cjs, "utf8");
        } catch {
          const userDataCjs = path2.join(app.getPath("userData"), "preload.cjs");
          fs2.mkdirSync(path2.dirname(userDataCjs), { recursive: true });
          fs2.writeFileSync(userDataCjs, cjs, "utf8");
          return userDataCjs;
        }
      }
    } catch {}
  }
  const foundCjs = cjsCandidates.find((p) => fs2.existsSync(p));
  if (foundCjs)
    return foundCjs;
  for (const jsPath of jsCandidates) {
    try {
      if (fs2.existsSync(jsPath)) {
        const cjs = sanitizePreloadToCjs(fs2.readFileSync(jsPath, "utf8"));
        const userDataCjs = path2.join(app.getPath("userData"), "preload.cjs");
        fs2.mkdirSync(path2.dirname(userDataCjs), { recursive: true });
        fs2.writeFileSync(userDataCjs, cjs, "utf8");
        return userDataCjs;
      }
    } catch {}
  }
  return path2.join(__dirname3, "preload.cjs");
}
function resolveStudioHtml() {
  const candidates = [
    path2.join(rootDir, "web-preview/index.html"),
    path2.join(rootDir, "dist/web-preview/index.html"),
    path2.join(__dirname3, "../../web-preview/index.html"),
    path2.join(__dirname3, "../web-preview/index.html")
  ];
  return candidates.find((p) => fs2.existsSync(p)) || path2.join(rootDir, "web-preview/index.html");
}
function resolveAppIcon() {
  const candidates = [
    path2.join(rootDir, "icons/pencil-ruler.png"),
    path2.join(rootDir, "web-preview/icons/pencil-ruler.png"),
    path2.join(rootDir, "dist/icons/pencil-ruler.png"),
    path2.join(__dirname3, "../../icons/pencil-ruler.png"),
    path2.join(__dirname3, "../icons/pencil-ruler.png"),
    path2.join(__dirname3, "icons/pencil-ruler.png"),
    path2.join(__dirname3, "../web-preview/icons/pencil-ruler.png"),
    path2.join(rootDir, "icons/book-cover.png"),
    path2.join(rootDir, "web-preview/icons/book-cover.png"),
    path2.join(rootDir, "dist/icons/book-cover.png"),
    path2.join(__dirname3, "../../icons/book-cover.png"),
    path2.join(__dirname3, "../icons/book-cover.png"),
    path2.join(__dirname3, "icons/book-cover.png"),
    path2.join(__dirname3, "../web-preview/icons/book-cover.png")
  ];
  return candidates.find((p) => fs2.existsSync(p));
}
function createMainWindow() {
  const appIcon = resolveAppIcon();
  const win = new BrowserWindow({
    width: 1400,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: "#1e1f29",
    title: "Kerning — The Easy Book Formatter",
    icon: appIcon,
    autoHideMenuBar: true,
    webPreferences: {
      preload: resolvePreloadScript(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  win.setMenu(null);
  win.removeMenu();
  win.setMenuBarVisibility(false);
  win.autoHideMenuBar = true;
  Menu.setApplicationMenu(null);
  if (appIcon && process.platform === "darwin" && app.dock) {
    try {
      app.dock.setIcon(appIcon);
    } catch {}
  }
  const previewHtmlPath = resolveStudioHtml();
  if (fs2.existsSync(previewHtmlPath)) {
    win.loadFile(previewHtmlPath);
  } else {
    console.error(`FolioForge Studio HTML not found at: ${previewHtmlPath}`);
  }
  win.webContents.on("did-finish-load", async () => {
    win.webContents.setVisualZoomLevelLimits(1, 1);
    const fileArg = process.argv.slice(1).find((arg) => !arg.startsWith("--") && (arg.endsWith(".kerning") || arg.endsWith(".json")) && fs2.existsSync(arg));
    if (fileArg) {
      try {
        const loaded = await loadProjectWithRelocation(win, path2.resolve(fileArg));
        if (loaded && loaded.project) {
          win.webContents.send("folioforge:project-loaded", loaded);
        }
      } catch (err) {
        console.warn("Could not open file from argv:", err);
      }
    }
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("http:") || url.startsWith("https:")) {
      shell.openExternal(url);
    }
    return { action: "deny" };
  });
  mainWindow = win;
  win.webContents.on("will-prevent-unload", (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: "warning",
      title: "Unsaved Changes",
      message: "You have unsaved changes to this project.",
      detail: "If you close now, your changes will be lost.",
      buttons: ["Close Without Saving", "Cancel"],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    });
    if (choice === 0)
      event.preventDefault();
  });
  win.on("closed", () => {
    mainWindow = null;
  });
  setupLiveReload(win);
  return win;
}
function setupLiveReload(win) {
  const isDev = process.argv.includes("--dev") || true;
  if (!isDev)
    return;
  const previewHtmlPath = resolveStudioHtml();
  let debounceTimer = null;
  try {
    const watcher = fs2.watch(previewHtmlPath, () => {
      if (debounceTimer)
        clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!win.isDestroyed()) {
          console.log("[Dev Live-Reload] Studio HTML change detected. Reloading window...");
          win.webContents.reload();
        }
      }, 150);
    });
    win.on("closed", () => {
      try {
        watcher.close();
      } catch {}
    });
  } catch (err) {}
}
ipcMain.handle("folioforge:open-project-directory", async (_event, projectFilePath) => {
  try {
    let dirToOpen = path2.join(rootDir, "output");
    if (projectFilePath) {
      const candidate = fs2.existsSync(projectFilePath) && fs2.statSync(projectFilePath).isDirectory() ? projectFilePath : path2.dirname(projectFilePath);
      if (fs2.existsSync(candidate))
        dirToOpen = candidate;
    }
    if (!fs2.existsSync(dirToOpen))
      fs2.mkdirSync(dirToOpen, { recursive: true });
    await shell.openPath(dirToOpen);
    return { success: true, dirPath: dirToOpen };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
ipcMain.handle("folioforge:get-environment-info", async () => {
  return {
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron || "unknown",
    nodeVersion: process.versions.node,
    bunVersion: process.env.BUN_VERSION || globalThis.Bun?.version,
    platform: process.platform
  };
});
ipcMain.handle("folioforge:load-sample-project", async () => {
  try {
    const project = desktopBridge.loadSampleProject();
    return { success: true, project };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
function getDialogWindow(sender) {
  return sender && BrowserWindow.fromWebContents(sender) || mainWindow || BrowserWindow.getFocusedWindow() || undefined;
}
async function loadProjectWithRelocation(win, filePath) {
  const loadResult = desktopBridge.loadProjectFromFile(filePath);
  if (!loadResult.success || !loadResult.project) {
    return { canceled: false, filePath, error: loadResult.error };
  }
  const project = loadResult.project;
  let relinked = false;
  let manuscriptUnlinked = false;
  const projectDir = path2.dirname(filePath);
  const showBox = (opts) => win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
  const showOpen = (opts) => win ? dialog.showOpenDialog(win, opts) : dialog.showOpenDialog(opts);
  if (loadResult.missingManuscript) {
    const ms = loadResult.missingManuscript;
    const displayPath = ms.absolutePath || path2.resolve(projectDir, ms.path);
    const choice = await showBox({
      type: "warning",
      title: "Manuscript Not Found",
      message: `The manuscript linked to this project could not be found.`,
      detail: `Expected location:
${displayPath}

It may have been moved or renamed. Locate it now, or continue with the copy saved inside the project file.`,
      buttons: ["Locate Manuscript…", "Use Saved Copy"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    let fixed = false;
    if (choice.response === 0) {
      const pick = await showOpen({
        title: `Locate Manuscript (${path2.basename(ms.path || displayPath)})`,
        defaultPath: projectDir,
        properties: ["openFile"],
        filters: [{ name: "Markdown Manuscript (*.md)", extensions: ["md", "markdown"] }]
      });
      if (!pick.canceled && pick.filePaths[0]) {
        fixed = desktopBridge.relinkManuscript(project, pick.filePaths[0], filePath).success;
        relinked = relinked || fixed;
      }
    }
    if (!fixed) {
      delete project.manuscript;
      manuscriptUnlinked = true;
    }
  }
  const stillMissing = [];
  for (const font of loadResult.missingFontDetails || []) {
    const choice = await showBox({
      type: "warning",
      title: "Font Not Found",
      message: `The custom font "${font.name}" could not be found.`,
      detail: `Expected location:
${path2.resolve(projectDir, font.path || "")}

Locate the font file to copy it back into the project's fonts folder, or skip to use a fallback font.`,
      buttons: ["Locate Font…", "Skip"],
      defaultId: 0,
      cancelId: 1,
      noLink: true
    });
    let fixed = false;
    if (choice.response === 0) {
      const pick = await showOpen({
        title: `Locate Font (${font.name})`,
        defaultPath: projectDir,
        properties: ["openFile"],
        filters: [{ name: "Fonts (*.ttf, *.otf, *.woff2, *.woff)", extensions: ["ttf", "otf", "woff2", "woff"] }]
      });
      if (!pick.canceled && pick.filePaths[0]) {
        fixed = desktopBridge.relinkFont(project, font.name, pick.filePaths[0], filePath).success;
        relinked = relinked || fixed;
      }
    }
    if (!fixed)
      stillMissing.push(font.name);
  }
  lastOpenedFilePath = filePath;
  return {
    canceled: false,
    filePath,
    project,
    missingFonts: stillMissing.length > 0 ? stillMissing : undefined,
    relinked,
    manuscriptUnlinked
  };
}
ipcMain.handle("folioforge:open-project-dialog", async (event) => {
  try {
    const win = getDialogWindow(event.sender);
    const dialogOptions = {
      title: "Open Kerning Project",
      defaultPath: app.getPath("documents"),
      properties: ["openFile"],
      filters: [
        { name: "Kerning Project (*.kerning)", extensions: ["kerning"] },
        { name: "Legacy Project JSON (*.json)", extensions: ["json"] }
      ]
    };
    const result = win ? await dialog.showOpenDialog(win, dialogOptions) : await dialog.showOpenDialog(dialogOptions);
    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }
    return await loadProjectWithRelocation(win, result.filePaths[0]);
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:open-project-path", async (event, filePath) => {
  try {
    let resolvedPath = filePath;
    if (resolvedPath && !fs2.existsSync(resolvedPath)) {
      const baseName = path2.basename(resolvedPath);
      const searchRoots = [
        app.getPath("documents"),
        app.getPath("desktop"),
        app.getPath("downloads"),
        rootDir,
        path2.join(rootDir, "output")
      ];
      let foundCandidate;
      for (const dir of searchRoots) {
        if (!dir || !fs2.existsSync(dir))
          continue;
        const direct = path2.join(dir, baseName);
        if (fs2.existsSync(direct) && fs2.statSync(direct).isFile()) {
          foundCandidate = direct;
          break;
        }
        try {
          const entries = fs2.readdirSync(dir, { withFileTypes: true });
          for (const entry of entries) {
            if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") {
              const subCandidate = path2.join(dir, entry.name, baseName);
              if (fs2.existsSync(subCandidate) && fs2.statSync(subCandidate).isFile()) {
                foundCandidate = subCandidate;
                break;
              }
            }
          }
          if (foundCandidate)
            break;
        } catch {}
      }
      if (foundCandidate) {
        resolvedPath = foundCandidate;
      } else if (!path2.isAbsolute(filePath)) {
        const win = getDialogWindow(event.sender);
        const dialogOpts = {
          title: `Locate Project (${baseName})`,
          defaultPath: app.getPath("documents"),
          properties: ["openFile"],
          filters: [
            { name: "Kerning Project (*.kerning)", extensions: ["kerning"] },
            { name: "Legacy Project JSON (*.json)", extensions: ["json"] }
          ]
        };
        const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
        if (res.canceled || res.filePaths.length === 0) {
          return { canceled: true };
        }
        resolvedPath = res.filePaths[0];
      }
    }
    if (!resolvedPath || !fs2.existsSync(resolvedPath)) {
      return { canceled: false, filePath, error: "File not found", notFound: true };
    }
    return await loadProjectWithRelocation(getDialogWindow(event.sender), resolvedPath);
  } catch (err) {
    return { canceled: false, filePath, error: err.message };
  }
});
ipcMain.handle("folioforge:create-project", async (event, payload) => {
  try {
    const win = getDialogWindow(event.sender);
    const defaultName = `${desktopBridge.slugify(payload.project?.metadata?.title || "untitled-book") || "untitled-book"}.kerning`;
    const dialogOpts = {
      title: "Create New Kerning Project",
      defaultPath: path2.join(app.getPath("documents"), defaultName),
      buttonLabel: "Create Project",
      filters: [{ name: "Kerning Project (*.kerning)", extensions: ["kerning"] }]
    };
    const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
    if (res.canceled || !res.filePath)
      return { canceled: true };
    const targetDir = path2.dirname(res.filePath);
    let mdFilename = (payload.manuscriptFilename || "").trim();
    if (!mdFilename) {
      mdFilename = `${desktopBridge.slugify(payload.project?.metadata?.title || "manuscript") || "manuscript"}.md`;
    }
    if (!mdFilename.endsWith(".md") && !mdFilename.endsWith(".markdown")) {
      mdFilename = `${mdFilename}.md`;
    }
    const cleanMdName = path2.basename(mdFilename);
    const mdAbsPath = path2.join(targetDir, cleanMdName);
    payload.project.manuscript = {
      path: cleanMdName,
      absolutePath: mdAbsPath
    };
    const saveRes = desktopBridge.saveProject(payload.project, res.filePath);
    if (!saveRes.success)
      return { canceled: false, error: saveRes.error };
    return { canceled: false, filePath: saveRes.filePath, manuscriptPath: mdAbsPath };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:relink-manuscript", async (event, payload) => {
  try {
    const win = getDialogWindow(event.sender);
    const startDir = payload?.defaultDir || (payload?.projectFilePath ? path2.dirname(payload.projectFilePath) : app.getPath("documents"));
    const dialogOpts = {
      title: "Select Markdown Manuscript to Link",
      defaultPath: startDir,
      properties: ["openFile"],
      filters: [{ name: "Markdown Manuscript (*.md)", extensions: ["md", "markdown"] }]
    };
    const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
    if (res.canceled || res.filePaths.length === 0)
      return { canceled: true };
    const selectedFile = res.filePaths[0];
    const readRes = desktopBridge.readMarkdownFile(selectedFile);
    if (!readRes.success)
      return { canceled: false, error: readRes.error };
    let relPath = path2.basename(selectedFile);
    if (payload?.projectFilePath) {
      relPath = path2.relative(path2.dirname(payload.projectFilePath), selectedFile).split(path2.sep).join("/");
    }
    return {
      canceled: false,
      filePath: selectedFile,
      relativePath: relPath,
      content: readRes.content
    };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:open-markdown-dialog", async (event, payload) => {
  try {
    const win = getDialogWindow(event.sender);
    const dialogOpts = {
      title: "Open Markdown Manuscript",
      defaultPath: payload?.defaultDir && fs2.existsSync(payload.defaultDir) ? payload.defaultDir : app.getPath("documents"),
      properties: ["openFile"],
      filters: [{ name: "Markdown Manuscript (*.md)", extensions: ["md", "markdown"] }]
    };
    const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
    if (res.canceled || res.filePaths.length === 0)
      return { canceled: true };
    const readRes = desktopBridge.readMarkdownFile(res.filePaths[0]);
    if (!readRes.success)
      return { canceled: false, error: readRes.error };
    return { canceled: false, filePath: readRes.filePath, content: readRes.content };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:read-markdown-file", async (_event, filePath) => {
  try {
    if (!filePath || !fs2.existsSync(filePath)) {
      return { success: false, filePath, error: "File not found", notFound: true };
    }
    const readRes = desktopBridge.readMarkdownFile(filePath);
    return readRes;
  } catch (err) {
    return { success: false, filePath, error: err.message };
  }
});
ipcMain.handle("folioforge:confirm-unsaved", async (event, payload) => {
  const win = getDialogWindow(event.sender);
  const opts = {
    type: "warning",
    title: "Unsaved Changes",
    message: "Save changes to this project?",
    detail: `Your project has unsaved changes. ${payload?.action ? `If you ${payload.action} without saving, they will be lost.` : "They will be lost if you don't save them."}`,
    buttons: ["Save", "Don't Save", "Cancel"],
    defaultId: 0,
    cancelId: 2,
    noLink: true
  };
  const res = win ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts);
  return res.response === 0 ? "save" : res.response === 1 ? "discard" : "cancel";
});
ipcMain.handle("folioforge:import-custom-font", async (event, payload) => {
  try {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow || BrowserWindow.getFocusedWindow() || undefined;
    const dialogOpts = {
      title: "Import Custom Font File",
      properties: ["openFile"],
      filters: [
        { name: "All Supported Fonts (*.ttf, *.otf, *.woff2, *.woff)", extensions: ["ttf", "otf", "woff2", "woff"] },
        { name: "TrueType Fonts (*.ttf)", extensions: ["ttf"] },
        { name: "OpenType Fonts (*.otf)", extensions: ["otf"] },
        { name: "Web Fonts (*.woff2, *.woff)", extensions: ["woff2", "woff"] },
        { name: "All Files (*.*)", extensions: ["*"] }
      ]
    };
    const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    const fontSourcePath = res.filePaths[0];
    const importRes = desktopBridge.importCustomFont(fontSourcePath, payload?.projectFilePath);
    if (!importRes.success || !importRes.font) {
      return { canceled: false, error: importRes.error || "Failed to import font" };
    }
    return {
      canceled: false,
      font: {
        ...importRes.font,
        role: payload.role
      }
    };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:select-cover-image", async (event, payload) => {
  try {
    const win = getDialogWindow(event.sender);
    const projectPath = payload?.projectFilePath || lastOpenedFilePath || undefined;
    const defaultDir = projectPath ? path2.dirname(projectPath) : app.getPath("documents");
    const dialogOpts = {
      title: "Select eBook Cover Image (EPUB 3)",
      defaultPath: defaultDir,
      properties: ["openFile"],
      filters: [
        { name: "Cover Images (*.jpg, *.jpeg, *.png, *.webp)", extensions: ["jpg", "jpeg", "png", "webp"] },
        { name: "All Files (*.*)", extensions: ["*"] }
      ]
    };
    const res = win ? await dialog.showOpenDialog(win, dialogOpts) : await dialog.showOpenDialog(dialogOpts);
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true };
    }
    const importRes = desktopBridge.importCoverImage(res.filePaths[0], projectPath);
    if (!importRes.success) {
      return { canceled: false, error: importRes.error || "Failed to import cover image" };
    }
    return {
      canceled: false,
      path: importRes.path,
      dataUrl: importRes.dataUrl,
      fileName: importRes.fileName
    };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:save-project", async (event, payload) => {
  try {
    let targetPath = payload.filePath;
    if (!targetPath) {
      const win = getDialogWindow(event.sender);
      const outDir = payload.defaultDir && fs2.existsSync(payload.defaultDir) ? payload.defaultDir : app.getPath("documents");
      const defaultName = `${desktopBridge.slugify(payload.project?.metadata?.title || "book-project")}.kerning`;
      const dialogOpts = {
        title: "Save Kerning Project",
        defaultPath: path2.join(outDir, defaultName),
        filters: [
          { name: "Kerning Project (*.kerning)", extensions: ["kerning"] }
        ]
      };
      const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
      if (res.canceled || !res.filePath) {
        return { canceled: true };
      }
      targetPath = res.filePath;
    }
    if (!targetPath)
      return { canceled: true };
    const saveRes = desktopBridge.saveProject(payload.project, targetPath);
    return {
      canceled: false,
      filePath: saveRes.filePath,
      manuscript: saveRes.manuscript,
      error: saveRes.error
    };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:save-markdown", async (event, payload) => {
  try {
    let targetPath = payload.filePath;
    if (targetPath && !path2.isAbsolute(targetPath)) {
      const baseDir = payload.projectFilePath && fs2.existsSync(path2.dirname(payload.projectFilePath)) ? path2.dirname(payload.projectFilePath) : payload.defaultDir && fs2.existsSync(payload.defaultDir) ? payload.defaultDir : undefined;
      if (baseDir) {
        targetPath = path2.resolve(baseDir, targetPath);
      }
    }
    if (!targetPath || !path2.isAbsolute(targetPath)) {
      const win = getDialogWindow(event.sender);
      const outDir = payload.defaultDir && fs2.existsSync(payload.defaultDir) ? payload.defaultDir : app.getPath("documents");
      const defaultName = targetPath && (targetPath.endsWith(".md") || targetPath.endsWith(".markdown")) ? path2.basename(targetPath) : `${desktopBridge.slugify(payload.title || "manuscript")}.md`;
      const dialogOpts = {
        title: "Save Markdown Manuscript",
        defaultPath: path2.join(outDir, defaultName),
        filters: [{ name: "Markdown File (*.md)", extensions: ["md", "markdown"] }]
      };
      const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
      if (res.canceled || !res.filePath)
        return { canceled: true };
      targetPath = res.filePath;
    }
    const dir = path2.dirname(targetPath);
    if (!fs2.existsSync(dir))
      fs2.mkdirSync(dir, { recursive: true });
    fs2.writeFileSync(targetPath, payload.content, "utf8");
    return { canceled: false, filePath: targetPath };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
function formatExportDate(date = new Date) {
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const yyyy = date.getFullYear();
  return `${mm}-${dd}-${yyyy}`;
}
ipcMain.handle("folioforge:export-epub", async (_event, payload) => {
  try {
    let targetPath = payload.targetPath;
    const activeProjectFilePath = payload.projectFilePath || lastOpenedFilePath || undefined;
    if (!targetPath) {
      const win = mainWindow || BrowserWindow.getFocusedWindow() || undefined;
      const defaultName = `${desktopBridge.slugify(payload.project.metadata?.title || "novel")}-${formatExportDate()}.epub`;
      const defaultDir = activeProjectFilePath ? path2.dirname(activeProjectFilePath) : path2.join(rootDir, "output");
      if (!activeProjectFilePath && !fs2.existsSync(defaultDir)) {
        fs2.mkdirSync(defaultDir, { recursive: true });
      }
      const dialogOpts = {
        title: "Export EPUB 3 Publication Package",
        defaultPath: path2.join(defaultDir, defaultName),
        filters: [{ name: "EPUB 3 Publication (*.epub)", extensions: ["epub"] }]
      };
      const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
      if (res.canceled || !res.filePath) {
        return { canceled: true };
      }
      targetPath = res.filePath;
    }
    const exportResult = desktopBridge.exportEpub(payload.project, targetPath, activeProjectFilePath);
    return {
      canceled: false,
      filePath: exportResult.filePath,
      sizeBytes: exportResult.sizeBytes,
      warnings: exportResult.warnings,
      error: exportResult.error
    };
  } catch (err) {
    return { canceled: false, error: err.message };
  }
});
ipcMain.handle("folioforge:export-pdf", async (_event, payload) => {
  let targetPath = payload.targetPath;
  try {
    const win = mainWindow || BrowserWindow.getFocusedWindow() || undefined;
    const activeProjectFilePath = payload.projectFilePath || lastOpenedFilePath || undefined;
    if (!targetPath) {
      const defaultName = `${desktopBridge.slugify(payload.project.metadata?.title || "novel")}-${formatExportDate()}.pdf`;
      const defaultDir = activeProjectFilePath ? path2.dirname(activeProjectFilePath) : path2.join(rootDir, "output");
      if (!activeProjectFilePath && !fs2.existsSync(defaultDir)) {
        fs2.mkdirSync(defaultDir, { recursive: true });
      }
      const dialogOpts = {
        title: "Export Press-Ready PDF via CSS Paged Media",
        defaultPath: path2.join(defaultDir, defaultName),
        filters: [{ name: "PDF Document (*.pdf)", extensions: ["pdf"] }]
      };
      const res = win ? await dialog.showSaveDialog(win, dialogOpts) : await dialog.showSaveDialog(dialogOpts);
      if (res.canceled || !res.filePath) {
        return { canceled: true };
      }
      targetPath = res.filePath;
    }
    if (!targetPath)
      return { canceled: true };
    if (!win)
      throw new Error("No active window to print");
    const parseInches = (val, fallback = 6) => {
      if (!val)
        return fallback;
      const num = parseFloat(val);
      if (!Number.isFinite(num) || num <= 0)
        return fallback;
      return val.toLowerCase().includes("mm") ? num / 25.4 : num;
    };
    const trim = payload.project?.theme?.trim;
    const isBleedActive = Boolean(trim?.bleedEnabled);
    const bleedIn = isBleedActive ? parseInches(trim?.bleed || "0.125in", 0.125) : 0;
    const pageWidthIn = parseInches(trim?.width, 6) + (bleedIn > 0 ? bleedIn : 0);
    const pageHeightIn = parseInches(trim?.height, 9) + (bleedIn > 0 ? bleedIn * 2 : 0);
    const pdfBuffer = await win.webContents.printToPDF({
      preferCSSPageSize: true,
      printBackground: true,
      scale: 1,
      pageSize: { width: pageWidthIn, height: pageHeightIn },
      margins: { top: 0, bottom: 0, left: 0, right: 0 }
    });
    const dir = path2.dirname(targetPath);
    if (!fs2.existsSync(dir))
      fs2.mkdirSync(dir, { recursive: true });
    fs2.writeFileSync(targetPath, pdfBuffer);
    const stat = fs2.statSync(targetPath);
    return {
      canceled: false,
      filePath: targetPath,
      sizeBytes: stat.size
    };
  } catch (err) {
    return {
      canceled: false,
      filePath: targetPath,
      error: err.message
    };
  }
});
ipcMain.handle("folioforge:import-markdown", async (_event, payload) => {
  try {
    const project = desktopBridge.importMarkdown(payload.content);
    return { success: true, project };
  } catch (err) {
    return { success: false, error: err.message };
  }
});
ipcMain.handle("folioforge:reveal-item", async (_event, filePath) => {
  if (filePath && fs2.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
  }
});
ipcMain.handle("folioforge:resolve-asset", async (_event, payload) => {
  const ctx = payload.contextPath || lastOpenedFilePath || undefined;
  return desktopBridge.resolveAsset(payload.assetName, ctx);
});
ipcMain.handle("folioforge:open-external", async (_event, url) => {
  if (url) {
    shell.openExternal(url);
  }
});
app.whenReady().then(() => {
  protocol.handle("asset", async (request) => {
    try {
      const raw = request.url.replace(/^asset:\/\/+/i, "");
      const assetKey = decodeURIComponent(raw);
      const res = desktopBridge.resolveAsset(assetKey, lastOpenedFilePath || undefined);
      if (res && res.filePath && fs2.existsSync(res.filePath)) {
        return net.fetch(pathToFileURL(res.filePath).toString());
      }
      if (res && res.dataUrl) {
        return net.fetch(res.dataUrl);
      }
    } catch (e) {
      console.warn("Could not handle asset protocol request:", e);
    }
    return new Response(null, { status: 404, statusText: "Not Found" });
  });
  Menu.setApplicationMenu(null);
  mainWindow = createMainWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
    }
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
