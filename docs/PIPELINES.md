# FolioForge — Publishing Pipelines Specification

This document details the mechanics and compilation stages for both the **EPUB 3 Digital Pipeline** and the **Print-Ready PDF Pipeline** (via CSS Paged Media and Paged.js).

---

## 1. EPUB 3 Digital Publishing Pipeline

EPUB 3 is an open specification managed by W3C (formerly IDPF). A valid EPUB 3 package is a specialized ZIP container with strict internal constraints:

```
[Book.epub ZIP Archive]
│
├── mimetype                     <-- MUST be 1st entry, UNCOMPRESSED, no extra headers
├── META-INF/
│   └── container.xml            <-- Root file pointer to content.opf
└── OEBPS/
    ├── content.opf              <-- Package manifest, metadata, spine order
    ├── toc.xhtml                <-- EPUB 3 Navigation Document (nav epub:type="toc")
    ├── toc.ncx                  <-- EPUB 2 NCX Fallback (for older e-readers)
    ├── styles.css               <-- Base typography & e-reader stylesheets
    └── sections/
        ├── section_01_*.xhtml   <-- Strict XHTML 5 semantic chapter files
        └── ...
```

### 1.1 Strict Invariant Verification
1. **The `mimetype` invariant:**
   - Must be the first file in the ZIP archive.
   - Must be stored with zero compression (`method 0 - STORED`).
   - Must not contain any extra fields in its ZIP Local File Header.
   - Its exact byte contents must be: `application/epub+zip` (20 bytes).
2. **Navigation Documents:**
   - EPUB 3 requires `toc.xhtml` with `<nav epub:type="toc">`.
   - To support older e-ink readers and legacy e-reader EPUB-to-MOBI ingestion, `toc.ncx` is compiled and referenced in `<spine toc="ncx">`.
3. **Semantic XHTML5:**
   - All section documents must be well-formed XML (`application/xhtml+xml`).
   - Proper namespace declarations: `xmlns="http://www.w3.org/1999/xhtml"` and `xmlns:epub="http://www.idpf.org/2007/ops"`.
   - Structural epub types: `epub:type="titlepage"`, `epub:type="copyright-page"`, `epub:type="chapter"`, etc.

---

## 2. Print-Ready PDF Pipeline (CSS Paged Media)

Standard web layout engines do not understand physical book pages, trim sizes, gutters, or facing spreads. FolioForge bridges this using the **W3C CSS Paged Media Module Level 3** and the **Paged.js polyfill**.

### 2.1 CSS Paged Media Features Implemented

#### 1. Page Geometry & Trim
```css
@page {
  size: 5.5in 8.5in;
  marks: crop;
  bleed: 0.125in;
  margin-top: 0.75in;
  margin-bottom: 0.75in;
}
```

#### 2. Facing Pages & Binding Gutter
In printed books, the inner margin (gutter) must be wider than the outer margin to account for page binding curvature.
- On **Verso (left)** pages, the gutter is on the **right**:
  ```css
  @page :left {
    margin-left: 0.55in;  /* Outer edge */
    margin-right: 0.85in; /* Inner gutter */
  }
  ```
- On **Recto (right)** pages, the gutter is on the **left**:
  ```css
  @page :right {
    margin-left: 0.85in;  /* Inner gutter */
    margin-right: 0.55in; /* Outer edge */
  }
  ```

#### 3. Running Headers via CSS `string-set`
Chapter headings dynamically feed into the top margin boxes without hardcoding:
```css
h1.chapter-title {
  string-set: chapter-title content();
}

@page :right {
  @top-center {
    content: string(chapter-title);
    text-transform: uppercase;
    font-size: 8.5pt;
  }
}
```

#### 4. Recto Chapter Openings (`break-before: right`)
Trade paperbacks conventionally begin major chapters on a right-hand (recto) page:
```css
section.section-break-right {
  break-before: right;
  page-break-before: right;
}
```
If the previous chapter ends on a right page, the layout engine automatically inserts a blank verso page.

#### 5. Page Numbering & Suppression
First pages of chapters suppress running headers and footer numbers:
```css
@page chapter-page:first {
  @top-center { content: none; }
  @bottom-center { content: none; }
}
```

### 2.2 Compilation Targets
1. **Interactive Canvas Preview:**
   - Rendered directly inside Chromium / WebKit using `Paged.js`.
   - Allows live parameter adjustment (margins, trim sizes, fonts).
2. **Deterministic PDF Export:**
   - Headless Chromium / Puppeteer runs:
     ```javascript
     await page.pdf({
       path: 'output.pdf',
       preferCSSPageSize: true,
       printBackground: true
     });
     ```
