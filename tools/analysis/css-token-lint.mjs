// Design-token lint (gate G5, ADR-0016). Run by verify-safety-policy.mjs, so it is part of
// `npm run check`.
//
// - src/styles/tokens.css is the only place for design values. Every --color-* token is a
//   plain hex value (#rrggbb or #rrggbbaa): Mermaid and Plotly parse getComputedStyle output,
//   so color-mix(), oklch() and the like are refused. The dark and light blocks must define
//   the same --color-* and --shadow-* names.
// - Every other src/**/*.css file is component CSS. It may not contain a color literal (hex,
//   color functions, named colors), and its spacing, type, radius, shadow, motion and z-index
//   properties may hold only var(--…) references and the keywords below.

export const TOKENS_FILE = 'src/styles/tokens.css';

const HEX = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\s*\(/i;
const HEX_LITERAL = /#[0-9a-f]{3,8}\b/i;

// CSS named colors (CSS Color 4), minus the keywords that are allowed.
const NAMED_COLORS = new Set(
  (
    'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood ' +
    'cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray ' +
    'darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen ' +
    'darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue ' +
    'firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew ' +
    'hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
    'lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray ' +
    'lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue ' +
    'mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred ' +
    'midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid ' +
    'palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
    'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue ' +
    'slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white ' +
    'whitesmoke yellow yellowgreen'
  ).split(' '),
);

// Properties that belong to a token category: spacing, type, radius, shadow, motion, stacking.
const TOKEN_PROPERTY =
  /^(?:margin|padding|gap|row-gap|column-gap|inset|top|right|bottom|left|font|font-size|font-weight|font-family|line-height|letter-spacing|border-radius|box-shadow|transition|animation|z-index)(?:-[a-z-]+)?$/;

/** Removes comments, keeping line numbers. */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

/**
 * A small brace-aware walk: yields { selector, property, value, line } for every declaration.
 * `selector` is the chain of enclosing preludes (at-rules included), joined with " > ".
 */
export function declarations(text) {
  const source = stripComments(text);
  const result = [];
  const stack = [];
  let buffer = '';
  let bufferStart = 0;
  let line = 1;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === '\n') line += 1;
    if (!buffer.trim()) bufferStart = line;

    if (char === '{') {
      stack.push(buffer.trim().replace(/\s+/g, ' '));
      buffer = '';
    } else if (char === '}' || char === ';') {
      const text = buffer.trim();
      const colon = text.indexOf(':');
      if (colon > 0 && stack.length) {
        result.push({
          selector: stack.join(' > '),
          property: text.slice(0, colon).trim().toLowerCase(),
          value: text.slice(colon + 1).trim(),
          line: bufferStart,
        });
      }
      buffer = '';
      if (char === '}') stack.pop();
    } else {
      buffer += char;
    }
  }

  return result;
}

function withoutVars(value) {
  let previous;
  let current = value;
  do {
    previous = current;
    current = current.replace(/var\(\s*--[\w-]+\s*(?:,[^()]*)?\)/g, ' ');
  } while (current !== previous);
  return current;
}

function lintComponent(file, text, defined) {
  const problems = [];

  for (const [index, lineText] of text.split('\n').entries()) {
    for (const [, name] of lineText.matchAll(/var\(\s*(--[\w-]+)/g)) {
      if (defined && !defined.has(name)) problems.push(`${file}:${index + 1}: ${name} is not defined in ${TOKENS_FILE}.`);
    }
  }

  for (const { property, value, line } of declarations(text)) {
    const where = `${file}:${line}: ${property}`;
    if (property.startsWith('--')) {
      problems.push(`${where}: custom properties belong in ${TOKENS_FILE}.`);
      continue;
    }

    const plain = withoutVars(value).replace(/!important/gi, ' ');
    if (HEX_LITERAL.test(plain)) problems.push(`${where}: hex color literal. Use a --color-* token.`);
    if (COLOR_FUNCTION.test(plain)) problems.push(`${where}: color function. Use a --color-* token.`);
    const named = plain.toLowerCase().match(/[a-z]+/g)?.find((word) => NAMED_COLORS.has(word));
    if (named) problems.push(`${where}: named color "${named}". Use a --color-* token.`);

    if (!TOKEN_PROPERTY.test(property)) continue;
    if (property === 'font-family' && !/^\s*(?:inherit)?\s*$/.test(plain)) {
      problems.push(`${where}: literal font family. Use --font-family-*.`);
      continue;
    }
    const literal = plain.match(/(?<![\w-])-?(?:\d*\.)?\d+[a-z%]*/gi)?.find((number) => !/^-?0$/.test(number) && number !== '100%');
    if (literal) problems.push(`${where}: literal "${literal}". Use a token.`);
  }

  return problems;
}

function lintTokens(file, text) {
  const problems = [];
  const themes = { dark: new Set(), light: new Set() };

  for (const { selector, property, value, line } of declarations(text)) {
    if (!property.startsWith('--')) continue;
    if (property.startsWith('--color-') && !HEX.test(value)) {
      problems.push(`${file}:${line}: ${property}: "${value}" is not a plain hex color (#rrggbb or #rrggbbaa).`);
    }
    if (!/^--(?:color|shadow)-/.test(property) || selector.includes('@media')) continue;
    themes[selector.includes("data-theme='light'") || selector.includes('data-theme="light"') ? 'light' : 'dark'].add(property);
  }

  for (const name of themes.light) if (!themes.dark.has(name)) problems.push(`${file}: ${name} is defined for light but not for dark.`);
  for (const name of themes.dark) if (!themes.light.has(name)) problems.push(`${file}: ${name} is defined for dark but not for light.`);
  return problems;
}

/** @param {Array<[string, string]>} files [relative path, text] for every src/**\/*.css */
export function lintCssTokens(files) {
  const tokens = files.find(([file]) => file === TOKENS_FILE);
  const defined = tokens ? new Set(declarations(tokens[1]).map(({ property }) => property).filter((name) => name.startsWith('--'))) : undefined;
  return files.flatMap(([file, text]) => (file === TOKENS_FILE ? lintTokens(file, text) : lintComponent(file, text, defined)));
}
