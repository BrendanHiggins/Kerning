/**
 * FolioForge - Book Theme & Styling Engine
 *
 * Computes typographic scales, margins, page geometry, and generates
 * format-specific CSS stylesheets for digital (EPUB) and print (CSS Paged Media).
 */
export class ThemeEngine {
    /**
     * Generates base responsive typography CSS suitable for both Web/EPUB and Print.
     */
    generateBaseStyles(theme) {
        const { typography, dropCaps, sceneBreak, runningHeaders } = theme;
        let fontFaceCss = '';
        if (Array.isArray(typography.customFonts)) {
            for (const font of typography.customFonts) {
                if (font.dataUrl || font.path) {
                    const src = font.dataUrl || font.path;
                    const formatStr = font.format ? `format("${font.format}")` : '';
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
  --header-font: ${runningHeaders?.font || 'var(--heading-font)'};
  --base-font-size: ${typography.baseFontSize};
  --heading-font-size: ${typography.headingFontSize || '18pt'};
  --inset-font-size: ${typography.insetFontSize || '9.5pt'};
  --header-font-size: ${runningHeaders?.fontSize || '8.5pt'};
  --base-line-height: ${typography.baseLineHeight};
  --body-letter-spacing: ${typography.letterSpacing || '0em'};
  --text-indent: ${typography.paragraphStyle === 'block' ? '0em' : typography.textIndent};
  --para-spacing: ${typography.paragraphStyle === 'block' ? (typography.paragraphSpacing || '0.7em') : (typography.paragraphSpacing || '0em')};
  --chapter-top-drop: ${typography.chapterTopDrop || '0.5in'};
  --chapter-title-align: ${typography.chapterTitleAlign || 'center'};
  --chapter-title-decoration: ${typography.chapterTitleUnderline ? 'underline' : 'none'};
  --body-numeric-variant: ${typography.oldstyleFigures ? 'oldstyle-nums proportional-nums' : 'lining-nums proportional-nums'};
  --drop-cap-color: ${dropCaps.color || '#111827'};
  --scene-break-symbol: "${sceneBreak.type === 'symbol' ? (sceneBreak.symbol || '* * *') : '***'}";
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
  ${typography.chapterTitleUnderline ? 'text-decoration: underline;\n  text-underline-offset: 4px;\n  text-decoration-thickness: 1.25px;' : ''}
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
  ${typography.justifyText ? 'text-align: justify;' : 'text-align: left;'}
  ${typography.hyphenation ? 'hyphens: auto; -webkit-hyphens: auto;' : 'hyphens: none; -webkit-hyphens: none;'}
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
${dropCaps.enabled ? (dropCaps.style === 'inline_bold' ? `
/* Inline Bold Initial (1 line tall) */
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter,
.has-drop-cap-inline .section-content > p:first-of-type::first-letter,
.has-drop-cap-inline .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  display: inline !important;
  font-family: ${dropCaps.font || 'var(--heading-font)'};
  font-size: 1.25em !important;
  line-height: inherit !important;
  padding: 0 0.05em 0 0 !important;
  margin: 0 !important;
  font-weight: 800 !important;
  color: var(--drop-cap-color, inherit);
}
` : (dropCaps.style?.startsWith('smallcaps') ? `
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
  font-family: ${dropCaps.font || 'var(--heading-font)'};
  font-size: ${(dropCaps.lines || 2) * 1.15}em;
  line-height: 0.8;
  padding-top: 0.08em;
  padding-right: ${dropCaps.paddingRight || '0.12em'};
  padding-bottom: 0;
  color: var(--drop-cap-color);
  font-weight: bold;
}
`)) : `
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
  margin: ${sceneBreak.verticalSpace || '1.5em'} auto !important;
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
  content: "${sceneBreak.type === 'symbol' ? (sceneBreak.symbol || '* * *') : '***'}" !important;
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

/* 1-Line Vertical Spacer Breaks (Single backslash \ in manuscript) */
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
${theme.customCss || ''}
`;
    }
}
//# sourceMappingURL=theme-engine.js.map