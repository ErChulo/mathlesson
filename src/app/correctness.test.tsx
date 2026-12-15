import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createMemoryStorage } from '../test/storage';
import { storageKeys } from './storageKeys';

const demoSection = storageKeys.section('demo');
const bayesSection = storageKeys.section('bayes');

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const selectLesson = (value: string) => fireEvent.change(screen.getByLabelText('Lesson'), { target: { value } });
const heading = () => screen.getByRole('heading', { level: 1 }).textContent;

let storage: Storage;
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('B1: per-lesson section memory', () => {
  it('keeps the Demo section across a switch to Audit and back', () => {
    render(<App />);
    click(/Arquero Table/);

    selectLesson('bayes');
    selectLesson('demo');

    expect(heading()).toBe('Data Table');
    expect(window.localStorage.getItem(demoSection)).toBe('"demo-table"');
  });

  it('shows the stored Audit section after a switch from Demo, and keeps both', () => {
    window.localStorage.setItem(bayesSection, '"bayes-conjugate"');
    render(<App />);
    click(/Arquero Table/);

    selectLesson('bayes');
    expect(heading()).toBe('Conjugate Priors');
    selectLesson('demo');

    expect(heading()).toBe('Data Table');
    expect(window.localStorage.getItem(demoSection)).toBe('"demo-table"');
    expect(window.localStorage.getItem(bayesSection)).toBe('"bayes-conjugate"');
  });

  it('handles a section change and a lesson switch in one batch', () => {
    window.localStorage.setItem(bayesSection, '"bayes-conjugate"');
    render(<App />);

    act(() => {
      click(/Arquero Table/);
      selectLesson('bayes');
    });

    expect(window.localStorage.getItem(demoSection)).toBe('"demo-table"');
    expect(window.localStorage.getItem(bayesSection)).toBe('"bayes-conjugate"');
    expect(heading()).toBe('Conjugate Priors');
  });
});

describe('B2: storage writes', () => {
  it('writes once per change under StrictMode, and not on mount or lesson load', async () => {
    const setItem = vi.spyOn(storage, 'setItem');
    const writes = (key: string) => setItem.mock.calls.filter(([written]) => written === key).length;
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    // Showing the first section marks it visited, once. Nothing else is written on mount.
    expect(writes(storageKeys.visited('demo'))).toBe(1);
    expect(setItem).toHaveBeenCalledTimes(1);

    fireEvent.click(await screen.findByRole('button', { name: 'View' }, { timeout: 20_000 }));
    click(/Wide content/);
    expect(writes(storageKeys.layout)).toBe(1);

    click('Advanced panels');
    expect(writes(storageKeys.advancedNavOpen)).toBe(1);

    selectLesson('bayes');
    expect(writes(storageKeys.lesson)).toBe(1);
    expect(writes(bayesSection)).toBe(0);
    expect(writes(storageKeys.visited('bayes'))).toBe(1);
    expect(setItem).toHaveBeenCalledTimes(5);
  });
});

describe('B3: storage reads', () => {
  it('does not read storage again on unrelated renders', async () => {
    const getItem = vi.spyOn(storage, 'getItem');
    render(<App />);
    selectLesson('bayes');
    getItem.mockClear();

    fireEvent.click(await screen.findByRole('button', { name: 'View' }, { timeout: 20_000 }));
    click('Dark theme');
    click('Wide content');
    click('Collapsed');

    expect(getItem).not.toHaveBeenCalled();
  });
});
