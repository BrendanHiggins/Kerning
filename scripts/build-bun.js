/**
 * Kerning - Fast Bun Build & Packaging Pipeline (ESM)
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

function safeWriteFile(dest, content) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  try {
    if (fs.existsSync(dest) && fs.readFileSync(dest, 'utf8') === content) return;
  } catch {}
  try {
    fs.writeFileSync(dest, content, 'utf8');
  } catch (e) {
    console.warn(`[Build] Note: Could not overwrite ${path.basename(dest)} (currently held by running process). Continuing.`);
  }
}

function safeCopyFile(src, dest) {
  if (!fs.existsSync(src)) return;
  if (path.resolve(src) === path.resolve(dest)) return;
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
  try {
    fs.copyFileSync(src, dest);
  } catch {
    try {
      fs.writeFileSync(dest, fs.readFileSync(src));
    } catch (e) {
      console.warn(`[Build] Note: Could not overwrite ${path.basename(dest)} (currently held by running process). Continuing.`);
    }
  }
}

export async function runBunBuild() {
  const isBun = typeof globalThis.Bun !== 'undefined';
  const startTime = Date.now();
  console.log(`\n======================================================`);
  console.log(` Kerning - Bun Build Pipeline (${isBun ? 'Bun Native' : 'Node Fallback'})`);
  console.log(`======================================================\n`);

  const dirs = [
    path.join(rootDir, 'dist'),
    path.join(rootDir, 'dist/bun'),
    path.join(rootDir, 'dist/cli'),
    path.join(rootDir, 'dist/electron'),
    path.join(rootDir, 'dist/sample'),
    path.join(rootDir, 'dist/web-preview')
  ];
  for (const d of dirs) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }

  const artifacts = [];

  if (isBun) {
    const Bun = globalThis.Bun;

    console.log('[1/4] Bundling Kerning Core Engine with Bun.build...');
    const coreBuild = await Bun.build({
      entrypoints: [path.join(rootDir, 'src/index.ts')],
      outdir: path.join(rootDir, 'dist/bun'),
      naming: 'kerning-core.js',
      target: 'node',
      format: 'esm',
      minify: false,
      sourcemap: 'external'
    });
    if (!coreBuild.success) {
      console.error('Core build failed:', coreBuild.logs);
      throw new Error('Bun.build core failure');
    }
    safeCopyFile(
      path.join(rootDir, 'dist/bun/kerning-core.js'),
      path.join(rootDir, 'dist/bun/folioforge-core.js')
    );

    console.log('[2/4] Bundling Kerning CLI with Bun.build...');
    const cliBuild = await Bun.build({
      entrypoints: [path.join(rootDir, 'cli/kerning-cli.ts')],
      outdir: path.join(rootDir, 'dist/bun'),
      naming: 'kerning-cli.js',
      target: 'node',
      format: 'esm',
      minify: false
    });
    if (!cliBuild.success) {
      console.error('CLI build failed:', cliBuild.logs);
      throw new Error('Bun.build CLI failure');
    }
    safeCopyFile(
      path.join(rootDir, 'dist/bun/kerning-cli.js'),
      path.join(rootDir, 'dist/bun/folioforge-cli.js')
    );
    safeCopyFile(
      path.join(rootDir, 'dist/bun/kerning-cli.js'),
      path.join(rootDir, 'dist/cli/kerning-cli.js')
    );
    safeCopyFile(
      path.join(rootDir, 'dist/bun/kerning-cli.js'),
      path.join(rootDir, 'dist/cli/folioforge-cli.js')
    );

    console.log('[3/4] Bundling Electron scripts with Bun.build...');
    const electronMainBuild = await Bun.build({
      entrypoints: [path.join(rootDir, 'src/electron/main.ts')],
      outdir: path.join(rootDir, 'dist/src/electron'),
      naming: 'main.js',
      target: 'node',
      format: 'esm',
      external: ['electron']
    });
    if (!electronMainBuild.success) {
      console.error('Electron main build failed:', electronMainBuild.logs);
      throw new Error('Bun.build Electron main failure');
    }

    const preloadBuild = await Bun.build({
      entrypoints: [path.join(rootDir, 'src/electron/preload.ts')],
      outdir: path.join(rootDir, 'dist/electron'),
      naming: 'preload.js',
      target: 'node',
      format: 'cjs',
      external: ['electron']
    });
    if (!preloadBuild.success) {
      console.error('Electron preload build failed:', preloadBuild.logs);
      throw new Error('Bun.build Electron preload failure');
    }
    const preloadOutPath = path.join(rootDir, 'dist/electron/preload.js');
    const preloadCjsPath = path.join(rootDir, 'dist/electron/preload.cjs');
    if (fs.existsSync(preloadOutPath)) {
      const rawPreload = fs.readFileSync(preloadOutPath, 'utf8');
      const cjsPreload = rawPreload
        .replace(/^\s*import\s+\{\s*createRequire\s*\}\s+from\s+["']node:module["'];?\s*$/gm, '')
        .replace(/^\s*(?:var|const|let)\s+__require\s*=.*createRequire.*$/gm, '')
        .replace(/__require\(["']electron["']\)/g, 'require("electron")')
        .replace(/^\s*import\s+\{\s*contextBridge\s*,\s*ipcRenderer\s*\}\s+from\s+["']electron["'];?\s*$/gm, 'const { contextBridge, ipcRenderer } = require("electron");')
        .replace(/^\s*export\s*\{\s*\};?\s*$/gm, '');
      safeWriteFile(preloadOutPath, cjsPreload);
      safeWriteFile(preloadCjsPath, cjsPreload);
    }
    safeCopyFile(
      preloadOutPath,
      path.join(rootDir, 'dist/src/electron/preload.js')
    );
    safeCopyFile(
      preloadCjsPath,
      path.join(rootDir, 'dist/src/electron/preload.cjs')
    );

    fs.writeFileSync(
      path.join(rootDir, 'dist/electron/main.js'),
      "export * from '../src/electron/main.js';\nimport '../src/electron/main.js';\n",
      'utf8'
    );
    fs.writeFileSync(
      path.join(rootDir, 'dist/electron/desktop-bridge.js'),
      "export * from '../src/electron/desktop-bridge.js';\n",
      'utf8'
    );
  } else {
    console.log('[Note] Running in Node environment: ensuring dist/ mirrors pre-compiled distributions.');
    const coreSource = path.join(rootDir, 'dist/src/index.js');
    const cliSource = fs.existsSync(path.join(rootDir, 'dist/cli/kerning-cli.js'))
      ? path.join(rootDir, 'dist/cli/kerning-cli.js')
      : path.join(rootDir, 'dist/cli/folioforge-cli.js');

    if (fs.existsSync(coreSource)) {
      safeCopyFile(coreSource, path.join(rootDir, 'dist/bun/kerning-core.js'));
      safeCopyFile(coreSource, path.join(rootDir, 'dist/bun/folioforge-core.js'));
    }
    if (fs.existsSync(cliSource)) {
      safeCopyFile(cliSource, path.join(rootDir, 'dist/bun/kerning-cli.js'));
      safeCopyFile(cliSource, path.join(rootDir, 'dist/bun/folioforge-cli.js'));
      safeCopyFile(cliSource, path.join(rootDir, 'dist/cli/kerning-cli.js'));
      safeCopyFile(cliSource, path.join(rootDir, 'dist/cli/folioforge-cli.js'));
    }

    const preloadSrc = path.join(rootDir, 'dist/src/electron/preload.js');
    const bridgeSrc = path.join(rootDir, 'dist/src/electron/desktop-bridge.js');
    if (fs.existsSync(preloadSrc)) {
      const rawPreload = fs.readFileSync(preloadSrc, 'utf8');
      const cjsPreload = rawPreload
        .replace(/^\s*import\s+\{\s*createRequire\s*\}\s+from\s+["']node:module["'];?\s*$/gm, '')
        .replace(/^\s*(?:var|const|let)\s+__require\s*=.*createRequire.*$/gm, '')
        .replace(/__require\(["']electron["']\)/g, 'require("electron")')
        .replace(/^\s*import\s+\{\s*contextBridge\s*,\s*ipcRenderer\s*\}\s+from\s+["']electron["'];?\s*$/gm, 'const { contextBridge, ipcRenderer } = require("electron");')
        .replace(/^\s*export\s*\{\s*\};?\s*$/gm, '');
      safeWriteFile(preloadSrc, cjsPreload);
      safeWriteFile(path.join(rootDir, 'dist/src/electron/preload.cjs'), cjsPreload);
      safeWriteFile(path.join(rootDir, 'dist/electron/preload.js'), cjsPreload);
      safeWriteFile(path.join(rootDir, 'dist/electron/preload.cjs'), cjsPreload);
    }
    if (fs.existsSync(bridgeSrc)) {
      safeWriteFile(
        path.join(rootDir, 'dist/electron/desktop-bridge.js'),
        "export * from '../src/electron/desktop-bridge.js';\n"
      );
    }
    safeWriteFile(
      path.join(rootDir, 'dist/electron/main.js'),
      "export * from '../src/electron/main.js';\nimport '../src/electron/main.js';\n"
    );
  }

  console.log('[4/4] Staging sample projects and web-preview assets...');
  const sampleSrc = path.join(rootDir, 'src/sample/sample-project.json');
  const sampleDest = path.join(rootDir, 'dist/sample/sample-project.json');
  if (fs.existsSync(sampleSrc)) {
    safeCopyFile(sampleSrc, sampleDest);
  }

  const webSrc = path.join(rootDir, 'web-preview/index.html');
  const webDest = path.join(rootDir, 'dist/web-preview/index.html');
  if (fs.existsSync(webSrc)) {
    safeCopyFile(webSrc, webDest);
  }

  const cssSrc = path.join(rootDir, 'web-preview/css');
  const cssDest = path.join(rootDir, 'dist/web-preview/css');
  if (fs.existsSync(cssSrc)) {
    fs.cpSync(cssSrc, cssDest, { recursive: true });
  }

  const fontsSrc = path.join(rootDir, 'web-preview/fonts');
  const fontsDest = path.join(rootDir, 'dist/web-preview/fonts');
  if (fs.existsSync(fontsSrc)) {
    fs.cpSync(fontsSrc, fontsDest, { recursive: true });
  }

  const iconsSrc = path.join(rootDir, 'icons');
  const iconsDest = path.join(rootDir, 'dist/icons');
  if (fs.existsSync(iconsSrc)) {
    fs.cpSync(iconsSrc, iconsDest, { recursive: true });
  }

  const webIconsSrc = path.join(rootDir, 'web-preview/icons');
  const webIconsDest = path.join(rootDir, 'dist/web-preview/icons');
  if (fs.existsSync(webIconsSrc)) {
    fs.cpSync(webIconsSrc, webIconsDest, { recursive: true });
  }

  const targetFiles = [
    { name: 'Kerning Core Bundle', rel: 'dist/bun/kerning-core.js' },
    { name: 'Kerning CLI Executable', rel: 'dist/bun/kerning-cli.js' },
    { name: 'Electron Main Process', rel: 'dist/electron/main.js' },
    { name: 'Electron Preload Script', rel: 'dist/electron/preload.js' },
    { name: 'Electron Preload Script (CJS)', rel: 'dist/electron/preload.cjs' },
    { name: 'Sample Book JSON', rel: 'dist/sample/sample-project.json' },
    { name: 'Studio HTML Preview', rel: 'dist/web-preview/index.html' }
  ];

  for (const item of targetFiles) {
    const full = path.join(rootDir, item.rel);
    if (fs.existsSync(full)) {
      const stat = fs.statSync(full);
      artifacts.push({ name: item.name, path: full, sizeBytes: stat.size });
      console.log(`  + ${item.name.padEnd(26)} -> ${item.rel} (${(stat.size / 1024).toFixed(1)} KB)`);
    }
  }

  const elapsedMs = Date.now() - startTime;
  console.log(`\nKerning build completed successfully in ${elapsedMs}ms.\n`);

  const summary = {
    success: true,
    timestamp: new Date().toISOString(),
    runtime: isBun ? 'bun' : 'node',
    artifacts
  };

  try {
    fs.writeFileSync(path.join(rootDir, 'dist/build-manifest.json'), JSON.stringify(summary, null, 2), 'utf8');
  } catch {
    try {
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
      fs.writeFileSync(path.join(rootDir, 'dist/build-manifest.json'), JSON.stringify(summary, null, 2), 'utf8');
    } catch {}
  }
  return summary;
}

if (process.argv[1] && (process.argv[1].endsWith('build-bun.ts') || process.argv[1].endsWith('build-bun.js'))) {
  runBunBuild().catch(err => {
    console.error('Build execution failed:', err);
    process.exit(1);
  });
}
