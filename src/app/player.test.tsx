import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
// The first import of KaTeX in a worker takes seconds (see App.test.tsx).
beforeAll(async () => {
  await import('../renderers/katex/katexRuntime');
}, 60_000);
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const sections = () => screen.getByRole('navigation', { name: 'Lesson sections' });
const section = (name: RegExp) => within(sections()).getByRole('button', { name });
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;
const selectLesson = (value: string) => fireEvent.change(screen.getByLabelText('Lesson'), { target: { value } });
const stored = (key: string) => JSON.parse(storage.getItem(key) ?? 'null');

describe('lesson player', () => {
  it('offers the four built-in lessons and shows the first section', () => {
    render(<App />);

    expect(within(screen.getByLabelText('Lesson')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Framework Demo',
      'Bayesian Inference',
      'Life Annuities',
      'Integral Calculus',
    ]);
    expect(heading()).toBe('Framework Demo');
  });

  it('typesets the math inside lesson HTML', async () => {
    const { container } = render(<App />);

    await waitFor(() => expect(container.querySelector('.lesson-content .katex')).toBeInTheDocument(), { timeout: 10_000 });
    expect(container.querySelector('.lesson-content .katex-display')).toBeInTheDocument();
  });

  it('marks a section visited when it is shown, and done only on request', () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    expect(stored(storageKeys.visited('demo'))).toEqual(['demo-overview']);
    expect(screen.getByText('0 of 5 sections done')).toBeInTheDocument();

    click('Mark as done');

    expect(screen.getByText('1 of 5 sections done')).toBeInTheDocument();
    expect(stored(storageKeys.done('demo'))).toEqual(['demo-overview']);
    expect(section(/Overview/)).toHaveAccessibleName(/done/);
    click('Done');
    expect(stored(storageKeys.done('demo'))).toEqual([]);
  });

  it('keeps notes per lesson and section', async () => {
    const { unmount } = render(<App />);
    fireEvent.change(await screen.findByLabelText('My notes', {}, { timeout: 20_000 }), { target: { value: 'remember this' } });

    fireEvent.click(section(/Plotly/));
    expect(screen.getByLabelText('My notes')).toHaveValue('');
    selectLesson('bayes');
    expect(screen.getByLabelText('My notes')).toHaveValue('');

    unmount();
    render(<App />);
    selectLesson('demo');
    fireEvent.click(section(/Overview/));
    expect(screen.getByLabelText('My notes')).toHaveValue('remember this');
    expect(stored(storageKeys.notes('demo'))).toEqual({ 'demo-overview': 'remember this' });
  });

  it('lists every section with its status in the table of contents, and opens one', async () => {
    render(<App />);
    click('Mark as done');
    fireEvent.change(await screen.findByLabelText('My notes', {}, { timeout: 20_000 }), { target: { value: 'n' } });
    fireEvent.click(section(/Plotly/));

    click('Table of contents');

    const items = within(await screen.findByRole('list', { name: 'Sections in Framework Demo' })).getAllByRole('button');
    expect(items).toHaveLength(5);
    expect(items[0]).toHaveTextContent('Completed');
    expect(items[0]).toHaveTextContent('Has notes');
    expect(items[1]).toHaveTextContent('Visited');
    expect(items[2]).toHaveTextContent('Not started');
    fireEvent.click(items[2]);
    expect(heading()).toBe('Data Table');
  });

  it('B1: each lesson remembers its own section across a switch', () => {
    render(<App />);
    fireEvent.click(section(/Table/));
    selectLesson('bayes');
    fireEvent.click(section(/Conjugate/));
    selectLesson('demo');
    expect(heading()).toBe('Data Table');
    selectLesson('bayes');
    expect(heading()).toBe('Conjugate Priors');
  });

  it('shows the built-in table', async () => {
    render(<App />);
    fireEvent.click(section(/Table/));

    // The table is computed after the section is drawn; on a busy machine that takes longer than the default wait.
    expect(await screen.findByRole('columnheader', { name: 'avg_score' }, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '89.50' })).toBeInTheDocument();
  });
});

describe('arrow keys (v4.9.22 NAV-003)', () => {
  const current = () => screen.getByRole('navigation', { name: 'Lesson sections' }).querySelector('[aria-current]')?.textContent ?? '';
  const press = (key: string, target: Element = document.body, init: Record<string, unknown> = {}) => fireEvent.keyDown(target, { key, ...init });

  it('moves to the next and previous section, stopping at the ends', () => {
    render(<App />);

    press('ArrowLeft');
    expect(current()).toContain('Overview');
    press('ArrowRight');
    expect(current()).toContain('Plotly');
    press('ArrowLeft');
    expect(current()).toContain('Overview');
  });

  it('leaves the keys alone while typing, with a modifier, or for scrolling', async () => {
    render(<App />);
    const scroller = document.createElement('div');
    scroller.tabIndex = 0;
    document.body.append(scroller);

    press('ArrowRight', await screen.findByLabelText('My notes', {}, { timeout: 20_000 }));
    press('ArrowRight', screen.getByLabelText('Lesson'));
    press('ArrowRight', scroller);
    press('ArrowRight', document.body, { altKey: true });
    press('ArrowDown', scroller);

    expect(current()).toContain('Overview');
    scroller.remove();
  });

  it('also moves with down and up, as v4.9.22 did', async () => {
    render(<App />);
    expect(press('ArrowDown')).toBe(false);
    await waitFor(() => expect(current()).not.toContain('Overview'));
    press('ArrowUp');
    await waitFor(() => expect(current()).toContain('Overview'));
  });
});
