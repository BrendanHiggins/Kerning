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
        manuscript?: {
            path: string;
            absolutePath?: string;
        };
        error?: string;
    };
    /**
     * Reads a Markdown manuscript from disk.
     */
    readMarkdownFile(filePath: string): {
        success: boolean;
        filePath: string;
        content?: string;
        error?: string;
    };
    /**
     * Points a project at a relocated Markdown manuscript and loads its content.
     */
    relinkManuscript(project: BookProject, newManuscriptPath: string, projectFilePath?: string): {
        success: boolean;
        project: BookProject;
        error?: string;
    };
    /**
     * Relocates a missing custom font: copies the chosen file into the project's
     * fonts/ folder (at the font's recorded relative path) and reloads its data.
     */
    relinkFont(project: BookProject, fontName: string, newFontPath: string, projectFilePath?: string): {
        success: boolean;
        project: BookProject;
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
     * Imports a cover image (.jpg, .jpeg, .png, .webp), copies it into images/ next to the project (if known),
     * and returns its relative path and base64 dataUrl.
     */
    importCoverImage(imageSourcePath: string, projectFilePath?: string): {
        success: boolean;
        path?: string;
        dataUrl?: string;
        fileName?: string;
        error?: string;
    };
    /**
     * Reads and parses a BookProject JSON or Markdown manuscript from disk
     */
    loadProjectFromFile(filePath: string): {
        success: boolean;
        project?: BookProject;
        missingFonts?: string[];
        missingFontDetails?: {
            name: string;
            path?: string;
        }[];
        missingManuscript?: {
            path: string;
            absolutePath?: string;
        };
        error?: string;
    };
    /**
     * Exports the project directly to an EPUB 3 package file
     */
    exportEpub(project: BookProject, outputPath?: string, projectFilePath?: string): ExportResult;
    /**
     * Generates CSS Paged Media HTML ready for browser preview or PDF printing
     */
    generatePrintHtml(project: BookProject): string;
    /**
     * Ingests raw markdown content into a structured BookProject
     */
    importMarkdown(markdownContent: string, defaultMetadata?: Partial<BookProject['metadata']>): BookProject;
    /**
     * Resolves an asset file from disk given an asset name and an optional context path.
     * Tolerates spaces vs underscores, URL-encoding, and case-insensitivity.
     */
    resolveAsset(assetName: string, contextFilePath?: string): {
        success: boolean;
        filePath?: string;
        dataUrl?: string;
        error?: string;
    };
    private buildAssetResponse;
    /**
     * Auto-discovers and populates dataUrls for local image assets referenced via asset://
     */
    enrichProjectAssets(project: BookProject, projectDir?: string, manuscriptDir?: string): void;
}
//# sourceMappingURL=desktop-bridge.d.ts.map