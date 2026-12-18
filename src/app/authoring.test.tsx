import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

beforeAll(async () => {
  await Promise.all([
    import('../components/lesson/AdvancedPanelCard'),
    import('../components/authoring/GuidePanel'),
    import('../components/authoring/PlannerPanel'),
  ]);
}, 60_000);
beforeEach(() => vi.stubGlobal('localStorage', createMemoryStorage()));
afterEach(() => vi.unstubAllGlobals());

async function openPanel(name: string) {
  const toggle = screen.getByRole('button', { name: 'Advanced panels' });
  if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
  fireEvent.click(screen.getByRole('button', { name }));
  await screen.findByRole('heading', { level: 1, name });
}
const copy = () => fireEvent.click(screen.getByRole('button', { name: 'Copy prompt' }));

describe('authoring guide and prompt library (AUTH-009)', () => {
  it('copies the prompt', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    render(<App />);
    await openPanel('Authoring guide');
    copy();

    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt' })).toHaveTextContent('Copied.'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Prompt version: v1.11'));
  });

  it('says what to do when the clipboard is not available', async () => {
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: undefined });
    render(<App />);
    await openPanel('Authoring guide');
    copy();

    await waitFor(() => expect(screen.getByRole('status', { name: 'Prompt' })).toHaveTextContent('Could not copy'));
  });
});

describe('lesson planner', () => {
  it('plans the selected lesson and reports what is wrong with it', async () => {
    const lesson = { schemaVersion: 'mathlesson.lesson.v1', title: 'Broken', audio: { src: '', label: '' }, sections: [{ id: 'a', label: 'Start', content: '<div data-plot="gone"></div>' }], quiz: [] };
    window.localStorage.setItem(storageKeys.imported, JSON.stringify([{ key: 'user_x', lesson }]));
    window.localStorage.setItem(storageKeys.lesson, JSON.stringify('user_x'));
    render(<App />);
    await openPanel('Lesson planner');

    expect(within(screen.getByRole('list', { name: 'Problems' })).getByRole('listitem')).toHaveTextContent('Start: Chart is not available');
    expect(screen.getByRole('heading', { level: 3, name: 'Start' })).toBeInTheDocument();
  });
});
