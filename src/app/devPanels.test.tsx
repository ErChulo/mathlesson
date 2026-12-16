// v4.9.22's "Development Assets" and "Stress Test Runner" panels.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeAll(async () => {
  await Promise.all([
    import('../components/lesson/AdvancedPanelCard'),
    import('../components/authoring/DevAssetsPanel'),
    import('../components/authoring/StressPanel'),
  ]);
}, 60_000);
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const open = async (name: string) => {
  render(<App />);
  click('Advanced panels');
  click(name);
  await screen.findByRole('heading', { level: 1, name });
};

describe('development panels', () => {
  it('has "My Notes" on the stress test page, kept for the lesson (v4.9.22)', async () => {
    await open('Stress test log');
    fireEvent.click(screen.getByText('My Notes'));
    fireEvent.change(screen.getByRole('textbox', { name: 'My notes for this page' }), { target: { value: 'slow plots' } });
    expect(storage.getItem(storageKeys.stressNotes('demo'))).toContain('slow plots');
  });

  it('copies the roadmap of the old app and shows it', async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    await open('Development assets');
    click('Copy current roadmap');
    expect(await screen.findByText('Roadmap copied.')).toBeInTheDocument();
    expect(writeText.mock.calls[0][0]).toMatch(/^# MathLesson Roadmap/);
    expect(screen.getByRole('button', { name: 'Download current roadmap' })).toBeInTheDocument();
  });

  it('keeps a stress test log, copies it and clears it', async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    vi.stubGlobal('confirm', () => true);
    await open('Stress test log');
    const log = screen.getByLabelText<HTMLTextAreaElement>('Bug and friction log');
    fireEvent.change(log, { target: { value: 'table overflows' } });
    expect(storage.getItem(storageKeys.stressLog)).toContain('table overflows');
    click('Copy log');
    expect(await screen.findByText('Log copied to clipboard.')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('table overflows');
    click('Clear log');
    expect(log.value).toBe('');
  });
});
