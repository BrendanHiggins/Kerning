/**
 * FolioForge - Semantic Document Cleaner & Normalizer
 *
 * Takes messy HTML from Google Docs API, Word DOCX conversions, or web pastes,
 * strips proprietary style spans, and produces clean, semantic book XHTML.
 */
export interface NormalizationOptions {
    preserveItalics?: boolean;
    preserveBold?: boolean;
    normalizeQuotes?: boolean;
    detectSceneBreaks?: boolean;
    stripEmptyParagraphs?: boolean;
}
export declare class SemanticNormalizer {
    private options;
    constructor(options?: NormalizationOptions);
    /**
     * Normalizes raw HTML input into semantic book markup.
     */
    normalize(rawHtml: string): string;
    /**
     * Translates style-based formatting (style="font-style:italic") into <em>, <strong>, etc.
     * Strips out font-family, font-size, line-height, color, margins from messy Word/Google Docs spans.
     */
    private cleanSpansAndAttributes;
    /**
     * Cleans text inside headings and inline blocks
     */
    private cleanInlineElements;
    /**
     * Normalizes standard paragraphs and cleans up loose text nodes.
     * Avoids wrapping HTML tags or closing block tags in <p>.
     */
    private normalizeParagraphs;
    /**
     * Transforms straight typewriter quotes into proper typographic curly quotes and em-dashes.
     * Safely tokenizes HTML so tag attributes (e.g. class="scene-break") are NEVER corrupted.
     */
    private applySmartPunctuation;
    /**
     * Ensures void elements like <hr>, <br>, <img> are self-closing for XHTML 5
     */
    private ensureSelfClosingTags;
}
//# sourceMappingURL=semantic-normalizer.d.ts.map