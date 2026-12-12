/**
 * The sanitizer for lesson section HTML. Lesson HTML is untrusted (imports, gate M7), and it is
 * injected into the app document, so on top of DOMPurify: no styles or controls of its own, no
 * id/name (DOM clobbering), no resource that leaves the machine, no positioning styles.
 */
import createDOMPurify from 'dompurify';
import { cssLoadsResources, withoutPositioning } from './cssPolicy';

const FORBIDDEN_TAGS = [
  'style', 'link', 'meta', 'base', 'form', 'input', 'button', 'textarea', 'select', 'option', 'dialog', 'template',
  'iframe', 'object', 'embed', 'math-field', 'foreignObject', 'animate', 'animateColor', 'animateMotion', 'animateTransform', 'set',
];
const FORBIDDEN_ATTRIBUTES = ['id', 'name', 'for', 'srcset', 'srcdoc', 'autoplay', 'autofocus', 'tabindex', 'accesskey', 'popover'];
const RESOURCE_ATTRIBUTES = new Set(['src', 'poster', 'background']);
const PLACEHOLDER_ORIGIN = 'https://lesson.invalid';

/** A URL as the browser resolves it must stay relative, or be inline data. */
function isLocalResource(value: string): boolean {
  try {
    const url = new URL(value, `${PLACEHOLDER_ORIGIN}/`);
    return url.protocol === 'data:' || url.origin === PLACEHOLDER_ORIGIN && url.protocol === 'https:';
  } catch {
    return false;
  }
}

// A private instance: these hooks must not reach the SVG and Mermaid sanitizers.
const purifier = createDOMPurify(window);

purifier.addHook('uponSanitizeAttribute', (node, data) => {
  const element = node.nodeName.toLowerCase();
  const name = data.attrName.toLowerCase();
  const value = data.attrValue.trim();
  const followedOnClick = element === 'a';

  if (RESOURCE_ATTRIBUTES.has(name) && !isLocalResource(value)) data.keepAttr = false;
  if ((name === 'href' || name === 'xlink:href') && !followedOnClick && !value.startsWith('#')) data.keepAttr = false;
  if (name !== 'class' && name !== 'alt' && name !== 'title' && !name.startsWith('data-') && !name.startsWith('aria-')) {
    if (/url\(|@import/i.test(value) && cssLoadsResources(value)) data.keepAttr = false;
  }
  if (name === 'style') {
    const kept = withoutPositioning(value);
    if (kept === '' || cssLoadsResources(value)) data.keepAttr = false;
    else if (kept !== null) data.attrValue = kept;
  }
});

purifier.addHook('afterSanitizeAttributes', (node) => {
  if (node.nodeName.toLowerCase() === 'a' && /^https?:/i.test(node.getAttribute('href') ?? '')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

/** Returns nodes, not markup, so nothing is parsed again after sanitizing. */
export function sanitizeLessonHtml(html: string): DocumentFragment {
  return purifier.sanitize(html, {
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    FORBID_TAGS: FORBIDDEN_TAGS,
    FORBID_ATTR: FORBIDDEN_ATTRIBUTES,
    FORCE_BODY: true,
    RETURN_DOM_FRAGMENT: true,
  }) as DocumentFragment;
}
