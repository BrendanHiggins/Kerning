/**
 * FolioForge - EPUB 3 Builder & Compiler
 *
 * Compiles a BookProject into a validated EPUB 3 package:
 * - Uncompressed mimetype entry at offset 0
 * - META-INF/container.xml
 * - OEBPS/content.opf (Dublin Core metadata, Amazon KDP / E-Reader cover metadata, manifest, spine)
 * - OEBPS/toc.xhtml (EPUB 3 Navigation Document & Landmarks)
 * - OEBPS/toc.ncx (EPUB 2 / E-Reader NCX backward compatibility)
 * - OEBPS/styles.css (Responsive typographic styling)
 * - OEBPS/sections/*.xhtml (Strict XHTML 5 documents)
 */
import { BookProject } from '../../types/book.js';
export interface EpubBuildResult {
    filename: string;
    buffer: Uint8Array;
    fileEntries: Record<string, string | Uint8Array>;
    warnings: string[];
}
export declare class EpubBuilder {
    private themeEngine;
    constructor();
    /**
     * Compiles the BookProject into a complete EPUB 3 binary archive.
     */
    build(project: BookProject): EpubBuildResult;
    private generateContainerXml;
    private generateOpf;
    private generateNavXhtml;
    private generateNcx;
    private generateSectionXhtml;
    private wrapLeadInWords;
    private generateSectionHeader;
    private resolveEpubType;
    private generateEpubStyles;
    private escapeXml;
}
//# sourceMappingURL=epub-builder.d.ts.map