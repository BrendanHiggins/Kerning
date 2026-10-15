/**
 * FolioForge - Puppeteer Headless PDF Printer
 *
 * Takes an HTML preview file rendered by PagedMediaHtmlGenerator, loads it in
 * headless Chromium with Paged.js, waits for pagedjs:rendered events, and prints
 * an exact-dimension press-ready PDF with print CSS page sizing.
 */
export interface PuppeteerPdfOptions {
    htmlFilePath: string;
    outputPdfPath: string;
    timeoutMs?: number;
    preferCSSPageSize?: boolean;
}
/**
 * Node script wrapper for Puppeteer PDF printing.
 * Can be executed via node or called programmatically if puppeteer is installed.
 */
export declare function renderPdfWithPuppeteer(options: PuppeteerPdfOptions): Promise<string>;
//# sourceMappingURL=puppeteer-runner.d.ts.map