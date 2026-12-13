// Learner controls of v4.9.22 that the control inventory found missing (items 4, 5 and 10).
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import CalculatorPanel from '../components/panels/CalculatorPanel';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const notes = () => screen.getByRole('textbox', { name: 'My notes' });
const disclosure = () => screen.getByText('My notes', { selector: 'summary' }).closest('details')!;
const ready = () => screen.findByRole('textbox', { name: 'My notes' }, { timeout: 20_000 });
const clear = () => fireEvent.click(screen.getByRole('button', { name: 'Clear notes' }));

describe('section notes', () => {
  it('start closed when empty, and count what is typed', async () => {
    render(<App />);
    await ready();
    expect(disclosure().open).toBe(false);
    expect(screen.getByText('Start typing to save automatically')).toBeInTheDocument();
    fireEvent.change(notes(), { target: { value: 'four' } });
    expect(screen.getByText('4 chars')).toBeInTheDocument();
  });

  it('start open when there are notes', async () => {
    storage.setItem(storageKeys.notes('demo'), JSON.stringify({ 'demo-overview': 'kept' }));
    render(<App />);
    await ready();
    expect(disclosure().open).toBe(true);
  });

  it('are cleared after asking, and kept when the question is declined', async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    render(<App />);
    fireEvent.change(await ready(), { target: { value: 'mine' } });
    clear();
    expect(confirm).toHaveBeenCalledWith('Clear notes for this section?');
    expect(notes()).toHaveValue('mine');
    confirm.mockReturnValue(true);
    clear();
    expect(notes()).toHaveValue('');
  });
});

describe('table of contents', () => {
  it('shows how much is done and read, and numbers the sections', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Mark as done' }));
    fireEvent.click(screen.getByRole('button', { name: 'Table of contents' }));
    expect(await screen.findByRole('img', { name: '20% of sections completed' })).toBeInTheDocument();
    expect(screen.getByText('1 of 5 sections read · 1 completed')).toBeInTheDocument();
    expect(screen.getByText('Section 1 of 5')).toBeInTheDocument();
  });
});

describe('calculator keyboard', () => {
  it.each(['ctrlKey', 'metaKey'])('runs with %s and Enter', async (modifier) => {
    render(<CalculatorPanel />);
    const input = screen.getByLabelText('Expression or equation');
    fireEvent.change(input, { target: { value: '6*7' } });
    fireEvent.keyDown(input, { key: 'Enter', [modifier]: true });
    expect(await screen.findByText('Done.')).toBeInTheDocument();
  });
});
