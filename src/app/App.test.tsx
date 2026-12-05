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

  it('renders the shell without mounting deferred learner and export code', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'Framework Demo shell' })).toBeInTheDocument();
    expect(screen.getByText(/Phase 2 mounts only approved adapter slices here/i)).toBeInTheDocument();
    expect(screen.getByText(/v4.9.22 baseline preserved/i)).toBeInTheDocument();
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

  it('mounts the KaTeX adapter in the renderer placeholder panel', async () => {
    const { container } = render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Renderers' }));

    expect(await screen.findByRole('heading', { name: 'Renderer container boundary' })).toBeInTheDocument();
    // The import is warm (beforeAll), but the mount still waits a microtask chain; allow for a busy worker.
    await waitFor(
      () => {
        expect(container.querySelector('[data-source-id="phase-2-katex-demo-display"] .katex-display')).toBeInTheDocument();
      },
      { timeout: 5_000 },
    );
  });

  it('persists theme and layout under the React storage keys', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
    fireEvent.click(screen.getByRole('button', { name: 'Collapsed' }));
    fireEvent.click(screen.getByRole('button', { name: 'Wide content' }));

    expect(window.localStorage.getItem(storageKeys.theme)).toBe('"light"');
    expect(window.localStorage.getItem(storageKeys.layout)).toBe(JSON.stringify({ sidebar: 'collapsed', wide: true }));
  });

  it('switches lessons and stores active panel per lesson', () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText('Lesson'), { target: { value: 'audit' } });

    expect(screen.getByRole('heading', { name: 'Phase 0 audit placeholder' })).toBeInTheDocument();
    expect(window.localStorage.getItem(storageKeys.lesson)).toBe('"audit"');
    expect(window.localStorage.getItem(storageKeys.section('audit'))).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Phase Plan' }));
    expect(window.localStorage.getItem(storageKeys.section('audit'))).toBe('"phase-plan"');
  });

  it('persists advanced nav disclosure as a raw value', () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Advanced panels' }));

    expect(window.localStorage.getItem(storageKeys.advancedNavOpen)).toBe('1');
    expect(screen.getByRole('button', { name: 'Calculator' })).toBeInTheDocument();
  });
});
