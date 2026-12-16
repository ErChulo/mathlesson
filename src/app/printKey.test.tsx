// Ctrl+P (or Cmd+P) prints the whole lesson, as in v4.9.22, not only the section on screen.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';

const lesson = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'Two parts',
  lessonKey: 'demo',
  audio: { src: '', label: '' },
  sections: [
    { id: 'a', label: 'First part', content: '<h2>Read this</h2>' },
    { id: 'b', label: 'Second part', content: '<h2>And this</h2>' },
  ],
  quiz: [],
};

let print: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
  print = vi.fn();
  vi.stubGlobal('print', print);
  const data = document.createElement('script');
  data.type = 'application/json';
  data.id = 'ml-student-lesson';
  data.textContent = JSON.stringify(lesson);
  document.body.append(data);
});
afterEach(() => {
  document.getElementById('ml-student-lesson')?.remove();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', window.location.pathname);
});

const slow = { timeout: 20_000 };
const ready = () => screen.findByRole('button', { name: 'Mark as done' }, slow);
const view = () => screen.queryByRole('region', { name: 'Print view' });
/** True when the app took the key from the browser. The listener loads after the first screen. */
const pressPrint = (keys: object = { ctrlKey: true }) => !fireEvent.keyDown(document.body, { key: 'p', ...keys });
const taken = (keys?: object) => waitFor(() => expect(pressPrint(keys)).toBe(true), slow);

describe('Ctrl+P', () => {
  it('lays out every section, then opens the print dialog, and puts the page back after', async () => {
    render(<App />);
    await ready();
    await taken();
    const laid = await screen.findByRole('region', { name: 'Print view' }, slow);
    expect(within(laid).getByText('Read this')).toBeInTheDocument();
    expect(within(laid).getByText('And this')).toBeInTheDocument();
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1), slow);
    act(() => void window.dispatchEvent(new Event('afterprint')));
    expect(view()).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveClass('printing-all');
  });

  it('works with Cmd too, and Escape gives up before the dialog opens', async () => {
    render(<App />);
    await ready();
    await taken({ metaKey: true });
    await screen.findByRole('region', { name: 'Print view' }, slow);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(view()).not.toBeInTheDocument();
    expect(print).not.toHaveBeenCalled();
  });

  it('leaves other chords to the browser', async () => {
    render(<App />);
    await ready();
    await taken();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(pressPrint({ ctrlKey: true, shiftKey: true })).toBe(false);
    expect(pressPrint({})).toBe(false);
  });
});
