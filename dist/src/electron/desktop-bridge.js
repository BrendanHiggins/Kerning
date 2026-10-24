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
            // Store linked manuscript relative to the project file so the folder stays portable
            let manuscriptRel = project.manuscript?.path;
            let manuscriptAbs = project.manuscript?.absolutePath;
            if (manuscriptAbs && !path.isAbsolute(manuscriptAbs)) {
                manuscriptAbs = path.resolve(path.dirname(targetPath), manuscriptAbs);
            }
            if (!manuscriptRel && !manuscriptAbs && project.rawMarkdown) {
                // If rawMarkdown is provided but manuscript is not set, default to <slug>.md
                const slug = this.slugify(val.project.metadata.title || 'manuscript');
                manuscriptRel = `${slug}.md`;
                manuscriptAbs = path.resolve(path.dirname(targetPath), manuscriptRel);
            }
            else if (manuscriptAbs && !manuscriptRel) {
                manuscriptRel = path.relative(path.dirname(targetPath), manuscriptAbs).split(path.sep).join('/');
            }
            else if (manuscriptRel && !manuscriptAbs) {
                manuscriptAbs = path.resolve(path.dirname(targetPath), manuscriptRel);
            }
            else if (manuscriptRel && manuscriptAbs) {
                manuscriptRel = path.relative(path.dirname(targetPath), manuscriptAbs).split(path.sep).join('/');
                manuscriptAbs = path.resolve(manuscriptAbs);
            }
            if (manuscriptRel && manuscriptAbs) {
                val.project.manuscript = {
                    path: manuscriptRel.split(path.sep).join('/'),
                    absolutePath: manuscriptAbs
                };
                if (project.rawMarkdown) {
                    const shouldWriteMd = project._saveManuscriptToDisk !== false || !fs.existsSync(manuscriptAbs);
                    if (shouldWriteMd) {
                        try {
                            const mDir = path.dirname(manuscriptAbs);
                            if (!fs.existsSync(mDir))
                                fs.mkdirSync(mDir, { recursive: true });
                            fs.writeFileSync(manuscriptAbs, project.rawMarkdown, 'utf8');
                        }
                        catch (err) {
                            console.warn('Could not update linked manuscript file:', err);
                        }
                    }
                }
            }
            else {
                delete val.project.manuscript;
            }
            val.project.updatedAt = new Date().toISOString();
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
            // Font binaries live in fonts/ next to the project; don't bloat the .kerning with base64
            const serializable = JSON.parse(JSON.stringify(val.project));
            for (const font of serializable.theme?.typography?.customFonts || []) {
                if (font.path)
                    delete font.dataUrl;
            }
            // DO NOT embed rawMarkdown or transient flags in the .kerning file - .kerning strictly references external files
            delete serializable.rawMarkdown;
            delete serializable._saveManuscriptToDisk;
            delete serializable._hasCustomEdits;
            // When manuscript is externally linked, chapters and text reside in the .md file,
            // keeping .kerning tiny (< 2KB)
            if (val.project.manuscript) {
                serializable.sections = [];
            }
            // Save image assets into images/ folder alongside project
            if (val.project.assets && typeof val.project.assets === 'object') {
                const imagesDir = path.join(targetDir, 'images');
                for (const [assetName, dataUrl] of Object.entries(val.project.assets)) {
                    if (dataUrl && typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
                        if (!fs.existsSync(imagesDir))
                            fs.mkdirSync(imagesDir, { recursive: true });
                        const cleanFileName = assetName.replace(/[^a-zA-Z0-9._-]/g, '_');
                        const destPath = path.join(imagesDir, cleanFileName);
                        if (!fs.existsSync(destPath)) {
                            const base64Data = dataUrl.split(',')[1];
                            if (base64Data) {
                                fs.writeFileSync(destPath, Buffer.from(base64Data, 'base64'));
                            }
                        }
                    }
                }
            }
            fs.writeFileSync(targetPath, JSON.stringify(serializable, null, 2), 'utf8');
            return { success: true, filePath: targetPath, manuscript: val.project.manuscript };
        }
        catch (err) {
            return { success: false, filePath: targetPath, error: err.message };
        }
    }
    /**
     * Reads a Markdown manuscript from disk.
     */
    readMarkdownFile(filePath) {
        try {
            if (!fs.existsSync(filePath)) {
                return { success: false, filePath, error: `File not found: ${filePath}` };
            }
            return { success: true, filePath: path.resolve(filePath), content: fs.readFileSync(filePath, 'utf8') };
        }
        catch (err) {
            return { success: false, filePath, error: err.message };
        }
    }
    /**
     * Points a project at a relocated Markdown manuscript and loads its content.
     */
    relinkManuscript(project, newManuscriptPath, projectFilePath) {
        const res = this.readMarkdownFile(newManuscriptPath);
        if (!res.success)
            return { success: false, project, error: res.error };
        const absPath = res.filePath;
        const relPath = projectFilePath
            ? path.relative(path.dirname(projectFilePath), absPath).split(path.sep).join('/')
            : path.basename(absPath);
        project.manuscript = { path: relPath, absolutePath: absPath };
        project.rawMarkdown = res.content;
        if (res.content) {
            try {
                const parsedManuscript = this.markdownParser.parseToProject(res.content);
                if (parsedManuscript.sections && parsedManuscript.sections.length > 0) {
                    project.sections = parsedManuscript.sections;
                }
            }
            catch (err) {
                console.warn('Could not parse sections from re-linked manuscript:', err);
            }
        }
        return { success: true, project };
    }
    /**
     * Relocates a missing custom font: copies the chosen file into the project's
     * fonts/ folder (at the font's recorded relative path) and reloads its data.
     */
    relinkFont(project, fontName, newFontPath, projectFilePath) {
        try {
            const fonts = project.theme?.typography?.customFonts || [];
            const font = fonts.find(f => f.name === fontName);
            if (!font)
                return { success: false, project, error: `Font not found in project: ${fontName}` };
            if (!fs.existsSync(newFontPath))
                return { success: false, project, error: `File not found: ${newFontPath}` };
            const ext = path.extname(newFontPath).toLowerCase();
            const projectDir = projectFilePath ? path.dirname(projectFilePath) : path.join(this.rootDir, 'output');
            const relPath = font.path && path.extname(font.path).toLowerCase() === ext
                ? font.path
                : `fonts/${this.slugify(font.name)}${ext}`;
            const dest = path.resolve(projectDir, relPath);
            if (!fs.existsSync(path.dirname(dest)))
                fs.mkdirSync(path.dirname(dest), { recursive: true });
            if (path.resolve(newFontPath) !== dest)
                fs.copyFileSync(newFontPath, dest);
            const buf = fs.readFileSync(dest);
            const mime = ext === '.woff2' ? 'font/woff2' : ext === '.woff' ? 'font/woff' : ext === '.otf' ? 'font/otf' : 'font/ttf';
            font.path = relPath.split(path.sep).join('/');
            font.dataUrl = `data:${mime};base64,${buf.toString('base64')}`;
            return { success: true, project };
        }
        catch (err) {
            return { success: false, project, error: err.message };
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
                const projectDir = path.dirname(filePath);
                const kerningBase = path.basename(filePath, path.extname(filePath));
                const titleSlug = this.slugify(val.project.metadata.title || kerningBase || 'manuscript');
                // Resolve linked external manuscript (relative path first, then last known absolute path, then sibling .md discovery)
                let missingManuscript;
                const ms = val.project.manuscript;
                let found;
                if (ms && (ms.path || ms.absolutePath)) {
                    const candidates = [
                        ms.path ? path.resolve(projectDir, ms.path) : undefined,
                        ms.absolutePath
                            ? (path.isAbsolute(ms.absolutePath) ? ms.absolutePath : path.resolve(projectDir, ms.absolutePath))
                            : undefined,
                        ms.path ? path.join(projectDir, path.basename(ms.path)) : undefined,
                        ms.absolutePath ? path.join(projectDir, path.basename(ms.absolutePath)) : undefined
                    ].filter((p) => Boolean(p));
                    found = candidates.find(p => fs.existsSync(p) && fs.statSync(p).isFile());
                    if (!found) {
                        missingManuscript = { path: ms.path, absolutePath: ms.absolutePath };
                    }
                }
                else if (ext === '.kerning') {
                    const autoCandidates = [
                        path.join(projectDir, `${kerningBase}.md`),
                        path.join(projectDir, `${kerningBase}-kerning.md`),
                        path.join(projectDir, `${titleSlug}.md`),
                        path.join(projectDir, 'manuscript.md')
                    ];
                    found = autoCandidates.find(p => fs.existsSync(p) && fs.statSync(p).isFile());
                }
                if (found) {
                    const rawContent = fs.readFileSync(found, 'utf8');
                    val.project.rawMarkdown = rawContent;
                    const relPath = path.relative(projectDir, found).split(path.sep).join('/');
                    val.project.manuscript = {
                        path: relPath || path.basename(found),
                        absolutePath: path.resolve(found)
                    };
                    // Dynamically populate/refresh sections and metadata from the linked Markdown file
                    try {
                        const parsedBook = this.markdownParser.parseToProject(rawContent);
                        if (parsedBook.sections && parsedBook.sections.length > 0) {
                            // If .kerning had custom display toggles (showInToc, dropCap, etc.), preserve them by matching section identity
                            const existingByTitle = new Map((val.project.sections || []).map((s) => [`${s.subType || ''}:${s.title || ''}`, s]));
                            val.project.sections = parsedBook.sections.map((sec) => {
                                const existing = existingByTitle.get(`${sec.subType || ''}:${sec.title || ''}`);
                                if (existing) {
                                    return {
                                        ...sec,
                                        showInToc: existing.showInToc ?? sec.showInToc,
                                        showTitleInPrint: existing.showTitleInPrint ?? sec.showTitleInPrint,
                                        dropCap: existing.dropCap ?? sec.dropCap,
                                        pageBreakBefore: existing.pageBreakBefore ?? sec.pageBreakBefore
                                    };
                                }
                                return sec;
                            });
                        }
                    }
                    catch (err) {
                        console.warn('Could not parse sections from linked markdown manuscript:', err);
                    }
                    // If the .kerning file on disk still had legacy embedded rawMarkdown or sections,
                    // automatically slim it on disk so it strictly defers to the linked .md file.
                    if (ext === '.kerning' && (parsed.rawMarkdown !== undefined || (Array.isArray(parsed.sections) && parsed.sections.length > 0) || !parsed.manuscript?.path)) {
                        try {
                            const slim = JSON.parse(JSON.stringify(val.project));
                            delete slim.rawMarkdown;
                            delete slim._saveManuscriptToDisk;
                            delete slim._hasCustomEdits;
                            slim.sections = [];
                            for (const font of slim.theme?.typography?.customFonts || []) {
                                if (font.path)
                                    delete font.dataUrl;
                            }
                            fs.writeFileSync(filePath, JSON.stringify(slim, null, 2), 'utf8');
                        }
                        catch {
                            // Non-fatal if read-only
                        }
                    }
                }
                // Auto-discover and enrich local image assets referenced via asset://
                const manuscriptFolder = val.project.manuscript?.absolutePath ? path.dirname(val.project.manuscript.absolutePath) : projectDir;
                this.enrichProjectAssets(val.project, projectDir, manuscriptFolder);
                // Verify and resolve custom fonts relative to project file
                const missingFonts = [];
                const missingFontDetails = [];
                const customFonts = val.project.theme?.typography?.customFonts || [];
                for (const font of customFonts) {
                    if (font.path) {
                        const fullPath = path.resolve(projectDir, font.path);
                        let loaded = false;
                        if (fs.existsSync(fullPath)) {
                            try {
                                const fontBuffer = fs.readFileSync(fullPath);
                                const fExt = path.extname(fullPath).toLowerCase();
                                const mime = fExt === '.woff2' ? 'font/woff2' : fExt === '.woff' ? 'font/woff' : fExt === '.otf' ? 'font/otf' : 'font/ttf';
                                font.dataUrl = `data:${mime};base64,${fontBuffer.toString('base64')}`;
                                loaded = true;
                            }
                            catch {
                                loaded = false;
                            }
                        }
                        if (!loaded) {
                            missingFonts.push(font.name);
                            missingFontDetails.push({ name: font.name, path: font.path });
                        }
                    }
                }
                return {
                    success: true,
                    project: val.project,
                    missingFonts: missingFonts.length > 0 ? missingFonts : undefined,
                    missingFontDetails: missingFontDetails.length > 0 ? missingFontDetails : undefined,
                    missingManuscript
                };
            }
            else if (ext === '.md' || ext === '.markdown') {
                const parsedBook = this.markdownParser.parseToProject(content);
                const val = validateAndNormalizeBookProject(parsedBook);
                if (!val.valid || !val.project) {
                    const issues = val.issues.map(i => `${i.field}: ${i.message}`).join(', ');
                    return { success: false, error: `Invalid markdown manuscript: ${issues}` };
                }
                val.project.rawMarkdown = content;
                val.project.manuscript = {
                    path: path.basename(filePath),
                    absolutePath: path.resolve(filePath)
                };
                const fileDir = path.dirname(filePath);
                this.enrichProjectAssets(val.project, fileDir, fileDir);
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
    /**
     * Resolves an asset file from disk given an asset name and an optional context path.
     * Tolerates spaces vs underscores, URL-encoding, and case-insensitivity.
     */
    resolveAsset(assetName, contextFilePath) {
        try {
            const cleanName = assetName.replace(/^asset:\/\/+/i, '').trim();
            const decoded = decodeURIComponent(cleanName);
            const candidates = new Set([
                cleanName,
                decoded,
                cleanName.replace(/_/g, ' '),
                cleanName.replace(/_-_/g, ' - ').replace(/_/g, ' '),
                decoded.replace(/_/g, ' '),
                decoded.replace(/_-_/g, ' - ').replace(/_/g, ' ')
            ]);
            const dirsToSearch = new Set();
            if (contextFilePath) {
                let baseDir = contextFilePath;
                try {
                    if (fs.existsSync(contextFilePath)) {
                        baseDir = fs.statSync(contextFilePath).isDirectory() ? contextFilePath : path.dirname(contextFilePath);
                    }
                    else {
                        baseDir = path.dirname(contextFilePath);
                    }
                }
                catch (_) {
                    baseDir = path.dirname(contextFilePath);
                }
                dirsToSearch.add(baseDir);
                dirsToSearch.add(path.join(baseDir, 'images'));
                dirsToSearch.add(path.join(baseDir, 'assets'));
            }
            dirsToSearch.add(path.join(this.rootDir, 'output'));
            dirsToSearch.add(path.join(this.rootDir, 'output', 'images'));
            dirsToSearch.add(process.cwd());
            for (const dir of dirsToSearch) {
                if (!fs.existsSync(dir))
                    continue;
                // Direct candidate file existence check
                for (const candidate of candidates) {
                    const direct = path.join(dir, candidate);
                    if (fs.existsSync(direct) && fs.statSync(direct).isFile()) {
                        return this.buildAssetResponse(direct);
                    }
                }
                // Fuzzy case-insensitive and whitespace/underscore-tolerant directory scan
                try {
                    const entries = fs.readdirSync(dir);
                    const normCandidates = Array.from(candidates).map(c => c.toLowerCase().replace(/[-_\s]+/g, '_'));
                    for (const entry of entries) {
                        const normEntry = entry.toLowerCase().replace(/[-_\s]+/g, '_');
                        if (normCandidates.includes(normEntry)) {
                            const matchedPath = path.join(dir, entry);
                            if (fs.statSync(matchedPath).isFile()) {
                                return this.buildAssetResponse(matchedPath);
                            }
                        }
                    }
                }
                catch (_) { }
            }
            return { success: false, error: `Asset not found: ${assetName}` };
        }
        catch (err) {
            return { success: false, error: err.message };
        }
    }
    buildAssetResponse(filePath) {
        const ext = path.extname(filePath).toLowerCase();
        const mimeMap = {
            '.png': 'image/png',
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.webp': 'image/webp',
            '.svg': 'image/svg+xml',
            '.gif': 'image/gif'
        };
        const mime = mimeMap[ext] || 'image/png';
        const buf = fs.readFileSync(filePath);
        return {
            success: true,
            filePath: path.resolve(filePath),
            dataUrl: `data:${mime};base64,${buf.toString('base64')}`
        };
    }
    /**
     * Auto-discovers and populates dataUrls for local image assets referenced via asset://
     */
    enrichProjectAssets(project, projectDir, manuscriptDir) {
        project.assets = project.assets || {};
        const assetRefs = new Set();
        const collectFromText = (txt) => {
            if (!txt)
                return;
            const matches = txt.matchAll(/asset:\/\/([^\s)"'>]+)/gi);
            for (const m of matches) {
                if (m[1])
                    assetRefs.add(m[1]);
            }
        };
        if (project.rawMarkdown) {
            collectFromText(project.rawMarkdown);
        }
        for (const sec of project.sections || []) {
            if (sec.markdownContent)
                collectFromText(sec.markdownContent);
            if (sec.htmlContent)
                collectFromText(sec.htmlContent);
        }
        const contextPaths = [manuscriptDir, projectDir].filter(Boolean);
        for (const ref of assetRefs) {
            for (const ctx of contextPaths) {
                const res = this.resolveAsset(ref, ctx);
                if (res.success && res.dataUrl) {
                    project.assets[ref] = res.dataUrl;
                    const decoded = decodeURIComponent(ref);
                    project.assets[decoded] = res.dataUrl;
                    if (res.filePath) {
                        project.assets[path.basename(res.filePath)] = res.dataUrl;
                    }
                    break;
                }
            }
        }
        // Replace unresolved asset:// in section htmlContent if dataUrl was discovered
        for (const sec of project.sections || []) {
            if (sec.htmlContent && sec.htmlContent.includes('asset://')) {
                for (const [key, dataUrl] of Object.entries(project.assets)) {
                    const target = `asset://${key}`;
                    if (sec.htmlContent.includes(target)) {
                        sec.htmlContent = sec.htmlContent.split(target).join(dataUrl);
                    }
                }
            }
        }
    }
}
//# sourceMappingURL=desktop-bridge.js.map