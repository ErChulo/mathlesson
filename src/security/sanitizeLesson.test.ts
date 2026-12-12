import { describe, expect, it } from 'vitest';
import { n1Payloads, s1Payloads } from './__fixtures__/svgPayloads';
import { sanitizeLessonHtml } from './sanitizeLesson';

function render(html: string): HTMLElement {
  const host = document.createElement('div');
  host.append(sanitizeLessonHtml(html));
  return host;
}

const attributes = (host: HTMLElement) => [...host.querySelectorAll('*')].flatMap((element) => [...element.attributes]);
const scriptUrls = (host: HTMLElement) =>
  attributes(host).filter((a) => a.value.replace(/[\u0000- ]/g, '').toLowerCase().includes('javascript:'));

describe('lesson HTML sanitizer', () => {
  it.each(Object.entries({ ...s1Payloads, ...n1Payloads }))('corpus %s leaves nothing executable or positioned', (_name, payload) => {
    const host = render(`<p>before</p>${payload}`);

    expect(host.querySelector('script, style, iframe, foreignObject, animate, set')).toBeNull();
    expect(scriptUrls(host)).toEqual([]);
    for (const a of attributes(host)) {
      expect(a.name.startsWith('on')).toBe(false);
      if (a.name === 'style') expect(a.value).not.toMatch(/(?:^|[^\w-])(?:position|inset|top|left|z-index)\s*:/i);
    }
    expect(host.textContent).toContain('before');
  });

  it('removes scripts, handlers, forms and frames', () => {
    const host = render(
      '<script>window.x=1</script><img src="a.png" onerror="x()"><form action="/x"><input autofocus></form><button>b</button><iframe srcdoc="x"></iframe><a href="javascript:x()">l</a>',
    );

    expect(host.querySelector('script, form, input, button, iframe')).toBeNull();
    expect(attributes(host).map((a) => a.name)).not.toContain('onerror');
    expect(scriptUrls(host)).toEqual([]);
  });

  it('removes ids and names, so lesson markup cannot shadow app elements', () => {
    const host = render('<div id="lesson-select"></div><img name="body" src="a.png">');

    expect(host.querySelector('[id], [name]')).toBeNull();
  });

  it.each(['https://x.test/a.png', '//x.test/a.png', 'ht\ttps://x.test/a.png', '\\\\x.test\\a.png', 'blob:x'])(
    'removes a resource that would leave the machine: %j',
    (url) => {
      const host = render(`<img src="${url}"><video poster="${url}"><source src="${url}"></video>`);

      expect(host.querySelector('[src], [poster]')).toBeNull();
    },
  );

  it('keeps local and data: resources, and opens web links safely', () => {
    const host = render('<video src="scene.mp4" controls></video><img src="data:image/png;base64,AAAA"><a href="https://example.org/">x</a>');

    expect(host.querySelector('video')).toHaveAttribute('src', 'scene.mp4');
    expect(host.querySelector('img')).toHaveAttribute('src', 'data:image/png;base64,AAAA');
    expect(host.querySelector('a')).toHaveAttribute('rel', 'noopener noreferrer');
    expect(host.querySelector('a')).toHaveAttribute('target', '_blank');
  });

  it('keeps lesson classes, tables and inline sizing', () => {
    const host = render('<div class="callout def" style="height:260px"><table><tr><td>1</td></tr></table></div>');

    expect(host.querySelector('.callout.def')).toHaveAttribute('style', 'height:260px');
    expect(host.querySelector('td')?.textContent).toBe('1');
  });
});
