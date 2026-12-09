/**
 * Kerning - Electron Application Packager & Distribution Preparer
 * 
 * Orchestrates bundling, asset staging, and release preparation
 * for the Kerning Desktop Application (Electron + Bun).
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

  // 1. Run Bun/Node build
  const buildSummary = await runBunBuild();
  if (!buildSummary.success) {
    throw new Error('Pre-packaging build failed');
  }

  // 2. Prepare distribution package staging directory
  const packageDir = path.join(rootDir, 'dist/package');
  if (fs.existsSync(packageDir)) {
    fs.rmSync(packageDir, { recursive: true, force: true });
  }
  fs.mkdirSync(packageDir, { recursive: true });

  console.log('Staging release files in dist/package/...');

  // Copy dist/ hierarchy
  const distSrc = path.join(rootDir, 'dist');
  copyDirRecursive(distSrc, path.join(packageDir, 'dist'), ['package']);

  // Copy web-preview
  copyDirRecursive(path.join(rootDir, 'web-preview'), path.join(packageDir, 'web-preview'));

  // Copy icons
  if (fs.existsSync(path.join(rootDir, 'icons'))) {
    copyDirRecursive(path.join(rootDir, 'icons'), path.join(packageDir, 'icons'));
  }

  // Copy sample
  const sampleDir = path.join(packageDir, 'src/sample');
  fs.mkdirSync(sampleDir, { recursive: true });
  fs.copyFileSync(path.join(rootDir, 'src/sample/sample-project.json'), path.join(sampleDir, 'sample-project.json'));
  if (fs.existsSync(path.join(rootDir, 'src/sample/sample-novel.md'))) {
    fs.copyFileSync(path.join(rootDir, 'src/sample/sample-novel.md'), path.join(sampleDir, 'sample-novel.md'));
  }

  // Copy template
  const templateDir = path.join(packageDir, 'template');
  fs.mkdirSync(templateDir, { recursive: true });
  if (fs.existsSync(path.join(rootDir, 'template/template-book.md'))) {
    fs.copyFileSync(path.join(rootDir, 'template/template-book.md'), path.join(templateDir, 'template-book.md'));
  }

  // Create standalone desktop package.json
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

  // Generate release manifest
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

function copyDirRecursive(src: string, dest: string, ignoreSubdirs: string[] = []) {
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
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

if (process.argv[1] && (process.argv[1].endsWith('package-electron.ts') || process.argv[1].endsWith('package-electron.js'))) {
  packageElectronApp().catch(err => {
    console.error('Packaging failed:', err);
    process.exit(1);
  });
}
