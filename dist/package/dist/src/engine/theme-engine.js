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
  --text-indent: ${typography.paragraphStyle === 'block' ? '0em' : typography.textIndent};
  --para-spacing: ${typography.paragraphStyle === 'block' ? (typography.paragraphSpacing || '0.7em') : (typography.paragraphSpacing || '0em')};
  --chapter-top-drop: ${typography.chapterTopDrop || '0.5in'};
  --chapter-title-align: ${typography.chapterTitleAlign || 'center'};
  --drop-cap-color: ${dropCaps.color || '#111827'};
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
  font-variant-numeric: proportional-nums;
  ${typography.justifyText ? 'text-align: justify;' : 'text-align: left;'}
  ${typography.hyphenation ? 'hyphens: auto; -webkit-hyphens: auto;' : 'hyphens: none;'}
  orphans: ${typography.orphans};
  widows: ${typography.widows};
}

/* Headings */
h1, h2, h3, h4 {
  font-family: var(--heading-font);
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  break-after: avoid;
  page-break-after: avoid;
}

.section-header {
  padding-top: var(--chapter-top-drop, 0.5in);
  text-align: var(--chapter-title-align, center);
}

h1.chapter-title {
  font-size: var(--heading-font-size, 18pt);
  margin-top: 0.2em;
  margin-bottom: 0.8em;
  text-align: var(--chapter-title-align, center);
  letter-spacing: 0.05em;
  text-transform: uppercase;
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
.vpos-block p::first-letter,
.vpos-block::first-letter,
p.paragraph-spacer::first-letter,
pre p::first-letter,
pre::first-letter,
code p::first-letter,
code::first-letter {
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
  border: none;
  text-align: center;
  margin: ${sceneBreak.verticalSpace || '1.5em'} auto;
  height: auto;
  overflow: visible;
  break-inside: avoid;
  page-break-inside: avoid;
}

hr.scene-break::before {
  content: "${sceneBreak.type === 'symbol' ? (sceneBreak.symbol || '❦') : '***'}";
  display: inline-block;
  font-family: var(--heading-font);
  font-size: 1.1em;
  color: #6b7280;
  letter-spacing: 0.4em;
}

/* Blockquotes & Inset Reading Sections */
blockquote, .inset-text, pre, code {
  font-family: var(--inset-font);
  font-size: var(--inset-font-size, 9.5pt);
}

blockquote {
  margin: 1.4em 2em;
  padding: 0.4em 0;
  border: none;
  background: transparent;
  font-style: normal;
  break-inside: avoid;
  page-break-inside: avoid;
}

blockquote p {
  text-indent: 0;
  margin-bottom: 0.5em;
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
.align-justify, .align-justify p { text-align: justify !important; }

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