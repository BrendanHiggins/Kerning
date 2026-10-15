/**
 * FolioForge - Desktop Engine Bridge & IPC Service
 *
 * Provides core desktop operations for the Electron and Bun runtime environments:
 * - Project serialization & validation
 * - Native EPUB compilation & filesystem export
 * - CSS Paged Media HTML generation & PDF export
 * - Markdown manuscript ingestion
 * - Sample project retrieval
 */
import { BookProject, CustomFontDefinition } from '../types/book.js';
export interface ExportResult {
    success: boolean;
    filePath: string;
    sizeBytes: number;
    warnings?: string[];
    error?: string;
}
export declare class DesktopBridge {
    private epubBuilder;
    private pagedMediaGenerator;
    private markdownParser;
    private rootDir;
    constructor(rootDir?: string);
    /**
     * Generates a safe slug from a book title
     */
    slugify(title: string): string;
    /**
     * Loads the bundled sample project JSON
     */
    loadSampleProject(): BookProject;
    /**
     * Validates and saves a BookProject JSON to disk
     */
    saveProject(project: BookProject, targetPath: string): {
        success: boolean;
        filePath: string;
        error?: string;
    };
    /**
     * Imports a custom font file and saves it in a fonts/ folder alongside the project.
     */
    importCustomFont(fontSourcePath: string, projectFilePath?: string): {
        success: boolean;
        font?: CustomFontDefinition;
        error?: string;
    };
    /**
     * Reads and parses a BookProject JSON or Markdown manuscript from disk
     */
    loadProjectFromFile(filePath: string): {
        success: boolean;
        project?: BookProject;
        missingFonts?: string[];
        error?: string;
    };
    /**
     * Exports the project directly to an EPUB 3 package file
     */
    exportEpub(project: BookProject, outputPath?: string): ExportResult;
    /**
     * Generates CSS Paged Media HTML ready for browser preview or PDF printing
     */
    generatePrintHtml(project: BookProject): string;
    /**
     * Ingests raw markdown content into a structured BookProject
     */
    importMarkdown(markdownContent: string, defaultMetadata?: Partial<BookProject['metadata']>): BookProject;
}
//# sourceMappingURL=desktop-bridge.d.ts.map