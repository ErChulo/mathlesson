import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

beforeAll(async () => {
  await Promise.all([import('../components/lesson/AdvancedPanelCard'), import('../components/print/PrintPanel')]);
}, 60_000);
beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
  const lesson = {
    schemaVersion: 'mathlesson.lesson.v1',
    title: 'Two parts',
    audio: { src: '', label: '' },
    sections: [
      { id: 'a', label: 'A', content: '<h2>First part</h2>' },
      { id: 'b', label: 'B', content: '<h2>Second part</h2>' },
    ],
    quiz: [],
  };
  window.localStorage.setItem(storageKeys.imported, JSON.stringify([{ key: 'user_p', lesson }]));
  window.localStorage.setItem(storageKeys.lesson, JSON.stringify('user_p'));
});
afterEach(() => vi.unstubAllGlobals());

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

async function openPrint() {
  render(<App />);
  click('Advanced panels');
  click('Print and Exports');
  await screen.findByRole('heading', { level: 1, name: 'Print and Exports' });
}

describe('printing (EXP-006)', () => {
  it('puts every section in the print view, in the light theme, and prints', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    await openPrint();
    expect(screen.queryByRole('region', { name: 'Print view' })).toBeNull();
    click('Prepare print view');

    const view = screen.getByRole('region', { name: 'Print view' });
    expect(await within(view).findByRole('heading', { name: 'First part' })).toBeInTheDocument();
    expect(within(view).getByRole('heading', { name: 'Second part' })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement).toHaveClass('printing-lesson');

    click('Print');
    expect(print).toHaveBeenCalled();

    click('Close print view');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement).not.toHaveClass('printing-lesson');
  });

  it('puts the app back when another panel is opened', async () => {
    await openPrint();
    click('Prepare print view');
    click('Table of contents');

    expect(await screen.findByRole('heading', { name: 'Two parts', level: 1 })).toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('printing-lesson');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});

describe('"Scan Active Lesson" in the planners (v4.9.22)', () => {
  it('opens the print advice and the slide plan, and says what it read', async () => {
    await openPrint();
    click('Scan Active Lesson for printing');
    expect(screen.getByRole('status', { name: 'Print scan' })).toHaveTextContent('Scanned “Two parts”: 2 sections');
    expect(screen.getByText('Print advice by section').closest('details')).toHaveAttribute('open');
    click('Scan Active Lesson for slides');
    expect(screen.getByRole('status', { name: 'Slide scan' })).toHaveTextContent('Scanned “Two parts”: 3 slides');
    expect(screen.getByText('Slide plan by section').closest('details')).toHaveAttribute('open');
  });

  it('says what the lesson planner read', async () => {
    render(<App />);
    click('Advanced panels');
    click('Lesson planner');
    await screen.findByRole('heading', { level: 1, name: 'Lesson planner' });
    click('Scan Active Lesson');
    expect(screen.getByRole('status', { name: 'Lesson scan' })).toHaveTextContent('Scanned “Two parts”: 2 sections');
  });
});
