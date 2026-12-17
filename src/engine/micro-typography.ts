/**
 * FolioForge - Micro-Typography Pass
 *
 * Applies quiet, print-grade micro-typography rules safely across prose HTML
 * while skipping headings, blockquotes, inset/code blocks, tables, TOCs, and
 * decorative frontmatter pages:
 * 1. Non-breaking spaces on honorifics (Dr. Patel) & initials (J. K.)
 * 2. Tight typographic ellipses (…) and unspaced em-dashes (—)
 * 3. Italic-into-upright punctuation breathing room (em.italic-punct-kern)
 * 4. Single-word final-line runt prevention via \u00A0 glue on short tails
 *
 * Note: Uses pure Unicode code points (\u00A0, \u2026, \u2014) — never named HTML
 * entities (&nbsp;, &hellip;, &mdash;) — so EPUB 3 XHTML remains strictly valid.
 */

const SKIP_TAGS = new Set([
  'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'script', 'style', 'svg', 'table', 'th', 'td'
]);

const SKIP_CLASS_RE = /\b(?:inset-text|toc-container|toc-list|toc-entry|section-copyright|title-page-container|part-banner-container|chapter-title|chapter-subtitle|section-dedication|no-microtype)\b/i;

const HONORIFIC_RE = /\b(Mr|Mrs|Ms|Miss|Dr|Prof|Rev|St|Sgt|Lt|Capt|Maj|Col|Gen|Cmdr|Adm|Cpl|Pvt|Hon|Sen|Rep)\.\s+(?=[A-Z])/g;
const INITIAL_RE = /(?<=^|[\s(\u201C\u2018"'\u00A0])([A-Z])\.\s+(?=[A-Z])/g;

function applyProseTextMicroType(text: string): string {
  if (!text) return text;
  let out = text;
  // 1. Honorifics & initials (lookbehind handles arbitrary chains like J. R. R. Tolkien cleanly)
  out = out.replace(HONORIFIC_RE, '$1.\u00A0');
  out = out.replace(INITIAL_RE, '$1.\u00A0');
  // 2. Ellipses (…) & spaced em-dashes (—)
  out = out.replace(/(?:\.\s+){2}\./g, '\u2026');
  out = out.replace(/(^|[^.])\.{3}(?!\.)/g, '$1\u2026');
  out = out.replace(/[ \t]+\u2026/g, '\u2026');
  out = out.replace(/[ \t]+\u2014[ \t]+/g, '\u2014');
  return out;
}

function addItalicPunctKernClass(attrs: string): string {
  if (/\bitalic-punct-kern\b/i.test(attrs)) return attrs;
  if (/\bclass\s*=\s*"([^"]*)"/i.test(attrs)) {
    return attrs.replace(/\bclass\s*=\s*"([^"]*)"/i, (_m, cls) => `class="${cls ? cls + ' ' : ''}italic-punct-kern"`);
  }
  if (/\bclass\s*=\s*'([^']*)'/i.test(attrs)) {
    return attrs.replace(/\bclass\s*=\s*'([^']*)'/i, (_m, cls) => `class='${cls ? cls + ' ' : ''}italic-punct-kern'`);
  }
  return `${attrs} class="italic-punct-kern"`;
}

function preventParagraphRunt(pInnerHtml: string): string {
  if (!pInnerHtml || /<(?:br|img)\b/i.test(pInnerHtml)) return pInnerHtml;
  const plain = pInnerHtml.replace(/<[^>]+>/g, '').replace(/\u00AD/g, '').trim();
  const allWords = plain.split(/\s+/).filter(Boolean);
  if (allWords.length < 4) return pInnerHtml;

  const tailMatch = pInnerHtml.match(
    /^([\s\S]*?\S)([ \t]+)((?:<[a-zA-Z0-9]+\b[^>]*>)*[^\s<>]+(?:\s*<\/[a-zA-Z0-9]+>)*)$/
  );
  if (!tailMatch) return pInnerHtml;

  const [, head, _space, tail] = tailMatch;
  if (/<[^>]*$/.test(head)) return pInnerHtml;

  const lastPlain = tail.replace(/<[^>]+>/g, '').replace(/\u00AD/g, '').trim();
  const headPlain = head.replace(/<[^>]+>/g, '').replace(/\u00AD/g, '');
  const prevMatch = headPlain.match(/([^\s]+)$/);
  const prevPlain = prevMatch ? prevMatch[1] : '';

  if (
    lastPlain.length > 0 &&
    lastPlain.length <= 9 &&
    /[A-Za-z0-9]/.test(lastPlain) &&
    prevPlain.length > 0 &&
    prevPlain.length <= 12
  ) {
    return `${head}\u00A0${tail}`;
  }
  return pInnerHtml;
}

function enhanceParagraphMarkup(pInnerHtml: string): string {
  let out = pInnerHtml.replace(
    /<(em|i)\b([^>]*)>((?:(?!<\/?(?:em|i)\b)[\s\S])*?)<\/\1>(?=[?!\u201D"\u2019'\)\];:])/gi,
    (_m, tag, attrs, inner) => `<${tag}${addItalicPunctKernClass(attrs)}>${inner}</${tag}>`
  );
  out = preventParagraphRunt(out);
  return out;
}

/**
 * Runs print-grade micro-typography passes over HTML content.
 */
export function applyMicroTypography(html: string): string {
  if (!html) return html;

  const tokens = html.split(/(<[^>]+>)/g);
  const skipStack: string[] = [];
  const outTokens: string[] = [];

  for (const tok of tokens) {
    if (!tok) continue;

    if (tok.startsWith('<') && tok.endsWith('>')) {
      outTokens.push(tok);

      const isSelfClosing = tok.endsWith('/>') || /^<(?:br|hr|img|meta|link|input)\b/i.test(tok);
      const closeMatch = tok.match(/^<\/([a-zA-Z0-9:-]+)/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        for (let i = skipStack.length - 1; i >= 0; i--) {
          if (skipStack[i] === tag) {
            skipStack.splice(i, 1);
            break;
          }
        }
        continue;
      }

      if (!isSelfClosing && !tok.startsWith('<!')) {
        const openMatch = tok.match(/^<([a-zA-Z0-9:-]+)/);
        if (openMatch) {
          const tag = openMatch[1].toLowerCase();
          const classMatch = tok.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          const classVal = classMatch ? (classMatch[1] ?? classMatch[2] ?? '') : '';
          if (SKIP_TAGS.has(tag) || SKIP_CLASS_RE.test(classVal)) {
            skipStack.push(tag);
          } else if (skipStack.length > 0 && skipStack[skipStack.length - 1] === tag) {
            skipStack.push(tag);
          }
        }
      }
      continue;
    }

    outTokens.push(skipStack.length > 0 ? tok : applyProseTextMicroType(tok));
  }

  // Second lightweight scan over top-level <p> tags (not inside skipped blocks) for italic punctuation + runt glue
  const textTransformed = outTokens.join('');
  const paraTokens = textTransformed.split(/(<[^>]+>)/g);
  const pSkipStack: string[] = [];
  let result = '';
  let inEligibleP = false;
  let pOpenTag = '';
  let pBuf = '';

  for (const tok of paraTokens) {
    if (!tok) continue;

    if (tok.startsWith('<') && tok.endsWith('>')) {
      const isSelfClosing = tok.endsWith('/>') || /^<(?:br|hr|img|meta|link|input)\b/i.test(tok);
      const closeMatch = tok.match(/^<\/([a-zA-Z0-9:-]+)/);

      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        if (tag === 'p' && inEligibleP && pSkipStack.length === 0) {
          result += `${pOpenTag}${enhanceParagraphMarkup(pBuf)}</p>`;
          inEligibleP = false;
          pOpenTag = '';
          pBuf = '';
          continue;
        }
        for (let i = pSkipStack.length - 1; i >= 0; i--) {
          if (pSkipStack[i] === tag) {
            pSkipStack.splice(i, 1);
            break;
          }
        }
        if (inEligibleP) pBuf += tok;
        else result += tok;
        continue;
      }

      if (!isSelfClosing && !tok.startsWith('<!')) {
        const openMatch = tok.match(/^<([a-zA-Z0-9:-]+)/);
        if (openMatch) {
          const tag = openMatch[1].toLowerCase();
          const classMatch = tok.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
          const classVal = classMatch ? (classMatch[1] ?? classMatch[2] ?? '') : '';
          if (tag === 'p' && pSkipStack.length === 0 && !/\bparagraph-spacer\b/i.test(classVal) && !SKIP_CLASS_RE.test(classVal)) {
            inEligibleP = true;
            pOpenTag = tok;
            pBuf = '';
            continue;
          }
          if (SKIP_TAGS.has(tag) || SKIP_CLASS_RE.test(classVal)) {
            pSkipStack.push(tag);
          } else if (pSkipStack.length > 0 && pSkipStack[pSkipStack.length - 1] === tag) {
            pSkipStack.push(tag);
          }
        }
      }

      if (inEligibleP) pBuf += tok;
      else result += tok;
      continue;
    }

    if (inEligibleP) pBuf += tok;
    else result += tok;
  }

  if (inEligibleP) {
    result += `${pOpenTag}${enhanceParagraphMarkup(pBuf)}`;
  }

  return result;
}
