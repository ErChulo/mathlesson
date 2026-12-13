// Cuts section HTML into its top-level blocks as slices of the source text, so editing one block
// leaves every other character as the author wrote it. It never re-serializes a DOM.

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
/** Start tags that end an open paragraph. */
const ENDS_PARAGRAPH = new Set([
  'address', 'article', 'aside', 'blockquote', 'div', 'dl', 'fieldset', 'figure', 'footer', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'header', 'hr', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul',
]);

// The three alternatives never match the same text. When they could, an unfinished tag took
// exponential time.
const TAG = /<(\/?)([A-Za-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/y;

/** `splitBlocks(content).join('')` is `content`. */
export function splitBlocks(content: string): string[] {
  const blocks: string[] = [];
  const open: string[] = [];
  let start = 0;
  let at = 0;

  const cut = (end: number) => {
    const block = content.slice(start, end);
    if (!block) return;
    // Space between blocks travels with the block before it.
    if (!block.trim() && blocks.length) blocks[blocks.length - 1] += block;
    else blocks.push(block);
    start = end;
  };
  const after = (needle: string, from: number) => {
    const found = content.indexOf(needle, from);
    return found < 0 ? content.length : found + needle.length;
  };

  while (at < content.length) {
    const less = content.indexOf('<', at);
    if (less < 0) break;
    TAG.lastIndex = less;
    const tag = TAG.exec(content);
    const declaration = !tag && /^<[!?]/.test(content.slice(less, less + 2));
    if (!tag && !declaration) {
      at = less + 1;
      continue;
    }
    // Text before a top-level tag or comment is a block of its own. Space alone goes to the block before.
    if (!open.length && tag?.[1] !== '/' && (blocks.length || content.slice(start, less).trim())) cut(less);

    if (declaration) {
      at = content.startsWith('<!--', less) ? after('-->', less + 4) : after('>', less);
    } else {
      const [whole, closing, rawName, rest] = tag!;
      const name = rawName.toLowerCase();
      at = less + whole.length;
      if (closing) {
        const match = open.lastIndexOf(name);
        if (match < 0) continue;
        open.length = match;
      } else {
        if (open[open.length - 1] === 'p' && ENDS_PARAGRAPH.has(name)) {
          open.pop();
          if (!open.length) cut(less);
        }
        const foreign = open.includes('svg') || open.includes('math') || name === 'svg' || name === 'math';
        if (RAW.has(name)) {
          const end = content.toLowerCase().indexOf(`</${name}`, at);
          at = end < 0 ? content.length : after('>', end);
        } else if (!VOID.has(name) && !(foreign && rest.trimEnd().endsWith('/'))) open.push(name);
      }
    }
    if (!open.length) cut(at);
  }
  cut(content.length);
  return blocks;
}
