/**
 * FolioForge - CSS Paged Media HTML Preview & Print Generator
 *
 * Assembles a complete standalone HTML document integrating the CSS Paged Media
 * stylesheet and the Paged.js polyfill for real-time visual pagination, facing-pages preview,
 * and high-fidelity PDF printing via browser or headless Chromium.
 */
import { BookProject } from '../../types/book.js';
export interface PagedMediaHtmlOptions {
    includePagedJsScript?: boolean;
    pagedJsSourceUrl?: string;
    enablePreviewToolbar?: boolean;
}
export declare class PagedMediaHtmlGenerator {
    private pagedMediaCompiler;
    constructor();
    /**
     * Generates a complete standalone HTML document ready for Paged.js pagination and printing.
     */
    generate(project: BookProject, options?: PagedMediaHtmlOptions): string;
    private generateSectionsHtml;
    private wrapLeadInWords;
    private renderSectionHeader;
    private renderTableOfContents;
    private escapeHtml;
}
//# sourceMappingURL=paged-media-html.d.ts.map