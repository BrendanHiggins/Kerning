/**
 * FolioForge - Test Runner & Verification Suite
 * 
 * Directly tests the real compiled FolioForge engine modules from dist/src/index.js:
 * 1. Schema Validator & Project Factory
 * 2. Semantic Document Normalizer & Typographic Punctuation
 * 3. Markdown Parser & Chapter Segmenter
 * 4. Google Docs & DOCX Importers
 * 5. Theme Engine & Typographic Indent Rules
 * 6. CSS Paged Media Print Compiler (Facing Pages, Gutters, Roman Frontmatter, Page Counters)
 * 7. EPUB 3 Builder & Byte-Level ZIP Invariants (Stored mimetype, MS-DOS Date, KDP Support)
 * 8. End-to-End Real Builds of Sample Project and Sample Novel Markdown
 */

import * as fs from 'fs';
import * as path from 'path';
import * as child_process from 'child_process';
import * as zlib from 'zlib';
import { fileURLToPath } from 'url';
import Module, { createRequire } from 'module';

import {
  validateAndNormalizeBookProject,
  createDefaultTheme,
  createDefaultMetadata,
  TRIM_PRESETS,
  SemanticNormalizer,
  MarkdownParser,
  GoogleDocsImporter,
  DocxImporter,
  ThemeEngine,
  CssPagedMediaCompiler,
  hyphenateWord,
  hyphenateHtml,
  applyMicroTypography,
  ZipPackager,
  EpubBuilder,
  PagedMediaHtmlGenerator,
  calculateCrc32,
  DesktopBridge
} from '../dist/src/index.js';

import {
  findElectronExecutable,
  resolveOrInstallElectron,
  printMissingElectronGuidance,
  prepareLaunchArgs
} from '../scripts/run-electron.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let passedCount = 0;
let failedCount = 0;

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function runTest(suite, name, fn) {
  try {
    fn();
    console.log(`  [PASS] [${suite}] ${name}`);
    passedCount++;
  } catch (err) {
    console.error(`  [FAIL] [${suite}] ${name}: ${err.message}`);
    if (err.stdout) console.error('STDOUT:\n' + err.stdout);
    if (err.stderr) console.error('STDERR:\n' + err.stderr);
    failedCount++;
  }
}

console.log('====================================================');
console.log(' Kerning - Test Suite & Publication Verification ');
console.log('====================================================\n');

// SUITE 0: TYPESCRIPT COMPILATION & DISTRIBUTION INTEGRITY
console.log('Suite 0: TypeScript Compiler (tsc) & Distribution Integrity');
runTest('TypeScript', 'TypeScript compilation verification and dist/ synchronization', () => {
  const tscPath = path.join(rootDir, 'node_modules/typescript/bin/tsc');
  if (fs.existsSync(tscPath)) {
    child_process.execSync(`node "${tscPath}"`, { encoding: 'utf8', cwd: rootDir });
  } else {
    try {
      child_process.execSync('npx --no-install tsc --version', { stdio: 'ignore' });
      child_process.execSync('npx --no-install tsc', { encoding: 'utf8', cwd: rootDir });
    } catch {
      // tsc not found in local node_modules or system PATH
    }
  }

  const requiredDistFiles = [
    'dist/src/index.js',
    'dist/src/schema/validator.js',
    'dist/src/ingestion/semantic-normalizer.js',
    'dist/src/ingestion/markdown-parser.js',
    'dist/src/ingestion/gdocs-importer.js',
    'dist/src/ingestion/docx-importer.js',
    'dist/src/engine/theme-engine.js',
    'dist/src/engine/css-paged-media.js',
    'dist/src/pipelines/epub/zip-packager.js',
    'dist/src/pipelines/epub/epub-builder.js',
    'dist/src/pipelines/pdf/paged-media-html.js',
    'dist/src/pipelines/pdf/puppeteer-runner.js',
    'dist/cli/kerning-cli.js',
    'dist/cli/folioforge-cli.js',
    'dist/src/electron/desktop-bridge.js',
    'dist/electron/main.js',
    'dist/electron/preload.js',
    'dist/bun/kerning-core.js',
    'dist/bun/kerning-cli.js'
  ];

  for (const relFile of requiredDistFiles) {
    const fullPath = path.join(rootDir, relFile);
    assert(fs.existsSync(fullPath), `Missing required distribution file: ${relFile}`);
    const stat = fs.statSync(fullPath);
    assert(stat.size > 50, `Distribution file is unexpectedly empty: ${relFile}`);
  }
});

// SUITE 1: SCHEMA VALIDATION & PROJECT FACTORY
console.log('\nSuite 1: BookProject Schema & Project Factory');
const sampleProjectJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/sample/sample-project.json'), 'utf8'));

runTest('Schema', 'Sample project loads and adheres to 1.0.0 schema', () => {
  const res = validateAndNormalizeBookProject(sampleProjectJson);
  assert(res.valid === true, 'Sample project should be valid');
  assert(res.project.schemaVersion === '1.0.0', 'Invalid schema version');
  assert(res.project.metadata.title === 'Template Title', 'Title mismatch');
  assert(res.project.metadata.authors.length >= 1, 'Missing authors');
  assert(res.project.theme.trim.preset === 'us_trade_6x9', 'Expected us_trade_6x9 preset');
  assert(res.project.sections.length === 9, `Expected 9 sections in sample project, got ${res.project.sections.length}`);
});

runTest('Schema', 'Validates all standard trim presets without unquoted-key issues', () => {
  const presetKeys = Object.keys(TRIM_PRESETS);
  assert(presetKeys.length >= 7, 'Expected at least 7 trim presets');
  for (const preset of presetKeys) {
    const theme = createDefaultTheme(preset);
    assert(theme.trim.preset === preset, `Theme preset mismatch for ${preset}`);
    assert(theme.trim.width && theme.trim.height, `Missing dimensions for preset ${preset}`);
    assert(theme.margins.inner === '0.85in', `Gutter margin mismatch for preset ${preset}`);
  }
});

runTest('Schema', 'Section categorization covers frontmatter, body, and backmatter', () => {
  const front = sampleProjectJson.sections.filter(s => s.type === 'frontmatter');
  const body = sampleProjectJson.sections.filter(s => s.type === 'body');
  const chapters = sampleProjectJson.sections.filter(s => s.subType === 'chapter');
  const parts = sampleProjectJson.sections.filter(s => s.subType === 'part_banner');
  const back = sampleProjectJson.sections.filter(s => s.type === 'backmatter');

  assert(front.length === 4, `Expected 4 frontmatter sections, got ${front.length}`);
  assert(body.length === 3, `Expected 3 body sections, got ${body.length}`);
  assert(chapters.length === 2, `Expected 2 body chapters, got ${chapters.length}`);
  assert(parts.length === 1, `Expected 1 part banner section, got ${parts.length}`);
  assert(back.length === 2, `Expected 2 backmatter sections, got ${back.length}`);
});

runTest('Schema', 'Default subType assigns preface to frontmatter, chapter to body, afterword to backmatter', () => {
  const testProject = validateAndNormalizeBookProject({
    metadata: { title: 'Test Novel', authors: ['Author'] },
    sections: [
      { id: 's1', type: 'frontmatter', title: 'Intro' },
      { id: 's2', type: 'body', title: 'Story' },
      { id: 's3', type: 'backmatter', title: 'Outro' }
    ]
  }).project;

  assert(testProject.sections[0].subType === 'preface', `Expected preface for frontmatter, got ${testProject.sections[0].subType}`);
  assert(testProject.sections[1].subType === 'chapter', `Expected chapter for body, got ${testProject.sections[1].subType}`);
  assert(testProject.sections[2].subType === 'afterword', `Expected afterword for backmatter, got ${testProject.sections[2].subType}`);
});

runTest('Schema', 'Rejects project missing title and author', () => {
  const res = validateAndNormalizeBookProject({
    metadata: { title: '', authors: [] }
  });
  assert(res.valid === false, 'Expected invalid validation result');
  assert(res.issues.some(i => i.field === 'metadata.title'), 'Missing title error');
  assert(res.issues.some(i => i.field === 'metadata.authors'), 'Missing author error');
});

// SUITE 2: SEMANTIC NORMALIZER
console.log('\nSuite 2: Semantic Document Cleaner & Normalizer');

runTest('Normalizer', 'Converts messy Word/Google Docs styling into clean semantic tags', () => {
  const normalizer = new SemanticNormalizer();
  const messyHtml = '<p><span style="font-style: italic; font-size: 12pt;">Italic text</span> and <span style="font-weight: bold; color: red;">Bold text</span></p>';
  const clean = normalizer.normalize(messyHtml);

  assert(clean.includes('<em>Italic text</em>'), 'Failed to preserve italics');
  assert(clean.includes('<strong>Bold text</strong>'), 'Failed to preserve bold');
  assert(!clean.includes('color: red'), 'Failed to strip color attribute');
});

runTest('Normalizer', 'Smart punctuation transforms text WITHOUT corrupting HTML attributes', () => {
  const normalizer = new SemanticNormalizer();
  const input = '<hr class="scene-break" /><p class="author">He said, "It\'s a fine day---or so I thought."</p>';
  const clean = normalizer.normalize(input);

  // HTML attributes must remain intact with straight ASCII quotes
  assert(clean.includes('class="scene-break"'), `HTML attribute corrupted: ${clean}`);
  assert(clean.includes('class="author"'), `HTML attribute corrupted: ${clean}`);

  // Text content must have smart curly quotes and em-dash
  assert(clean.includes('—'), 'Em-dash conversion failed');
  assert(clean.includes('It’s'), 'Apostrophe contraction failed');
  assert(clean.includes('“It’s'), 'Opening double quote failed');
  assert(clean.includes('thought.”'), 'Closing double quote failed');
});

runTest('Normalizer', 'Preserves distinct heading levels (h1, h2, h3)', () => {
  const normalizer = new SemanticNormalizer();
  const input = '<h1>Chapter One</h1><h2>Subtitle</h2><h3>Section</h3>';
  const clean = normalizer.normalize(input);

  assert(clean.includes('<h1>Chapter One</h1>'), `h1 corrupted: ${clean}`);
  assert(clean.includes('<h2>Subtitle</h2>'), `h2 corrupted: ${clean}`);
  assert(clean.includes('<h3>Section</h3>'), `h3 corrupted: ${clean}`);
});

runTest('Normalizer', 'Does NOT wrap closing block tags in <p>', () => {
  const normalizer = new SemanticNormalizer();
  const input = '<blockquote>\n<p>Quote text</p>\n</blockquote>';
  const clean = normalizer.normalize(input);

  assert(!clean.includes('<p></blockquote></p>'), `Invalid closing tag wrap: ${clean}`);
});

runTest('Normalizer', 'Handles em-dash dialogue quotation and complex span styles with classes', () => {
  const normalizer = new SemanticNormalizer();
  const input = '<p><span class="highlight" style="font-style: italic; font-weight: bold;">Important note</span></p><p>—"Wait!"—she cried.</p>';
  const clean = normalizer.normalize(input);

  assert(clean.includes('<strong><em>Important note</em></strong>'), 'Failed to parse combined bold and italic span with class');
  assert(clean.includes('—“Wait!”—'), 'Failed smart quote conversion adjacent to em-dash');
});

// SUITE 3: MARKDOWN PARSER
console.log('\nSuite 3: Markdown Parser & Chapter Segmenter');

runTest('Markdown', 'Parses sample novel markdown without phantom sections at index 0', () => {
  const parser = new MarkdownParser();
  const rawMd = fs.readFileSync(path.join(rootDir, 'src/sample/sample-novel.md'), 'utf8');
  const project = parser.parseToProject(rawMd);

  assert(project.metadata.title === 'Template Title', 'Title mismatch');
  assert(project.metadata.authors[0] === 'Brendan Higgins', 'Author mismatch');
  assert(project.sections.length === 9, `Expected exactly 9 sections, got ${project.sections.length}`);
  assert(project.sections[0].subType === 'title_page', `First section should be title_page, got ${project.sections[0].subType}`);
  assert(project.sections[0].title === 'Title Page', 'First section title mismatch');
});

runTest('Markdown', 'Correctly configures TOC visibility for silent frontmatter vs body chapters', () => {
  const parser = new MarkdownParser();
  const rawMd = fs.readFileSync(path.join(rootDir, 'src/sample/sample-novel.md'), 'utf8');
  const project = parser.parseToProject(rawMd);

  const titleSec = project.sections.find(s => s.subType === 'title_page');
  const copySec = project.sections.find(s => s.subType === 'copyright');
  const dedSec = project.sections.find(s => s.subType === 'dedication');
  const ch1Sec = project.sections.find(s => s.subType === 'chapter');

  assert(titleSec.showInToc === false, 'Title page should not be in TOC');
  assert(copySec.showInToc === false, 'Copyright page should not be in TOC');
  assert(dedSec.showInToc === false, 'Dedication should not be in TOC');
  assert(ch1Sec.showInToc === true, 'Chapter 1 must be in TOC');
  assert(ch1Sec.number === 1, 'Chapter 1 must have number 1');
});

runTest('Markdown', 'Parses trailing backslash as hard line break (<br />) and rejects invisible two spaces', () => {
  const parser = new MarkdownParser();
  // Markdown with visible trailing backslashes
  const mdWithBackslash = `# Chapter 1: Poetry\nLine one of poem\\\nLine two of poem\\\nLine three of poem\n\nSecond stanza.`;
  const project = parser.parseToProject(mdWithBackslash);
  const chSec = project.sections.find(s => s.subType === 'chapter');
  assert(chSec !== undefined, 'Missing chapter section');
  assert(chSec.htmlContent.includes('Line one of poem<br />'), 'Trailing backslash was not converted to <br />');
  assert(chSec.htmlContent.includes('Line two of poem<br />'), 'Second trailing backslash was not converted to <br />');

  // Verify invisible two trailing spaces do NOT create <br /> (per user requirement)
  const mdWithSpaces = `# Chapter 2: Prose\nLine one with spaces  \nLine two without.`;
  const project2 = parser.parseToProject(mdWithSpaces);
  const chSec2 = project2.sections.find(s => s.subType === 'chapter');
  assert(!chSec2.htmlContent.includes('<br />'), 'Invisible two spaces should not create a line break');
});

runTest('Markdown', 'Parses standalone backslash on empty line as 1-line vertical paragraph spacer (with or without blank lines)', () => {
  const parser = new MarkdownParser();
  const mdWithSpacer = `# Chapter 1: Scene\nFirst scene paragraph.\n\n\\\n\nSecond scene paragraph after blank line.\n\\\nThird paragraph without blank lines around backslash.`;
  const project = parser.parseToProject(mdWithSpacer);
  const chSec = project.sections.find(s => s.subType === 'chapter');
  assert(chSec !== undefined, 'Missing chapter section');
  const spacerMatches = chSec.htmlContent.match(/<p class="paragraph-spacer"><br \/><\/p>/g) || [];
  assert(spacerMatches.length === 2, `Expected 2 paragraph-spacer blocks, got ${spacerMatches.length}: ${chSec.htmlContent}`);
});

runTest('Markdown', 'Preserves ISBN lines inline in Copyright section without nested <p> tags or uneven indentation', () => {
  const parser = new MarkdownParser();
  const templateMd = fs.readFileSync(path.join(rootDir, 'template/template-book.md'), 'utf8');
  const project = parser.parseToProject(templateMd);
  const copySec = project.sections.find(s => s.subType === 'copyright');
  assert(copySec !== undefined, 'Missing copyright section');
  assert(copySec.htmlContent.includes('class="section-copyright"'), 'Copyright section should be wrapped in .section-copyright');
  assert(!/<p[^>]*>\s*<p/i.test(copySec.htmlContent), `Nested <p> tags found in copyright HTML: ${copySec.htmlContent}`);
  assert(copySec.htmlContent.includes('ISBN 999-9-999-99999-9 (Paperback)<br />'), `Paperback ISBN should have <br /> line break: ${copySec.htmlContent}`);
  assert(copySec.htmlContent.includes('ISBN 999-9-999-99999-9 (EPUB)</p>'), `EPUB ISBN should close the same <p> block: ${copySec.htmlContent}`);

  // Also verify 3+ ISBN lines with trailing backslashes or single newlines
  const customCopy = parser.parseToProject(`# Copyright\nISBN 999-9-999-99999-1 (Paperback)\\\nISBN 999-9-999-99999-2 (Hardcover)\\\nISBN 999-9-999-99999-3 (EPUB)`);
  const customSec = customCopy.sections[0];
  assert(!/<p[^>]*>\s*<p/i.test(customSec.htmlContent), `Nested <p> tags found in 3-line ISBN HTML: ${customSec.htmlContent}`);
  assert(customSec.htmlContent.includes('ISBN 999-9-999-99999-1 (Paperback)<br />'), 'Paperback ISBN missing <br />');
  assert(customSec.htmlContent.includes('ISBN 999-9-999-99999-2 (Hardcover)<br />'), 'Hardcover ISBN missing <br />');
  assert(customSec.htmlContent.includes('ISBN 999-9-999-99999-3 (EPUB)</p>'), 'EPUB ISBN not in same <p> block');
});

runTest('StudioUI', 'About modal contains Pencil ruler icon attribution for Delapouite under CC BY 3.0', () => {
  const studioHtmlPath = path.join(rootDir, 'web-preview/index.html');
  const html = fs.readFileSync(studioHtmlPath, 'utf8');
  assert(html.includes('Pencil ruler icon by Delapouite under CC BY 3.0'), 'Missing Pencil ruler icon attribution');
});

// SUITE 4: GOOGLE DOCS & DOCX IMPORTERS
console.log('\nSuite 4: Google Docs & DOCX Importers');

runTest('GoogleDocs', 'Imports Google Docs API JSON structure with headings and formatting', () => {
  const importer = new GoogleDocsImporter();
  const fakeGDoc = {
    title: 'The Alchemist Voyage',
    body: {
      content: [
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'HEADING_1' },
            elements: [{ textRun: { content: 'Chapter 1: The Foundry\n' } }]
          }
        },
        {
          paragraph: {
            paragraphStyle: { namedStyleType: 'NORMAL_TEXT' },
            elements: [
              { textRun: { content: 'The ' } },
              { textRun: { content: 'molten glass', textStyle: { bold: true } } },
              { textRun: { content: ' was radiant.\n' } }
            ]
          }
        }
      ]
    }
  };

  const project = importer.importFromApiJson(fakeGDoc, 'Victoria Sterling');
  assert(project.metadata.title === 'The Alchemist Voyage', 'Title mismatch');
  assert(project.sections.length === 1, `Expected 1 section, got ${project.sections.length}`);
  assert(project.sections[0].title === 'Chapter 1: The Foundry', 'Section title mismatch');
  assert(project.sections[0].htmlContent.includes('<strong>molten glass</strong>'), 'Bold formatting missing');
});

runTest('Docx', 'Imports DOCX document.xml string with headings and runs', () => {
  const importer = new DocxImporter();
  const fakeXml = `
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:p>
          <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
          <w:r><w:t>Chapter 1: Arrival</w:t></w:r>
        </w:p>
        <w:p>
          <w:r><w:t>It was a </w:t></w:r>
          <w:r><w:rPr><w:i/></w:rPr><w:t>dark night</w:t></w:r>
          <w:r><w:t>.</w:t></w:r>
        </w:p>
      </w:body>
    </w:document>
  `;

  const project = importer.importFromDocumentXml(fakeXml, 'Docx Novel', 'Author Name');
  assert(project.metadata.title === 'Docx Novel', 'Title mismatch');
  assert(project.sections.length === 1, 'Expected 1 section');
  assert(project.sections[0].title === 'Chapter 1: Arrival', 'Section title mismatch');
  assert(project.sections[0].htmlContent.includes('<em>dark night</em>'), 'Italics missing');
});

// SUITE 5: THEME ENGINE & CSS PAGED MEDIA COMPILER
console.log('\nSuite 5: Theme Engine & CSS Paged Media Compiler');

runTest('ThemeEngine', 'Suppresses text-indent on first paragraph of chapter', () => {
  const engine = new ThemeEngine();
  const css = engine.generateBaseStyles(sampleProjectJson.theme);

  assert(css.includes('.section-content > p:first-of-type'), 'Missing .section-content > p:first-of-type selector');
  assert(css.includes('text-indent: 0 !important;'), 'First paragraph indent not suppressed');
});

runTest('ThemeEngine', 'Supports classic drop cap and 1-line inline bold initial with blockquote immunity', () => {
  const engine = new ThemeEngine();

  // Test 1: Classic drop cap (float: left)
  const classicTheme = {
    ...sampleProjectJson.theme,
    dropCaps: { enabled: true, style: 'classic', lines: 3 }
  };
  const classicCss = engine.generateBaseStyles(classicTheme);
  assert(classicCss.includes('float: left;'), 'Classic drop cap should float left');
  assert(classicCss.includes('blockquote p::first-letter'), 'Missing blockquote dropcap immunity rule');
  assert(classicCss.includes('float: none !important;'), 'Blockquote first-letter must not float');

  // Test 2: Inline bold initial (1 line tall, float: none, 800 weight)
  const inlineTheme = {
    ...sampleProjectJson.theme,
    dropCaps: { enabled: true, style: 'inline_bold', lines: 1 }
  };
  const inlineCss = engine.generateBaseStyles(inlineTheme);
  assert(inlineCss.includes('font-weight: 800 !important;'), 'Inline bold initial must have font-weight: 800');
  assert(inlineCss.includes('display: inline !important;'), 'Inline bold initial must display inline');
  assert(!inlineCss.includes('float: left;'), 'Inline bold initial must NOT float left');

  // Test 3: Small capitals opening styles (float: none, font-variant: small-caps)
  const smallcapsTheme = {
    ...sampleProjectJson.theme,
    dropCaps: { enabled: true, style: 'smallcaps_3', lines: 3 }
  };
  const smallcapsCss = engine.generateBaseStyles(smallcapsTheme);
  assert(smallcapsCss.includes('.chapter-lead-in-words'), 'ThemeEngine must define .chapter-lead-in-words');
  assert(smallcapsCss.includes('font-variant: small-caps;'), 'Smallcaps style must use font-variant: small-caps');
  assert(!smallcapsCss.includes('float: left;'), 'Smallcaps opening styles must NOT float first letter');
});

runTest('PagedMedia', 'Enforces asymmetrical gutter margins for facing book pages', () => {
  const compiler = new CssPagedMediaCompiler();
  const css = compiler.compile(sampleProjectJson);

  // Verso (Left) page: Gutter on RIGHT
  assert(css.includes('@page :left'), 'Missing @page :left selector');
  assert(css.includes('margin-right: 0.85in;'), 'Verso must have gutter on right');
  assert(css.includes('margin-left: 0.55in;'), 'Verso must have outer margin on left');

  // Recto (Right) page: Gutter on LEFT
  assert(css.includes('@page :right'), 'Missing @page :right selector');
  assert(css.includes('margin-left: 0.85in;'), 'Recto must have gutter on left');
  assert(css.includes('margin-right: 0.55in;'), 'Recto must have outer margin on right');
});

runTest('PagedMedia', 'Configures Roman numerals for frontmatter and Arabic reset on chapter 1', () => {
  const compiler = new CssPagedMediaCompiler();
  const css = compiler.compile(sampleProjectJson);

  assert(css.includes('content: counter(page, upper-roman);'), 'Frontmatter must use upper-roman page numbers');
  assert(css.includes('counter-reset: page 1;'), 'Body chapter must reset page counter to 1');
  assert(css.includes('string-set: chapter-title content();'), 'Missing string-set for chapter-title');
  assert(css.includes('content: string(chapter-title);'), 'Missing recto header string(chapter-title)');
});

runTest('PagedMedia', 'Supports author name in verso running header and chapter title in recto running header', () => {
  const compiler = new CssPagedMediaCompiler();
  const projectWithAuthorHeader = {
    ...sampleProjectJson,
    metadata: {
      ...sampleProjectJson.metadata,
      authors: ['Brendan Higgins']
    },
    theme: {
      ...sampleProjectJson.theme,
      runningHeaders: {
        ...sampleProjectJson.theme.runningHeaders,
        enabled: true,
        versoContent: 'author_name',
        rectoContent: 'chapter_title'
      }
    }
  };
  const css = compiler.compile(projectWithAuthorHeader);
  assert(css.includes('content: "Brendan Higgins";'), 'Verso page header should contain author name');
  assert(css.includes('content: string(chapter-title);'), 'Recto page header should contain chapter-title');
});

runTest('PagedMedia', 'Suppresses running headers when runningHeaders.enabled is false', () => {
  const compiler = new CssPagedMediaCompiler();
  const projectWithoutHeaders = {
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      runningHeaders: {
        ...sampleProjectJson.theme.runningHeaders,
        enabled: false
      }
    }
  };
  const css = compiler.compile(projectWithoutHeaders);
  assert(css.includes('@top-left { content: none; }'), 'Verso top-left should be suppressed');
  assert(css.includes('@top-center { content: none; }'), 'Top-center should be suppressed when headers disabled');
  assert(css.includes('@top-right { content: none; }'), 'Recto top-right should be suppressed');
  assert(!css.includes('content: "Template Title";'), 'Book title should not be rendered in header when disabled');
  assert(!css.includes('content: "Brendan Higgins";'), 'Author name should not be rendered in header when disabled');
});


runTest('PagedMedia', 'Generates standalone HTML preview with Paged.js polyfill', () => {
  const generator = new PagedMediaHtmlGenerator();
  const html = generator.generate(sampleProjectJson);

  assert(html.includes('<!DOCTYPE html>'), 'Missing doctype');
  assert(html.includes('paged.polyfill.js'), 'Missing paged.polyfill.js script');
  assert(html.includes('Lorem Ipsum'), 'Missing chapter 1 in preview HTML');
  assert(html.includes('folio-first-body-chapter'), 'Missing first body chapter class for counter reset');
});

// SUITE 6: EPUB 3 BUILDER & BYTE-LEVEL INVARIANTS
console.log('\nSuite 6: EPUB 3 Builder & Byte-Level Invariants');

runTest('EpubBuilder', 'Produces byte-exact EPUB 3 with uncompressed mimetype as first entry', () => {
  const builder = new EpubBuilder();
  const result = builder.build(sampleProjectJson);

  const buf = Buffer.from(result.buffer);
  assert(buf.length > 500, 'EPUB buffer too small');

  // 1. Check PK\x03\x04 signature
  assert(buf[0] === 0x50 && buf[1] === 0x4B && buf[2] === 0x03 && buf[3] === 0x04, 'Invalid ZIP header signature');

  // 2. Compression method at offset 8 must be 0 (Stored)
  const compMethod = buf.readUInt16LE(8);
  assert(compMethod === 0, `mimetype compression method must be 0 (Stored), got ${compMethod}`);

  // 3. Valid MS-DOS date at offset 12 must not be 0
  const modDate = buf.readUInt16LE(12);
  assert(modDate === 0x0021, `ZIP date must be valid MS-DOS date (0x0021), got ${modDate}`);

  // 4. Filename length at offset 26 must be 8 ("mimetype")
  const fnLen = buf.readUInt16LE(26);
  assert(fnLen === 8, `mimetype filename length must be 8, got ${fnLen}`);

  // 5. Filename at offset 30 must be "mimetype"
  const fn = buf.toString('utf8', 30, 38);
  assert(fn === 'mimetype', `First filename must be mimetype, got ${fn}`);

  // 6. Content at offset 38 must be "application/epub+zip"
  const content = buf.toString('utf8', 38, 58);
  assert(content === 'application/epub+zip', `mimetype content must be application/epub+zip, got ${content}`);
});

runTest('EpubBuilder', 'Validates EPUB 3 package document and strict XHTML navigation', () => {
  const builder = new EpubBuilder();
  const result = builder.build(sampleProjectJson);

  const opf = result.fileEntries['OEBPS/content.opf'];
  assert(opf.includes('version="3.0"'), 'OPF missing version="3.0"');
  assert(opf.includes('<dc:title>Template Title</dc:title>'), 'OPF missing title');
  assert(opf.includes('properties="nav"'), 'OPF manifest missing properties="nav"');

  const nav = result.fileEntries['OEBPS/toc.xhtml'];
  assert(nav.includes('<nav epub:type="toc" id="toc">'), 'Nav missing epub:type="toc"');
  assert(nav.includes('hidden="hidden"'), 'Nav landmarks must use strict XHTML hidden="hidden"');

  const ncx = result.fileEntries['OEBPS/toc.ncx'];
  assert(ncx.includes('<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/"'), 'NCX missing namespace');
});

runTest('EpubBuilder', 'Supports Amazon KDP cover image packaging in manifest and OPF metadata', () => {
  const builder = new EpubBuilder();
  const projectWithCover = {
    ...sampleProjectJson,
    metadata: {
      ...sampleProjectJson.metadata,
      coverImage: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/'
    }
  };

  const result = builder.build(projectWithCover);
  const opf = result.fileEntries['OEBPS/content.opf'];

  assert(opf.includes('properties="cover-image"'), 'OPF missing properties="cover-image" for KDP');
  assert(opf.includes('<meta name="cover" content="cover-image"/>'), 'OPF missing meta name="cover" for E-Reader');
  assert(opf.includes('<reference type="cover" title="Cover" href="cover.xhtml"/>'), 'OPF missing guide reference for cover.xhtml');
  assert(opf.includes('properties="svg"'), 'OPF manifest missing properties="svg" for cover.xhtml');
  const spineIdx = opf.indexOf('<spine');
  const firstItemRef = opf.slice(spineIdx).match(/<itemref\b[^>]*\/>/)?.[0] || '';
  assert(firstItemRef.includes('idref="cover"'), `Cover itemref must be first in <spine>, got: ${firstItemRef}`);
  assert(result.fileEntries['OEBPS/cover.xhtml'] && result.fileEntries['OEBPS/cover.xhtml'].includes('<svg'), 'OEBPS/cover.xhtml must wrap cover image in SVG');
  assert(result.fileEntries['OEBPS/images/cover.jpg'], 'Cover binary entry not written into archive');
});

// SUITE 7: END-TO-END PUBLISHING BUILDS
console.log('\nSuite 7: End-to-End Publication File Generation');

const outputDir = path.join(rootDir, 'output');
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

runTest('EndToEnd', 'Generates valid EPUB from sample project JSON using real EpubBuilder', () => {
  const builder = new EpubBuilder();
  const result = builder.build(sampleProjectJson);
  const outPath = path.join(outputDir, result.filename);
  fs.writeFileSync(outPath, Buffer.from(result.buffer));

  assert(fs.existsSync(outPath), 'EPUB file not created');
  const stat = fs.statSync(outPath);
  assert(stat.size > 1000, `EPUB file is unexpectedly small: ${stat.size} bytes`);
  console.log(`    Generated: ${outPath} (${stat.size} bytes)`);
});

runTest('EndToEnd', 'Generates valid EPUB from sample novel Markdown', () => {
  const parser = new MarkdownParser();
  const rawMd = fs.readFileSync(path.join(rootDir, 'src/sample/sample-novel.md'), 'utf8');
  const project = parser.parseToProject(rawMd);

  const builder = new EpubBuilder();
  const result = builder.build(project);
  const outPath = path.join(outputDir, 'template-title-from-md.epub');
  fs.writeFileSync(outPath, Buffer.from(result.buffer));

  assert(fs.existsSync(outPath), 'EPUB from Markdown not created');
  const stat = fs.statSync(outPath);
  assert(stat.size > 1000, `EPUB from Markdown is unexpectedly small: ${stat.size} bytes`);
  console.log(`    Generated: ${outPath} (${stat.size} bytes)`);
});

runTest('EndToEnd', 'Generates print-ready CSS Paged Media HTML preview with Paged.js', () => {
  const generator = new PagedMediaHtmlGenerator();
  const html = generator.generate(sampleProjectJson);
  const outPath = path.join(outputDir, 'template-title-print-preview.html');
  fs.writeFileSync(outPath, html, 'utf8');

  assert(fs.existsSync(outPath), 'Print preview HTML not created');
  const stat = fs.statSync(outPath);
  assert(stat.size > 2000, `Print preview HTML is unexpectedly small: ${stat.size} bytes`);
  console.log(`    Generated: ${outPath} (${stat.size} bytes)`);
});

// SUITE 8: CLI SCRIPT VERIFICATION
console.log('\nSuite 8: CLI Build Script Verification');

runTest('CLI', 'Running node dist/cli/kerning-cli.js build src/sample/sample-project.json generates EPUB and PDF preview in output/', () => {
  const epubPath = path.join(rootDir, 'output', 'template-title.epub');
  const previewPath = path.join(rootDir, 'output', 'template-title-print-preview.html');

  if (fs.existsSync(epubPath)) fs.unlinkSync(epubPath);
  if (fs.existsSync(previewPath)) fs.unlinkSync(previewPath);

  // Also verify --help and --version options
  const helpOutput = child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" --help`,
    { encoding: 'utf8', cwd: rootDir }
  );
  assert(helpOutput.includes('Kerning CLI') && helpOutput.includes('Usage:'), 'Help output failed');

  const versionOutput = child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" --version`,
    { encoding: 'utf8', cwd: rootDir }
  );
  assert(versionOutput.trim() === '0.1.0', 'Version output failed');

  const cliOutput = child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" build "${path.join(rootDir, 'src/sample/sample-project.json')}"`,
    { encoding: 'utf8', cwd: rootDir }
  );

  assert(fs.existsSync(epubPath), 'CLI default output did not generate EPUB');
  assert(fs.existsSync(previewPath), 'CLI default output did not generate Print Preview HTML');
  const epubStat = fs.statSync(epubPath);
  const previewStat = fs.statSync(previewPath);
  assert(epubStat.size > 1000, `CLI generated EPUB file too small: ${epubStat.size} bytes`);
  assert(previewStat.size > 2000, `CLI generated Print Preview HTML too small: ${previewStat.size} bytes`);
  console.log(`    CLI generated EPUB: ${epubPath} (${epubStat.size} bytes)`);
  console.log(`    CLI generated HTML Preview: ${previewPath} (${previewStat.size} bytes)`);
});

runTest('CLI', 'Running node dist/cli/kerning-cli.js src/sample/sample-novel.md --out output generates EPUB and preview', () => {
  const epubPath = path.join(rootDir, 'output', 'template-title.epub');
  const previewPath = path.join(rootDir, 'output', 'template-title-print-preview.html');

  if (fs.existsSync(epubPath)) fs.unlinkSync(epubPath);
  if (fs.existsSync(previewPath)) fs.unlinkSync(previewPath);

  const cliOutput = child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" "${path.join(rootDir, 'src/sample/sample-novel.md')}" --out "${path.join(rootDir, 'output')}"`,
    { encoding: 'utf8', cwd: rootDir }
  );

  assert(fs.existsSync(epubPath), 'CLI Markdown build did not generate EPUB');
  assert(fs.existsSync(previewPath), 'CLI Markdown build did not generate Print Preview HTML');
  const epubStat = fs.statSync(epubPath);
  const previewStat = fs.statSync(previewPath);
  assert(epubStat.size > 1000, `CLI generated EPUB file too small: ${epubStat.size} bytes`);
  assert(previewStat.size > 2000, `CLI generated Print Preview HTML too small: ${previewStat.size} bytes`);
});

runTest('CLI', 'Running node dist/cli/kerning-cli.js build src/sample/sample-project.json --out output generates EPUB and preview', () => {
  const epubPath = path.join(rootDir, 'output', 'template-title.epub');
  const previewPath = path.join(rootDir, 'output', 'template-title-print-preview.html');

  if (fs.existsSync(epubPath)) fs.unlinkSync(epubPath);
  if (fs.existsSync(previewPath)) fs.unlinkSync(previewPath);

  const cliOutput = child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" build "${path.join(rootDir, 'src/sample/sample-project.json')}" --out "${path.join(rootDir, 'output')}"`,
    { encoding: 'utf8', cwd: rootDir }
  );

  assert(fs.existsSync(epubPath), 'CLI build subcommand with --out failed to generate EPUB');
  assert(fs.existsSync(previewPath), 'CLI build subcommand with --out failed to generate Print Preview HTML');
  const epubStat = fs.statSync(epubPath);
  const previewStat = fs.statSync(previewPath);
  assert(epubStat.size > 1000, `CLI generated EPUB file too small: ${epubStat.size} bytes`);
  assert(previewStat.size > 2000, `CLI generated Print Preview HTML too small: ${previewStat.size} bytes`);

  // Edge case 1: Verify -o flag with custom directory
  const customOutDir = path.join(rootDir, 'output', 'custom_test_cli');
  child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" build "${path.join(rootDir, 'src/sample/sample-project.json')}" -o "${customOutDir}"`,
    { encoding: 'utf8', cwd: rootDir }
  );
  assert(fs.existsSync(path.join(customOutDir, 'template-title.epub')), 'CLI with -o flag failed');
  fs.rmSync(customOutDir, { recursive: true, force: true });

  // Edge case 2: Verify non-existent file exits with non-zero exit code
  let nonexistentFailed = false;
  try {
    child_process.execSync(
      `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" nonexistent-file.json`,
      { stdio: 'pipe', cwd: rootDir }
    );
  } catch {
    nonexistentFailed = true;
  }
  assert(nonexistentFailed, 'CLI should exit with error on nonexistent file');

  // Edge case 3: Verify unsupported file extension exits with non-zero exit code
  const dummyTxt = path.join(rootDir, 'output', 'test.txt');
  fs.writeFileSync(dummyTxt, 'hello', 'utf8');
  let unsupportedFailed = false;
  try {
    child_process.execSync(
      `node "${path.join(rootDir, 'dist/cli/kerning-cli.js')}" "${dummyTxt}"`,
      { stdio: 'pipe', cwd: rootDir }
    );
  } catch {
    unsupportedFailed = true;
  }
  if (fs.existsSync(dummyTxt)) fs.unlinkSync(dummyTxt);
  assert(unsupportedFailed, 'CLI should exit with error on unsupported file extension');

  // Edge case 4: Verify legacy folioforge-cli.js backward-compatibility alias
  const legacyOutput = child_process.execSync(
    `node "${path.join(rootDir, 'dist/cli/folioforge-cli.js')}" --version`,
    { encoding: 'utf8', cwd: rootDir }
  );
  assert(legacyOutput.trim() === '0.1.0', 'Legacy CLI alias failed');
});

// SUITE 9: ELECTRON DESKTOP INTEGRATION & DESKTOPBRIDGE SERVICE
console.log('\nSuite 9: Electron Desktop Integration & DesktopBridge Service');

runTest('Electron', 'DesktopBridge initializes and loads sample project correctly', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  assert(sample.metadata.title === 'Template Title', 'Sample project title mismatch');
  assert(sample.sections.length === 9, `Expected 9 sections in sample project, got ${sample.sections.length}`);
});

runTest('Electron', 'DesktopBridge imports custom font files and saves them alongside project', () => {
  const bridge = new DesktopBridge(rootDir);
  const testFontDir = path.join(rootDir, 'output', 'test_fonts_src');
  if (!fs.existsSync(testFontDir)) fs.mkdirSync(testFontDir, { recursive: true });
  const testFontPath = path.join(testFontDir, 'SciFiRobotic-Bold.woff2');
  fs.writeFileSync(testFontPath, Buffer.from('d09k0001dummyfontdata'));

  const testProjectDir = path.join(rootDir, 'output', 'test_project_dir');
  if (!fs.existsSync(testProjectDir)) fs.mkdirSync(testProjectDir, { recursive: true });
  const testProjectFile = path.join(testProjectDir, 'novel.kerning');

  const importRes = bridge.importCustomFont(testFontPath, testProjectFile);
  assert(importRes.success === true, `Font import failed: ${importRes.error}`);
  assert(importRes.font.format === 'woff2', 'Font format mismatch');
  assert(importRes.font.dataUrl.startsWith('data:font/woff2;base64,'), 'Font dataUrl missing');

  const savedFontPath = path.join(testProjectDir, importRes.font.path);
  assert(fs.existsSync(savedFontPath), 'Font was not saved into fonts/ directory alongside project');

  // Verify missing font warning on load
  fs.unlinkSync(savedFontPath);
  const dummyProject = {
    metadata: { title: 'Missing Font Book', authors: ['Test Author'] },
    theme: {
      typography: {
        bodyFont: 'Merriweather',
        customFonts: [importRes.font]
      }
    },
    sections: [{ id: 's1', type: 'body', title: 'Ch 1', htmlContent: '<p>Text</p>' }]
  };
  fs.writeFileSync(testProjectFile, JSON.stringify(dummyProject, null, 2));

  const loadCheck = bridge.loadProjectFromFile(testProjectFile);
  assert(loadCheck.success === true, 'Project should load despite missing font');
  assert(Array.isArray(loadCheck.missingFonts) && loadCheck.missingFonts.length === 1, 'Expected 1 missing font warning');
  assert(loadCheck.missingFonts[0] === importRes.font.name, 'Missing font name mismatch');

  // Clean up test directories
  fs.rmSync(testFontDir, { recursive: true, force: true });
  fs.rmSync(testProjectDir, { recursive: true, force: true });
});

runTest('Electron', 'DesktopBridge imports TrueType (.ttf) and OpenType (.otf) fonts with proper MIME types', () => {
  const bridge = new DesktopBridge(rootDir);
  const testFontDir = path.join(rootDir, 'output', 'test_fonts_ttf_otf');
  if (!fs.existsSync(testFontDir)) fs.mkdirSync(testFontDir, { recursive: true });

  const ttfPath = path.join(testFontDir, 'SpecialityMono-Regular.ttf');
  const otfPath = path.join(testFontDir, 'LiteraryDisplay-Italic.otf');
  fs.writeFileSync(ttfPath, Buffer.from('truetypedummybinarydata'));
  fs.writeFileSync(otfPath, Buffer.from('opentypedummybinarydata'));

  const testProjectDir = path.join(rootDir, 'output', 'test_ttf_otf_project');
  if (!fs.existsSync(testProjectDir)) fs.mkdirSync(testProjectDir, { recursive: true });
  const testProjectFile = path.join(testProjectDir, 'book.kerning');

  // Test TTF import
  const ttfRes = bridge.importCustomFont(ttfPath, testProjectFile);
  assert(ttfRes.success === true, `TTF font import failed: ${ttfRes.error}`);
  assert(ttfRes.font.format === 'truetype', `Expected truetype format, got ${ttfRes.font.format}`);
  assert(ttfRes.font.dataUrl.startsWith('data:font/ttf;base64,'), 'TTF dataUrl prefix missing');
  const savedTtfPath = path.join(testProjectDir, ttfRes.font.path);
  assert(fs.existsSync(savedTtfPath), 'TTF font file was not copied to fonts/ folder');

  // Test OTF import
  const otfRes = bridge.importCustomFont(otfPath, testProjectFile);
  assert(otfRes.success === true, `OTF font import failed: ${otfRes.error}`);
  assert(otfRes.font.format === 'opentype', `Expected opentype format, got ${otfRes.font.format}`);
  assert(otfRes.font.dataUrl.startsWith('data:font/otf;base64,'), 'OTF dataUrl prefix missing');
  const savedOtfPath = path.join(testProjectDir, otfRes.font.path);
  assert(fs.existsSync(savedOtfPath), 'OTF font file was not copied to fonts/ folder');

  // Verify loading project resolves both TTF and OTF fonts without missing warnings
  const testProj = {
    metadata: { title: 'Font Variety Book', authors: ['Typesetter'] },
    theme: {
      typography: {
        bodyFont: 'EB Garamond',
        customFonts: [ttfRes.font, otfRes.font]
      }
    },
    sections: [{ id: 'sec-1', type: 'body', title: 'Chapter 1', htmlContent: '<p>Content</p>' }]
  };
  fs.writeFileSync(testProjectFile, JSON.stringify(testProj, null, 2));

  const loadRes = bridge.loadProjectFromFile(testProjectFile);
  assert(loadRes.success === true, 'Failed to load project with TTF and OTF fonts');
  assert(!loadRes.missingFonts || loadRes.missingFonts.length === 0, 'Unexpected missing fonts warning');
  const loadedFonts = loadRes.project.theme.typography.customFonts;
  assert(loadedFonts[0].dataUrl.startsWith('data:font/ttf;base64,'), 'Loaded TTF dataUrl missing');
  assert(loadedFonts[1].dataUrl.startsWith('data:font/otf;base64,'), 'Loaded OTF dataUrl missing');

  // Clean up
  fs.rmSync(testFontDir, { recursive: true, force: true });
  fs.rmSync(testProjectDir, { recursive: true, force: true });
});

runTest('Markdown', 'Parses section breakers into part_banner sections with centered layout', () => {
  const parser = new MarkdownParser();
  const md = `# Title Page\nMy Book\n\n# Part 1: The Gathering\n\n# Chapter 1: The Journey\n\nOnce upon a time.`;
  const project = parser.parseToProject(md);

  const partSec = project.sections.find(s => s.subType === 'part_banner');
  assert(partSec !== undefined, 'Expected part_banner section');
  assert(partSec.title === 'Part 1: The Gathering', 'Part title mismatch');
  assert(partSec.showTitleInPrint === false, 'part_banner should have showTitleInPrint false');
  assert(partSec.pageBreakBefore === 'right', 'part_banner should page break right');
  assert(partSec.htmlContent.includes('part-banner-container'), 'Missing part-banner-container markup');
});

runTest('ThemeEngine', 'Generates @font-face and inset-font CSS variables for custom fonts and insets', () => {
  const theme = createDefaultTheme('trade_5.5x8.5');
  theme.typography.headingFont = "'Cinzel', serif";
  theme.typography.insetFont = "'Space Mono', monospace";
  theme.typography.customFonts = [
    {
      name: 'CustomRobotic',
      role: 'inset',
      path: 'fonts/custom-robotic.woff2',
      dataUrl: 'data:font/woff2;base64,ZmFrZQ==',
      format: 'woff2'
    }
  ];

  const engine = new ThemeEngine();
  const css = engine.generateBaseStyles(theme);
  assert(css.includes('--heading-font: \'Cinzel\', serif;'), 'Missing --heading-font variable');
  assert(css.includes('--inset-font: \'Space Mono\', monospace;'), 'Missing --inset-font variable');
  assert(css.includes('@font-face'), 'Missing @font-face definition for custom font');
  assert(css.includes('font-family: "CustomRobotic";'), 'Custom font name missing from @font-face');
  assert(css.includes('blockquote, .inset-text, pre, code'), 'Missing blockquote inset styling');
  assert(css.includes('font-family: var(--inset-font);'), 'Blockquotes should use var(--inset-font)');
});

runTest('Electron', 'DesktopBridge slugify sanitizes titles for filesystem filenames', () => {
  const bridge = new DesktopBridge(rootDir);
  assert(bridge.slugify('The Chronicles of Aethelgard: Book 1') === 'the-chronicles-of-aethelgard-book-1', 'Slug mismatch 1');
  assert(bridge.slugify('Special !@#$ Characters & Accents 123') === 'special-characters-accents-123', 'Slug mismatch 2');
});

runTest('Electron', 'DesktopBridge saves and loads BookProject JSON files with validation', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  const testOutJson = path.join(rootDir, 'output', 'test-desktop-project.json');

  if (fs.existsSync(testOutJson)) fs.unlinkSync(testOutJson);

  const saveRes = bridge.saveProject(sample, testOutJson);
  assert(saveRes.success === true, `Save failed: ${saveRes.error}`);
  assert(fs.existsSync(testOutJson), 'Saved file not found');

  const loadRes = bridge.loadProjectFromFile(testOutJson);
  assert(loadRes.success === true, `Load failed: ${loadRes.error}`);
  assert(loadRes.project.metadata.title === sample.metadata.title, 'Loaded project title mismatch');
  assert(loadRes.project.metadata.authors[0] === sample.metadata.authors[0], 'Loaded project authors mismatch');
  assert(loadRes.project.theme.runningHeaders.enabled === sample.theme.runningHeaders.enabled, 'Running headers enabled state mismatch');
  assert(loadRes.project.theme.runningHeaders.versoContent === sample.theme.runningHeaders.versoContent, 'Running headers verso content mismatch');

  // Verify invalid project rejection
  const invalidSave = bridge.saveProject({ metadata: { title: '', authors: [] } }, path.join(rootDir, 'output', 'invalid.json'));
  assert(invalidSave.success === false, 'Invalid project should fail to save');

  fs.unlinkSync(testOutJson);
});

runTest('Electron', 'DesktopBridge saves small .kerning file referencing external .md and reloads chapters dynamically', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  const mdContent = `# Chapter 1: The Beginning\n\nIt was a dark and stormy night.\n\n# Chapter 2: The Aftermath\n\nThe storm had passed.\n`;
  sample.rawMarkdown = mdContent;
  sample.metadata.title = 'External Test Book';

  const testKerningPath = path.join(rootDir, 'output', 'external-test-book.kerning');
  const expectedMdPath = path.join(rootDir, 'output', 'external-test-book.md');

  if (fs.existsSync(testKerningPath)) fs.unlinkSync(testKerningPath);
  if (fs.existsSync(expectedMdPath)) fs.unlinkSync(expectedMdPath);

  const saveRes = bridge.saveProject(sample, testKerningPath);
  assert(saveRes.success === true, `Save failed: ${saveRes.error}`);
  assert(fs.existsSync(testKerningPath), 'Kerning project file not written');
  assert(fs.existsSync(expectedMdPath), 'External markdown file was not written alongside project');

  // Verify external .md content
  const writtenMd = fs.readFileSync(expectedMdPath, 'utf8');
  assert(writtenMd === mdContent, 'Markdown content written to disk mismatch');

  // Verify .kerning file is tiny and does NOT embed rawMarkdown or HTML bodies
  const rawKerningStr = fs.readFileSync(testKerningPath, 'utf8');
  const parsedKerning = JSON.parse(rawKerningStr);
  assert(!parsedKerning.rawMarkdown, '.kerning file should NOT contain rawMarkdown');
  assert(parsedKerning.manuscript && parsedKerning.manuscript.path === 'external-test-book.md', 'Manuscript relative path mismatch');
  assert(rawKerningStr.length < 3500, `.kerning file should be tiny (< 3.5KB), got ${rawKerningStr.length} bytes`);

  // Verify loading .kerning reconstructs chapters dynamically from external .md
  const loadRes = bridge.loadProjectFromFile(testKerningPath);
  assert(loadRes.success === true, `Failed to load project: ${loadRes.error}`);
  assert(loadRes.project.sections.length >= 2, 'Sections were not reconstructed from external markdown');
  assert(loadRes.project.rawMarkdown === mdContent, 'rawMarkdown was not loaded from external file');
  assert(loadRes.project.sections[0].htmlContent.includes('stormy night'), 'Section content not parsed correctly');

  fs.unlinkSync(testKerningPath);
  fs.unlinkSync(expectedMdPath);
});


runTest('Electron', 'DesktopBridge loads Markdown manuscripts directly from disk', () => {
  const bridge = new DesktopBridge(rootDir);
  const mdPath = path.join(rootDir, 'src/sample/sample-novel.md');
  const loadRes = bridge.loadProjectFromFile(mdPath);

  assert(loadRes.success === true, `Failed to load markdown: ${loadRes.error}`);
  assert(loadRes.project.metadata.title === 'Template Title', 'Markdown title mismatch');
  assert(loadRes.project.sections.length >= 2, 'Markdown chapters missing');

  // Edge case: Non-existent file
  const nonexistent = bridge.loadProjectFromFile('nonexistent-path.json');
  assert(nonexistent.success === false, 'Nonexistent file should return error');

  // Edge case: Unsupported extension
  const testTxt = path.join(rootDir, 'output', 'dummy.txt');
  fs.writeFileSync(testTxt, 'content');
  const unsupported = bridge.loadProjectFromFile(testTxt);
  fs.unlinkSync(testTxt);
  assert(unsupported.success === false, 'Unsupported file format should return error');
});

runTest('Electron', 'DesktopBridge imports raw markdown with custom metadata overrides', () => {
  const bridge = new DesktopBridge(rootDir);
  const md = `# Part One\n\n## Chapter 1\n\nIt was a dark and stormy night.`;
  const proj = bridge.importMarkdown(md, { title: 'Test Book', authors: ['Arthur Pendelton'] });
  assert(proj.metadata.title === 'Test Book', 'Custom title not applied');
  assert(proj.metadata.authors[0] === 'Arthur Pendelton', 'Custom author not applied');
  assert(proj.sections.length >= 1, 'Expected parsed sections from markdown');
});

runTest('Electron', 'DesktopBridge exports compliant EPUB 3 directly to disk', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  const testEpub = path.join(rootDir, 'output', 'test-desktop-bridge.epub');

  if (fs.existsSync(testEpub)) fs.unlinkSync(testEpub);

  const res = bridge.exportEpub(sample, testEpub);
  assert(res.success === true, `EPUB export failed: ${res.error}`);
  assert(fs.existsSync(testEpub), 'EPUB output file not created');
  assert(res.sizeBytes > 1000, `EPUB file unexpectedly small: ${res.sizeBytes}`);

  // Verify mimetype at byte 0
  const buf = fs.readFileSync(testEpub);
  assert(buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04, 'ZIP header magic mismatch');
  const mimetypeAscii = buf.subarray(30, 38).toString('ascii');
  assert(mimetypeAscii === 'mimetype', 'mimetype filename missing at expected offset');

  fs.unlinkSync(testEpub);
});

runTest('Electron', 'DesktopBridge generates complete CSS Paged Media print preview HTML', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  const html = bridge.generatePrintHtml(sample);

  assert(html.includes('@page'), 'Missing @page CSS rules');
  assert(html.includes('paged.polyfill.js'), 'Missing Paged.js polyfill reference');
  assert(html.includes('Template Title'), 'Missing book title in HTML');
});

runTest('Electron', 'Electron configuration, package manifest, and UI bindings verified', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert(pkg.main === 'dist/electron/main.js', 'package.json main must point to dist/electron/main.js');
  assert(pkg.scripts.electron === 'electron .', 'Missing electron run script');
  assert(fs.existsSync(path.join(rootDir, 'dist/electron/main.js')), 'Missing dist/electron/main.js');
  assert(fs.existsSync(path.join(rootDir, 'dist/electron/preload.js')), 'Missing dist/electron/preload.js');

  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('folioforgeNative'), 'Studio HTML missing folioforgeNative bridge logic');
  assert(previewHtml.includes('desktop-toast'), 'Studio HTML missing desktop notification toast');
  assert(previewHtml.includes('desktop-project-group'), 'Studio HTML missing desktop project controls');
  assert(previewHtml.includes('window.PagedConfig = { auto: false }'), 'Studio HTML missing PagedConfig auto: false to prevent body destruction');
  assert(previewHtml.includes('chapter-nav-group'), 'Studio HTML missing chapter navigation panel');
  assert(previewHtml.includes('chapters-list'), 'Studio HTML missing chapters list container');
  assert(previewHtml.includes('chapter-count-badge'), 'Studio HTML missing chapter count badge');
  assert(previewHtml.includes('DEFAULT_SAMPLE_PROJECT'), 'Studio HTML missing bundled default sample project');
  assert(previewHtml.includes('Content-Security-Policy'), 'Studio HTML missing Content-Security-Policy');
  assert(!previewHtml.includes('https://unpkg.com/pagedjs/dist/paged.polyfill.js'), 'Studio HTML must be offline without external Paged.js CDN script');
  assert(previewHtml.includes("document.readyState === 'loading'"), 'Studio HTML missing resilient document.readyState check');
  assert(previewHtml.includes('id="sidebar-edit-search"'), 'Studio HTML missing sidebar-edit-search container');
  assert(previewHtml.includes('id="markdown-search-input"'), 'Studio HTML missing markdown search input');
  assert(previewHtml.includes('id="markdown-replace-input"'), 'Studio HTML missing markdown replace input');
  assert(previewHtml.includes('executeReplaceAll'), 'Studio HTML missing executeReplaceAll handler');
  assert(previewHtml.includes('searchOptions'), 'Studio HTML missing searchOptions logic');

  // Verify main.js entrypoint forwards to dist/src/electron/main.js
  const distMain = fs.readFileSync(path.join(rootDir, 'dist/electron/main.js'), 'utf8');
  assert(distMain.includes('../src/electron/main.js'), 'dist/electron/main.js must forward to dist/src/electron/main.js');

  // Verify IPC bridge handlers in main.ts
  const mainTs = fs.readFileSync(path.join(rootDir, 'src/electron/main.ts'), 'utf8');
  assert(mainTs.includes('folioforge:open-project-dialog'), 'main.ts missing folioforge:open-project-dialog IPC handler');
  assert(mainTs.includes('folioforge:load-sample-project'), 'main.ts missing folioforge:load-sample-project IPC handler');
  assert(mainTs.includes('folioforge:save-project'), 'main.ts missing folioforge:save-project IPC handler');
  assert(mainTs.includes('folioforge:export-epub'), 'main.ts missing folioforge:export-epub IPC handler');
  assert(mainTs.includes('folioforge:export-pdf'), 'main.ts missing folioforge:export-pdf IPC handler');

  // Verify Preload bridge in preload.ts
  const preloadTs = fs.readFileSync(path.join(rootDir, 'src/electron/preload.ts'), 'utf8');
  assert(preloadTs.includes('openProjectFile:'), 'preload.ts missing openProjectFile');
  assert(preloadTs.includes('loadSampleProject:'), 'preload.ts missing loadSampleProject');
  assert(preloadTs.includes('saveProjectFile:'), 'preload.ts missing saveProjectFile');
  assert(preloadTs.includes('exportEpub:'), 'preload.ts missing exportEpub');
  assert(preloadTs.includes('exportPdf:'), 'preload.ts missing exportPdf');

  // Verify View Mode Toolbar & Spacing Integrity
  assert(previewHtml.includes('canvas-toolbar'), 'Studio HTML missing floating canvas-toolbar');
  assert(previewHtml.includes('view-mode-selector'), 'Studio HTML missing view-mode-selector');
  assert(previewHtml.includes('data-mode="single"'), 'Studio HTML missing single page feed button');
  assert(previewHtml.includes('data-mode="spread"'), 'Studio HTML missing 2-page spread button');
  assert(previewHtml.includes('data-mode="kindle"'), 'Studio HTML missing kindle view mode button');
  assert(!previewHtml.includes('Sidebar View Mode'), 'Sidebar still contains redundant view mode controls');
  assert(previewHtml.includes('function setViewMode('), 'Studio HTML missing setViewMode function');
  assert(previewHtml.includes('.folio-spread'), 'Studio HTML missing .folio-spread paired layout styles');
  assert(!previewHtml.includes('margin-right: 36px;'), 'Studio HTML still contains broken asymmetric margin-right: 36px bug');

  // Verify native menu bar is removed and project directory open handler exists
  assert(mainTs.includes('Menu.setApplicationMenu(null)'), 'main.ts should set application menu to null');
  assert(mainTs.includes('autoHideMenuBar: true'), 'main.ts BrowserWindow should have autoHideMenuBar: true');
  assert(mainTs.includes('folioforge:open-project-directory'), 'main.ts missing folioforge:open-project-directory IPC handler');
  assert(preloadTs.includes('openProjectDirectory:'), 'preload.ts missing openProjectDirectory');
  assert(previewHtml.includes('handleOpenProjectDirectory()'), 'Studio HTML missing handleOpenProjectDirectory');
  assert(previewHtml.includes('Open Project Directory'), 'Studio HTML missing Open Project Directory button');

  // Verify application icon resolution and web-preview favicon
  assert(mainTs.includes('resolveAppIcon()'), 'main.ts missing resolveAppIcon function');
  assert(mainTs.includes('icon: appIcon'), 'main.ts BrowserWindow missing custom app icon');
  assert(previewHtml.includes('icons/pencil-ruler.png'), 'web-preview/index.html missing favicon link to icons/pencil-ruler.png');
  assert(fs.existsSync(path.join(rootDir, 'icons/pencil-ruler.png')), 'icons/pencil-ruler.png missing');
  assert(fs.existsSync(path.join(rootDir, 'web-preview/icons/pencil-ruler.png')), 'web-preview/icons/pencil-ruler.png missing');
});

runTest('Electron', 'Standalone Electron-Bun unit test suite executes and passes', () => {
  const electronBunTests = path.join(rootDir, 'dist/tests/test-electron-bun.js');
  if (fs.existsSync(electronBunTests)) {
    const output = child_process.execSync(`node "${electronBunTests}"`, { encoding: 'utf8', cwd: rootDir });
    assert(!output.includes('FAIL'), `test-electron-bun reported failures: ${output}`);
  }
});

// SUITE 10: BUN TOOLING, BUNDLING & PACKAGING
console.log('\nSuite 10: Bun Tooling, Bundling & Distribution Packaging');

runTest('Bun', 'bunfig.toml configuration exists and has valid settings', () => {
  const bunfigPath = path.join(rootDir, 'bunfig.toml');
  assert(fs.existsSync(bunfigPath), 'bunfig.toml missing');
  const content = fs.readFileSync(bunfigPath, 'utf8');
  assert(content.includes('[test]'), 'bunfig.toml missing [test] section');
});

runTest('Bun', 'scripts/build-bun.js executes successfully and generates build-manifest.json', () => {
  const buildScript = path.join(rootDir, 'scripts/build-bun.js');
  assert(fs.existsSync(buildScript), 'build-bun.js missing');

  child_process.execSync(`node "${buildScript}"`, { encoding: 'utf8', cwd: rootDir });

  const manifestPath = path.join(rootDir, 'dist/build-manifest.json');
  assert(fs.existsSync(manifestPath), 'dist/build-manifest.json not created');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert(manifest.success === true, 'Build manifest indicates failure');
  assert(manifest.artifacts.length >= 4, 'Insufficient artifacts in build manifest');
});

runTest('Bun', 'scripts/package-electron.js stages complete desktop package distribution', () => {
  const pkgScript = path.join(rootDir, 'scripts/package-electron.js');
  assert(fs.existsSync(pkgScript), 'package-electron.js missing');

  child_process.execSync(`node "${pkgScript}"`, { encoding: 'utf8', cwd: rootDir });

  const packageDir = path.join(rootDir, 'dist/package');
  assert(fs.existsSync(packageDir), 'dist/package directory missing');
  assert(fs.existsSync(path.join(packageDir, 'package.json')), 'dist/package/package.json missing');
  assert(fs.existsSync(path.join(packageDir, 'release-manifest.json')), 'dist/package/release-manifest.json missing');
  assert(fs.existsSync(path.join(packageDir, 'dist/electron/main.js')), 'dist/package/dist/electron/main.js missing');
  assert(fs.existsSync(path.join(packageDir, 'web-preview/index.html')), 'dist/package/web-preview/index.html missing');

  const releaseManifest = JSON.parse(fs.readFileSync(path.join(packageDir, 'release-manifest.json'), 'utf8'));
  assert(releaseManifest.entrypoint === 'dist/electron/main.js', 'Release manifest entrypoint mismatch');
  assert(releaseManifest.preload === 'dist/electron/preload.js', 'Release manifest preload mismatch');
});

runTest('Bun', 'scripts/run-electron.js and scripts/run-electron.ts provide resilient Electron resolution', () => {
  const launcherJs = path.join(rootDir, 'scripts/run-electron.js');
  const launcherTs = path.join(rootDir, 'scripts/run-electron.ts');
  assert(fs.existsSync(launcherJs), 'scripts/run-electron.js missing');
  assert(fs.existsSync(launcherTs), 'scripts/run-electron.ts missing');

  // Verify exported API contracts
  assert(typeof findElectronExecutable === 'function', 'findElectronExecutable function missing');
  assert(typeof resolveOrInstallElectron === 'function', 'resolveOrInstallElectron function missing');
  assert(typeof printMissingElectronGuidance === 'function', 'printMissingElectronGuidance function missing');
  assert(typeof prepareLaunchArgs === 'function', 'prepareLaunchArgs function missing');

  // Verify TS launcher mirrors exported functions
  const tsContent = fs.readFileSync(launcherTs, 'utf8');
  assert(tsContent.includes('export function findElectronExecutable'), 'TS launcher missing findElectronExecutable export');
  assert(tsContent.includes('export function resolveOrInstallElectron'), 'TS launcher missing resolveOrInstallElectron export');
  assert(tsContent.includes('export function printMissingElectronGuidance'), 'TS launcher missing printMissingElectronGuidance export');
  assert(tsContent.includes('export function prepareLaunchArgs'), 'TS launcher missing prepareLaunchArgs export');
  assert(tsContent.includes('export async function launchElectron'), 'TS launcher missing launchElectron export');

  // Verify prepareLaunchArgs CLI argument handling
  const defaultLaunch = prepareLaunchArgs();
  assert(defaultLaunch.appTarget === '.', 'Default app target should be .');
  assert(defaultLaunch.spawnArgs.length === 1 && defaultLaunch.spawnArgs[0] === '.', 'Default spawnArgs should be [.]');

  const flagLaunch = prepareLaunchArgs(['--dev', '--inspect']);
  assert(flagLaunch.appTarget === '.', 'Flag-only launch should keep . as app target');
  assert(flagLaunch.spawnArgs[0] === '.' && flagLaunch.spawnArgs[1] === '--dev' && flagLaunch.spawnArgs[2] === '--inspect', 'Flags should be appended after app target');

  const customAppLaunch = prepareLaunchArgs(['dist/package', '--enable-logging']);
  assert(customAppLaunch.appTarget === 'dist/package', 'Custom target path should be preserved');
  assert(customAppLaunch.spawnArgs[0] === 'dist/package' && customAppLaunch.spawnArgs[1] === '--enable-logging', 'Custom target and flags should be formatted correctly');

  // Verify package.json and bunfig.toml trustedDependencies configuration for Bun
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  assert(Array.isArray(pkg.trustedDependencies) && pkg.trustedDependencies.includes('electron'), 'package.json missing trustedDependencies: ["electron"]');

  const bunfig = fs.readFileSync(path.join(rootDir, 'bunfig.toml'), 'utf8');
  assert(bunfig.includes('trustedDependencies'), 'bunfig.toml missing trustedDependencies setting');

  // Verify resolution returns string or null without thrown errors
  const res = findElectronExecutable(rootDir);
  assert(res === null || typeof res === 'string', 'findElectronExecutable unexpected return type');

  // Verify mock resolution in node_modules/.bin
  const mockBase = path.join(rootDir, 'output', 'test-suite-mock-runner');
  const mockBinDir = path.join(mockBase, 'node_modules', '.bin');
  fs.mkdirSync(mockBinDir, { recursive: true });
  const mockBinFile = path.join(mockBinDir, process.platform === 'win32' ? 'electron.cmd' : 'electron');
  fs.writeFileSync(mockBinFile, '@echo off\n', 'utf8');

  const resolved = findElectronExecutable(mockBase);
  assert(resolved !== null, 'findElectronExecutable should resolve mock binary');
  assert(resolved.includes('electron'), 'Resolved mock binary name mismatch');

  // Verify mock resolution in node_modules/electron/dist
  const mockDistDir = path.join(mockBase, 'electron-dist', 'node_modules', 'electron', 'dist');
  fs.mkdirSync(mockDistDir, { recursive: true });
  const mockDistExe = process.platform === 'win32' ? 'electron.exe' : (process.platform === 'darwin' ? 'Electron.app/Contents/MacOS/Electron' : 'electron');
  const mockDistPath = path.join(mockDistDir, mockDistExe);
  fs.mkdirSync(path.dirname(mockDistPath), { recursive: true });
  fs.writeFileSync(mockDistPath, 'bin', 'utf8');

  const resolvedDist = findElectronExecutable(path.join(mockBase, 'electron-dist'));
  assert(resolvedDist !== null, 'findElectronExecutable should resolve dist mock binary');

  // Verify mock resolution via node_modules/electron/path.txt
  const mockPathTxtDir = path.join(mockBase, 'electron-path-txt');
  const mockPathDistDir = path.join(mockPathTxtDir, 'node_modules', 'electron', 'dist');
  fs.mkdirSync(mockPathDistDir, { recursive: true });
  const customExeName = process.platform === 'win32' ? 'electron.exe' : 'electron';
  fs.writeFileSync(path.join(mockPathDistDir, customExeName), 'dummy', 'utf8');
  fs.writeFileSync(path.join(mockPathTxtDir, 'node_modules', 'electron', 'path.txt'), `${customExeName}\n`, 'utf8');

  const resolvedPathTxt = findElectronExecutable(mockPathTxtDir);
  assert(resolvedPathTxt !== null, 'findElectronExecutable should resolve binary via path.txt');
  assert(resolvedPathTxt.includes(customExeName), 'Resolved binary path should match path.txt target');

  fs.rmSync(mockBase, { recursive: true, force: true });
});

runTest('MarkdownExtensions', 'Supports bracket formatting tags, 25% vertical increments, images, and per-font size controls', () => {
  const parser = new MarkdownParser();
  const sampleMd = [
    '# Title Page',
    '[center-middle]',
    '[caps]The Grand Odyssey[/caps]',
    '[smallcaps]By Jane Doe[/smallcaps]',
    '[/center-middle]',
    '',
    '# Chapter 1: Dawn',
    '[pos:25%]',
    'Upper quarter epigraph',
    '[/pos]',
    '',
    '[right][u]Right underlined note[/u] and [inset]terminal log[/inset][/right]',
    '',
    '![Map of the Realm|60%|center](images/map.png)',
    '',
    '[pagebreak]',
    '',
    'Second page paragraph.'
  ].join('\n');

  const proj = parser.parseToProject(sampleMd);
  assert(proj.sections.length === 2, 'Expected 2 sections');
  const tpHtml = proj.sections[0].htmlContent;
  assert(tpHtml.includes('vpos-block vpos-50 align-center'), 'Missing center-middle vertical block');
  assert(tpHtml.includes('<span class="text-uppercase">The Grand Odyssey</span>'), 'Missing [caps] span');
  assert(tpHtml.includes('<span class="text-smallcaps">By Jane Doe</span>'), 'Missing [smallcaps] span');

  const chHtml = proj.sections[1].htmlContent;
  assert(chHtml.includes('vpos-block vpos-25'), 'Missing 25% vertical position block');
  assert(chHtml.includes('align-right'), 'Missing right alignment class');
  assert(chHtml.includes('text-underline'), 'Missing underline class');
  assert(chHtml.includes('inset-text'), 'Missing inset-text class');
  assert(chHtml.includes('<figure class="folio-figure align-center"><img class="folio-image" src="images/map.png" alt="Map of the Realm" style="width: 60%; max-width: 100%;" /></figure>'), 'Missing parsed figure/image');
  assert(chHtml.includes('class="page-break"'), 'Missing explicit page break div');

  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('id="heading-fontsize-val"'), 'Missing heading font size stepper');
  assert(previewHtml.includes('id="inset-fontsize-val"'), 'Missing inset font size stepper');
  assert(previewHtml.includes('id="chapter-drop-val"'), 'Missing chapter top drop stepper');
  assert(previewHtml.includes('id="para-style-select"'), 'Missing paragraph style selector');
});

runTest('StudioUI', 'Provides button stepper controls [ - ] VALUE [ + ] for all 4 margins with 1/16" precision', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify old sliders are removed
  assert(!previewHtml.includes('id="gutter-range"'), 'gutter-range slider should be replaced with stepper');
  assert(!previewHtml.includes('id="outer-range"'), 'outer-range slider should be replaced with stepper');

  // Verify stepper buttons and value spans exist for all 4 margins
  assert(previewHtml.includes('id="gutter-minus-btn"'), 'Missing gutter minus stepper button');
  assert(previewHtml.includes('id="gutter-plus-btn"'), 'Missing gutter plus stepper button');
  assert(previewHtml.includes('id="gutter-val"'), 'Missing gutter value element');

  assert(previewHtml.includes('id="outer-minus-btn"'), 'Missing outer minus stepper button');
  assert(previewHtml.includes('id="outer-plus-btn"'), 'Missing outer plus stepper button');
  assert(previewHtml.includes('id="outer-val"'), 'Missing outer value element');

  assert(previewHtml.includes('id="top-minus-btn"'), 'Missing top margin minus stepper button');
  assert(previewHtml.includes('id="top-plus-btn"'), 'Missing top margin plus stepper button');
  assert(previewHtml.includes('id="top-val"'), 'Missing top margin value element');

  assert(previewHtml.includes('id="bottom-minus-btn"'), 'Missing bottom margin minus stepper button');
  assert(previewHtml.includes('id="bottom-plus-btn"'), 'Missing bottom margin plus stepper button');
  assert(previewHtml.includes('id="bottom-val"'), 'Missing bottom margin value element');

  // Verify MARGIN_CONFIGS settings and bounds
  assert(previewHtml.includes('step: 0.0625'), 'Margins must support 1/16" (0.0625) precision steps');
  assert(previewHtml.includes('min: 0.375'), 'Margins min bound must be 0.375"');
  assert(previewHtml.includes('max: 1.125'), 'Spine gutter max bound must be 1.125"');
  assert(previewHtml.includes('outer:  { min: 0.375, max: 1.125'), 'Outer margin max bound must be 1.125" matching gutter');
  assert(previewHtml.includes('max: 1.000'), 'Top/bottom margin max bound must be 1.000"');
  assert(previewHtml.includes('function stepMargin('), 'Missing stepMargin function');
  assert(previewHtml.includes('id="margin-mode-fractional"'), 'Missing fractional margin mode button');
  assert(previewHtml.includes('id="margin-mode-decimal"'), 'Missing decimal margin mode button');
  assert(previewHtml.includes('function setMarginMode('), 'Missing setMarginMode function');
});

runTest('StudioUI', 'Replaces font and chapter drop sliders with 0.5pt and 0.25" button steppers', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify all <input type="range"> sliders are eliminated
  assert(!previewHtml.includes('type="range"'), 'All range sliders should be replaced with steppers');

  // Verify Heading Font Size stepper (0.5pt step)
  assert(previewHtml.includes('id="heading-fontsize-minus-btn"'), 'Missing heading font size minus button');
  assert(previewHtml.includes('id="heading-fontsize-plus-btn"'), 'Missing heading font size plus button');
  assert(previewHtml.includes('stepHeadingFontSize'), 'Missing stepHeadingFontSize function');

  // Verify Body Font Size stepper (0.5pt step)
  assert(previewHtml.includes('id="fontsize-minus-btn"'), 'Missing body font size minus button');
  assert(previewHtml.includes('id="fontsize-plus-btn"'), 'Missing body font size plus button');
  assert(previewHtml.includes('stepFontSize'), 'Missing stepFontSize function');

  // Verify Secondary/Inset Font Size stepper (0.5pt step)
  assert(previewHtml.includes('id="inset-fontsize-minus-btn"'), 'Missing inset font size minus button');
  assert(previewHtml.includes('id="inset-fontsize-plus-btn"'), 'Missing inset font size plus button');
  assert(previewHtml.includes('stepInsetFontSize'), 'Missing stepInsetFontSize function');

  // Verify Chapter Header Top Drop stepper (0.25" step)
  assert(previewHtml.includes('id="chapter-drop-minus-btn"'), 'Missing chapter drop minus button');
  assert(previewHtml.includes('id="chapter-drop-plus-btn"'), 'Missing chapter drop plus button');
  assert(previewHtml.includes('stepChapterTopDrop'), 'Missing stepChapterTopDrop function');
  assert(previewHtml.includes('snapToStep') && previewHtml.includes('0.25'), 'Chapter top drop stepper must snap in 0.25" increments');

  // Verify Line Height stepper
  assert(previewHtml.includes('id="lineheight-minus-btn"'), 'Missing line height minus button');
  assert(previewHtml.includes('id="lineheight-plus-btn"'), 'Missing line height plus button');
  assert(previewHtml.includes('stepLineHeight'), 'Missing stepLineHeight function');
});

runTest('StudioUI', 'Supports collapsible sidebar sections and nested Part/Chapter sub-collapse tree', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify collapsible sidebar section architecture
  assert(previewHtml.includes('sidebar-collapsible-section'), 'Missing sidebar-collapsible-section class');
  assert(previewHtml.includes('sidebar-section-header'), 'Missing sidebar-section-header class');
  assert(previewHtml.includes('sidebar-section-chevron'), 'Missing sidebar-section-chevron class');
  assert(previewHtml.includes('sidebar-section-body'), 'Missing sidebar-section-body class');
  assert(previewHtml.includes('function toggleSidebarSection('), 'Missing toggleSidebarSection function');
  assert(previewHtml.includes('function initCollapsedSections('), 'Missing initCollapsedSections function');

  // Verify specific sidebar sections are collapsible
  const expectedSections = [
    'chapters-nav',
    'find-replace',
    'book-info',
    'linked-manuscript',
    'trim-preset',
    'margins-gutters',
    'typography',
    'chapter-layout',
    'running-headers',
    'chapter-opening',
    'table-of-contents'
  ];
  for (const secId of expectedSections) {
    assert(previewHtml.includes(`data-section-id="${secId}"`), `Missing collapsible sidebar section for ${secId}`);
  }

  // Verify Part / Chapter sub-collapse tree architecture
  assert(previewHtml.includes('.part-group'), 'Missing .part-group CSS definition');
  assert(previewHtml.includes('.part-children'), 'Missing .part-children CSS definition');
  assert(previewHtml.includes('.part-toggle-btn'), 'Missing .part-toggle-btn CSS definition');
  assert(previewHtml.includes('.chapter-item.is-child'), 'Missing .chapter-item.is-child CSS definition');
  assert(previewHtml.includes('function isPartSection('), 'Missing isPartSection helper function');
  assert(previewHtml.includes('function togglePartGroup('), 'Missing togglePartGroup helper function');
  assert(!previewHtml.includes("sec.type !== 'frontmatter'"), 'Frontmatter sections under a part must not be excluded from child grouping');

  // Verify grouping simulation with Part 1 containing Prologue and Chapters
  const testSections = [
    { id: 'sec-title', title: 'Title Page', type: 'frontmatter' },
    { id: 'sec-p1', title: 'PART ONE', type: 'body', subType: 'part_banner' },
    { id: 'sec-pro', title: 'PROLOGUE', type: 'frontmatter', subType: 'prologue' },
    { id: 'sec-ch1', title: 'Chapter 1', type: 'body', subType: 'chapter' },
    { id: 'sec-p2', title: 'PART TWO', type: 'body', subType: 'part_banner' },
    { id: 'sec-ch2', title: 'Chapter 2', type: 'body', subType: 'chapter' },
    { id: 'sec-ack', title: 'Acknowledgments', type: 'backmatter', subType: 'acknowledgments' }
  ];

  function isPartSec(sec) {
    if (!sec) return false;
    if (sec.subType === 'part_banner') return true;
    return /^(part|book|act|volume)\b/i.test((sec.title || '').trim());
  }
  function isBackSec(sec) {
    if (!sec) return false;
    if (sec.type === 'backmatter') return true;
    return /^(afterword|appendix|acknowledgments?|about the author|colophon|glossary|bibliography|index)\b/i.test((sec.title || '').toLowerCase().trim());
  }

  const grouped = [];
  let curPart = null;
  testSections.forEach((sec, idx) => {
    if (isPartSec(sec)) {
      curPart = { type: 'part', section: sec, index: idx, children: [] };
      grouped.push(curPart);
    } else if (curPart && !isBackSec(sec)) {
      curPart.children.push({ section: sec, index: idx });
    } else {
      curPart = null;
      grouped.push({ type: 'item', section: sec, index: idx });
    }
  });

  const part1Group = grouped.find(g => g.type === 'part' && g.section.title === 'PART ONE');
  assert(part1Group, 'PART ONE group must exist');
  assert(part1Group.children.length === 2, 'PART ONE must have 2 children (PROLOGUE and Chapter 1)');
  assert(part1Group.children[0].section.title === 'PROLOGUE', 'First child of PART ONE must be PROLOGUE');
  assert(part1Group.children[1].section.title === 'Chapter 1', 'Second child of PART ONE must be Chapter 1');

  const part2Group = grouped.find(g => g.type === 'part' && g.section.title === 'PART TWO');
  assert(part2Group, 'PART TWO group must exist');
  assert(part2Group.children.length === 1, 'PART TWO must have 1 child (Chapter 2)');
});

runTest('StudioUI', 'Preserves scroll position when inserting markdown and updating preview layout', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify markdown insertion scroll preservation
  assert(previewHtml.includes('function applyMarkdownInsertion('), 'Missing applyMarkdownInsertion function');
  assert(previewHtml.includes('preventScroll: true'), 'applyMarkdownInsertion must use preventScroll: true on focus');
  assert(previewHtml.includes('savedScrollTop = ta.scrollTop'), 'applyMarkdownInsertion must save and restore ta.scrollTop');
  assert(previewHtml.includes('onmousedown="event.preventDefault()"'), 'Markdown format buttons must prevent mousedown blur');

  // Verify preview mode viewport anchor preservation
  assert(previewHtml.includes('anchorPageId'), 'renderBookPages must track anchorPageId to stay in place');
  assert(previewHtml.includes('anchorOffsetTop'), 'renderBookPages must track anchorOffsetTop');
  assert(previewHtml.includes('viewport.scrollTop += (currentOffset - anchorOffsetTop)'), 'renderBookPages must restore viewport.scrollTop relative to anchored page');
});

runTest('StudioUI', 'Displays min and max range indicators [min - max] for margin and typography steppers', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify range hints for all 4 margins
  assert(previewHtml.includes('[0.375 - 1.125"]'), 'Missing min/max indicator for spine gutter / outside margin');
  assert(previewHtml.includes('[0.375 - 1.00"]'), 'Missing min/max indicator for top/bottom margins');
  assert(previewHtml.includes('stepper-range-hint'), 'Missing stepper-range-hint CSS class');

  // Verify range hints for typography and layout steppers
  assert(previewHtml.includes('[10 - 36pt]'), 'Missing min/max indicator for heading font size');
  assert(previewHtml.includes('[7 - 18pt]'), 'Missing min/max indicator for body font size');
  assert(previewHtml.includes('[1.10 - 2.20]'), 'Missing min/max indicator for line spacing');
  assert(previewHtml.includes('[0.0 - 3.0"]'), 'Missing min/max indicator for chapter header drop');
  assert(previewHtml.includes('[6 - 14pt]'), 'Missing min/max indicator for running header font size');
});

runTest('StudioUI', 'Supports Running Headers font and font size configuration', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify UI controls
  assert(previewHtml.includes('id="header-font-select"'), 'Missing #header-font-select element');
  assert(previewHtml.includes('id="header-fontsize-minus-btn"'), 'Missing #header-fontsize-minus-btn element');
  assert(previewHtml.includes('id="header-fontsize-plus-btn"'), 'Missing #header-fontsize-plus-btn element');
  assert(previewHtml.includes('id="header-fontsize-val"'), 'Missing #header-fontsize-val element');

  // Verify functions
  assert(previewHtml.includes('function stepHeaderFontSize('), 'Missing stepHeaderFontSize function');
  assert(previewHtml.includes('function updateHeaderFontSize('), 'Missing updateHeaderFontSize function');
  assert(previewHtml.includes('function handleHeaderFontChange('), 'Missing handleHeaderFontChange function');

  // Verify CSS Paged Media compiler applies custom header font & size
  const compiler = new CssPagedMediaCompiler();
  const testProject = {
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      runningHeaders: {
        enabled: true,
        versoContent: 'book_title',
        rectoContent: 'chapter_title',
        font: 'Cinzel Decorative',
        fontSize: '9pt',
        showRule: true
      }
    }
  };
  const css = compiler.compile(testProject);
  assert(css.includes('"Cinzel Decorative"'), 'Compiled CSS must use custom running header font');
  assert(css.includes('font-size: 9pt;'), 'Compiled CSS must use custom running header font size');
});

runTest('StudioUI', 'Supports Small Capitals chapter opening styles (3 and 5 words, regular and bold)', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('value="smallcaps_3"'), 'Missing smallcaps_3 option');
  assert(previewHtml.includes('value="smallcaps_5"'), 'Missing smallcaps_5 option');
  assert(previewHtml.includes('value="smallcaps_bold_3"'), 'Missing smallcaps_bold_3 option');
  assert(previewHtml.includes('value="smallcaps_bold_5"'), 'Missing smallcaps_bold_5 option');
  assert(previewHtml.includes('Small Capitals (3 words)'), 'Missing Small Capitals (3 words) label');
  assert(previewHtml.includes('Small Capitals (5 words)'), 'Missing Small Capitals (5 words) label');
  assert(previewHtml.includes('Small Capitals Bold (3 words)'), 'Missing Small Capitals Bold (3 words) label');
  assert(previewHtml.includes('Small Capitals Bold (5 words)'), 'Missing Small Capitals Bold (5 words) label');
  assert(previewHtml.includes('dropcap-smallcaps'), 'web-preview/index.html missing dropcap-smallcaps class handling');
  assert(previewHtml.includes('wrapLeadInWordsInHtml'), 'web-preview/index.html missing wrapLeadInWordsInHtml function');
});

runTest('EpubBuilder', 'Formats chapter lead-in words for small capitals styles in EPUB chapters', () => {
  const builder = new EpubBuilder();
  const projectSmallCaps = {
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      dropCaps: { enabled: true, style: 'smallcaps_bold_5', lines: 3 }
    },
    sections: [
      {
        id: 'sec-ch1',
        title: 'Chapter 1',
        type: 'body',
        subType: 'chapter',
        content: 'It was the best of times, it was the worst of times in the kingdom.',
        htmlContent: '<p>It was the best of times, it was the worst of times in the kingdom.</p>'
      }
    ]
  };
  const result = builder.build(projectSmallCaps);
  const sectionKey = Object.keys(result.fileEntries).find(k => k.startsWith('OEBPS/sections/'));
  assert(sectionKey, 'EPUB missing section entry in fileEntries');
  const ch1 = result.fileEntries[sectionKey];
  assert(ch1.includes('<span class="chapter-lead-in-words lead-in-bold">It was the best of</span> times,'),
    'EPUB must wrap first 5 words in chapter-lead-in-words lead-in-bold span');
});

runTest('EpubBuilder', 'Skips epigraph blockquotes and balances inline HTML tags across small-caps lead-in boundary', () => {
  const builder = new EpubBuilder();
  const projectEpigraph = {
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      dropCaps: { enabled: true, style: 'smallcaps_3', lines: 3 }
    },
    sections: [
      {
        id: 'sec-ch1',
        title: 'Chapter 1',
        type: 'body',
        subType: 'chapter',
        content: '> Epigraph quote here\n\n*When the storm finally* broke over the ridge.',
        htmlContent: '<blockquote><p>Epigraph quote here</p></blockquote>\n<p><em>When the storm finally</em> broke over the ridge.</p>'
      }
    ]
  };
  const result = builder.build(projectEpigraph);
  const sectionKey = Object.keys(result.fileEntries).find(k => k.startsWith('OEBPS/sections/'));
  const ch1 = result.fileEntries[sectionKey];

  // Epigraph blockquote paragraph must NOT get chapter-lead-in-words
  assert(ch1.includes('<blockquote><p>Epigraph quote here</p></blockquote>'), 'Epigraph blockquote should not be modified by lead-in words');
  // Body paragraph with <em> spanning across the 3-word boundary must close </em> before </span> and reopen <em> after
  assert(
    /<p><span class="chapter-lead-in-words"><em>When the storm<\/em><\/span><em> finally<\/em> broke over the[ \u00A0]ridge\.<\/p>/.test(ch1),
    `Expected balanced XHTML tags across 3-word boundary, got: ${ch1}`
  );
});

runTest('SchemaValidator', 'Normalizes UI theme property aliases and prevents title_page metadata header injection', () => {
  const rawProj = {
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      typography: {
        ...sampleProjectJson.theme.typography,
        baseLineHeight: undefined,
        lineHeight: 1.7,
        textIndent: undefined,
        paragraphIndent: '0'
      },
      sceneBreak: undefined,
      sceneBreakSymbol: '❖'
    },
    sections: [
      {
        id: 'sec-tp',
        title: 'Title Page',
        type: 'frontmatter',
        subType: 'title_page',
        content: '[center-middle]\nCustom Markdown Title\n[/center-middle]'
      }
    ]
  };
  const { project: normalized } = validateAndNormalizeBookProject(rawProj);
  assert(normalized.theme.typography.baseLineHeight === 1.7, 'lineHeight alias should normalize to baseLineHeight');
  assert(normalized.theme.typography.textIndent === '0', 'paragraphIndent alias should normalize to textIndent');
  assert(normalized.theme.sceneBreak.symbol === '❖', 'sceneBreakSymbol alias should normalize to sceneBreak.symbol');
  assert(normalized.sections[0].showTitleInPrint === false, 'title_page should default to showTitleInPrint: false');

  const generator = new PagedMediaHtmlGenerator();
  const html = generator.generate(normalized);
  assert(!html.includes('class="title-page-block"'), 'PagedMediaHtmlGenerator should not auto-inject metadata title-page-block onto title_page');
});

runTest('StudioUI', 'Preserves inline HTML across page splits and isolates custom font styles', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('function splitParagraphHtmlAtWord('), 'Missing HTML-preserving paragraph splitter');
  assert(previewHtml.includes('function updateCustomFontStylesheet('), 'Missing isolated custom font stylesheet updater');
  assert(previewHtml.includes('folio-first-section-page'), 'Missing folio-first-section-page class for opening paragraph indent suppression');
});

runTest('AssetResolution', 'DesktopBridge resolves asset:// with spaces/underscores tolerance and enriches project assets', () => {
  const bridge = new DesktopBridge(rootDir);
  const tempDir = path.join(rootDir, 'output', 'test-assets-temp');
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  const testImgPath = path.join(tempDir, 'The Arbiter - TITLE PAGE.png');
  // Write a minimal valid 1x1 transparent PNG buffer
  const minPng = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082', 'hex');
  fs.writeFileSync(testImgPath, minPng);

  const res = bridge.resolveAsset('asset://The_Arbiter_-_TITLE_PAGE.png', tempDir);
  assert(res.success === true, `Expected resolveAsset to succeed, error: ${res.error}`);
  assert(res.dataUrl && res.dataUrl.startsWith('data:image/png;base64,'), 'Missing valid dataUrl');
  assert(res.filePath === testImgPath, `Expected filePath ${testImgPath}, got ${res.filePath}`);

  // Test enrichProjectAssets
  const projectWithAsset = {
    ...sampleProjectJson,
    sections: [
      {
        id: 'sec-tp',
        title: 'Title Page',
        type: 'frontmatter',
        subType: 'title_page',
        markdownContent: '![The Arbiter   TITLE PAGE|100%|center](asset://The_Arbiter_-_TITLE_PAGE.png)',
        htmlContent: '<figure class="folio-figure align-center"><img class="folio-image" src="asset://The_Arbiter_-_TITLE_PAGE.png" alt="The Arbiter   TITLE PAGE" style="width: 100%;" /></figure>'
      }
    ]
  };

  bridge.enrichProjectAssets(projectWithAsset, tempDir, tempDir);
  assert(projectWithAsset.assets && projectWithAsset.assets['The_Arbiter_-_TITLE_PAGE.png'], 'project.assets missing resolved asset');
  assert(projectWithAsset.sections[0].htmlContent.includes('data:image/png;base64,'), 'htmlContent should have asset:// replaced with dataUrl');

  // Verify center-25% alignment override in CSS
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('.folio-section-copyright .folio-page-body .align-center'), 'Missing high-specificity copyright align-center rule');
  assert(previewHtml.includes('.vpos-block.align-center'), 'Missing vpos-block.align-center CSS rule');

  // Cleanup temp dir
  if (fs.existsSync(testImgPath)) fs.unlinkSync(testImgPath);
  if (fs.existsSync(tempDir)) fs.rmdirSync(tempDir);
});

runTest('ChapterHeaderArt', 'Supports [above-header] and pipe modifier tags to place spot images into margin above chapter title', () => {
  const parser = new MarkdownParser();

  // Test 1: Tag wrapper syntax [above-header]...[/above-header]
  const mdWithWrapper = `
# Chapter 1: The Invasion

[above-header]
![ufo test|60%|center](asset://ufo_test.jpg)
[/above-header]

The ship hovered silently above the treetops.
`;

  const proj1 = parser.parse(mdWithWrapper);
  const ch1 = proj1.sections.find(s => s.subType === 'chapter');
  assert(ch1, 'Chapter 1 must exist');
  assert(ch1.headerArt, 'Chapter 1 must have headerArt defined');
  assert(ch1.headerArt.includes('chapter-header-art'), 'headerArt must have .chapter-header-art container');
  assert(ch1.headerArt.includes('align-center'), 'headerArt must have align-center class');
  assert(ch1.headerArt.includes('width: 60%'), 'headerArt must have width: 60%');
  assert(ch1.headerArt.includes('src="asset://ufo_test.jpg"'), 'headerArt must preserve asset src');
  assert(ch1.headerArt.includes('alt="ufo test"'), 'headerArt must preserve alt text');
  assert(!ch1.htmlContent.includes('[above-header]'), 'htmlContent must not leak [above-header] tag');
  assert(!ch1.htmlContent.includes('ufo_test.jpg'), 'htmlContent must not duplicate image in prose body');
  assert(ch1.htmlContent.includes('The ship hovered silently'), 'htmlContent must contain chapter prose');

  // Test 2: In-pipe syntax ![alt|width|align|above-header](src)
  const mdWithPipe = `
# Chapter 2: The Return

![crest emblem|40%|center|above-header](asset://crest.png)

Night fell upon the valley.
`;

  const proj2 = parser.parse(mdWithPipe);
  const ch2 = proj2.sections.find(s => s.subType === 'chapter');
  assert(ch2, 'Chapter 2 must exist');
  assert(ch2.headerArt, 'Chapter 2 must have headerArt defined from pipe syntax');
  assert(ch2.headerArt.includes('width: 40%'), 'headerArt must have width: 40%');
  assert(ch2.headerArt.includes('src="asset://crest.png"'), 'headerArt must preserve crest asset src');
  assert(!ch2.htmlContent.includes('above-header'), 'htmlContent must not contain above-header modifier');
  assert(!ch2.htmlContent.includes('crest.png'), 'htmlContent must not duplicate crest in prose body');

  // Test 3: EPUB output renders header art above chapter title
  const epubBuilder = new EpubBuilder();
  const epubResult = epubBuilder.build(proj1);
  assert(epubResult && epubResult.buffer && epubResult.buffer.length > 0, 'EpubBuilder should successfully build with header art');
  const chKey = Object.keys(epubResult.fileEntries).find(k => k.startsWith('OEBPS/sections/'));
  assert(chKey && epubResult.fileEntries[chKey].includes('chapter-header-art'), 'EPUB chapter must contain chapter-header-art in section header');

  // Test 4: Web preview Studio UI verification
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('.section-header.has-header-art'), 'Missing .section-header.has-header-art CSS rule');
  assert(previewHtml.includes('.chapter-header-art'), 'Missing .chapter-header-art CSS rule');
  assert(previewHtml.includes('handleInsertMarkdownHeaderImage'), 'Missing handleInsertMarkdownHeaderImage toolbar action');
  assert(previewHtml.includes('renderChapterHeaderArt'), 'Missing renderChapterHeaderArt parser helper');
});

runTest('StudioUI', 'Expands manuscript editor and toolbar permanently to wide mode without dead space', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // Verify editor expands permanently beyond narrow 960px constraint
  assert(!previewHtml.includes('max-width: 960px;'), 'Editor wrapper must not be constrained to 960px');
  assert(previewHtml.includes('.markdown-editor-wrapper {') && previewHtml.includes('max-width: 1720px;'), 'Editor wrapper must default permanently to wide mode (1720px max-width)');
  assert(!previewHtml.includes('id="md-width-toggle-btn"'), 'Width toggle button should be removed per user request (wide is permanent default)');
  assert(!previewHtml.includes('toggleMarkdownEditorWidth'), 'toggleMarkdownEditorWidth function should be removed');

  // Verify viewport padding in markdown mode eliminates 100px bottom dead space and double scrollbars
  assert(previewHtml.includes('body.view-mode-markdown #viewport'), 'Missing body.view-mode-markdown #viewport padding override');
  assert(previewHtml.includes('padding: 12px 20px 16px 20px;'), 'Missing compact framing padding in markdown editor view');
  assert(previewHtml.includes('.markdown-format-bar'), 'Missing .markdown-format-bar CSS class');
});

runTest('MarkdownExtensions', 'Supports [no-indent] tag and aliases to suppress paragraph indentation', () => {
  const parser = new MarkdownParser();

  // Test 1: Single paragraph with [no-indent]
  const mdSingle = `
# Chapter 1

[no-indent]
This first paragraph should not have any text indentation.
[/no-indent]

This second paragraph should have normal body indentation.
`;
  const projSingle = parser.parse(mdSingle);
  const ch1 = projSingle.sections.find(s => s.subType === 'chapter');
  assert(ch1, 'Chapter 1 must exist');
  assert(ch1.htmlContent.includes('no-indent'), 'Single paragraph in [no-indent] must have no-indent class');
  assert(ch1.htmlContent.includes('This first paragraph should not have any text indentation'), 'Must contain first paragraph text');
  assert(ch1.htmlContent.includes('This second paragraph should have normal body indentation'), 'Must contain second paragraph text');

  // Test 2: Multi-paragraph block in [no-indent]
  const mdMulti = `
# Chapter 2

[no-indent]
Line 1: System initiated.

Line 2: Diagnostics verified.

Line 3: Protocol complete.
[/no-indent]

A standard concluding paragraph.
`;
  const projMulti = parser.parse(mdMulti);
  const ch2 = projMulti.sections.find(s => s.subType === 'chapter');
  assert(ch2, 'Chapter 2 must exist');
  assert(ch2.htmlContent.includes('no-indent-block'), 'Multi-paragraph [no-indent] must be wrapped in no-indent-block');
  assert(ch2.htmlContent.includes('System initiated'), 'Must contain line 1');
  assert(ch2.htmlContent.includes('Diagnostics verified'), 'Must contain line 2');
  assert(ch2.htmlContent.includes('Protocol complete'), 'Must contain line 3');

  // Test 3: Aliases ([noindent] and [flush])
  const mdAliases = `
# Chapter 3

[noindent]
Flush paragraph using noindent alias.
[/noindent]

[flush]
Flush paragraph using flush alias.
[/flush]
`;
  const projAliases = parser.parse(mdAliases);
  const ch3 = projAliases.sections.find(s => s.subType === 'chapter');
  assert(ch3, 'Chapter 3 must exist');
  assert(ch3.htmlContent.includes('no-indent'), 'Aliases [noindent] and [flush] must produce no-indent styling');

  // Test 4: CSS Theme Engine generates text-indent: 0 !important for .no-indent
  const themeEngine = new ThemeEngine();
  const baseCss = themeEngine.generateBaseStyles(projSingle.theme);
  assert(baseCss.includes('.no-indent') && baseCss.includes('text-indent: 0 !important;'), 'Theme engine CSS must set text-indent: 0 !important on .no-indent');
  assert(baseCss.includes('.no-indent-block') && baseCss.includes('text-indent: 0 !important;'), 'Theme engine CSS must set text-indent: 0 !important on .no-indent-block');

  // Test 5: Studio UI toolbar contains [No Indent] button
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('format_indent_decrease'), 'web-preview/index.html must have format_indent_decrease icon');
  assert(previewHtml.includes('No Indent'), 'web-preview/index.html must have No Indent toolbar button');
  assert(previewHtml.includes('[no-indent]'), 'web-preview/index.html must include [no-indent] status bar tag');
});

runTest('ThemeEngine', 'Ensures bullet points and numbered lists match body text color, size, and typography', () => {
  const themeEngine = new ThemeEngine();
  const baseCss = themeEngine.generateBaseStyles(sampleProjectJson.theme);

  // Verify list typography rules in ThemeEngine
  assert(baseCss.includes('ul:not(.toc-list)') && baseCss.includes('color: #1a1a1a;'), 'ThemeEngine must set body text color #1a1a1a for ul');
  assert(baseCss.includes('li:not(.toc-entry)') && baseCss.includes('color: #1a1a1a;'), 'ThemeEngine must set body text color #1a1a1a for li');
  assert(baseCss.includes('li:not(.toc-entry)::marker') && baseCss.includes('color: #1a1a1a;'), 'ThemeEngine must set bullet marker color #1a1a1a');
  assert(baseCss.includes('list-style-type: disc;'), 'ThemeEngine must set disc bullet list style');
  assert(baseCss.includes('ul li::first-letter'), 'ThemeEngine must include list items in drop-cap immunity list');

  // Verify list typography rules in web-preview/index.html
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('.folio-page ul:not(.toc-list)') && previewHtml.includes('color: #1a1a1a !important;'), 'web-preview must set #1a1a1a for .folio-page ul');
  assert(previewHtml.includes('.folio-page li:not(.toc-entry)') && previewHtml.includes('color: #1a1a1a !important;'), 'web-preview must set #1a1a1a for .folio-page li');
  assert(previewHtml.includes('.folio-page li:not(.toc-entry)::marker') && previewHtml.includes('color: #1a1a1a !important;'), 'web-preview must set #1a1a1a for li::marker');
  assert(previewHtml.includes('.kindle-reading-area ul:not(.toc-list)'), 'web-preview must style lists in Kindle view mode');
});

runTest('SceneBreakRendering', 'Ensures scene break ornaments render with visible height, display block, and support all markdown formats', () => {
  const themeEngine = new ThemeEngine();
  const baseCss = themeEngine.generateBaseStyles(sampleProjectJson.theme);

  // Verify ThemeEngine CSS for scene breaks
  assert(baseCss.includes('hr.scene-break'), 'ThemeEngine must style hr.scene-break');
  assert(baseCss.includes('overflow: visible !important;'), 'ThemeEngine hr.scene-break must have overflow: visible !important');
  assert(baseCss.includes('display: block !important;'), 'ThemeEngine hr.scene-break must have display: block !important');
  assert(baseCss.includes('min-height: 1.6em !important;'), 'ThemeEngine hr.scene-break must have min-height');
  assert(baseCss.includes('--scene-break-symbol:'), 'ThemeEngine :root must define --scene-break-symbol');

  // Verify web-preview/index.html CSS and variables
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('--scene-break-symbol: "* * *";'), 'web-preview :root must have default --scene-break-symbol "* * *"');
  assert(!previewHtml.includes('value="❦"'), 'web-preview must remove ❦ (flueron/apple) from scene break choices');
  assert(previewHtml.includes('id="scenebreak-glyph-select"'), 'web-preview must include separate icon dropdown');
  assert(previewHtml.includes('id="scenebreak-count-stepper"'), 'web-preview must include separate count stepper/box');
  assert(previewHtml.includes('function stepSceneBreakCount('), 'web-preview must define stepSceneBreakCount');
  assert(previewHtml.includes('function updateSceneBreakGlyph('), 'web-preview must define updateSceneBreakGlyph');
  assert(previewHtml.includes('hr.scene-break {') && previewHtml.includes('overflow: visible !important;'), 'web-preview hr.scene-break must have overflow: visible');
  assert(previewHtml.includes('.kindle-reading-area hr.scene-break {'), 'web-preview must style hr.scene-break inside Kindle reading area');

  // Verify MarkdownParser parses various scene break formats
  const parser = new MarkdownParser();
  const breakVariants = ['* * *', '***', '---', '- - -', '___', '_ _ _', '❦', '✦ ✦ ✦', '[scenebreak]', '[scene-break]'];
  for (const variant of breakVariants) {
    const md = `# Chapter 1\n\nParagraph before break.\n\n${variant}\n\nParagraph after break.`;
    const proj = parser.parse(md, 'test.md');
    const ch = proj.sections.find(s => s.type === 'body');
    assert(ch && ch.htmlContent.includes('<hr class="scene-break" />'), `MarkdownParser failed to parse scene break variant "${variant}" into <hr class="scene-break" />`);
  }

  // Verify SemanticNormalizer detects and normalizes scene break patterns
  const normalizer = new SemanticNormalizer({ detectSceneBreaks: true });
  for (const variant of breakVariants) {
    const htmlIn = `<p>${variant}</p>`;
    const normalized = normalizer.normalize(htmlIn);
    assert(normalized.includes('<hr class="scene-break" />'), `SemanticNormalizer failed to normalize "${variant}" to <hr class="scene-break" />`);
  }
});

runTest('HorizontalRulesAndHeaderFooterDividers', 'Supports simple <hr> in text and dividing lines above running headers and page numbers', () => {
  const themeEngine = new ThemeEngine();
  const baseCss = themeEngine.generateBaseStyles(sampleProjectJson.theme);

  // 1. Verify ThemeEngine CSS for simple horizontal rules
  assert(baseCss.includes('hr.plain-rule') && baseCss.includes('border-top: 0.75pt solid #d1d5db'), 'ThemeEngine must style hr.plain-rule with clean border-top');
  assert(baseCss.includes('hr.plain-rule::before') && baseCss.includes('display: none !important;'), 'ThemeEngine hr.plain-rule must suppress pseudo-elements');
  assert(baseCss.includes('hr.plain-rule + p') && baseCss.includes('text-indent: 0 !important;'), 'ThemeEngine must suppress text indent after hr.plain-rule');

  // 2. Verify MarkdownParser parses [rule], [rule:50%], [hr], [divider] into <hr class="plain-rule" />
  const parser = new MarkdownParser();
  const ruleVariants = [
    { md: '[rule]', expected: '<hr class="plain-rule" />' },
    { md: '[rule:50%]', expected: '<hr class="plain-rule" style="width: 50%;" />' },
    { md: '[hr]', expected: '<hr class="plain-rule" />' },
    { md: '[divider]', expected: '<hr class="plain-rule" />' },
    { md: '[line]', expected: '<hr class="plain-rule" />' },
    { md: '<hr class="plain-rule" />', expected: '<hr class="plain-rule" />' }
  ];

  for (const item of ruleVariants) {
    const md = `# Chapter 1\n\nIntro paragraph.\n\n${item.md}\n\nContinuing paragraph.`;
    const proj = parser.parse(md, 'test.md');
    const ch = proj.sections.find(s => s.type === 'body');
    assert(ch && ch.htmlContent.includes(item.expected), `MarkdownParser failed to parse "${item.md}" into "${item.expected}"`);
    assert(ch && !ch.htmlContent.includes('class="scene-break"'), `MarkdownParser should not categorize "${item.md}" as an ornamental scene break`);
  }

  // 3. Verify YAML frontmatter for header and footer dividing lines
  const mdWithFrontmatter = `---
title: Rule Test Book
author: Author Name
headerRule: above
footerRule: true
---

# Chapter 1

Body text here.`;
  const projWithRules = parser.parse(mdWithFrontmatter, 'rules.md');
  assert(projWithRules.theme.runningHeaders.ruleAbove === true, 'headerRule: above should set runningHeaders.ruleAbove to true');
  assert(projWithRules.theme.pageNumbers.showRule === true, 'footerRule: true should set pageNumbers.showRule to true');

  // 4. Verify CssPagedMediaCompiler header & footer rules
  const pagedCompiler = new CssPagedMediaCompiler();
  const pagedCss = pagedCompiler.compile(projWithRules);
  assert(pagedCss.includes('.pagedjs_margin-top-center') && pagedCss.includes('border-top: 0.5pt solid #d1d5db'), 'Paged.js CSS must include border-top on margin-top when ruleAbove is true');
  assert(pagedCss.includes('.pagedjs_margin-bottom-center') && pagedCss.includes('border-top: 0.5pt solid #d1d5db'), 'Paged.js CSS must include border-top on margin-bottom when pageNumbers.showRule is true');

  // 5. Verify SemanticNormalizer preserves plain-rule
  const normalizer = new SemanticNormalizer({ detectSceneBreaks: true });
  const normalizedRule = normalizer.normalize('<p>[rule]</p>');
  assert(normalizedRule.includes('<hr class="plain-rule" />'), 'SemanticNormalizer must convert [rule] to <hr class="plain-rule" />');
  const normalizedHtml = normalizer.normalize('<hr class="plain-rule" />');
  assert(normalizedHtml.includes('class="plain-rule"'), 'SemanticNormalizer must preserve class="plain-rule" and not overwrite to scene-break');

  // 6. Verify web-preview/index.html UI components and functions
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('id="header-rule-above-check"'), 'web-preview must have #header-rule-above-check');
  assert(previewHtml.includes('id="footer-rule-check"'), 'web-preview must have #footer-rule-check');
  assert(previewHtml.includes('function toggleHeaderRuleAbove('), 'web-preview must define toggleHeaderRuleAbove');
  assert(previewHtml.includes('function toggleFooterRule('), 'web-preview must define toggleFooterRule');
  assert(previewHtml.includes('function handleInsertMarkdownRule('), 'web-preview must define handleInsertMarkdownRule');
  assert(previewHtml.includes('folio-header-rule-above'), 'web-preview must define folio-header-rule-above CSS');
  assert(previewHtml.includes('folio-footer-rule-above'), 'web-preview must define folio-footer-rule-above CSS');
  assert(previewHtml.includes('hr.plain-rule'), 'web-preview must define hr.plain-rule CSS');
});

// =========================================================================
// 22. Linked Manuscript Refresh on Load & External Edit Preservation
// =========================================================================

runTest('Electron', 'Kerning project refreshes external .md edits on load, protects external .md on theme save, and slims legacy .kerning files', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  const initialMd = `# Chapter 1: Initial Draft\n\nOriginal first paragraph.\n`;
  sample.rawMarkdown = initialMd;
  sample.metadata.title = 'Sync Verification Book';

  const testKerningPath = path.join(rootDir, 'output', 'sync-verification-book.kerning');
  const testMdPath = path.join(rootDir, 'output', 'sync-verification-book.md');

  if (fs.existsSync(testKerningPath)) fs.unlinkSync(testKerningPath);
  if (fs.existsSync(testMdPath)) fs.unlinkSync(testMdPath);

  // 1. Save initial project
  const saveRes = bridge.saveProject(sample, testKerningPath);
  assert(saveRes.success === true, 'Initial project save must succeed');
  assert(saveRes.manuscript && saveRes.manuscript.path === 'sync-verification-book.md', 'Save result must return linked manuscript info');

  // 2. Externally edit the linked .md file on disk
  const externallyEditedMd = `# Chapter 1: Revised Draft\n\nExternally edited paragraph in Markdown.\n\n# Chapter 2: New External Chapter\n\nBrand new second chapter added outside Kerning.\n`;
  fs.writeFileSync(testMdPath, externallyEditedMd, 'utf8');

  // 3. Simulate saving theme/layout settings in Kerning when manuscript was NOT edited in-app (_saveManuscriptToDisk: false)
  const inMemoryStaleProject = JSON.parse(JSON.stringify(sample));
  inMemoryStaleProject.manuscript = saveRes.manuscript;
  inMemoryStaleProject.rawMarkdown = initialMd; // stale in-memory text
  inMemoryStaleProject._saveManuscriptToDisk = false;
  inMemoryStaleProject.theme.sceneBreak = { type: 'symbol', symbol: '✦ ✦ ✦', glyph: '✦', count: 3, verticalSpace: '1.5em' };

  const themeSaveRes = bridge.saveProject(inMemoryStaleProject, testKerningPath);
  assert(themeSaveRes.success === true, 'Theme save must succeed');
  assert(fs.readFileSync(testMdPath, 'utf8') === externallyEditedMd, 'Saving .kerning layout settings with _saveManuscriptToDisk: false must NEVER overwrite external .md edits on disk');

  // 4. Freshly load the .kerning project and verify external .md edits appear immediately on load
  const loadRes = bridge.loadProjectFromFile(testKerningPath);
  assert(loadRes.success === true, 'Loading .kerning project must succeed');
  assert(loadRes.project.rawMarkdown === externallyEditedMd, 'Loaded project must immediately contain fresh external .md content');
  assert(loadRes.project.sections.length === 2, `Loaded project must have 2 chapters from external .md, got ${loadRes.project.sections.length}`);
  assert(loadRes.project.sections[1].title.includes('New External Chapter'), 'Loaded project must include new chapter from external .md');
  assert(loadRes.project.theme.sceneBreak.glyph === '✦', 'Loaded project must retain saved .kerning theme settings');

  // 5. Simulate a legacy/bloated .kerning file (e.g. saved with embedded rawMarkdown & sections) and verify loadProjectFromFile slims it on disk
  const bloatedKerning = JSON.parse(fs.readFileSync(testKerningPath, 'utf8'));
  bloatedKerning.rawMarkdown = initialMd;
  bloatedKerning.sections = [{ id: 'sec-1', type: 'body', subType: 'chapter', title: 'Stale Chapter', htmlContent: '<p>Stale</p>' }];
  fs.writeFileSync(testKerningPath, JSON.stringify(bloatedKerning, null, 2), 'utf8');

  const reloadBloated = bridge.loadProjectFromFile(testKerningPath);
  assert(reloadBloated.success === true, 'Loading bloated .kerning must succeed');
  assert(reloadBloated.project.rawMarkdown === externallyEditedMd, 'Bloated .kerning must still defer to external .md on load');
  const cleanedDiskKerning = JSON.parse(fs.readFileSync(testKerningPath, 'utf8'));
  assert(cleanedDiskKerning.rawMarkdown === undefined, 'Bloated .kerning on disk must be automatically stripped of rawMarkdown on load');
  assert(Array.isArray(cleanedDiskKerning.sections) && cleanedDiskKerning.sections.length === 0, 'Bloated .kerning on disk must have sections cleared to [] on load');

  // 6. Verify preload.js & preload.cjs are pure CommonJS and preload.cjs loads cleanly under Node CJS even with "type": "module"
  const preloadDist = fs.readFileSync(path.join(rootDir, 'dist/electron/preload.js'), 'utf8');
  assert(!/^\s*import\s+/m.test(preloadDist), 'dist/electron/preload.js must not contain top-level ESM import statements');
  assert(preloadDist.includes('require('), 'dist/electron/preload.js must use CommonJS require()');

  const preloadCjsPath = path.join(rootDir, 'dist/electron/preload.cjs');
  const preloadSrcCjsPath = path.join(rootDir, 'dist/src/electron/preload.cjs');
  assert(fs.existsSync(preloadCjsPath), 'dist/electron/preload.cjs must exist');
  assert(fs.existsSync(preloadSrcCjsPath), 'dist/src/electron/preload.cjs must exist');
  const preloadCjs = fs.readFileSync(preloadCjsPath, 'utf8');
  assert(!/^\s*import\s+/m.test(preloadCjs), 'dist/electron/preload.cjs must not contain top-level ESM import statements');
  assert(preloadCjs.includes('require('), 'dist/electron/preload.cjs must use CommonJS require()');

  const mainTs = fs.readFileSync(path.join(rootDir, 'src/electron/main.ts'), 'utf8');
  assert(mainTs.includes("preload.cjs"), 'src/electron/main.ts must resolve preload.cjs in resolvePreloadScript()');

  // Execute dist/electron/preload.cjs through Node's real CommonJS loader with mocked electron module
  const exposedApis = {};
  const origLoad = Module._load;
  try {
    Module._load = function (request, parent, isMain) {
      if (request === 'electron') {
        return {
          contextBridge: {
            exposeInMainWorld: (key, val) => { exposedApis[key] = val; }
          },
          ipcRenderer: {
            invoke: async () => ({}),
            on: () => {},
            removeListener: () => {}
          }
        };
      }
      return origLoad.apply(this, arguments);
    };
    const reqCjs = createRequire(import.meta.url);
    delete reqCjs.cache[reqCjs.resolve(preloadCjsPath)];
    reqCjs(preloadCjsPath);
  } finally {
    Module._load = origLoad;
  }
  assert(exposedApis.folioforgeNative && exposedApis.folioforgeNative.isElectron === true, 'preload.cjs must expose folioforgeNative with isElectron === true');
  assert(typeof exposedApis.folioforgeNative.exportEpub === 'function', 'preload.cjs must expose exportEpub function');

  fs.unlinkSync(testKerningPath);
  fs.unlinkSync(testMdPath);
});

runTest('StudioUI', 'Synchronizes active chapter list highlight and container scroll while scrolling editor and preview', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  assert(previewHtml.includes('function setActiveChapterInList('), 'Missing setActiveChapterInList helper');
  assert(previewHtml.includes('function syncActiveChapterFromViewportScroll('), 'Missing syncActiveChapterFromViewportScroll helper');
  assert(previewHtml.includes('function getMarkdownSectionAnchors('), 'Missing getMarkdownSectionAnchors helper');
  assert(previewHtml.includes('function syncActiveChapterFromMarkdownScroll('), 'Missing syncActiveChapterFromMarkdownScroll helper');
  assert(previewHtml.includes('function syncActiveChapterFromMarkdownCaret('), 'Missing syncActiveChapterFromMarkdownCaret helper');
  assert(previewHtml.includes('pageEl.dataset.sectionId = section.id;'), 'createPageShell must attach data-section-id for preview scroll-spy');
  assert(previewHtml.includes('suppressScrollSpyUntil'), 'jumpToChapter must suppress scroll-spy briefly during smooth scroll');

  // Ensure setActiveChapterInList scrolls #chapters-list directly via listEl.scrollTo and does NOT call item.scrollIntoView
  const setActiveStart = previewHtml.indexOf('function setActiveChapterInList(');
  const setActiveEnd = previewHtml.indexOf('function syncActiveChapterFromViewportScroll(');
  assert(setActiveStart !== -1 && setActiveEnd > setActiveStart, 'Could not isolate setActiveChapterInList body');
  const setActiveBody = previewHtml.slice(setActiveStart, setActiveEnd);
  assert(setActiveBody.includes('listEl.scrollTo('), 'setActiveChapterInList must scroll listEl directly using listEl.scrollTo');
  assert(!setActiveBody.includes('scrollIntoView'), 'setActiveChapterInList must not use item.scrollIntoView which can scroll parent containers');

  // Unit verification of anchor selection across top boundary, mid-scroll, and bottom boundary
  function pickAnchorId(anchors, scrollTop, clientHeight, scrollHeight) {
    if (!anchors.length) return null;
    if (scrollTop <= 8) return anchors[0].id;
    if (scrollHeight > clientHeight + 8 && scrollTop + clientHeight >= scrollHeight - 8) {
      return anchors[anchors.length - 1].id;
    }
    const triggerY = scrollTop + Math.min(100, Math.max(36, clientHeight * 0.2));
    let active = anchors[0];
    for (const anchor of anchors) {
      if (anchor.top <= triggerY) active = anchor;
      else break;
    }
    return active.id;
  }

  const anchors = [
    { id: 'sec-tp', top: 0 },
    { id: 'sec-ch1', top: 240 },
    { id: 'sec-ch2', top: 1100 },
    { id: 'sec-epilogue', top: 2850 }
  ];
  assert(pickAnchorId(anchors, 0, 600, 3000) === 'sec-tp', 'Top boundary must select first section');
  assert(pickAnchorId(anchors, 160, 600, 3000) === 'sec-ch1', 'Mid-scroll crossing triggerY (160+100=260 >= 240) must snap to Chapter 1');
  assert(pickAnchorId(anchors, 1020, 600, 3000) === 'sec-ch2', 'Mid-scroll crossing Chapter 2 must snap to Chapter 2');
  assert(pickAnchorId(anchors, 2395, 600, 3000) === 'sec-epilogue', 'Bottom boundary must select final short chapter');
});

runTest('PaginationEngine', 'Splits long TOC lists and multi-line <br> blocks across pages without blank gaps or clipping', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  const themeEngineTs = fs.readFileSync(path.join(rootDir, 'src/engine/theme-engine.ts'), 'utf8');

  // Verify web-preview pagination enhancements
  assert(previewHtml.includes('function splitParagraphHtmlByBrLines('), 'Missing splitParagraphHtmlByBrLines helper');
  assert(previewHtml.includes("if (nextBlock.tagName === 'UL' || nextBlock.tagName === 'OL')"), 'paginateSectionList must split UL/OL lists across pages');
  assert(previewHtml.includes("nextBlock.classList.contains('toc-list')"), 'TOC pagination must guard against orphaned Part headers');
  assert(previewHtml.includes('function buildTocHtml('), 'computeBookPages must extract buildTocHtml for multi-pass stabilization');
  assert(previewHtml.includes('const pass3 = paginateSectionList('), 'computeBookPages must stabilize shifted frontmatter numbers in pass3');
  assert(previewHtml.includes('function collect(node, inheritNoIndent = false)'), 'extractContentBlocks must propagate .no-indent-block to nested paragraphs');

  // Verify UL/OL splitting runs before the non-empty page bailout inside paginateSectionList
  const pagStart = previewHtml.indexOf('function paginateSectionList(');
  const ulSplitIdx = previewHtml.indexOf("if (nextBlock.tagName === 'UL' || nextBlock.tagName === 'OL')", pagStart);
  const bailoutIdx = previewHtml.indexOf('if (existingContent.length > 0) {\n                    break; // Move block to next page', pagStart);
  assert(ulSplitIdx > pagStart && bailoutIdx > ulSplitIdx, 'UL/OL splitting must run before non-empty page bailout');

  // Verify remainingSpace uses getRemainingBodySpace (not scrollHeight on non-overflowing bodyEl) and split paragraphs justify cleanly
  assert(previewHtml.includes('function getRemainingBodySpace('), 'PaginationEngine must define getRemainingBodySpace helper');
  assert(!previewHtml.includes('maxBodyHeight - bodyEl.scrollHeight'), 'PaginationEngine must not compute remainingSpace via bodyEl.scrollHeight');
  assert(previewHtml.includes('.paragraph-split-head') && previewHtml.includes('text-align-last: justify;'), 'Studio CSS must justify the bottom line of split paragraph heads');
  assert(
    previewHtml.includes('function measureLastLineSlack(') &&
    previewHtml.includes('paragraph-split-head-loose') &&
    previewHtml.includes('paragraph-split-head-tight') &&
    previewHtml.includes('lastMetrics.fillRatio >= 0.945 && lastMetrics.slackPx <= 20'),
    'PaginationEngine must measure last-line slack, try micro-tracking pull-in, and strictly gate text-align-last: justify on <=20px slack'
  );
  assert(
    previewHtml.includes('scene-break-blank-fallback') &&
    previewHtml.includes('blocks.unshift(orphanHeading)') &&
    previewHtml.includes("prev.tagName === 'HR'"),
    'PaginationEngine must preserve flush-left after scene breaks across page breaks, prevent orphaned subheadings, and show fallback ornament for blank scene breaks at page edges'
  );
  assert(
    previewHtml.includes('folio-track-tight-1') &&
    previewHtml.includes('folio-track-tight-3') &&
    previewHtml.includes('folio-track-loose-1') &&
    previewHtml.includes('PULL_BACK_TRACK_CLASSES') &&
    previewHtml.includes('LOOSEN_TRACK_CLASSES') &&
    previewHtml.includes('pulledBackWholeClass'),
    'PaginationEngine must incorporate InDesign-style optical tracking pull-back and loosen cascade for widows and chapter endings'
  );

  // Verify PDF theme-engine CSS prevents orphaned TOC titles/part headers
  const tocTitleCssIdx = themeEngineTs.indexOf('.toc-title {');
  const tocListCssIdx = themeEngineTs.indexOf('.toc-list {');
  assert(themeEngineTs.slice(tocTitleCssIdx, tocListCssIdx).includes('break-after: avoid;'), 'theme-engine .toc-title must avoid page break after heading');
  const tocPartCssIdx = themeEngineTs.indexOf('.toc-entry.toc-part-banner {');
  const tocLinkCssIdx = themeEngineTs.indexOf('.toc-link {');
  assert(themeEngineTs.slice(tocPartCssIdx, tocLinkCssIdx).includes('break-after: avoid;'), 'theme-engine .toc-entry.toc-part-banner must avoid orphaned part titles');

  // Unit verification of extracted splitParagraphHtmlAtWord and splitParagraphHtmlByBrLines
  const splitWordFnStart = previewHtml.indexOf('function splitParagraphHtmlAtWord(');
  const brFnEnd = previewHtml.indexOf('\n    const CHAPTER_OPENING_LABELS');
  assert(splitWordFnStart !== -1 && brFnEnd > splitWordFnStart, 'Could not extract paragraph splitting helpers for unit check');
  const helpersSrc = previewHtml.slice(splitWordFnStart, brFnEnd);
  const buildHelpers = new Function(`${helpersSrc}; return { splitParagraphHtmlAtWord, splitParagraphHtmlByBrLines, getNextWordHyphenCandidates };`);
  const { splitParagraphHtmlAtWord, splitParagraphHtmlByBrLines, getNextWordHyphenCandidates } = buildHelpers();

  // Test 1: Prologue 18-line log block with wrapping <strong> and <em> spans across <br />
  const logLines = Array.from({ length: 18 }, (_, i) =>
    `<strong>${i % 2 === 0 ? 'ALERT' : 'ACTION'}</strong>: Log line ${i + 1} with <em>status</em>`
  ).join('<br />\n');
  const wrappedLog = `<em>${logLines}</em>`;
  const brSplitter = splitParagraphHtmlByBrLines(wrappedLog);
  assert(brSplitter.lineCount === 18, `Expected 18 br-lines, got ${brSplitter.lineCount}`);
  const brSplit = brSplitter.splitAtLine(6);
  assert(brSplit.headHtml.endsWith('</em>'), 'splitAtLine must close open inline tags cleanly on headHtml');
  assert(brSplit.tailHtml.startsWith('<em><strong>ALERT</strong>: Log line 7'), `splitAtLine tailHtml must reopen tags cleanly without leading <br />: ${brSplit.tailHtml.slice(0, 60)}`);
  assert(!/^<br/i.test(brSplit.tailHtml), 'splitAtLine tailHtml must not begin with <br>');

  // Test 2: Word-level split across <br /> word boundary must not leave trailing/leading <br />
  const wordBrHtml = '<strong>RELEVANT LOGS:</strong><br />Line one text here<br />Line two text here';
  const wordSplit = splitParagraphHtmlAtWord(wordBrHtml, 2);
  assert(!/<br\s*\/?>\s*$/i.test(wordSplit.headHtml), `splitParagraphHtmlAtWord headHtml must strip trailing <br>: ${wordSplit.headHtml}`);
  assert(!/^\s*<br\s*\/?>/i.test(wordSplit.tailHtml), `splitParagraphHtmlAtWord tailHtml must strip leading <br>: ${wordSplit.tailHtml}`);
  assert(wordSplit.tailHtml.startsWith('Line one'), `Expected tailHtml to start at Line one, got: ${wordSplit.tailHtml}`);

  // Test 3: Hyphen-boundary split candidates at paragraph page breaks
  const softCands = getNextWordHyphenCandidates('...modified with', 'glow\u00ADing blue inlays', true);
  assert(
    softCands.length === 1 &&
    softCands[0].headHtml === '...modified with glow-' &&
    softCands[0].tailHtml === 'ing blue inlays',
    `Unexpected soft hyphen candidate: ${JSON.stringify(softCands)}`
  );
  const hardCands = getNextWordHyphenCandidates('...at a', 'non-standard hardware', false);
  assert(
    hardCands.length === 1 &&
    hardCands[0].headHtml === '...at a non-' &&
    hardCands[0].tailHtml === 'standard hardware',
    `Unexpected real hyphen candidate: ${JSON.stringify(hardCands)}`
  );
  const tagCands = getNextWordHyphenCandidates('...with <em>such</em>', '<em>glow\u00ADing</em> blue', true);
  assert(
    tagCands.length === 1 &&
    tagCands[0].headHtml === '...with <em>such glow-</em>' &&
    tagCands[0].tailHtml === '<em>ing</em> blue',
    `Unexpected tagged hyphen candidate: ${JSON.stringify(tagCands)}`
  );
});

runTest('EpubBuilder', 'Produces DEFLATE-compressed, XML-valid EPUB 3 with extracted images, embedded fonts, hierarchical in-spine TOC, and UI cover picker', () => {
  const builder = new EpubBuilder();
  const samplePngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mNkYPhfz0AEYBxVSF8ABf8E/18r8tAAAAAASUVORK5CYII=';
  const fakeFontBase64 = Buffer.from('FAKE_FONT_BINARY_DATA_FOR_EPUB_EMBED_CHECK').toString('base64');

  const richProject = {
    ...sampleProjectJson,
    metadata: {
      ...sampleProjectJson.metadata,
      title: 'The Arbiter Test',
      authors: ['Brendan Higgins'],
      coverImage: `data:image/png;base64,${samplePngBase64}`
    },
    assets: {
      'Inline Art.png': `data:image/png;base64,${samplePngBase64}`
    },
    theme: {
      ...sampleProjectJson.theme,
      toc: {
        enabled: true,
        title: 'Contents',
        includePartBreakers: true,
        maxDepth: 2
      },
      sceneBreak: {
        type: 'symbol',
        symbol: '✦ ✦ ✦',
        verticalSpace: '1.5em'
      },
      typography: {
        ...sampleProjectJson.theme.typography,
        customFonts: [
          {
            name: 'Custom Serif Test',
            role: 'body',
            path: 'fonts/custom-serif.ttf',
            dataUrl: `data:font/ttf;base64,${fakeFontBase64}`,
            format: 'truetype'
          }
        ]
      }
    },
    sections: [
      {
        id: 'sec-tp',
        title: 'Title Page',
        slug: 'title-page',
        type: 'frontmatter',
        subType: 'title_page',
        showInToc: false,
        showTitleInPrint: false,
        htmlContent: `<p><img src="data:image/png;base64,${samplePngBase64}" alt="Title" /></p>`
      },
      {
        id: 'sec-part1',
        title: 'PART ONE',
        slug: 'part-one',
        type: 'body',
        subType: 'part_banner',
        showInToc: true,
        htmlContent: '<div class="part-banner-container"><h1 class="part-banner-title">PART ONE</h1></div>'
      },
      {
        id: 'sec-ch1',
        title: 'Chapter 1',
        slug: 'chapter-1',
        type: 'body',
        subType: 'chapter',
        showInToc: true,
        htmlContent: '<p>&ldquo;Hello,&rdquo; she said&mdash;with &lsquo;clarity&rsquo;&nbsp;&amp; poise &copy; 2026 &hellip;</p><hr class="scene-break" /><p><img src="asset://Inline_Art.png" alt="Art" /><br>Next line</p>'
      }
    ]
  };

  const result = builder.build(richProject);
  const buf = Buffer.from(result.buffer);

  // 1. Verify DEFLATE compression (mimetype stays method 0, non-mimetype text entries use method 8)
  const rawSize = Object.values(result.fileEntries).reduce((sum, v) =>
    sum + (typeof v === 'string' ? Buffer.byteLength(v, 'utf8') : v.length), 0);
  assert(buf.length < rawSize, `Expected compressed EPUB (${buf.length}) to be smaller than raw payload sum (${rawSize})`);
  assert(buf.readUInt16LE(8) === 0, 'mimetype must remain uncompressed (method 0)');

  // Check local header compression methods across archive entries
  let foundDeflatedEntry = false;
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034B50) {
    const method = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.toString('utf8', offset + 30, offset + 30 + nameLen);
    if (name !== 'mimetype' && method === 8) {
      foundDeflatedEntry = true;
    }
    offset += 30 + nameLen + extraLen + compSize;
  }
  assert(foundDeflatedEntry, 'At least one compressible entry in EPUB must use DEFLATE (method 8)');

  // 2. Verify zero undeclared HTML named entities across all XML/XHTML entries
  const xmlEntries = Object.entries(result.fileEntries).filter(([k]) => /\.(xhtml|opf|ncx|xml)$/i.test(k));
  const forbiddenEntitiesRe = /&(?:ldquo|rdquo|lsquo|rsquo|mdash|ndash|hellip|nbsp|copy|reg|trade|times|bull);/;
  for (const [entryName, content] of xmlEntries) {
    assert(typeof content === 'string', `${entryName} should be text`);
    assert(!forbiddenEntitiesRe.test(content), `${entryName} contains undeclared HTML named entity`);
  }

  // 3. Verify image extraction, absence of data: URI in section XHTML, and SVG wrapper on image-only title_page
  const tpXhtml = result.fileEntries['OEBPS/sections/section_01_title-page.xhtml'];
  const ch1Xhtml = result.fileEntries['OEBPS/sections/section_03_chapter-1.xhtml'];
  assert(!tpXhtml.includes('data:image/'), 'title-page XHTML must not embed raw data:image base64');
  assert(!ch1Xhtml.includes('data:image/') && !ch1Xhtml.includes('asset://'), 'chapter XHTML must rewrite asset:// and data:image URIs to OEBPS/images/');
  assert(tpXhtml.includes('<svg') && tpXhtml.includes('viewBox="0 0 2 2"'), 'Image-only title_page must use SVG fullpage wrapper with parsed PNG dimensions');
  assert(result.fileEntries['OEBPS/images/cover.png'], 'Cover image must be extracted to OEBPS/images/cover.png');
  assert(result.fileEntries['OEBPS/images/img_01.png'], 'Inline asset/data image must be extracted to OEBPS/images/img_01.png');

  // 4. Verify custom font packaging + @font-face CSS
  assert(result.fileEntries['OEBPS/fonts/Custom_Serif_Test.ttf'], 'Custom font binary must be packaged into OEBPS/fonts/');
  const opf = result.fileEntries['OEBPS/content.opf'];
  assert(opf.includes('href="fonts/Custom_Serif_Test.ttf"'), 'OPF manifest must register embedded font');
  const css = result.fileEntries['OEBPS/styles.css'];
  assert(css.includes('url("fonts/Custom_Serif_Test.ttf")'), 'EPUB styles.css must reference packaged font via relative url()');
  assert(!css.includes('font-size: var(--') && !css.includes('color: #1a1a1a'), 'EPUB styles.css must use static Dark-Mode-safe CSS without var() or #1a1a1a');

  // 5. Verify clickable hierarchical in-spine TOC, <guide>, and <div class="scene-break">
  const navXhtml = result.fileEntries['OEBPS/toc.xhtml'];
  const ncxXml = result.fileEntries['OEBPS/toc.ncx'];
  assert(navXhtml.includes('toc-part') && navXhtml.includes('class="toc-sublist"'), 'EPUB toc.xhtml must nest chapters inside Part groups');
  assert(ncxXml.includes('name="dtb:depth" content="2"'), 'EPUB toc.ncx must set dtb:depth="2" when nested Part sections exist');
  assert(opf.includes('<itemref idref="nav"/>'), 'OPF spine must include clickable in-book toc.xhtml when toc.enabled is true');
  assert(opf.includes('<reference type="toc"') && opf.includes('<reference type="text"'), 'OPF guide must declare toc and Start of Content references');
  assert(ch1Xhtml.includes('<div class="scene-break" role="separator" aria-label="Scene break">✦ ✦ ✦</div>'), 'Scene breaks in EPUB must render as explicit e-reader-safe div.scene-break');
  assert(ch1Xhtml.includes('<br />Next line'), 'Void tags like <br> must be normalized to self-closing <br />');

  // 6. Verify Studio Cover UI & preload bridge
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  const preloadTs = fs.readFileSync(path.join(rootDir, 'src/electron/preload.ts'), 'utf8');
  assert(previewHtml.includes('id="cover-image-preview"'), 'web-preview/index.html missing #cover-image-preview');
  assert(previewHtml.includes('function handleSelectCoverImage(') || previewHtml.includes('async function handleSelectCoverImage('), 'web-preview/index.html missing handleSelectCoverImage');
  assert(preloadTs.includes('selectCoverImage:'), 'src/electron/preload.ts missing selectCoverImage IPC bridge');
});

// SUITE 25: OFFLINE FONTS, MARKDOWN PARITY, PRINT GUARDRAILS, PERFORMANCE & PUBLISHING UX
console.log('\nSuite 25: Offline Fonts, Markdown Parity, Print Guardrails & Publishing UX');

runTest('OfflineUI', 'Bundles local Material Symbols & all 10 built-in fonts without external CDN links', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(!previewHtml.includes('fonts.googleapis.com'), 'web-preview/index.html must not depend on fonts.googleapis.com');
  assert(!previewHtml.includes('fonts.gstatic.com'), 'web-preview/index.html must not depend on fonts.gstatic.com');
  assert(!previewHtml.includes('unpkg.com/pagedjs'), 'web-preview/index.html must not reference unpkg.com/pagedjs CDN');
  assert(previewHtml.includes('href="css/local-fonts.css"'), 'web-preview/index.html must load css/local-fonts.css');

  const localCssPath = path.join(rootDir, 'web-preview/css/local-fonts.css');
  const manifestPath = path.join(rootDir, 'web-preview/fonts/font-manifest.json');
  const iconsWoff2 = path.join(rootDir, 'web-preview/fonts/material-symbols-outlined.woff2');
  assert(fs.existsSync(localCssPath), 'Missing web-preview/css/local-fonts.css');
  assert(fs.existsSync(manifestPath), 'Missing web-preview/fonts/font-manifest.json');
  assert(fs.existsSync(iconsWoff2) && fs.statSync(iconsWoff2).size > 10000, 'Missing local material-symbols-outlined.woff2');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const expectedFamilies = [
    'Arimo', 'Crimson Pro', 'EB Garamond', 'Gelasio', 'Inconsolata',
    'Inter', 'Libre Baskerville', 'PT Serif', 'Roboto Mono', 'Tinos'
  ];
  for (const family of expectedFamilies) {
    assert(Array.isArray(manifest[family]) && manifest[family].length >= 1, `Missing offline manifest faces for ${family}`);
    for (const face of manifest[family]) {
      const fp = path.join(rootDir, 'web-preview', 'fonts', face.file);
      assert(fs.existsSync(fp) && fs.statSync(fp).size > 1000, `Missing offline font file web-preview/fonts/${face.file}`);
    }
  }
});

runTest('EpubBuilder', 'DesktopBridge auto-embeds active built-in local .woff2 fonts with weight/style @font-face into EPUB', () => {
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  sample.theme.typography.bodyFont = "'Crimson Pro', serif";
  sample.theme.typography.headingFont = "'Arimo', sans-serif";
  const outEpub = path.join(rootDir, 'output', 'test-builtin-font-embed.epub');
  if (fs.existsSync(outEpub)) fs.unlinkSync(outEpub);

  const res = bridge.exportEpub(sample, outEpub);
  assert(res.success === true && fs.existsSync(outEpub), `EPUB export failed: ${res.error}`);

  // Parse local zip file entries from EPUB buffer
  const buf = fs.readFileSync(outEpub);
  const entries = {};
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const method = buf.readUInt16LE(offset + 8);
    const compSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const name = buf.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);
    entries[name] = { method, rawData };
    offset = dataStart + compSize;
  }

  const fontEntryNames = Object.keys(entries).filter(k => k.startsWith('OEBPS/fonts/') && k.endsWith('.woff2'));
  assert(fontEntryNames.some(k => k.toLowerCase().includes('crimson')), `Expected embedded Crimson Pro woff2 in EPUB, got: ${fontEntryNames.join(', ')}`);
  assert(fontEntryNames.some(k => k.toLowerCase().includes('arimo')), `Expected embedded Arimo woff2 in EPUB, got: ${fontEntryNames.join(', ')}`);

  const stylesEntry = entries['OEBPS/styles.css'];
  assert(stylesEntry, 'Missing OEBPS/styles.css in EPUB archive');
  const cssText = stylesEntry.method === 8
    ? zlib.inflateRawSync(stylesEntry.rawData).toString('utf8')
    : stylesEntry.rawData.toString('utf8');
  assert(cssText.includes("font-family: 'Crimson Pro'"), 'styles.css missing @font-face for Crimson Pro');
  assert(cssText.includes("font-family: 'Arimo'"), 'styles.css missing @font-face for Arimo');
  assert(cssText.includes('font-style: italic'), 'styles.css missing italic @font-face variant for embedded font');
  assert(cssText.includes('font-weight: 700'), 'styles.css missing bold 700 @font-face variant for embedded font');

  fs.unlinkSync(outEpub);
});

runTest('Markdown', 'Supports ordered lists, aligned Markdown tables, and per-section footnotes in parser & studio preview', () => {
  const md = `# Chapter 1: Data & Notes

Here is a statement with a note.[^alpha]

1. First ordered item
2. Second ordered item

| Planet | Radius | Mass |
| :--- | :---: | ---: |
| Mercury | 2,440 km | 0.055 |
| Earth | 6,371 km | 1.000 |

[^alpha]: Verified orbital telemetry from sector 7.
`;
  const parser = new MarkdownParser();
  const project = parser.parseToProject(md);
  assert(project.sections.length === 1, `Expected 1 chapter, got ${project.sections.length}`);
  const html = project.sections[0].htmlContent;

  assert(html.includes('<ol>') && html.includes('<li>First ordered item</li>'), 'MarkdownParser must render ordered lists');
  assert(html.includes('<table class="folio-table">'), 'MarkdownParser must render GFM tables with .folio-table');
  assert(html.includes('<th class="align-left">Planet</th>') && html.includes('<th class="align-center">Radius</th>') && html.includes('<th class="align-right">Mass</th>'),
    'MarkdownParser must apply alignment classes to table headers');
  assert(html.includes('<td class="align-right">1.000</td>'), 'MarkdownParser must preserve numeric cells & alignments');
  assert(html.includes('<sup class="footnote-ref">'), 'MarkdownParser must emit footnote sup reference');
  assert(html.includes('<aside class="section-footnotes"') && html.includes('Verified orbital telemetry from sector 7.'),
    'MarkdownParser must emit per-section aside.section-footnotes');

  // Verify EPUB XML cleanliness with table, ol, and footnote aside
  const epubRes = new EpubBuilder().build(project);
  const chXhtml = Object.entries(epubRes.fileEntries).find(([k]) => k.startsWith('OEBPS/sections/'))[1];
  assert(chXhtml.includes('<table class="folio-table">') && chXhtml.includes('<aside class="section-footnotes"'),
    'EpubBuilder must preserve folio-table and section-footnotes in XHTML');

  // Verify web-preview browser parser parity
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('parseMarkdownTableBlock = ('), 'web-preview missing parseMarkdownTableBlock');
  assert(previewHtml.includes('class="folio-table"'), 'web-preview missing .folio-table class');
  assert(previewHtml.includes('class="section-footnotes"'), 'web-preview missing .section-footnotes aside');
  assert(previewHtml.includes('<sup class="footnote-ref">'), 'web-preview missing sup.footnote-ref');
  assert(previewHtml.includes('<th>') || previewHtml.includes('<th class="align-'), 'web-preview table alignment header logic missing');
});

runTest('PrintGuardrails', 'Fixes PDF mode switch, trailing blank page, recto intentional blank, bleed, & beforeunload', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  const mainTs = fs.readFileSync(path.join(rootDir, 'src/electron/main.ts'), 'utf8');
  const preloadTs = fs.readFileSync(path.join(rootDir, 'src/electron/preload.ts'), 'utf8');

  // View-mode temporary single-page print switch & full document print resets
  assert(previewHtml.includes("needsTempPrintRender = (prevViewMode !== 'single')") && previewHtml.includes("currentViewMode = 'single'"),
    'handlePrintOrExportPdf must temporarily switch to flat single print view when exporting from any other view');
  assert(previewHtml.includes("html, body {") && previewHtml.includes("overflow: visible !important;") && previewHtml.includes(".folio-spread::before"),
    '@media print must unlock html, body scroll/flex clipping and hide spread spine dividers');
  assert(previewHtml.includes("page-break-after: auto !important;"),
    '@media print must prevent trailing blank page on .folio-page:last-child');
  assert(previewHtml.includes("folio-intentional-blank"),
    'Pagination must insert .folio-intentional-blank verso pages for pageBreakBefore: right');
  assert(previewHtml.includes(".folio-blank-page.folio-intentional-blank {") && previewHtml.includes("background: #ffffff !important;"),
    '@media print must force intentionally blank pages to pure white (#ffffff)');
  assert(previewHtml.includes('id="print-bleed-check"') && previewHtml.includes('function togglePrintBleed('),
    'Print sidebar must expose 0.125in bleed toggle');
  assert(previewHtml.includes("window.addEventListener('beforeunload'"),
    'Renderer must guard unsaved edits with beforeunload handler');
  assert(preloadTs.includes('exportPdf: (project: BookProject, targetPath?: string, projectFilePath?: string | null)'),
    'preload.ts exportPdf must forward projectFilePath');
  assert(mainTs.includes("path.dirname(activeProjectFilePath)"),
    'main.ts folioforge:export-pdf must default save dialog to project directory');
  assert(mainTs.includes("margins: { top: 0, bottom: 0, left: 0, right: 0 }"),
    'main.ts folioforge:export-pdf must pass zero print margins so CSS page shells are not double-indented');
  assert(createDefaultTheme('us_trade_6x9').trim.bleed === '0in' && createDefaultTheme('us_trade_6x9').trim.bleedEnabled === false,
    'createDefaultTheme must keep print bleed off by default to preserve exact 6x9 KDP trim size');
  assert(previewHtml.includes("project.theme?.trim?.bleedEnabled === true"),
    'renderProject must treat print bleed as explicit opt-in via bleedEnabled === true');
  assert(previewHtml.includes("padding: 0.28in 16px 0.06in 16px;"),
    '.folio-page-header must position running headers safely inside the top print margin');
  assert(previewHtml.includes("padding: 0.06in 16px 0.28in 16px;"),
    '.folio-page-footer must position page numbers safely inside the bottom print margin');
  assert(mainTs.includes("trim?.bleedEnabled"),
    'main.ts folioforge:export-pdf must gate extra bleed dimensions on trim.bleedEnabled');
  assert(previewHtml.includes("if (!arabicStarted || section.startArabicNumbering) rIndex++;"),
    'paginateSectionList must not consume Arabic Page 1 on a blank verso inserted before Arabic numbering starts');
  assert(previewHtml.includes("activeAlignClasses") && previewHtml.includes("isSilentHeaderSection") && previewHtml.includes("'dedication'"),
    'extractContentBlocks must unwrap align-block divs and createPageShell must suppress headers on dedication/epigraph and opening pages');
});

runTest('PerformanceAndUX', 'Supports debounced live typing, content-visibility, sectionOverrides round-trip, recovery & preflight', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('content-visibility: auto;'), '#book-content .folio-page must use content-visibility: auto');
  assert(previewHtml.includes('scheduleLayoutRender(') && previewHtml.includes('requestAnimationFrame'),
    'scheduleLayoutRender must debounce and batch inside requestAnimationFrame');
  assert(previewHtml.includes('skipPagination'), 'syncMarkdownToProjectLive must support skipPagination for debounced typing');
  assert(previewHtml.includes('id="meta-more-details"') && previewHtml.includes('id="meta-rights-input"'),
    'Sidebar must include collapsible Book Metadata details panel');
  assert(previewHtml.includes('id="section-settings-modal"') && previewHtml.includes('function openSectionSettingsModal('),
    'Studio must include per-section settings modal');
  assert(previewHtml.includes('hasSectionOverride(partSec)') && previewHtml.includes('openSectionSettingsModal(partSec.id)'),
    'Part Breaker chapter tree items must reference partSec instead of undefined sec');
  assert(previewHtml.includes('kerning_recovery_draft_v1::') && previewHtml.includes('function checkAndOfferCrashRecovery('),
    'Studio must include 30s crash recovery draft persistence');
  assert(previewHtml.includes('id="preflight-modal"') && previewHtml.includes('function runEpubPreflight('),
    'Studio must include Publishing Preflight Check modal');

  // Verify DesktopBridge persists and restores sectionOverrides in slim .kerning projects
  const bridge = new DesktopBridge(rootDir);
  const sample = bridge.loadSampleProject();
  const mdContent = `# Chapter 1: Start\n\nOpening text.\n\n# Chapter 2: Middle\n\nMiddle text.\n`;
  sample.rawMarkdown = mdContent;
  sample.metadata.title = 'Override Roundtrip Book';
  sample.sections = new MarkdownParser().parseToProject(mdContent).sections;
  sample.sections[1].pageBreakBefore = 'left';
  sample.sections[1].suppressRunningHeaders = true;
  sample.sections[1].excludeFromToc = true;
  sample.sections[1].startArabicNumbering = true;

  const testKerningPath = path.join(rootDir, 'output', 'override-roundtrip-book.kerning');
  const expectedMdPath = path.join(rootDir, 'output', 'override-roundtrip-book.md');
  if (fs.existsSync(testKerningPath)) fs.unlinkSync(testKerningPath);
  if (fs.existsSync(expectedMdPath)) fs.unlinkSync(expectedMdPath);

  const saveRes = bridge.saveProject(sample, testKerningPath);
  assert(saveRes.success === true, `Save failed: ${saveRes.error}`);
  const rawKerning = JSON.parse(fs.readFileSync(testKerningPath, 'utf8'));
  assert(rawKerning.sectionOverrides && Object.keys(rawKerning.sectionOverrides).length >= 1,
    '.kerning file must persist sectionOverrides');

  const loadRes = bridge.loadProjectFromFile(testKerningPath);
  assert(loadRes.success === true, `Reload failed: ${loadRes.error}`);
  const ch2 = loadRes.project.sections.find(s => s.title === 'Chapter 2: Middle');
  assert(ch2 && ch2.pageBreakBefore === 'left', 'Reloaded section must restore pageBreakBefore override');
  assert(ch2.suppressRunningHeaders === true && ch2.excludeFromToc === true && ch2.startArabicNumbering === true,
    'Reloaded section must restore suppressRunningHeaders, excludeFromToc, and startArabicNumbering');

  fs.unlinkSync(testKerningPath);
  fs.unlinkSync(expectedMdPath);
});

runTest('EpubCoverOptimization', 'Supports non-destructive 1600x2560 cover downscale option on EPUB export and persists setting', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('id="cover-downscale-check"'), 'Missing #cover-downscale-check checkbox');
  assert(previewHtml.includes('handleCoverDownscaleToggle'), 'Missing handleCoverDownscaleToggle handler');
  assert(previewHtml.includes('function downscaleCoverDataUrl('), 'Missing downscaleCoverDataUrl helper');
  assert(previewHtml.includes("downscaleCoverDataUrl(exportProj.metadata.coverImage, 1600, 2560, 0.85)"),
    'handleExportEpub must downscale cover image on export copy when enabled');

  const valFalse = validateAndNormalizeBookProject({
    ...sampleProjectJson,
    metadata: { ...sampleProjectJson.metadata, downscaleCoverOnExport: false }
  });
  assert(valFalse.project.metadata.downscaleCoverOnExport === false, 'Validator must preserve downscaleCoverOnExport: false');

  const valTrue = validateAndNormalizeBookProject({
    ...sampleProjectJson,
    metadata: { ...sampleProjectJson.metadata, downscaleCoverOnExport: true }
  });
  assert(valTrue.project.metadata.downscaleCoverOnExport === true, 'Validator must preserve downscaleCoverOnExport: true');
});

runTest('StudioUXFeatures', 'Supports edit-to-preview scroll sync, 60s silent auto-save toggle, chapter title underline, and dividing line below header', () => {
  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');

  // 1. Edit -> Preview scroll restoration
  assert(previewHtml.includes('function captureMarkdownScrollAnchor(') && previewHtml.includes('function scrollPreviewToEditAnchor('),
    'Studio must implement captureMarkdownScrollAnchor and scrollPreviewToEditAnchor');
  assert(previewHtml.includes("pendingEditAnchor = captureMarkdownScrollAnchor()") && previewHtml.includes("scrollPreviewToEditAnchor(pendingEditAnchor)"),
    'setViewMode must capture and restore editing position when returning from markdown edit mode');

  // 2. 60s silent auto-save + Disable Auto-Save checkbox
  assert(previewHtml.includes('id="disable-autosave-check"') && previewHtml.includes('function toggleAutoSaveDisabled('),
    'Project sidebar must expose per-project Disable Auto-Save checkbox');
  assert(previewHtml.includes('async function performSilentAutoSave(') && previewHtml.includes('window.__kerningAutoSaveTimer') && previewHtml.includes('60000'),
    'Studio must register 60s performSilentAutoSave background interval');

  const valAutoOff = validateAndNormalizeBookProject({
    ...sampleProjectJson,
    autoSaveDisabled: true
  });
  assert(valAutoOff.project.autoSaveDisabled === true, 'Validator must preserve autoSaveDisabled: true');

  // 3. Chapter title underline checkbox & CSS + Dividing Line Below Header
  assert(previewHtml.includes('id="chapter-title-underline-check"') && previewHtml.includes('function toggleChapterTitleUnderline('),
    'Chapter & Paragraph Layout section must expose Underline Chapter Titles checkbox');
  assert(!previewHtml.includes('id="header-underline-check"'),
    'Running Headers section must not expose removed Underline Running Header checkbox');
  assert(previewHtml.includes('--chapter-title-decoration') && previewHtml.includes('text-decoration: var(--chapter-title-decoration, none)'),
    'Studio CSS must style h1.chapter-title with --chapter-title-decoration');
  assert(previewHtml.includes('Dividing Line Below Header'),
    'Running Headers section must label the header dividing line as Dividing Line Below Header');
  const headerInnerIdx = previewHtml.indexOf("inner.className = 'folio-header-inner'");
  assert(headerInnerIdx !== -1, 'Studio createPageShell must create folio-header-inner');
  const headerSlice = previewHtml.slice(headerInnerIdx, headerInnerIdx + 450);
  const textAppendIdx = headerSlice.indexOf('inner.appendChild(textDiv)');
  const ruleAppendIdx = headerSlice.indexOf('inner.appendChild(rule)');
  assert(textAppendIdx !== -1 && ruleAppendIdx !== -1 && textAppendIdx < ruleAppendIdx,
    'Studio createPageShell must append header rule after header text so dividing line appears below header');

  const valUnderline = validateAndNormalizeBookProject({
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      typography: {
        ...sampleProjectJson.theme.typography,
        chapterTitleUnderline: true
      }
    }
  });
  assert(valUnderline.project.theme.typography.chapterTitleUnderline === true,
    'Validator must preserve typography.chapterTitleUnderline: true');

  const underlineThemeCss = new ThemeEngine().generateBaseStyles(valUnderline.project.theme);
  assert(underlineThemeCss.includes('--chapter-title-decoration: underline') && underlineThemeCss.includes('text-decoration: underline'),
    'ThemeEngine must emit text-decoration: underline for chapter titles when chapterTitleUnderline is true');

  const underlineEpub = new EpubBuilder().build(valUnderline.project);
  const underlineEpubCss = underlineEpub.fileEntries['OEBPS/styles.css'] || '';
  assert(underlineEpubCss.includes('text-decoration: underline'),
    'EpubBuilder styles.css must emit text-decoration: underline for h1.chapter-title when chapterTitleUnderline is true');

  // 4. Sidebar Preflight Check button removed & default export filenames use booktitle-date
  assert(!previewHtml.includes('<span>Preflight Check</span>'),
    'Sidebar publish actions must not include removed Preflight Check button');
  const electronMainTs = fs.readFileSync(path.join(rootDir, 'src/electron/main.ts'), 'utf8');
  assert(
    electronMainTs.includes('function formatExportDate(') &&
    electronMainTs.includes('}-${formatExportDate()}.epub`') &&
    electronMainTs.includes('}-${formatExportDate()}.pdf`') &&
    !electronMainTs.includes('-press-ready.pdf'),
    'Electron export handlers must default to booktitle-MM-DD-YYYY.{epub,pdf}'
  );

  // 5. Chapters & Sections current-page indicator & direct page jump
  assert(
    previewHtml.includes('id="page-jump-bar"') &&
    previewHtml.includes('id="current-page-input"') &&
    previewHtml.includes('id="current-page-total"') &&
    previewHtml.includes('function getLeftmostVisiblePage(') &&
    previewHtml.includes('function jumpToPage(') &&
    previewHtml.includes('function handlePageJumpKeyDown(') &&
    previewHtml.includes('pageEl.dataset.pageNumber'),
    'Studio Chapters & Sections panel must include live current-page display and direct page jump'
  );

  // 6. Oversized (>100%) centered image scaling in print/PDF while clamping EPUB/Kindle safely
  const imgProj = new MarkdownParser().parseToProject(
    '# Title Page\n\n![Title Art|150%|center](asset://title.png)\n\n# Chapter 1\n\n![Body Art|80%|center](asset://body.png)\n'
  );
  const titleHtml = imgProj.sections.find(s => s.subType === 'title_page')?.htmlContent || '';
  const bodyHtml = imgProj.sections.find(s => s.subType === 'chapter')?.htmlContent || '';
  assert(
    titleHtml.includes('is-oversized') && titleHtml.includes('width: 150%') && titleHtml.includes('max-width: none;'),
    'MarkdownParser must emit is-oversized and max-width: none for >100% images'
  );
  assert(
    !bodyHtml.includes('is-oversized') && bodyHtml.includes('width: 80%') && bodyHtml.includes('max-width: 100%;'),
    'MarkdownParser must keep <=100% images non-oversized with max-width: 100%'
  );

  const imgThemeCss = new ThemeEngine().generateBaseStyles(sampleProjectJson.theme);
  assert(
    imgThemeCss.includes('figure.folio-figure.is-oversized.align-center') && imgThemeCss.includes('max-width: none !important;'),
    'ThemeEngine must center oversized print images symmetrically with max-width: none !important'
  );

  const imgEpub = new EpubBuilder().build(imgProj);
  const imgEpubCss = imgEpub.fileEntries['OEBPS/styles.css'] || '';
  assert(
    imgEpubCss.includes('figure.folio-figure.is-oversized img.folio-image') && imgEpubCss.includes('max-width: 100% !important;'),
    'EpubBuilder styles.css must clamp oversized images to 100% for e-readers'
  );
  assert(
    previewHtml.includes('figure.folio-figure.is-oversized.align-center') &&
    previewHtml.includes('.title-page-container img.folio-image') &&
    previewHtml.includes('.kindle-reading-area figure.folio-figure.is-oversized img.folio-image'),
    'Studio CSS must center oversized images, relax title-page height cap, and clamp Kindle preview safely'
  );
});

runTest('Hyphenator', 'Inserts English soft hyphens in prose while skipping short, caps, URLs, blockquotes & code', () => {
  const SHY = '\u00AD';
  const hyphIntel = hyphenateWord('intelligence');
  assert(hyphIntel.includes(SHY) && hyphIntel.replace(/\u00AD/g, '') === 'intelligence',
    `Expected soft hyphens in "intelligence", got ${JSON.stringify(hyphIntel)}`);
  assert(hyphenateWord('Hello') === 'Hello', 'Short words (<6 chars) must remain untouched');
  assert(hyphenateWord('QUANTUM') === 'QUANTUM', 'ALL-CAPS words must remain untouched');
  assert(hyphenateWord('PRV-4') === 'PRV-4', 'Code tokens with digits/hyphens must remain untouched');
  assert(hyphenateWord('https://example.com') === 'https://example.com', 'URLs must remain untouched');

  const inputHtml = [
    '<p>Intelligence agencies monitored electromagnetic transmissions immediately.</p>',
    '<blockquote><p>DETECTION WARP COORDINATES: QUANTUM AUTHORIZATION ACCEPTED</p></blockquote>',
    '<h1>CHAPTER TELEMETRY CONFIGURATION</h1>',
    '<p>Use <span class="inset-text">transmission_buffer</span> and <code>calibration_matrix</code> carefully.</p>',
    '<div class="section-copyright"><p>Unauthorized reproduction prohibited.</p></div>'
  ].join('\n');
  const outHtml = hyphenateHtml(inputHtml);
  assert(outHtml.includes(`In${SHY}tel${SHY}li${SHY}gence`), 'Prose <p> words must be soft-hyphenated');
  assert(outHtml.includes('<blockquote><p>DETECTION WARP COORDINATES: QUANTUM AUTHORIZATION ACCEPTED</p></blockquote>'),
    'Blockquotes must never be hyphenated');
  assert(outHtml.includes('<h1>CHAPTER TELEMETRY CONFIGURATION</h1>'), 'Headings must never be hyphenated');
  assert(outHtml.includes('<span class="inset-text">transmission_buffer</span>'), '.inset-text spans must never be hyphenated');
  assert(outHtml.includes('<code>calibration_matrix</code>'), '<code> spans must never be hyphenated');
  assert(outHtml.includes('<div class="section-copyright"><p>Unauthorized reproduction prohibited.</p></div>'),
    '.section-copyright blocks must never be hyphenated');
});

runTest('KeepTogetherAndJustification', 'Supports [keep-together]/[no-break], non-inherited justification, and breakable blockquotes', () => {
  const md = [
    '# Chapter 1: Test',
    '',
    'Normal paragraph text here.',
    '',
    '[keep-together]',
    '> LINE ONE',
    '> LINE TWO',
    '[/keep-together]',
    '',
    '[no-break]',
    'Keep these sentences together on one page.',
    '[/no-break]',
    '',
    '[justify]',
    '> Deliberately justified inset quote here.',
    '[/justify]'
  ].join('\n');

  const parsed = new MarkdownParser().parseToProject(md, { title: 'Test' });
  const ch1 = parsed.sections.find(s => s.subType === 'chapter');
  assert(ch1 !== undefined, 'Expected Chapter 1 section');
  assert(ch1.htmlContent.includes('<div class="keep-together-block"><blockquote>'),
    '[keep-together] wrapping a blockquote must produce <div class="keep-together-block"><blockquote>');
  assert((ch1.htmlContent.match(/keep-together-block/g) || []).length >= 2,
    '[no-break] alias must also produce keep-together-block');
  assert(ch1.htmlContent.includes('<div class="align-block align-justify"><blockquote>'),
    '[justify] wrapping a blockquote must produce <div class="align-block align-justify"><blockquote>');

  const defTheme = createDefaultTheme();
  const baseCss = new ThemeEngine().generateBaseStyles(defTheme);
  assert(baseCss.includes('body {') && !/body\s*\{[^}]*text-align:\s*justify/.test(baseCss),
    'ThemeEngine body rule must NOT inherit text-align: justify');
  assert(/blockquote\s*\{[^}]*text-align:\s*left;[^}]*break-inside:\s*auto;/s.test(baseCss),
    'ThemeEngine blockquote must default to text-align: left and break-inside: auto');
  assert(baseCss.includes('.keep-together-block') && baseCss.includes('break-inside: avoid !important;'),
    'ThemeEngine must enforce break-inside: avoid !important on .keep-together-block');
  assert(baseCss.includes('.align-justify blockquote'),
    'ThemeEngine must allow explicit .align-justify to justify wrapped blockquotes');

  const epub = new EpubBuilder().build({ ...sampleProjectJson, theme: defTheme });
  const epubCss = epub.fileEntries['OEBPS/styles.css'] || '';
  assert(!/body\s*\{[^}]*text-align:\s*justify/.test(epubCss),
    'EpubBuilder body rule must NOT inherit text-align: justify');
  assert(/blockquote\s*\{[^}]*text-align:\s*left;[^}]*break-inside:\s*auto;/s.test(epubCss),
    'EpubBuilder blockquote must default to left-aligned and break-inside: auto');

  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes("!child.classList.contains('keep-together-block')"),
    'web-preview extractContentBlocks must protect keep-together-block divs from unwrapping');
  assert(previewHtml.includes('blockquote-split-head') && previewHtml.includes('blockquote-split-tail'),
    'web-preview pagination must support splitting overflowing blockquotes');
});

runTest('PaginationAndOmitTocInPdf', 'Supports forcePartRecto, forceChapterRecto, omitInPdf, copyright number suppression, and tracking', () => {
  const defTheme = createDefaultTheme();
  assert(defTheme.pageNumbers.forcePartRecto === true, 'Default forcePartRecto must be true');
  assert(defTheme.pageNumbers.forceChapterRecto === false, 'Default forceChapterRecto must be false');
  assert(defTheme.toc?.omitInPdf === false, 'Default toc.omitInPdf must be false');
  assert(defTheme.typography.letterSpacing === '0em', 'Default typography.letterSpacing must be 0em');

  const md = [
    '# PART ONE',
    '',
    '# Prologue',
    '',
    'Intelligence systems monitored the perimeter immediately.',
    '',
    '# Chapter 1: Arrival',
    '',
    'Transmission confirmed.'
  ].join('\n');
  const proj = new MarkdownParser().parseToProject(md, { title: 'Arbiter' });
  proj.sections.unshift({
    id: 'sec-toc',
    type: 'frontmatter',
    subType: 'table_of_contents',
    title: 'Contents',
    htmlContent: '',
    pageBreakBefore: 'right',
    showInToc: false,
    showTitleInPrint: false
  });
  proj.theme.toc = { enabled: true, includePartBreakers: true, omitInPdf: true, title: 'Contents' };
  proj.theme.pageNumbers.forcePartRecto = true;
  proj.theme.pageNumbers.forceChapterRecto = false;

  const pdfHtml = new PagedMediaHtmlGenerator().generate(proj, { enablePreviewToolbar: false, includePagedJsScript: false });
  assert(!pdfHtml.includes('folio-section-table_of_contents'),
    'PagedMediaHtmlGenerator must omit table_of_contents section when toc.omitInPdf is true');
  assert(pdfHtml.includes('folio-section-part_banner') && pdfHtml.includes('section-break-after-right'),
    'PagedMediaHtmlGenerator must emit section-break-after-right on part_banner when forcePartRecto is true');
  const sec3Always = pdfHtml.match(/<section id="sec-3"[^>]*>/)?.[0] || '';
  assert(sec3Always.includes('section-break-always'),
    `PagedMediaHtmlGenerator must emit section-break-always on chapters when forceChapterRecto is false (got: ${sec3Always})`);
  assert(pdfHtml.includes('\u00AD'),
    'PagedMediaHtmlGenerator must inject soft hyphens into prose when typography.hyphenation is true');

  proj.theme.pageNumbers.forceChapterRecto = true;
  const pdfHtmlRectoCh = new PagedMediaHtmlGenerator().generate(proj, { enablePreviewToolbar: false, includePagedJsScript: false });
  const sec3Recto = pdfHtmlRectoCh.match(/<section id="sec-3"[^>]*>/)?.[0] || '';
  assert(sec3Recto.includes('section-break-right'),
    `PagedMediaHtmlGenerator must emit section-break-right on chapters when forceChapterRecto is true (got: ${sec3Recto})`);

  // EPUB must STILL generate its TOC even when toc.omitInPdf is true
  const epub = new EpubBuilder().build(proj);
  assert(Boolean(epub.fileEntries['OEBPS/toc.xhtml']),
    'EpubBuilder must keep EPUB TOC intact even when toc.omitInPdf is true');

  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(previewHtml.includes('id="force-part-recto-check"') && previewHtml.includes('id="force-chapter-recto-check"'),
    'Studio sidebar must expose forcePartRecto and forceChapterRecto checkboxes');
  assert(previewHtml.includes('id="toc-omit-pdf-check"') && previewHtml.includes('function toggleTocOmitInPdf('),
    'Studio sidebar must expose Omit TOC on PDF Export checkbox and handler');
  assert(previewHtml.includes('id="letterspacing-val"') && previewHtml.includes('function stepLetterSpacing('),
    'Studio sidebar must expose Letter Spacing (Tracking) stepper');
  assert(previewHtml.includes("section.subType !== 'copyright' && section.subType !== 'half_title'"),
    'Studio createPageShell must suppress page numbers on copyright and half_title pages');
  assert(previewHtml.includes('function maybeInsertBlankVersoAfterPartBanner('),
    'Studio paginateSectionList must insert intentional blank verso after part_banner when forcePartRecto is enabled');
});

runTest('MicroTypography', 'Applies no-break initials/titles, tight ellipses/em-dashes, italic punctuation kerning, runt prevention, and oldstyle figures', () => {
  const sample = [
    '<p>Capt. Grei spoke with Dr. Patel and J. R. R. Tolkien — waiting . . . then silent...</p>',
    '<p>Was he <em>ready</em>? And <em>wouldn\'t</em> you call him <em>Arbiter</em>\u201D she asked, holding its breath.</p>',
    '<p>Testing a longer final word avoids gluing electromagnetic transmission.</p>',
    '<blockquote><p>Dr. Patel — test ... holding its breath.</p></blockquote>',
    '<p>Check code <code>Dr. Patel</code> and heading below.</p>',
    '<h1>Dr. Patel ... holding its breath.</h1>'
  ].join('\n');

  const mt = applyMicroTypography(sample);
  assert(!mt.includes('&nbsp;') && !mt.includes('&hellip;') && !mt.includes('&mdash;'),
    'applyMicroTypography must use Unicode code points rather than named HTML entities');
  assert(mt.includes('Capt.\u00A0Grei') && mt.includes('Dr.\u00A0Patel') && mt.includes('J.\u00A0R.\u00A0R.\u00A0Tolkien'),
    `Expected non-breaking spaces on honorifics and chained initials, got: ${mt}`);
  assert(mt.includes('Tolkien\u2014waiting\u2026 then\u00A0silent\u2026'),
    `Expected tight em-dash and ellipses, got: ${mt}`);
  assert(mt.includes('<em class="italic-punct-kern">ready</em>?') && mt.includes('<em class="italic-punct-kern">Arbiter</em>\u201D'),
    `Expected italic-punct-kern class when italic leans into upright punctuation, got: ${mt}`);
  assert(mt.includes('<em>wouldn\'t</em> you'),
    `Must not add italic-punct-kern when italic is followed by space: ${mt}`);
  assert(mt.includes('holding its\u00A0breath.</p>'),
    `Expected short trailing word to glue via non-breaking space against single-word runt: ${mt}`);
  assert(mt.includes('electromagnetic transmission.</p>'),
    'Must not glue long (>9 char) final words');
  assert(mt.includes('<blockquote><p>Dr. Patel — test ... holding its breath.</p></blockquote>'),
    'Must skip blockquotes completely');
  assert(mt.includes('<code>Dr. Patel</code>') && mt.includes('<h1>Dr. Patel ... holding its breath.</h1>'),
    'Must skip code spans and headings');

  // Verify oldstyleFigures validator preservation, ThemeEngine CSS, and EpubBuilder strict XHTML + CSS
  const oldstyleProj = validateAndNormalizeBookProject({
    ...sampleProjectJson,
    theme: {
      ...sampleProjectJson.theme,
      typography: {
        ...sampleProjectJson.theme.typography,
        oldstyleFigures: true
      }
    },
    sections: [
      {
        id: 'sec-mt-1',
        type: 'body',
        subType: 'chapter',
        title: 'Chapter 1',
        dropCap: false,
        htmlContent: '<p>Dr. Patel asked whether it was <em>ready</em>? Look at its breath.</p>'
      }
    ]
  }).project;
  assert(oldstyleProj.theme.typography.oldstyleFigures === true,
    'Validator must preserve typography.oldstyleFigures: true');

  const mtThemeCss = new ThemeEngine().generateBaseStyles(oldstyleProj.theme);
  assert(mtThemeCss.includes('oldstyle-nums proportional-nums') && mtThemeCss.includes('text-wrap: pretty;') && mtThemeCss.includes('italic-punct-kern'),
    'ThemeEngine CSS must include oldstyle-nums, text-wrap: pretty, and italic-punct-kern');

  const mtEpub = new EpubBuilder().build(oldstyleProj);
  const mtEpubCss = mtEpub.fileEntries['OEBPS/styles.css'] || '';
  const mtSection = (Object.entries(mtEpub.fileEntries).find(([k]) => k.startsWith('OEBPS/sections/')) || [])[1] || '';
  assert(mtEpubCss.includes('font-variant-numeric: oldstyle-nums proportional-nums;') && mtEpubCss.includes('italic-punct-kern'),
    'EpubBuilder CSS must include oldstyle-nums option and italic-punct-kern');
  assert(mtSection.includes('Dr.\u00A0Patel') && mtSection.includes('italic-punct-kern') && mtSection.includes('its\u00A0breath.'),
    'EpubBuilder chapter XHTML must include Unicode micro-typography');
  assert(!/&(?:nbsp|hellip|mdash);/.test(mtSection),
    'EpubBuilder chapter XHTML must remain free of named HTML entities');

  const previewHtml = fs.readFileSync(path.join(rootDir, 'web-preview/index.html'), 'utf8');
  assert(
    previewHtml.includes('id="oldstyle-figures-check"') &&
    previewHtml.includes('function toggleOldstyleFigures(') &&
    previewHtml.includes('function applyMicroTypographyClient(') &&
    previewHtml.includes('text-wrap: pretty;') &&
    previewHtml.includes('em.italic-punct-kern'),
    'Studio UI and CSS must expose Oldstyle Figures toggle, applyMicroTypographyClient, text-wrap: pretty, and italic-punct-kern'
  );
  const pagFnStart = previewHtml.indexOf('function paginateSectionList(');
  const pagFnEnd = previewHtml.indexOf('function renderKindleView(');
  const pagFnSlice = previewHtml.slice(pagFnStart, pagFnEnd);
  assert(!pagFnSlice.includes('activeSection'),
    'paginateSectionList must not reference undefined activeSection');
  assert((previewHtml.match(/rawContent = applyMicroTypographyClient\(rawContent\)/g) || []).length === 1,
    'renderKindleView must apply applyMicroTypographyClient(rawContent) exactly once after let rawContent is initialized');
});

console.log('\n====================================================');
console.log(` Test Summary: ${passedCount} Passed, ${failedCount} Failed`);
console.log('====================================================\n');

if (failedCount > 0) {
  process.exit(1);
}
