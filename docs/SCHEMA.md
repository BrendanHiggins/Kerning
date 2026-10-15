# FolioForge — Document Schema Specification

This document details the standardized JSON document model (`BookProject`) used by FolioForge to represent books, their sections, micro-typography, and output constraints.

---

## 1. Top-Level Entity: `BookProject`

A `BookProject` document is a single, self-contained JSON manifest representing the book in its entirety.

```json
{
  "id": "book-template-001",
  "schemaVersion": "1.0.0",
  "createdAt": "2026-10-11T20:00:00Z",
  "updatedAt": "2026-10-11T22:00:00Z",
  "metadata": { ... },
  "theme": { ... },
  "sections": [ ... ]
}
```

---

## 2. Metadata: `BookMetadata`

Complies with EPUB 3 Package Document and Dublin Core (ISO 15836) specifications.

| Field | Type | Description |
| :--- | :--- | :--- |
| `title` | `string` | **Required.** Primary title of the book. |
| `subtitle` | `string` | Optional subtitle. |
| `series` | `object` | Optional object containing `name` and `volume` index. |
| `authors` | `string[]` | **Required.** List of primary author names. |
| `contributors` | `Contributor[]`| Optional contributors (`editor`, `translator`, `illustrator`, `typesetter`). |
| `publisher` | `string` | Publishing imprint or entity name. |
| `publicationDate`| `string` | ISO 8601 date (YYYY-MM-DD). |
| `language` | `string` | **Required.** BCP 47 language code (e.g., `en-US`, `fr-FR`). |
| `isbn13Print` | `string` | Print-edition ISBN-13 (for paperbacks/hardcovers). |
| `isbn13Ebook` | `string` | Digital-edition eISBN-13 (for EPUB/MOBI). |
| `rights` | `string` | Copyright reservation and legal notice. |
| `description` | `string` | Book jacket blurb / synopsis. |
| `coverImage` | `string` | Path or URI to high-resolution cover artwork. |

---

## 3. Styling Engine: `BookTheme`

Governs page geometry, trim dimensions, micro-typography, and book aesthetics.

### 3.1 Trim Dimensions (`trim`)
- `preset`: `digest_5x8` | `trade_5.5x8.5` | `us_trade_6x9` | `mass_market_4.25x6.87` | `a5` | `royal_6.14x9.21` | `custom`
- `width`: CSS dimension string (e.g., `"5.5in"` or `"139.7mm"`).
- `height`: CSS dimension string (e.g., `"8.5in"` or `"215.9mm"`).
- `bleed`: Print bleed allowance, defaults to `"0.125in"` (3.175mm).

### 3.2 Margins (`margins`)
Books use asymmetrical facing margins rather than symmetric desktop margins:
- `inner`: Gutter margin at the spine binding fold (`0.75in` - `0.90in`).
- `outer`: Face edge margin (`0.50in` - `0.65in`).
- `top`: Top margin accommodating running heads (`0.70in` - `0.85in`).
- `bottom`: Bottom margin accommodating page counters (`0.70in` - `0.85in`).

### 3.3 Typography (`typography`)
- `bodyFont`: Fallback font stack for prose (e.g., `'Merriweather', 'Garamond', 'Georgia', serif`).
- `headingFont`: Font stack for chapter titles (e.g., `'Cinzel', 'Playfair Display', serif`).
- `baseFontSize`: Print body font size (typically `10pt` - `11.5pt`).
- `baseLineHeight`: Leading multiplier (typically `1.35` - `1.55`).
- `textIndent`: First-line paragraph indent (typically `1.2em` - `1.5em`).
- `justifyText`: Boolean (defaults to `true` for book publishing).
- `hyphenation`: Boolean (defaults to `true` to avoid typographic rivers).
- `orphans` & `widows`: Minimum lines anchored at page bottom/top (standard: `2`).

### 3.4 Micro-Typographic Controls
- `dropCaps`: Lines high (2-4), font override, color accent.
- `sceneBreak`: Fleuron/symbol (`❦`, `* * *`, `✦ ✦ ✦`), image URL, or vertical spacing.
- `runningHeaders`: Recto/verso alternating strings, title mapping, subtle border rules.
- `pageNumbers`: Position (`footer_center`, `header_outer`), numeral formats (`roman` for frontmatter, `arabic` for body).

---

## 4. Book Sections: `BookSection`

A book is segmented into sequential nodes belonging to three macro zones:

### 4.1 Zone Classification
1. `frontmatter`: Preliminary pages. Usually unnumbered or numbered with lower-case Roman numerals (`i`, `ii`, `iii`).
   - `half_title`, `title_page`, `copyright`, `dedication`, `epigraph`, `table_of_contents`, `foreword`, `preface`, `prologue`.
2. `body`: Core narrative divisions.
   - `part_banner`, `chapter`, `subchapter`, `epilogue`.
3. `backmatter`: Supplementary and biographical materials.
   - `acknowledgments`, `about_author`, `afterword`, `appendix`, `glossary`, `colophon`.

### 4.2 Section Properties
- `id`: Unique identifier string.
- `title`: Section display title.
- `slug`: URL / filename safe identifier.
- `number`: Numeric counter for chapters.
- `htmlContent`: Clean, normalized XHTML markup.
- `pageBreakBefore`: Print page break directive:
  - `right`: Opens on a recto (right) page, inserting a blank verso page if needed.
  - `always`: Standard page break before the section.
  - `auto`: Continuous flow (for short non-fiction sections).
- `dropCap`: Whether the section's first paragraph begins with an initial drop cap.
- `showInToc`: Whether this section is indexed in the Table of Contents.
- `showTitleInPrint`: Whether the section title header is printed on the physical page.
