import { testPaletteA } from '../test/palettes';
import { describe, expect, it } from 'vitest';
import type { RendererContext } from '../renderers/core/types';
import { createMermaidAdapter, createMermaidConfig } from '../renderers/mermaid/mermaidAdapter';
import { svgAdapter } from '../renderers/svg/svgAdapter';
import { sanitizeSvgMarkup } from './sanitizeSvg';
import { n1Payloads, s1Payloads } from './__fixtures__/svgPayloads';

const context: RendererContext = {
  lessonId: 'l',
  sectionId: 's',
  blockId: 'b',
  rendererId: 'svg',
  phase: 'app',
  theme: 'dark',
  reducedMotion: false,
  palette: testPaletteA,
  isMobile: false,
  isVisible: true,
  containerSize: { width: 240, height: 240 },
  reportDiagnostic: () => undefined,
  scheduleAfterVisible: (callback) => callback(),
};

function mountLessonSvg(markup: string): HTMLElement {
  const container = document.createElement('div');
  svgAdapter.mount({ source: { sourceId: 'payload', markup }, container, context });
  return container;
}

async function mountMermaidOutput(svg: string, bindFunctions?: (element: Element) => void): Promise<HTMLElement> {
  const adapter = createMermaidAdapter({ initialize: () => undefined, render: () => ({ svg, bindFunctions }) });
  const container = document.createElement('div');
  await adapter.mount({
    source: { sourceId: 'm', diagramId: 'm', source: 'flowchart LR\n A-->B', theme: 'dark' },
    container,
    context,
  });
  return container;
}

/** URL attributes as a browser would read them: control characters and spaces ignored. */
function scriptUrls(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('*'))
    .flatMap((element) => Array.from(element.attributes))
    .filter((attribute) => ['href', 'xlink:href', 'src', 'values', 'to', 'from'].includes(attribute.name))
    .map((attribute) => attribute.value.replace(/[\u0000- ]/g, '').toLowerCase())
    .filter((value) => value.includes('javascript:'));
}

describe('S1 payloads through the SVG adapter', () => {
  it('S1-1 removes foreignObject, iframe and srcdoc', () => {
    const container = mountLessonSvg(s1Payloads.foreignObjectIframe);

    expect(container.querySelector('foreignObject, iframe, [srcdoc]')).toBeNull();
    expect(container.innerHTML.toLowerCase()).not.toMatch(/<foreignobject|<iframe|srcdoc/);
  });

  it('S1-2 removes a javascript: URL with a tab inside the scheme', () => {
    expect(scriptUrls(mountLessonSvg(s1Payloads.tabInScheme))).toEqual([]);
  });

  it('S1-3 removes animation that rewrites href to a javascript: URL', () => {
    const container = mountLessonSvg(s1Payloads.animateHref);

    expect(container.querySelector('animate, set')).toBeNull();
    expect(scriptUrls(container)).toEqual([]);
  });

  it('S1-4 removes style elements', () => {
    expect(mountLessonSvg(s1Payloads.styleElement).querySelector('style')).toBeNull();
  });
});

/** The positioning test from the PR #24 review: matches anywhere, inside quotes too. */
const positioningAnywhere = /(?:^|[^\w-])(?:position|inset(?:-[a-z]+)*|top|right|bottom|left|z-index)\s*:/i;

describe('N1 positioning styles', () => {
  it.each(Object.entries(n1Payloads))('N1 corpus %s: no positioning text survives in the style attribute', (_name, payload) => {
    const style = mountLessonSvg(payload).querySelector('svg')?.getAttribute('style') ?? '';

    expect(style).not.toMatch(positioningAnywhere);
    expect(style).not.toMatch(/[\n\r\f]/);
    expect(style).not.toContain('/*');
  });

  it('strips position, inset, offsets and z-index from lesson SVG and keeps other declarations', () => {
    const svg = mountLessonSvg(n1Payloads.fixedOverlay).querySelector('svg');
    const style = svg?.getAttribute('style') ?? '';

    expect(style).not.toMatch(/position|inset|z-index|(^|;)\s*(top|right|bottom|left)\s*:/i);
    expect(style).toContain('background:red');
  });

  it('strips them in every case and spelling', () => {
    const svg = mountLessonSvg(
      '<svg viewBox="0 0 1 1" style="POSITION : Fixed; top:0;Left:0;inset-inline:0;z-index:9;fill:red;stroke:blue"><rect/></svg>',
    ).querySelector('svg');

    expect(svg).toHaveAttribute('style', 'fill:red;stroke:blue');
  });

  it('fails closed: drops the whole style when it contains a comment', () => {
    const svg = mountLessonSvg('<svg viewBox="0 0 1 1" style="fill:red;/*x*/stroke:blue"><rect/></svg>').querySelector('svg');

    expect(svg).not.toHaveAttribute('style');
  });

  it('fails closed: drops the whole style when positioning text survives the split, even inside quotes', () => {
    const quoted = mountLessonSvg('<svg viewBox="0 0 1 1" style="fill:red;font-family:\'a;position:fixed\'"><rect/></svg>');

    expect(quoted.querySelector('svg')).not.toHaveAttribute('style');
  });

  it('fails closed: drops the whole style when it contains a newline, carriage return or form feed', () => {
    // Through sanitizeSvgMarkup directly (the Mermaid path): the SVG adapter's XML parse
    // already rejects a form feed, and turns a literal newline into a space.
    for (const breakChar of ['\n', '\r', '\f']) {
      const host = document.createElement('div');
      host.innerHTML = sanitizeSvgMarkup(`<svg viewBox="0 0 1 1" style="fill:red;stroke:${breakChar}blue"><rect/></svg>`);

      expect(host.querySelector('svg'), JSON.stringify(breakChar)).not.toHaveAttribute('style');
    }
  });

  it('strips them from Mermaid output too', async () => {
    const container = await mountMermaidOutput('<svg id="m" style="position:absolute;top:0;max-width:100px"><rect/></svg>');

    expect(container.querySelector('svg')?.getAttribute('style')).toBe('max-width:100px');
  });

  it('removes the attribute when only positioning was set, and leaves other styles untouched', () => {
    const only = mountLessonSvg('<svg viewBox="0 0 1 1" style="position:fixed;z-index:1"><rect style="fill:red; stroke:blue"/></svg>');

    expect(only.querySelector('svg')).not.toHaveAttribute('style');
    expect(only.querySelector('rect')).toHaveAttribute('style', 'fill:red; stroke:blue');
  });
});

describe('lesson SVG resource and reference policy', () => {
  it('drops remote resource loads and keeps local references', () => {
    const container = mountLessonSvg(
      '<svg viewBox="0 0 10 10"><defs><rect id="r" width="2" height="2"/></defs><use href="#r"/><use href="https://example.test/x.svg#a"/><image href="https://example.test/p.png"/><image href="data:image/png;base64,AAAA"/><rect fill="url(https://example.test/f)" style="background:url(//example.test/b)" width="1" height="1"/><rect fill="url(#r)" width="1" height="1"/></svg>',
    );

    expect(container.innerHTML).not.toContain('example.test');
    expect(container.querySelector('use[href="#r"]')).not.toBeNull();
    expect(container.querySelector('image[href^="data:image/png"]')).not.toBeNull();
    expect(container.querySelector('rect[fill="url(#r)"]')).not.toBeNull();
  });

  it('keeps backslashes in non-CSS attributes', () => {
    const container = mountLessonSvg('<svg viewBox="0 0 1 1" aria-label="the \\alpha angle"><rect/></svg>');

    expect(container.querySelector('svg')).toHaveAttribute('aria-label', 'the \\alpha angle');
  });

  it('keeps benign shapes, text, links, viewBox and accessible name', () => {
    const container = document.createElement('div');
    svgAdapter.mount({
      source: {
        sourceId: 'benign',
        title: 'Unit square',
        markup:
          '<svg viewBox="0 0 10 10"><title>t</title><path d="M0 0L10 10" stroke="red"/><text x="1" y="2">hi</text><a href="https://example.org/"><circle cx="5" cy="5" r="4"/></a></svg>',
      },
      container,
      context,
    });

    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('viewBox', '0 0 10 10');
    expect(svg).toHaveAttribute('aria-label', 'Unit square');
    expect(container.querySelector('path')).toHaveAttribute('d', 'M0 0L10 10');
    expect(container.querySelector('text')?.textContent).toBe('hi');
    expect(container.querySelector('a')).toHaveAttribute('href', 'https://example.org/');
  });
});

describe('S2 and E2: Mermaid output', () => {
  it.each(['dark', 'light'] as const)('uses strict security level and locks style config (%s)', (theme) => {
    const config = createMermaidConfig(theme, testPaletteA);

    expect(config.securityLevel).toBe('strict');
    expect(config.htmlLabels).toBe(false);
    expect(config.secure).toEqual(expect.arrayContaining(['securityLevel', 'themeCSS', 'htmlLabels']));
  });

  it.each(Object.entries(s1Payloads).filter(([name]) => name !== 'styleElement'))(
    'sanitizes %s from renderer output',
    async (_name, payload) => {
      const container = await mountMermaidOutput(payload);

      expect(container.querySelector('foreignObject, iframe, [srcdoc], animate, set')).toBeNull();
      expect(scriptUrls(container)).toEqual([]);
    },
  );

  it('keeps Mermaid style rules but drops styles that load resources', async () => {
    const kept = await mountMermaidOutput('<svg id="m"><style>#m rect{fill:red;marker-end:url(#a)}</style><rect/></svg>');
    const imported = await mountMermaidOutput('<svg><style>@import "https://example.test/a.css";</style><rect/></svg>');
    const remote = await mountMermaidOutput('<svg><style>rect{fill:url(https://example.test/f)}</style><rect/></svg>');

    expect(kept.querySelector('style')?.textContent).toContain('fill:red');
    expect(imported.querySelector('style')).toBeNull();
    expect(remote.querySelector('style')).toBeNull();
  });

  it('never calls bindFunctions', async () => {
    let bound = 0;
    await mountMermaidOutput('<svg><rect/></svg>', () => {
      bound += 1;
    });

    expect(bound).toBe(0);
  });
});
