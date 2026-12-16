import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';

afterEach(() => vi.unstubAllGlobals());

describe('E1: React storage keys', () => {
  it('uses only mlr_ keys, and once the old data is copied never reads or writes the legacy ml_ keys', async () => {
    const storage = createMemoryStorage();
    const legacy = {
      ml_lesson: '"bayes"',
      ml_section_demo: '"demo-table"',
      ml_theme_v1: '"light"',
      ml_workspace_layout_v1: '{"sidebar":"hidden","wide":true}',
      ml_advanced_nav_open: '1',
    };
    Object.entries(legacy).forEach(([key, value]) => storage.setItem(key, value));
    // The one-time copy has already run (ADR-0036); the next test covers it.
    storage.setItem('mlr-v4-data-read', '1');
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
    expect(used.filter((key) => !key.startsWith('mlr_') && key !== 'mlr-v4-data-read')).toEqual([]);
    expect(new Set(setItem.mock.calls.map(([key]) => key))).toEqual(
      new Set([
        'mlr_lesson', 'mlr_section_demo', 'mlr_theme_v1', 'mlr_workspace_layout_v1', 'mlr_advanced_nav_open',
        'mlr_visited_demo', 'mlr_done_demo', 'mlr_notes_demo', 'mlr_visited_bayes',
      ]),
    );
    Object.entries(legacy).forEach(([key, value]) => expect(storage.getItem(key)).toBe(value));
  });

  it('copies what v4.9.22 saved on the first start, redraws once, and leaves the old keys alone (ADR-0036)', async () => {
    const storage = createMemoryStorage();
    storage.setItem('ml_done_demo', '["demo-table"]');
    const setItem = vi.spyOn(storage, 'setItem');
    const removeItem = vi.spyOn(storage, 'removeItem');
    vi.stubGlobal('localStorage', storage);
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });

    render(<App />);

    await waitFor(() => expect(reload).toHaveBeenCalledOnce(), { timeout: 20_000 });
    expect(storage.getItem('mlr_done_demo')).toBe('["demo-table"]');
    const touched = [...setItem.mock.calls, ...removeItem.mock.calls].map(([key]) => key);
    expect(touched.filter((key) => key.startsWith('ml_'))).toEqual([]);
  });
});
