/**
 * FolioForge - CSS Paged Media Compiler
 *
 * Generates true W3C CSS Paged Media stylesheets for print-ready PDF generation
 * with alternating verso/recto margins (gutters), running headers, and page counters.
 */
import { BookProject } from '../types/book.js';
export declare class CssPagedMediaCompiler {
    private themeEngine;
    constructor();
    /**
     * Compiles the full CSS stylesheet for CSS Paged Media print output (Paged.js / WeasyPrint / Prince).
     */
    compile(project: BookProject): string;
    private generatePagedMediaRules;
    private escapeCssString;
}
//# sourceMappingURL=css-paged-media.d.ts.map