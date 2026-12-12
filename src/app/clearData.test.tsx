import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
  storage.setItem(storageKeys.notes('demo'), '{"one":"mine"}');
  storage.setItem('other_app', 'keep');
});
afterEach(() => vi.unstubAllGlobals());

async function press(confirmed: boolean) {
  const confirm = vi.fn(() => confirmed);
  vi.stubGlobal('confirm', confirm);
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Clear saved data' }, { timeout: 20_000 }));
  return confirm;
}

describe('clear saved data (PER-002)', () => {
  it('removes this app’s data only, after asking', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });

    expect(await press(true)).toHaveBeenCalledOnce();

    expect(storage.getItem(storageKeys.notes('demo'))).toBeNull();
    expect(storage.getItem('other_app')).toBe('keep');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('keeps everything when the question is declined', async () => {
    await press(false);

    expect(storage.getItem(storageKeys.notes('demo'))).not.toBeNull();
  });
});
