import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Lesson } from '../lessons/types';
import DeckPage from './DeckPage';

const reveal = vi.hoisted(() => ({ handlers: new Map<string, (event: { indexh: number }) => void>(), options: {} as Record<string, unknown> }));
vi.mock('reveal.js', () => ({
  default: class {
    constructor(_element: Element, options: Record<string, unknown>) {
      reveal.options = options;
    }
    on(type: string, handler: (event: { indexh: number }) => void) {
      reveal.handlers.set(type, handler);
    }
    initialize() {
      return Promise.resolve();
    }
    getIndices() {
      return { h: 0 };
    }
    layout() {}
    destroy() {}
  },
}));

const lesson: Lesson = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'Deck',
  audio: { src: '', label: '' },
  sections: [{ id: 'a', label: 'A', content: '<h2>First</h2><!-- slide --><h2>Second</h2>' }],
  quiz: [],
};

describe('deck page (EXP-005)', () => {
  // reveal.css hides every slide that Reveal (mocked here) has not marked as current.
  it('draws a slide when it is first shown, and keeps it', async () => {
    const { container } = render(<DeckPage lesson={lesson} />);
    expect(container.querySelectorAll('.slides > section')).toHaveLength(3);
    expect(await screen.findByRole('heading', { name: 'Deck', hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'First', hidden: true })).toBeNull();

    await act(async () => reveal.handlers.get('slidechanged')!({ indexh: 1 }));
    expect(screen.getByRole('heading', { name: 'First', hidden: true })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Deck', hidden: true })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Second', hidden: true })).toBeNull();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('leaves the keys to a field that is being typed in', () => {
    render(<DeckPage lesson={lesson} />);
    const condition = reveal.options.keyboardCondition as () => boolean;
    const field = document.createElement('math-field');
    field.tabIndex = 0;
    document.body.append(field);

    expect(condition()).toBe(true);
    field.focus();
    expect(condition()).toBe(false);
    field.remove();
  });
});
