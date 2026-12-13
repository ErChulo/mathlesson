import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { startUxStats } from './start';

let stop: () => void;
beforeEach(async () => {
  vi.stubGlobal('localStorage', createMemoryStorage());
  document.body.innerHTML = '<button>Quiz</button><textarea aria-label="My notes"></textarea>';
  await act(async () => {
    stop = startUxStats();
  });
});
afterEach(() => {
  act(() => stop());
  vi.unstubAllGlobals();
});

const open = () => fireEvent.keyDown(document.body, { key: 'T', shiftKey: true });

describe('the UX Stats dashboard', () => {
  it('records clicks but no typed text, and opens with Shift+T or its button', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Quiz' }));
    fireEvent.change(screen.getByLabelText('My notes'), { target: { value: 'private words' } });
    act(() => void open());

    const dialog = await screen.findByRole('dialog', { name: 'UX Stats' });
    expect(within(dialog).getByRole('cell', { name: 'Quiz' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Recent events' }));
    expect(dialog).not.toHaveTextContent('private words');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'UX Stats' }));
    expect(screen.getByRole('dialog', { name: 'UX Stats' })).toBeInTheDocument();
  });

  it('leaves Shift+T alone while typing', () => {
    fireEvent.keyDown(screen.getByLabelText('My notes'), { key: 'T', shiftKey: true });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
