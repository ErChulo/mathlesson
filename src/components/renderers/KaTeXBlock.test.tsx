import { act, render, screen, waitFor } from '@testing-library/react';
import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { createKaTeXAdapter, type KaTeXRenderer } from '../../renderers/katex/katexAdapter';
import { KaTeXBlock } from './KaTeXBlock';

function deferredAdapter() {
  let release: () => void = () => undefined;
  const adapter = createKaTeXAdapter(
    () => new Promise<KaTeXRenderer>((resolve) => (release = () => resolve(katex as KaTeXRenderer))),
  );
  return { adapter, release: () => release() };
}

describe('KaTeXBlock', () => {
  it('mounts rendered KaTeX without exposing raw TeX on the initial host', async () => {
    const { container } = render(
      <KaTeXBlock
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-katex', tex: 'E = mc^2', displayMode: true }}
      />,
    );

    await waitFor(() => expect(container.querySelector('.katex-display')).toBeInTheDocument());
    expect(container.querySelector('[data-source-id="test-katex"]')).not.toHaveAttribute('data-source-tex');
  });

  it('rerenders when the source changes', async () => {
    const { container, rerender } = render(
      <KaTeXBlock
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-katex', tex: 'x', displayMode: false }}
      />,
    );

    await waitFor(() => expect(container.querySelector('.katex')).toBeInTheDocument());

    rerender(
      <KaTeXBlock
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-katex', tex: 'y', displayMode: false }}
      />,
    );

    await waitFor(() => expect(container.textContent).toContain('y'));
  });

  it('renders a safe fallback diagnostic without exposing invalid TeX on the DOM host', async () => {
    const { container } = render(
      <KaTeXBlock
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'broken-katex', tex: '\\notACommand{raw-secret}', displayMode: true }}
      />,
    );

    expect(await screen.findByRole('status')).toHaveTextContent('KaTeX could not render this source.');
    expect(container.querySelector('[data-source-id="broken-katex"]')).not.toHaveAttribute('data-source-tex');
    expect(container.querySelector('[aria-label="Rendered mathematical expression"]')).toHaveTextContent(
      'Math expression could not be rendered.',
    );
    expect(container).not.toHaveTextContent('raw-secret');
  });

  it('G6: renders once the lazily loaded KaTeX arrives', async () => {
    const { adapter, release } = deferredAdapter();
    const { container } = render(
      <KaTeXBlock lessonId="demo" sectionId="math" adapter={adapter} source={{ sourceId: 'lazy', tex: 'x^2', displayMode: true }} />,
    );

    const host = container.querySelector('[aria-label="Rendered mathematical expression"]');
    expect(host).toBeEmptyDOMElement();

    await act(async () => release());
    await waitFor(() => expect(container.querySelector('.katex-display')).toBeInTheDocument());
  });

  it('G6: a block unmounted before KaTeX arrives writes nothing', async () => {
    const { adapter, release } = deferredAdapter();
    const { container, unmount } = render(
      <KaTeXBlock lessonId="demo" sectionId="math" adapter={adapter} source={{ sourceId: 'gone', tex: 'y', displayMode: false }} />,
    );
    const host = container.querySelector('[aria-label="Rendered mathematical expression"]') as HTMLElement;

    unmount();
    await act(async () => release());
    expect(host.innerHTML).toBe('');
  });
});
