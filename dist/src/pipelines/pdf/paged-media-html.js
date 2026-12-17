/**
 * FolioForge - CSS Paged Media HTML Preview & Print Generator
 *
 * Assembles a complete standalone HTML document integrating the CSS Paged Media
 * stylesheet and the Paged.js polyfill for real-time visual pagination, facing-pages preview,
 * and high-fidelity PDF printing via browser or headless Chromium.
 */
import { CssPagedMediaCompiler } from '../../engine/css-paged-media.js';
import { hyphenateHtml } from '../../engine/hyphenator.js';
import { applyMicroTypography } from '../../engine/micro-typography.js';
export class PagedMediaHtmlGenerator {
    pagedMediaCompiler;
    constructor() {
        this.pagedMediaCompiler = new CssPagedMediaCompiler();
    }
    /**
     * Generates a complete standalone HTML document ready for Paged.js pagination and printing.
     */
    generate(project, options = {}) {
        const { includePagedJsScript = true, pagedJsSourceUrl = 'https://unpkg.com/pagedjs/dist/paged.polyfill.js', enablePreviewToolbar = true } = options;
        const printCss = this.pagedMediaCompiler.compile(project);
        const sectionsHtml = this.generateSectionsHtml(project);
        return `<!DOCTYPE html>
<html lang="${project.metadata.language || 'en'}">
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
  ` : ''}

  ${includePagedJsScript ? `<script src="${pagedJsSourceUrl}"></script>` : ''}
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
      <span class="toolbar-badge">${project.theme.trim.preset.replace('_', ' ').toUpperCase()} (${project.theme.trim.width} × ${project.theme.trim.height})</span>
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
  ` : ''}

  <div id="book-content">
${sectionsHtml}
  </div>
</body>
</html>`;
    }
    generateSectionsHtml(project) {
        const omitTocInPdf = project.theme?.toc?.omitInPdf === true;
        const sections = (project.sections || []).filter(sec => {
            if (omitTocInPdf && sec.subType === 'table_of_contents')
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
            'title_page',
            'copyright',
            'part_banner',
            'table_of_contents',
            'half_title',
            'dedication'
        ]);
        return sections.map(section => {
            const ovKey = `${section.subType || ''}:${section.title || ''}`;
            const explicitOverride = overrides[ovKey]?.pageBreakBefore || overrides[section.id]?.pageBreakBefore;
            let effectiveBreak;
            if (explicitOverride && explicitOverride !== 'auto') {
                effectiveBreak = explicitOverride;
            }
            else if (section.pageBreakBefore === 'left') {
                effectiveBreak = 'left';
            }
            else if (section.subType === 'part_banner') {
                effectiveBreak = forcePartRecto ? 'right' : 'always';
            }
            else if (section.type === 'body') {
                effectiveBreak = forceChapterRecto ? 'right' : 'always';
            }
            else {
                effectiveBreak = section.pageBreakBefore || 'always';
            }
            const afterPartClass = (section.subType === 'part_banner' && forcePartRecto) ? 'section-break-after-right' : '';
            const breakClass = (effectiveBreak === 'right'
                ? 'section-break-right'
                : effectiveBreak === 'always'
                    ? 'section-break-always'
                    : '') + (afterPartClass ? ` ${afterPartClass}` : '');
            const isChapter = section.dropCap ?? (section.type === 'body');
            const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith('smallcaps');
            const dropCapClass = isChapter && dropCapSetting?.enabled !== false
                ? (isSmallCaps ? 'has-drop-cap dropcap-smallcaps' : (dropCapSetting?.style === 'inline_bold' ? 'has-drop-cap dropcap-inline' : 'has-drop-cap dropcap-classic'))
                : '';
            const typeClass = `folio-section-type-${section.type}`;
            let firstBodyClass = '';
            if (section.type === 'body' && isFirstBodySection) {
                firstBodyClass = 'folio-first-body-chapter';
                isFirstBodySection = false;
            }
            let content = section.htmlContent;
            if (section.subType === 'table_of_contents' && (!content || !content.includes('toc-list'))) {
                content = this.renderTableOfContents(project);
            }
            else if (isSmallCaps && dropCapSetting) {
                const count = dropCapSetting.style?.includes('5') ? 5 : 3;
                const isBold = !!dropCapSetting.style?.includes('bold');
                content = this.wrapLeadInWords(content, count, isBold);
            }
            if (content && !nonHyphenatedSubTypes.has(section.subType || '')) {
                content = applyMicroTypography(content);
            }
            if (hyphenationEnabled && content && !nonHyphenatedSubTypes.has(section.subType || '')) {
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
        }).join('\n');
    }
    wrapLeadInWords(html, wordCount, isBold) {
        if (!html || !wordCount)
            return html;
        const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
        let pMatch;
        while ((pMatch = pRegex.exec(html)) !== null) {
            const attrs = pMatch[1] || '';
            const pInner = pMatch[2] || '';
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
            if (pInner.includes('chapter-lead-in-words'))
                return html;
            const pStartIndex = pMatch.index + pMatch[0].indexOf('>') + 1;
            const pEndIndex = pStartIndex + pInner.length;
            let wordsSeen = 0;
            let cutIndex = 0;
            let inTag = false;
            let inWord = false;
            let currentTag = '';
            const openTags = [];
            for (let i = 0; i < pInner.length; i++) {
                const ch = pInner[i];
                if (ch === '<') {
                    inTag = true;
                    currentTag = '<';
                }
                else if (ch === '>') {
                    inTag = false;
                    currentTag += '>';
                    const closeMatch = currentTag.match(/^<\/([a-zA-Z0-9]+)\s*>$/);
                    if (closeMatch) {
                        const cName = closeMatch[1].toLowerCase();
                        for (let k = openTags.length - 1; k >= 0; k--) {
                            if (openTags[k].name === cName) {
                                openTags.splice(k, 1);
                                break;
                            }
                        }
                    }
                    else if (!/\/\s*>$/.test(currentTag)) {
                        const openMatch = currentTag.match(/^<([a-zA-Z0-9]+)\b/);
                        if (openMatch) {
                            const oName = openMatch[1].toLowerCase();
                            if (!['br', 'hr', 'img'].includes(oName)) {
                                openTags.push({ name: oName, openTag: currentTag });
                            }
                        }
                    }
                    currentTag = '';
                }
                else if (inTag) {
                    currentTag += ch;
                }
                else {
                    if (/\s/.test(ch)) {
                        if (inWord) {
                            inWord = false;
                            wordsSeen++;
                            if (wordsSeen === wordCount) {
                                cutIndex = i;
                                break;
                            }
                        }
                    }
                    else {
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
            const closingTags = openTags.slice().reverse().map(t => `</${t.name}>`).join('');
            const reopeningTags = openTags.map(t => t.openTag).join('');
            const spanClass = isBold ? 'chapter-lead-in-words lead-in-bold' : 'chapter-lead-in-words';
            const modifiedP = `<span class="${spanClass}">${leadInPart}${closingTags}</span>${reopeningTags}${remainingPart}`;
            return html.substring(0, pStartIndex) + modifiedP + html.substring(pEndIndex);
        }
        return html;
    }
    renderSectionHeader(section, project) {
        if (section.showTitleInPrint === false)
            return '';
        if (section.subType === 'title_page' || section.subType === 'copyright' || section.subType === 'part_banner' || section.subType === 'table_of_contents') {
            return '';
        }
        return `
      <header class="section-header${section.headerArt ? ' has-header-art' : ''}">
        ${section.headerArt ? `<div class="chapter-header-art">${section.headerArt}</div>` : ''}
        <h1 class="chapter-title">${this.escapeHtml(section.title)}</h1>
        ${section.subtitle ? `<h2 class="chapter-subtitle">${this.escapeHtml(section.subtitle)}</h2>` : ''}
      </header>`;
    }
    renderTableOfContents(project) {
        const includeParts = project.theme.toc?.includePartBreakers ?? true;
        const tocTitle = project.theme.toc?.title || 'Contents';
        const entries = project.sections
            .filter(sec => {
            if (!sec.showInToc)
                return false;
            if (sec.subType === 'table_of_contents' || sec.subType === 'title_page' || sec.subType === 'copyright')
                return false;
            if (sec.subType === 'part_banner' && !includeParts)
                return false;
            return true;
        })
            .map(sec => {
            if (sec.subType === 'part_banner') {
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
        })
            .join('\n');
        return `
      <div class="toc-container">
        <h1 class="toc-title">${this.escapeHtml(tocTitle)}</h1>
        <ul class="toc-list">
${entries}
        </ul>
      </div>`;
    }
    escapeHtml(str) {
        return (str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}
//# sourceMappingURL=paged-media-html.js.map