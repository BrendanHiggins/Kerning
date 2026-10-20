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
        return validateAndNormalizeBookProject({
            metadata,
            theme: createDefaultTheme(),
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
            const rawContent = raw.lines.join('\n').trim();
            const rawHeading = raw.heading.trim();
            const { type, subType } = this.categorizeSection(rawHeading, i, rawSections.length);
            const isChapter = subType === 'chapter';
            const sectionTitle = rawHeading || (isChapter ? `Chapter ${chapterIndex}` : 'Section');
            const number = isChapter ? chapterIndex++ : undefined;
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
        // Allow standalone \ or <br> on its own line to always act as a 1-line spacer even without blank lines around it
        const normalizedMd = md.replace(/^[ \t]*(?:\\|<br\s*\/?>)[ \t]*$/gim, '\n\n\\\n\n');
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
            // Check for sub-headings (## or ###)
            if (para.startsWith('### ')) {
                htmlBlocks.push(`<h3>${this.inlineMarkdown(para.slice(4))}</h3>`);
                continue;
            }
            if (para.startsWith('## ')) {
                htmlBlocks.push(`<h2>${this.inlineMarkdown(para.slice(3))}</h2>`);
                continue;
            }
            // Check for scene breaks (* * * or --- or ❦)
            if (/^(\*[\s*]*\*|---|❦|✦[\s✦]*✦|###)$/.test(para)) {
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
            // Check for bullet lists
            if (para.startsWith('- ') || para.startsWith('* ')) {
                const items = para.split(/\r?\n/).map(l => l.replace(/^[-*]\s+/, '').trim());
                const listHtml = `<ul>${items.map(item => `<li>${this.inlineMarkdown(item)}</li>`).join('')}</ul>`;
                htmlBlocks.push(listHtml);
                continue;
            }
            // Standard prose paragraph
            htmlBlocks.push(`<p>${this.inlineMarkdown(para, preserveSingleNewlines)}</p>`);
        }
        const rawResult = htmlBlocks.join('\n');
        return this.normalizer.normalize(rawResult);
    }
    /**
     * Formats inline markdown: bold, italic, code, quotes, and visible trailing backslash line breaks.
     */
    inlineMarkdown(text, preserveSingleNewlines = false) {
        let t = text;
        // Explicit HTML <br> tags typed in markdown
        t = t.replace(/<br\s*\/?>/gi, '<br />');
        // Visible 1-line linebreak: trailing backslash at end of line becomes <br />
        t = t.replace(/\\\s*(?:\r?\n|$)/g, '<br />\n');
        // In frontmatter (copyright, title page, epigraph, dedication) or blockquotes, preserve single linebreaks
        if (preserveSingleNewlines) {
            t = t.replace(/(?<!<br \/>)\r?\n/g, '<br />\n');
        }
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