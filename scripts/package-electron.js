/**
 * Kerning - Electron Application Packager & Distribution Preparer (ESM)
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { runBunBuild } from './build-bun.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

export async function packageElectronApp() {
  console.log(`\n======================================================`);
  console.log(` Kerning - Desktop Packaging & Release Preparation `);
  console.log(`======================================================\n`);

  const buildSummary = await runBunBuild();
  if (!buildSummary.success) {
    throw new Error('Pre-packaging build failed');
  }

  const packageDir = path.join(rootDir, 'dist/package');
  if (fs.existsSync(packageDir)) {
    try {
      fs.rmSync(packageDir, { recursive: true, force: true });
    } catch {
      // Directory may be open in Explorer or Electron; overwrite files in place
    }
  }
  if (!fs.existsSync(packageDir)) {
    fs.mkdirSync(packageDir, { recursive: true });
  }

  console.log('Staging release files in dist/package/...');

  const distSrc = path.join(rootDir, 'dist');
  copyDirRecursive(distSrc, path.join(packageDir, 'dist'), ['package']);

  copyDirRecursive(path.join(rootDir, 'web-preview'), path.join(packageDir, 'web-preview'));

  if (fs.existsSync(path.join(rootDir, 'icons'))) {
    copyDirRecursive(path.join(rootDir, 'icons'), path.join(packageDir, 'icons'));
  }

  const sampleDir = path.join(packageDir, 'src/sample');
  fs.mkdirSync(sampleDir, { recursive: true });
  safeCopyFile(path.join(rootDir, 'src/sample/sample-project.json'), path.join(sampleDir, 'sample-project.json'));
  if (fs.existsSync(path.join(rootDir, 'src/sample/sample-novel.md'))) {
    safeCopyFile(path.join(rootDir, 'src/sample/sample-novel.md'), path.join(sampleDir, 'sample-novel.md'));
  }

  const templateDir = path.join(packageDir, 'template');
  fs.mkdirSync(templateDir, { recursive: true });
  if (fs.existsSync(path.join(rootDir, 'template/template-book.md'))) {
    safeCopyFile(path.join(rootDir, 'template/template-book.md'), path.join(templateDir, 'template-book.md'));
  }

  const rootPkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const desktopPkg = {
    name: "kerning-desktop",
    productName: "Kerning",
    desktopName: rootPkg.desktopName || "kerning.desktop",
    version: rootPkg.version || "0.1.0",
    description: "Kerning Desktop Studio — The Easy Book Formatter: Long-form Book Layout & Multi-Format Publishing",
    main: "dist/electron/main.js",
    type: "module",
    icon: "icons/pencil-ruler.png",
    author: rootPkg.author || "Kerning Core Architecture Team",
    license: rootPkg.license || "MIT",
    dependencies: {}
  };

  fs.writeFileSync(path.join(packageDir, 'package.json'), JSON.stringify(desktopPkg, null, 2), 'utf8');

  const releaseManifest = {
    name: "Kerning Studio Desktop",
    productName: "Kerning",
    version: rootPkg.version || "0.1.0",
    buildDate: new Date().toISOString(),
    platform: process.platform,
    architecture: process.arch,
    runtime: buildSummary.runtime,
    entrypoint: "dist/electron/main.js",
    preload: "dist/electron/preload.js",
    cliExecutable: "dist/bun/kerning-cli.js",
    artifactsCount: buildSummary.artifacts.length
  };

  fs.writeFileSync(path.join(packageDir, 'release-manifest.json'), JSON.stringify(releaseManifest, null, 2), 'utf8');

  console.log(`\nPackage staged successfully in: ${packageDir}`);
  console.log('To launch packaged desktop app:');
  console.log(`  bun run scripts/run-electron.ts "${packageDir}"`);
  console.log(`  node scripts/run-electron.js "${packageDir}"`);
  console.log('To compile into native OS installers:');
  console.log(`  npx electron-builder --dir\n`);

  return { success: true, packageDir, releaseManifest };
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
    } catch (err) {
      console.warn(`[SafeCopy] Note: Could not overwrite ${dest} (locked): ${err.message}`);
    }
  }
}

function copyDirRecursive(src, dest, ignoreSubdirs = []) {
  if (!fs.existsSync(src)) return;
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });

  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    if (ignoreSubdirs.includes(entry.name)) continue;
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath, ignoreSubdirs);
    } else {
      safeCopyFile(srcPath, destPath);
    }
  }
}

if (process.argv[1] && (process.argv[1].endsWith('package-electron.ts') || process.argv[1].endsWith('package-electron.js'))) {
  packageElectronApp().catch(err => {
    console.error('Packaging failed:', err);
    process.exit(1);
  });
}
