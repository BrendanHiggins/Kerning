/**
 * FolioForge - Google Docs & Drive API Ingestion Engine
 *
 * Ingests documents directly from:
 * 1. Google Docs REST API (documents.get JSON payload)
 * 2. Google Drive OAuth Export (HTML / DOCX export)
 *
 * Normalizes document structure, extracts headings, runs, formatting (bold/italic),
 * and generates structured BookProject sections.
 */
import { createDefaultMetadata, createDefaultTheme, validateAndNormalizeBookProject } from '../schema/validator.js';
import { SemanticNormalizer } from './semantic-normalizer.js';
export class GoogleDocsImporter {
    normalizer;
    constructor() {
        this.normalizer = new SemanticNormalizer();
    }
    /**
     * Imports a Google Docs API documents.get JSON object and converts it to a BookProject.
     */
    importFromApiJson(doc, defaultAuthor = 'Author') {
        const title = doc.title || 'Untitled Google Doc';
        let subtitle;
        const sections = [];
        let currentHeading = '';
        let currentHtmlParts = [];
        let chapterCounter = 1;
        const contentItems = doc.body?.content || [];
        const flushCurrentSection = () => {
            if (currentHeading !== '' || currentHtmlParts.length > 0) {
                const rawContent = currentHtmlParts.join('\n');
                const cleanContent = this.normalizer.normalize(rawContent);
                const { type, subType } = this.categorizeSection(currentHeading, sections.length);
                const isChapter = subType === 'chapter';
                const sectionTitle = currentHeading || (isChapter ? `Chapter ${chapterCounter}` : 'Section');
                const number = isChapter ? chapterCounter++ : undefined;
                const isSilent = ['title_page', 'copyright', 'dedication', 'epigraph', 'half_title'].includes(subType);
                sections.push({
                    id: `sec-gdoc-${sections.length + 1}`,
                    type,
                    subType,
                    title: sectionTitle,
                    number,
                    htmlContent: cleanContent,
                    pageBreakBefore: type === 'body' ? 'right' : 'always',
                    dropCap: isChapter,
                    showInToc: !isSilent,
                    showTitleInPrint: !['copyright', 'dedication', 'epigraph'].includes(subType)
                });
                currentHeading = '';
                currentHtmlParts = [];
            }
        };
        for (const item of contentItems) {
            const para = item.paragraph;
            if (!para)
                continue;
            const styleType = para.paragraphStyle?.namedStyleType || 'NORMAL_TEXT';
            const text = this.renderParagraphElements(para.elements || []);
            if (!text.trim())
                continue;
            if (styleType === 'TITLE' && !title) {
                // Doc title
                continue;
            }
            if (styleType === 'SUBTITLE') {
                subtitle = text.replace(/<[^>]+>/g, '').trim();
                continue;
            }
            if (styleType === 'HEADING_1') {
                flushCurrentSection();
                currentHeading = text.replace(/<[^>]+>/g, '').trim();
                continue;
            }
            if (styleType === 'HEADING_2') {
                currentHtmlParts.push(`<h2>${text}</h2>`);
                continue;
            }
            if (styleType === 'HEADING_3') {
                currentHtmlParts.push(`<h3>${text}</h3>`);
                continue;
            }
            // Check for horizontal rule or scene break
            if (text.includes('***') || text.includes('* * *') || text.includes('---')) {
                currentHtmlParts.push('<hr class="scene-break" />');
                continue;
            }
            currentHtmlParts.push(`<p>${text}</p>`);
        }
        flushCurrentSection();
        const metadata = createDefaultMetadata(title, defaultAuthor);
        if (subtitle)
            metadata.subtitle = subtitle;
        return validateAndNormalizeBookProject({
            metadata,
            theme: createDefaultTheme(),
            sections: sections.length > 0 ? sections : [
                {
                    id: 'sec-1',
                    type: 'body',
                    subType: 'chapter',
                    title: 'Chapter 1',
                    htmlContent: '<p>Empty document imported from Google Docs.</p>'
                }
            ]
        }).project;
    }
    /**
     * Imports exported Google Docs HTML (from Drive files.export).
     */
    importFromExportHtml(html, title = 'Imported Google Doc', author = 'Author') {
        const cleanHtml = this.normalizer.normalize(html);
        // Segment by <h1>
        const h1Regex = /<h1[^>]*>(.*?)<\/h1>/gi;
        const parts = cleanHtml.split(h1Regex);
        const sections = [];
        let chapterCounter = 1;
        if (parts.length <= 1) {
            // Single chapter / body
            sections.push({
                id: 'sec-1',
                type: 'body',
                subType: 'chapter',
                title: 'Chapter 1',
                number: 1,
                htmlContent: cleanHtml,
                pageBreakBefore: 'right',
                dropCap: true,
                showInToc: true,
                showTitleInPrint: true
            });
        }
        else {
            for (let i = 1; i < parts.length; i += 2) {
                const headingText = parts[i].trim();
                const content = parts[i + 1] ? parts[i + 1].trim() : '';
                const { type, subType } = this.categorizeSection(headingText, sections.length);
                const isChapter = subType === 'chapter';
                const number = isChapter ? chapterCounter++ : undefined;
                sections.push({
                    id: `sec-${sections.length + 1}`,
                    type,
                    subType,
                    title: headingText || `Chapter ${chapterCounter}`,
                    number,
                    htmlContent: content,
                    pageBreakBefore: type === 'body' ? 'right' : 'always',
                    dropCap: isChapter,
                    showInToc: !['title_page', 'copyright', 'dedication', 'epigraph'].includes(subType),
                    showTitleInPrint: !['copyright', 'dedication', 'epigraph'].includes(subType)
                });
            }
        }
        const metadata = createDefaultMetadata(title, author);
        return validateAndNormalizeBookProject({
            metadata,
            theme: createDefaultTheme(),
            sections
        }).project;
    }
    renderParagraphElements(elements) {
        let result = '';
        for (const el of elements || []) {
            if (el.horizontalRule) {
                result += '<hr class="scene-break" />';
                continue;
            }
            const run = el.textRun;
            if (!run || !run.content)
                continue;
            let text = run.content;
            // Google Docs API strings often contain trailing newline per paragraph
            text = text.replace(/\n$/, '');
            if (!text)
                continue;
            if (run.textStyle?.bold && run.textStyle?.italic) {
                text = `<strong><em>${text}</em></strong>`;
            }
            else if (run.textStyle?.bold) {
                text = `<strong>${text}</strong>`;
            }
            else if (run.textStyle?.italic) {
                text = `<em>${text}</em>`;
            }
            result += text;
        }
        return result;
    }
    categorizeSection(heading, index) {
        const h = (heading || '').toLowerCase();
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
        if (/acknowledgments?/i.test(h))
            return { type: 'backmatter', subType: 'acknowledgments' };
        if (/about the author|author bio/i.test(h))
            return { type: 'backmatter', subType: 'about_author' };
        if (/afterword/i.test(h))
            return { type: 'backmatter', subType: 'afterword' };
        if (/appendix/i.test(h))
            return { type: 'backmatter', subType: 'appendix' };
        if (/colophon/i.test(h))
            return { type: 'backmatter', subType: 'colophon' };
        if (index === 0 && !heading) {
            return { type: 'frontmatter', subType: 'preface' };
        }
        return { type: 'body', subType: 'chapter' };
    }
}
//# sourceMappingURL=gdocs-importer.js.map