// An answer in actuarial notation, compared as a symbol (gate A3, ADR-0040). A symbol is the four
// corners round a principal letter, an accent, and nothing else, so that `{}_{5}p_{x}` and
// `_5\mathrm{p}_{ x }` are one answer. No dependency, and answer text is never executed (ADR-0010).
//
// Two readers make the same model: the student's LaTeX, as MathLive reports it, and the `act-*`
// element the author's answer is stored as (the one the Insert bar writes). Anything either reader
// does not understand is nothing (null), and a symbol that is nothing is never right.

export type IanSymbol = {
  principal: string;
  accent: '' | 'due' | 'bar' | 'tilde' | 'ring';
  /** The library's outer prefix. A student cannot enter one yet, so an answer with one is never matched. */
  prefix: string;
  ul: string;
  ll: string;
  ur: string;
  lr: string;
};

const MAX_LENGTH = 500;

class Unreadable extends Error {}
const unreadable = (): never => {
  throw new Unreadable();
};

/** The shorthand tags and the letter each draws. `lx` is the script l; both spellings are one letter here. */
const SHORTHAND: Record<string, string> = {
  'act-ax': 'A',
  'act-annuity': 'a',
  'act-sx': 's',
  'act-ex': 'E',
  'act-px': 'p',
  'act-qx': 'q',
  'act-lx': 'l',
  'act-dx': 'd',
  'act-vx': 'V',
  'act-wx': 'W',
};
export const IAN_PRINCIPALS: Readonly<Record<string, string>> = SHORTHAND;

const ACCENTS: Record<string, IanSymbol['accent']> = { ddot: 'due', bar: 'bar', overline: 'bar', tilde: 'tilde', mathring: 'ring' };
const WORDS: Record<string, string> = { first: '1', second: '2', third: '3' };

/**
 * `\\name{inner}` for each name in `names`, written as `\\canonical{inner}`; the inner text is kept as it is.
 * The braces are matched, not guessed at, so a roof may hold a precedence mark. An empty or unclosed one is unreadable,
 * and so is one inside another (a status is under one roof).
 */
function renameCommand(text: string, names: string[], canonical: string): string {
  const pattern = new RegExp(`\\\\(?:${names.join('|')})(?![A-Za-z])\\s*\\{`);
  let result = '';
  let rest = text;
  for (let found = pattern.exec(rest); found; found = pattern.exec(rest)) {
    const open = found.index + found[0].length - 1;
    const end = closing(rest, open);
    const inner = rest.slice(open + 1, end);
    if (!inner.trim() || pattern.test(inner)) return unreadable();
    result += `${rest.slice(0, found.index)}\\${canonical}{${inner}}`;
    rest = rest.slice(end + 1);
  }
  return result + rest;
}

const ROOF = ['overgroup', 'widehat', 'overanglebracket', 'group', 'roof'];

/**
 * One spelling for what is written the same in notation: the angle, a mark over or under a status,
 * `\ell`, and spacing. Done before anything is read, on the whole text, so a corner and an element
 * attribute are normalised the same way.
 */
function normalise(text: string): string {
  const spelled = text
    .replace(/\\placeholder\s*\{[^{}]*\}/g, '')
    .replace(/\\(?:mathrm|textrm|text|mathit)\s*\{([^{}]*)\}/g, '$1')
    .replace(/\\(?:left|right|displaystyle)(?![A-Za-z])|\\[,;:! ]/g, ' ')
    .replace(/\\(?:vert|lvert|rvert|mid)(?![A-Za-z])/g, '|')
    .replace(/\\colon(?![A-Za-z])/g, ':')
    .replace(/\\ell(?![A-Za-z])|ℓ/g, 'l')
    .replace(/\\angl([nrk])(?![A-Za-z])/g, '\\angl{$1}')
    .replace(/\\actuarialangle(?![A-Za-z])/g, '\\angl')
    .replace(/\\overline\s*\{([^{}|]*)\|\s*\}/g, '\\angl{$1}')
    .replace(/\\(?:overset|stackrel|nthtop)\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '\\top{$1}{$2}')
    .replace(/\\(?:underset|nthbottom)\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '\\bot{$1}{$2}')
    .replace(/\\(first|second|third)(top|bottom)\s*\{([^{}]*)\}/g, (_match, word: string, side: string, status: string) => `\\${side === 'top' ? 'top' : 'bot'}{${WORDS[word]}}{${status}}`);
  return renameCommand(spelled, ROOF, 'roof').replace(/\s+/g, '');
}

/** The text of one corner. */
function corner(text: string): string {
  // Over a status, a bar is the joint-life bar (the angle, `\\overline{n|}`, is already written as \\angl).
  let result = renameCommand(normalise(text), ['overline', 'joint'], 'joint');
  while (result.startsWith('{') && closing(result, 0) === result.length - 1) result = result.slice(1, -1);
  return result;
}

/** The index of the brace that closes the one at `at`. */
function closing(text: string, at: number): number {
  let depth = 0;
  for (let i = at; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}' && (depth -= 1) === 0) return i;
  }
  return unreadable();
}

/** What follows a `_` or `^`: a braced group, a command, or one character. */
function argumentAt(text: string, at: number): [string, number] {
  const first = text[at];
  if (first === undefined) return unreadable();
  if (first === '{') {
    const end = closing(text, at);
    return [text.slice(at + 1, end), end + 1];
  }
  if (first === '\\') {
    const command = /^\\(?:[A-Za-z]+|.)/.exec(text.slice(at))![0];
    return [command, at + command.length];
  }
  if ('}^_'.includes(first)) return unreadable();
  return [first, at + 1];
}

type Corners = Partial<Record<'ll' | 'ul' | 'lr' | 'ur', string>>;

/** A run of `_` and `^`; each corner at most once, counting the runs before it (`seen`). */
function scriptsAt(text: string, from: number, into: Corners, lower: 'll' | 'lr', upper: 'ul' | 'ur', seen: Set<string>): number {
  let at = from;
  while (text[at] === '_' || text[at] === '^') {
    const place = text[at] === '_' ? lower : upper;
    if (seen.has(place)) return unreadable();
    seen.add(place);
    const [value, next] = argumentAt(text, at + 1);
    into[place] = corner(value);
    at = next;
  }
  return at;
}

function letterOf(text: string): string {
  return /^[A-Za-z]$/.test(text) ? text : unreadable();
}

function read(latex: string): IanSymbol {
  if (latex.length > MAX_LENGTH) return unreadable();
  const text = normalise(latex);
  if (!text) return unreadable();

  // What is before the letter: empty groups with scripts, `{}_{t}^{1}`, or the scripts alone.
  const before: Corners = {};
  const seenBefore = new Set<string>();
  let at = 0;
  for (;;) {
    const group = text.startsWith('{}', at);
    if (!group && text[at] !== '_' && text[at] !== '^') break;
    at = scriptsAt(text, group ? at + 2 : at, before, 'll', 'ul', seenBefore);
  }

  let principal: string;
  let accent: IanSymbol['accent'] = '';
  const accented = /^\\(ddot|bar|overline|tilde|mathring)\{/.exec(text.slice(at));
  if (accented) {
    const open = at + accented[0].length - 1;
    const end = closing(text, open);
    accent = ACCENTS[accented[1]];
    principal = letterOf(text.slice(open + 1, end));
    at = end + 1;
  } else if (text[at] === '(') {
    const end = text.indexOf(')', at);
    const letters = end < 0 ? '' : text.slice(at + 1, end);
    principal = /^[A-Za-z]{2}$/.test(letters) ? `(${letters})` : unreadable();
    at = end + 1;
  } else {
    principal = letterOf(text.slice(at, at + 1));
    at += 1;
  }

  const after: Corners = {};
  at = scriptsAt(text, at, after, 'lr', 'ur', new Set());
  if (at !== text.length) return unreadable();
  return { principal, accent, prefix: '', ul: before.ul ?? '', ll: before.ll ?? '', ur: after.ur ?? '', lr: after.lr ?? '' };
}

/** The student's LaTeX as a symbol, or null when it is not one. Never throws. */
export function parseIanTex(latex: string): IanSymbol | null {
  try {
    return read(latex);
  } catch {
    return null;
  }
}

const FLAG_ACCENTS: Array<[string, IanSymbol['accent']]> = [['due', 'due'], ['continuous', 'bar'], ['paidup', 'tilde'], ['ring', 'ring']];

/** The author's answer: one `act-*` element, as the Insert bar writes it. Null for anything else. */
export function ianFromMarkup(markup: string): IanSymbol | null {
  try {
    return fromMarkup(markup);
  } catch {
    return null;
  }
}

function fromMarkup(markup: string): IanSymbol | null {
  if (typeof DOMParser === 'undefined') return null;
  const body = new DOMParser().parseFromString(`<body>${markup}`, 'text/html').body;
  const element = body.firstElementChild;
  if (!element || body.children.length !== 1) return null;
  const get = (name: string) => element.getAttribute(name) ?? '';
  const tag = element.localName;

  let symbol: IanSymbol;
  if (tag in SHORTHAND) {
    const angle = get('n') ? `\\angl{${get('n')}}` : '';
    const accent = FLAG_ACCENTS.filter(([flag]) => element.hasAttribute(flag)).at(-1)?.[1] ?? '';
    symbol = {
      principal: SHORTHAND[tag],
      accent,
      prefix: corner(get('prefix')),
      ul: corner(get('top')),
      ll: corner(get('t') || get('m')),
      ur: corner(get('ur')),
      lr: corner([get('x'), angle].filter(Boolean).join(':')),
    };
  } else if (tag === 'act-symb') {
    const accent = get('accent');
    symbol = {
      principal: normalise(get('principal')),
      accent: accent === 'due' || accent === 'bar' || accent === 'tilde' || accent === 'ring' ? accent : '',
      prefix: corner(get('prefix')),
      ul: corner(get('ul')),
      ll: corner(get('ll')),
      ur: corner(get('ur')),
      lr: corner(get('lr')),
    };
  } else if (tag === 'act-twolet') {
    const accent = get('accent');
    symbol = { principal: `(${normalise(get('first'))}${normalise(get('second'))})`, accent: accent === 'due' || accent === 'bar' ? accent : '', prefix: '', ul: '', ll: '', ur: '', lr: '' };
  } else {
    return null;
  }
  return symbol.principal && symbol.principal !== '()' ? symbol : null;
}

export function sameSymbol(a: IanSymbol, b: IanSymbol): boolean {
  return a.principal === b.principal && a.accent === b.accent && a.prefix === b.prefix && a.ul === b.ul && a.ll === b.ll && a.ur === b.ur && a.lr === b.lr;
}

/**
 * Right when any form a field reports is the same symbol as any accepted answer. A math field reports
 * a lossy second form (ascii-math) that is no symbol; it is skipped, not held against the first.
 */
export function gradeIan(inputs: string[], accepted: string[]): boolean {
  const wanted = accepted.map(ianFromMarkup).filter((symbol): symbol is IanSymbol => symbol !== null);
  return inputs.some((input) => {
    const entered = parseIanTex(input);
    return entered !== null && wanted.some((symbol) => sameSymbol(entered, symbol));
  });
}
