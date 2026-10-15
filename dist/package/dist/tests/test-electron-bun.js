/**
 * Unit Tests for Electron Desktop Bridge and Bun Tooling
 */
import * as fs from 'fs';
import * as path from 'path';
import { DesktopBridge } from '../src/electron/desktop-bridge.js';
import { findElectronExecutable, prepareLaunchArgs } from '../scripts/run-electron.js';
export function runElectronBunTests() {
    const results = [];
    const rootDir = process.cwd();
    function test(name, fn) {
        try {
            fn();
            results.push({ name, passed: true });
        }
        catch (err) {
            results.push({ name, passed: false, error: err.message });
        }
    }
    test('DesktopBridge loads bundled sample project', () => {
        const bridge = new DesktopBridge(rootDir);
        const sample = bridge.loadSampleProject();
        if (sample.metadata.title !== 'Template Title') {
            throw new Error(`Expected title 'Template Title', got '${sample.metadata.title}'`);
        }
        if (sample.sections.length === 0) {
            throw new Error('Expected sections in sample project');
        }
    });
    test('DesktopBridge slugify produces URL and filesystem safe strings', () => {
        const bridge = new DesktopBridge(rootDir);
        const slug = bridge.slugify('The Way of Kings: Part 1! (Leatherbound Edition)');
        if (slug !== 'the-way-of-kings-part-1-leatherbound-edition') {
            throw new Error(`Unexpected slug: ${slug}`);
        }
    });
    test('DesktopBridge markdown ingestion', () => {
        const bridge = new DesktopBridge(rootDir);
        const md = `# Part One\n\n## Chapter 1\n\nIt was a dark and stormy night.`;
        const proj = bridge.importMarkdown(md, { title: 'Test Book' });
        if (proj.metadata.title !== 'Test Book') {
            throw new Error(`Title mismatch: ${proj.metadata.title}`);
        }
        if (proj.sections.length === 0) {
            throw new Error('Expected parsed sections from markdown');
        }
    });
    test('DesktopBridge generates valid print preview HTML', () => {
        const bridge = new DesktopBridge(rootDir);
        const sample = bridge.loadSampleProject();
        const html = bridge.generatePrintHtml(sample);
        if (!html.includes('@page') || !html.includes('paged.polyfill.js')) {
            throw new Error('Generated print HTML missing required Paged.js or CSS @page tokens');
        }
    });
    test('prepareLaunchArgs preserves target app directory when CLI flags are provided', () => {
        const args1 = prepareLaunchArgs(['--dev']);
        if (args1.appTarget !== '.')
            throw new Error(`Expected appTarget '.', got '${args1.appTarget}'`);
        if (args1.spawnArgs[0] !== '.' || args1.spawnArgs[1] !== '--dev') {
            throw new Error(`Unexpected spawnArgs: ${JSON.stringify(args1.spawnArgs)}`);
        }
        const args2 = prepareLaunchArgs(['dist/package', '--inspect']);
        if (args2.appTarget !== 'dist/package')
            throw new Error(`Expected appTarget 'dist/package', got '${args2.appTarget}'`);
        if (args2.spawnArgs[0] !== 'dist/package' || args2.spawnArgs[1] !== '--inspect') {
            throw new Error(`Unexpected spawnArgs: ${JSON.stringify(args2.spawnArgs)}`);
        }
        const args3 = prepareLaunchArgs([], { appTarget: './custom', extraArgs: ['--remote-debugging-port=9222'] });
        if (args3.appTarget !== './custom')
            throw new Error(`Expected appTarget './custom', got '${args3.appTarget}'`);
        if (args3.spawnArgs[0] !== './custom' || args3.spawnArgs[1] !== '--remote-debugging-port=9222') {
            throw new Error(`Unexpected spawnArgs: ${JSON.stringify(args3.spawnArgs)}`);
        }
    });
    test('Electron launcher finds mock executable in node_modules/.bin', () => {
        const tmpDir = path.join(rootDir, 'output', 'test-launcher-mock-bin');
        const binDir = path.join(tmpDir, 'node_modules', '.bin');
        fs.mkdirSync(binDir, { recursive: true });
        const mockExe = path.join(binDir, process.platform === 'win32' ? 'electron.cmd' : 'electron');
        fs.writeFileSync(mockExe, '@echo off\n', 'utf8');
        const found = findElectronExecutable(tmpDir);
        fs.rmSync(tmpDir, { recursive: true, force: true });
        if (!found || !found.includes('electron')) {
            throw new Error(`Expected mock electron binary in node_modules/.bin to be found, got ${found}`);
        }
    });
    test('Electron launcher finds mock executable via path.txt', () => {
        const tmpDir = path.join(rootDir, 'output', 'test-launcher-mock-path');
        const distDir = path.join(tmpDir, 'node_modules', 'electron', 'dist');
        fs.mkdirSync(distDir, { recursive: true });
        const mockBinName = process.platform === 'win32' ? 'electron.exe' : 'electron';
        fs.writeFileSync(path.join(distDir, mockBinName), 'dummy', 'utf8');
        fs.writeFileSync(path.join(tmpDir, 'node_modules', 'electron', 'path.txt'), `${mockBinName}\n`, 'utf8');
        const found = findElectronExecutable(tmpDir);
        fs.rmSync(tmpDir, { recursive: true, force: true });
        if (!found || !found.includes(mockBinName)) {
            throw new Error(`Expected mock electron binary via path.txt to be found, got ${found}`);
        }
    });
    test('Electron launcher returns null for isolated directory without leaking root', () => {
        const tmpDir = path.join(rootDir, 'output', 'test-launcher-empty-iso');
        fs.mkdirSync(tmpDir, { recursive: true });
        const found = findElectronExecutable(tmpDir);
        fs.rmSync(tmpDir, { recursive: true, force: true });
        if (found !== null) {
            // In case electron is globally installed on the machine PATH, found may not be null,
            // but it must NOT point to the temporary directory itself
            if (found.startsWith(tmpDir)) {
                throw new Error(`Expected null or global path for empty dir, got inside tmpDir: ${found}`);
            }
        }
    });
    test('Studio HTML includes offline resilience and interactive chapter navigation', () => {
        const htmlPath = path.join(rootDir, 'web-preview/index.html');
        if (!fs.existsSync(htmlPath))
            throw new Error('web-preview/index.html not found');
        const html = fs.readFileSync(htmlPath, 'utf8');
        if (!html.includes('window.PagedConfig = { auto: false }')) {
            throw new Error('Missing PagedConfig auto: false to prevent document.body hijacking');
        }
        if (!html.includes('id="chapter-nav-group"') || !html.includes('id="chapters-list"')) {
            throw new Error('Missing chapter navigation group or chapters-list element in Studio sidebar');
        }
        if (!html.includes('id="chapter-select"')) {
            throw new Error('Missing chapter-select quick-jump dropdown in Studio sidebar');
        }
        if (!html.includes('DEFAULT_SAMPLE_PROJECT')) {
            throw new Error('Missing bundled DEFAULT_SAMPLE_PROJECT for immediate zero-delay startup');
        }
        if (!html.includes('handleOpenDocument') || !html.includes('handleSaveProject') || !html.includes('handleLoadSample')) {
            throw new Error('Missing required document management handler functions');
        }
        if (!html.includes('handleExportEpub') || !html.includes('handlePrintOrExportPdf')) {
            throw new Error('Missing required export handler functions');
        }
        if (!html.includes('Content-Security-Policy')) {
            throw new Error('Missing Content-Security-Policy meta tag in Studio HTML');
        }
        if (!html.includes('defer src="https://unpkg.com/pagedjs/dist/paged.polyfill.js"')) {
            throw new Error('Missing defer on Paged.js polyfill script tag to prevent startup parser blocking');
        }
        if (!html.includes('document.readyState === \'loading\'')) {
            throw new Error('Missing document.readyState check for resilient app initialization');
        }
    });
    test('Preload script exposes complete Kerning native API contract', () => {
        const preloadPath = path.join(rootDir, 'src/electron/preload.ts');
        if (!fs.existsSync(preloadPath))
            throw new Error('preload.ts not found');
        const content = fs.readFileSync(preloadPath, 'utf8');
        const expectedMethods = [
            'loadSampleProject',
            'openProjectFile',
            'saveProjectFile',
            'exportEpub',
            'exportPdf',
            'importMarkdownText',
            'revealInFolder',
            'openExternal',
            'onMenuAction'
        ];
        for (const m of expectedMethods) {
            if (!content.includes(m)) {
                throw new Error(`Preload script missing required API method: ${m}`);
            }
        }
    });
    test('Electron distribution main entrypoint and desktop bridge forward to dist/src/electron', () => {
        const mainJs = path.join(rootDir, 'dist/electron/main.js');
        if (!fs.existsSync(mainJs))
            throw new Error('dist/electron/main.js not found');
        const mainContent = fs.readFileSync(mainJs, 'utf8');
        if (!mainContent.includes('../src/electron/main.js')) {
            throw new Error('dist/electron/main.js must forward to dist/src/electron/main.js');
        }
        const bridgeJs = path.join(rootDir, 'dist/electron/desktop-bridge.js');
        if (!fs.existsSync(bridgeJs))
            throw new Error('dist/electron/desktop-bridge.js not found');
        const bridgeContent = fs.readFileSync(bridgeJs, 'utf8');
        if (!bridgeContent.includes('../src/electron/desktop-bridge.js')) {
            throw new Error('dist/electron/desktop-bridge.js must forward to dist/src/electron/desktop-bridge.js');
        }
    });
    test('Studio web preview index.html includes uniform view mode controls and toolbar', () => {
        const htmlPath = path.join(rootDir, 'web-preview/index.html');
        if (!fs.existsSync(htmlPath))
            throw new Error('web-preview/index.html not found');
        const html = fs.readFileSync(htmlPath, 'utf8');
        if (!html.includes('canvas-toolbar') || !html.includes('view-mode-selector')) {
            throw new Error('Missing canvas-toolbar and view-mode-selector');
        }
        if (!html.includes('setViewMode') || !html.includes('view-mode-segmented')) {
            throw new Error('Missing setViewMode or view-mode-segmented');
        }
        if (html.includes('margin-right: 36px;')) {
            throw new Error('Asymmetric margin-right: 36px bug still present');
        }
    });
    return results;
}
// Auto-run if executed directly
if (process.argv[1] && process.argv[1].endsWith('test-electron-bun.ts')) {
    const suiteResults = runElectronBunTests();
    const failures = suiteResults.filter(r => !r.passed);
    console.log(`Executed ${suiteResults.length} test-electron-bun tests. Failures: ${failures.length}`);
    if (failures.length > 0) {
        for (const f of failures)
            console.error(`  FAIL: ${f.name} -> ${f.error}`);
        process.exit(1);
    }
}
//# sourceMappingURL=test-electron-bun.js.map