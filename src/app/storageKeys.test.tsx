import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';

afterEach(() => vi.unstubAllGlobals());

describe('E1: React storage keys', () => {
  it('uses only mlr_ keys and never reads or writes the legacy ml_ keys', async () => {
    const storage = createMemoryStorage();
    const legacy = {
      ml_lesson: '"bayes"',
      ml_section_demo: '"demo-table"',
      ml_theme_v1: '"light"',
      ml_workspace_layout_v1: '{"sidebar":"hidden","wide":true}',
      ml_advanced_nav_open: '1',
    };
    Object.entries(legacy).forEach(([key, value]) => storage.setItem(key, value));
    const getItem = vi.spyOn(storage, 'getItem');
    const setItem = vi.spyOn(storage, 'setItem');
    vi.stubGlobal('localStorage', storage);

    render(<App />);
    const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
    click(/Arquero Table/);
    fireEvent.change(await screen.findByLabelText('My notes', {}, { timeout: 20_000 }), { target: { value: 'n' } });
    click('Mark as done');
    click('Dark theme');
    fireEvent.click(await screen.findByRole('button', { name: 'View' }, { timeout: 20_000 }));
    click('Collapsed');
    click('Advanced panels');
    fireEvent.change(screen.getByLabelText('Lesson'), { target: { value: 'bayes' } });

    const used = [...getItem.mock.calls, ...setItem.mock.calls].map(([key]) => key);
    expect(used.filter((key) => !key.startsWith('mlr_'))).toEqual([]);
    expect(new Set(setItem.mock.calls.map(([key]) => key))).toEqual(
      new Set([
        'mlr_lesson', 'mlr_section_demo', 'mlr_theme_v1', 'mlr_workspace_layout_v1', 'mlr_advanced_nav_open',
        'mlr_visited_demo', 'mlr_done_demo', 'mlr_notes_demo', 'mlr_visited_bayes',
      ]),
    );
    Object.entries(legacy).forEach(([key, value]) => expect(storage.getItem(key)).toBe(value));
  });
});
