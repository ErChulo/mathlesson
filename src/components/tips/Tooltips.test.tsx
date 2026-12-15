import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Tooltips from './Tooltips';
import { TIPS } from './tips';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const wait = (ms = 1000) => act(() => vi.advanceTimersByTime(ms));

function setup() {
  render(
    <>
      <button type="button" data-tip="save" aria-describedby="other">
        <span>Save</span>
      </button>
      <button type="button" data-tip="toc">
        Contents
      </button>
      <Tooltips />
    </>,
  );
  return { save: screen.getByRole('button', { name: 'Save' }), toc: screen.getByRole('button', { name: 'Contents' }) };
}

describe('Tooltips', () => {
  it('shows a button’s text after the pointer rests on it, and describes the button with it', () => {
    const { save } = setup();
    fireEvent.pointerOver(save.querySelector('span')!);
    expect(screen.queryByRole('tooltip')).toBeNull();
    wait();
    const tip = screen.getByRole('tooltip');
    expect(tip.textContent).toBe(TIPS.save);
    expect(save.getAttribute('aria-describedby')).toBe(`other ${tip.id}`);
  });

  it('goes away when the pointer leaves, and gives the description back', () => {
    const { save } = setup();
    fireEvent.pointerOver(save);
    wait();
    fireEvent.pointerOut(save, { relatedTarget: document.body });
    wait();
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(save.getAttribute('aria-describedby')).toBe('other');
  });

  it('stays while the pointer moves onto it', () => {
    const { save } = setup();
    fireEvent.pointerOver(save);
    wait();
    const tip = screen.getByRole('tooltip');
    fireEvent.pointerOut(save, { relatedTarget: tip });
    fireEvent.pointerOver(tip);
    wait();
    expect(screen.getByRole('tooltip')).toBe(tip);
  });

  it('shows on keyboard focus and closes on Escape', () => {
    const { toc } = setup();
    act(() => toc.focus());
    wait();
    expect(screen.getByRole('tooltip').textContent).toBe(TIPS.toc);
    fireEvent.keyDown(toc, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
    expect(toc.hasAttribute('aria-describedby')).toBe(false);
  });

  it('survives the page scrolling, as it does when focus brings a button into view', () => {
    const { toc } = setup();
    act(() => toc.focus());
    fireEvent.scroll(document);
    wait();
    expect(screen.getByRole('tooltip').textContent).toBe(TIPS.toc);
    fireEvent.scroll(document);
    expect(screen.getByRole('tooltip')).toBeTruthy();
  });

  it('closes when the button is pressed', () => {
    const { toc } = setup();
    fireEvent.pointerOver(toc);
    wait();
    fireEvent.click(toc);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('does not show for a touch', () => {
    const { toc } = setup();
    // jsdom has no PointerEvent, so the kind of pointer is added by hand.
    fireEvent(toc, Object.assign(createEvent.pointerOver(toc), { pointerType: 'touch' }));
    wait();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('is drawn inside an open dialog, so that it is not under it', () => {
    render(
      <>
        <dialog open>
          <button type="button" data-tip="toc">
            In dialog
          </button>
        </dialog>
        <Tooltips />
      </>,
    );
    fireEvent.pointerOver(screen.getByRole('button', { name: 'In dialog' }));
    wait();
    expect(screen.getByRole('tooltip').closest('dialog')).not.toBeNull();
  });
});
