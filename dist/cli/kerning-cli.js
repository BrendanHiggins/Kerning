#!/usr/bin/env node

// cli/kerning-cli.ts
import * as fs from "fs";
import * as path from "path";

// src/schema/validator.ts
var TRIM_PRESETS = {
  us_trade_6x9: { width: "6.0in", height: "9.0in", name: '6.0" × 9.0" (US Trade)' },
  "trade_5.5x8.5": { width: "5.5in", height: "8.5in", name: '5.5" × 8.5" (Digest)' },
  "trade_5.25x8": { width: "5.25in", height: "8.0in", name: '5.25" × 8.0" (Trade Standard)' },
  digest_5x8: { width: "5.0in", height: "8.0in", name: '5.0" × 8.0" (Trade Small)' },
  "mass_market_4.25x6.87": { width: "4.25in", height: "6.87in", name: '4.25" × 6.87" (Mass Market)' },
  a5: { width: "148mm", height: "210mm", name: "A5 Standard (148 × 210 mm)" },
  "royal_6.14x9.21": { width: "156mm", height: "234mm", name: "Royal (156 × 234 mm)" },
  custom: { width: "6.0in", height: "9.0in", name: "Custom Dimensions" }
};
function createDefaultTheme(preset = "us_trade_6x9") {
  const trimData = TRIM_PRESETS[preset] || TRIM_PRESETS["us_trade_6x9"];
  return {
    name: "Classic Elegant",
    trim: {
      preset,
      width: trimData.width,
      height: trimData.height,
      bleed: "0.125in"
    },
    margins: {
      inner: "0.85in",
      outer: "0.55in",
      top: "0.75in",
      bottom: "0.75in"
    },
    typography: {
      bodyFont: '"EB Garamond", "Tinos", "Georgia", serif',
      headingFont: '"Arimo", "Inter", sans-serif',
      insetFont: '"Inconsolata", "Roboto Mono", monospace',
      decorativeFont: '"EB Garamond", serif',
      baseFontSize: "10.5pt",
      headingFontSize: "18pt",
      insetFontSize: "9.5pt",
      baseLineHeight: 1.45,
      textIndent: "1.5em",
      paragraphSpacing: "0em",
      paragraphStyle: "indented",
      chapterTopDrop: "0.5in",
      chapterTitleAlign: "center",
      justifyText: true,
      hyphenation: true,
      orphans: 2,
      widows: 2,
      customFonts: []
    },
    dropCaps: {
      enabled: true,
      style: "classic",
      lines: 3,
      font: '"Cinzel", "Playfair Display", serif',
      color: "#111827",
      paddingRight: "0.12em"
    },
    sceneBreak: {
      type: "symbol",
      symbol: "* * *",
      glyph: "*",
      count: 3,
      verticalSpace: "1.5em"
    },
    runningHeaders: {
      enabled: true,
      rectoContent: "chapter_title",
      versoContent: "book_title",
      showRule: true,
      fontSize: "8.5pt",
      letterSpacing: "0.12em"
    },
    pageNumbers: {
      position: "footer_center",
      frontmatterFormat: "roman",
      bodyFormat: "arabic",
      startOnFirstChapter: true,
      suppressOnFirstPageOfSection: true
    },
    toc: {
      enabled: true,
      includePartBreakers: true,
      title: "Contents"
    }
  };
}
function createDefaultMetadata(title = "Untitled Work", author = "Anonymous") {
  return {
    title,
    authors: [author],
    language: "en-US",
    publicationDate: new Date().toISOString().split("T")[0],
    rights: `Copyright © ${new Date().getFullYear()} ${author}. All rights reserved.`
  };
}
function validateAndNormalizeBookProject(input) {
  const issues = [];
  const id = input.id || `book-${Date.now()}`;
  const schemaVersion = "1.0.0";
  const now = new Date().toISOString();
  const createdAt = input.createdAt || now;
  const updatedAt = now;
  const metaInput = input.metadata || {};
  if (!metaInput.title || metaInput.title.trim() === "") {
    issues.push({ field: "metadata.title", message: "Book title is required", severity: "error" });
  }
  if (!metaInput.authors || metaInput.authors.length === 0) {
    issues.push({ field: "metadata.authors", message: "At least one author is required", severity: "error" });
  }
  const metadata = {
    title: metaInput.title?.trim() || "Untitled Work",
    subtitle: metaInput.subtitle?.trim(),
    series: metaInput.series,
    authors: metaInput.authors && metaInput.authors.length > 0 ? metaInput.authors : ["Anonymous"],
    contributors: metaInput.contributors || [],
    publisher: metaInput.publisher?.trim(),
    publisherUrl: metaInput.publisherUrl?.trim(),
    publicationDate: metaInput.publicationDate || new Date().toISOString().split("T")[0],
    edition: metaInput.edition,
    language: metaInput.language || "en-US",
    isbn13Print: metaInput.isbn13Print?.trim(),
    isbn13Ebook: metaInput.isbn13Ebook?.trim(),
    asin: metaInput.asin?.trim(),
    rights: metaInput.rights || `Copyright © ${new Date().getFullYear()} ${metaInput.authors?.[0] || "Author"}. All rights reserved.`,
    description: metaInput.description?.trim(),
    genres: metaInput.genres || [],
    keywords: metaInput.keywords || [],
    coverImage: metaInput.coverImage
  };
  let theme;
  if (!input.theme) {
    theme = createDefaultTheme();
    issues.push({ field: "theme", message: "Default theme applied", severity: "warning" });
  } else {
    const preset = input.theme.trim?.preset || "us_trade_6x9";
    const defaultForPreset = createDefaultTheme(preset);
    theme = {
      name: input.theme.name || defaultForPreset.name,
      trim: {
        preset,
        width: input.theme.trim?.width || defaultForPreset.trim.width,
        height: input.theme.trim?.height || defaultForPreset.trim.height,
        bleed: input.theme.trim?.bleed || defaultForPreset.trim.bleed
      },
      margins: {
        inner: input.theme.margins?.inner || defaultForPreset.margins.inner,
        outer: input.theme.margins?.outer || defaultForPreset.margins.outer,
        top: input.theme.margins?.top || defaultForPreset.margins.top,
        bottom: input.theme.margins?.bottom || defaultForPreset.margins.bottom
      },
      typography: {
        ...defaultForPreset.typography,
        ...input.theme.typography || {},
        baseLineHeight: input.theme.typography?.baseLineHeight ?? input.theme.typography?.lineHeight ?? defaultForPreset.typography.baseLineHeight,
        textIndent: input.theme.typography?.textIndent ?? input.theme.typography?.paragraphIndent ?? defaultForPreset.typography.textIndent
      },
      dropCaps: {
        ...defaultForPreset.dropCaps,
        ...input.theme.dropCaps || {}
      },
      sceneBreak: {
        ...defaultForPreset.sceneBreak,
        ...input.theme.sceneBreak || {},
        ...input.theme.sceneBreakSymbol && !input.theme.sceneBreak?.symbol ? { symbol: input.theme.sceneBreakSymbol } : {}
      },
      runningHeaders: {
        ...defaultForPreset.runningHeaders,
        ...input.theme.runningHeaders || {}
      },
      pageNumbers: {
        ...defaultForPreset.pageNumbers,
        ...input.theme.pageNumbers || {}
      },
      toc: {
        enabled: (input.theme.toc?.enabled !== undefined ? input.theme.toc.enabled : defaultForPreset.toc?.enabled) ?? true,
        includePartBreakers: (input.theme.toc?.includePartBreakers !== undefined ? input.theme.toc.includePartBreakers : defaultForPreset.toc?.includePartBreakers) ?? true,
        title: input.theme.toc?.title || defaultForPreset.toc?.title || "Contents"
      },
      customCss: input.theme.customCss || ""
    };
  }
  const rawSections = Array.isArray(input.sections) ? input.sections : [];
  if (rawSections.length === 0) {
    issues.push({ field: "sections", message: "Book contains no sections", severity: "warning" });
  }
  let chapterCounter = 1;
  const sections = rawSections.map((sec, idx) => {
    const type = sec.type || (idx === 0 ? "frontmatter" : "body");
    let subType;
    if (sec.subType) {
      subType = sec.subType;
    } else if (type === "frontmatter") {
      subType = "preface";
    } else if (type === "backmatter") {
      subType = "afterword";
    } else {
      subType = "chapter";
    }
    const isChapter = type === "body" && subType === "chapter";
    const assignedNumber = sec.number ?? (isChapter ? chapterCounter++ : undefined);
    const slug = sec.slug || `sec-${idx + 1}-${(sec.title || "untitled").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "")}`;
    const isSilentFrontmatter = ["title_page", "copyright", "dedication", "epigraph", "half_title", "table_of_contents"].includes(subType);
    const defaultShowInToc = !isSilentFrontmatter;
    const defaultShowTitle = !isSilentFrontmatter && subType !== "part_banner";
    return {
      id: sec.id || `section-${idx + 1}`,
      type,
      subType,
      title: sec.title || (isChapter ? `Chapter ${assignedNumber}` : "Untitled Section"),
      subtitle: sec.subtitle,
      slug,
      number: assignedNumber,
      headerArt: sec.headerArt,
      htmlContent: sec.htmlContent || (sec.markdownContent ? `<p>${sec.markdownContent}</p>` : "<p></p>"),
      markdownContent: sec.markdownContent,
      pageBreakBefore: sec.pageBreakBefore || (type === "body" ? "right" : "always"),
      dropCap: sec.dropCap ?? isChapter,
      showInToc: sec.showInToc ?? defaultShowInToc,
      showTitleInPrint: sec.showTitleInPrint ?? defaultShowTitle
    };
  });
  const valid = issues.filter((i) => i.severity === "error").length === 0;
  const project = {
    id,
    schemaVersion,
    createdAt,
    updatedAt,
    metadata,
    theme,
    sections
  };
  if (input.rawMarkdown) {
    project.rawMarkdown = input.rawMarkdown;
  }
  const manuscript = input.manuscript;
  if (manuscript && typeof manuscript === "object" && (manuscript.path || manuscript.absolutePath)) {
    project.manuscript = {
      path: String(manuscript.path || ""),
      ...manuscript.absolutePath ? { absolutePath: String(manuscript.absolutePath) } : {}
    };
  }
  if (input.assets && typeof input.assets === "object") {
    project.assets = { ...input.assets };
  }
  return { valid, issues, project };
}

// src/ingestion/semantic-normalizer.ts
class SemanticNormalizer {
  options;
  constructor(options = {}) {
    this.options = {
      preserveItalics: options.preserveItalics ?? true,
      preserveBold: options.preserveBold ?? true,
      normalizeQuotes: options.normalizeQuotes ?? true,
      detectSceneBreaks: options.detectSceneBreaks ?? true,
      stripEmptyParagraphs: options.stripEmptyParagraphs ?? true
    };
  }
  normalize(rawHtml) {
    if (!rawHtml || typeof rawHtml !== "string")
      return "";
    let html = rawHtml;
    html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
    html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
    html = html.replace(/<!--[\s\S]*?-->/g, "");
    html = html.replace(/<\/?\w+:[^>]*>/gi, "");
    html = html.replace(/<p[^>]*>\s*\[(?:rule|hr|line|divider|separator)(?::(\d+%?)|\|(\d+%?))?\]\s*<\/p>/gi, (m, w1, w2) => {
      const w = w1 || w2;
      return w ? `<hr class="plain-rule" style="width: ${w.endsWith("%") ? w : w + "%"};" />` : '<hr class="plain-rule" />';
    });
    if (this.options.detectSceneBreaks) {
      html = html.replace(/<p[^>]*>\s*(?:(?:\*[\s*]*\*)|(?:-[\s-]*-[-\s]*)|(?:_[\s_]*_[_\s]*)|(?:❦[\s❦]*)|(?:✦[\s✦]*)|###|\[scene[-_]?break\])\s*<\/p>/gi, '<hr class="scene-break" />');
      html = html.replace(/<hr(?![^>]*\bclass="(?:plain-rule|rule|divider)")\b[^>]*>/gi, '<hr class="scene-break" />');
    }
    html = html.replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/gi, (match, level, content) => {
      const cleanContent = this.cleanInlineElements(content).trim();
      return `<h${level}>${cleanContent}</h${level}>`;
    });
    html = this.cleanSpansAndAttributes(html);
    if (this.options.normalizeQuotes) {
      html = this.applySmartPunctuation(html);
    }
    html = this.normalizeParagraphs(html);
    if (this.options.stripEmptyParagraphs) {
      html = html.replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, "");
    }
    html = this.ensureSelfClosingTags(html);
    return html.trim();
  }
  cleanSpansAndAttributes(html) {
    html = html.replace(/<span\b[^>]*\bstyle=(?:"([^"]*)"|'([^']*)')[^>]*>(.*?)<\/span>/gi, (match, s1, s2, content) => {
      const style = s1 || s2 || "";
      let result = content;
      if (/font-style:\s*italic/i.test(style) && this.options.preserveItalics) {
        result = `<em>${result}</em>`;
      }
      if (/font-weight:\s*(bold|[7-9]00)/i.test(style) && this.options.preserveBold) {
        result = `<strong>${result}</strong>`;
      }
      return result;
    });
    const kerningSpanRegex = /<span(\s+class="(?:text-uppercase|text-smallcaps|text-underline|align-block[^"]*|inset-text|no-indent-block)")>((?:(?!<span\b)[\s\S])*?)<\/span>/gi;
    while (kerningSpanRegex.test(html)) {
      html = html.replace(kerningSpanRegex, "<kerning-span$1>$2</kerning-span>");
    }
    html = html.replace(/<\/?span[^>]*>/gi, "");
    html = html.replace(/<(\/?)kerning-span\b/gi, "<$1span");
    html = html.replace(/<(?!img\b|hr\b)([a-z0-9]+)\b([^>]*?)\s+style=(?:"[^"]*"|'[^']*')([^>]*)>/gi, "<$1$2$3>");
    return html;
  }
  cleanInlineElements(text) {
    return text.replace(/<span[^>]*>(.*?)<\/span>/gi, "$1").replace(/&nbsp;/g, " ");
  }
  normalizeParagraphs(html) {
    html = html.replace(/<div(?![^>]*\bclass="(?:vpos-block|align-block|no-indent-block|page-break|title-page-container|part-banner-container|section-copyright|section-dedication))[^>]*>(.*?)<\/div>/gis, "$1");
    const lines = html.split(`
`);
    const resultLines = [];
    let openBlockDepth = 0;
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line)
        continue;
      const opens = (line.match(/<(p|blockquote|ul|ol|li|h[1-6]|div|section|header|footer|pre|figure)\b/gi) || []).length;
      const closes = (line.match(/<\/(p|blockquote|ul|ol|li|h[1-6]|div|section|header|footer|pre|figure)>/gi) || []).length;
      if (openBlockDepth > 0 || line.startsWith("<") || line.endsWith(">")) {
        resultLines.push(line);
      } else {
        resultLines.push(`<p>${line}</p>`);
      }
      openBlockDepth = Math.max(0, openBlockDepth + opens - closes);
    }
    return resultLines.join(`
`);
  }
  applySmartPunctuation(html) {
    const tokens = html.split(/(<[^>]+>)/g);
    return tokens.map((token) => {
      if (token.startsWith("<") && token.endsWith(">")) {
        return token;
      }
      let s = token;
      s = s.replace(/---/g, "—");
      s = s.replace(/--/g, "—");
      s = s.replace(/\.\.\./g, "…");
      s = s.replace(/(\w)'(\w)/g, "$1’$2");
      s = s.replace(/'(\d{2}s?)/g, "’$1");
      s = s.replace(/(^|[\s(\[{<—–])'(\S)/g, "$1‘$2");
      s = s.replace(/(\S)'(?=[\s)\]}>.,!?;:—–]|$)/g, "$1’");
      s = s.replace(/(^|[\s(\[{<—–])"(\S)/g, "$1“$2");
      s = s.replace(/(\S)"(?=[\s)\]}>.,!?;:—–]|$)/g, "$1”");
      return s;
    }).join("");
  }
  ensureSelfClosingTags(html) {
    let res = html;
    res = res.replace(/<br(?:\s*\/?>|\s+[^>]*\/?>)/gi, (m) => {
      const inside = m.replace(/^<br/i, "").replace(/\/?>$/, "").trim();
      return inside ? `<br ${inside} />` : "<br />";
    });
    res = res.replace(/<hr(?:\s*\/?>|\s+[^>]*\/?>)/gi, (m) => {
      const inside = m.replace(/^<hr/i, "").replace(/\/?>$/, "").trim();
      return inside ? `<hr ${inside} />` : '<hr class="scene-break" />';
    });
    res = res.replace(/<img\s+([^>]*?)(?:\s*\/?>)/gi, "<img $1 />");
    return res;
  }
}

// src/ingestion/markdown-parser.ts
class MarkdownParser {
  normalizer;
  constructor() {
    this.normalizer = new SemanticNormalizer;
  }
  parse(markdown, options = {}) {
    return this.parseToProject(markdown, options);
  }
  parseToProject(markdown, options = {}) {
    const { metadata: parsedMeta, bodyText } = this.extractFrontMatterYaml(markdown);
    const title = parsedMeta.title || options.defaultTitle || "Untitled Folio";
    const author = parsedMeta.author || parsedMeta.authors?.[0] || options.defaultAuthor || "Anonymous";
    const metadata = createDefaultMetadata(title, author);
    if (parsedMeta.subtitle)
      metadata.subtitle = parsedMeta.subtitle;
    if (parsedMeta.isbn)
      metadata.isbn13Print = parsedMeta.isbn;
    if (parsedMeta.publisher)
      metadata.publisher = parsedMeta.publisher;
    if (parsedMeta.language)
      metadata.language = parsedMeta.language;
    if (parsedMeta.description)
      metadata.description = parsedMeta.description;
    const sections = this.segmentSections(bodyText);
    const theme = createDefaultTheme();
    if (parsedMeta.headerRule === "above" || parsedMeta.headerRule === "true" || parsedMeta.headerRule === true || parsedMeta["header-rule"] === "above" || parsedMeta["header-rule"] === "true" || parsedMeta["header-rule"] === true) {
      theme.runningHeaders.ruleAbove = true;
    }
    if (parsedMeta.footerRule === "true" || parsedMeta.footerRule === true || parsedMeta["footer-rule"] === "true" || parsedMeta["footer-rule"] === true) {
      theme.pageNumbers = theme.pageNumbers || { position: "footer_center", frontmatterFormat: "roman", bodyFormat: "arabic", startOnFirstChapter: true, suppressOnFirstPageOfSection: true };
      theme.pageNumbers.showRule = true;
    }
    return validateAndNormalizeBookProject({
      metadata,
      theme,
      sections
    }).project;
  }
  extractFrontMatterYaml(text) {
    const yamlRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
    const match = text.match(yamlRegex);
    if (!match) {
      return { metadata: {}, bodyText: text };
    }
    const yamlBlock = match[1];
    const bodyText = text.slice(match[0].length);
    const metadata = {};
    yamlBlock.split(/\r?\n/).forEach((line) => {
      const colonIdx = line.indexOf(":");
      if (colonIdx !== -1) {
        const key = line.slice(0, colonIdx).trim();
        let val = line.slice(colonIdx + 1).trim();
        val = val.replace(/^["'](.*)["']$/, "$1");
        metadata[key] = val;
      }
    });
    return { metadata, bodyText };
  }
  segmentSections(bodyText) {
    const lines = bodyText.split(/\r?\n/);
    const rawSections = [];
    let currentHeading = "";
    let currentLines = [];
    for (const line of lines) {
      const headingMatch = line.match(/^#\s+(.+)$/);
      if (headingMatch) {
        const isHeaderArtOnly = currentHeading === "" && currentLines.length > 0 && currentLines.every((l) => !l.trim() || /\[\/?(above[-_]header|header[-_]image|header[-_]art|chapter[-_]header|chapter[-_]art|crest|vignette)\]/i.test(l) || /!\[[^\]]*\]\([^)]+\)/i.test(l));
        if (isHeaderArtOnly) {
          currentHeading = headingMatch[1].trim();
          continue;
        }
        if (currentHeading !== "" || currentLines.some((l) => l.trim() !== "")) {
          rawSections.push({ heading: currentHeading, lines: currentLines });
        }
        currentHeading = headingMatch[1].trim();
        currentLines = [];
      } else {
        currentLines.push(line);
      }
    }
    if (currentHeading !== "" || currentLines.some((l) => l.trim() !== "")) {
      rawSections.push({ heading: currentHeading, lines: currentLines });
    }
    const sections = [];
    let chapterIndex = 1;
    for (let i = 0;i < rawSections.length; i++) {
      const raw = rawSections[i];
      let rawContent = raw.lines.join(`
`).trim();
      const rawHeading = raw.heading.trim();
      const { type, subType } = this.categorizeSection(rawHeading, i, rawSections.length);
      const isChapter = subType === "chapter";
      const sectionTitle = rawHeading || (isChapter ? `Chapter ${chapterIndex}` : "Section");
      const number = isChapter ? chapterIndex++ : undefined;
      let headerArt;
      const wrapperRegex = /\[(above[-_]header|header[-_]image|header[-_]art|chapter[-_]header|chapter[-_]art|crest|vignette)\]\s*(!\[([^\]]*)\]\(([^)]+)\))\s*(?:\[\/\1\])?/i;
      const pipeImgRegex = /!\[([^\]]*\|(?:above[-_]header|header|header[-_]art|header[-_]image|chapter[-_]header|chapter[-_]art|crest|vignette)[^\]]*)\]\(([^)]+)\)/i;
      let artMatch = rawContent.match(wrapperRegex);
      if (artMatch) {
        headerArt = this.renderChapterHeaderArt(artMatch[3], artMatch[4]);
        rawContent = rawContent.replace(artMatch[0], "").trim();
      } else {
        artMatch = rawContent.match(pipeImgRegex);
        if (artMatch) {
          headerArt = this.renderChapterHeaderArt(artMatch[1], artMatch[2]);
          rawContent = rawContent.replace(artMatch[0], "").trim();
        }
      }
      let htmlContent = this.markdownToSemanticHtml(rawContent, subType);
      if (subType === "part_banner") {
        htmlContent = `<div class="part-banner-container"><h1 class="part-banner-title">${this.inlineMarkdown(sectionTitle)}</h1>${htmlContent ? `<div class="part-banner-subtitle">${htmlContent}</div>` : ""}</div>`;
      } else if (subType === "title_page") {
        htmlContent = `<div class="title-page-container">${htmlContent}</div>`;
      } else if (subType === "copyright") {
        htmlContent = `<div class="section-copyright">${htmlContent}</div>`;
      } else if (subType === "dedication") {
        htmlContent = `<div class="section-dedication">${htmlContent}</div>`;
      }
      const isSilentFrontmatter = ["title_page", "copyright", "dedication", "epigraph", "half_title", "table_of_contents"].includes(subType);
      const showInToc = !isSilentFrontmatter;
      const showTitleInPrint = !isSilentFrontmatter;
      sections.push({
        id: `sec-${i + 1}`,
        type,
        subType,
        title: sectionTitle,
        number,
        headerArt,
        htmlContent,
        markdownContent: rawContent,
        pageBreakBefore: type === "body" ? "right" : "always",
        dropCap: isChapter,
        showInToc,
        showTitleInPrint: subType !== "part_banner" ? showTitleInPrint : false
      });
    }
    return sections;
  }
  categorizeSection(heading, index, total) {
    const h = heading.toLowerCase().trim();
    if (/^(part|book|act|volume)\b/i.test(h)) {
      return { type: "body", subType: "part_banner" };
    }
    if (/half[\s-]*title/i.test(h))
      return { type: "frontmatter", subType: "half_title" };
    if (/title\s*page/i.test(h))
      return { type: "frontmatter", subType: "title_page" };
    if (/copyright/i.test(h))
      return { type: "frontmatter", subType: "copyright" };
    if (/dedication/i.test(h))
      return { type: "frontmatter", subType: "dedication" };
    if (/epigraph/i.test(h))
      return { type: "frontmatter", subType: "epigraph" };
    if (/contents|table of contents/i.test(h))
      return { type: "frontmatter", subType: "table_of_contents" };
    if (/foreword/i.test(h))
      return { type: "frontmatter", subType: "foreword" };
    if (/preface/i.test(h))
      return { type: "frontmatter", subType: "preface" };
    if (/prologue/i.test(h))
      return { type: "frontmatter", subType: "prologue" };
    if (/acknowledgments?/i.test(h))
      return { type: "backmatter", subType: "acknowledgments" };
    if (/about the author|author bio/i.test(h))
      return { type: "backmatter", subType: "about_author" };
    if (/afterword/i.test(h))
      return { type: "backmatter", subType: "afterword" };
    if (/appendix/i.test(h))
      return { type: "backmatter", subType: "appendix" };
    if (/glossary/i.test(h))
      return { type: "backmatter", subType: "glossary" };
    if (/colophon/i.test(h))
      return { type: "backmatter", subType: "colophon" };
    if (index === 0 && !heading) {
      return { type: "frontmatter", subType: "preface" };
    }
    return { type: "body", subType: "chapter" };
  }
  markdownToSemanticHtml(md, subType) {
    let preMd = md.replace(/(\[(?:top|middle|bottom|pos:\d+%?|center-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?)|left|center|right|justify|no[-_]?indent|flush(?:-left)?)\])([\s\S]*?)(\[\/(?:top|middle|bottom|pos(?::\d+%?)?|center(?:-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))?|left|center|right|justify|no[-_]?indent|flush(?:-left)?)\])/gi, (_m, open, inner, close) => {
      const joined = inner.trim().replace(/\r?\n\r?\n/g, `<br /><br />
`);
      return `${open}${joined}${close}`;
    });
    const normalizedMd = preMd.replace(/^[ \t]*(?:\\|<br\s*\/?>)[ \t]*$/gim, `

\\

`).replace(/^[ \t]*(?:\[pagebreak\]|\[page-break\]|===+)[ \t]*$/gim, `

[pagebreak]

`);
    const paragraphs = normalizedMd.split(/(?:\r?\n){2,}/);
    const htmlBlocks = [];
    const preserveSingleNewlines = ["copyright", "title_page", "dedication", "epigraph", "half_title", "part_banner"].includes(subType || "");
    for (let para of paragraphs) {
      para = para.trim();
      if (!para)
        continue;
      if (para === "\\") {
        htmlBlocks.push('<p class="paragraph-spacer"><br /></p>');
        continue;
      }
      if (/^(?:\[pagebreak\]|\[page-break\]|===+)$/i.test(para)) {
        htmlBlocks.push('<div class="page-break" data-page-break="true"></div>');
        continue;
      }
      const imgMatch = para.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
      if (imgMatch) {
        htmlBlocks.push(this.renderMarkdownImage(imgMatch[1], imgMatch[2]));
        continue;
      }
      const vposMatch = para.match(/^\[(top|middle|bottom|pos:(?:0|25|50|75|100)%?|center-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))\]([\s\S]*)\[\/(?:top|middle|bottom|pos(?::(?:0|25|50|75|100)%?)?|center(?:-(?:top|0%?|25%?|middle|50%?|75%?|bottom|100%?))?)\]$/i);
      if (vposMatch) {
        const tag = vposMatch[1].toLowerCase();
        const inner = vposMatch[2].trim();
        let vClass = "vpos-0";
        if (tag.includes("25"))
          vClass = "vpos-25";
        else if (tag.includes("middle") || tag.includes("50"))
          vClass = "vpos-50";
        else if (tag.includes("75"))
          vClass = "vpos-75";
        else if (tag.includes("bottom") || tag.includes("100"))
          vClass = "vpos-100";
        const alignClass = tag.startsWith("center-") ? " align-center" : "";
        const formattedInner = this.inlineMarkdown(inner, true);
        const innerContent = formattedInner.includes("<figure") ? formattedInner.split(/(<figure[\s\S]*?<\/figure>)/gi).map((part) => {
          const p = part.trim();
          if (!p)
            return "";
          if (p.startsWith("<figure"))
            return p;
          return `<p>${p}</p>`;
        }).filter(Boolean).join(`
`) : `<p>${formattedInner}</p>`;
        htmlBlocks.push(`<div class="vpos-block ${vClass}${alignClass}">${innerContent}</div>`);
        continue;
      }
      if (para.startsWith("### ")) {
        htmlBlocks.push(`<h3>${this.inlineMarkdown(para.slice(4))}</h3>`);
        continue;
      }
      if (para.startsWith("## ")) {
        htmlBlocks.push(`<h2>${this.inlineMarkdown(para.slice(3))}</h2>`);
        continue;
      }
      const plainRuleMatch = para.match(/^\[(?:rule|hr|line|divider|separator)(?::(\d+%?)|\|(\d+%?))?\]$/i);
      if (plainRuleMatch) {
        const w = plainRuleMatch[1] || plainRuleMatch[2];
        htmlBlocks.push(w ? `<hr class="plain-rule" style="width: ${w.endsWith("%") ? w : w + "%"};" />` : '<hr class="plain-rule" />');
        continue;
      }
      if (/^<hr(?:\s+class="(?:plain-rule|rule|divider)")?\s*\/?>$/i.test(para)) {
        htmlBlocks.push('<hr class="plain-rule" />');
        continue;
      }
      if (/^(?:(?:\*[\s*]*\*)|(?:-[\s-]*-[-\s]*)|(?:_[\s_]*_[_\s]*)|(?:❦[\s❦]*)|(?:✦[\s✦]*)|###|\[scene[-_]?break\])$/i.test(para)) {
        htmlBlocks.push('<hr class="scene-break" />');
        continue;
      }
      if (para.startsWith(">")) {
        const quoteLines = para.split(/\r?\n/).map((l) => l.replace(/^>\s?/, ""));
        const quoteContent = quoteLines.join(`
`);
        htmlBlocks.push(`<blockquote><p>${this.inlineMarkdown(quoteContent, true)}</p></blockquote>`);
        continue;
      }
      const noIndentMatch = para.match(/^\[(no[-_]?indent|flush(?:-left)?)\]([\s\S]*)\[\/\1\]$/i);
      if (noIndentMatch) {
        const inner = noIndentMatch[2].trim();
        const parts = inner.split(/(?:<br \/><br \/>|\r?\n\r?\n)/);
        const innerHtml = parts.map((p) => {
          const pt = p.trim();
          if (!pt)
            return "";
          return `<p class="no-indent">${this.inlineMarkdown(pt, preserveSingleNewlines)}</p>`;
        }).filter(Boolean).join(`
`);
        htmlBlocks.push(`<div class="no-indent-block">${innerHtml}</div>`);
        continue;
      }
      if (para.startsWith("- ") || para.startsWith("* ")) {
        const items = para.split(/\r?\n/).map((l) => l.replace(/^[-*]\s+/, "").trim());
        const listHtml = `<ul>${items.map((item) => `<li>${this.inlineMarkdown(item)}</li>`).join("")}</ul>`;
        htmlBlocks.push(listHtml);
        continue;
      }
      const hasAlignBlock = /\[(?:left|center|right|justify)\]/i.test(para);
      const hasNoIndent = /\[(?:no[-_]?indent|flush(?:-left)?)\]/i.test(para);
      const pClass = hasNoIndent ? ' class="no-indent"' : "";
      htmlBlocks.push(`<p${pClass}>${this.inlineMarkdown(para, preserveSingleNewlines || hasAlignBlock || hasNoIndent)}</p>`);
    }
    const rawResult = htmlBlocks.join(`
`);
    return this.normalizer.normalize(rawResult);
  }
  renderMarkdownImage(rawMeta, rawSrc) {
    const parts = rawMeta.split("|").map((s) => s.trim());
    const alt = (parts[0] || "").replace(/"/g, "&quot;");
    let width = "100%";
    let align = "center";
    for (let i = 1;i < parts.length; i++) {
      const p = parts[i].toLowerCase();
      if (p === "left" || p === "center" || p === "right") {
        align = p;
      } else if (/^\d+(?:\.\d+)?(?:%|px|in|em|rem|cm|mm)?$/.test(p)) {
        width = /^\d+$/.test(p) ? `${p}%` : p;
      }
    }
    const src = rawSrc.trim().replace(/"/g, "&quot;");
    return `<figure class="folio-figure align-${align}"><img class="folio-image" src="${src}" alt="${alt}" style="width: ${width}; max-width: 100%;" /></figure>`;
  }
  renderChapterHeaderArt(rawMeta, rawSrc) {
    const parts = rawMeta.split("|").map((s) => s.trim());
    const alt = (parts[0] || "").replace(/"/g, "&quot;");
    let width = "50%";
    let align = "center";
    for (let i = 1;i < parts.length; i++) {
      const p = parts[i].toLowerCase();
      if (/^(above[-_]header|header|header[-_]art|header[-_]image|chapter[-_]header|chapter[-_]art|crest|vignette)$/i.test(p)) {
        continue;
      }
      if (p === "left" || p === "center" || p === "right") {
        align = p;
      } else if (/^\d+(?:\.\d+)?(?:%|px|in|em|rem|cm|mm|pt)?$/.test(p)) {
        width = /^\d+$/.test(p) ? `${p}%` : p;
      }
    }
    const src = rawSrc.trim().replace(/"/g, "&quot;");
    return `<div class="chapter-header-art align-${align}"><img class="folio-image chapter-header-img" src="${src}" alt="${alt}" style="width: ${width}; max-width: 100%;" /></div>`;
  }
  inlineMarkdown(text, preserveSingleNewlines = false) {
    let t = text;
    t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, meta, src) => this.renderMarkdownImage(meta, src));
    t = t.replace(/<br\s*\/?>/gi, "<br />");
    t = t.replace(/\\\s*(?:\r?\n|$)/g, `<br />
`);
    if (preserveSingleNewlines) {
      t = t.replace(/(?<!<br \/>)\r?\n/g, `<br />
`);
    }
    t = t.replace(/\[left\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/left\]/gi, '<span class="align-block align-left">$1</span>');
    t = t.replace(/\[center\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/center\]/gi, '<span class="align-block align-center">$1</span>');
    t = t.replace(/\[right\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/right\]/gi, '<span class="align-block align-right">$1</span>');
    t = t.replace(/\[justify\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/justify\]/gi, '<span class="align-block align-justify">$1</span>');
    t = t.replace(/\[(?:no[-_]?indent|flush(?:-left)?)\](?:<br \/>\s*)?([\s\S]*?)(?:<br \/>\s*)?\[\/(?:no[-_]?indent|flush(?:-left)?)\]/gi, '<span class="no-indent-block">$1</span>');
    t = t.replace(/\[(?:caps|upper|uppercase)\]([\s\S]*?)\[\/(?:caps|upper|uppercase)\]/gi, '<span class="text-uppercase">$1</span>');
    t = t.replace(/\[(?:smallcaps|sc)\]([\s\S]*?)\[\/(?:smallcaps|sc)\]/gi, '<span class="text-smallcaps">$1</span>');
    t = t.replace(/\[(?:u|underline)\]([\s\S]*?)\[\/(?:u|underline)\]/gi, '<span class="text-underline">$1</span>');
    t = t.replace(/\[(?:s|strike)\]([\s\S]*?)\[\/(?:s|strike)\]/gi, "<del>$1</del>");
    t = t.replace(/~~([\s\S]*?)~~/g, "<del>$1</del>");
    t = t.replace(/\[inset\]([\s\S]*?)\[\/inset\]/gi, '<span class="inset-text">$1</span>');
    t = t.replace(/\*\*\*(.*?)\*\*\*/g, "<strong><em>$1</em></strong>");
    t = t.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/__(.*?)__/g, "<strong>$1</strong>");
    t = t.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    t = t.replace(/_([^_]+)_/g, "<em>$1</em>");
    t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
    return t;
  }
}

// src/engine/theme-engine.ts
class ThemeEngine {
  generateBaseStyles(theme) {
    const { typography, dropCaps, sceneBreak, runningHeaders } = theme;
    let fontFaceCss = "";
    if (Array.isArray(typography.customFonts)) {
      for (const font of typography.customFonts) {
        if (font.dataUrl || font.path) {
          const src = font.dataUrl || font.path;
          const formatStr = font.format ? `format("${font.format}")` : "";
          fontFaceCss += `
@font-face {
  font-family: "${font.name}";
  src: url("${src}") ${formatStr};
  font-weight: normal;
  font-style: normal;
  font-display: swap;
}
`;
        }
      }
    }
    return `
/* FolioForge Base Book Typography */
${fontFaceCss}

:root {
  --body-font: ${typography.bodyFont};
  --heading-font: ${typography.headingFont};
  --inset-font: ${typography.insetFont || '"Courier Prime", "JetBrains Mono", monospace'};
  --header-font: ${runningHeaders?.font || "var(--heading-font)"};
  --base-font-size: ${typography.baseFontSize};
  --heading-font-size: ${typography.headingFontSize || "18pt"};
  --inset-font-size: ${typography.insetFontSize || "9.5pt"};
  --header-font-size: ${runningHeaders?.fontSize || "8.5pt"};
  --base-line-height: ${typography.baseLineHeight};
  --text-indent: ${typography.paragraphStyle === "block" ? "0em" : typography.textIndent};
  --para-spacing: ${typography.paragraphStyle === "block" ? typography.paragraphSpacing || "0.7em" : typography.paragraphSpacing || "0em"};
  --chapter-top-drop: ${typography.chapterTopDrop || "0.5in"};
  --chapter-title-align: ${typography.chapterTitleAlign || "center"};
  --drop-cap-color: ${dropCaps.color || "#111827"};
  --scene-break-symbol: "${sceneBreak.type === "symbol" ? sceneBreak.symbol || "* * *" : "***"}";
}

body {
  font-family: var(--body-font);
  font-size: var(--base-font-size);
  line-height: var(--base-line-height);
  color: #1a1a1a;
  background-color: transparent;
  margin: 0;
  padding: 0;
  text-rendering: optimizeLegibility;
  font-variant-numeric: proportional-nums;
  ${typography.justifyText ? "text-align: justify;" : "text-align: left;"}
  ${typography.hyphenation ? "hyphens: auto; -webkit-hyphens: auto;" : "hyphens: none;"}
  orphans: ${typography.orphans};
  widows: ${typography.widows};
}

/* Headings */
h1, h2, h3, h4 {
  font-family: var(--heading-font);
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  break-after: avoid;
  page-break-after: avoid;
}

.section-header {
  padding-top: var(--chapter-top-drop, 0.5in);
  text-align: var(--chapter-title-align, center);
}

.section-header.has-header-art {
  padding-top: calc(var(--chapter-top-drop, 0.5in) * 0.4);
}

.chapter-header-art {
  display: flex;
  margin-bottom: 0.75em;
  width: 100%;
  max-width: 100%;
}

.chapter-header-art.align-center {
  justify-content: center;
  text-align: center;
}

.chapter-header-art.align-left {
  justify-content: flex-start;
  text-align: left;
}

.chapter-header-art.align-right {
  justify-content: flex-end;
  text-align: right;
}

.chapter-header-art img,
.chapter-header-art .folio-image {
  display: inline-block;
  object-fit: contain;
  max-width: 100%;
  height: auto;
}

h1.chapter-title {
  font-size: var(--heading-font-size, 18pt);
  margin-top: 0.2em;
  margin-bottom: 0.8em;
  text-align: var(--chapter-title-align, center);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

h2.chapter-subtitle {
  font-size: calc(var(--heading-font-size, 18pt) * 0.65);
  font-style: italic;
  font-weight: normal;
  text-align: var(--chapter-title-align, center);
  margin-top: -0.4em;
  margin-bottom: 2em;
  color: #4b5563;
}

h3 {
  font-size: 1.2em;
  margin-top: 1.8em;
  margin-bottom: 0.6em;
}

/* Standard Paragraphs & Indentation Rules */
p {
  margin-top: 0;
  margin-bottom: var(--para-spacing, 0);
  text-indent: var(--text-indent);
}

/* Unordered & Ordered Lists */
ul:not(.toc-list),
ol:not(.toc-list) {
  color: #1a1a1a;
  font-family: var(--body-font);
  font-size: var(--base-font-size);
  line-height: var(--base-line-height);
  margin-top: 0.5em;
  margin-bottom: 0.8em;
  padding-left: 1.6em;
}

ul:not(.toc-list) {
  list-style-type: disc;
}

ol:not(.toc-list) {
  list-style-type: decimal;
}

li:not(.toc-entry) {
  color: #1a1a1a;
  font-family: inherit;
  font-size: 1em;
  line-height: inherit;
  margin-top: 0.2em;
  margin-bottom: 0.25em;
  text-indent: 0 !important;
}

li:not(.toc-entry)::marker {
  color: #1a1a1a;
  font-size: 1em;
}

/* The first paragraph of any chapter or after a heading, spacer, or scene break has NO indent */
h1 + p,
h2 + p,
h3 + p,
header + .section-content > p:first-of-type,
.section-content > p:first-of-type,
.has-drop-cap .section-content > p:first-of-type,
.chapter-opening > p:first-of-type,
hr.scene-break + p,
p.paragraph-spacer + p,
p:has(br) {
  text-indent: 0 !important;
}

/* Drop Caps / Chapter Opening Initial */
${dropCaps.enabled ? dropCaps.style === "inline_bold" ? `
/* Inline Bold Initial (1 line tall) */
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter,
.has-drop-cap-inline .section-content > p:first-of-type::first-letter,
.has-drop-cap-inline .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  display: inline !important;
  font-family: ${dropCaps.font || "var(--heading-font)"};
  font-size: 1.25em !important;
  line-height: inherit !important;
  padding: 0 0.05em 0 0 !important;
  margin: 0 !important;
  font-weight: 800 !important;
  color: var(--drop-cap-color, inherit);
}
` : dropCaps.style?.startsWith("smallcaps") ? `
/* Small Capitals Lead-in Words */
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  font-size: inherit !important;
  line-height: inherit !important;
  font-family: inherit !important;
  padding: 0 !important;
}
` : `
/* Classic Drop Cap (2–3 lines tall) */
.has-drop-cap:not(.dropcap-inline):not(.dropcap-smallcaps) .section-content > p:first-of-type::first-letter,
.has-drop-cap:not(.dropcap-inline):not(.dropcap-smallcaps) .chapter-opening > p:first-of-type::first-letter,
.has-drop-cap-classic .section-content > p:first-of-type::first-letter,
.has-drop-cap-classic .chapter-opening > p:first-of-type::first-letter {
  float: left;
  font-family: ${dropCaps.font || "var(--heading-font)"};
  font-size: ${(dropCaps.lines || 2) * 1.15}em;
  line-height: 0.8;
  padding-top: 0.08em;
  padding-right: ${dropCaps.paddingRight || "0.12em"};
  padding-bottom: 0;
  color: var(--drop-cap-color);
  font-weight: bold;
}
` : `
.has-drop-cap .section-content > p:first-of-type::first-letter,
.has-drop-cap .chapter-opening > p:first-of-type::first-letter {
  float: none !important;
  font-size: inherit !important;
  line-height: inherit !important;
  font-family: inherit !important;
  padding: 0 !important;
}
`}

/* Small Capitals Lead-in Words */
.chapter-lead-in-words {
  font-variant: small-caps;
  font-feature-settings: "smcp", "c2sc";
  letter-spacing: 0.06em;
}

.chapter-lead-in-words.lead-in-bold {
  font-weight: 700;
}

/* Blockquotes, Inset text, Alignment blocks, Vertical Position blocks, Pre, and Code must NEVER be dropcapped */
blockquote p::first-letter,
blockquote::first-letter,
.inset-text p::first-letter,
.inset-text::first-letter,
.align-block p::first-letter,
.align-block::first-letter,
p:has(> .align-block)::first-letter,
p:has(> .inset-text)::first-letter,
.no-indent-block p::first-letter,
.no-indent-block::first-letter,
p.no-indent::first-letter,
p:has(> .no-indent-block)::first-letter,
.vpos-block p::first-letter,
.vpos-block::first-letter,
p.paragraph-spacer::first-letter,
pre p::first-letter,
pre::first-letter,
code p::first-letter,
code::first-letter,
ul li::first-letter,
ol li::first-letter,
li::first-letter {
  float: none !important;
  display: inline !important;
  font-size: inherit !important;
  line-height: inherit !important;
  font-family: inherit !important;
  padding: 0 !important;
  margin: 0 !important;
  font-weight: inherit !important;
  color: inherit !important;
}

/* Ornamental Scene Breaks */
hr.scene-break {
  display: block !important;
  border: none !important;
  text-align: center !important;
  margin: ${sceneBreak.verticalSpace || "1.5em"} auto !important;
  height: auto !important;
  min-height: 1.6em !important;
  line-height: 1.6em !important;
  overflow: visible !important;
  color: #4b5563 !important;
  clear: both !important;
  background: transparent !important;
  box-sizing: content-box !important;
  break-inside: avoid;
  page-break-inside: avoid;
}

hr.scene-break::before {
  content: "${sceneBreak.type === "symbol" ? sceneBreak.symbol || "* * *" : "***"}" !important;
  display: block !important;
  text-align: center !important;
  font-family: var(--heading-font, inherit) !important;
  font-size: 1.15em !important;
  line-height: 1.2 !important;
  color: #4b5563 !important;
  letter-spacing: 0.35em !important;
  padding-left: 0.35em !important;
}

/* Simple Horizontal Rules / Divider Lines */
hr.plain-rule,
hr.rule,
hr.divider,
hr:not(.scene-break) {
  display: block !important;
  border: none !important;
  border-top: 0.75pt solid #d1d5db !important;
  height: 0 !important;
  min-height: 0 !important;
  line-height: 0 !important;
  margin: 1.5em auto !important;
  width: 100% !important;
  clear: both !important;
  box-sizing: content-box !important;
  overflow: visible !important;
  background: transparent !important;
}

hr.plain-rule::before,
hr.rule::before,
hr.divider::before,
hr:not(.scene-break)::before {
  content: none !important;
  display: none !important;
}

hr.plain-rule + p,
hr.rule + p,
hr.divider + p,
hr:not(.scene-break) + p {
  text-indent: 0 !important;
}

/* Blockquotes & Inset Reading Sections */
blockquote, .inset-text, pre, code {
  font-family: var(--inset-font);
  font-size: var(--inset-font-size, 9.5pt);
}

blockquote {
  margin: 1.4em 2em;
  padding: 0.4em 0;
  border: none;
  background: transparent;
  font-style: normal;
  break-inside: avoid;
  page-break-inside: avoid;
}

blockquote p {
  text-indent: 0;
  margin-bottom: 0.5em;
}

/* 1-Line Vertical Spacer Breaks (Single backslash  in manuscript) */
p.paragraph-spacer {
  text-indent: 0 !important;
  margin: 0 !important;
  height: 1.2em;
  min-height: 1.2em;
  line-height: 1.2em;
}

/* Custom Markdown Alignment, Vertical Placement, Casing & Images */
.no-indent,
p.no-indent,
.no-indent-block,
.no-indent-block p,
p:has(> .no-indent-block) {
  text-indent: 0 !important;
}
.no-indent-block {
  display: block;
  width: 100%;
}

.align-block {
  display: block;
  width: 100%;
  text-indent: 0 !important;
}
.align-left, .align-left p { text-align: left !important; text-indent: 0 !important; }
.align-center,
.align-center p,
.align-center div,
.align-center h1,
.align-center h2,
.align-center h3,
[class*="align-center"] p,
.vpos-block.align-center,
.vpos-block.align-center p,
.vpos-block.align-center div {
  text-align: center !important;
  text-indent: 0 !important;
}
.align-right, .align-right p { text-align: right !important; text-indent: 0 !important; }
.align-justify, .align-justify p { text-align: justify !important; }

.vpos-block {
  display: block;
  width: 100%;
  box-sizing: border-box;
}
.vpos-block p {
  text-indent: 0 !important;
}
.vpos-0 { margin-top: 0 !important; }
.vpos-25 { margin-top: 18vh !important; }
.vpos-50 { margin-top: 36vh !important; }
.vpos-75 { margin-top: 54vh !important; }
.vpos-100 { margin-top: 68vh !important; }

.text-uppercase { text-transform: uppercase; letter-spacing: 0.04em; }
.text-smallcaps { font-variant: small-caps; font-feature-settings: "smcp"; letter-spacing: 0.03em; }
.text-underline { text-decoration: underline; text-underline-offset: 2px; }

.page-break {
  break-after: page;
  page-break-after: always;
  height: 0;
  margin: 0;
  border: none;
}

figure.folio-figure {
  margin: 1.2em auto;
  text-align: center;
  break-inside: avoid;
  page-break-inside: avoid;
}
figure.folio-figure.align-left { text-align: left; margin-left: 0; }
figure.folio-figure.align-right { text-align: right; margin-right: 0; }
figure.folio-figure img.folio-image {
  max-width: 100%;
  height: auto;
  display: inline-block;
}

/* Part Banner / Section Breakers (Isolated Centered Page) */
.section-part_banner,
.part-banner-container {
  height: 100%;
  min-height: 55vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  text-align: center;
  padding: 25% 10%;
  page-break-before: right;
  break-before: right;
}

.part-banner-title {
  font-family: var(--heading-font);
  font-size: 2.2em;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  margin: 0;
  line-height: 1.25;
}

.part-banner-subtitle {
  font-family: var(--heading-font);
  font-size: 1.2em;
  font-style: italic;
  font-weight: normal;
  color: #4b5563;
  margin-top: 0.8em;
}

/* Table of Contents */
.section-table_of_contents {
  page-break-before: right;
  break-before: right;
}

.toc-title {
  font-family: var(--heading-font);
  font-size: 1.85em;
  margin-top: 2.5em;
  margin-bottom: 1.5em;
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.toc-entry {
  margin-bottom: 0.6em;
  font-size: 0.95em;
}

.toc-entry.toc-part-banner {
  margin-top: 1.4em;
  margin-bottom: 0.4em;
  font-family: var(--heading-font);
  font-weight: bold;
  font-size: 1.05em;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.toc-link {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  text-decoration: none;
  color: inherit;
  width: 100%;
}

.toc-text {
  flex: 0 1 auto;
}

.toc-leader {
  flex: 1 1 auto;
  border-bottom: 1px dotted #888;
  margin: 0 8px;
  transform: translateY(-4px);
}

.toc-page {
  flex: 0 0 auto;
  font-variant-numeric: tabular-nums;
}

.toc-page::after {
  content: target-counter(attr(href), page);
}

/* Front & Back Matter Specifics */
.section-title_page,
.folio-section-title_page {
  text-align: center;
}

.section-title_page p,
.folio-section-title_page p,
.section-epigraph p,
.folio-section-epigraph p,
.section-part_banner p,
.folio-section-part_banner p {
  text-indent: 0 !important;
}

.title-page-title {
  font-size: 2.4em;
  margin-top: 30%;
  margin-bottom: 0.3em;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.title-page-subtitle {
  font-size: 1.3em;
  font-style: italic;
  font-weight: 300;
  margin-bottom: 2em;
  color: #4b5563;
}

.title-page-author {
  font-size: 1.4em;
  margin-top: 2em;
  letter-spacing: 0.04em;
}

.title-page-publisher {
  font-size: 0.9em;
  letter-spacing: 0.08em;
  margin-top: 35%;
  text-transform: uppercase;
  color: #6b7280;
}

.section-copyright,
.folio-section-copyright {
  font-size: 0.85em;
  line-height: 1.4;
  margin-top: 50%;
  text-align: left;
}

.folio-section-copyright .section-copyright {
  margin-top: 0;
  font-size: 1em;
}

.section-copyright p:not(.align-center):not([class*="align-center"]),
.folio-section-copyright p:not(.align-center):not([class*="align-center"]) {
  text-indent: 0 !important;
  margin-bottom: 0.8em;
  text-align: left;
}

.section-dedication,
.folio-section-dedication {
  text-align: center;
  font-style: italic;
  margin-top: 40%;
}

.folio-section-dedication .section-dedication {
  margin-top: 0;
}

.section-dedication p,
.folio-section-dedication p {
  text-indent: 0 !important;
  text-align: center;
}

/* User Custom CSS Overrides */
${theme.customCss || ""}
`;
  }
}

// src/pipelines/epub/zip-packager.ts
var CRC_TABLE = new Uint32Array(256);
for (let i = 0;i < 256; i++) {
  let c = i;
  for (let k = 0;k < 8; k++) {
    c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}
function calculateCrc32(data) {
  let crc = 4294967295;
  for (let i = 0;i < data.length; i++) {
    crc = crc >>> 8 ^ CRC_TABLE[(crc ^ data[i]) & 255];
  }
  return (crc ^ 4294967295) >>> 0;
}
function stringToUtf8(str) {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const utf8 = [];
  for (let i = 0;i < str.length; i++) {
    let charcode = str.charCodeAt(i);
    if (charcode < 128)
      utf8.push(charcode);
    else if (charcode < 2048) {
      utf8.push(192 | charcode >> 6, 128 | charcode & 63);
    } else if (charcode < 55296 || charcode >= 57344) {
      utf8.push(224 | charcode >> 12, 128 | charcode >> 6 & 63, 128 | charcode & 63);
    } else {
      i++;
      charcode = 65536 + ((charcode & 1023) << 10 | str.charCodeAt(i) & 1023);
      utf8.push(240 | charcode >> 18, 128 | charcode >> 12 & 63, 128 | charcode >> 6 & 63, 128 | charcode & 63);
    }
  }
  return new Uint8Array(utf8);
}

class ZipPackager {
  entries = [];
  addFile(path, content, options = {}) {
    this.entries.push({
      path,
      data: content,
      uncompressed: options.uncompressed ?? false
    });
  }
  build() {
    const mimetypeIdx = this.entries.findIndex((e) => e.path === "mimetype");
    if (mimetypeIdx > 0) {
      const [mimetypeEntry] = this.entries.splice(mimetypeIdx, 1);
      this.entries.unshift(mimetypeEntry);
    }
    const processed = [];
    const localChunks = [];
    let currentOffset = 0;
    for (const entry of this.entries) {
      const pathBytes = stringToUtf8(entry.path);
      const dataBytes = typeof entry.data === "string" ? stringToUtf8(entry.data) : entry.data;
      const crc = calculateCrc32(dataBytes);
      const compressionMethod = 0;
      const compressedSize = dataBytes.length;
      const uncompressedSize = dataBytes.length;
      const recordOffset = currentOffset;
      const header = new Uint8Array(30 + pathBytes.length);
      const view = new DataView(header.buffer);
      view.setUint32(0, 67324752, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 2048, true);
      view.setUint16(8, compressionMethod, true);
      view.setUint16(10, 0, true);
      view.setUint16(12, 33, true);
      view.setUint32(14, crc, true);
      view.setUint32(18, compressedSize, true);
      view.setUint32(22, uncompressedSize, true);
      view.setUint16(26, pathBytes.length, true);
      view.setUint16(28, 0, true);
      header.set(pathBytes, 30);
      localChunks.push(header);
      localChunks.push(dataBytes);
      currentOffset += header.length + dataBytes.length;
      processed.push({
        pathBytes,
        dataBytes,
        crc,
        offset: recordOffset,
        compressedSize,
        uncompressedSize,
        compressionMethod
      });
    }
    const centralChunks = [];
    let centralDirSize = 0;
    for (const item of processed) {
      const cdRecord = new Uint8Array(46 + item.pathBytes.length);
      const view = new DataView(cdRecord.buffer);
      view.setUint32(0, 33639248, true);
      view.setUint16(4, 20, true);
      view.setUint16(6, 20, true);
      view.setUint16(8, 2048, true);
      view.setUint16(10, item.compressionMethod, true);
      view.setUint16(12, 0, true);
      view.setUint16(14, 33, true);
      view.setUint32(16, item.crc, true);
      view.setUint32(20, item.compressedSize, true);
      view.setUint32(24, item.uncompressedSize, true);
      view.setUint16(28, item.pathBytes.length, true);
      view.setUint16(30, 0, true);
      view.setUint16(32, 0, true);
      view.setUint16(34, 0, true);
      view.setUint16(36, 0, true);
      view.setUint32(38, 0, true);
      view.setUint32(42, item.offset, true);
      cdRecord.set(item.pathBytes, 46);
      centralChunks.push(cdRecord);
      centralDirSize += cdRecord.length;
    }
    const eocd = new Uint8Array(22);
    const eocdView = new DataView(eocd.buffer);
    eocdView.setUint32(0, 101010256, true);
    eocdView.setUint16(4, 0, true);
    eocdView.setUint16(6, 0, true);
    eocdView.setUint16(8, processed.length, true);
    eocdView.setUint16(10, processed.length, true);
    eocdView.setUint32(12, centralDirSize, true);
    eocdView.setUint32(16, currentOffset, true);
    eocdView.setUint16(20, 0, true);
    const totalLength = currentOffset + centralDirSize + eocd.length;
    const finalZip = new Uint8Array(totalLength);
    let writePos = 0;
    for (const chunk of localChunks) {
      finalZip.set(chunk, writePos);
      writePos += chunk.length;
    }
    for (const chunk of centralChunks) {
      finalZip.set(chunk, writePos);
      writePos += chunk.length;
    }
    finalZip.set(eocd, writePos);
    return finalZip;
  }
}

// src/pipelines/epub/epub-builder.ts
class EpubBuilder {
  themeEngine;
  constructor() {
    this.themeEngine = new ThemeEngine;
  }
  build(project) {
    const warnings = [];
    const zip = new ZipPackager;
    const fileEntries = {};
    const mimetypeContent = "application/epub+zip";
    zip.addFile("mimetype", mimetypeContent, { uncompressed: true });
    fileEntries["mimetype"] = mimetypeContent;
    const containerXml = this.generateContainerXml();
    zip.addFile("META-INF/container.xml", containerXml);
    fileEntries["META-INF/container.xml"] = containerXml;
    const stylesCss = this.generateEpubStyles(project);
    zip.addFile("OEBPS/styles.css", stylesCss);
    fileEntries["OEBPS/styles.css"] = stylesCss;
    let coverFilename;
    let coverMediaType;
    if (project.metadata.coverImage) {
      coverFilename = "images/cover.jpg";
      coverMediaType = "image/jpeg";
      if (project.metadata.coverImage.startsWith("data:image/png;base64,")) {
        coverFilename = "images/cover.png";
        coverMediaType = "image/png";
        const base64Data = project.metadata.coverImage.replace(/^data:image\/png;base64,/, "");
        const binary = typeof Buffer !== "undefined" ? Buffer.from(base64Data, "base64") : new Uint8Array(atob(base64Data).split("").map((c) => c.charCodeAt(0)));
        zip.addFile(`OEBPS/${coverFilename}`, binary);
        fileEntries[`OEBPS/${coverFilename}`] = binary;
      } else if (project.metadata.coverImage.startsWith("data:image/jpeg;base64,")) {
        coverFilename = "images/cover.jpg";
        coverMediaType = "image/jpeg";
        const base64Data = project.metadata.coverImage.replace(/^data:image\/jpeg;base64,/, "");
        const binary = typeof Buffer !== "undefined" ? Buffer.from(base64Data, "base64") : new Uint8Array(atob(base64Data).split("").map((c) => c.charCodeAt(0)));
        zip.addFile(`OEBPS/${coverFilename}`, binary);
        fileEntries[`OEBPS/${coverFilename}`] = binary;
      }
    }
    const sectionFiles = [];
    project.sections.forEach((section, index) => {
      const padIndex = String(index + 1).padStart(2, "0");
      const filename2 = `section_${padIndex}_${section.slug || section.id}.xhtml`;
      const xhtml = this.generateSectionXhtml(section, project);
      zip.addFile(`OEBPS/sections/${filename2}`, xhtml);
      fileEntries[`OEBPS/sections/${filename2}`] = xhtml;
      sectionFiles.push({
        id: `sec_${padIndex}`,
        filename: `sections/${filename2}`,
        title: section.title,
        section
      });
    });
    const tocXhtml = this.generateNavXhtml(project, sectionFiles);
    zip.addFile("OEBPS/toc.xhtml", tocXhtml);
    fileEntries["OEBPS/toc.xhtml"] = tocXhtml;
    const tocNcx = this.generateNcx(project, sectionFiles);
    zip.addFile("OEBPS/toc.ncx", tocNcx);
    fileEntries["OEBPS/toc.ncx"] = tocNcx;
    const opfXml = this.generateOpf(project, sectionFiles, { coverFilename, coverMediaType });
    zip.addFile("OEBPS/content.opf", opfXml);
    fileEntries["OEBPS/content.opf"] = opfXml;
    const buffer = zip.build();
    const safeTitle = project.metadata.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const filename = `${safeTitle || "book"}.epub`;
    return {
      filename,
      buffer,
      fileEntries,
      warnings
    };
  }
  generateContainerXml() {
    return `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`.trim();
  }
  generateOpf(project, sections, coverInfo = {}) {
    const { metadata } = project;
    const modifiedTime = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
    return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${this.escapeXml(bookId)}</dc:identifier>
    <dc:title>${this.escapeXml(metadata.title)}</dc:title>
    <dc:language>${this.escapeXml(metadata.language || "en")}</dc:language>
    <meta property="dcterms:modified">${modifiedTime}</meta>
    ${coverInfo.coverFilename ? `<meta name="cover" content="cover-image"/>` : ""}
    ${metadata.authors.map((a) => `<dc:creator>${this.escapeXml(a)}</dc:creator>`).join(`
    `)}
    ${metadata.publisher ? `<dc:publisher>${this.escapeXml(metadata.publisher)}</dc:publisher>` : ""}
    ${metadata.publicationDate ? `<dc:date>${this.escapeXml(metadata.publicationDate)}</dc:date>` : ""}
    ${metadata.rights ? `<dc:rights>${this.escapeXml(metadata.rights)}</dc:rights>` : ""}
    ${metadata.description ? `<dc:description>${this.escapeXml(metadata.description)}</dc:description>` : ""}
  </metadata>

  <manifest>
    <!-- Stylesheet -->
    <item id="style" href="styles.css" media-type="text/css"/>

    <!-- EPUB 3 Navigation Document -->
    <item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>

    <!-- EPUB 2 NCX Fallback -->
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>

    ${coverInfo.coverFilename ? `<!-- Amazon KDP / EPUB 3 Cover Image -->
    <item id="cover-image" href="${coverInfo.coverFilename}" media-type="${coverInfo.coverMediaType || "image/jpeg"}" properties="cover-image"/>` : ""}

    <!-- Section Documents -->
    ${sections.map((s) => `<item id="${s.id}" href="${s.filename}" media-type="application/xhtml+xml"/>`).join(`
    `)}
  </manifest>

  <spine toc="ncx">
    ${sections.map((s) => `<itemref idref="${s.id}"/>`).join(`
    `)}
  </spine>
  ${coverInfo.coverFilename ? `
  <guide>
    <reference type="cover" title="Cover" href="${coverInfo.coverFilename}"/>
  </guide>` : ""}
</package>`.trim();
  }
  generateNavXhtml(project, sections) {
    const tocItems = sections.filter((s) => s.section.showInToc !== false);
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${project.metadata.language || "en"}" xml:lang="${project.metadata.language || "en"}">
<head>
  <meta charset="utf-8" />
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body epub:type="frontmatter">
  <nav epub:type="toc" id="toc">
    <h1 class="toc-title">Table of Contents</h1>
    <ol>
      ${tocItems.map((s) => `<li><a href="${s.filename}">${this.escapeXml(s.title)}</a></li>`).join(`
      `)}
    </ol>
  </nav>

  <nav epub:type="landmarks" hidden="hidden" style="display: none;">
    <h2>Landmarks</h2>
    <ol>
      ${sections.find((s) => s.section.type === "body") ? `<li><a epub:type="bodymatter" href="${sections.find((s) => s.section.type === "body")?.filename || ""}">Start of Content</a></li>` : ""}
      <li><a epub:type="toc" href="toc.xhtml">Table of Contents</a></li>
    </ol>
  </nav>
</body>
</html>`.trim();
  }
  generateNcx(project, sections) {
    const { metadata } = project;
    const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
    const tocItems = sections.filter((s) => s.section.showInToc !== false);
    let playOrder = 1;
    return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${this.escapeXml(bookId)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle>
    <text>${this.escapeXml(metadata.title)}</text>
  </docTitle>
  <docAuthor>
    <text>${this.escapeXml(metadata.authors.join(", "))}</text>
  </docAuthor>
  <navMap>
    ${tocItems.map((s) => {
      const currentOrder = playOrder++;
      return `
    <navPoint id="navPoint-${currentOrder}" playOrder="${currentOrder}">
      <navLabel>
        <text>${this.escapeXml(s.title)}</text>
      </navLabel>
      <content src="${s.filename}"/>
    </navPoint>`;
    }).join(`
    `)}
  </navMap>
</ncx>`.trim();
  }
  generateSectionXhtml(section, project) {
    const { metadata } = project;
    const epubType = this.resolveEpubType(section.subType);
    const dropCapSetting = project.theme?.dropCaps;
    const isChapter = section.dropCap ?? section.type === "body";
    const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith("smallcaps");
    const dropCapClass = isChapter ? isSmallCaps ? "has-drop-cap dropcap-smallcaps" : dropCapSetting?.style === "inline_bold" ? "has-drop-cap dropcap-inline" : "has-drop-cap dropcap-classic" : "";
    let contentHtml = section.htmlContent;
    if (isSmallCaps && dropCapSetting) {
      const count = dropCapSetting.style?.includes("5") ? 5 : 3;
      const isBold = !!dropCapSetting.style?.includes("bold");
      contentHtml = this.wrapLeadInWords(contentHtml, count, isBold);
    }
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${metadata.language || "en"}" xml:lang="${metadata.language || "en"}">
<head>
  <meta charset="utf-8" />
  <title>${this.escapeXml(section.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles.css" />
</head>
<body epub:type="${epubType}">
  <section class="folio-section folio-section-${section.subType} ${dropCapClass}" epub:type="${epubType}">
    ${this.generateSectionHeader(section, project)}
    <div class="section-content">
      ${contentHtml}
    </div>
  </section>
</body>
</html>`.trim();
  }
  wrapLeadInWords(html, wordCount, isBold) {
    if (!html || !wordCount)
      return html;
    const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let pMatch;
    while ((pMatch = pRegex.exec(html)) !== null) {
      const attrs = pMatch[1] || "";
      const pInner = pMatch[2] || "";
      if (/(?:paragraph-spacer|scene-break|inset-text|blockquote|align-center|align-right|align-block|no-indent)/i.test(attrs)) {
        continue;
      }
      const beforeHtml = html.substring(0, pMatch.index);
      const bqOpens = (beforeHtml.match(/<blockquote\b/gi) || []).length;
      const bqCloses = (beforeHtml.match(/<\/blockquote>/gi) || []).length;
      if (bqOpens > bqCloses)
        continue;
      const vposOpens = (beforeHtml.match(/<div\s+class="[^"]*(?:vpos-block|align-block|no-indent-block)[^"]*"/gi) || []).length;
      const divCloses = (beforeHtml.match(/<\/div>/gi) || []).length;
      if (vposOpens > 0 && vposOpens > divCloses)
        continue;
      const listOpens = (beforeHtml.match(/<(?:ul|ol|li)\b/gi) || []).length;
      const listCloses = (beforeHtml.match(/<\/(?:ul|ol|li)>/gi) || []).length;
      if (listOpens > listCloses)
        continue;
      const trimmedInner = pInner.trim();
      if (!trimmedInner || /^<(?:span\s+class="[^"]*(?:align-block|inset-text|no-indent-block)|figure\b|img\b|br\b)/i.test(trimmedInner)) {
        continue;
      }
      if (pInner.includes("chapter-lead-in-words"))
        return html;
      const pStartIndex = pMatch.index + pMatch[0].indexOf(">") + 1;
      const pEndIndex = pStartIndex + pInner.length;
      let wordsSeen = 0;
      let cutIndex = 0;
      let inTag = false;
      let inWord = false;
      let currentTag = "";
      const openTags = [];
      for (let i = 0;i < pInner.length; i++) {
        const ch = pInner[i];
        if (ch === "<") {
          inTag = true;
          currentTag = "<";
        } else if (ch === ">") {
          inTag = false;
          currentTag += ">";
          const closeMatch = currentTag.match(/^<\/([a-zA-Z0-9]+)\s*>$/);
          if (closeMatch) {
            const cName = closeMatch[1].toLowerCase();
            for (let k = openTags.length - 1;k >= 0; k--) {
              if (openTags[k].name === cName) {
                openTags.splice(k, 1);
                break;
              }
            }
          } else if (!/\/\s*>$/.test(currentTag)) {
            const openMatch = currentTag.match(/^<([a-zA-Z0-9]+)\b/);
            if (openMatch) {
              const oName = openMatch[1].toLowerCase();
              if (!["br", "hr", "img"].includes(oName)) {
                openTags.push({ name: oName, openTag: currentTag });
              }
            }
          }
          currentTag = "";
        } else if (inTag) {
          currentTag += ch;
        } else {
          if (/\s/.test(ch)) {
            if (inWord) {
              inWord = false;
              wordsSeen++;
              if (wordsSeen === wordCount) {
                cutIndex = i;
                break;
              }
            }
          } else {
            inWord = true;
          }
        }
      }
      if (inWord && wordsSeen < wordCount) {
        wordsSeen++;
        if (wordsSeen === wordCount) {
          cutIndex = pInner.length;
        }
      }
      if (cutIndex === 0) {
        cutIndex = pInner.length;
        openTags.length = 0;
      }
      const leadInPart = pInner.substring(0, cutIndex);
      const remainingPart = pInner.substring(cutIndex);
      const closingTags = openTags.slice().reverse().map((t) => `</${t.name}>`).join("");
      const reopeningTags = openTags.map((t) => t.openTag).join("");
      const spanClass = isBold ? "chapter-lead-in-words lead-in-bold" : "chapter-lead-in-words";
      const modifiedP = `<span class="${spanClass}">${leadInPart}${closingTags}</span>${reopeningTags}${remainingPart}`;
      return html.substring(0, pStartIndex) + modifiedP + html.substring(pEndIndex);
    }
    return html;
  }
  generateSectionHeader(section, project) {
    if (section.showTitleInPrint === false)
      return "";
    if (section.subType === "title_page" || section.subType === "copyright") {
      return "";
    }
    return `
      <header class="section-header${section.headerArt ? " has-header-art" : ""}">
        ${section.headerArt ? `<div class="chapter-header-art">${section.headerArt}</div>` : ""}
        <h1 class="chapter-title">${this.escapeXml(section.title)}</h1>
        ${section.subtitle ? `<h2 class="chapter-subtitle">${this.escapeXml(section.subtitle)}</h2>` : ""}
      </header>`;
  }
  resolveEpubType(subType) {
    switch (subType) {
      case "title_page":
        return "titlepage";
      case "copyright":
        return "copyright-page";
      case "dedication":
        return "dedication";
      case "epigraph":
        return "epigraph";
      case "table_of_contents":
        return "toc";
      case "foreword":
        return "foreword";
      case "preface":
        return "preface";
      case "prologue":
        return "prologue";
      case "chapter":
        return "chapter";
      case "part_banner":
        return "part";
      case "epilogue":
        return "epilogue";
      case "acknowledgments":
        return "acknowledgments";
      case "about_author":
        return "biography";
      case "afterword":
        return "afterword";
      case "appendix":
        return "appendix";
      case "colophon":
        return "colophon";
      default:
        return "chapter";
    }
  }
  generateEpubStyles(project) {
    return this.themeEngine.generateBaseStyles(project.theme);
  }
  escapeXml(str) {
    return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
  }
}

// src/engine/css-paged-media.ts
class CssPagedMediaCompiler {
  themeEngine;
  constructor() {
    this.themeEngine = new ThemeEngine;
  }
  compile(project) {
    const { theme, metadata } = project;
    const baseTypography = this.themeEngine.generateBaseStyles(theme);
    const pagedMediaRules = this.generatePagedMediaRules(theme, metadata);
    return `
${baseTypography}

${pagedMediaRules}
    `.trim();
  }
  generatePagedMediaRules(theme, metadata) {
    const { trim, margins, runningHeaders, pageNumbers } = theme;
    const bookTitleEscaped = this.escapeCssString(metadata.title);
    const authorNameEscaped = this.escapeCssString(metadata.authors.join(", "));
    const versoHeaderText = runningHeaders.versoContent === "book_title" ? `"${bookTitleEscaped}"` : runningHeaders.versoContent === "author_name" ? `"${authorNameEscaped}"` : runningHeaders.versoContent === "chapter_title" ? "string(chapter-title)" : runningHeaders.versoContent === "custom" ? `"${this.escapeCssString(runningHeaders.versoCustomText || "")}"` : "none";
    const rectoHeaderText = runningHeaders.rectoContent === "chapter_title" ? "string(chapter-title)" : runningHeaders.rectoContent === "book_title" ? `"${bookTitleEscaped}"` : runningHeaders.rectoContent === "author_name" ? `"${authorNameEscaped}"` : runningHeaders.rectoContent === "custom" ? `"${this.escapeCssString(runningHeaders.rectoCustomText || "")}"` : "none";
    const headerFontCss = runningHeaders.font ? runningHeaders.font.includes(",") || runningHeaders.font.includes('"') || runningHeaders.font.includes("'") ? runningHeaders.font : `"${runningHeaders.font}", var(--heading-font)` : "var(--header-font, var(--heading-font))";
    return `
/* ==========================================================================
   CSS PAGED MEDIA RULES (W3C Paged Media Module Level 3)
   ========================================================================== */

@page {
  size: ${trim.width} ${trim.height};
  marks: crop;
  bleed: ${trim.bleed || "0.125in"};
  margin-top: ${margins.top};
  margin-bottom: ${margins.bottom};

  /* Default bottom-center page counter if configured */
  ${pageNumbers.position === "footer_center" ? `
  @bottom-center {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
    padding-bottom: 0.25in;
  }
  ` : ""}
}

/* Verso (Left / Even) Pages */
@page :left {
  margin-left: ${margins.outer};
  margin-right: ${margins.inner}; /* Binding Gutter on Right */

  ${runningHeaders.enabled ? `
  @top-left {
    ${pageNumbers.position === "header_outer" ? `
    content: counter(page);
    font-family: var(--body-font);
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    color: #4b5563;
    padding-top: 0.22in;
    ` : "content: none;"}
  }

  @top-center {
    content: ${versoHeaderText};
    font-family: ${headerFontCss};
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    letter-spacing: ${runningHeaders.letterSpacing || "0.12em"};
    text-transform: uppercase;
    color: #4b5563;
    padding-top: 0.22in;
  }
  ` : `
  @top-left { content: none; }
  @top-center { content: none; }
  `}

  ${pageNumbers.position === "footer_outer" ? `
  @bottom-left {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
    padding-bottom: 0.25in;
  }
  @bottom-right {
    content: none;
  }
  ` : ""}
}

/* Recto (Right / Odd) Pages */
@page :right {
  margin-left: ${margins.inner}; /* Binding Gutter on Left */
  margin-right: ${margins.outer};

  ${runningHeaders.enabled ? `
  @top-center {
    content: ${rectoHeaderText};
    font-family: ${headerFontCss};
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    letter-spacing: ${runningHeaders.letterSpacing || "0.12em"};
    text-transform: uppercase;
    color: #4b5563;
    padding-top: 0.22in;
  }

  @top-right {
    ${pageNumbers.position === "header_outer" ? `
    content: counter(page);
    font-family: var(--body-font);
    font-size: ${runningHeaders.fontSize || "8.5pt"};
    color: #4b5563;
    padding-top: 0.22in;
    ` : "content: none;"}
  }
  ` : `
  @top-center { content: none; }
  @top-right { content: none; }
  `}

  ${pageNumbers.position === "footer_outer" ? `
  @bottom-right {
    content: counter(page);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-left {
    content: none;
  }
  ` : ""}
}

/* Blank Pages (created automatically by break-before: right) */
@page :blank {
  @top-left { content: none; }
  @top-center { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-center { content: none; }
  @bottom-right { content: none; }
}

/* Named Page for Section Title / Opening Pages */
@page chapter-page:first {
  @top-left { content: none; }
  @top-center { content: none; }
  @top-right { content: none; }
  ${pageNumbers.suppressOnFirstPageOfSection ? `
  @bottom-center { content: none; }
  @bottom-left { content: none; }
  @bottom-right { content: none; }
  ` : ""}
}

/* Front Matter Page Numbering (Roman Numerals or Suppressed) */
${pageNumbers.frontmatterFormat === "roman" ? `
@page frontmatter-page {
  size: ${trim.width} ${trim.height};
  margin-top: ${margins.top};
  margin-bottom: ${margins.bottom};

  ${pageNumbers.position === "footer_center" ? `
  @bottom-center {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  ` : ""}
}

@page frontmatter-page:left {
  margin-left: ${margins.outer};
  margin-right: ${margins.inner};
  ${pageNumbers.position === "footer_outer" ? `
  @bottom-left {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-right { content: none; }
  ` : ""}
}

@page frontmatter-page:right {
  margin-left: ${margins.inner};
  margin-right: ${margins.outer};
  ${pageNumbers.position === "footer_outer" ? `
  @bottom-right {
    content: counter(page, upper-roman);
    font-family: var(--body-font);
    font-size: 8.5pt;
    color: #4b5563;
  }
  @bottom-left { content: none; }
  ` : ""}
}

section.folio-section-type-frontmatter {
  page: frontmatter-page;
}
` : pageNumbers.frontmatterFormat === "none" ? `
section.folio-section-type-frontmatter {
  page: unnumbered-page;
}
` : ""}

/* String set mapping for dynamic running headers */
h1.chapter-title {
  string-set: chapter-title content();
}

/* Book Sections and Page Breaks */
section.folio-section {
  page: chapter-page;
}

section.section-break-right {
  break-before: right;
  page-break-before: right;
}

section.section-break-always {
  break-before: page;
  page-break-before: always;
}

/* Page Counter Reset on First Body Chapter */
${pageNumbers.startOnFirstChapter ? `
section.folio-first-body-chapter,
section.folio-section-type-body:first-of-type {
  counter-reset: page 1;
}
` : ""}

/* Suppress headers and footers on title, copyright, part banners, and unnumbered pages */
section.folio-section-title_page,
section.folio-section-half_title,
section.folio-section-copyright,
section.folio-section-part_banner {
  page: unnumbered-page;
}

@page unnumbered-page {
  @top-left { content: none; }
  @top-center { content: none; }
  @top-right { content: none; }
  @bottom-left { content: none; }
  @bottom-center { content: none; }
  @bottom-right { content: none; }
}

/* Paged.js Header Rule Accent */
${runningHeaders.ruleAbove || runningHeaders.rulePosition === "above" ? `
.pagedjs_margin-top-center,
.pagedjs_margin-top-left,
.pagedjs_margin-top-right {
  border-top: 0.5pt solid #d1d5db;
  padding-top: 4pt;
}
` : runningHeaders.showRule ? `
.pagedjs_margin-top-center-corner,
.pagedjs_margin-top-center {
  border-bottom: 0.5pt solid #d1d5db;
  padding-bottom: 4pt;
}
` : ""}

/* Paged.js Footer Rule Accent (above page numbers) */
${theme?.pageNumbers?.showRule ? `
.pagedjs_margin-bottom-center,
.pagedjs_margin-bottom-left,
.pagedjs_margin-bottom-right {
  border-top: 0.5pt solid #d1d5db;
  padding-top: 4pt;
}
` : ""}
`;
  }
  escapeCssString(str) {
    return (str || "").replace(/\\/g, "\\\\").replace(/"/g, "\\\"");
  }
}

// src/pipelines/pdf/paged-media-html.ts
class PagedMediaHtmlGenerator {
  pagedMediaCompiler;
  constructor() {
    this.pagedMediaCompiler = new CssPagedMediaCompiler;
  }
  generate(project, options = {}) {
    const {
      includePagedJsScript = true,
      pagedJsSourceUrl = "https://unpkg.com/pagedjs/dist/paged.polyfill.js",
      enablePreviewToolbar = true
    } = options;
    const printCss = this.pagedMediaCompiler.compile(project);
    const sectionsHtml = this.generateSectionsHtml(project);
    return `<!DOCTYPE html>
<html lang="${project.metadata.language || "en"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Arimo:ital,wght@0,400..700;1,400..700&family=Crimson+Pro:ital,wght@0,400..900;1,400..900&family=EB+Garamond:ital,wght@0,400..800;1,400..800&family=Gelasio:ital,wght@0,400..700;1,400..700&family=Inconsolata:wght@400..700&family=Inter:wght@400..800&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&family=Roboto+Mono:ital,wght@0,400..700;1,400..700&family=Tinos:ital,wght@0,400;0,700;1,400;1,700&display=swap" />
  <style id="folioforge-print-styles">
${printCss}
  </style>

  ${enablePreviewToolbar ? `
  <style id="folioforge-preview-ui-styles">
    /* Screen Preview Shell & Bookspread Staging */
    @media screen {
      body {
        background-color: #2b2e38;
        margin: 0;
        padding: 40px 0 80px 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        min-height: 100vh;
        box-sizing: border-box;
      }

      #folio-toolbar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 52px;
        background: #18191f;
        border-bottom: 1px solid #3f4251;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 0 20px;
        color: #f3f4f6;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        z-index: 9999;
        box-shadow: 0 2px 10px rgba(0,0,0,0.3);
      }

      .toolbar-left, .toolbar-right {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .toolbar-title {
        font-weight: 600;
        color: #e5e7eb;
        letter-spacing: 0.02em;
      }

      .toolbar-badge {
        background: #374151;
        color: #93c5fd;
        padding: 3px 8px;
        border-radius: 4px;
        font-size: 11px;
        font-weight: 500;
      }

      .toolbar-button {
        background: #374151;
        color: #f3f4f6;
        border: 1px solid #4b5563;
        padding: 6px 14px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 12px;
        font-weight: 500;
        transition: all 0.15s ease;
      }

      .toolbar-button:hover {
        background: #4b5563;
        border-color: #6b7280;
      }

      .toolbar-button.primary {
        background: #2563eb;
        border-color: #3b82f6;
      }

      .toolbar-button.primary:hover {
        background: #1d4ed8;
      }

      /* View mode segmented toggle in preview toolbar */
      .view-mode-group {
        display: inline-flex;
        background: #111827;
        border-radius: 6px;
        padding: 2px;
        gap: 2px;
        border: 1px solid #374151;
      }
      .view-mode-group .toolbar-button {
        background: transparent;
        border: none;
        border-radius: 4px;
        padding: 5px 10px;
        font-size: 11px;
      }
      .view-mode-group .toolbar-button.active {
        background: #2563eb;
        color: #ffffff;
      }
      .view-mode-group .toolbar-button:hover:not(.active) {
        background: rgba(255, 255, 255, 0.08);
      }

      /* Paged.js Generated Pages Base */
      .pagedjs_pages {
        display: flex;
        justify-content: center;
        align-items: flex-start;
        box-sizing: border-box;
      }

      .pagedjs_page {
        background: #ffffff;
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.45);
        border-radius: 1px;
        box-sizing: border-box;
        margin: 0;
        flex-shrink: 0;
      }

      /* 1. Spread Mode: Facing pages bound with center spine */
      body.view-mode-spread .pagedjs_pages,
      body.spread-mode .pagedjs_pages {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 0;
        max-width: calc(2 * ${project.theme.trim.width} + 24px);
        margin: 30px auto;
      }
      body.view-mode-spread .pagedjs_left_page,
      body.spread-mode .pagedjs_left_page {
        box-shadow: -8px 8px 24px rgba(0,0,0,0.35);
        border-right: 1px solid #d4d4d8;
        margin-bottom: 28px;
      }
      body.view-mode-spread .pagedjs_right_page,
      body.spread-mode .pagedjs_right_page {
        box-shadow: 8px 8px 24px rgba(0,0,0,0.35);
        margin-bottom: 28px;
      }
      body.view-mode-spread .pagedjs_first_page,
      body.spread-mode .pagedjs_first_page {
        margin-left: ${project.theme.trim.width};
      }

      /* 2. Dynamic Grid Mode: Uniform margins reflowing to window */
      body.view-mode-dynamic .pagedjs_pages {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 28px;
        max-width: 100%;
        margin: 30px auto;
      }
      body.view-mode-dynamic .pagedjs_page {
        box-shadow: 0 8px 24px rgba(0,0,0,0.35);
        margin: 0;
      }

      /* 3. Single Page Mode: Centered vertical stream */
      body.view-mode-single .pagedjs_pages {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 32px;
        margin: 30px auto;
      }
      body.view-mode-single .pagedjs_page {
        box-shadow: 0 8px 24px rgba(0,0,0,0.35);
        margin: 0;
      }
    }

    @media print {
      #folio-toolbar {
        display: none !important;
      }
    }
  </style>
  ` : ""}

  ${includePagedJsScript ? `<script src="${pagedJsSourceUrl}"></script>` : ""}
  <script>
    function setPreviewMode(mode) {
      document.body.classList.remove('view-mode-single', 'view-mode-spread', 'view-mode-dynamic', 'spread-mode');
      document.body.classList.add('view-mode-' + mode);
      if (mode === 'spread') document.body.classList.add('spread-mode');
      document.querySelectorAll('.view-mode-group .toolbar-button').forEach(function(b) {
        b.classList.toggle('active', b.id === 'btn-mode-' + mode);
      });
    }
  </script>
</head>
<body class="view-mode-spread spread-mode">
  ${enablePreviewToolbar ? `
  <div id="folio-toolbar">
    <div class="toolbar-left">
      <span class="toolbar-title">FolioForge Print Preview</span>
      <span class="toolbar-badge">${project.theme.trim.preset.replace("_", " ").toUpperCase()} (${project.theme.trim.width} × ${project.theme.trim.height})</span>
      <span class="toolbar-badge">Gutter: ${project.theme.margins.inner}</span>
    </div>
    <div class="toolbar-right">
      <div class="view-mode-group" role="radiogroup" aria-label="View Mode">
        <button class="toolbar-button" id="btn-mode-single" onclick="setPreviewMode('single')">Single</button>
        <button class="toolbar-button active" id="btn-mode-spread" onclick="setPreviewMode('spread')">Facing Spread</button>
        <button class="toolbar-button" id="btn-mode-dynamic" onclick="setPreviewMode('dynamic')">Dynamic Grid</button>
      </div>
      <button class="toolbar-button primary" onclick="window.print()">Print / Export PDF</button>
    </div>
  </div>
  ` : ""}

  <div id="book-content">
${sectionsHtml}
  </div>
</body>
</html>`;
  }
  generateSectionsHtml(project) {
    const { sections } = project;
    let isFirstBodySection = true;
    const dropCapSetting = project.theme?.dropCaps;
    return sections.map((section) => {
      const breakClass = section.pageBreakBefore === "right" ? "section-break-right" : section.pageBreakBefore === "always" ? "section-break-always" : "";
      const isChapter = section.dropCap ?? section.type === "body";
      const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith("smallcaps");
      const dropCapClass = isChapter && dropCapSetting?.enabled !== false ? isSmallCaps ? "has-drop-cap dropcap-smallcaps" : dropCapSetting?.style === "inline_bold" ? "has-drop-cap dropcap-inline" : "has-drop-cap dropcap-classic" : "";
      const typeClass = `folio-section-type-${section.type}`;
      let firstBodyClass = "";
      if (section.type === "body" && isFirstBodySection) {
        firstBodyClass = "folio-first-body-chapter";
        isFirstBodySection = false;
      }
      let content = section.htmlContent;
      if (section.subType === "table_of_contents" && (!content || !content.includes("toc-list"))) {
        content = this.renderTableOfContents(project);
      } else if (isSmallCaps && dropCapSetting) {
        const count = dropCapSetting.style?.includes("5") ? 5 : 3;
        const isBold = !!dropCapSetting.style?.includes("bold");
        content = this.wrapLeadInWords(content, count, isBold);
      }
      return `
    <!-- Section: ${this.escapeHtml(section.title)} (${section.type}/${section.subType}) -->
    <section id="${section.id}" class="folio-section folio-section-${section.subType} ${typeClass} ${firstBodyClass} ${breakClass} ${dropCapClass}">
      ${this.renderSectionHeader(section, project)}
      <div class="section-content">
        ${content}
      </div>
    </section>
      `;
    }).join(`
`);
  }
  wrapLeadInWords(html, wordCount, isBold) {
    if (!html || !wordCount)
      return html;
    const pRegex = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
    let pMatch;
    while ((pMatch = pRegex.exec(html)) !== null) {
      const attrs = pMatch[1] || "";
      const pInner = pMatch[2] || "";
      if (/(?:paragraph-spacer|scene-break|inset-text|blockquote|align-center|align-right|align-block|no-indent)/i.test(attrs)) {
        continue;
      }
      const beforeHtml = html.substring(0, pMatch.index);
      const bqOpens = (beforeHtml.match(/<blockquote\b/gi) || []).length;
      const bqCloses = (beforeHtml.match(/<\/blockquote>/gi) || []).length;
      if (bqOpens > bqCloses)
        continue;
      const vposOpens = (beforeHtml.match(/<div\s+class="[^"]*(?:vpos-block|align-block|no-indent-block)[^"]*"/gi) || []).length;
      const divCloses = (beforeHtml.match(/<\/div>/gi) || []).length;
      if (vposOpens > 0 && vposOpens > divCloses)
        continue;
      const listOpens = (beforeHtml.match(/<(?:ul|ol|li)\b/gi) || []).length;
      const listCloses = (beforeHtml.match(/<\/(?:ul|ol|li)>/gi) || []).length;
      if (listOpens > listCloses)
        continue;
      const trimmedInner = pInner.trim();
      if (!trimmedInner || /^<(?:span\s+class="[^"]*(?:align-block|inset-text|no-indent-block)|figure\b|img\b|br\b)/i.test(trimmedInner)) {
        continue;
      }
      if (pInner.includes("chapter-lead-in-words"))
        return html;
      const pStartIndex = pMatch.index + pMatch[0].indexOf(">") + 1;
      const pEndIndex = pStartIndex + pInner.length;
      let wordsSeen = 0;
      let cutIndex = 0;
      let inTag = false;
      let inWord = false;
      let currentTag = "";
      const openTags = [];
      for (let i = 0;i < pInner.length; i++) {
        const ch = pInner[i];
        if (ch === "<") {
          inTag = true;
          currentTag = "<";
        } else if (ch === ">") {
          inTag = false;
          currentTag += ">";
          const closeMatch = currentTag.match(/^<\/([a-zA-Z0-9]+)\s*>$/);
          if (closeMatch) {
            const cName = closeMatch[1].toLowerCase();
            for (let k = openTags.length - 1;k >= 0; k--) {
              if (openTags[k].name === cName) {
                openTags.splice(k, 1);
                break;
              }
            }
          } else if (!/\/\s*>$/.test(currentTag)) {
            const openMatch = currentTag.match(/^<([a-zA-Z0-9]+)\b/);
            if (openMatch) {
              const oName = openMatch[1].toLowerCase();
              if (!["br", "hr", "img"].includes(oName)) {
                openTags.push({ name: oName, openTag: currentTag });
              }
            }
          }
          currentTag = "";
        } else if (inTag) {
          currentTag += ch;
        } else {
          if (/\s/.test(ch)) {
            if (inWord) {
              inWord = false;
              wordsSeen++;
              if (wordsSeen === wordCount) {
                cutIndex = i;
                break;
              }
            }
          } else {
            inWord = true;
          }
        }
      }
      if (inWord && wordsSeen < wordCount) {
        wordsSeen++;
        if (wordsSeen === wordCount) {
          cutIndex = pInner.length;
        }
      }
      if (cutIndex === 0) {
        cutIndex = pInner.length;
        openTags.length = 0;
      }
      const leadInPart = pInner.substring(0, cutIndex);
      const remainingPart = pInner.substring(cutIndex);
      const closingTags = openTags.slice().reverse().map((t) => `</${t.name}>`).join("");
      const reopeningTags = openTags.map((t) => t.openTag).join("");
      const spanClass = isBold ? "chapter-lead-in-words lead-in-bold" : "chapter-lead-in-words";
      const modifiedP = `<span class="${spanClass}">${leadInPart}${closingTags}</span>${reopeningTags}${remainingPart}`;
      return html.substring(0, pStartIndex) + modifiedP + html.substring(pEndIndex);
    }
    return html;
  }
  renderSectionHeader(section, project) {
    if (section.showTitleInPrint === false)
      return "";
    if (section.subType === "title_page" || section.subType === "copyright" || section.subType === "part_banner" || section.subType === "table_of_contents") {
      return "";
    }
    return `
      <header class="section-header${section.headerArt ? " has-header-art" : ""}">
        ${section.headerArt ? `<div class="chapter-header-art">${section.headerArt}</div>` : ""}
        <h1 class="chapter-title">${this.escapeHtml(section.title)}</h1>
        ${section.subtitle ? `<h2 class="chapter-subtitle">${this.escapeHtml(section.subtitle)}</h2>` : ""}
      </header>`;
  }
  renderTableOfContents(project) {
    const includeParts = project.theme.toc?.includePartBreakers ?? true;
    const tocTitle = project.theme.toc?.title || "Contents";
    const entries = project.sections.filter((sec) => {
      if (!sec.showInToc)
        return false;
      if (sec.subType === "table_of_contents" || sec.subType === "title_page" || sec.subType === "copyright")
        return false;
      if (sec.subType === "part_banner" && !includeParts)
        return false;
      return true;
    }).map((sec) => {
      if (sec.subType === "part_banner") {
        return `      <li class="toc-entry toc-part-banner">
        <span class="toc-text">${this.escapeHtml(sec.title)}</span>
      </li>`;
      }
      return `      <li class="toc-entry">
        <a class="toc-link" href="#${sec.id}">
          <span class="toc-text">${this.escapeHtml(sec.title)}</span>
          <span class="toc-leader"></span>
          <span class="toc-page"></span>
        </a>
      </li>`;
    }).join(`
`);
    return `
      <div class="toc-container">
        <h1 class="toc-title">${this.escapeHtml(tocTitle)}</h1>
        <ul class="toc-list">
${entries}
        </ul>
      </div>`;
  }
  escapeHtml(str) {
    return (str || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  }
}

// cli/kerning-cli.ts
function runCliBuild(options) {
  const { inputPath, outputDir } = options;
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Input file not found: ${inputPath}`);
  }
  const rawContent = fs.readFileSync(inputPath, "utf8");
  let project;
  if (inputPath.endsWith(".json") || inputPath.endsWith(".kerning")) {
    const parsed = JSON.parse(rawContent);
    const validation = validateAndNormalizeBookProject(parsed);
    if (!validation.valid) {
      console.warn("Project validation warnings:", validation.issues);
    }
    project = validation.project;
  } else if (inputPath.endsWith(".md") || inputPath.endsWith(".markdown")) {
    const parser = new MarkdownParser;
    project = parser.parseToProject(rawContent);
  } else {
    throw new Error(`Unsupported input format: ${inputPath}. Use .json, .kerning, or .md`);
  }
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  console.log(`[Kerning] Building EPUB 3 for "${project.metadata.title}"...`);
  const epubBuilder = new EpubBuilder;
  const epubResult = epubBuilder.build(project);
  const epubPath = path.join(outputDir, epubResult.filename);
  fs.writeFileSync(epubPath, Buffer.from(epubResult.buffer));
  console.log(`[Kerning] EPUB output created at: ${epubPath} (${epubResult.buffer.length} bytes)`);
  console.log(`[Kerning] Generating CSS Paged Media Print Preview (${project.theme.trim.preset})...`);
  const htmlGen = new PagedMediaHtmlGenerator;
  const htmlContent = htmlGen.generate(project);
  const safeTitle = project.metadata.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const htmlPreviewPath = path.join(outputDir, `${safeTitle}-print-preview.html`);
  fs.writeFileSync(htmlPreviewPath, htmlContent, "utf8");
  console.log(`[Kerning] Print layout preview created at: ${htmlPreviewPath}`);
  return { epubPath, htmlPreviewPath, project };
}
var isDirectCli = Boolean(process.argv[1] && (process.argv[1].endsWith("kerning-cli.js") || process.argv[1].endsWith("kerning-cli.ts") || process.argv[1].endsWith("folioforge-cli.js") || process.argv[1].endsWith("folioforge-cli.ts") || path.basename(process.argv[1]) === "kerning" || path.basename(process.argv[1]) === "kerning.cmd" || path.basename(process.argv[1]) === "kerning.ps1" || path.basename(process.argv[1]) === "folioforge" || path.basename(process.argv[1]) === "folioforge.cmd" || path.basename(process.argv[1]) === "folioforge.ps1"));
if (isDirectCli) {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log(`Kerning CLI - The Easy Book Formatter

Usage:
  kerning build <input-file.json|input-file.md> [--out <output-dir>]
  node dist/cli/kerning-cli.js build <input-file.json|input-file.md> [--out <output-dir>]

Options:
  -o, --out <dir>   Output directory (default: "output")
  -h, --help        Show this help message
  -v, --version     Show version number
`);
    process.exit(0);
  }
  if (args.includes("--version") || args.includes("-v")) {
    console.log("0.1.0");
    process.exit(0);
  }
  let outDir = "output";
  for (let i = 0;i < args.length; i++) {
    if (args[i] === "--out" || args[i] === "-o") {
      if (args[i + 1] && !args[i + 1].startsWith("-")) {
        outDir = args[i + 1];
      }
    } else if (args[i].startsWith("--out=")) {
      outDir = args[i].substring("--out=".length);
    }
  }
  const positionalArgs = args.filter((arg, i) => {
    if (arg.startsWith("-"))
      return false;
    if (i > 0 && (args[i - 1] === "--out" || args[i - 1] === "-o"))
      return false;
    return true;
  });
  let inputArg = positionalArgs[0] || "src/sample/sample-project.json";
  if (inputArg === "build") {
    inputArg = positionalArgs[1] || "src/sample/sample-project.json";
  }
  try {
    runCliBuild({ inputPath: inputArg, outputDir: outDir });
  } catch (err) {
    console.error("[Kerning Error]:", err.message);
    process.exit(1);
  }
}
export {
  runCliBuild
};
