/**
 * FolioForge - EPUB 3 Builder & Compiler
 *
 * Compiles a BookProject into a validated EPUB 3 package:
 * - Uncompressed mimetype entry at offset 0 (DEFLATE on all other compressibles)
 * - META-INF/container.xml
 * - OEBPS/cover.xhtml + OEBPS/images/* (extracted & SVG-wrapped full-bleed cover/title art)
 * - OEBPS/fonts/* (embedded @font-face packages)
 * - OEBPS/content.opf (Dublin Core metadata, Amazon KDP / E-Reader cover metadata, manifest, spine, guide)
 * - OEBPS/toc.xhtml (EPUB 3 clickable hierarchical Navigation Document & Landmarks, optionally in spine)
 * - OEBPS/toc.ncx (EPUB 2 / E-Reader hierarchical NCX backward compatibility)
 * - OEBPS/styles.css (Static, Dark-Mode-safe e-reader CSS)
 * - OEBPS/sections/*.xhtml (Strict XML-valid XHTML 5 documents)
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
    private generateCoverXhtml;
    private generateOpf;
    private buildTocTree;
    private isPartSection;
    private isBackmatterSection;
    private generateNavXhtml;
    private generateNcx;
    private generateSectionXhtml;
    private wrapLeadInWords;
    private generateSectionHeader;
    private resolveEpubType;
    private generateEpubStyles;
    private rewriteImagesInHtml;
    private resolveImageBytes;
    private decodeImageDataUrl;
    private decodeFontDataUrl;
    private base64ToBytes;
    private quickBytesDigest;
    private getImageDimensions;
    /**
     * Ensures HTML content is strictly well-formed XHTML/XML:
     * - Converts HTML named entities (e.g. &ldquo;, &nbsp;) to numeric XML entities
     * - Escapes any stray unescaped '&'
     * - Self-closes void HTML tags (<br>, <hr>, <img>)
     */
    sanitizeHtmlForXhtml(html: string): string;
    private toFileAsAuthor;
    private toFileAsTitle;
    private escapeXml;
}
//# sourceMappingURL=epub-builder.d.ts.map