// Coloring for the source editor: HTML with LaTeX for a section, script-like code for its blocks.

export type Language = 'html' | 'code';
export type Token = { kind: string; text: string };

const RULES: Record<Language, RegExp> = {
  // Names and strings only occur inside a tag, so prose may hold quotes and equals signs.
  html: /(?<comment><!--[\s\S]*?(?:-->|$))|(?<tag><\/?[A-Za-z][\w:-]*|\/?>)|(?<math>\$\$[\s\S]*?\$\$|\$[^$\n<]+\$|\\[A-Za-z]+|\\[()[\]])/g,
  code: /(?<comment>\/\*[\s\S]*?(?:\*\/|$)|\/\/.*|<!--[\s\S]*?(?:-->|$))|(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|(?<keyword>\b(?:const|let|var|function|return|if|else|for|while|new|true|false|null|undefined)\b)|(?<number>\b\d+(?:\.\d+)?\b)|(?<tag><\/?[A-Za-z][\w:-]*|\/>)/g,
};

/** Inside a tag, after its name: attributes up to the closing bracket. */
const ATTRIBUTE = /(?<string>"[^"]*"|'[^']*')|(?<name>[^\s"'=<>/]+)|(?<tag>\/?>)/y;

function scan(source: string, language: Language): Token[] {
  const tokens: Token[] = [];
  const rules = new RegExp(RULES[language]);
  let done = 0;
  const plain = (to: number) => {
    if (to > done) tokens.push({ kind: '', text: source.slice(done, to) });
    done = to;
  };
  const push = (match: RegExpExecArray) => {
    const [kind, text] = Object.entries(match.groups!).find(([, found]) => found !== undefined)!;
    plain(match.index);
    tokens.push({ kind, text: text! });
    done = match.index + match[0].length;
  };
  for (let match = rules.exec(source); match; match = rules.exec(source)) {
    push(match);
    if (language !== 'html' || match.groups?.tag === undefined || !match[0].startsWith('<')) continue;
    const attribute = new RegExp(ATTRIBUTE);
    let at = done;
    while (at < source.length && source[at] !== '<') {
      attribute.lastIndex = at;
      const found = attribute.exec(source);
      if (!found) {
        at += 1;
        continue;
      }
      push(found);
      at = done;
      if (found.groups?.tag !== undefined) break;
    }
    rules.lastIndex = done;
  }
  plain(source.length);
  return tokens;
}

/** The colored tokens of each line. */
export function highlight(source: string, language: Language): Token[][] {
  const lines: Token[][] = [[]];
  for (const { kind, text } of scan(source, language)) {
    text.split('\n').forEach((part, index) => {
      if (index) lines.push([]);
      if (part) lines[lines.length - 1]!.push({ kind, text: part });
    });
  }
  return lines;
}

const OPEN = '([{';
const CLOSE = ')]}';

/** The positions of the bracket beside the cursor and its partner, in order. */
export function matchingBracket(source: string, cursor: number): [number, number] | null {
  const at = [cursor - 1, cursor].find((index) => `${OPEN}${CLOSE}`.includes(source[index] || ' '));
  if (at === undefined) return null;
  const kind = OPEN.indexOf(source[at]!) >= 0 ? OPEN.indexOf(source[at]!) : CLOSE.indexOf(source[at]!);
  const step = source[at] === OPEN[kind] ? 1 : -1;
  for (let index = at, depth = 0; index >= 0 && index < source.length; index += step) {
    if (source[index] === OPEN[kind]) depth += 1;
    else if (source[index] === CLOSE[kind]) depth -= 1;
    if (depth === 0) return step === 1 ? [at, index] : [index, at];
  }
  return null;
}
