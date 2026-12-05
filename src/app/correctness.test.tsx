import { StrictMode } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createMemoryStorage } from '../test/storage';
import { storageKeys } from './storageKeys';

const demoSection = storageKeys.section('demo');
const auditSection = storageKeys.section('audit');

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
    click('Quiz');

    selectLesson('audit');
    selectLesson('demo');

    expect(heading()).toBe('Quiz panel boundary');
    expect(window.localStorage.getItem(demoSection)).toBe('"quiz-placeholder"');
  });

  it('shows the stored Audit section after a switch from Demo, and keeps both', () => {
    window.localStorage.setItem(auditSection, '"phase-plan"');
    render(<App />);
    click('Quiz');

    selectLesson('audit');
    expect(heading()).toBe('Phased migration guardrails');
    selectLesson('demo');

    expect(heading()).toBe('Quiz panel boundary');
    expect(window.localStorage.getItem(demoSection)).toBe('"quiz-placeholder"');
    expect(window.localStorage.getItem(auditSection)).toBe('"phase-plan"');
  });

  it('handles a section change and a lesson switch in one batch', () => {
    window.localStorage.setItem(auditSection, '"phase-plan"');
    render(<App />);

    act(() => {
      click('Quiz');
      selectLesson('audit');
    });

    expect(window.localStorage.getItem(demoSection)).toBe('"quiz-placeholder"');
    expect(window.localStorage.getItem(auditSection)).toBe('"phase-plan"');
    expect(heading()).toBe('Phased migration guardrails');
  });
});

describe('B2: storage writes', () => {
  it('writes once per change under StrictMode, and not on mount or lesson load', () => {
    const setItem = vi.spyOn(storage, 'setItem');
    const writes = (key: string) => setItem.mock.calls.filter(([written]) => written === key).length;
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    expect(setItem).not.toHaveBeenCalled();

    click(/Wide content/);
    expect(writes(storageKeys.layout)).toBe(1);

    click('Advanced panels');
    expect(writes(storageKeys.advancedNavOpen)).toBe(1);

    selectLesson('audit');
    expect(writes(storageKeys.lesson)).toBe(1);
    expect(writes(auditSection)).toBe(0);
    expect(setItem).toHaveBeenCalledTimes(3);
  });
});

describe('B3: storage reads', () => {
  it('does not read storage again on unrelated renders', () => {
    const getItem = vi.spyOn(storage, 'getItem');
    render(<App />);
    selectLesson('audit');
    getItem.mockClear();

    click('Dark theme');
    click('Wide content');
    click('Collapsed');

    expect(getItem).not.toHaveBeenCalled();
  });
});
