#!/usr/bin/env node
/**
 * Kerning CLI - Command Line Publishing Interface
 *
 * Usage:
 *   node dist/cli/kerning-cli.js build <input-file.json|input-file.md> [--out <output-dir>]
 *   node dist/cli/kerning-cli.js <input-file.json|input-file.md> [--out <output-dir>]
 */
import * as fs from 'fs';
import * as path from 'path';
import { validateAndNormalizeBookProject } from '../src/schema/validator.js';
import { MarkdownParser } from '../src/ingestion/markdown-parser.js';
import { EpubBuilder } from '../src/pipelines/epub/epub-builder.js';
import { PagedMediaHtmlGenerator } from '../src/pipelines/pdf/paged-media-html.js';
export function runCliBuild(options) {
    const { inputPath, outputDir } = options;
    if (!fs.existsSync(inputPath)) {
        throw new Error(`Input file not found: ${inputPath}`);
    }
    const rawContent = fs.readFileSync(inputPath, 'utf8');
    let project;
    if (inputPath.endsWith('.json') || inputPath.endsWith('.kerning')) {
        const parsed = JSON.parse(rawContent);
        const validation = validateAndNormalizeBookProject(parsed);
        if (!validation.valid) {
            console.warn('Project validation warnings:', validation.issues);
        }
        project = validation.project;
    }
    else if (inputPath.endsWith('.md') || inputPath.endsWith('.markdown')) {
        const parser = new MarkdownParser();
        project = parser.parseToProject(rawContent);
    }
    else {
        throw new Error(`Unsupported input format: ${inputPath}. Use .json, .kerning, or .md`);
    }
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }
    // 1. Build EPUB
    console.log(`[Kerning] Building EPUB 3 for "${project.metadata.title}"...`);
    const epubBuilder = new EpubBuilder();
    const epubResult = epubBuilder.build(project);
    const epubPath = path.join(outputDir, epubResult.filename);
    fs.writeFileSync(epubPath, Buffer.from(epubResult.buffer));
    console.log(`[Kerning] EPUB output created at: ${epubPath} (${epubResult.buffer.length} bytes)`);
    // 2. Build CSS Paged Media HTML Preview
    console.log(`[Kerning] Generating CSS Paged Media Print Preview (${project.theme.trim.preset})...`);
    const htmlGen = new PagedMediaHtmlGenerator();
    const htmlContent = htmlGen.generate(project);
    const safeTitle = project.metadata.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const htmlPreviewPath = path.join(outputDir, `${safeTitle}-print-preview.html`);
    fs.writeFileSync(htmlPreviewPath, htmlContent, 'utf8');
    console.log(`[Kerning] Print layout preview created at: ${htmlPreviewPath}`);
    return { epubPath, htmlPreviewPath, project };
}
// Direct CLI invocation
const isDirectCli = Boolean(process.argv[1] && (process.argv[1].endsWith('kerning-cli.js') ||
    process.argv[1].endsWith('kerning-cli.ts') ||
    process.argv[1].endsWith('folioforge-cli.js') ||
    process.argv[1].endsWith('folioforge-cli.ts') ||
    path.basename(process.argv[1]) === 'kerning' ||
    path.basename(process.argv[1]) === 'kerning.cmd' ||
    path.basename(process.argv[1]) === 'kerning.ps1' ||
    path.basename(process.argv[1]) === 'folioforge' ||
    path.basename(process.argv[1]) === 'folioforge.cmd' ||
    path.basename(process.argv[1]) === 'folioforge.ps1'));
if (isDirectCli) {
    const args = process.argv.slice(2);
    if (args.includes('--help') || args.includes('-h')) {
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
    if (args.includes('--version') || args.includes('-v')) {
        console.log('0.1.0');
        process.exit(0);
    }
    let outDir = 'output';
    for (let i = 0; i < args.length; i++) {
        if (args[i] === '--out' || args[i] === '-o') {
            if (args[i + 1] && !args[i + 1].startsWith('-')) {
                outDir = args[i + 1];
            }
        }
        else if (args[i].startsWith('--out=')) {
            outDir = args[i].substring('--out='.length);
        }
    }
    const positionalArgs = args.filter((arg, i) => {
        if (arg.startsWith('-'))
            return false;
        if (i > 0 && (args[i - 1] === '--out' || args[i - 1] === '-o'))
            return false;
        return true;
    });
    let inputArg = positionalArgs[0] || 'src/sample/sample-project.json';
    if (inputArg === 'build') {
        inputArg = positionalArgs[1] || 'src/sample/sample-project.json';
    }
    try {
        runCliBuild({ inputPath: inputArg, outputDir: outDir });
    }
    catch (err) {
        console.error('[Kerning Error]:', err.message);
        process.exit(1);
    }
}
//# sourceMappingURL=kerning-cli.js.map