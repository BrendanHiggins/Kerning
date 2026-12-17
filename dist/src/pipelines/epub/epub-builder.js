/**
 * FolioForge - EPUB 3 Builder & Compiler
 *
 * Compiles a BookProject into a validated EPUB 3 package:
 * - Uncompressed mimetype entry at offset 0 (DEFLATE on all other compressibles)
 * - META-INF/container.xml
 * - OEBPS/cover.xhtml + OEBPS/images/* (extracted & SVG-wrapped full-bleed cover/title art)
 * - OEBPS/fonts/* (embedded @font-face packages)
 * - OEBPS/content.opf (Dublin Core metadata, Amazon KDP / E-Reader cover metadata, manifest, spine, guide)
 * - OEBPS/toc.xhtml (EPUB 3 clickable hierarchical Navigation Document & Landmarks, optionally in spine)
 * - OEBPS/toc.ncx (EPUB 2 / E-Reader hierarchical NCX backward compatibility)
 * - OEBPS/styles.css (Static, Dark-Mode-safe e-reader CSS)
 * - OEBPS/sections/*.xhtml (Strict XML-valid XHTML 5 documents)
 */
import { ThemeEngine } from '../../engine/theme-engine.js';
import { applyMicroTypography } from '../../engine/micro-typography.js';
import { ZipPackager } from './zip-packager.js';
const HTML_TO_XML_ENTITIES = {
    nbsp: '&#160;',
    iexcl: '&#161;',
    cent: '&#162;',
    pound: '&#163;',
    curren: '&#164;',
    yen: '&#165;',
    brvbar: '&#166;',
    sect: '&#167;',
    uml: '&#168;',
    copy: '&#169;',
    ordf: '&#170;',
    laquo: '&#171;',
    not: '&#172;',
    shy: '&#173;',
    reg: '&#174;',
    macr: '&#175;',
    deg: '&#176;',
    plusmn: '&#177;',
    sup2: '&#178;',
    sup3: '&#179;',
    acute: '&#180;',
    micro: '&#181;',
    para: '&#182;',
    middot: '&#183;',
    cedil: '&#184;',
    sup1: '&#185;',
    ordm: '&#186;',
    raquo: '&#187;',
    frac14: '&#188;',
    frac12: '&#189;',
    frac34: '&#190;',
    iquest: '&#191;',
    Agrave: '&#192;',
    Aacute: '&#193;',
    Acirc: '&#194;',
    Atilde: '&#195;',
    Auml: '&#196;',
    Aring: '&#197;',
    AElig: '&#198;',
    Ccedil: '&#199;',
    Egrave: '&#200;',
    Eacute: '&#201;',
    Ecirc: '&#202;',
    Euml: '&#203;',
    Igrave: '&#204;',
    Iacute: '&#205;',
    Icirc: '&#206;',
    Iuml: '&#207;',
    ETH: '&#208;',
    Ntilde: '&#209;',
    Ograve: '&#210;',
    Oacute: '&#211;',
    Ocirc: '&#212;',
    Otilde: '&#213;',
    Ouml: '&#214;',
    times: '&#215;',
    Oslash: '&#216;',
    Ugrave: '&#217;',
    Uacute: '&#218;',
    Ucirc: '&#219;',
    Uuml: '&#220;',
    Yacute: '&#221;',
    THORN: '&#222;',
    szlig: '&#223;',
    agrave: '&#224;',
    aacute: '&#225;',
    acirc: '&#226;',
    atilde: '&#227;',
    auml: '&#228;',
    aring: '&#229;',
    aelig: '&#230;',
    ccedil: '&#231;',
    egrave: '&#232;',
    eacute: '&#233;',
    ecirc: '&#234;',
    euml: '&#235;',
    igrave: '&#236;',
    iacute: '&#237;',
    icirc: '&#238;',
    iuml: '&#239;',
    eth: '&#240;',
    ntilde: '&#241;',
    ograve: '&#242;',
    oacute: '&#243;',
    ocirc: '&#244;',
    otilde: '&#245;',
    ouml: '&#246;',
    divide: '&#247;',
    oslash: '&#248;',
    ugrave: '&#249;',
    uacute: '&#250;',
    ucirc: '&#251;',
    uuml: '&#252;',
    yacute: '&#253;',
    thorn: '&#254;',
    yuml: '&#255;',
    OElig: '&#338;',
    oelig: '&#339;',
    Scaron: '&#352;',
    scaron: '&#353;',
    Yuml: '&#376;',
    fnof: '&#402;',
    circ: '&#710;',
    tilde: '&#732;',
    ensp: '&#8194;',
    emsp: '&#8195;',
    thinsp: '&#8201;',
    zwnj: '&#8204;',
    zwj: '&#8205;',
    lrm: '&#8206;',
    rlm: '&#8207;',
    ndash: '&#8211;',
    mdash: '&#8212;',
    lsquo: '&#8216;',
    rsquo: '&#8217;',
    sbquo: '&#8218;',
    ldquo: '&#8220;',
    rdquo: '&#8221;',
    bdquo: '&#8222;',
    dagger: '&#8224;',
    Dagger: '&#8225;',
    ddagger: '&#8225;',
    bull: '&#8226;',
    hellip: '&#8230;',
    permil: '&#8240;',
    prime: '&#8242;',
    Prime: '&#8243;',
    lsaquo: '&#8249;',
    rsaquo: '&#8250;',
    oline: '&#8254;',
    frasl: '&#8260;',
    euro: '&#8364;',
    trade: '&#8482;',
    larr: '&#8592;',
    uarr: '&#8593;',
    rarr: '&#8594;',
    darr: '&#8595;',
    harr: '&#8596;',
    minus: '&#8722;',
    le: '&#8804;',
    ge: '&#8805;',
    ne: '&#8800;',
    asymp: '&#8776;',
    infin: '&#8734;',
    loz: '&#9674;',
    spades: '&#9824;',
    clubs: '&#9827;',
    hearts: '&#9829;',
    diams: '&#9830;'
};
const XML_CORE_ENTITIES = new Set(['amp', 'lt', 'gt', 'quot', 'apos']);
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
        // Image registry shared across cover + sections
        const packagedImages = [];
        const imageCache = new Map();
        let imageCounter = 1;
        const registerImageBinary = (cacheKey, bytes, mediaType, ext, explicitFilename, explicitId) => {
            const existing = imageCache.get(cacheKey);
            if (existing)
                return existing;
            const dims = this.getImageDimensions(bytes, mediaType);
            const id = explicitId || `img_${String(imageCounter).padStart(2, '0')}`;
            const href = explicitFilename || `images/img_${String(imageCounter).padStart(2, '0')}.${ext}`;
            if (!explicitFilename)
                imageCounter++;
            const entry = {
                id,
                href,
                mediaType,
                width: dims.width,
                height: dims.height
            };
            imageCache.set(cacheKey, entry);
            packagedImages.push(entry);
            zip.addFile(`OEBPS/${href}`, bytes);
            fileEntries[`OEBPS/${href}`] = bytes;
            return entry;
        };
        const packageImageSource = (rawSrc, preferredName, preferredId) => {
            const resolved = this.resolveImageBytes(rawSrc, project);
            if (!resolved)
                return null;
            const cacheKey = `${resolved.mediaType}:${resolved.bytes.length}:${this.quickBytesDigest(resolved.bytes)}`;
            const explicitHref = preferredName ? `images/${preferredName}.${resolved.ext}` : undefined;
            return registerImageBinary(cacheKey, resolved.bytes, resolved.mediaType, resolved.ext, explicitHref, preferredId);
        };
        // 3. Optional Full-Page Cover Image (cover-image + OEBPS/cover.xhtml)
        let coverImage = null;
        if (project.metadata.coverImage) {
            const resolvedCover = this.resolveImageBytes(project.metadata.coverImage, project);
            if (resolvedCover) {
                const dims = this.getImageDimensions(resolvedCover.bytes, resolvedCover.mediaType);
                const coverHref = `images/cover.${resolvedCover.ext}`;
                coverImage = {
                    id: 'cover-image',
                    href: coverHref,
                    mediaType: resolvedCover.mediaType,
                    width: dims.width,
                    height: dims.height
                };
                zip.addFile(`OEBPS/${coverHref}`, resolvedCover.bytes);
                fileEntries[`OEBPS/${coverHref}`] = resolvedCover.bytes;
                const coverXhtml = this.generateCoverXhtml(coverImage, project);
                zip.addFile('OEBPS/cover.xhtml', coverXhtml);
                fileEntries['OEBPS/cover.xhtml'] = coverXhtml;
            }
            else {
                warnings.push('Cover image was specified but could not be decoded into binary image data.');
            }
        }
        // 4. Package Custom Fonts into OEBPS/fonts/
        const packagedFonts = [];
        const customFonts = project.theme?.typography?.customFonts || [];
        const usedFontHrefs = new Set();
        customFonts.forEach((font, idx) => {
            if (!font.dataUrl || typeof font.dataUrl !== 'string')
                return;
            const decoded = this.decodeFontDataUrl(font.dataUrl, font.format);
            if (!decoded)
                return;
            const cleanName = (font.name || `font_${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '_');
            let fontHref = `fonts/${cleanName}.${decoded.ext}`;
            if (usedFontHrefs.has(fontHref)) {
                fontHref = `fonts/${cleanName}_${idx + 1}.${decoded.ext}`;
            }
            usedFontHrefs.add(fontHref);
            zip.addFile(`OEBPS/${fontHref}`, decoded.bytes);
            fileEntries[`OEBPS/${fontHref}`] = decoded.bytes;
            packagedFonts.push({
                id: `font_${idx + 1}`,
                name: font.name,
                href: fontHref,
                mediaType: decoded.mediaType,
                format: font.format || decoded.format,
                weight: font.weight,
                style: font.style
            });
        });
        // 5. OEBPS/styles.css (Static, Dark-Mode-safe e-reader stylesheet with packaged @font-face)
        const stylesCss = this.generateEpubStyles(project, packagedFonts);
        zip.addFile('OEBPS/styles.css', stylesCss);
        fileEntries['OEBPS/styles.css'] = stylesCss;
        // 6. Section XHTML documents
        const sectionFiles = [];
        project.sections.forEach((section, index) => {
            const padIndex = String(index + 1).padStart(2, '0');
            const safeSlug = (section.slug || section.id || `sec-${padIndex}`).replace(/[^a-zA-Z0-9._-]/g, '-');
            const filename = `section_${padIndex}_${safeSlug}.xhtml`;
            // Extract/rewrite any images inside headerArt and htmlContent
            const processedHeaderArt = section.headerArt
                ? this.rewriteImagesInHtml(section.headerArt, packageImageSource, warnings)
                : undefined;
            const processedSection = {
                ...section,
                headerArt: processedHeaderArt,
                htmlContent: this.rewriteImagesInHtml(section.htmlContent || '', packageImageSource, warnings)
            };
            const { xhtml, hasSvg } = this.generateSectionXhtml(processedSection, project, packagedImages);
            zip.addFile(`OEBPS/sections/${filename}`, xhtml);
            fileEntries[`OEBPS/sections/${filename}`] = xhtml;
            sectionFiles.push({
                id: `sec_${padIndex}`,
                filename: `sections/${filename}`,
                title: section.title,
                section: processedSection,
                hasSvg
            });
        });
        // 7. Build hierarchical TOC tree (for clickable nav + NCX)
        const includePartBreakers = project.theme?.toc?.includePartBreakers !== false;
        const tocTree = this.buildTocTree(sectionFiles, includePartBreakers);
        const hasNestedToc = tocTree.some(node => node.children.length > 0);
        const hasExplicitTocSection = sectionFiles.some(s => s.section.subType === 'table_of_contents');
        const includeTocInSpine = (project.theme?.toc?.enabled !== false) && !hasExplicitTocSection && sectionFiles.length > 1;
        // 8. OEBPS/toc.xhtml (EPUB 3 Navigation Document & clickable in-book Contents)
        const tocXhtml = this.generateNavXhtml(project, sectionFiles, tocTree, Boolean(coverImage));
        zip.addFile('OEBPS/toc.xhtml', tocXhtml);
        fileEntries['OEBPS/toc.xhtml'] = tocXhtml;
        // 9. OEBPS/toc.ncx (EPUB 2 NCX Fallback)
        const tocNcx = this.generateNcx(project, tocTree, hasNestedToc);
        zip.addFile('OEBPS/toc.ncx', tocNcx);
        fileEntries['OEBPS/toc.ncx'] = tocNcx;
        // 10. OEBPS/content.opf (Package Document)
        const opfXml = this.generateOpf(project, sectionFiles, {
            coverImage,
            packagedImages,
            packagedFonts,
            includeTocInSpine
        });
        zip.addFile('OEBPS/content.opf', opfXml);
        fileEntries['OEBPS/content.opf'] = opfXml;
        const buffer = zip.build();
        const safeTitle = (project.metadata.title || 'book').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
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
    generateCoverXhtml(coverImage, project) {
        const lang = this.escapeXml(project.metadata.language || 'en');
        const w = coverImage.width || 1600;
        const h = coverImage.height || 2560;
        return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>Cover</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body epub:type="cover" class="cover-page-body">
  <div class="svg-fullpage-cover">
    <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
      <image width="${w}" height="${h}" xlink:href="${coverImage.href}" href="${coverImage.href}" />
    </svg>
  </div>
</body>
</html>`.trim();
    }
    generateOpf(project, sections, opts) {
        const { metadata } = project;
        const { coverImage, packagedImages, packagedFonts, includeTocInSpine } = opts;
        const modifiedTime = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
        const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
        const titleFileAs = this.toFileAsTitle(metadata.title);
        // Build spine order: optional Cover -> prelim frontmatter -> optional in-spine TOC -> remaining sections
        const prelimSubTypes = new Set(['title_page', 'half_title', 'copyright', 'dedication', 'epigraph']);
        const spineItems = [];
        if (coverImage) {
            spineItems.push(`<itemref idref="cover" linear="yes"/>`);
        }
        let insertedToc = false;
        for (const s of sections) {
            if (includeTocInSpine && !insertedToc && !prelimSubTypes.has(s.section.subType)) {
                spineItems.push(`<itemref idref="nav"/>`);
                insertedToc = true;
            }
            spineItems.push(`<itemref idref="${s.id}"/>`);
        }
        if (includeTocInSpine && !insertedToc) {
            spineItems.push(`<itemref idref="nav"/>`);
        }
        const startSection = sections.find(s => s.section.subType === 'chapter')
            || sections.find(s => s.section.type === 'body')
            || sections.find(s => s.section.subType === 'prologue')
            || sections[0];
        const guideRefs = [];
        if (coverImage) {
            guideRefs.push(`<reference type="cover" title="Cover" href="cover.xhtml"/>`);
        }
        guideRefs.push(`<reference type="toc" title="${this.escapeXml(project.theme?.toc?.title || 'Table of Contents')}" href="toc.xhtml"/>`);
        if (startSection) {
            guideRefs.push(`<reference type="text" title="Start of Content" href="${startSection.filename}"/>`);
        }
        const creatorLines = (metadata.authors || []).map((a, idx) => {
            const id = `creator-${idx}`;
            const fileAs = this.toFileAsAuthor(a);
            return `<dc:creator id="${id}">${this.escapeXml(a)}</dc:creator>
    <meta refines="#${id}" property="role" scheme="marc:relators">aut</meta>${fileAs ? `\n    <meta refines="#${id}" property="file-as">${this.escapeXml(fileAs)}</meta>` : ''}`;
        }).join('\n    ');
        const nonCoverImages = packagedImages.filter(img => !coverImage || img.id !== coverImage.id);
        return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="BookId">${this.escapeXml(bookId)}</dc:identifier>
    <dc:title${titleFileAs ? ' id="book-title"' : ''}>${this.escapeXml(metadata.title)}</dc:title>${titleFileAs ? `\n    <meta refines="#book-title" property="file-as">${this.escapeXml(titleFileAs)}</meta>` : ''}
    <dc:language>${this.escapeXml(metadata.language || 'en')}</dc:language>
    <meta property="dcterms:modified">${modifiedTime}</meta>
    ${coverImage ? `<meta name="cover" content="${coverImage.id}"/>` : ''}
    ${creatorLines}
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

    ${coverImage ? `<!-- Amazon KDP / EPUB 3 Cover -->\n    <item id="${coverImage.id}" href="${coverImage.href}" media-type="${coverImage.mediaType}" properties="cover-image"/>\n    <item id="cover" href="cover.xhtml" media-type="application/xhtml+xml" properties="svg"/>` : ''}

    <!-- Packaged Images -->
    ${nonCoverImages.map(img => `<item id="${img.id}" href="${img.href}" media-type="${img.mediaType}"/>`).join('\n    ')}

    <!-- Embedded Fonts -->
    ${packagedFonts.map(f => `<item id="${f.id}" href="${f.href}" media-type="${f.mediaType}"/>`).join('\n    ')}

    <!-- Section Documents -->
    ${sections.map(s => `<item id="${s.id}" href="${s.filename}" media-type="application/xhtml+xml"${s.hasSvg ? ' properties="svg"' : ''}/>`).join('\n    ')}
  </manifest>

  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>

  <guide>
    ${guideRefs.join('\n    ')}
  </guide>
</package>`.trim();
    }
    buildTocTree(sections, includePartBreakers) {
        const tocItems = sections.filter(s => {
            if (s.section.showInToc === false)
                return false;
            if (s.section.subType === 'title_page' || s.section.subType === 'copyright' || s.section.subType === 'table_of_contents')
                return false;
            if (this.isPartSection(s.section) && !includePartBreakers)
                return false;
            return true;
        });
        const roots = [];
        let currentPart = null;
        for (const item of tocItems) {
            if (includePartBreakers && this.isPartSection(item.section)) {
                currentPart = { entry: item, isPart: true, children: [] };
                roots.push(currentPart);
            }
            else if (currentPart && !this.isBackmatterSection(item.section)) {
                currentPart.children.push({ entry: item, isPart: false, children: [] });
            }
            else {
                currentPart = null;
                roots.push({ entry: item, isPart: false, children: [] });
            }
        }
        return roots;
    }
    isPartSection(sec) {
        if (sec.subType === 'part_banner')
            return true;
        return /^(part|book|act|volume)\b/i.test((sec.title || '').trim());
    }
    isBackmatterSection(sec) {
        if (sec.type === 'backmatter')
            return true;
        return /^(afterword|appendix|acknowledgments?|about the author|colophon|glossary|bibliography|index)\b/i.test((sec.title || '').toLowerCase().trim());
    }
    generateNavXhtml(project, sections, tocTree, hasCoverPage) {
        const lang = this.escapeXml(project.metadata.language || 'en');
        const tocTitle = project.theme?.toc?.title || 'Table of Contents';
        const renderNodes = (nodes) => {
            return nodes.map(node => {
                const cls = node.isPart ? ' class="toc-item toc-part"' : ' class="toc-item toc-chapter"';
                if (node.children.length > 0) {
                    return `<li${cls}><a href="${node.entry.filename}">${this.escapeXml(node.entry.title)}</a>
        <ol class="toc-sublist">
          ${renderNodes(node.children)}
        </ol>
      </li>`;
                }
                return `<li${cls}><a href="${node.entry.filename}">${this.escapeXml(node.entry.title)}</a></li>`;
            }).join('\n      ');
        };
        const bodyStart = sections.find(s => s.section.subType === 'chapter')
            || sections.find(s => s.section.type === 'body')
            || sections.find(s => s.section.subType === 'prologue');
        return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${this.escapeXml(tocTitle)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css" />
</head>
<body epub:type="frontmatter">
  <nav epub:type="toc" id="toc">
    <h1 class="toc-title">${this.escapeXml(tocTitle)}</h1>
    <ol class="toc-list">
      ${renderNodes(tocTree)}
    </ol>
  </nav>

  <nav epub:type="landmarks" hidden="hidden" style="display: none;">
    <h2>Landmarks</h2>
    <ol>
      ${hasCoverPage ? `<li><a epub:type="cover" href="cover.xhtml">Cover</a></li>` : ''}
      ${bodyStart ? `<li><a epub:type="bodymatter" href="${bodyStart.filename}">Start of Content</a></li>` : ''}
      <li><a epub:type="toc" href="toc.xhtml">${this.escapeXml(tocTitle)}</a></li>
    </ol>
  </nav>
</body>
</html>`.trim();
    }
    generateNcx(project, tocTree, hasNestedToc) {
        const { metadata } = project;
        const bookId = metadata.isbn13Ebook || metadata.isbn13Print || `urn:uuid:${project.id}`;
        let playOrder = 1;
        const renderNavPoints = (nodes, indent = '    ') => {
            return nodes.map(node => {
                const currentOrder = playOrder++;
                const childXml = node.children.length > 0
                    ? `\n${renderNavPoints(node.children, indent + '  ')}\n${indent}`
                    : '';
                return `${indent}<navPoint id="navPoint-${currentOrder}" playOrder="${currentOrder}">
${indent}  <navLabel>
${indent}    <text>${this.escapeXml(node.entry.title)}</text>
${indent}  </navLabel>
${indent}  <content src="${node.entry.filename}"/>${childXml}
${indent}</navPoint>`;
            }).join('\n');
        };
        return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${this.escapeXml(bookId)}"/>
    <meta name="dtb:depth" content="${hasNestedToc ? 2 : 1}"/>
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
${renderNavPoints(tocTree, '    ')}
  </navMap>
</ncx>`.trim();
    }
    generateSectionXhtml(section, project, packagedImages) {
        const { metadata } = project;
        const lang = this.escapeXml(metadata.language || 'en');
        const epubType = this.resolveEpubType(section.subType);
        const dropCapSetting = project.theme?.dropCaps;
        const isChapter = section.dropCap ?? (section.type === 'body');
        const isSmallCaps = dropCapSetting?.enabled && isChapter && dropCapSetting.style?.startsWith('smallcaps');
        const dropCapClass = isChapter ? (isSmallCaps ? 'has-drop-cap dropcap-smallcaps' : (dropCapSetting?.style === 'inline_bold' ? 'has-drop-cap dropcap-inline' : 'has-drop-cap dropcap-classic')) : '';
        let contentHtml = section.htmlContent || '';
        let hasSvg = false;
        // Replace <hr class="scene-break" ... /> with explicit e-reader-safe <div class="scene-break">
        const sb = project.theme?.sceneBreak;
        const isBlankSceneBreak = sb?.type === 'space' || sb?.glyph === 'blank' || (sb?.symbol !== undefined && !sb.symbol.trim());
        const sceneBreakSymbol = isBlankSceneBreak ? '' : (sb?.symbol || '* * *');
        contentHtml = contentHtml.replace(/<hr\b[^>]*class=["'][^"']*scene-break[^"']*["'][^>]*\/?>/gi, () => {
            if (isBlankSceneBreak) {
                return '<div class="scene-break scene-break-space" role="separator" aria-label="Scene break">&#160;</div>';
            }
            return `<div class="scene-break" role="separator" aria-label="Scene break">${this.escapeXml(sceneBreakSymbol)}</div>`;
        });
        // Wrap single-image title_page in a responsive full-page SVG container like professional EPUBs
        if (section.subType === 'title_page') {
            const textWithoutTags = contentHtml.replace(/<[^>]+>/g, '').trim();
            const imgMatches = [...contentHtml.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)];
            if (!textWithoutTags && imgMatches.length === 1) {
                const imgSrc = imgMatches[0][1];
                const relHref = imgSrc.replace(/^\.\.\//, '');
                const pkgImg = packagedImages.find(p => p.href === relHref);
                const w = pkgImg?.width || 1600;
                const h = pkgImg?.height || 2560;
                contentHtml = `<div class="svg-fullpage-cover">
  <svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
    <image width="${w}" height="${h}" xlink:href="${imgSrc}" href="${imgSrc}" />
  </svg>
</div>`;
                hasSvg = true;
            }
        }
        if (isSmallCaps && dropCapSetting) {
            const count = dropCapSetting.style?.includes('5') ? 5 : 3;
            const isBold = !!dropCapSetting.style?.includes('bold');
            contentHtml = this.wrapLeadInWords(contentHtml, count, isBold);
        }
        const nonMicroTypeSubTypes = new Set(['title_page', 'copyright', 'part_banner', 'table_of_contents', 'half_title', 'dedication']);
        if (contentHtml && !nonMicroTypeSubTypes.has(section.subType || '')) {
            contentHtml = applyMicroTypography(contentHtml);
        }
        contentHtml = this.sanitizeHtmlForXhtml(contentHtml);
        const headerHtml = this.sanitizeHtmlForXhtml(this.generateSectionHeader(section, project));
        const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${this.escapeXml(section.title)}</title>
  <link rel="stylesheet" type="text/css" href="../styles.css" />
</head>
<body epub:type="${epubType}"${hasSvg ? ' class="cover-page-body"' : ''}>
  <section class="folio-section folio-section-${this.escapeXml(section.subType)} ${dropCapClass}" epub:type="${epubType}">
    ${headerHtml}
    <div class="section-content">
      ${contentHtml}
    </div>
  </section>
</body>
</html>`.trim();
        return { xhtml, hasSvg };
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
            if (!trimmedInner || /^<(?:span\s+class="[^"]*(?:align-block|inset-text|no-indent-block)|figure\b|img\b|br\b|svg\b)/i.test(trimmedInner)) {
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
    generateSectionHeader(section, _project) {
        if (section.showTitleInPrint === false)
            return '';
        if (section.subType === 'title_page' || section.subType === 'copyright' || section.subType === 'table_of_contents') {
            return '';
        }
        if (section.subType === 'part_banner') {
            // Part banners already render .part-banner-container inside section.htmlContent
            if (section.htmlContent && section.htmlContent.includes('part-banner-container')) {
                return '';
            }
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
    generateEpubStyles(project, packagedFonts) {
        const { typography, dropCaps, sceneBreak } = project.theme;
        const bodyFont = typography.bodyFont || 'Georgia, serif';
        const headingFont = typography.headingFont || 'sans-serif';
        const insetFont = typography.insetFont || '"Courier Prime", monospace';
        const headingFontSize = typography.headingFontSize || '1.75em';
        const insetFontSize = typography.insetFontSize || '0.9em';
        const lineHeight = typography.baseLineHeight || 1.45;
        const isBlockStyle = typography.paragraphStyle === 'block';
        const textIndent = isBlockStyle ? '0' : (typography.textIndent || '1.5em');
        const paraSpacing = isBlockStyle ? (typography.paragraphSpacing || '0.7em') : (typography.paragraphSpacing || '0');
        const chapterTopDrop = typography.chapterTopDrop || '0.5in';
        const chapterTitleAlign = typography.chapterTitleAlign || 'center';
        const fontFaceCss = packagedFonts.map(f => {
            const formatStr = f.format ? ` format("${f.format}")` : '';
            return `@font-face {
  font-family: "${f.name}";
  src: url("${f.href}")${formatStr};
  font-weight: ${f.weight ?? 'normal'};
  font-style: ${f.style || 'normal'};
}`;
        }).join('\n\n');
        return `
/* FolioForge EPUB 3 E-Reader Stylesheet (Static, Dark-Mode Safe) */
${fontFaceCss}

body {
  font-family: ${bodyFont};
  font-size: 1em;
  line-height: ${lineHeight};
  color: inherit;
  background-color: transparent;
  margin: 0;
  padding: 0;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  orphans: ${typography.orphans || 2};
  widows: ${typography.widows || 2};
}

body.cover-page-body {
  margin: 0;
  padding: 0;
  text-indent: 0;
  text-align: center;
}

.svg-fullpage-cover {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  text-align: center;
  text-indent: 0;
}

h1, h2, h3, h4 {
  font-family: ${headingFont};
  font-weight: 600;
  line-height: 1.25;
  text-align: center;
  color: inherit;
  break-after: avoid;
  page-break-after: avoid;
}

.section-header {
  padding-top: ${chapterTopDrop};
  text-align: ${chapterTitleAlign};
}

.section-header.has-header-art {
  padding-top: 0.35in;
}

.chapter-header-art {
  display: block;
  margin-bottom: 0.75em;
  width: 100%;
  text-align: center;
}

.chapter-header-art.align-left { text-align: left; }
.chapter-header-art.align-right { text-align: right; }

.chapter-header-art img,
.chapter-header-art .folio-image {
  display: inline-block;
  max-width: 100%;
  height: auto;
}

h1.chapter-title {
  font-size: ${headingFontSize};
  margin-top: 0.2em;
  margin-bottom: 0.8em;
  text-align: ${chapterTitleAlign};
  letter-spacing: 0.05em;
  text-transform: uppercase;
  ${typography.chapterTitleUnderline ? 'text-decoration: underline;\n  text-underline-offset: 4px;' : ''}
}

h2.chapter-subtitle {
  font-size: 0.95em;
  font-style: italic;
  font-weight: normal;
  text-align: ${chapterTitleAlign};
  margin-top: -0.4em;
  margin-bottom: 1.8em;
  opacity: 0.8;
}

h3 {
  font-size: 1.15em;
  margin-top: 1.6em;
  margin-bottom: 0.6em;
}

/* Standard Paragraphs & Indentation Rules */
p {
  margin-top: 0;
  margin-bottom: ${paraSpacing};
  text-indent: ${textIndent};
  color: inherit;
  ${typography.oldstyleFigures ? 'font-variant-numeric: oldstyle-nums proportional-nums;' : ''}
  ${typography.justifyText ? 'text-align: justify;' : 'text-align: left;'}
  ${typography.hyphenation ? 'hyphens: auto; -webkit-hyphens: auto;' : 'hyphens: none; -webkit-hyphens: none;'}
}

em.italic-punct-kern,
i.italic-punct-kern {
  padding-right: 0.07em;
}

h1, h2, h3, h4, blockquote, .inset-text, table, code, pre {
  font-variant-numeric: lining-nums;
}

ul, ol {
  font-family: ${bodyFont};
  font-size: 1em;
  line-height: ${lineHeight};
  color: inherit;
  margin-top: 0.6em;
  margin-bottom: 0.8em;
  padding-left: 1.8em;
  text-indent: 0;
}

li {
  font-size: 1em;
  color: inherit;
  margin-bottom: 0.25em;
  text-indent: 0;
}

/* Tables & Footnotes */
table.folio-table {
  width: 100%;
  border-collapse: collapse;
  margin: 1.2em 0;
  font-size: 0.92em;
  line-height: 1.35;
  text-indent: 0;
}
table.folio-table th,
table.folio-table td {
  border-bottom: 1px solid currentColor;
  padding: 0.4em 0.55em;
  text-indent: 0;
}
table.folio-table th {
  border-top: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  font-weight: 700;
}
table.folio-table .align-left { text-align: left; }
table.folio-table .align-center { text-align: center; }
table.folio-table .align-right { text-align: right; }

sup.footnote-ref {
  font-size: 0.72em;
  line-height: 0;
  vertical-align: super;
}
sup.footnote-ref a {
  text-decoration: none;
  color: inherit;
}
aside.section-footnotes {
  margin-top: 2em;
  font-size: 0.85em;
  line-height: 1.4;
}
hr.footnotes-rule {
  width: 32%;
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.4;
  margin: 0 0 0.8em 0;
}
aside.section-footnotes ol.footnotes-list {
  padding-left: 1.4em;
  margin: 0;
}
aside.section-footnotes li p {
  text-indent: 0 !important;
  margin-bottom: 0.35em;
}

/* Disable indent after chapter headers, subheadings, scene breaks, and blockquotes */
.section-header + .section-content > p:first-child,
.section-header + .section-content > .chapter-opening > p:first-child,
.chapter-opening > p:first-child,
h1 + p, h2 + p, h3 + p,
hr + p, .scene-break + p, .plain-rule + p, blockquote + p,
.paragraph-continuation {
  text-indent: 0 !important;
}

/* Drop Caps & Small Capitals Chapter Opening */
.has-drop-cap.dropcap-classic .chapter-opening > p:first-of-type::first-letter {
  float: left;
  font-size: 3.1em;
  line-height: 0.85;
  padding-top: 0.05em;
  padding-right: ${dropCaps?.paddingRight || '0.08em'};
  font-family: ${dropCaps?.font || bodyFont};
  color: inherit;
  font-weight: bold;
}

.has-drop-cap.dropcap-inline .chapter-opening > p:first-of-type::first-letter {
  font-size: 1.45em;
  line-height: 1;
  font-weight: bold;
  font-family: ${dropCaps?.font || bodyFont};
  color: inherit;
  letter-spacing: 0.03em;
}

.chapter-lead-in-words {
  font-variant: small-caps;
  letter-spacing: 0.04em;
}

.chapter-lead-in-words.lead-in-bold {
  font-weight: 700;
}

/* Scene Breaks (E-reader native text separator) */
.scene-break,
div.scene-break {
  display: block;
  border: none;
  margin: ${sceneBreak?.verticalSpace || '1.5em'} auto;
  text-align: center;
  text-indent: 0 !important;
  font-size: 1em;
  letter-spacing: 0.35em;
  color: inherit;
  opacity: 0.85;
  break-inside: avoid;
  page-break-inside: avoid;
}

div.scene-break.scene-break-space {
  min-height: 1.6em;
  letter-spacing: normal;
}

hr.plain-rule {
  display: block;
  border: none;
  border-top: 1px solid currentColor;
  opacity: 0.35;
  margin: 1.25em auto;
  width: 65%;
  height: 0;
}

/* Secondary / Inset Font (logs, letters, code, system UI) */
blockquote, .inset-text, pre, code {
  font-family: ${insetFont};
  font-size: ${insetFontSize};
  font-style: normal;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
}

p.no-indent,
.no-indent,
.no-indent-block,
.no-indent-block p {
  text-indent: 0 !important;
}

.align-left, .align-left p { text-align: left !important; text-indent: 0 !important; }
.align-center, .align-center p { text-align: center !important; text-indent: 0 !important; }
.align-right, .align-right p { text-align: right !important; text-indent: 0 !important; }
.align-justify,
.align-justify p,
.align-justify blockquote,
.align-justify blockquote p,
blockquote.align-justify,
blockquote.align-justify p {
  text-align: justify !important;
}

.keep-together-block {
  break-inside: avoid;
  page-break-inside: avoid;
}

.vpos-block {
  margin-top: 1.2em;
  margin-bottom: 1.2em;
}
.vpos-block.vpos-25 { margin-top: 12%; }
.vpos-block.vpos-50 { margin-top: 28%; }
.vpos-block.vpos-75 { margin-top: 42%; }

.paragraph-spacer {
  min-height: 1em;
  margin: 0;
  text-indent: 0 !important;
}

.page-break {
  page-break-before: always;
  break-before: page;
}

.text-uppercase { text-transform: uppercase; letter-spacing: 0.04em; }
.text-smallcaps { font-variant: small-caps; letter-spacing: 0.04em; }
.text-underline { text-decoration: underline; }

figure.folio-figure {
  margin: 1.2em auto;
  text-align: center;
  text-indent: 0;
}

figure.folio-figure img,
img.folio-image,
figure.folio-figure.is-oversized img.folio-image {
  max-width: 100% !important;
  height: auto;
}

blockquote {
  margin: 1.2em 1.6em;
  font-family: ${insetFont};
  font-size: ${insetFontSize};
  font-style: normal;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  break-inside: auto;
  page-break-inside: auto;
}
blockquote p {
  text-indent: 0 !important;
  margin-bottom: 0.5em;
  text-align: left;
  hyphens: none;
  -webkit-hyphens: none;
  font-style: normal;
}

/* Frontmatter Specifics */
.section-copyright p,
.folio-section-copyright p {
  font-size: 0.88em;
  text-indent: 0 !important;
  text-align: center;
  margin-bottom: 0.75em;
}

.section-dedication p,
.folio-section-dedication p {
  text-indent: 0 !important;
  text-align: center;
  font-style: italic;
  margin-top: 3em;
}

.part-banner-container {
  text-align: center;
  margin-top: 25%;
}

h1.part-banner-title {
  font-family: ${headingFont};
  font-size: ${headingFontSize};
  text-transform: uppercase;
  letter-spacing: 0.12em;
  text-align: center;
}

/* Clickable E-Reader Table of Contents (toc.xhtml) */
nav#toc {
  margin: 0;
  padding: 0;
}

h1.toc-title {
  font-family: ${headingFont};
  font-size: ${headingFontSize};
  text-align: center;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-top: 1em;
  margin-bottom: 1.4em;
  break-after: avoid;
  page-break-after: avoid;
}

nav#toc ol.toc-list,
nav#toc ol.toc-sublist {
  list-style: none !important;
  list-style-type: none !important;
  padding-left: 0;
  margin: 0;
  text-indent: 0;
}

nav#toc ol.toc-sublist {
  padding-left: 1.25em;
  margin-top: 0.35em;
}

nav#toc li.toc-item {
  margin-bottom: 0.45em;
  text-indent: 0;
}

nav#toc li.toc-part {
  margin-top: 1.1em;
  margin-bottom: 0.5em;
  font-family: ${headingFont};
  font-weight: 700;
  letter-spacing: 0.04em;
}

nav#toc li.toc-part > a {
  text-transform: uppercase;
}

nav#toc a {
  text-decoration: none;
  color: inherit;
}
`.trim();
    }
    rewriteImagesInHtml(html, packageImageSource, warnings) {
        if (!html)
            return html;
        return html.replace(/<img\b([^>]*?)src=(["'])([^"']+)\2([^>]*?)\/?>/gi, (full, pre, quote, src, post) => {
            if (src.startsWith('../images/') || src.startsWith('images/')) {
                return `<img${pre}src=${quote}${src}${quote}${post} />`;
            }
            const packaged = packageImageSource(src);
            if (!packaged) {
                if (src.startsWith('asset://')) {
                    warnings.push(`Missing image asset during EPUB export: ${src}`);
                }
                return full;
            }
            return `<img${pre}src=${quote}../${packaged.href}${quote}${post} />`;
        });
    }
    resolveImageBytes(rawSrc, project) {
        if (!rawSrc || typeof rawSrc !== 'string')
            return null;
        if (rawSrc.startsWith('data:image/')) {
            return this.decodeImageDataUrl(rawSrc);
        }
        if (rawSrc.startsWith('asset://') && project.assets) {
            const cleanName = rawSrc.replace(/^asset:\/\/+/i, '').trim();
            let decoded = cleanName;
            try {
                decoded = decodeURIComponent(cleanName);
            }
            catch {
                decoded = cleanName;
            }
            const tryKeys = [
                rawSrc,
                cleanName,
                decoded,
                decoded.replace(/\s+/g, '_'),
                decoded.replace(/_/g, ' '),
                cleanName.replace(/_/g, ' '),
                cleanName.replace(/\s+/g, '_')
            ];
            for (const k of tryKeys) {
                const val = project.assets[k];
                if (typeof val === 'string' && val.startsWith('data:image/')) {
                    return this.decodeImageDataUrl(val);
                }
            }
            const lowerSet = new Set(tryKeys.map(k => k.toLowerCase()));
            for (const [assetKey, val] of Object.entries(project.assets)) {
                if (lowerSet.has(assetKey.toLowerCase()) && typeof val === 'string' && val.startsWith('data:image/')) {
                    return this.decodeImageDataUrl(val);
                }
            }
        }
        return null;
    }
    decodeImageDataUrl(dataUrl) {
        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/);
        if (!match)
            return null;
        const rawMime = match[1].toLowerCase();
        const mediaType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
        const extMap = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp',
            'image/gif': 'gif',
            'image/svg+xml': 'svg'
        };
        const ext = extMap[mediaType] || 'png';
        const bytes = this.base64ToBytes(match[2].replace(/\s+/g, ''));
        return { bytes, mediaType, ext };
    }
    decodeFontDataUrl(dataUrl, hintFormat) {
        const match = dataUrl.match(/^data:([^;,]+);base64,([\s\S]+)$/);
        if (!match)
            return null;
        const rawMime = match[1].toLowerCase();
        let ext = 'ttf';
        let format = hintFormat || 'truetype';
        let mediaType = 'font/ttf';
        if (rawMime.includes('woff2') || format === 'woff2') {
            ext = 'woff2';
            format = 'woff2';
            mediaType = 'font/woff2';
        }
        else if (rawMime.includes('woff') || format === 'woff') {
            ext = 'woff';
            format = 'woff';
            mediaType = 'font/woff';
        }
        else if (rawMime.includes('otf') || rawMime.includes('opentype') || format === 'opentype') {
            ext = 'otf';
            format = 'opentype';
            mediaType = 'font/otf';
        }
        const bytes = this.base64ToBytes(match[2].replace(/\s+/g, ''));
        return { bytes, mediaType, ext, format };
    }
    base64ToBytes(base64) {
        if (typeof Buffer !== 'undefined') {
            return new Uint8Array(Buffer.from(base64, 'base64'));
        }
        const bin = atob(base64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
            out[i] = bin.charCodeAt(i);
        }
        return out;
    }
    quickBytesDigest(bytes) {
        let h = 2166136261;
        const step = Math.max(1, Math.floor(bytes.length / 64));
        for (let i = 0; i < bytes.length; i += step) {
            h ^= bytes[i];
            h = Math.imul(h, 16777619);
        }
        return (h >>> 0).toString(16);
    }
    getImageDimensions(bytes, mediaType) {
        const fallback = { width: 1600, height: 2560 };
        try {
            // PNG: 8-byte signature + IHDR chunk (width at offset 16, height at offset 20)
            if ((mediaType === 'image/png' || (bytes.length >= 24 && bytes[0] === 0x89 && bytes[1] === 0x50)) && bytes.length >= 24) {
                if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
                    const width = ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
                    const height = ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
                    if (width > 0 && height > 0)
                        return { width, height };
                }
            }
            // JPEG: Walk markers starting after 0xFF 0xD8 to find SOF0..SOF2 (0xC0..0xC2) or other SOF
            if (bytes.length >= 4 && bytes[0] === 0xFF && bytes[1] === 0xD8) {
                let offset = 2;
                while (offset + 4 < bytes.length) {
                    if (bytes[offset] !== 0xFF) {
                        offset++;
                        continue;
                    }
                    while (offset < bytes.length && bytes[offset] === 0xFF)
                        offset++;
                    if (offset >= bytes.length)
                        break;
                    const marker = bytes[offset++];
                    if (marker === 0xD9 || marker === 0xDA)
                        break; // EOI or SOS
                    if (marker === 0x00 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7))
                        continue;
                    if (offset + 2 > bytes.length)
                        break;
                    const segLen = (bytes[offset] << 8) | bytes[offset + 1];
                    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
                        if (offset + 7 <= bytes.length) {
                            const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
                            const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
                            if (width > 0 && height > 0)
                                return { width, height };
                        }
                        break;
                    }
                    if (segLen < 2)
                        break;
                    offset += segLen;
                }
            }
        }
        catch {
            // Safe fallback
        }
        return fallback;
    }
    /**
     * Ensures HTML content is strictly well-formed XHTML/XML:
     * - Converts HTML named entities (e.g. &ldquo;, &nbsp;) to numeric XML entities
     * - Escapes any stray unescaped '&'
     * - Self-closes void HTML tags (<br>, <hr>, <img>)
     */
    sanitizeHtmlForXhtml(html) {
        if (!html)
            return '';
        let out = html.replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (full, name) => {
            if (XML_CORE_ENTITIES.has(name))
                return full;
            if (Object.prototype.hasOwnProperty.call(HTML_TO_XML_ENTITIES, name)) {
                return HTML_TO_XML_ENTITIES[name];
            }
            return `&amp;${name};`;
        });
        out = out.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
        out = out.replace(/<(br|hr|img)(\b[^>]*?)>/gi, (m, tag, attrs) => {
            if (/\/\s*>$/.test(m))
                return m;
            return `<${tag.toLowerCase()}${attrs} />`;
        });
        return out;
    }
    toFileAsAuthor(name) {
        const trimmed = (name || '').trim();
        if (!trimmed || trimmed.includes(','))
            return trimmed;
        const parts = trimmed.split(/\s+/);
        if (parts.length < 2)
            return trimmed;
        const last = parts.pop();
        return `${last}, ${parts.join(' ')}`;
    }
    toFileAsTitle(title) {
        const trimmed = (title || '').trim();
        const m = trimmed.match(/^(The|An|A)\s+(.+)$/i);
        if (!m)
            return '';
        return `${m[2]}, ${m[1]}`;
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