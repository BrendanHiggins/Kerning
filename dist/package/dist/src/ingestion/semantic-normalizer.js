/**
 * FolioForge - Semantic Document Cleaner & Normalizer
 *
 * Takes messy HTML from Google Docs API, Word DOCX conversions, or web pastes,
 * strips proprietary style spans, and produces clean, semantic book XHTML.
 */
export class SemanticNormalizer {
    options;
    constructor(options = {}) {
        this.options = {
            preserveItalics: options.preserveItalics ?? true,
            preserveBold: options.preserveBold ?? true,
            normalizeQuotes: options.normalizeQuotes ?? true,
            detectSceneBreaks: options.detectSceneBreaks ?? true,
            stripEmptyParagraphs: options.stripEmptyParagraphs ?? true
        };
    }
    /**
     * Normalizes raw HTML input into semantic book markup.
     */
    normalize(rawHtml) {
        if (!rawHtml || typeof rawHtml !== 'string')
            return '';
        let html = rawHtml;
        // 1. Remove script, style, comments, head, link, meta tags
        html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
        html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
        html = html.replace(/<!--[\s\S]*?-->/g, '');
        // 2. Remove Google Docs / Microsoft Word metadata tags like <o:p>, <xml>, etc.
        html = html.replace(/<\/?\w+:[^>]*>/gi, '');
        // Simple divider rules ([rule], [hr], [divider], [line])
        html = html.replace(/<p[^>]*>\s*\[(?:rule|hr|line|divider|separator)(?::(\d+%?)|\|(\d+%?))?\]\s*<\/p>/gi, (m, w1, w2) => {
            const w = w1 || w2;
            return w ? `<hr class="plain-rule" style="width: ${w.endsWith('%') ? w : w + '%'};" />` : '<hr class="plain-rule" />';
        });
        // 3. Normalize scene break patterns (e.g. paragraphs with "* * *" or "---" or "###")
        if (this.options.detectSceneBreaks) {
            html = html.replace(/<p[^>]*>\s*(?:(?:\*[\s*]*\*)|(?:-[\s-]*-[-\s]*)|(?:_[\s_]*_[_\s]*)|(?:❦[\s❦]*)|(?:✦[\s✦]*)|###|\[scene[-_]?break\])\s*<\/p>/gi, '<hr class="scene-break" />');
            // Also standalone horizontal rules (unless already a plain-rule or footnotes-rule)
            html = html.replace(/<hr(?![^>]*\bclass="(?:plain-rule|rule|divider|footnotes-rule)")\b[^>]*>/gi, '<hr class="scene-break" />');
        }
        // 4. Normalize headings preserving semantic hierarchy (h1, h2, h3, etc.)
        html = html.replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/gi, (match, level, content) => {
            const cleanContent = this.cleanInlineElements(content).trim();
            return `<h${level}>${cleanContent}</h${level}>`;
        });
        // 5. Clean spans and inline styles while preserving semantic tags (em, strong)
        html = this.cleanSpansAndAttributes(html);
        // 6. Normalize smart quotes and dashes (typographer's punctuation) - strictly in text nodes
        if (this.options.normalizeQuotes) {
            html = this.applySmartPunctuation(html);
        }
        // 7. Clean and wrap paragraphs
        html = this.normalizeParagraphs(html);
        // 8. Clean empty paragraphs
        if (this.options.stripEmptyParagraphs) {
            html = html.replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, '');
        }
        // 9. Ensure void elements are self-closing for strict XHTML compliance
        html = this.ensureSelfClosingTags(html);
        return html.trim();
    }
    /**
     * Translates style-based formatting (style="font-style:italic") into <em>, <strong>, etc.
     * Strips out font-family, font-size, line-height, color, margins from messy Word/Google Docs spans.
     */
    cleanSpansAndAttributes(html) {
        // Convert span styles to semantic tags
        html = html.replace(/<span\b[^>]*\bstyle=(?:"([^"]*)"|'([^']*)')[^>]*>(.*?)<\/span>/gi, (match, s1, s2, content) => {
            const style = s1 || s2 || '';
            let result = content;
            if (/font-style:\s*italic/i.test(style) && this.options.preserveItalics) {
                result = `<em>${result}</em>`;
            }
            if (/font-weight:\s*(bold|[7-9]00)/i.test(style) && this.options.preserveBold) {
                result = `<strong>${result}</strong>`;
            }
            return result;
        });
        // Protect intentional Kerning semantic spans (uppercase, smallcaps, underline, alignment, inset, no-indent) from innermost to outermost
        const kerningSpanRegex = /<span(\s+class="(?:text-uppercase|text-smallcaps|text-underline|align-block[^"]*|inset-text|no-indent-block)")>((?:(?!<span\b)[\s\S])*?)<\/span>/gi;
        while (kerningSpanRegex.test(html)) {
            html = html.replace(kerningSpanRegex, '<kerning-span$1>$2</kerning-span>');
        }
        // Remove remaining span tags without meaningful children
        html = html.replace(/<\/?span[^>]*>/gi, '');
        // Restore protected Kerning semantic spans
        html = html.replace(/<(\/?)kerning-span\b/gi, '<$1span');
        // Strip style attributes from elements except intentional folio-image and hr sizing
        html = html.replace(/<(?!img\b|hr\b)([a-z0-9]+)\b([^>]*?)\s+style=(?:"[^"]*"|'[^']*')([^>]*)>/gi, '<$1$2$3>');
        return html;
    }
    /**
     * Cleans text inside headings and inline blocks
     */
    cleanInlineElements(text) {
        return text
            .replace(/<span[^>]*>(.*?)<\/span>/gi, '$1')
            .replace(/&nbsp;/g, ' ');
    }
    /**
     * Normalizes standard paragraphs and cleans up loose text nodes.
     * Avoids wrapping HTML tags or closing block tags in <p>.
     */
    normalizeParagraphs(html) {
        // Convert generic <div> blocks to <p> if they don't carry semantic Kerning classes
        html = html.replace(/<div(?![^>]*\bclass="(?:vpos-block|align-block|no-indent-block|keep-together-block|page-break|title-page-container|part-banner-container|section-copyright|section-dedication))[^>]*>(.*?)<\/div>/gis, '$1');
        // Ensure non-empty lines outside block tags are wrapped in <p>
        const lines = html.split('\n');
        const resultLines = [];
        let openBlockDepth = 0;
        for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line)
                continue;
            const opens = (line.match(/<(p|blockquote|ul|ol|li|h[1-6]|div|section|header|footer|pre|figure|table|thead|tbody|tr|th|td|aside)\b/gi) || []).length;
            const closes = (line.match(/<\/(p|blockquote|ul|ol|li|h[1-6]|div|section|header|footer|pre|figure|table|thead|tbody|tr|th|td|aside)>/gi) || []).length;
            // If line is inside an open block or already an HTML tag, preserve it without wrapping in nested <p>
            if (openBlockDepth > 0 || line.startsWith('<') || line.endsWith('>')) {
                resultLines.push(line);
            }
            else {
                resultLines.push(`<p>${line}</p>`);
            }
            openBlockDepth = Math.max(0, openBlockDepth + opens - closes);
        }
        return resultLines.join('\n');
    }
    /**
     * Transforms straight typewriter quotes into proper typographic curly quotes and em-dashes.
     * Safely tokenizes HTML so tag attributes (e.g. class="scene-break") are NEVER corrupted.
     */
    applySmartPunctuation(html) {
        // Split into HTML tags and plain text tokens
        const tokens = html.split(/(<[^>]+>)/g);
        return tokens.map(token => {
            // If token is an HTML tag, leave it untouched
            if (token.startsWith('<') && token.endsWith('>')) {
                return token;
            }
            let s = token;
            // Em-dash: convert triple dash or double dash to em-dash
            s = s.replace(/---/g, '—');
            s = s.replace(/--/g, '—');
            // Ellipsis
            s = s.replace(/\.\.\./g, '…');
            // Smart single quotes / apostrophes
            s = s.replace(/(\w)'(\w)/g, '$1’$2'); // Contraction e.g. don't -> don’t
            s = s.replace(/'(\d{2}s?)/g, '’$1'); // Decades e.g. '90s -> ’90s
            s = s.replace(/(^|[\s(\[{<—–])'(\S)/g, '$1‘$2'); // Opening single quote
            s = s.replace(/(\S)'(?=[\s)\]}>.,!?;:—–]|$)/g, '$1’'); // Closing single quote
            // Smart double quotes
            s = s.replace(/(^|[\s(\[{<—–])"(\S)/g, '$1“$2'); // Opening double quote
            s = s.replace(/(\S)"(?=[\s)\]}>.,!?;:—–]|$)/g, '$1”'); // Closing double quote
            return s;
        }).join('');
    }
    /**
     * Ensures void elements like <hr>, <br>, <img> are self-closing for XHTML 5
     */
    ensureSelfClosingTags(html) {
        let res = html;
        // Self close <br>
        res = res.replace(/<br(?:\s*\/?>|\s+[^>]*\/?>)/gi, (m) => {
            const inside = m.replace(/^<br/i, '').replace(/\/?>$/, '').trim();
            return inside ? `<br ${inside} />` : '<br />';
        });
        // Self close <hr>
        res = res.replace(/<hr(?:\s*\/?>|\s+[^>]*\/?>)/gi, (m) => {
            const inside = m.replace(/^<hr/i, '').replace(/\/?>$/, '').trim();
            return inside ? `<hr ${inside} />` : '<hr class="scene-break" />';
        });
        // Self close <img>
        res = res.replace(/<img\s+([^>]*?)(?:\s*\/?>)/gi, '<img $1 />');
        return res;
    }
}
//# sourceMappingURL=semantic-normalizer.js.map