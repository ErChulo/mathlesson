import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { storageKeys } from './storageKeys';

describe('App shell', () => {
  // KaTeX loads through import() since gate G6, and the Renderers section also mounts Mermaid. The
  // first import of each in a vitest worker transforms the package (and KaTeX's CSS), which takes
  // seconds under a full parallel run, and the KaTeX mount waits behind Mermaid's. Pay that cost
  // here, with its own timeout, so the KaTeX test below measures the mount, not the transforms.
  beforeAll(async () => {
    await Promise.all([import('../renderers/katex/katexRuntime'), import('mermaid')]);
  }, 60_000);

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-motion');
  });

  it('renders the shell around the first built-in section', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Framework Demo' })).toBeInTheDocument();
    expect(screen.queryByText(/baseline preserved/i)).toBeNull();
  });

  it('U10: the mobile menu button name contains its visible text (WCAG 2.5.3)', () => {
    render(<App />);

    const menu = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(menu).toHaveTextContent('Menu');
  });

  it('U1: shell controls are a labelled group', () => {
    render(<App />);

    const group = screen.getByRole('group', { name: 'Shell controls' });
    expect(group).toHaveClass('topbar-actions');
    expect(group).toContainElement(screen.getByRole('button', { name: 'Dark theme' }));
  });

  it('mounts the Mermaid adapter for a lesson diagram', async () => {
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Diagrams/ }));

    await waitFor(() => expect(container.querySelectorAll('.lesson-content [data-renderer-adapter="mermaid"]').length).toBeGreaterThan(0), {
      timeout: 10_000,
    });
  }, 20_000);

  it('persists theme and layout under the React storage keys', async () => {
    render(<App />);
    fireEvent.click(await screen.findByRole('button', { name: 'View' }, { timeout: 20_000 }));

    fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapsed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wide content' }));

    expect(window.localStorage.getItem(storageKeys.theme)).toBe('"light"');
    expect(window.localStorage.getItem(storageKeys.layout)).toBe(JSON.stringify({ sidebar: 'collapsed', wide: true }));
  });

  it('switches lessons and stores active panel per lesson', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText('Lesson'), { target: { value: 'bayes' } });

    expect(screen.getByRole('heading', { name: 'Introduction' })).toBeInTheDocument();
    expect(window.localStorage.getItem(storageKeys.lesson)).toBe('"bayes"');
    expect(window.localStorage.getItem(storageKeys.section('bayes'))).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Conjugate/ }));
    expect(window.localStorage.getItem(storageKeys.section('bayes'))).toBe('"bayes-conjugate"');
  });

  it('persists advanced nav disclosure as a raw value', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Advanced panels' }));

    expect(window.localStorage.getItem(storageKeys.advancedNavOpen)).toBe('1');
    expect(screen.getByRole('button', { name: 'Calculator' })).toBeInTheDocument();
  });
});
