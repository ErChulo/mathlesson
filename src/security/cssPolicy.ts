// What a style value may do, shared by the SVG and lesson sanitizers (audit N1).

/** CSS that can reach outside the document: @import, escapes, or a non-fragment url()/image(). */
export function cssLoadsResources(css: string): boolean {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return /@import|\\|image-set\s*\(|\bimage\s*\(|url\(\s*(?!["']?#)/i.test(text);
}

/**
 * Properties that place a box relative to the viewport or above other content (audit
 * review item N1). An outer <svg style="position:fixed;inset:0;z-index:…"> would cover
 * the whole app. SVG drawing never needs them: inside SVG, CSS position does not apply.
 */
const POSITIONING_PROPERTY = /^(?:position|inset(?:-[a-z]+)*|top|right|bottom|left|z-index)$/;

/**
 * Split a style attribute into declarations: on ';' outside quotes and parentheses.
 * Comments, line breaks (withoutPositioning) and backslash escapes (cssLoadsResources)
 * never reach here.
 */
function splitDeclarations(css: string): string[] {
  const declarations: string[] = [];
  let current = '';
  let quote = '';
  let depth = 0;
  for (let i = 0; i < css.length; i += 1) {
    const char = css[i];
    if (quote) {
      current += char;
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === ';' && depth === 0) {
      declarations.push(current);
      current = '';
    } else {
      if (char === '(') depth += 1;
      if (char === ')' && depth > 0) depth -= 1;
      current += char;
    }
  }
  declarations.push(current);
  return declarations.map((declaration) => declaration.trim()).filter(Boolean);
}

/**
 * Fail-closed check after the split (PR #24 review B1). The split is not a full CSS
 * tokenizer: a bad-url token ends at ')' and a newline ends a string, so a browser can
 * see a declaration the split hid inside "quotes". Any positioning name followed by ':'
 * anywhere in the kept text, quotes included, means the attribute is dropped.
 */
const POSITIONING_ANYWHERE = /(?:^|[^\w-])(?:position|inset(?:-[a-z]+)*|top|right|bottom|left|z-index)\s*:/i;

/** Newlines and form feeds end CSS strings early; a style that contains one is dropped. */
const CSS_LINE_BREAK = /[\n\r\f]/;

/**
 * The style text without positioning declarations: null when nothing was removed,
 * '' when the whole attribute must go.
 */
export function withoutPositioning(css: string): string | null {
  // A comment can split a property name from its ':' where the split cannot see it
  // (inside a fake quote, PR #24 review round 2). Lesson SVG needs no comments in style.
  if (css.includes('/*')) return '';
  if (CSS_LINE_BREAK.test(css)) return '';
  const declarations = splitDeclarations(css);
  const kept = declarations.filter((declaration) => !POSITIONING_PROPERTY.test(declaration.split(':', 1)[0].trim().toLowerCase()));
  const text = kept.join(';');
  if (POSITIONING_ANYWHERE.test(text)) return '';
  return kept.length === declarations.length ? null : text;
}
