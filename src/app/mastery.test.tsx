// What only a student copy has: the rule of passing, told beforehand, and the page that marks it.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

const lesson = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'For students',
  lessonKey: 'demo',
  audio: { src: '', label: '' },
  sections: [
    { id: 'a', label: 'First part', content: '<h2>Read this</h2>' },
    { id: 'b', label: 'Second part', content: '<h2>And this</h2>' },
  ],
  quiz: [{ type: 'tf', stem: 'True?', answer: true }],
};
const KEY = 'student_demo';

let storage: Storage;
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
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

const RULE = /To pass this lesson, mark every section as done and score at least 70% on the quiz/;
const open = () => screen.queryByRole('dialog', { name: /mastered the material/ });
const button = (name: string | RegExp) => screen.findByRole('button', { name }, { timeout: 20_000 });

async function passQuiz(answer: 'True' | 'False' = 'True') {
  fireEvent.click(await button('Quiz'));
  fireEvent.click(await screen.findByRole('radio', { name: answer }));
  fireEvent.click(screen.getByRole('button', { name: 'Submit quiz' }));
}

describe('a student copy tells how to pass', () => {
  it('on first opening, until the notice is dismissed, and not again', async () => {
    const view = render(<App />);
    expect(await screen.findByText(RULE, {}, { timeout: 20_000 })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    expect(screen.queryByText(RULE)).not.toBeInTheDocument();
    view.unmount();
    render(<App />);
    await button('Mark as done');
    expect(screen.queryByText(RULE)).not.toBeInTheDocument();
  });

  it('with the progress so far on the contents page and the quiz', async () => {
    window.history.replaceState(null, '', '#toc');
    render(<App />);
    expect(await screen.findByTestId('pass-progress', {}, { timeout: 20_000 })).toHaveTextContent('Sections 0 of 2 · Quiz not yet passed');
  });

  it('for good on the contents page, in one box, also after the notice is dismissed', async () => {
    window.history.replaceState(null, '', '#toc');
    render(<App />);
    const progress = await screen.findByTestId('pass-progress', {}, { timeout: 20_000 });
    expect(progress).toHaveTextContent(RULE);
    expect(screen.getAllByText(RULE)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Got it' })).not.toBeInTheDocument();
  });

  it('which sections are left after passing the quiz first', async () => {
    render(<App />);
    await passQuiz();
    expect(await screen.findByTestId('pass-progress')).toHaveTextContent('Passed the quiz. Mark these sections as done to finish: First part, Second part.');
    expect(open()).not.toBeInTheDocument();
  });

  it('that the quiz is left after the last section, in place of the closing line', async () => {
    storage.setItem(storageKeys.done(KEY), '["a"]');
    window.history.replaceState(null, '', '#b');
    render(<App />);
    fireEvent.click(await button('Mark as done'));
    expect(await screen.findByText('All sections done. Pass the quiz to finish.')).toBeInTheDocument();
    expect(screen.queryByTestId('lesson-complete')).not.toBeInTheDocument();
  });
});

describe('passing the lesson', () => {
  beforeEach(() => storage.setItem(storageKeys.done(KEY), '["a","b"]'));

  it('opens the mastery page once, which closes and can be opened again from the contents', async () => {
    render(<App />);
    await button('Done');
    await passQuiz();
    const page = await screen.findByRole('dialog', { name: /mastered the material/ });
    expect(page).toHaveTextContent('For students');
    expect(page).toHaveTextContent('Full marks');
    expect(page).toHaveTextContent('Quiz 100% · 2 of 2 sections');
    fireEvent.click(screen.getByRole('button', { name: 'Back to the lesson' }));
    expect(open()).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Table of contents' }));
    fireEvent.click(await button('View your result'));
    expect(open()).toBeInTheDocument();
  });

  it('gives the keyboard somewhere to be after closing, when what had focus is gone', async () => {
    render(<App />);
    await button('Done');
    await passQuiz();
    fireEvent.click(await button('Back to the lesson'));
    expect(document.activeElement).toBe(document.getElementById('content'));
  });

  it('does not open by itself when the lesson is opened again', async () => {
    storage.setItem(storageKeys.quiz(KEY), JSON.stringify({ submitted: true, answers: { 0: true } }));
    window.history.replaceState(null, '', '#toc');
    render(<App />);
    await button('View your result');
    expect(open()).not.toBeInTheDocument();
  });

  it('does not come from a failed quiz', async () => {
    render(<App />);
    await button('Done');
    await passQuiz('False');
    await screen.findByRole('status', { name: 'Quiz score' });
    expect(open()).not.toBeInTheDocument();
  });
});

describe('the teacher’s app', () => {
  it('has no rule of passing and no mastery page', async () => {
    document.getElementById('ml-student-lesson')!.remove();
    render(<App />);
    await screen.findByRole('textbox', { name: 'My notes' }, { timeout: 20_000 });
    expect(screen.queryByText(RULE)).not.toBeInTheDocument();
    expect(screen.queryByTestId('pass-progress')).not.toBeInTheDocument();
  });
});
