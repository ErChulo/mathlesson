// The notes page (ADR-0034): a sheet over the lesson page. Dragging covers or uncovers, and never
// makes anything narrower.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SectionNotes from './SectionNotes';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** jsdom has no layout: give the page a width, then render the sheet inside it. */
function sheet({ width = 1000, position, text = '' }: { width?: number; position?: number; text?: string } = {}) {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  const onPosition = vi.fn();
  const onChange = vi.fn();
  const view = render(
    <main className="content">
      <SectionNotes text={text} onChange={onChange} position={position} onPosition={onPosition} />
    </main>,
  );
  const page = view.container.querySelector<HTMLElement>('.content')!;
  return { ...view, page, onPosition, onChange };
}

const edge = () => screen.getByRole('separator');
const now = () => Number(edge().getAttribute('aria-valuenow'));
const px = (page: HTMLElement) => page.style.getPropertyValue('--spread-edge');
const pointer = (type: string, clientX = 0, clientY = 0) => fireEvent(edge(), new MouseEvent(type, { bubbles: true, clientX, clientY }));

describe('two pages side by side', () => {
  it('lays the notes over the right of the page, at 5 parts to 4', () => {
    const { page } = sheet();
    expect(page).toHaveClass('spread');
    expect(edge()).toHaveAttribute('aria-orientation', 'vertical');
    expect(edge()).toHaveAccessibleName('Lesson and notes divider');
    expect(now()).toBe(56);
    expect(px(page)).toBe('556px');
  });

  it('moves with the arrows, and reaches a strip at each end that a button brings back', () => {
    const { onPosition, page } = sheet();
    fireEvent.keyDown(edge(), { key: 'ArrowLeft' });
    expect(onPosition).toHaveBeenLastCalledWith(expect.closeTo((1000 * 1.25) / 2.25 / 1000 - 0.04, 3));

    fireEvent.keyDown(edge(), { key: 'Home' });
    expect(onPosition).toHaveBeenLastCalledWith(0.056);
    fireEvent.keyDown(edge(), { key: 'End' });
    expect(onPosition).toHaveBeenLastCalledWith(0.944);
    fireEvent.keyDown(edge(), { key: 'Enter' });
    expect(onPosition).toHaveBeenLastCalledWith(undefined);
    expect(page).toHaveClass('spread');
  });

  it('shows a button on whichever page is tucked away', () => {
    const notes = sheet({ position: 0.944 });
    fireEvent.click(screen.getByRole('button', { name: 'Show notes' }));
    expect(notes.onPosition).toHaveBeenCalledWith(undefined);
    expect(screen.queryByRole('button', { name: 'Show lesson' })).toBeNull();
    notes.unmount();

    sheet({ position: 0.056 });
    expect(screen.getByRole('button', { name: 'Show lesson' })).toBeInTheDocument();
  });

  it.each([['Show lesson', 56 / 1172], ['Show notes', (1172 - 56) / 1172]])('offers %s from a rounded stored position', (name, share) => {
    sheet({ width: 1172, position: Number(share.toFixed(3)) });
    expect(screen.getByRole('button', { name })).toBeInTheDocument();
  });

  it('follows a drag, keeps it on release, and snaps to the strip near an end', () => {
    const { onPosition, page } = sheet();
    pointer('pointerdown', 556);
    pointer('pointermove', 300);
    expect(px(page)).toBe('300px');
    expect(onPosition).not.toHaveBeenCalled();
    pointer('pointerup', 300);
    expect(onPosition).toHaveBeenLastCalledWith(0.3);

    pointer('pointerdown', 300);
    pointer('pointermove', 100);
    pointer('pointerup', 100);
    expect(onPosition).toHaveBeenLastCalledWith(0.056);
  });

  it('returns to the start on a double click, and ignores a stored position out of range', () => {
    const { onPosition } = sheet({ position: 7 });
    expect(now()).toBe(56);
    fireEvent.doubleClick(edge());
    expect(onPosition).toHaveBeenLastCalledWith(undefined);
  });

  it('leaves no layout behind when it goes', () => {
    const { page, unmount, rerender } = sheet();
    rerender(<main className="content" />);
    expect(page).not.toHaveClass('spread');
    expect(px(page)).toBe('');
    unmount();
  });
});

describe('one page: a sheet pulled up from the bottom', () => {
  it('starts closed, opens halfway on a press and closes on the next', () => {
    const { page } = sheet({ width: 390 });
    expect(page).toHaveClass('sheeted');
    expect(edge()).toHaveAttribute('aria-orientation', 'horizontal');
    expect(edge()).toHaveAccessibleName('My notes sheet');
    const closed = now();

    pointer('pointerdown', 0, 700);
    pointer('pointerup', 0, 700);
    expect(now()).toBeGreaterThan(50);
    pointer('pointerdown', 0, 300);
    pointer('pointerup', 0, 300);
    expect(now()).toBe(closed);
  });

  it('moves with the arrows, up to the whole window but for a strip', () => {
    const { page } = sheet({ width: 390 });
    const height = () => parseFloat(page.style.getPropertyValue('--sheet-height'));
    fireEvent.keyDown(edge(), { key: 'ArrowUp' });
    expect(height()).toBe(116);
    fireEvent.keyDown(edge(), { key: 'End' });
    expect(height()).toBe(window.innerHeight - 56);
    fireEvent.keyDown(edge(), { key: 'Home' });
    expect(height()).toBe(56);
  });

  it('opens when the note field gets focus', () => {
    sheet({ width: 390 });
    const closed = now();
    fireEvent.focus(screen.getByRole('textbox', { name: 'My notes' }));
    expect(now()).toBeGreaterThan(closed);
  });
});

describe('the note itself', () => {
  it('is always there, counted and cleared only after asking', () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    const { onChange } = sheet({ text: 'mine' });
    expect(screen.getByText('4 chars')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear notes' }));
    expect(confirm).toHaveBeenCalledWith('Clear notes for this section?');
    expect(onChange).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Clear notes' }));
    expect(onChange).toHaveBeenCalledWith('');
  });
});

describe('"My notes" opens and closes (v4.9.22)', () => {
  it('folds the note away and brings it back with its text', () => {
    sheet({ text: 'kept' });
    const toggle = screen.getByRole('button', { name: 'My notes' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('textbox', { name: 'My notes' })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(screen.getByRole('textbox', { name: 'My notes' })).toHaveValue('kept');
  });

  it('leaves the note alone on one page, where the sheet itself opens and closes', () => {
    sheet({ width: 400 });
    expect(screen.queryByRole('button', { name: 'My notes' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'My notes' })).toBeInTheDocument();
  });
});
