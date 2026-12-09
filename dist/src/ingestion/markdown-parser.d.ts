/**
 * FolioForge - Markdown Parser & Chapter Segmenter
 *
 * Ingests Markdown files, parses YAML metadata headers, segments chapters,
 * detects front/back matter zones, and outputs structured BookProject sections.
 */
import { BookProject, SectionSubType } from '../types/book.js';
export interface ParseMarkdownOptions {
    defaultAuthor?: string;
    defaultTitle?: string;
}
export declare class MarkdownParser {
    private normalizer;
    constructor();
    /**
     * Parses long-form markdown into a complete BookProject structure.
     */
    parse(markdown: string, options?: ParseMarkdownOptions): BookProject;
    /**
     * Parses long-form markdown into a complete BookProject structure.
     */
    parseToProject(markdown: string, options?: ParseMarkdownOptions): BookProject;
    /**
     * Extracts optional YAML frontmatter header (---\n...---\n)
     */
    private extractFrontMatterYaml;
    /**
     * Segments text into sections based on H1 (# Heading) or specific section dividers.
     */
    private segmentSections;
    /**
     * Categorizes a section into frontmatter, body, or backmatter based on title heuristics.
     */
    private categorizeSection;
    /**
     * Converts markdown text into clean semantic HTML without heavy external libraries.
     */
    markdownToSemanticHtml(md: string, subType?: SectionSubType, sectionKey?: string): string;
    private tryParseMarkdownTable;
    private renderMarkdownImage;
    private renderChapterHeaderArt;
    /**
     * Formats inline markdown: bold, italic, code, quotes, custom bracket tags, and visible trailing backslash line breaks.
     */
    private inlineMarkdown;
}
//# sourceMappingURL=markdown-parser.d.ts.map