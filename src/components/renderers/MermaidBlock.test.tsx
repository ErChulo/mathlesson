import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createMermaidAdapter, type MermaidRenderer } from '../../renderers/mermaid/mermaidAdapter';
import { tokenPalettes } from '../../test/palettes';
import { MermaidBlock } from './MermaidBlock';

function createTestAdapter() {
  const renderer: MermaidRenderer = {
    initialize: () => undefined,
    render: (id, source) => ({ svg: `<svg data-render-id="${id}" data-render-length="${source.length}"></svg>` }),
  };
  return createMermaidAdapter(renderer);
}

describe('MermaidBlock', () => {
  it('mounts rendered Mermaid output without exposing raw source on the DOM host', async () => {
    const { container } = render(
      <MermaidBlock
        adapter={createTestAdapter()}
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-mermaid', diagramId: 'test-mermaid', source: 'flowchart LR\n  A --> B' }}
        theme="dark"
      />,
    );

    await waitFor(() => expect(container.querySelector('svg[data-render-id="test-mermaid"]')).toBeInTheDocument());
    expect(container.querySelector('[data-source-id="test-mermaid"]')).not.toHaveAttribute('data-source-mermaid');
  });

  it('names the diagram with a role that may carry a name', () => {
    render(
      <MermaidBlock
        adapter={createTestAdapter()}
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-mermaid', diagramId: 'test-mermaid', source: 'flowchart LR\n  A --> B' }}
        theme="dark"
      />,
    );
    expect(screen.getByRole('group', { name: 'Rendered Mermaid diagram' })).toBeInTheDocument();
  });

  it('rerenders when source changes', async () => {
    const adapter = createTestAdapter();
    const firstSource = 'flowchart LR\n  A --> B';
    const nextSource = 'flowchart LR\n  A --> C --> D';
    const { container, rerender } = render(
      <MermaidBlock
        adapter={adapter}
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-mermaid', diagramId: 'test-mermaid', source: firstSource }}
        theme="dark"
      />,
    );

    await waitFor(() =>
      expect(container.querySelector(`svg[data-render-length="${firstSource.length}"]`)).toBeInTheDocument(),
    );

    rerender(
      <MermaidBlock
        adapter={adapter}
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'test-mermaid', diagramId: 'test-mermaid', source: nextSource }}
        theme="dark"
      />,
    );

    await waitFor(() =>
      expect(container.querySelector(`svg[data-render-length="${nextSource.length}"]`)).toBeInTheDocument(),
    );
  });

  it('renders a safe fallback diagnostic without exposing invalid Mermaid source on the DOM host', async () => {
    const { container } = render(
      <MermaidBlock
        adapter={createTestAdapter()}
        lessonId="demo"
        sectionId="math-renderers"
        source={{ sourceId: 'broken-mermaid', diagramId: 'broken-mermaid', source: 'not a diagram raw-secret' }}
        theme="dark"
      />,
    );

    expect(await screen.findByRole('status')).toHaveTextContent('Mermaid source must start with a known diagram type.');
    expect(container.querySelector('[data-source-id="broken-mermaid"]')).not.toHaveAttribute('data-source-mermaid');
    expect(container.querySelector('[aria-label="Rendered Mermaid diagram"]')).toHaveTextContent(
      'Mermaid diagram could not be rendered.',
    );
    expect(container).not.toHaveTextContent('raw-secret');
  });
});

describe('MermaidBlock theme (gate G5)', () => {
  afterEach(() => document.documentElement.removeAttribute('data-theme'));

  it('a theme toggle re-renders the diagram with the token palette of the new theme', async () => {
    const configs: Array<{ themeVariables: { textColor: string } }> = [];
    const renderer: MermaidRenderer = {
      initialize: (config) => configs.push(config as (typeof configs)[number]),
      render: (id) => ({ svg: `<svg data-render-id="${id}"></svg>` }),
    };
    const adapter = createMermaidAdapter(renderer);
    const props = { adapter, lessonId: 'demo', sectionId: 'math-renderers', source: { sourceId: 'm', diagramId: 'm', source: 'flowchart LR\n  A --> B' } };

    document.documentElement.dataset.theme = 'dark';
    const { rerender } = render(<MermaidBlock {...props} theme="dark" />);
    await waitFor(() => expect(configs).toHaveLength(1));
    expect(configs[0].themeVariables.textColor).toBe(tokenPalettes.dark.text);

    document.documentElement.dataset.theme = 'light';
    rerender(<MermaidBlock {...props} theme="light" />);
    await waitFor(() => expect(configs).toHaveLength(2));
    expect(configs[1].themeVariables.textColor).toBe(tokenPalettes.light.text);
  });
});
