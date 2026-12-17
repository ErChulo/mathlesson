import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeAll(async () => {
  await Promise.all([
    import('../components/lesson/AdvancedPanelCard'),
    import('../components/editor/LessonEditor'),
    import('../components/quiz/QuizPanel'),
    import('../components/lesson/LessonFiles'),
    import('../lessons/importExport'),
  ]);
}, 60_000);
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const lessonSelect = () => screen.getByLabelText<HTMLSelectElement>('Lesson');
const saved = () => JSON.parse(storage.getItem(storageKeys.imported) ?? '[]') as Array<{ key: string; lesson: Record<string, never> }>;

async function openEditor() {
  const toggle = screen.getByRole('button', { name: 'Advanced panels' });
  if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
  click('Lesson editor');
  await screen.findByRole('heading', { name: 'Lesson editor' });
}

async function createLesson(title: string) {
  click('New lesson');
  type('Lesson title', title);
  type('Section label', '§1  Start');
  type('Content (HTML and LaTeX)', '<h2>Written here</h2>');
}

describe('lesson editor (AUTH-001, AUTH-002)', () => {
  it('creates a lesson, keeps it across a reload, and shows it', async () => {
    const { unmount } = render(<App />);
    await openEditor();
    await createLesson('Fresh lesson');
    click('Save');

    expect(screen.getByRole('status', { name: 'Editor status' })).toHaveTextContent('Saved.');
    expect(saved()).toHaveLength(1);
    expect(within(lessonSelect()).getByRole('option', { name: 'Fresh lesson' })).toBeInTheDocument();
    unmount();

    render(<App />);
    fireEvent.change(lessonSelect(), { target: { value: saved()[0].key } });
    expect(await screen.findByRole('heading', { name: 'Written here' })).toBeInTheDocument();
  });

  it('previews the section as written; a script tag in it does not run', async () => {
    render(<App />);
    await openEditor();
    await createLesson('Preview me');
    type('Content (HTML and LaTeX)', '<h2>Live</h2><img src="x" onerror="window.pwned=1"><script>window.pwned=1</script>');

    const preview = screen.getByRole('region', { name: 'Section preview' });
    expect(await within(preview).findByRole('heading', { name: 'Live' })).toBeInTheDocument();
    // v4.9.22's preview was innerHTML: handlers stay, script tags do nothing.
    expect(preview.querySelector('[onerror]')).not.toBeNull();
    expect((window as unknown as { pwned?: number }).pwned).toBeUndefined();
  });

  it('keeps an unsaved draft when another panel is opened', async () => {
    render(<App />);
    await openEditor();
    await createLesson('Half done');
    click('Table of contents');
    await openEditor();

    expect(screen.getByLabelText('Lesson title')).toHaveValue('Half done');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('asks before it throws a changed draft away', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<App />);
    await openEditor();
    await createLesson('Do not lose me');
    click('New lesson');

    expect(confirm).toHaveBeenCalled();
    expect(screen.getByLabelText('Lesson title')).toHaveValue('Do not lose me');
    confirm.mockRestore();
  });

  it('adds, orders and deletes sections', async () => {
    render(<App />);
    await openEditor();
    await createLesson('Ordering');
    click('Add section');
    type('Section label', 'Second');
    click('Move section up');
    click('Save');
    expect((saved()[0].lesson.sections as Array<{ label: string }>).map((s) => s.label)).toEqual(['Second', '§1  Start']);

    click('Delete section');
    click('Save');
    expect(saved()[0].lesson.sections as unknown[]).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Delete section' })).toBeDisabled();
  });

  it('writes quiz questions that the quiz can grade', async () => {
    render(<App />);
    await openEditor();
    await createLesson('With a quiz');
    click('Add question');
    type('Question', 'Pick the second');
    type('Option 1', 'first');
    type('Option 2', 'second');
    fireEvent.click(screen.getByRole('radio', { name: 'Option 2 is correct' }));
    click('Add question');
    type('Question type', 'tf');
    type('Question', 'Water is wet');
    type('Correct answer', 'false');
    click('Save and preview');

    await act(async () => {});
    click('Quiz');
    fireEvent.click(await screen.findByRole('radio', { name: 'second' }));
    fireEvent.click(screen.getByRole('radio', { name: 'False' }));
    click('Submit quiz');

    expect(await screen.findByRole('status', { name: 'Quiz score' })).toHaveTextContent('100%');
  });

  it('opens a built-in lesson as a copy that keeps its figures', async () => {
    render(<App />);
    await openEditor();
    const original = lessonSelect().value;
    click('Edit a copy of this lesson');
    click('Save');

    expect(saved()).toHaveLength(1);
    expect(saved()[0].key).not.toBe(original);
    expect(saved()[0].lesson.figuresFrom).toBe(original);
  });

  it('opens a saved lesson again, and deletes it', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<App />);
    await openEditor();
    await createLesson('Short lived');
    click('Save');
    click('New lesson');
    type('Saved lessons', saved()[0].key);
    expect(screen.getByLabelText('Lesson title')).toHaveValue('Short lived');

    click('Delete lesson');
    await waitFor(() => expect(saved()).toHaveLength(0));
    expect(screen.getByRole('heading', { name: 'Lesson editor' })).toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

describe('leaving the editor for another lesson or panel', () => {
  it('keeps the draft tied to the saved lesson after "Save and preview"', async () => {
    render(<App />);
    await openEditor();
    await createLesson('Only once');
    click('Save and preview');
    await screen.findByRole('heading', { name: 'Written here' });
    await openEditor();

    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    click('Save');
    expect(saved()).toHaveLength(1);
  });

  it('stays in the editor when the lesson on screen is deleted', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<App />);
    const first = lessonSelect().value;
    await openEditor();
    await createLesson('Short lived');
    click('Save');
    const mine = saved()[0].key;
    click('Table of contents');
    fireEvent.change(lessonSelect(), { target: { value: mine } });
    await openEditor();
    click('Delete lesson');

    expect(lessonSelect().value).toBe(first);
    expect(screen.getByRole('heading', { name: 'Lesson editor' })).toBeInTheDocument();
    expect(saved()).toHaveLength(0);
    confirm.mockRestore();
  });

  it('previews the chosen section of a lesson visited earlier', async () => {
    render(<App />);
    const first = lessonSelect().value;
    await openEditor();
    await createLesson('Visited');
    click('Save');
    const mine = saved()[0].key;
    fireEvent.change(lessonSelect(), { target: { value: mine } });
    await openEditor();
    fireEvent.change(lessonSelect(), { target: { value: first } });
    await openEditor();
    click('Save and preview');

    expect(lessonSelect().value).toBe(mine);
    expect(screen.queryByRole('heading', { name: 'Lesson editor' })).not.toBeInTheDocument();
  });
});

describe('Escape closes the editor (v4.9.22)', () => {
  it('returns to the lesson, keeping the draft', async () => {
    render(<App />);
    await openEditor();
    await createLesson('Half written');
    fireEvent.keyDown(screen.getByLabelText('Lesson title'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Lesson editor' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Mark as done' })).toBeInTheDocument();
    await openEditor();
    expect(screen.getByLabelText('Lesson title')).toHaveValue('Half written');
  });
});
