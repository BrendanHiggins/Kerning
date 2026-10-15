/**
 * Unit Tests for EPUB 3 Builder & Packager
 */
import { EpubBuilder } from '../src/pipelines/epub/epub-builder.js';
import { validateAndNormalizeBookProject } from '../src/schema/validator.js';
export function runEpubTests() {
    const results = [];
    function test(name, fn) {
        try {
            fn();
            results.push({ name, passed: true });
        }
        catch (err) {
            results.push({ name, passed: false, error: err.message });
        }
    }
    const sampleProject = validateAndNormalizeBookProject({
        id: 'test-epub-01',
        metadata: {
            title: 'Voyage to the Stars',
            authors: ['Captain Nemo'],
            language: 'en-US',
            isbn13Ebook: '978-0-12345-678-9'
        },
        sections: [
            {
                id: 'sec-title',
                type: 'frontmatter',
                subType: 'title_page',
                title: 'Title Page',
                htmlContent: '<h1>Voyage to the Stars</h1>'
            },
            {
                id: 'sec-ch-1',
                type: 'body',
                subType: 'chapter',
                title: 'Chapter 1: The Departure',
                htmlContent: '<p>The engines roared into life.</p>'
            }
        ]
    }).project;
    test('Builds valid EPUB archive structure', () => {
        const builder = new EpubBuilder();
        const result = builder.build(sampleProject);
        if (!result.buffer || result.buffer.length === 0) {
            throw new Error('EPUB buffer is empty');
        }
        if (!result.fileEntries['mimetype']) {
            throw new Error('mimetype entry missing');
        }
        if (result.fileEntries['mimetype'] !== 'application/epub+zip') {
            throw new Error('mimetype content must be exactly application/epub+zip');
        }
        if (!result.fileEntries['META-INF/container.xml']) {
            throw new Error('container.xml missing');
        }
        if (!result.fileEntries['OEBPS/content.opf']) {
            throw new Error('content.opf missing');
        }
        if (!result.fileEntries['OEBPS/toc.xhtml']) {
            throw new Error('toc.xhtml missing');
        }
        if (!result.fileEntries['OEBPS/toc.ncx']) {
            throw new Error('toc.ncx missing');
        }
    });
    test('Validates EPUB ZIP byte-level invariants', () => {
        const builder = new EpubBuilder();
        const result = builder.build(sampleProject);
        const buf = result.buffer;
        // Check PK\x03\x04 local file header signature
        if (buf[0] !== 0x50 || buf[1] !== 0x4B || buf[2] !== 0x03 || buf[3] !== 0x04) {
            throw new Error('Invalid ZIP header signature at byte 0');
        }
        // Compression method at offset 8 must be 0 (Stored/Uncompressed) for mimetype
        const compressionMethod = buf[8] | (buf[9] << 8);
        if (compressionMethod !== 0) {
            throw new Error(`EPUB mimetype must be uncompressed (method 0), got: ${compressionMethod}`);
        }
        // Filename length at offset 26
        const filenameLen = buf[26] | (buf[27] << 8);
        if (filenameLen !== 8) { // "mimetype" length is 8
            throw new Error(`First file in ZIP must be "mimetype" (len 8), got length: ${filenameLen}`);
        }
        // Read filename bytes at offset 30
        const filename = String.fromCharCode(...buf.slice(30, 38));
        if (filename !== 'mimetype') {
            throw new Error(`First file name in ZIP must be "mimetype", got: ${filename}`);
        }
        // Read content at offset 38 for 20 bytes
        const content = String.fromCharCode(...buf.slice(38, 58));
        if (content !== 'application/epub+zip') {
            throw new Error(`mimetype payload must be "application/epub+zip", got: ${content}`);
        }
    });
    test('Validates EPUB 3 navigation document and OPF manifest', () => {
        const builder = new EpubBuilder();
        const result = builder.build(sampleProject);
        const opf = result.fileEntries['OEBPS/content.opf'];
        if (!opf.includes('<package xmlns="http://www.idpf.org/2007/opf" version="3.0"')) {
            throw new Error('content.opf missing version="3.0" declaration');
        }
        if (!opf.includes('properties="nav"')) {
            throw new Error('content.opf manifest must declare nav property for toc.xhtml');
        }
        if (!opf.includes('<dc:title>Voyage to the Stars</dc:title>')) {
            throw new Error('content.opf missing dc:title metadata');
        }
        const toc = result.fileEntries['OEBPS/toc.xhtml'];
        if (!toc.includes('<nav epub:type="toc" id="toc">')) {
            throw new Error('toc.xhtml missing <nav epub:type="toc">');
        }
        if (!toc.includes('Chapter 1: The Departure')) {
            throw new Error('toc.xhtml missing chapter title entry');
        }
    });
    return results;
}
//# sourceMappingURL=test-epub-builder.js.map