/**
 * Kerning - Zero-Dependency English Soft-Hyphenator
 *
 * Windows Chromium ignores CSS `hyphens: auto` because it lacks built-in
 * English hyphenation dictionaries. This module inserts Unicode soft hyphens
 * (\u00AD) at phonetically and orthographically sound syllable boundaries inside
 * body prose `<p>` elements while leaving blockquotes, code, inset text,
 * headings, copyright blocks, and ALL-CAPS acronyms untouched.
 */

const SOFT_HYPHEN = '\u00AD';
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

const INSEPARABLE_CLUSTERS = new Set([
  'ch', 'sh', 'th', 'ph', 'wh', 'ck', 'gh', 'ng', 'qu', 'dg',
  'bl', 'br', 'cl', 'cr', 'dr', 'fl', 'fr', 'gl', 'gr', 'pl', 'pr',
  'sc', 'sk', 'sl', 'sm', 'sn', 'sp', 'st', 'sw', 'tr', 'tw', 'wr',
  'scr', 'shr', 'spl', 'spr', 'str', 'thr', 'sch', 'chr', 'phr', 'thr'
]);

const PREFIXES = [
  'counter', 'electro', 'pseudo', 'intro', 'macro', 'micro', 'multi',
  'super', 'trans', 'ultra', 'under', 'hyper', 'inter', 'anti', 'auto',
  'over', 'post', 'semi', 'non', 'pre', 'sub', 'tele', 'dis', 'mis',
  'out', 'un', 're', 'de', 'en', 'em', 'in', 'im'
];

const SUFFIXES = [
  'ization', 'isation', 'ational', 'fulness', 'lessness', 'ousness',
  'ibility', 'ability', 'ography', 'ology', 'metry', 'sphere', 'scope',
  'atious', 'itious', 'ative', 'itive', 'ement', 'iness',
  'ation', 'ition', 'ution', 'sion', 'tion', 'ment', 'ness', 'less',
  'able', 'ible', 'ical', 'ious', 'eous', 'uous', 'ally', 'fully',
  'ingly', 'ward', 'wise', 'ship', 'hood', 'like', 'some', 'ence',
  'ance', 'ant', 'ent', 'ing', 'est', 'ism', 'ist', 'ity', 'ize',
  'ise', 'ous', 'ive', 'ary', 'ory', 'ful'
];

// Curated hyphenation map for frequent / tricky English book words.
// Values store lowercase letters separated by '-' at allowed split points.
const EXCEPTION_MAP: Record<string, string> = {
  // Words that must NOT split awkwardly
  through: 'through',
  thought: 'thought',
  thoughts: 'thoughts',
  though: 'though',
  although: 'al-though',
  against: 'against',
  enough: 'enough',
  brougham: 'brougham',
  straight: 'straight',
  strength: 'strength',
  length: 'length',
  breathe: 'breathe',
  breathing: 'breath-ing',
  people: 'peo-ple',
  because: 'be-cause',
  between: 'be-tween',
  before: 'be-fore',
  behind: 'be-hind',
  around: 'around',
  should: 'should',
  would: 'would',
  could: 'could',
  friend: 'friend',
  friends: 'friends',
  change: 'change',
  changed: 'changed',
  changing: 'chang-ing',
  strange: 'strange',
  stranger: 'stran-ger',
  strangers: 'stran-gers',
  please: 'please',
  someone: 'some-one',
  something: 'some-thing',
  somewhere: 'some-where',
  everyone: 'ev-ery-one',
  everything: 'ev-ery-thing',
  everywhere: 'ev-ery-where',
  nothing: 'noth-ing',
  anything: 'any-thing',
  another: 'an-other',
  together: 'to-geth-er',
  without: 'with-out',
  within: 'with-in',
  instead: 'in-stead',
  towards: 'to-wards',
  already: 'al-ready',
  perhaps: 'per-haps',
  whether: 'wheth-er',
  neither: 'nei-ther',
  further: 'fur-ther',
  mother: 'moth-er',
  father: 'fa-ther',
  brother: 'broth-er',
  sister: 'sis-ter',
  daughter: 'daugh-ter',
  shoulder: 'shoul-der',
  shoulders: 'shoul-ders',
  window: 'win-dow',
  windows: 'win-dows',
  shadow: 'shad-ow',
  shadows: 'shad-ows',
  follow: 'fol-low',
  followed: 'fol-lowed',
  following: 'fol-low-ing',
  moment: 'mo-ment',
  moments: 'mo-ments',
  second: 'sec-ond',
  seconds: 'sec-onds',
  minute: 'min-ute',
  minutes: 'min-utes',
  silence: 'si-lence',
  silent: 'si-lent',
  silently: 'si-lent-ly',
  sudden: 'sud-den',
  suddenly: 'sud-den-ly',
  slowly: 'slow-ly',
  quickly: 'quick-ly',
  quietly: 'qui-et-ly',
  different: 'dif-fer-ent',
  difference: 'dif-fer-ence',
  important: 'im-por-tant',
  possible: 'pos-si-ble',
  possibly: 'pos-si-bly',
  impossible: 'im-pos-si-ble',
  probable: 'prob-a-ble',
  probably: 'prob-a-bly',
  actually: 'ac-tu-ally',
  certain: 'cer-tain',
  certainly: 'cer-tain-ly',
  remember: 're-mem-ber',
  remembered: 're-mem-bered',
  question: 'ques-tion',
  questions: 'ques-tions',
  answer: 'an-swer',
  answered: 'an-swered',
  understand: 'un-der-stand',
  understanding: 'un-der-stand-ing',
  continue: 'con-tin-ue',
  continued: 'con-tin-ued',
  continuing: 'con-tin-u-ing',
  appear: 'ap-pear',
  appeared: 'ap-peared',
  disappear: 'dis-ap-pear',
  disappeared: 'dis-ap-peared',
  whisper: 'whis-per',
  whispered: 'whis-pered',
  whispering: 'whis-per-ing',
  morning: 'morn-ing',
  evening: 'eve-ning',
  tonight: 'to-night',
  tomorrow: 'to-mor-row',
  yesterday: 'yes-ter-day',
  government: 'gov-ern-ment',
  intelligence: 'in-tel-li-gence',
  intelligent: 'in-tel-li-gent',
  monitoring: 'mon-i-tor-ing',
  monitored: 'mon-i-tored',
  dominated: 'dom-i-nated',
  dominating: 'dom-i-nat-ing',
  punishment: 'pun-ish-ment',
  information: 'in-for-ma-tion',
  communication: 'com-mu-ni-ca-tion',
  communications: 'com-mu-ni-ca-tions',
  transmission: 'trans-mis-sion',
  transmissions: 'trans-mis-sions',
  consciousness: 'con-scious-ness',
  surveillance: 'sur-veil-lance',
  atmosphere: 'at-mos-phere',
  atmospheric: 'at-mos-pher-ic',
  temperature: 'tem-per-a-ture',
  immediately: 'im-me-di-ate-ly',
  unfortunately: 'un-for-tu-nate-ly',
  approximately: 'ap-prox-i-mate-ly',
  extraordinary: 'ex-traor-di-nary',
  civilization: 'civ-i-li-za-tion',
  civilizations: 'civ-i-li-za-tions',
  infrastructure: 'in-fra-struc-ture',
  electromagnetic: 'elec-tro-mag-net-ic',
  chronological: 'chron-o-log-i-cal',
  authorization: 'au-tho-ri-za-tion',
  reconnaissance: 're-con-nais-sance',
  observation: 'ob-ser-va-tion',
  observations: 'ob-ser-va-tions',
  assessment: 'as-sess-ment',
  deployment: 'de-ploy-ment',
  residential: 'res-i-den-tial',
  destruction: 'de-struc-tion',
  evacuation: 'evac-u-a-tion',
  perimeter: 'pe-rim-e-ter',
  trajectory: 'tra-jec-tory',
  velocity: 've-loc-i-ty',
  protocol: 'pro-to-col',
  protocols: 'pro-to-cols',
  secondary: 'sec-ond-ary',
  frequency: 'fre-quen-cy',
  frequencies: 'fre-quen-cies',
  artificial: 'ar-ti-fi-cial',
  mechanical: 'me-chan-i-cal',
  electronic: 'elec-tron-ic',
  electronics: 'elec-tron-ics',
  biological: 'bi-o-log-i-cal',
  psychological: 'psy-cho-log-i-cal',
  technological: 'tech-no-log-i-cal',
  technology: 'tech-nol-o-gy',
  international: 'in-ter-na-tion-al',
  environmental: 'en-vi-ron-men-tal',
  environment: 'en-vi-ron-ment',
  neighborhood: 'neigh-bor-hood',
  relationship: 're-la-tion-ship',
  relationships: 're-la-tion-ships',
  responsibility: 're-spon-si-bil-i-ty',
  automatically: 'au-to-mat-i-cal-ly',
  simultaneously: 'si-mul-ta-ne-ous-ly',
  characteristic: 'char-ac-ter-is-tic',
  characteristics: 'char-ac-ter-is-tics',
  designation: 'des-ig-na-tion',
  coordinator: 'co-or-di-na-tor',
  planetary: 'plan-e-tary',
  galactic: 'ga-lac-tic',
  gravity: 'grav-i-ty',
  gravitational: 'grav-i-ta-tion-al',
  signature: 'sig-na-ture',
  signatures: 'sig-na-tures',
  interference: 'in-ter-fer-ence',
  navigation: 'nav-i-ga-tion',
  propulsion: 'pro-pul-sion',
  calibration: 'cal-i-bra-tion',
  calibrated: 'cal-i-brat-ed',
  interference_pattern: 'in-ter-fer-ence',
  resilience: 're-sil-ience',
  population: 'pop-u-la-tion',
  military: 'mil-i-tary',
  authority: 'au-thor-i-ty',
  authorities: 'au-thor-i-ties',
  everything_else: 'ev-ery-thing',
  hospital: 'hos-pi-tal',
  building: 'build-ing',
  buildings: 'build-ings',
  attention: 'at-ten-tion',
  condition: 'con-di-tion',
  conditions: 'con-di-tions',
  direction: 'di-rec-tion',
  directions: 'di-rec-tions',
  expression: 'ex-pres-sion',
  impression: 'im-pres-sion',
  confusion: 'con-fu-sion',
  decision: 'de-ci-sion',
  decisions: 'de-ci-sions',
  distance: 'dis-tance',
  distances: 'dis-tances',
  presence: 'pres-ence',
  existence: 'ex-is-tence',
  experience: 'ex-pe-ri-ence',
  experienced: 'ex-pe-ri-enced',
  movement: 'move-ment',
  movements: 'move-ments',
  statement: 'state-ment',
  instrument: 'in-stru-ment',
  instruments: 'in-stru-ments',
  experiment: 'ex-per-i-ment',
  department: 'de-part-ment',
  comfortable: 'com-fort-able',
  uncomfortable: 'un-com-fort-able',
  significant: 'sig-nif-i-cant',
  significantly: 'sig-nif-i-cant-ly',
  particular: 'par-tic-u-lar',
  particularly: 'par-tic-u-lar-ly',
  especially: 'es-pe-cial-ly',
  eventually: 'even-tu-ally',
  originally: 'orig-i-nal-ly',
  completely: 'com-plete-ly',
  obviously: 'ob-vi-ous-ly',
  carefully: 'care-ful-ly',
  desperately: 'des-per-ate-ly',
  reluctantly: 're-luc-tant-ly',
  unexpectedly: 'un-ex-pect-ed-ly',
  everything2: 'ev-ery-thing'
};

function isVowel(ch: string): boolean {
  return VOWELS.has(ch.toLowerCase());
}

function applyExceptionBreaks(originalWord: string, patterned: string): string {
  if (!patterned.includes('-')) return originalWord;
  const parts = patterned.split('-');
  let offset = 0;
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const segLen = parts[i].length;
    out.push(originalWord.slice(offset, offset + segLen));
    offset += segLen;
  }
  return out.join(SOFT_HYPHEN);
}

function heuristicBreakIndices(lower: string): number[] {
  const n = lower.length;
  const rawBreaks = new Set<number>();

  // 1. Prefix boundaries (must leave >= 3 chars left and >= 3 chars right)
  for (const pre of PREFIXES) {
    if (lower.startsWith(pre) && pre.length >= 3 && n - pre.length >= 3) {
      // Avoid breaking inside vowel hiatus like "re-act" unless stem clearly starts with consonant or distinct morpheme
      const nextCh = lower[pre.length];
      if (!isVowel(pre[pre.length - 1]) || !isVowel(nextCh)) {
        rawBreaks.add(pre.length);
      }
    }
  }

  // 2. Suffix boundaries (must leave >= 3 chars left and >= 3 chars right)
  for (const suf of SUFFIXES) {
    if (lower.endsWith(suf) && suf.length >= 3 && n - suf.length >= 3) {
      const idx = n - suf.length;
      // Avoid slicing 'tion' -> keep 't' if preceding char is consonant except 'c'/'p'/'s'/'n'/'r' (handled well)
      if ((suf === 'tion' || suf === 'sion') && !isVowel(lower[idx - 1]) && lower[idx - 1] !== 'n' && lower[idx - 1] !== 'r' && lower[idx - 1] !== 's') {
        rawBreaks.add(idx);
      } else {
        rawBreaks.add(idx);
      }
      // Also allow splitting long suffixes like -a-tion, -i-ty
      if (suf === 'ation' && idx >= 3 && isVowel(lower[idx - 1]) === false) {
        // e.g. cre-a-tion or infor-ma-tion -> keep split before -tion too
        if (n - 4 >= 3) rawBreaks.add(n - 4);
      }
    }
  }

  // 3. Scan interior consonant clusters between vowels: V C+ V
  let i = 0;
  while (i < n) {
    while (i < n && !isVowel(lower[i])) i++;
    while (i < n && isVowel(lower[i])) i++;
    const cStart = i;
    while (i < n && !isVowel(lower[i])) i++;
    const cEnd = i;
    const cLen = cEnd - cStart;

    // Only split if there is a vowel before AND a vowel after (not silent trailing -e / -ed / -es)
    const hasFollowingVowel = cEnd < n;
    if (!hasFollowingVowel || cStart === 0) continue;

    // Guard silent final -e / -ed / -es when no earlier interior break needed near end
    const remainder = lower.slice(cEnd);
    const isSilentEnding =
      remainder === 'e' ||
      remainder === 'ed' ||
      remainder === 'es';
    if (isSilentEnding && cLen <= 1) continue;
    // Word ending in Consonant + le (ta-ble, ap-ple, sim-ple): break before Consonant
    if ((remainder === 'e' || remainder === 'es') && cLen >= 2 && lower[cEnd - 1] === 'l') {
      const preL = cEnd - 2;
      if (preL >= 3 && n - preL >= 3) {
        if (lower[preL - 1] === lower[preL]) {
          // Double consonant before le: ap-ple, bub-ble -> split between doubles
          rawBreaks.add(preL);
        } else {
          rawBreaks.add(preL);
        }
      }
      continue;
    }

    if (cLen === 2) {
      const pair = lower.slice(cStart, cEnd);
      if (pair[0] === pair[1]) {
        // Double consonant: split between them (run-ning, let-ter)
        rawBreaks.add(cStart + 1);
      } else if (!INSEPARABLE_CLUSTERS.has(pair)) {
        // Two separable consonants (VC-CV)
        rawBreaks.add(cStart + 1);
      } else {
        // Inseparable onset (V-CCV, e.g. fa-ther, re-ply) if left >= 3
        if (cStart >= 3 && n - cStart >= 3) {
          rawBreaks.add(cStart);
        }
      }
    } else if (cLen >= 3) {
      // Three or more consonants: try keeping last 2 or 3 as onset if inseparable, else split after first
      const last3 = lower.slice(cEnd - 3, cEnd);
      const last2 = lower.slice(cEnd - 2, cEnd);
      if (cLen >= 4 && INSEPARABLE_CLUSTERS.has(last3)) {
        rawBreaks.add(cEnd - 3);
      } else if (INSEPARABLE_CLUSTERS.has(last2)) {
        rawBreaks.add(cEnd - 2);
      } else {
        rawBreaks.add(cStart + 1);
      }
    }
  }

  // Filter indices to enforce leftMin >= 3, rightMin >= 3, and min chunk size >= 2
  const sorted = Array.from(rawBreaks)
    .filter(idx => idx >= 3 && (n - idx) >= 3)
    .sort((a, b) => a - b);

  const filtered: number[] = [];
  let last = 0;
  for (const idx of sorted) {
    if (idx - last >= 2) {
      filtered.push(idx);
      last = idx;
    }
  }
  return filtered;
}

/**
 * Hyphenates a single English word token by inserting Unicode soft hyphens (\u00AD).
 * Returns the original word unchanged if it is short, ALL-CAPS, contains digits/hyphens,
 * or looks like an identifier/URL.
 */
export function hyphenateWord(word: string): string {
  if (!word || word.length < 6) return word;
  if (word.includes(SOFT_HYPHEN) || word.includes('-') || word.includes('\u2013') || word.includes('\u2014')) {
    return word;
  }
  if (/https?:\/\/|www\.|@/i.test(word)) return word;
  if (/\d/.test(word)) return word;

  // Preserve leading/trailing punctuation
  const match = word.match(/^([^A-Za-z]*)([A-Za-z]+)([^A-Za-z]*)$/);
  if (!match) return word;

  const [, leading, core, trailing] = match;
  if (core.length < 6) return word;

  // Skip ALL-CAPS acronyms/labels (ARBITER, QUANTUM)
  if (core === core.toUpperCase()) return word;

  // Skip camelCase / mixed-internal caps (iPhone, McDonald stays? Check interior uppercases after char 0)
  if (/[a-z][A-Z]/.test(core)) return word;

  const lower = core.toLowerCase();
  const mapped = EXCEPTION_MAP[lower];
  if (mapped !== undefined) {
    const applied = applyExceptionBreaks(core, mapped);
    return `${leading}${applied}${trailing}`;
  }

  const indices = heuristicBreakIndices(lower);
  if (indices.length === 0) return word;

  let result = '';
  let prev = 0;
  for (const idx of indices) {
    result += core.slice(prev, idx) + SOFT_HYPHEN;
    prev = idx;
  }
  result += core.slice(prev);
  return `${leading}${result}${trailing}`;
}

const SKIP_TAGS = new Set([
  'blockquote', 'pre', 'code', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'script', 'style', 'svg', 'table', 'th', 'td'
]);

const SKIP_CLASS_RE = /\b(?:inset-text|toc-container|toc-list|toc-entry|section-copyright|title-page-container|part-banner-container|chapter-title|chapter-subtitle|no-hyphen|section-dedication)\b/i;

/**
 * Inserts soft hyphens (\u00AD) into eligible English prose text nodes of an HTML string.
 * Skips blockquotes, code/pre, inset spans, headings, copyright blocks, title pages, and TOCs.
 */
export function hyphenateHtml(html: string): string {
  if (!html) return html;

  const tokens = html.split(/(<[^>]+>)/g);
  const skipStack: string[] = [];
  let output = '';

  for (const tok of tokens) {
    if (!tok) continue;

    if (tok.startsWith('<') && tok.endsWith('>')) {
      output += tok;

      const isSelfClosing = tok.endsWith('/>') || /^<(?:br|hr|img|meta|link|input)\b/i.test(tok);
      const closeMatch = tok.match(/^<\/([a-zA-Z0-9:-]+)/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        // Pop matching skipped tag if present at top or near top of stack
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
            // Nested same tag inside an already-skipped container (e.g. <div> inside <div class="inset-text">)
            skipStack.push(tag);
          }
        }
      }
      continue;
    }

    // Text segment
    if (skipStack.length > 0) {
      output += tok;
      continue;
    }

    // Split on HTML entities & whitespace/punctuation, keeping only plain alphabetic words >= 6 chars
    const hyphenated = tok.replace(/(&[a-zA-Z0-9#]+;)|([A-Za-z]{6,})/g, (full, entity, alphaWord) => {
      if (entity) return entity;
      return hyphenateWord(alphaWord);
    });
    output += hyphenated;
  }

  return output;
}
