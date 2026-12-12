/**
 * FolioForge - CSS Paged Media Compiler
 *
 * Generates true W3C CSS Paged Media stylesheets for print-ready PDF generation
 * with alternating verso/recto margins (gutters), running headers, and page counters.
 */
import { ThemeEngine } from './theme-engine.js';
export class CssPagedMediaCompiler {
    themeEngine;
    constructor() {
        this.themeEngine = new ThemeEngine();
    }
    /**
     * Compiles the full CSS stylesheet for CSS Paged Media print output (Paged.js / WeasyPrint / Prince).
     */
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
        const authorNameEscaped = this.escapeCssString(metadata.authors.join(', '));
        // Resolve header contents
        const versoHeaderText = runningHeaders.versoContent === 'book_title'
            ? `"${bookTitleEscaped}"`
            : runningHeaders.versoContent === 'author_name'
                ? `"${authorNameEscaped}"`
                : runningHeaders.versoContent === 'chapter_title'
                    ? 'string(chapter-title)'
                    : runningHeaders.versoContent === 'custom'
                        ? `"${this.escapeCssString(runningHeaders.versoCustomText || '')}"`
                        : 'none';
        const rectoHeaderText = runningHeaders.rectoContent === 'chapter_title'
            ? 'string(chapter-title)'
            : runningHeaders.rectoContent === 'book_title'
                ? `"${bookTitleEscaped}"`
                : runningHeaders.rectoContent === 'author_name'
                    ? `"${authorNameEscaped}"`
                    : runningHeaders.rectoContent === 'custom'
                        ? `"${this.escapeCssString(runningHeaders.rectoCustomText || '')}"`
                        : 'none';
        const headerFontCss = runningHeaders.font
            ? (runningHeaders.font.includes(',') || runningHeaders.font.includes('"') || runningHeaders.font.includes("'") ? runningHeaders.font : `"${runningHeaders.font}", var(--heading-font)`)
            : 'var(--header-font, var(--heading-font))';
        return `
/* ==========================================================================
   CSS PAGED MEDIA RULES (W3C Paged Media Module Level 3)
   ========================================================================== */

@page {
  size: ${trim.width} ${trim.height};
  marks: crop;
  bleed: ${trim.bleed || '0.125in'};
  margin-top: ${margins.top};
  margin-bottom: ${margins.bottom};

  /* Default bottom-center page counter if configured */
  ${pageNumbers.position === 'footer_center' ? `
  @bottom-center {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
    padding-bottom: 0.25in;
  }
  ` : ''}
}

/* Verso (Left / Even) Pages */
@page :left {
  margin-left: ${margins.outer};
  margin-right: ${margins.inner}; /* Binding Gutter on Right */

  ${runningHeaders.enabled ? `
  @top-left {
    ${pageNumbers.position === 'header_outer' ? `
    content: counter(page);
    font-family: var(--body-font);
    font-size: ${runningHeaders.fontSize || '8.5pt'};
    color: #4b5563;
    padding-top: 0.22in;
    ` : 'content: none;'}
  }

  @top-center {
    content: ${versoHeaderText};
    font-family: ${headerFontCss};
    font-size: ${runningHeaders.fontSize || '8.5pt'};
    letter-spacing: ${runningHeaders.letterSpacing || '0.12em'};
    text-transform: uppercase;
    color: #4b5563;
    padding-top: 0.22in;
  }
  ` : `
  @top-left { content: none; }
  @top-center { content: none; }
  `}

  ${pageNumbers.position === 'footer_outer' ? `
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
  ` : ''}
}

/* Recto (Right / Odd) Pages */
@page :right {
  margin-left: ${margins.inner}; /* Binding Gutter on Left */
  margin-right: ${margins.outer};

  ${runningHeaders.enabled ? `
  @top-center {
    content: ${rectoHeaderText};
    font-family: ${headerFontCss};
    font-size: ${runningHeaders.fontSize || '8.5pt'};
    letter-spacing: ${runningHeaders.letterSpacing || '0.12em'};
    text-transform: uppercase;
    color: #4b5563;
    padding-top: 0.22in;
  }

  @top-right {
    ${pageNumbers.position === 'header_outer' ? `
    content: counter(page);
    font-family: var(--body-font);
    font-size: ${runningHeaders.fontSize || '8.5pt'};
    color: #4b5563;
    padding-top: 0.22in;
    ` : 'content: none;'}
  }
  ` : `
  @top-center { content: none; }
  @top-right { content: none; }
  `}

  ${pageNumbers.position === 'footer_outer' ? `
  @bottom-right {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-left {
    content: none;
  }
  ` : ''}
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
  ` : ''}
}

/* Front Matter Page Numbering (Roman Numerals or Suppressed) */
${pageNumbers.frontmatterFormat === 'roman' ? `
@page frontmatter-page {
  size: ${trim.width} ${trim.height};
  margin-top: ${margins.top};
  margin-bottom: ${margins.bottom};

  ${pageNumbers.position === 'footer_center' ? `
  @bottom-center {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  ` : ''}
}

@page frontmatter-page:left {
  margin-left: ${margins.outer};
  margin-right: ${margins.inner};
  ${pageNumbers.position === 'footer_outer' ? `
  @bottom-left {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-right { content: none; }
  ` : ''}
}

@page frontmatter-page:right {
  margin-left: ${margins.inner};
  margin-right: ${margins.outer};
  ${pageNumbers.position === 'footer_outer' ? `
  @bottom-right {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-left { content: none; }
  ` : ''}
}

section.folio-section-type-frontmatter {
  page: frontmatter-page;
}
` : pageNumbers.frontmatterFormat === 'none' ? `
section.folio-section-type-frontmatter {
  page: unnumbered-page;
}
` : ''}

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
` : ''}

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
${runningHeaders.ruleAbove || runningHeaders.rulePosition === 'above' ? `
.pagedjs_margin-top-center,
.pagedjs_margin-top-left,
.pagedjs_margin-top-right {
  border-top: 0.5pt solid #d1d5db;
  padding-top: 4pt;
}
` : (runningHeaders.showRule ? `
.pagedjs_margin-top-center-corner,
.pagedjs_margin-top-center {
  border-bottom: 0.5pt solid #d1d5db;
  padding-bottom: 4pt;
}
` : '')}

/* Paged.js Footer Rule Accent (above page numbers) */
${theme?.pageNumbers?.showRule ? `
.pagedjs_margin-bottom-center,
.pagedjs_margin-bottom-left,
.pagedjs_margin-bottom-right {
  border-top: 0.5pt solid #d1d5db;
  padding-top: 4pt;
}
` : ''}
`;
    }
    escapeCssString(str) {
        return (str || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    }
}
//# sourceMappingURL=css-paged-media.js.map