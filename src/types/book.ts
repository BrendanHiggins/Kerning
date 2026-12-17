/**
 * FolioForge - Core Document Model & TypeScript Definitions
 * 
 * Standardized data schemas for long-form book publication,
 * covering metadata, micro-typographic styling themes, and section models.
 */

export type TrimPreset =
  | 'us_trade_6x9'
  | 'trade_5.5x8.5'
  | 'trade_5.25x8'
  | 'digest_5x8'
  | 'mass_market_4.25x6.87'
  | 'a5'
  | 'royal_6.14x9.21'
  | 'custom';

export type SectionType = 'frontmatter' | 'body' | 'backmatter';

export type SectionSubType =
  // Front Matter
  | 'half_title'
  | 'title_page'
  | 'copyright'
  | 'dedication'
  | 'epigraph'
  | 'table_of_contents'
  | 'foreword'
  | 'preface'
  | 'prologue'
  // Body Matter
  | 'part_banner'
  | 'chapter'
  | 'subchapter'
  | 'epilogue'
  // Back Matter
  | 'acknowledgments'
  | 'about_author'
  | 'afterword'
  | 'appendix'
  | 'glossary'
  | 'colophon';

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
  publicationDate?: string; // YYYY-MM-DD
  edition?: string;
  language: string; // BCP 47 language code (e.g. 'en-US')
  isbn13Print?: string;
  isbn13Ebook?: string;
  asin?: string;
  rights?: string; // e.g., "Copyright © 2026 Jane Doe. All rights reserved."
  description?: string; // Synopsis / book description
  genres?: string[];
  keywords?: string[];
  coverImage?: string; // Data URL or relative image file path
  downscaleCoverOnExport?: boolean; // Downscale eBook cover to max 1600x2560 JPEG on EPUB export
}

export interface TrimDimensions {
  preset: TrimPreset;
  width: string;  // e.g. "5.5in" or "139.7mm"
  height: string; // e.g. "8.5in" or "215.9mm"
  bleed?: string; // e.g. "0.125in" or "3.175mm"
  bleedEnabled?: boolean; // Explicit opt-in for KDP 0.125" full-bleed PDF export (default false)
}

export interface MarginSettings {
  inner: string;  // Gutter margin (spine-side, e.g. "0.85in")
  outer: string;  // Edge margin (face-side, e.g. "0.55in")
  top: string;    // Top margin including header zone (e.g. "0.75in")
  bottom: string; // Bottom margin including footer zone (e.g. "0.75in")
}

export interface CustomFontDefinition {
  name: string;        // Font family name, e.g. "Orbitron"
  role?: 'body' | 'heading' | 'inset' | 'all';
  path?: string;       // Relative path alongside project, e.g. "fonts/orbitron.woff2"
  dataUrl?: string;    // Base64 data URL for standalone web preview
  format?: 'woff2' | 'woff' | 'truetype' | 'opentype';
  weight?: string | number;
  style?: string;
}

export interface TypographyTheme {
  bodyFont: string;       // e.g. 'Merriweather, Georgia, serif'
  headingFont: string;    // e.g. 'Cinzel, "Playfair Display", serif'
  insetFont?: string;     // Secondary font for insets, computer readouts, blockquotes e.g. 'Courier Prime, monospace'
  decorativeFont?: string;// e.g. 'Baskerville, serif'
  baseFontSize: string;   // e.g. '10.5pt'
  headingFontSize?: string; // e.g. '18pt'
  insetFontSize?: string;   // e.g. '9.5pt'
  baseLineHeight: number; // e.g. 1.45
  letterSpacing?: string; // e.g. '0em', '-0.01em', '0.01em' (body prose tracking)
  textIndent: string;     // First line indent e.g. '1.5em'
  paragraphSpacing?: string; // e.g. '0em' or '0.7em'
  paragraphStyle?: 'indented' | 'block';
  chapterTopDrop?: string;   // e.g. '0.5in'
  chapterTitleAlign?: 'center' | 'left' | 'right';
  chapterTitleUnderline?: boolean;
  justifyText: boolean;   // true for classic trade book justification
  hyphenation: boolean;   // true for automatic hyphenation
  oldstyleFigures?: boolean; // true for proportional oldstyle numerals in running prose
  orphans: number;        // default: 2
  widows: number;         // default: 2
  customFonts?: CustomFontDefinition[];
}

export interface DropCapSettings {
  enabled: boolean;
  style?: 'classic' | 'inline_bold' | 'smallcaps_3' | 'smallcaps_5' | 'smallcaps_bold_3' | 'smallcaps_bold_5' | 'none'; // Chapter opening style
  lines: number;          // Typically 2 to 4 lines high
  font?: string;          // Drop cap font family override
  color?: string;         // Drop cap font color (e.g., "#333333" or accent)
  paddingRight?: string;  // Space between drop cap and adjacent text
}

export interface SceneBreakSettings {
  type: 'symbol' | 'image' | 'space';
  symbol?: string;        // e.g., "* * *", "✦ ✦ ✦", "❖ ❖ ❖"
  glyph?: string;         // Single icon/glyph: "*", "—", "-", "~", ".", "✦", "⁂", "X", "❖", "blank"
  count?: number;         // Repetition count (1 to 12)
  imageUrl?: string;      // Optional SVG / PNG ornament URL
  verticalSpace?: string; // Space above and below break, e.g. "1.5em"
}

export interface RunningHeadersSettings {
  enabled: boolean;
  rectoContent: 'chapter_title' | 'book_title' | 'author_name' | 'custom' | 'none';
  rectoCustomText?: string;
  versoContent: 'book_title' | 'author_name' | 'chapter_title' | 'custom' | 'none';
  versoCustomText?: string;
  showRule: boolean;      // Subtle horizontal rule under header
  ruleAbove?: boolean;    // Subtle horizontal rule below running header
  rulePosition?: 'above' | 'below' | 'both' | 'none';
  font?: string;
  fontSize?: string;      // e.g. '8.5pt'
  letterSpacing?: string; // e.g. '0.12em' (uppercase small caps style)
}

export interface PageNumberSettings {
  position: 'header_outer' | 'footer_center' | 'footer_outer' | 'header_top_right';
  frontmatterFormat: 'roman' | 'arabic' | 'none'; // Roman numerals (i, ii, iii)
  bodyFormat: 'arabic';                          // Arabic numerals (1, 2, 3)
  startOnFirstChapter: boolean;                  // Reset to page 1 at chapter 1
  suppressOnFirstPageOfSection: boolean;         // Hide on chapter title pages
  showRule?: boolean;                            // Subtle horizontal rule above page number in footer
  forcePartRecto?: boolean;                      // Force Part/Book dividers onto right page (recto) + blank verso behind
  forceChapterRecto?: boolean;                   // Force chapters onto right page (recto)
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
  id: string;                      // Unique ID (e.g., "sec-ch-01")
  type: SectionType;               // 'frontmatter' | 'body' | 'backmatter'
  subType: SectionSubType;         // Specific semantic role
  title: string;                   // Display title
  subtitle?: string;               // Optional chapter subtitle / epigraph
  headerArt?: string;              // Optional HTML/image rendered above chapter title in top margin
  slug?: string;                   // URL / filename safe identifier
  number?: number;                 // Numeric index for chapters (e.g. 1)
  htmlContent: string;             // Clean semantic HTML
  markdownContent?: string;        // Raw source markdown if available
  pageBreakBefore?: PageBreakRule; // Print break behavior (default: 'right' for body chapters)
  dropCap?: boolean;               // Enable drop cap for this section's opening paragraph
  showInToc?: boolean;             // Whether to display in Table of Contents
  showTitleInPrint?: boolean;      // Whether to render the section title on the page
  suppressRunningHeaders?: boolean;// Suppress running headers & footers for this section
  excludeFromToc?: boolean;        // Explicitly exclude section from Table of Contents
  startArabicNumbering?: boolean;  // Restart Arabic page numbering (Page 1) on this section
  _subTypeOverridden?: boolean;    // Internal flag tracking user-customized subType
}

export interface ManuscriptReference {
  path: string;                    // Path relative to the .kerning file (portable)
  absolutePath?: string;           // Last known absolute path (fallback when project moves)
}

export interface BookProject {
  id: string;                      // Unique project ID
  schemaVersion: '1.0.0';
  createdAt: string;               // ISO 8601
  updatedAt: string;               // ISO 8601
  metadata: BookMetadata;
  theme: BookTheme;
  sections: BookSection[];
  manuscript?: ManuscriptReference; // External Markdown manuscript linked to this project
  autoSaveDisabled?: boolean;       // Per-project opt-out for 60s automatic background saving
  sectionOverrides?: Record<string, Record<string, any>>; // Compact per-section overrides for slim projects
  assets?: Record<string, string>;  // Embedded image assets keyed by filename
}
