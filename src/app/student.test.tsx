import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
  const data = document.createElement('script');
  data.type = 'application/json';
  data.id = 'ml-student-lesson';
  data.textContent = JSON.stringify({
    schemaVersion: 'mathlesson.lesson.v1',
    title: 'For students',
    lessonKey: 'demo',
    audio: { src: '', label: '' },
    sections: [{ id: 'a', label: 'Only part', content: '<h2>Read this</h2>' }],
    quiz: [{ type: 'math', stem: 'One plus one?', answer: '2' }],
  });
  document.body.append(data);
});
afterEach(() => {
  document.getElementById('ml-student-lesson')!.remove();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', window.location.pathname);
});

describe('a student copy (EXP-003)', () => {
  it('shows its one lesson, with notes, and none of the authoring controls', async () => {
    window.localStorage.setItem(storageKeys.lesson, JSON.stringify('demo'));
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Read this' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Lesson' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Advanced panels' })).toBeNull();
    fireEvent.change(await screen.findByRole('textbox', { name: 'My notes' }), { target: { value: 'mine' } });
    // Its own keys, so it does not share progress with the lesson it was made from.
    expect(window.localStorage.getItem(storageKeys.notes('student_demo'))).toContain('mine');
  });
});

describe('student copy controls of v4.9.22', () => {
  it('clears its own saved state after asking, and leaves the rest', async () => {
    const confirm = vi.fn(() => true);
    const reload = vi.fn();
    vi.stubGlobal('confirm', confirm);
    vi.stubGlobal('location', { ...window.location, reload });
    window.localStorage.setItem(storageKeys.notes('student_demo'), '{"a":"mine"}');
    window.localStorage.setItem(storageKeys.notes('demo'), '{"a":"the teacher"}');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Clear saved state' }));

    expect(confirm).toHaveBeenCalledOnce();
    expect(window.localStorage.getItem(storageKeys.notes('student_demo'))).toBeNull();
    expect(window.localStorage.getItem(storageKeys.notes('demo'))).not.toBeNull();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('opens the panel its address names, follows the address, and writes it', async () => {
    window.history.replaceState(null, '', '#quiz');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'For students quiz' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Only part/ }));
    await waitFor(() => expect(window.location.hash).toBe('#a'));

    window.history.replaceState(null, '', '#toc');
    fireEvent(window, new HashChangeEvent('hashchange'));
    expect(await screen.findByRole('list', { name: 'Sections in For students' })).toBeInTheDocument();
  });

  it('submits the quiz with Enter in a math answer', async () => {
    window.history.replaceState(null, '', '#quiz');
    render(<App />);
    await screen.findByText('Question 1 of 1');
    fireEvent.keyDown(document.querySelector('.answer-host')!, { key: 'Enter' });
    expect(await screen.findByRole('status', { name: 'Quiz score' })).toBeInTheDocument();
  });
});
