/**
 * FolioForge - Markdown Parser & Chapter Segmenter
 *
 * Ingests Markdown files, parses YAML metadata headers, segments chapters,
 * detects front/back matter zones, and outputs structured BookProject sections.
 */
import { createDefaultMetadata, createDefaultTheme, validateAndNormalizeBookProject } from '../schema/validator.js';
import { SemanticNormalizer } from './semantic-normalizer.js';
export class MarkdownParser {
    normalizer;
    constructor() {
        this.normalizer = new SemanticNormalizer();
    }
    /**
     * Parses long-form markdown into a complete BookProject structure.
     */
    parse(markdown, options = {}) {
        return this.parseToProject(markdown, options);
    }
    /**
     * Parses long-form markdown into a complete BookProject structure.
     */
    parseToProject(markdown, options = {}) {
        const { metadata: parsedMeta, bodyText } = this.extractFrontMatterYaml(markdown);
        const title = parsedMeta.title || options.defaultTitle || 'Untitled Folio';
        const author = parsedMeta.author || parsedMeta.authors?.[0] || options.defaultAuthor || 'Anonymous';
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
        if (parsedMeta.headerRule === 'above' || parsedMeta.headerRule === 'true' || parsedMeta.headerRule === true || parsedMeta['header-rule'] === 'above' || parsedMeta['header-rule'] === 'true' || parsedMeta['header-rule'] === true) {
            theme.runningHeaders.ruleAbove = true;
        }
        if (parsedMeta.footerRule === 'true' || parsedMeta.footerRule === true || parsedMeta['footer-rule'] === 'true' || parsedMeta['footer-rule'] === true) {
            theme.pageNumbers = theme.pageNumbers || { position: 'footer_center', frontmatterFormat: 'roman', bodyFormat: 'arabic', startOnFirstChapter: true, suppressOnFirstPageOfSection: true };
            theme.pageNumbers.showRule = true;
        }
        return validateAndNormalizeBookProject({
            metadata,
            theme,
            sections
        }).project;
    }
    /**
     * Extracts optional YAML frontmatter header (---\n...---\n)
     */
    extractFrontMatterYaml(text) {
        const yamlRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
        const match = text.match(yamlRegex);
        if (!match) {
            return { metadata: {}, bodyText: text };
        }
        const yamlBlock = match[1];
        const bodyText = text.slice(match[0].length);
        const metadata = {};
        yamlBlock.split(/\r?\n/).forEach(line => {
            const colonIdx = line.indexOf(':');
            if (colonIdx !== -1) {
                const key = line.slice(0, colonIdx).trim();
                let val = line.slice(colonIdx + 1).trim();
                // Remove surrounding quotes
                val = val.replace(/^["'](.*)["']$/, '$1');
                metadata[key] = val;
            }
        });
        return { metadata, bodyText };
    }
    /**
     * Segments text into sections based on H1 (# Heading) or specific section dividers.
     */
    segmentSections(bodyText) {
        const lines = bodyText.split(/\r?\n/);
        const rawSections = [];
        let currentHeading = '';
        let currentLines = [];
        for (const line of lines) {
            const headingMatch = line.match(/^#\s+(.+)$/);
            if (headingMatch) {
                // If preceding lines are solely a header art tag for this heading, carry it forward
                const isHeaderArtOnly = currentHeading === '' && currentLines.length > 0 && currentLines.every(l => !l.trim() || /\[\/?(above[-_]header|header[-_]image|header[-_]art|chapter[-_]header|chapter[-_]art|crest|vignette)\]/i.test(l) || /!\[[^\]]*\]\([^)]+\)/i.test(l));
                if (isHeaderArtOnly) {
                    currentHeading = headingMatch[1].trim();
                    continue;
                }
                // Only push preceding section if it has an actual heading or non-empty content
                if (currentHeading !== '' || currentLines.some(l => l.trim() !== '')) {
                    rawSections.push({ heading: currentHeading, lines: currentLines });
                }
                currentHeading = headingMatch[1].trim();
                currentLines = [];
            }
            else {
                currentLines.push(line);
            }
        }
        if (currentHeading !== '' || currentLines.some(l => l.trim() !== '')) {
            rawSections.push({ heading: currentHeading, lines: currentLines });
        }
        const sections = [];
        let chapterIndex = 1;
        for (let i = 0; i < rawSections.length; i++) {
            const raw = rawSections[i];
            let rawContent = raw.lines.join('\n').trim();
            const rawHeading = raw.heading.trim();
            const { type, subType } = this.categorizeSection(rawHeading, i, rawSections.length);
            const isChapter = subType === 'chapter';
            const sectionTitle = rawHeading || (isChapter ? `Chapter ${chapterIndex}` : 'Section');
            const number = isChapter ? chapterIndex++ : undefined;
            // Detect and extract header art / above-header image
            let headerArt;
            const wrapperRegex = /\[(above[-_]header|header[-_]image|header[-_]art|chapter[-_]header|chapter[-_]art|crest|vignette)\]\s*(!\[([^\]]*)\]\(([^)]+)\))\s*(?:\[\/\1\])?/i;
            const pipeImgRegex = /!\[([^\]]*\|(?:above[-_]header|header|header[-_]art|header[-_]image|chapter[-_]header|chapter[-_]art|crest|vignette)[^\]]*)\]\(([^)]+)\)/i;
            let artMatch = rawContent.match(wrapperRegex);
            if (artMatch) {
                headerArt = this.renderChapterHeaderArt(artMatch[3], artMatch[4]);
                rawContent = rawContent.replace(artMatch[0], '').trim();
            }
            else {
                artMatch = rawContent.match(pipeImgRegex);
                if (artMatch) {
                    headerArt = this.renderChapterHeaderArt(artMatch[1], artMatch[2]);
                    rawContent = rawContent.replace(artMatch[0], '').trim();
                }
            }
            let htmlContent = this.markdownToSemanticHtml(rawContent, subType);
            if (subType === 'part_banner') {
                htmlContent = `<div class="part-banner-container"><h1 class="part-banner-title">${this.inlineMarkdown(sectionTitle)}</h1>${htmlContent ? `<div class="part-banner-subtitle">${htmlContent}</div>` : ''}</div>`;
            }
            else if (subType === 'title_page') {
                htmlContent = `<div class="title-page-container">${htmlContent}</div>`;
            }
            else if (subType === 'copyright') {
                htmlContent = `<div class="section-copyright">${htmlContent}</div>`;
            }
            else if (subType === 'dedication') {
                htmlContent = `<div class="section-dedication">${htmlContent}</div>`;
            }
            // Book publishing conventions for front/back matter visibility
            const isSilentFrontmatter = ['title_page', 'copyright', 'dedication', 'epigraph', 'half_title', 'table_of_contents'].includes(subType);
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
                pageBreakBefore: type === 'body' ? 'right' : 'always',
                dropCap: isChapter,
                showInToc,
                showTitleInPrint: subType !== 'part_banner' ? showTitleInPrint : false
            });
        }
        return sections;
    }
    /**
     * Categorizes a section into frontmatter, body, or backmatter based on title heuristics.
     */
    categorizeSection(heading, index, total) {
        const h = heading.toLowerCase().trim();
        // Section / Part breakers (e.g. "Book 2", "Book Two: The Void", "Part 1", "Act I", "Volume I")
        if (/^(part|book|act|volume)\b/i.test(h)) {
            return { type: 'body', subType: 'part_banner' };
        }
        // Front matter keywords
        if (/half[\s-]*title/i.test(h))
            return { type: 'frontmatter', subType: 'half_title' };
        if (/title\s*page/i.test(h))
            return { type: 'frontmatter', subType: 'title_page' };
        if (/copyright/i.test(h))
            return { type: 'frontmatter', subType: 'copyright' };
        if (/dedication/i.test(h))
            return { type: 'frontmatter', subType: 'dedication' };
        if (/epigraph/i.test(h))
            return { type: 'frontmatter', subType: 'epigraph' };
        if (/contents|table of contents/i.test(h))
            return { type: 'frontmatter', subType: 'table_of_contents' };
        if (/foreword/i.test(h))
            return { type: 'frontmatter', subType: 'foreword' };
        if (/preface/i.test(h))
            return { type: 'frontmatter', subType: 'preface' };
        if (/prologue/i.test(h))
            return { type: 'frontmatter', subType: 'prologue' };
        // Back matter keywords
        if (/acknowledgments?/i.test(h))
            return { type: 'backmatter', subType: 'acknowledgments' };
        if (/about the author|author bio/i.test(h))
            return { type: 'backmatter', subType: 'about_author' };
        if (/afterword/i.test(h))
            return { type: 'backmatter', subType: 'afterword' };
        if (/appendix/i.test(h))
            return { type: 'backmatter', subType: 'appendix' };
        if (/glossary/i.test(h))
            return { type: 'backmatter', subType: 'glossary' };
        if (/colophon/i.test(h))
            return { type: 'backmatter', subType: 'colophon' };
        // If early and untitled, default to frontmatter
        if (index === 0 && !heading) {
            return { type: 'frontmatter', subType: 'preface' };
        }
        // Default: Body chapter
        return { type: 'body', subType: 'chapter' };
    }
    /**
     * Converts markdown text into clean semantic HTML without heavy external libraries.
     */
    markdownToSemanticHtml(md, subType) {
        // Keep multi-paragraph content inside paired alignment, no-indent, or vertical-position blocks together
        let preMd = md.replace(/(\[(?:top|middle|bottom|pos:\d+%?|center-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?)|left|center|right|justify|no[-_]?indent|flush(?:-left)?)\])([\s\S]*?)(\[\/(?:top|middle|bottom|pos(?::\d+%?)?|center(?:-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))?|left|center|right|justify|no[-_]?indent|flush(?:-left)?)\])/gi, (_m, open, inner, close) => {
            const joined = inner.trim().replace(/\r?\n\r?\n/g, '<br /><br />\n');
            return `${open}${joined}${close}`;
        });
        // Allow standalone \ or <br> on its own line to always act as a 1-line spacer even without blank lines around it
        // Also isolate standalone [pagebreak], [page-break], or === lines as explicit page breaks
        const normalizedMd = preMd
            .replace(/^[ \t]*(?:\\|<br\s*\/?>)[ \t]*$/gim, '\n\n\\\n\n')
            .replace(/^[ \t]*(?:\[pagebreak\]|\[page-break\]|===+)[ \t]*$/gim, '\n\n[pagebreak]\n\n');
        const paragraphs = normalizedMd.split(/(?:\r?\n){2,}/);
        const htmlBlocks = [];
        const preserveSingleNewlines = ['copyright', 'title_page', 'dedication', 'epigraph', 'half_title', 'part_banner'].includes(subType || '');
        for (let para of paragraphs) {
            para = para.trim();
            if (!para)
                continue;
            // Check for standalone 1-line blank spacer (\)
            if (para === '\\') {
                htmlBlocks.push('<p class="paragraph-spacer"><br /></p>');
                continue;
            }
            // Check for forced page break ([pagebreak], [page-break], or ===)
            if (/^(?:\[pagebreak\]|\[page-break\]|===+)$/i.test(para)) {
                htmlBlocks.push('<div class="page-break" data-page-break="true"></div>');
                continue;
            }
            // Check for standalone markdown image: ![alt|width|align](src)
            const imgMatch = para.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
            if (imgMatch) {
                htmlBlocks.push(this.renderMarkdownImage(imgMatch[1], imgMatch[2]));
                continue;
            }
            // Check for vertical positioning block wrapper ([top], [pos:25%], [middle]/[pos:50%], [pos:75%], [bottom]/[pos:100%], or [center-middle] etc.)
            const vposMatch = para.match(/^\[(top|middle|bottom|pos:(?:0|25|50|75|100)%?|center-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))\]([\s\S]*)\[\/(?:top|middle|bottom|pos(?::(?:0|25|50|75|100)%?)?|center(?:-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))?)\]$/i);
            if (vposMatch) {
                const tag = vposMatch[1].toLowerCase();
                const inner = vposMatch[2].trim();
                let vClass = 'vpos-0';
                if (tag.includes('25'))
                    vClass = 'vpos-25';
                else if (tag.includes('middle') || tag.includes('50'))
                    vClass = 'vpos-50';
                else if (tag.includes('75'))
                    vClass = 'vpos-75';
                else if (tag.includes('bottom') || tag.includes('100'))
                    vClass = 'vpos-100';
                const alignClass = tag.startsWith('center-') ? ' align-center' : '';
                const formattedInner = this.inlineMarkdown(inner, true);
                const innerContent = formattedInner.includes('<figure')
                    ? formattedInner.split(/(<figure[\s\S]*?<\/figure>)/gi).map(part => {
                        const p = part.trim();
                        if (!p)
                            return '';
                        if (p.startsWith('<figure'))
                            return p;
                        return `<p>${p}</p>`;
                    }).filter(Boolean).join('\n')
                    : `<p>${formattedInner}</p>`;
                htmlBlocks.push(`<div class="vpos-block ${vClass}${alignClass}">${innerContent}</div>`);
                continue;
            }
            // Check for sub-headings (## or ###)
            if (para.startsWith('### ')) {
                htmlBlocks.push(`<h3>${this.inlineMarkdown(para.slice(4))}</h3>`);
                continue;
            }
            if (para.startsWith('## ')) {
                htmlBlocks.push(`<h2>${this.inlineMarkdown(para.slice(3))}</h2>`);
                continue;
            }
            // Check for simple horizontal rules / divider lines ([rule], [hr], [divider], [line])
            const plainRuleMatch = para.match(/^\[(?:rule|hr|line|divider|separator)(?::(\d+%?)|\|(\d+%?))?\]$/i);
            if (plainRuleMatch) {
                const w = plainRuleMatch[1] || plainRuleMatch[2];
                htmlBlocks.push(w ? `<hr class="plain-rule" style="width: ${w.endsWith('%') ? w : w + '%'};" />` : '<hr class="plain-rule" />');
                continue;
            }
            if (/^<hr(?:\s+class="(?:plain-rule|rule|divider)")?\s*\/?>$/i.test(para)) {
                htmlBlocks.push('<hr class="plain-rule" />');
                continue;
            }
            // Check for scene breaks (* * * or --- or ❦ or [scenebreak])
            if (/^(?:(?:\*[\s*]*\*)|(?:-[\s-]*-[-\s]*)|(?:_[\s_]*_[_\s]*)|(?:❦[\s❦]*)|(?:✦[\s✦]*)|###|\[scene[-_]?break\])$/i.test(para)) {
                htmlBlocks.push('<hr class="scene-break" />');
                continue;
            }
            // Check for blockquotes (> text)
            if (para.startsWith('>')) {
                const quoteLines = para.split(/\r?\n/)
                    .map(l => l.replace(/^>\s?/, ''));
                const quoteContent = quoteLines.join('\n');
                htmlBlocks.push(`<blockquote><p>${this.inlineMarkdown(quoteContent, true)}</p></blockquote>`);
                continue;
            }
            // Check for no-indent block wrapper ([no-indent], [noindent], [no_indent], [flush], [flush-left])
            const noIndentMatch = para.match(/^\[(no[-_]?indent|flush(?:-left)?)\]([\s\S]*)\[\/\1\]$/i);
            if (noIndentMatch) {
                const inner = noIndentMatch[2].trim();
                const parts = inner.split(/(?:<br \/><br \/>|\r?\n\r?\n)/);
                const innerHtml = parts.map(p => {
                    const pt = p.trim();
                    if (!pt)
                        return '';
                    return `<p class="no-indent">${this.inlineMarkdown(pt, preserveSingleNewlines)}</p>`;
                }).filter(Boolean).join('\n');
                htmlBlocks.push(`<div class="no-indent-block">${innerHtml}</div>`);
                continue;
            }
            // Check for bullet lists
            if (para.startsWith('- ') || para.startsWith('* ')) {
                const items = para.split(/\r?\n/).map(l => l.replace(/^[-*]\s+/, '').trim());
                const listHtml = `<ul>${items.map(item => `<li>${this.inlineMarkdown(item)}</li>`).join('')}</ul>`;
                htmlBlocks.push(listHtml);
                continue;
            }
            // Standard prose paragraph
            const hasAlignBlock = /\[(?:left|center|right|justify)\]/i.test(para);
            const hasNoIndent = /\[(?:no[-_]?indent|flush(?:-left)?)\]/i.test(para);
            const pClass = hasNoIndent ? ' class="no-indent"' : '';
            htmlBlocks.push(`<p${pClass}>${this.inlineMarkdown(para, preserveSingleNewlines || hasAlignBlock || hasNoIndent)}</p>`);
        }
        const rawResult = htmlBlocks.join('\n');
        return this.normalizer.normalize(rawResult);
    }
    renderMarkdownImage(rawMeta, rawSrc) {
        const parts = rawMeta.split('|').map(s => s.trim());
        const alt = (parts[0] || '').replace(/"/g, '&quot;');
        let width = '100%';
        let align = 'center';
        for (let i = 1; i < parts.length; i++) {
            const p = parts[i].toLowerCase();
            if (p === 'left' || p === 'center' || p === 'right') {
                align = p;
            }
            else if (/^\d+(?:\.\d+)?(?:%|px|in|em|rem|cm|mm)?$/.test(p)) {
                width = /^\d+$/.test(p) ? `${p}%` : p;
            }
        }
        const src = rawSrc.trim().replace(/"/g, '&quot;');
        return `<figure class="folio-figure align-${align}"><img class="folio-image" src="${src}" alt="${alt}" style="width: ${width}; max-width: 100%;" /></figure>`;
    }
    renderChapterHeaderArt(rawMeta, rawSrc) {
        const parts = rawMeta.split('|').map(s => s.trim());
        const alt = (parts[0] || '').replace(/"/g, '&quot;');
        let width = '50%';
        let align = 'center';
        for (let i = 1; i < parts.length; i++) {
            const p = parts[i].toLowerCase();
            if (/^(above[-_]header|header|header[-_]art|header[-_]image|chapter[-_]header|chapter[-_]art|crest|vignette)$/i.test(p)) {
                continue;
            }
            if (p === 'left' || p === 'center' || p === 'right') {
                align = p;
            }
            else if (/^\d+(?:\.\d+)?(?:%|px|in|em|rem|cm|mm|pt)?$/.test(p)) {
                width = /^\d+$/.test(p) ? `${p}%` : p;
            }
        }
        const src = rawSrc.trim().replace(/"/g, '&quot;');
        return `<div class="chapter-header-art align-${align}"><img class="folio-image chapter-header-img" src="${src}" alt="${alt}" style="width: ${width}; max-width: 100%;" /></div>`;
    }
    /**
     * Formats inline markdown: bold, italic, code, quotes, custom bracket tags, and visible trailing backslash line breaks.
     */
    inlineMarkdown(text, preserveSingleNewlines = false) {
        let t = text;
        // Inline images inside a paragraph
        t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, meta, src) => this.renderMarkdownImage(meta, src));
        // Explicit HTML <br> tags typed in markdown
        t = t.replace(/<br\s*\/?>/gi, '<br />');
        // Visible 1-line linebreak: trailing backslash at end of line becomes <br />
        t = t.replace(/\\\s*(?:\r?\n|$)/g, '<br />\n');
        // In frontmatter (copyright, title page, epigraph, dedication) or blockquotes, preserve single linebreaks
        if (preserveSingleNewlines) {
            t = t.replace(/(?<!<br \/>)\r?\n/g, '<br />\n');
        }
        // Custom bracket alignment tags: [left], [center], [right], [justify]
        t = t.replace(/\[left\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/left\]/gi, '<span class="align-block align-left">$1</span>');
        t = t.replace(/\[center\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/center\]/gi, '<span class="align-block align-center">$1</span>');
        t = t.replace(/\[right\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/right\]/gi, '<span class="align-block align-right">$1</span>');
        t = t.replace(/\[justify\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/justify\]/gi, '<span class="align-block align-justify">$1</span>');
        // Custom bracket no-indent tags: [no-indent], [noindent], [no_indent], [flush], [flush-left]
        t = t.replace(/\[(?:no[-_]?indent|flush(?:-left)?)\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/(?:no[-_]?indent|flush(?:-left)?)\]/gi, '<span class="no-indent-block">$1</span>');
        // Custom bracket casing & decoration tags: [caps]/[upper]/[uppercase], [smallcaps]/[sc], [u]/[underline], [s]/[strike], [inset]
        t = t.replace(/\[(?:caps|upper|uppercase)\]([\s\S]*?)\[\/(?:caps|upper|uppercase)\]/gi, '<span class="text-uppercase">$1</span>');
        t = t.replace(/\[(?:smallcaps|sc)\]([\s\S]*?)\[\/(?:smallcaps|sc)\]/gi, '<span class="text-smallcaps">$1</span>');
        t = t.replace(/\[(?:u|underline)\]([\s\S]*?)\[\/(?:u|underline)\]/gi, '<span class="text-underline">$1</span>');
        t = t.replace(/\[(?:s|strike)\]([\s\S]*?)\[\/(?:s|strike)\]/gi, '<del>$1</del>');
        t = t.replace(/~~([\s\S]*?)~~/g, '<del>$1</del>');
        t = t.replace(/\[inset\]([\s\S]*?)\[\/inset\]/gi, '<span class="inset-text">$1</span>');
        // Bold + Italic: ***text***
        t = t.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
        // Bold: **text** or __text__
        t = t.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        t = t.replace(/__(.*?)__/g, '<strong>$1</strong>');
        // Italic: *text* or _text_
        t = t.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        t = t.replace(/_([^_]+)_/g, '<em>$1</em>');
        // Inline code: `code`
        t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
        return t;
    }
}
//# sourceMappingURL=markdown-parser.js.map