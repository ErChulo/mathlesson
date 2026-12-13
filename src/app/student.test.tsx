import { fireEvent, render, screen } from '@testing-library/react';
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
    quiz: [],
  });
  document.body.append(data);
});
afterEach(() => {
  document.getElementById('ml-student-lesson')!.remove();
  vi.unstubAllGlobals();
});

describe('a student copy (EXP-003)', () => {
  it('shows its one lesson, with notes, and none of the authoring controls', async () => {
    window.localStorage.setItem(storageKeys.lesson, JSON.stringify('demo'));
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Read this' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Lesson' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Advanced panels' })).toBeNull();
    expect(screen.queryByText(/baseline preserved/)).toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'My notes' }), { target: { value: 'mine' } });
    // Its own keys, so it does not share progress with the lesson it was made from.
    expect(window.localStorage.getItem(storageKeys.notes('student_demo'))).toContain('mine');
  });
});
