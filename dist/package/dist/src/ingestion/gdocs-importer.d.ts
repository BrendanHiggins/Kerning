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
import { BookProject } from '../types/book.js';
export interface GoogleDocsDocument {
    documentId?: string;
    title?: string;
    body?: {
        content?: Array<{
            startIndex?: number;
            endIndex?: number;
            paragraph?: {
                elements?: Array<{
                    startIndex?: number;
                    endIndex?: number;
                    textRun?: {
                        content?: string;
                        textStyle?: {
                            bold?: boolean;
                            italic?: boolean;
                            underline?: boolean;
                            strikethrough?: boolean;
                        };
                    };
                    horizontalRule?: Record<string, any>;
                }>;
                paragraphStyle?: {
                    namedStyleType?: 'TITLE' | 'SUBTITLE' | 'HEADING_1' | 'HEADING_2' | 'HEADING_3' | 'NORMAL_TEXT' | string;
                    alignment?: 'START' | 'CENTER' | 'END' | 'JUSTIFIED';
                };
            };
        }>;
    };
}
export declare class GoogleDocsImporter {
    private normalizer;
    constructor();
    /**
     * Imports a Google Docs API documents.get JSON object and converts it to a BookProject.
     */
    importFromApiJson(doc: GoogleDocsDocument, defaultAuthor?: string): BookProject;
    /**
     * Imports exported Google Docs HTML (from Drive files.export).
     */
    importFromExportHtml(html: string, title?: string, author?: string): BookProject;
    private renderParagraphElements;
    private categorizeSection;
}
//# sourceMappingURL=gdocs-importer.d.ts.map