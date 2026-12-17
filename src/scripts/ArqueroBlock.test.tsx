import { render, screen, within } from '@testing-library/react';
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

  it('runs any JavaScript in the page, with what the page has, as v4.9.22 did', async () => {
    localStorage.setItem('probe', 'mine');
    document.title = 'The page';
    show(block('class Row {}; new Row(); return `<p>${localStorage.getItem("probe")}, ${document.title}, ${typeof fetch}</p>`;'));
    expect(await screen.findByText('mine, The page, function')).toBeInTheDocument();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('inserts what a script returns as written', async () => {
    const { container } = show(block('return \'<button onclick="this.textContent=1">Press</button>\';'));
    expect(await screen.findByRole('button', { name: 'Press' })).toHaveAttribute('onclick');
    expect(container.querySelector('button')).not.toBeNull();
  });

  it('shows what a script throws', async () => {
    show(block('throw new Error("broken on purpose");'));
    expect(await screen.findByRole('note')).toHaveTextContent('Arquero table: broken on purpose');
  });

  it('says when a block has no code', async () => {
    show('<div class="aq-wrap"></div>');
    expect(await screen.findByText('No Arquero code supplied.')).toBeInTheDocument();
  });
});
