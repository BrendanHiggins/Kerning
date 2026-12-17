/**
 * FolioForge - Core Document Model & TypeScript Definitions
 *
 * Standardized data schemas for long-form book publication,
 * covering metadata, micro-typographic styling themes, and section models.
 */
export type TrimPreset = 'us_trade_6x9' | 'trade_5.5x8.5' | 'trade_5.25x8' | 'digest_5x8' | 'mass_market_4.25x6.87' | 'a5' | 'royal_6.14x9.21' | 'custom';
export type SectionType = 'frontmatter' | 'body' | 'backmatter';
export type SectionSubType = 'half_title' | 'title_page' | 'copyright' | 'dedication' | 'epigraph' | 'table_of_contents' | 'foreword' | 'preface' | 'prologue' | 'part_banner' | 'chapter' | 'subchapter' | 'epilogue' | 'acknowledgments' | 'about_author' | 'afterword' | 'appendix' | 'glossary' | 'colophon';
export type PageBreakRule = 'auto' | 'always' | 'right' | 'left';
export interface Contributor {
    name: string;
    role: 'author' | 'editor' | 'translator' | 'illustrator' | 'cover_designer' | 'typesetter';
    bio?: string;
    email?: string;
    website?: string;
}
export interface BookMetadata {
    title: string;
    subtitle?: string;
    series?: {
        name: string;
        volume?: number | string;
    };
    authors: string[];
    contributors?: Contributor[];
    publisher?: string;
    publisherUrl?: string;
    publicationDate?: string;
    edition?: string;
    language: string;
    isbn13Print?: string;
    isbn13Ebook?: string;
    asin?: string;
    rights?: string;
    description?: string;
    genres?: string[];
    keywords?: string[];
    coverImage?: string;
    downscaleCoverOnExport?: boolean;
}
export interface TrimDimensions {
    preset: TrimPreset;
    width: string;
    height: string;
    bleed?: string;
    bleedEnabled?: boolean;
}
export interface MarginSettings {
    inner: string;
    outer: string;
    top: string;
    bottom: string;
}
export interface CustomFontDefinition {
    name: string;
    role?: 'body' | 'heading' | 'inset' | 'all';
    path?: string;
    dataUrl?: string;
    format?: 'woff2' | 'woff' | 'truetype' | 'opentype';
    weight?: string | number;
    style?: string;
}
export interface TypographyTheme {
    bodyFont: string;
    headingFont: string;
    insetFont?: string;
    decorativeFont?: string;
    baseFontSize: string;
    headingFontSize?: string;
    insetFontSize?: string;
    baseLineHeight: number;
    letterSpacing?: string;
    textIndent: string;
    paragraphSpacing?: string;
    paragraphStyle?: 'indented' | 'block';
    chapterTopDrop?: string;
    chapterTitleAlign?: 'center' | 'left' | 'right';
    chapterTitleUnderline?: boolean;
    justifyText: boolean;
    hyphenation: boolean;
    oldstyleFigures?: boolean;
    orphans: number;
    widows: number;
    customFonts?: CustomFontDefinition[];
}
export interface DropCapSettings {
    enabled: boolean;
    style?: 'classic' | 'inline_bold' | 'smallcaps_3' | 'smallcaps_5' | 'smallcaps_bold_3' | 'smallcaps_bold_5' | 'none';
    lines: number;
    font?: string;
    color?: string;
    paddingRight?: string;
}
export interface SceneBreakSettings {
    type: 'symbol' | 'image' | 'space';
    symbol?: string;
    glyph?: string;
    count?: number;
    imageUrl?: string;
    verticalSpace?: string;
}
export interface RunningHeadersSettings {
    enabled: boolean;
    rectoContent: 'chapter_title' | 'book_title' | 'author_name' | 'custom' | 'none';
    rectoCustomText?: string;
    versoContent: 'book_title' | 'author_name' | 'chapter_title' | 'custom' | 'none';
    versoCustomText?: string;
    showRule: boolean;
    ruleAbove?: boolean;
    rulePosition?: 'above' | 'below' | 'both' | 'none';
    font?: string;
    fontSize?: string;
    letterSpacing?: string;
}
export interface PageNumberSettings {
    position: 'header_outer' | 'footer_center' | 'footer_outer' | 'header_top_right';
    frontmatterFormat: 'roman' | 'arabic' | 'none';
    bodyFormat: 'arabic';
    startOnFirstChapter: boolean;
    suppressOnFirstPageOfSection: boolean;
    showRule?: boolean;
    forcePartRecto?: boolean;
    forceChapterRecto?: boolean;
}
export interface TocSettings {
    enabled: boolean;
    includePartBreakers: boolean;
    omitInPdf?: boolean;
    title?: string;
}
export interface BookTheme {
    name: string;
    trim: TrimDimensions;
    margins: MarginSettings;
    typography: TypographyTheme;
    dropCaps: DropCapSettings;
    sceneBreak: SceneBreakSettings;
    runningHeaders: RunningHeadersSettings;
    pageNumbers: PageNumberSettings;
    toc?: TocSettings;
    customCss?: string;
}
export interface BookSection {
    id: string;
    type: SectionType;
    subType: SectionSubType;
    title: string;
    subtitle?: string;
    headerArt?: string;
    slug?: string;
    number?: number;
    htmlContent: string;
    markdownContent?: string;
    pageBreakBefore?: PageBreakRule;
    dropCap?: boolean;
    showInToc?: boolean;
    showTitleInPrint?: boolean;
    suppressRunningHeaders?: boolean;
    excludeFromToc?: boolean;
    startArabicNumbering?: boolean;
    _subTypeOverridden?: boolean;
}
export interface ManuscriptReference {
    path: string;
    absolutePath?: string;
}
export interface BookProject {
    id: string;
    schemaVersion: '1.0.0';
    createdAt: string;
    updatedAt: string;
    metadata: BookMetadata;
    theme: BookTheme;
    sections: BookSection[];
    manuscript?: ManuscriptReference;
    autoSaveDisabled?: boolean;
    sectionOverrides?: Record<string, Record<string, any>>;
    assets?: Record<string, string>;
}
//# sourceMappingURL=book.d.ts.map