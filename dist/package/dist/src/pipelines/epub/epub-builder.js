/**
 * FolioForge - EPUB 3 Builder & Compiler
 *
 * Compiles a BookProject into a validated EPUB 3 package:
 * - Uncompressed mimetype entry at offset 0
 * - META-INF/container.xml
 * - OEBPS/content.opf (Dublin Core metadata, Amazon KDP / E-Reader cover metadata, manifest, spine)
 * - OEBPS/toc.xhtml (EPUB 3 Navigation Document & Landmarks)
 * - OEBPS/toc.ncx (EPUB 2 / E-Reader NCX backward compatibility)
 * - OEBPS/styles.css (Responsive typographic styling)
 * - OEBPS/sections/*.xhtml (Strict XHTML 5 documents)
 */
import { ThemeEngine } from '../../engine/theme-engine.js';
import { ZipPackager } from './zip-packager.js';
export class EpubBuilder {
    themeEngine;
    constructor() {
        this.themeEngine = new ThemeEngine();
    }
    /**
     * Compiles the BookProject into a complete EPUB 3 binary archive.
     */
    build(project) {
        const warnings = [];
        const zip = new ZipPackager();
        const fileEntries = {};
        // 1. mimetype (MUST be first, uncompressed)
        const mimetypeContent = 'application/epub+zip';
        zip.addFile('mimetype', mimetypeContent, { uncompressed: true });
        fileEntries['mimetype'] = mimetypeContent;
        // 2. META-INF/container.xml
        const containerXml = this.generateContainerXml();
        zip.addFile('META-INF/container.xml', containerXml);
        fileEntries['META-INF/container.xml'] = containerXml;
        // 3. OEBPS/styles.css
        const stylesCss = this.generateEpubStyles(project);
        zip.addFile('OEBPS/styles.css', stylesCss);
        fileEntries['OEBPS/styles.css'] = stylesCss;
        // Optional Cover Image for Amazon KDP / EPUB 3
        let coverFilename;
        let coverMediaType;
        if (project.metadata.coverImage) {
            coverFilename = 'images/cover.jpg';
            coverMediaType = 'image/jpeg';
            if (project.metadata.coverImage.startsWith('data:image/png;base64,')) {
                coverFilename = 'images/cover.png';
                coverMediaType = 'image/png';
                const base64Data = project.metadata.coverImage.replace(/^data:image\/png;base64,/, '');
                const binary = typeof Buffer !== 'undefined'
                    ? Buffer.from(base64Data, 'base64')
                    : new Uint8Array(atob(base64Data).split('').map(c => c.charCodeAt(0)));
                zip.addFile(`OEBPS/${coverFilename}`, binary);
                fileEntries[`OEBPS/${coverFilename}`] = binary;
            }
            else if (project.metadata.coverImage.startsWith('data:image/jpeg;base64,')) {
                coverFilename = 'images/cover.jpg';
                coverMediaType = 'image/jpeg';
                const base64Data = project.metadata.coverImage.replace(/^data:image\/jpeg;base64,/, '');
                const binary = typeof Buffer !== 'undefined'
                    ? Buffer.from(base64Data, 'base64')
                    : new Uint8Array(atob(base64Data).split('').map(c => c.charCodeAt(0)));
                zip.addFile(`OEBPS/${coverFilename}`, binary);
                fileEntries[`OEBPS/${coverFilename}`] = binary;
            }
        }
        // 4. Section XHTML documents
        const sectionFiles = [];
        project.sections.forEach((section, index) => {
            const padIndex = String(index + 1).padStart(2, '0');
            const filename = `section_${padIndex}_${section.slug || section.id}.xhtml`;
            const xhtml = this.generateSectionXhtml(section, project);
            zip.addFile(`OEBPS/sections/${filename}`, xhtml);
            fileEntries[`OEBPS/sections/${filename}`] = xhtml;
            sectionFiles.push({
                id: `sec_${padIndex}`,
                filename: `sections/${filename}`,
                title: section.title,
                section
            });
        });
        // 5. OEBPS/toc.xhtml (EPUB 3 Navigation Document)
        const tocXhtml = this.generateNavXhtml(project, sectionFiles);
        zip.addFile('OEBPS/toc.xhtml', tocXhtml);
        fileEntries['OEBPS/toc.xhtml'] = tocXhtml;
        // 6. OEBPS/toc.ncx (EPUB 2 NCX Fallback)
        const tocNcx = this.generateNcx(project, sectionFiles);
        zip.addFile('OEBPS/toc.ncx', tocNcx);
        fileEntries['OEBPS/toc.ncx'] = tocNcx;
        // 7. OEBPS/content.opf (Package Document)
        const opfXml = this.generateOpf(project, sectionFiles, { coverFilename, coverMediaType });
        zip.addFile('OEBPS/content.opf', opfXml);
        fileEntries['OEBPS/content.opf'] = opfXml;
        const buffer = zip.build();
        const safeTitle = project.metadata.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        const filename = `${safeTitle || 'book'}.epub`;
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
        const modifiedTime = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
        return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${this.escapeXml(bookId)}</dc:identifier>
    <dc:title>${this.escapeXml(metadata.title)}</dc:title>
    <dc:language>${this.escapeXml(metadata.language || 'en')}</dc:language>
    <meta property="dcterms:modified">${modifiedTime}</meta>
    ${coverInfo.coverFilename ? `<meta name="cover" content="cover-image"/>` : ''}
    ${metadata.authors.map(a => `<dc:creator>${this.escapeXml(a)}</dc:creator>`).join('\n    ')}
    ${metadata.publisher ? `<dc:publisher>${this.escapeXml(metadata.publisher)}</dc:publisher>` : ''}
    ${metadata.publicationDate ? `<dc:date>${this.escapeXml(metadata.publicationDate)}</dc:date>` : ''}
    ${metadata.rights ? `<dc:rights>${this.escapeXml(metadata.rights)}</dc:rights>` : ''}
    ${metadata.description ? `<dc:description>${this.escapeXml(metadata.description)}</dc:description>` : ''}
  </metadata>

  <manifest>
    <!-- Stylesheet -->
    <item id="style" href="styles.css" media-type="text/css"/>

    <!-- EPUB 3 Navigation Document -->
    <item id="nav" href="toc.xhtml" media-type="application/xhtml+xml" properties="nav"/>

    <!-- EPUB 2 NCX Fallback -->
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>

    ${coverInfo.coverFilename ? `<!-- Amazon KDP / EPUB 3 Cover Image -->\n    <item id="cover-image" href="${coverInfo.coverFilename}" media-type="${coverInfo.coverMediaType || 'image/jpeg'}" properties="cover-image"/>` : ''}

    <!-- Section Documents -->
    ${sections.map(s => `<item id="${s.id}" href="${s.filename}" media-type="application/xhtml+xml"/>`).join('\n    ')}
  </manifest>

  <spine toc="ncx">
    ${sections.map(s => `<itemref idref="${s.id}"/>`).join('\n    ')}
  </spine>
  ${coverInfo.coverFilename ? `
  <guide>
    <reference type="cover" title="Cover" href="${coverInfo.coverFilename}"/>
  </guide>` : ''}
</package>`.trim();
    }
    generateNavXhtml(project, sections) {
        const tocItems = sections.filter(s => s.section.showInToc !== false);
        return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${project.metadata.language || 'en'}" xml:lang="${project.metadata.language || 'en'}">
<head>
  <meta charset="utf-8" />
  <title>Table of Contents</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body epub:type="frontmatter">
  <nav epub:type="toc" id="toc">
    <h1 class="toc-title">Table of Contents</h1>
    <ol>
      ${tocItems.map(s => `<li><a href="${s.filename}">${this.escapeXml(s.title)}</a></li>`).join('\n      ')}
    </ol>
  </nav>

  <nav epub:type="landmarks" hidden="hidden" style="display: none;">
    <h2>Landmarks</h2>
    <ol>
      ${sections.find(s => s.section.type === 'body') ? `<li><a epub:type="bodymatter" href="${sections.find(s => s.section.type === 'body')?.filename || ''}">Start of Content</a></li>` : ''}
      <li><a epub:type="toc" href="toc.xhtml">Table of Contents</a></li>
    </ol>
  </nav>
</body>
</html>`.trim();
    }
    generateNcx(project, sections) {
        const { metadata } = project;
        const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
        const tocItems = sections.filter(s => s.section.showInToc !== false);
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
    <text>${this.escapeXml(metadata.authors.join(', '))}</text>
  </docAuthor>
  <navMap>
    ${tocItems.map(s => {
            const currentOrder = playOrder++;
            return `
    <navPoint id="navPoint-${currentOrder}" playOrder="${currentOrder}">
      <navLabel>
        <text>${this.escapeXml(s.title)}</text>
      </navLabel>
      <content src="${s.filename}"/>
    </navPoint>`;
        }).join('\n    ')}
  </navMap>
</ncx>`.trim();
    }
    generateSectionXhtml(section, project) {
        const { metadata } = project;
        const epubType = this.resolveEpubType(section.subType);
        const dropCapSetting = project.theme?.dropCaps;
        const isChapter = section.dropCap ?? (section.type === 'body');
        const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith('smallcaps');
        const dropCapClass = isChapter ? (isSmallCaps ? 'has-drop-cap dropcap-smallcaps' : (dropCapSetting?.style === 'inline_bold' ? 'has-drop-cap dropcap-inline' : 'has-drop-cap dropcap-classic')) : '';
        let contentHtml = section.htmlContent;
        if (isSmallCaps && dropCapSetting) {
            const count = dropCapSetting.style?.includes('5') ? 5 : 3;
            const isBold = !!dropCapSetting.style?.includes('bold');
            contentHtml = this.wrapLeadInWords(contentHtml, count, isBold);
        }
        return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${metadata.language || 'en'}" xml:lang="${metadata.language || 'en'}">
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
            const attrs = pMatch[1] || '';
            const pInner = pMatch[2] || '';
            // Skip spacers, scene breaks, insets, no-indent, or aligned paragraphs
            if (/(?:paragraph-spacer|scene-break|inset-text|blockquote|align-center|align-right|align-block|no-indent)/i.test(attrs)) {
                continue;
            }
            // Skip if this <p> is inside a blockquote, vpos-block, no-indent-block, or align-block container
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
            // Skip if paragraph starts with an alignment span, inset span, no-indent span, figure, or has no text words
            const trimmedInner = pInner.trim();
            if (!trimmedInner || /^<(?:span\s+class="[^"]*(?:align-block|inset-text|no-indent-block)|figure\b|img\b|br\b)/i.test(trimmedInner)) {
                continue;
            }
            if (pInner.includes('chapter-lead-in-words'))
                return html;
            const pStartIndex = pMatch.index + pMatch[0].indexOf('>') + 1;
            const pEndIndex = pStartIndex + pInner.length;
            let wordsSeen = 0;
            let cutIndex = 0;
            let inTag = false;
            let inWord = false;
            let currentTag = '';
            const openTags = [];
            for (let i = 0; i < pInner.length; i++) {
                const ch = pInner[i];
                if (ch === '<') {
                    inTag = true;
                    currentTag = '<';
                }
                else if (ch === '>') {
                    inTag = false;
                    currentTag += '>';
                    const closeMatch = currentTag.match(/^<\/([a-zA-Z0-9]+)\s*>$/);
                    if (closeMatch) {
                        const cName = closeMatch[1].toLowerCase();
                        for (let k = openTags.length - 1; k >= 0; k--) {
                            if (openTags[k].name === cName) {
                                openTags.splice(k, 1);
                                break;
                            }
                        }
                    }
                    else if (!/\/\s*>$/.test(currentTag)) {
                        const openMatch = currentTag.match(/^<([a-zA-Z0-9]+)\b/);
                        if (openMatch) {
                            const oName = openMatch[1].toLowerCase();
                            if (!['br', 'hr', 'img'].includes(oName)) {
                                openTags.push({ name: oName, openTag: currentTag });
                            }
                        }
                    }
                    currentTag = '';
                }
                else if (inTag) {
                    currentTag += ch;
                }
                else {
                    if (/\s/.test(ch)) {
                        if (inWord) {
                            inWord = false;
                            wordsSeen++;
                            if (wordsSeen === wordCount) {
                                cutIndex = i;
                                break;
                            }
                        }
                    }
                    else {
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
            const closingTags = openTags.slice().reverse().map(t => `</${t.name}>`).join('');
            const reopeningTags = openTags.map(t => t.openTag).join('');
            const spanClass = isBold ? 'chapter-lead-in-words lead-in-bold' : 'chapter-lead-in-words';
            const modifiedP = `<span class="${spanClass}">${leadInPart}${closingTags}</span>${reopeningTags}${remainingPart}`;
            return html.substring(0, pStartIndex) + modifiedP + html.substring(pEndIndex);
        }
        return html;
    }
    generateSectionHeader(section, project) {
        if (section.showTitleInPrint === false)
            return '';
        if (section.subType === 'title_page' || section.subType === 'copyright') {
            return '';
        }
        return `
      <header class="section-header${section.headerArt ? ' has-header-art' : ''}">
        ${section.headerArt ? `<div class="chapter-header-art">${section.headerArt}</div>` : ''}
        <h1 class="chapter-title">${this.escapeXml(section.title)}</h1>
        ${section.subtitle ? `<h2 class="chapter-subtitle">${this.escapeXml(section.subtitle)}</h2>` : ''}
      </header>`;
    }
    resolveEpubType(subType) {
        switch (subType) {
            case 'title_page': return 'titlepage';
            case 'copyright': return 'copyright-page';
            case 'dedication': return 'dedication';
            case 'epigraph': return 'epigraph';
            case 'table_of_contents': return 'toc';
            case 'foreword': return 'foreword';
            case 'preface': return 'preface';
            case 'prologue': return 'prologue';
            case 'chapter': return 'chapter';
            case 'part_banner': return 'part';
            case 'epilogue': return 'epilogue';
            case 'acknowledgments': return 'acknowledgments';
            case 'about_author': return 'biography';
            case 'afterword': return 'afterword';
            case 'appendix': return 'appendix';
            case 'colophon': return 'colophon';
            default: return 'chapter';
        }
    }
    generateEpubStyles(project) {
        return this.themeEngine.generateBaseStyles(project.theme);
    }
    escapeXml(str) {
        return (str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }
}
//# sourceMappingURL=epub-builder.js.map