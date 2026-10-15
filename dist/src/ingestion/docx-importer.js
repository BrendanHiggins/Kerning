/**
 * FolioForge - DOCX Ingestion Engine
 *
 * Ingests Microsoft Word DOCX files by:
 * 1. Parsing word/document.xml paragraph styles (Heading 1, Heading 2, runs with bold/italic).
 * 2. Parsing converted DOCX HTML (e.g. from Mammoth or Word HTML export).
 *
 * Produces clean BookSection models categorized into frontmatter, chapters, and backmatter.
 */
import { createDefaultMetadata, createDefaultTheme, validateAndNormalizeBookProject } from '../schema/validator.js';
import { SemanticNormalizer } from './semantic-normalizer.js';
export class DocxImporter {
    normalizer;
    constructor() {
        this.normalizer = new SemanticNormalizer();
    }
    /**
     * Ingests raw DOCX word/document.xml string and transforms it into a BookProject.
     */
    importFromDocumentXml(xmlContent, title = 'Imported DOCX Book', author = 'Author') {
        const sections = [];
        let currentHeading = '';
        let currentHtmlParts = [];
        let chapterCounter = 1;
        // Split into paragraphs <w:p>...</w:p>
        const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/gi;
        let pMatch;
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
                    id: `sec-docx-${sections.length + 1}`,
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
        while ((pMatch = pRegex.exec(xmlContent)) !== null) {
            const pBody = pMatch[1];
            // Check paragraph style
            const styleMatch = pBody.match(/<w:pStyle\s+[^>]*w:val="([^"]+)"/i);
            const styleName = styleMatch ? styleMatch[1].toLowerCase() : '';
            // Extract runs <w:r>...</w:r>
            let pText = '';
            const rRegex = /<w:r\b[^>]*>([\s\S]*?)<\/w:r>/gi;
            let rMatch;
            while ((rMatch = rRegex.exec(pBody)) !== null) {
                const rBody = rMatch[1];
                const isBold = /<w:b(?:\s|>|\/>)/i.test(rBody) && !/<w:b\s+[^>]*w:val="(?:0|false)"/i.test(rBody);
                const isItalic = /<w:i(?:\s|>|\/>)/i.test(rBody) && !/<w:i\s+[^>]*w:val="(?:0|false)"/i.test(rBody);
                // Extract text inside <w:t>
                const tMatches = rBody.match(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi);
                if (tMatches) {
                    let runText = tMatches.map(t => t.replace(/<\/?w:t[^>]*>/gi, '')).join('');
                    if (isBold && isItalic) {
                        runText = `<strong><em>${runText}</em></strong>`;
                    }
                    else if (isBold) {
                        runText = `<strong>${runText}</strong>`;
                    }
                    else if (isItalic) {
                        runText = `<em>${runText}</em>`;
                    }
                    pText += runText;
                }
            }
            pText = pText.trim();
            if (!pText)
                continue;
            if (styleName.includes('heading1') || styleName.includes('heading 1')) {
                flushCurrentSection();
                currentHeading = pText.replace(/<[^>]+>/g, '').trim();
                continue;
            }
            if (styleName.includes('heading2') || styleName.includes('heading 2')) {
                currentHtmlParts.push(`<h2>${pText}</h2>`);
                continue;
            }
            if (pText.includes('***') || pText.includes('* * *') || pText.includes('---')) {
                currentHtmlParts.push('<hr class="scene-break" />');
                continue;
            }
            currentHtmlParts.push(`<p>${pText}</p>`);
        }
        flushCurrentSection();
        const metadata = createDefaultMetadata(title, author);
        return validateAndNormalizeBookProject({
            metadata,
            theme: createDefaultTheme(),
            sections: sections.length > 0 ? sections : [
                {
                    id: 'sec-1',
                    type: 'body',
                    subType: 'chapter',
                    title: 'Chapter 1',
                    htmlContent: '<p>Empty document imported from DOCX.</p>'
                }
            ]
        }).project;
    }
    /**
     * Ingests HTML produced by DOCX converter (e.g. Mammoth.js).
     */
    importFromDocxHtml(html, title = 'Imported DOCX Book', author = 'Author') {
        const cleanHtml = this.normalizer.normalize(html);
        const h1Regex = /<h1[^>]*>(.*?)<\/h1>/gi;
        const parts = cleanHtml.split(h1Regex);
        const sections = [];
        let chapterCounter = 1;
        if (parts.length <= 1) {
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
//# sourceMappingURL=docx-importer.js.map