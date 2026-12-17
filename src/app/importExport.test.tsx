import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { n1Payloads, s1Payloads } from '../security/__fixtures__/svgPayloads';
import { mobileMediaQuery } from '../design/breakpoints';
import { installMatchMedia } from '../test/matchMedia';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeAll(async () => {
  await Promise.all([
    import('../renderers/katex/katexRuntime'),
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

const file = (name: string, value: unknown) => new File([typeof value === 'string' ? value : JSON.stringify(value)], name, { type: 'application/json' });
const mine = { title: 'My Lesson', sections: [{ id: 'one', label: 'One', content: '<h2>Imported heading</h2>' }], quiz: [] };

async function importFiles(...files: File[]) {
  fireEvent.change(await screen.findByLabelText('Lesson files to import'), { target: { files } });
}
const status = () => screen.getByRole('status', { name: 'Import result' });
const heading = () => screen.findByRole('heading', { name: 'Imported heading' });
const lessonSelect = () => screen.getByLabelText<HTMLSelectElement>('Lesson');

describe('import and export', () => {
  it('imports a lesson, shows it, and keeps it across a reload', async () => {
    const { unmount } = render(<App />);
    await importFiles(file('mine.json', mine));

    expect(await heading()).toBeInTheDocument();
    expect(status()).toHaveTextContent('1 imported');
    unmount();

    render(<App />);
    expect(await heading()).toBeInTheDocument();
    expect(within(lessonSelect()).getByRole('option', { name: 'My Lesson' })).toBeInTheDocument();
  });

  it('keeps the phone menu open, so the result of an import can be read', async () => {
    installMatchMedia({ [mobileMediaQuery]: true });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    await importFiles(file('mine.json', mine));
    await heading();

    expect(screen.getByRole('complementary', { name: 'Lesson navigation' })).not.toHaveAttribute('inert');
    expect(status()).toHaveTextContent('1 imported');
  });

  it('skips duplicates and reports bad files, importing the rest', async () => {
    render(<App />);
    await importFiles(file('mine.json', mine));
    await heading();

    await importFiles(file('again.json', mine), file('broken.json', '{'), file('other.json', { ...mine, title: 'Other' }));

    await waitFor(() => expect(status()).toHaveTextContent('1 imported · 1 duplicate skipped · 1 error'));
    expect(status()).toHaveTextContent('broken.json');
    expect(within(lessonSelect()).getAllByRole('option', { name: /My Lesson|Other/ })).toHaveLength(2);
  });

  it('says so when the browser cannot store the lesson, and still shows it', async () => {
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (key, value) => {
      if (key === storageKeys.imported) throw new DOMException('full', 'QuotaExceededError');
      setItem(key, value);
    };
    render(<App />);
    await importFiles(file('mine.json', mine));

    expect(await heading()).toBeInTheDocument();
    expect(status()).toHaveTextContent('could not be saved');
  });

  it('removes an imported lesson and its state after asking', async () => {
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Remove lesson' })).not.toBeInTheDocument();
    await importFiles(file('mine.json', mine));
    await heading();
    const key = lessonSelect().value;

    fireEvent.click(screen.getByRole('button', { name: 'Remove lesson' }));

    expect(confirm).toHaveBeenCalled();
    expect(lessonSelect().value).toBe('demo');
    expect(storage.getItem(storageKeys.visited(key))).toBeNull();
    expect(JSON.parse(storage.getItem(storageKeys.imported)!)).toEqual([]);
  });

  it('downloads the current lesson as JSON', async () => {
    const blobs: Blob[] = [];
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:x'), revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Export lesson' }));

    await waitFor(() => expect(click).toHaveBeenCalled());
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('Framework_Demo.json');
    expect(blobs[0].type).toBe('application/json');
    click.mockRestore();
  });

  it('shows imported HTML as written, keeps titles as text, and runs no script tag', async () => {
    const hostile = [
      ...Object.values(s1Payloads),
      ...Object.values(n1Payloads),
      '<img src="x" onerror="window.__pwned=1"><script>window.__pwned=1</script><iframe srcdoc="x"></iframe>',
      '<a href="javascript:window.__pwned=1">link</a><form action="https://example.com"><input name="p"></form>',
    ].join('');
    render(<App />);
    await importFiles(
      file('bad.json', {
        title: '<img src=x onerror=alert(1)>',
        sections: [{ id: '"><script>', label: 'Bad', content: `<h2>Imported heading</h2>${hostile}` }],
        quiz: [
          { type: 'mc', stem: hostile, options: [hostile], answer: 0, feedback: hostile },
          { type: 'constructor', stemHtml: hostile },
          { type: '__proto__', preambleHtml: hostile },
        ],
      }),
    );
    await heading();
    // Lesson HTML is the author's (ADR-0038); a title is plain text wherever it is shown.
    expect(document.querySelector('.lesson-content [onerror]')).not.toBeNull();
    expect(document.querySelector('.breadcrumb img, nav img')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Quiz/ }));
    await screen.findByRole('group', { name: 'Question 3 of 3' });
    fireEvent.click(screen.getByRole('button', { name: 'Submit quiz' }));

    expect((window as unknown as { __pwned?: number }).__pwned).toBeUndefined();
  });
});

describe('narration', () => {
  it('plays the audio of an imported lesson', async () => {
    render(<App />);
    await importFiles(file('spoken.json', { ...mine, audio: { src: 'data:audio/wav;base64,UklGRg==', label: 'Spoken intro' } }));
    await heading();

    expect(await screen.findByLabelText('Spoken intro')).toHaveAttribute('controls');
  });
});
