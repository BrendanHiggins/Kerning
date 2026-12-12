/**
 * FolioForge - Schema Validator & Default Factory
 *
 * Validates, repairs, and provides robust defaults for BookProject instances.
 */
export const TRIM_PRESETS = {
    'us_trade_6x9': { width: '6.0in', height: '9.0in', name: '6.0" × 9.0" (US Trade)' },
    'trade_5.5x8.5': { width: '5.5in', height: '8.5in', name: '5.5" × 8.5" (Digest)' },
    'trade_5.25x8': { width: '5.25in', height: '8.0in', name: '5.25" × 8.0" (Trade Standard)' },
    'digest_5x8': { width: '5.0in', height: '8.0in', name: '5.0" × 8.0" (Trade Small)' },
    'mass_market_4.25x6.87': { width: '4.25in', height: '6.87in', name: '4.25" × 6.87" (Mass Market)' },
    'a5': { width: '148mm', height: '210mm', name: 'A5 Standard (148 × 210 mm)' },
    'royal_6.14x9.21': { width: '156mm', height: '234mm', name: 'Royal (156 × 234 mm)' },
    'custom': { width: '6.0in', height: '9.0in', name: 'Custom Dimensions' }
};
export function createDefaultTheme(preset = 'us_trade_6x9') {
    const trimData = TRIM_PRESETS[preset] || TRIM_PRESETS['us_trade_6x9'];
    return {
        name: 'Classic Elegant',
        trim: {
            preset,
            width: trimData.width,
            height: trimData.height,
            bleed: '0in',
            bleedEnabled: false
        },
        margins: {
            inner: '0.85in', // Binding gutter
            outer: '0.55in', // Face edge
            top: '0.75in',
            bottom: '0.75in'
        },
        typography: {
            bodyFont: '"EB Garamond", "Tinos", "Georgia", serif',
            headingFont: '"Arimo", "Inter", sans-serif',
            insetFont: '"Inconsolata", "Roboto Mono", monospace',
            decorativeFont: '"EB Garamond", serif',
            baseFontSize: '10.5pt',
            headingFontSize: '18pt',
            insetFontSize: '9.5pt',
            baseLineHeight: 1.45,
            letterSpacing: '0em',
            textIndent: '1.5em',
            paragraphSpacing: '0em',
            paragraphStyle: 'indented',
            chapterTopDrop: '0.5in',
            chapterTitleAlign: 'center',
            justifyText: true,
            hyphenation: true,
            orphans: 2,
            widows: 2,
            customFonts: []
        },
        dropCaps: {
            enabled: true,
            style: 'classic',
            lines: 3,
            font: '"Cinzel", "Playfair Display", serif',
            color: '#111827',
            paddingRight: '0.12em'
        },
        sceneBreak: {
            type: 'symbol',
            symbol: '* * *',
            glyph: '*',
            count: 3,
            verticalSpace: '1.5em'
        },
        runningHeaders: {
            enabled: true,
            rectoContent: 'chapter_title',
            versoContent: 'book_title',
            showRule: true,
            fontSize: '8.5pt',
            letterSpacing: '0.12em'
        },
        pageNumbers: {
            position: 'footer_center',
            frontmatterFormat: 'roman',
            bodyFormat: 'arabic',
            startOnFirstChapter: true,
            suppressOnFirstPageOfSection: true,
            forcePartRecto: true,
            forceChapterRecto: false
        },
        toc: {
            enabled: true,
            includePartBreakers: true,
            omitInPdf: false,
            title: 'Contents'
        }
    };
}
export function createDefaultMetadata(title = 'Untitled Work', author = 'Anonymous') {
    return {
        title,
        authors: [author],
        language: 'en-US',
        publicationDate: new Date().toISOString().split('T')[0],
        rights: `Copyright © ${new Date().getFullYear()} ${author}. All rights reserved.`
    };
}
export function validateAndNormalizeBookProject(input) {
    const issues = [];
    const id = input.id || `book-${Date.now()}`;
    const schemaVersion = '1.0.0';
    const now = new Date().toISOString();
    const createdAt = input.createdAt || now;
    const updatedAt = now;
    // Validate Metadata
    const metaInput = input.metadata || {};
    if (!metaInput.title || metaInput.title.trim() === '') {
        issues.push({ field: 'metadata.title', message: 'Book title is required', severity: 'error' });
    }
    if (!metaInput.authors || metaInput.authors.length === 0) {
        issues.push({ field: 'metadata.authors', message: 'At least one author is required', severity: 'error' });
    }
    const metadata = {
        title: metaInput.title?.trim() || 'Untitled Work',
        subtitle: metaInput.subtitle?.trim(),
        series: metaInput.series,
        authors: (metaInput.authors && metaInput.authors.length > 0) ? metaInput.authors : ['Anonymous'],
        contributors: metaInput.contributors || [],
        publisher: metaInput.publisher?.trim(),
        publisherUrl: metaInput.publisherUrl?.trim(),
        publicationDate: metaInput.publicationDate || new Date().toISOString().split('T')[0],
        edition: metaInput.edition,
        language: metaInput.language || 'en-US',
        isbn13Print: metaInput.isbn13Print?.trim(),
        isbn13Ebook: metaInput.isbn13Ebook?.trim(),
        asin: metaInput.asin?.trim(),
        rights: metaInput.rights || `Copyright © ${new Date().getFullYear()} ${metaInput.authors?.[0] || 'Author'}. All rights reserved.`,
        description: metaInput.description?.trim(),
        genres: metaInput.genres || [],
        keywords: metaInput.keywords || [],
        coverImage: metaInput.coverImage,
        ...(typeof metaInput.downscaleCoverOnExport === 'boolean' ? { downscaleCoverOnExport: metaInput.downscaleCoverOnExport } : {})
    };
    // Validate Theme
    let theme;
    if (!input.theme) {
        theme = createDefaultTheme();
        issues.push({ field: 'theme', message: 'Default theme applied', severity: 'warning' });
    }
    else {
        const preset = input.theme.trim?.preset || 'us_trade_6x9';
        const defaultForPreset = createDefaultTheme(preset);
        theme = {
            name: input.theme.name || defaultForPreset.name,
            trim: {
                preset,
                width: input.theme.trim?.width || defaultForPreset.trim.width,
                height: input.theme.trim?.height || defaultForPreset.trim.height,
                bleed: input.theme.trim?.bleedEnabled ? (input.theme.trim?.bleed || '0.125in') : '0in',
                ...(typeof input.theme.trim?.bleedEnabled === 'boolean' ? { bleedEnabled: input.theme.trim.bleedEnabled } : {})
            },
            margins: {
                inner: input.theme.margins?.inner || defaultForPreset.margins.inner,
                outer: input.theme.margins?.outer || defaultForPreset.margins.outer,
                top: input.theme.margins?.top || defaultForPreset.margins.top,
                bottom: input.theme.margins?.bottom || defaultForPreset.margins.bottom
            },
            typography: {
                ...defaultForPreset.typography,
                ...(input.theme.typography || {}),
                baseLineHeight: input.theme.typography?.baseLineHeight ?? input.theme.typography?.lineHeight ?? defaultForPreset.typography.baseLineHeight,
                letterSpacing: input.theme.typography?.letterSpacing ?? defaultForPreset.typography.letterSpacing,
                textIndent: input.theme.typography?.textIndent ?? input.theme.typography?.paragraphIndent ?? defaultForPreset.typography.textIndent
            },
            dropCaps: {
                ...defaultForPreset.dropCaps,
                ...(input.theme.dropCaps || {})
            },
            sceneBreak: {
                ...defaultForPreset.sceneBreak,
                ...(input.theme.sceneBreak || {}),
                ...(input.theme.sceneBreakSymbol && !input.theme.sceneBreak?.symbol
                    ? { symbol: input.theme.sceneBreakSymbol }
                    : {})
            },
            runningHeaders: {
                ...defaultForPreset.runningHeaders,
                ...(input.theme.runningHeaders || {})
            },
            pageNumbers: {
                ...defaultForPreset.pageNumbers,
                ...(input.theme.pageNumbers || {}),
                forcePartRecto: typeof input.theme.pageNumbers?.forcePartRecto === 'boolean'
                    ? input.theme.pageNumbers.forcePartRecto
                    : (defaultForPreset.pageNumbers.forcePartRecto ?? true),
                forceChapterRecto: typeof input.theme.pageNumbers?.forceChapterRecto === 'boolean'
                    ? input.theme.pageNumbers.forceChapterRecto
                    : (defaultForPreset.pageNumbers.forceChapterRecto ?? false)
            },
            toc: {
                enabled: (input.theme.toc?.enabled !== undefined ? input.theme.toc.enabled : defaultForPreset.toc?.enabled) ?? true,
                includePartBreakers: (input.theme.toc?.includePartBreakers !== undefined ? input.theme.toc.includePartBreakers : defaultForPreset.toc?.includePartBreakers) ?? true,
                omitInPdf: (input.theme.toc?.omitInPdf !== undefined ? input.theme.toc.omitInPdf : defaultForPreset.toc?.omitInPdf) ?? false,
                title: input.theme.toc?.title || defaultForPreset.toc?.title || 'Contents'
            },
            customCss: input.theme.customCss || ''
        };
    }
    // Validate Sections
    const rawSections = Array.isArray(input.sections) ? input.sections : [];
    if (rawSections.length === 0) {
        issues.push({ field: 'sections', message: 'Book contains no sections', severity: 'warning' });
    }
    let chapterCounter = 1;
    const sections = rawSections.map((sec, idx) => {
        const type = sec.type || (idx === 0 ? 'frontmatter' : 'body');
        let subType;
        if (sec.subType) {
            subType = sec.subType;
        }
        else if (type === 'frontmatter') {
            subType = 'preface';
        }
        else if (type === 'backmatter') {
            subType = 'afterword';
        }
        else {
            subType = 'chapter';
        }
        const isChapter = type === 'body' && subType === 'chapter';
        const assignedNumber = sec.number ?? (isChapter ? chapterCounter++ : undefined);
        const slug = sec.slug || `sec-${idx + 1}-${(sec.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
        const isSilentFrontmatter = ['title_page', 'copyright', 'dedication', 'epigraph', 'half_title', 'table_of_contents'].includes(subType);
        const defaultShowInToc = !isSilentFrontmatter;
        const defaultShowTitle = !isSilentFrontmatter && subType !== 'part_banner';
        return {
            id: sec.id || `section-${idx + 1}`,
            type,
            subType,
            title: sec.title || (isChapter ? `Chapter ${assignedNumber}` : 'Untitled Section'),
            subtitle: sec.subtitle,
            slug,
            number: assignedNumber,
            headerArt: sec.headerArt,
            htmlContent: sec.htmlContent || (sec.markdownContent ? `<p>${sec.markdownContent}</p>` : '<p></p>'),
            markdownContent: sec.markdownContent,
            pageBreakBefore: sec.pageBreakBefore || (type === 'body' ? 'right' : 'always'),
            dropCap: sec.dropCap ?? isChapter,
            showInToc: sec.showInToc ?? defaultShowInToc,
            showTitleInPrint: sec.showTitleInPrint ?? defaultShowTitle,
            ...(sec.suppressRunningHeaders ? { suppressRunningHeaders: true } : {}),
            ...(sec.excludeFromToc ? { excludeFromToc: true } : {}),
            ...(sec.startArabicNumbering ? { startArabicNumbering: true } : {}),
            ...(sec._subTypeOverridden ? { _subTypeOverridden: true } : {})
        };
    });
    const valid = issues.filter(i => i.severity === 'error').length === 0;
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
    if (manuscript && typeof manuscript === 'object' && (manuscript.path || manuscript.absolutePath)) {
        project.manuscript = {
            path: String(manuscript.path || ''),
            ...(manuscript.absolutePath ? { absolutePath: String(manuscript.absolutePath) } : {})
        };
    }
    if (typeof input.autoSaveDisabled === 'boolean') {
        project.autoSaveDisabled = input.autoSaveDisabled;
    }
    if (input.assets && typeof input.assets === 'object') {
        project.assets = { ...input.assets };
    }
    if (input.sectionOverrides && typeof input.sectionOverrides === 'object') {
        project.sectionOverrides = { ...input.sectionOverrides };
    }
    return { valid, issues, project };
}
//# sourceMappingURL=validator.js.map