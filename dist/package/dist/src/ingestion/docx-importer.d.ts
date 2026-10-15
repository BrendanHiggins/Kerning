/**
 * FolioForge - DOCX Ingestion Engine
 *
 * Ingests Microsoft Word DOCX files by:
 * 1. Parsing word/document.xml paragraph styles (Heading 1, Heading 2, runs with bold/italic).
 * 2. Parsing converted DOCX HTML (e.g. from Mammoth or Word HTML export).
 *
 * Produces clean BookSection models categorized into frontmatter, chapters, and backmatter.
 */
import { BookProject } from '../types/book.js';
export declare class DocxImporter {
    private normalizer;
    constructor();
    /**
     * Ingests raw DOCX word/document.xml string and transforms it into a BookProject.
     */
    importFromDocumentXml(xmlContent: string, title?: string, author?: string): BookProject;
    /**
     * Ingests HTML produced by DOCX converter (e.g. Mammoth.js).
     */
    importFromDocxHtml(html: string, title?: string, author?: string): BookProject;
    private categorizeSection;
}
//# sourceMappingURL=docx-importer.d.ts.map