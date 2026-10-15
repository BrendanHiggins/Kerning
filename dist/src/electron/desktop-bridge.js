/**
 * FolioForge - Desktop Engine Bridge & IPC Service
 *
 * Provides core desktop operations for the Electron and Bun runtime environments:
 * - Project serialization & validation
 * - Native EPUB compilation & filesystem export
 * - CSS Paged Media HTML generation & PDF export
 * - Markdown manuscript ingestion
 * - Sample project retrieval
 */
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { validateAndNormalizeBookProject } from '../schema/validator.js';
import { EpubBuilder } from '../pipelines/epub/epub-builder.js';
import { PagedMediaHtmlGenerator } from '../pipelines/pdf/paged-media-html.js';
import { MarkdownParser } from '../ingestion/markdown-parser.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export class DesktopBridge {
    epubBuilder;
    pagedMediaGenerator;
    markdownParser;
    rootDir;
    constructor(rootDir) {
        this.epubBuilder = new EpubBuilder();
        this.pagedMediaGenerator = new PagedMediaHtmlGenerator();
        this.markdownParser = new MarkdownParser();
        this.rootDir = rootDir || process.cwd();
    }
    /**
     * Generates a safe slug from a book title
     */
    slugify(title) {
        return title
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-+|-+$/g, '');
    }
    /**
     * Loads the bundled sample project JSON
     */
    loadSampleProject() {
        const candidates = [
            path.join(this.rootDir, 'src/sample/sample-project.json'),
            path.join(this.rootDir, 'dist/sample/sample-project.json'),
            path.join(__dirname, '../sample/sample-project.json'),
            path.join(__dirname, '../../src/sample/sample-project.json'),
            path.join(__dirname, '../../../src/sample/sample-project.json')
        ];
        for (const p of candidates) {
            if (fs.existsSync(p)) {
                const raw = fs.readFileSync(p, 'utf8');
                const parsed = JSON.parse(raw);
                const validated = validateAndNormalizeBookProject(parsed);
                if (validated.project) {
                    const templateCandidates = [
                        path.join(this.rootDir, 'template/template-book.md'),
                        path.join(__dirname, '../../template/template-book.md'),
                        path.join(__dirname, '../template/template-book.md'),
                        path.join(this.rootDir, 'dist/package/template/template-book.md')
                    ];
                    for (const tp of templateCandidates) {
                        if (fs.existsSync(tp)) {
                            try {
                                validated.project.rawMarkdown = fs.readFileSync(tp, 'utf8');
                                break;
                            }
                            catch (_) { }
                        }
                    }
                    return validated.project;
                }
            }
        }
        throw new Error('Sample project file not found in repository locations.');
    }
    /**
     * Validates and saves a BookProject JSON to disk
     */
    saveProject(project, targetPath) {
        try {
            const val = validateAndNormalizeBookProject(project);
            if (!val.valid || !val.project) {
                const issues = val.issues.map(i => `${i.field}: ${i.message}`).join(', ');
                return { success: false, filePath: targetPath, error: `Validation failed: ${issues}` };
            }
            const dir = path.dirname(targetPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            if (project.rawMarkdown) {
                val.project.rawMarkdown = project.rawMarkdown;
            }
            // Ensure custom fonts are saved alongside project file
            const targetDir = path.dirname(targetPath);
            const customFonts = val.project.theme?.typography?.customFonts || [];
            for (const font of customFonts) {
                if (font.path && font.dataUrl) {
                    const fontDest = path.join(targetDir, font.path);
                    const fontDestDir = path.dirname(fontDest);
                    if (!fs.existsSync(fontDestDir))
                        fs.mkdirSync(fontDestDir, { recursive: true });
                    if (!fs.existsSync(fontDest)) {
                        const base64Data = font.dataUrl.split(',')[1];
                        if (base64Data) {
                            fs.writeFileSync(fontDest, Buffer.from(base64Data, 'base64'));
                        }
                    }
                }
            }
            fs.writeFileSync(targetPath, JSON.stringify(val.project, null, 2), 'utf8');
            return { success: true, filePath: targetPath };
        }
        catch (err) {
            return { success: false, filePath: targetPath, error: err.message };
        }
    }
    /**
     * Imports a custom font file and saves it in a fonts/ folder alongside the project.
     */
    importCustomFont(fontSourcePath, projectFilePath) {
        try {
            if (!fs.existsSync(fontSourcePath)) {
                return { success: false, error: `Font file not found: ${fontSourcePath}` };
            }
            const fontExt = path.extname(fontSourcePath).toLowerCase();
            const allowedExts = {
                '.woff2': 'woff2',
                '.woff': 'woff',
                '.ttf': 'truetype',
                '.otf': 'opentype'
            };
            const format = allowedExts[fontExt];
            if (!format) {
                return { success: false, error: `Unsupported font format: ${fontExt}. Use .woff2, .woff, .ttf, or .otf` };
            }
            const rawBaseName = path.basename(fontSourcePath, fontExt);
            const fontName = rawBaseName.replace(/[-_]+/g, ' ').replace(/\b\w/g, l => l.toUpperCase()).trim() || 'Custom Font';
            const targetFileName = `${this.slugify(fontName)}${fontExt}`;
            const projectDir = projectFilePath ? path.dirname(projectFilePath) : path.join(this.rootDir, 'output');
            const fontsDir = path.join(projectDir, 'fonts');
            if (!fs.existsSync(fontsDir)) {
                fs.mkdirSync(fontsDir, { recursive: true });
            }
            const targetPath = path.join(fontsDir, targetFileName);
            fs.copyFileSync(fontSourcePath, targetPath);
            const fontBuffer = fs.readFileSync(targetPath);
            const mime = fontExt === '.woff2' ? 'font/woff2' : fontExt === '.woff' ? 'font/woff' : fontExt === '.otf' ? 'font/otf' : 'font/ttf';
            const dataUrl = `data:${mime};base64,${fontBuffer.toString('base64')}`;
            return {
                success: true,
                font: {
                    name: fontName,
                    role: 'all',
                    path: `fonts/${targetFileName}`,
                    dataUrl,
                    format
                }
            };
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    /**
     * Reads and parses a BookProject JSON or Markdown manuscript from disk
     */
    loadProjectFromFile(filePath) {
        try {
            if (!fs.existsSync(filePath)) {
                return { success: false, error: `File not found: ${filePath}` };
            }
            const content = fs.readFileSync(filePath, 'utf8');
            const ext = path.extname(filePath).toLowerCase();
            if (ext === '.json' || ext === '.kerning') {
                const parsed = JSON.parse(content);
                const val = validateAndNormalizeBookProject(parsed);
                if (!val.valid || !val.project) {
                    const issues = val.issues.map(i => `${i.field}: ${i.message}`).join(', ');
                    return { success: false, error: `Invalid project file: ${issues}` };
                }
                if (parsed.rawMarkdown) {
                    val.project.rawMarkdown = parsed.rawMarkdown;
                }
                // Verify and resolve custom fonts relative to project file
                const missingFonts = [];
                const projectDir = path.dirname(filePath);
                const customFonts = val.project.theme?.typography?.customFonts || [];
                for (const font of customFonts) {
                    if (font.path) {
                        const fullPath = path.resolve(projectDir, font.path);
                        if (fs.existsSync(fullPath)) {
                            try {
                                const fontBuffer = fs.readFileSync(fullPath);
                                const fExt = path.extname(fullPath).toLowerCase();
                                const mime = fExt === '.woff2' ? 'font/woff2' : fExt === '.woff' ? 'font/woff' : fExt === '.otf' ? 'font/otf' : 'font/ttf';
                                font.dataUrl = `data:${mime};base64,${fontBuffer.toString('base64')}`;
                            }
                            catch {
                                missingFonts.push(font.name);
                            }
                        }
                        else {
                            missingFonts.push(font.name);
                        }
                    }
                }
                return { success: true, project: val.project, missingFonts: missingFonts.length > 0 ? missingFonts : undefined };
            }
            else if (ext === '.md' || ext === '.markdown') {
                const parsedBook = this.markdownParser.parseToProject(content);
                const val = validateAndNormalizeBookProject(parsedBook);
                if (!val.valid || !val.project) {
                    const issues = val.issues.map(i => `${i.field}: ${i.message}`).join(', ');
                    return { success: false, error: `Invalid markdown manuscript: ${issues}` };
                }
                return { success: true, project: val.project };
            }
            else {
                return { success: false, error: `Unsupported file format: ${ext}. Use .kerning, .json, or .md` };
            }
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    /**
     * Exports the project directly to an EPUB 3 package file
     */
    exportEpub(project, outputPath) {
        try {
            const val = validateAndNormalizeBookProject(project);
            const proj = val.project;
            const slug = this.slugify(proj.metadata.title || 'untitled-book');
            const targetPath = outputPath || path.join(this.rootDir, 'output', `${slug}.epub`);
            const dir = path.dirname(targetPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            const epubResult = this.epubBuilder.build(proj);
            fs.writeFileSync(targetPath, epubResult.buffer);
            const stat = fs.statSync(targetPath);
            return {
                success: true,
                filePath: targetPath,
                sizeBytes: stat.size,
                warnings: epubResult.warnings
            };
        }
        catch (err) {
            return {
                success: false,
                filePath: outputPath || '',
                sizeBytes: 0,
                error: err.message
            };
        }
    }
    /**
     * Generates CSS Paged Media HTML ready for browser preview or PDF printing
     */
    generatePrintHtml(project) {
        const val = validateAndNormalizeBookProject(project);
        return this.pagedMediaGenerator.generate(val.project);
    }
    /**
     * Ingests raw markdown content into a structured BookProject
     */
    importMarkdown(markdownContent, defaultMetadata) {
        const project = this.markdownParser.parseToProject(markdownContent);
        if (defaultMetadata) {
            project.metadata = { ...project.metadata, ...defaultMetadata };
        }
        const val = validateAndNormalizeBookProject(project);
        return val.project;
    }
}
//# sourceMappingURL=desktop-bridge.js.map