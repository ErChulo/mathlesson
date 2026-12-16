import { act, render, screen, within } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { LessonContent } from '../components/lesson/LessonContent';

beforeAll(async () => {
  await Promise.all([import('../components/lesson/ArqueroBlock'), import('../renderers/katex/katexRuntime')]);
}, 60_000);

const show = (content: string, tables?: Record<string, unknown>) =>
  render(<LessonContent content={content} figuresKey="" tables={tables} lessonId="l" sectionId="s" theme="light" layoutKey="" />);
const block = (code: string, attributes = 'data-aq-title="Means"') => `<div class="aq-wrap" ${attributes}><script type="text/arquero">${code}</script></div>`;

describe('table blocks in a lesson (v4.9.22)', () => {
  it('draws an Arquero block under its title', async () => {
    show(block('return renderAqTable(aq.from([{g:"A",v:1},{g:"A",v:3}]).groupby("g").rollup({m: d => aq.op.mean(d.v)}), "By group");'));
    const table = await screen.findByRole('table');
    expect(screen.getByText('Means')).toBeInTheDocument();
    expect(screen.getByText('By group')).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: '2.00' })).toBeInTheDocument();
  });

  it('draws the table a lesson function makes for the element with its id', async () => {
    show('<p>Ages</p><div id="ages"></div>', { ages: '() => "<table><tr><td>55</td></tr></table>"' });
    expect(await screen.findByRole('cell', { name: '55' })).toBeInTheDocument();
  });

  it('cleans what a script builds, and hands what it cannot read to the sandbox', async () => {
    const { container } = show(block('return "<img src=x onerror=alert(1)><p>kept</p>";') + block('return fetch("x");'));
    expect(await screen.findByText('kept')).toBeInTheDocument();
    expect(container.querySelector('[onerror]')).toBeNull();
    expect(await screen.findByText('Running the script…')).toBeInTheDocument();
    const frame = document.querySelector('iframe')!;
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
    // A message from anywhere but that frame is ignored.
    act(() => void window.dispatchEvent(new MessageEvent('message', { data: { done: '<p>forged</p>' }, source: window })));
    expect(screen.queryByText('forged')).toBeNull();
    // What the frame sends back is cleaned like any lesson content.
    act(() => void window.dispatchEvent(new MessageEvent('message', { data: { done: '<p>from the frame</p><img src=x onerror=alert(1)>' }, source: frame.contentWindow })));
    expect(await screen.findByText('from the frame')).toBeInTheDocument();
    expect(container.querySelector('[onerror]')).toBeNull();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('says when a block has no code', async () => {
    show('<div class="aq-wrap"></div>');
    expect(await screen.findByText('No Arquero code supplied.')).toBeInTheDocument();
  });
});
