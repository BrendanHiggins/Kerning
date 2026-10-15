/**
 * Unit Tests for CSS Paged Media & Print Preview Compiler
 */
import { CssPagedMediaCompiler } from '../src/engine/css-paged-media.js';
import { PagedMediaHtmlGenerator } from '../src/pipelines/pdf/paged-media-html.js';
import { validateAndNormalizeBookProject } from '../src/schema/validator.js';
export function runPagedMediaTests() {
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
        id: 'test-print-01',
        metadata: {
            title: 'The Art of Bookmaking',
            authors: ['Johannes Gutenberg'],
            language: 'en-US'
        },
        theme: {
            name: 'Trade Classic',
            trim: {
                preset: 'trade_5.5x8.5',
                width: '5.5in',
                height: '8.5in',
                bleed: '0.125in'
            },
            margins: {
                inner: '0.90in', // Gutter
                outer: '0.50in',
                top: '0.75in',
                bottom: '0.75in'
            },
            typography: {
                bodyFont: 'Merriweather, serif',
                headingFont: 'Cinzel, serif',
                baseFontSize: '10.5pt',
                baseLineHeight: 1.45,
                textIndent: '1.5em',
                justifyText: true,
                hyphenation: true,
                orphans: 2,
                widows: 2
            },
            dropCaps: {
                enabled: true,
                lines: 3
            },
            sceneBreak: {
                type: 'symbol',
                symbol: '❦'
            },
            runningHeaders: {
                enabled: true,
                rectoContent: 'chapter_title',
                versoContent: 'book_title',
                showRule: true
            },
            pageNumbers: {
                position: 'footer_center',
                frontmatterFormat: 'roman',
                bodyFormat: 'arabic',
                startOnFirstChapter: true,
                suppressOnFirstPageOfSection: true
            }
        },
        sections: [
            {
                id: 'sec-ch-1',
                type: 'body',
                subType: 'chapter',
                title: 'Principles of Movable Type',
                htmlContent: '<p>Lead, tin, and antimony form the foundation of our craft.</p>'
            }
        ]
    }).project;
    test('Compiles correct @page trim size and margins', () => {
        const compiler = new CssPagedMediaCompiler();
        const css = compiler.compile(sampleProject);
        if (!css.includes('size: 5.5in 8.5in;')) {
            throw new Error('@page missing size: 5.5in 8.5in;');
        }
        if (!css.includes('margin-top: 0.75in;')) {
            throw new Error('@page missing margin-top');
        }
        if (!css.includes('margin-bottom: 0.75in;')) {
            throw new Error('@page missing margin-bottom');
        }
    });
    test('Enforces asymmetrical inner gutter margins on facing pages', () => {
        const compiler = new CssPagedMediaCompiler();
        const css = compiler.compile(sampleProject);
        // Verso (Left) page: Gutter on RIGHT
        if (!css.includes('@page :left')) {
            throw new Error('Missing @page :left selector');
        }
        if (!css.includes('margin-right: 0.90in;')) {
            throw new Error('@page :left must place inner gutter on the right');
        }
        if (!css.includes('margin-left: 0.50in;')) {
            throw new Error('@page :left must place outer margin on the left');
        }
        // Recto (Right) page: Gutter on LEFT
        if (!css.includes('@page :right')) {
            throw new Error('Missing @page :right selector');
        }
        if (!css.includes('margin-left: 0.90in;')) {
            throw new Error('@page :right must place inner gutter on the left');
        }
        if (!css.includes('margin-right: 0.50in;')) {
            throw new Error('@page :right must place outer margin on the right');
        }
    });
    test('Configures dynamic running headers and string-set', () => {
        const compiler = new CssPagedMediaCompiler();
        const css = compiler.compile(sampleProject);
        if (!css.includes('string-set: chapter-title content();')) {
            throw new Error('Missing string-set for chapter-title');
        }
        if (!css.includes('content: string(chapter-title);')) {
            throw new Error('Recto header missing content: string(chapter-title);');
        }
        if (!css.includes('content: "The Art of Bookmaking";')) {
            throw new Error('Verso header missing book title content');
        }
    });
    test('Generates complete standalone Paged.js preview HTML document', () => {
        const generator = new PagedMediaHtmlGenerator();
        const html = generator.generate(sampleProject);
        if (!html.includes('<!DOCTYPE html>')) {
            throw new Error('Missing doctype');
        }
        if (!html.includes('paged.polyfill.js')) {
            throw new Error('Missing pagedjs script tag');
        }
        if (!html.includes('Principles of Movable Type')) {
            throw new Error('Missing chapter title in body markup');
        }
        if (!html.includes('folio-section-chapter')) {
            throw new Error('Missing section class');
        }
    });
    test('Generates preview HTML with view mode toggles and uniform layout rules', () => {
        const generator = new PagedMediaHtmlGenerator();
        const html = generator.generate(sampleProject, { enablePreviewToolbar: true });
        if (!html.includes('view-mode-group')) {
            throw new Error('Missing view-mode-group toolbar in generated HTML');
        }
        if (!html.includes('btn-mode-single') || !html.includes('btn-mode-spread') || !html.includes('btn-mode-dynamic')) {
            throw new Error('Missing single/spread/dynamic view mode buttons');
        }
        if (!html.includes('setPreviewMode')) {
            throw new Error('Missing setPreviewMode function in preview HTML');
        }
        if (html.includes('margin-right: 28px;')) {
            throw new Error('Preview HTML still contains asymmetric margin-right on right pages');
        }
    });
    return results;
}
//# sourceMappingURL=test-paged-media.js.map