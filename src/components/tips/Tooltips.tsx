// One tooltip for the whole page: any element with data-tip gets it, on hover and on keyboard focus.
// It can be dismissed with Escape, pointed at, and stays until left (WCAG 1.4.13).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { STUDENT_TIPS, TIPS } from './tips';

const ID = 'ml-tip';
/** The pointer must rest this long, so that tips do not flash while it crosses the page. */
const SHOW_AFTER = 450;
/** Time to cross the gap from the button to its tip. */
const HIDE_AFTER = 120;

function describe(element: Element, on: boolean) {
  const others = (element.getAttribute('aria-describedby') ?? '').split(' ').filter((id) => id && id !== ID);
  const ids = on ? [...others, ID] : others;
  if (ids.length) element.setAttribute('aria-describedby', ids.join(' '));
  else element.removeAttribute('aria-describedby');
}

/** Focus that came from the keyboard. A browser that cannot tell shows the tip. */
function keyboardFocus(element: Element) {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * Under the button, or over it when there is no room, and never past an edge of the window. A
 * sidebar entry has it alongside, so that the next entry is not covered.
 */
function place(tip: HTMLElement, target: Element) {
  const at = target.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = tip;
  const gap = parseFloat(getComputedStyle(tip).marginTop) || 0;
  const viewport = document.documentElement;
  if (target.closest('.sidebar') && at.right + width + 2 * gap <= viewport.clientWidth) {
    tip.style.left = `${at.right + gap}px`;
    tip.style.top = `${Math.max(0, at.top + (at.height - height) / 2 - gap)}px`;
    return;
  }
  const left = Math.max(gap, Math.min(at.left + (at.width - width) / 2, viewport.clientWidth - width - gap));
  const below = at.bottom + gap;
  const top = below + height + gap > viewport.clientHeight ? at.top - height - 2 * gap : at.bottom;
  tip.style.left = `${left}px`;
  tip.style.top = `${Math.max(0, top)}px`;
}

const owner = (target: EventTarget | null) => (target instanceof Element ? target.closest('[data-tip]') : null);

export default function Tooltips({ student }: { student?: boolean }) {
  const [target, setTarget] = useState<Element | null>(null);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    let current: Element | null = null;
    const later = (run: () => void, after: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(run, after);
    };
    const hide = () => {
      window.clearTimeout(timer);
      if (current) describe(current, false);
      current = null;
      setTarget(null);
    };
    const show = (element: Element) => {
      if (!element.isConnected) return;
      if (current && current !== element) describe(current, false);
      current = element;
      describe(element, true);
      setTarget(element);
    };
    const over = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      if (box.current?.contains(event.target as Node)) {
        window.clearTimeout(timer);
        return;
      }
      const element = owner(event.target);
      if (!element) return;
      if (element === current) window.clearTimeout(timer);
      else later(() => show(element), SHOW_AFTER);
    };
    const out = (event: PointerEvent) => {
      const to = event.relatedTarget as Node | null;
      const from = owner(event.target) ?? (box.current?.contains(event.target as Node) ? current : null);
      if (!from || (to && (from.contains(to) || box.current?.contains(to)))) return;
      later(hide, HIDE_AFTER);
    };
    const focus = (event: FocusEvent) => {
      const element = owner(event.target);
      if (element && keyboardFocus(element)) later(() => show(element), 0);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    // The tip follows its button: keyboard focus often scrolls the page just as the tip appears.
    const scroll = () => {
      if (current && box.current) place(box.current, current);
    };
    const listeners = [
      ['pointerover', over],
      ['pointerout', out],
      ['focusin', focus],
      ['focusout', hide],
      ['keydown', key],
      ['click', hide],
      ['scroll', scroll],
    ] as Array<[string, EventListener]>;
    listeners.forEach(([name, run]) => document.addEventListener(name, run, true));
    return () => {
      hide();
      listeners.forEach(([name, run]) => document.removeEventListener(name, run, true));
    };
  }, []);

  useLayoutEffect(() => {
    if (box.current && target) place(box.current, target);
  }, [target]);

  if (!target?.isConnected) return null;
  const key = target.getAttribute('data-tip') ?? '';
  if (!Object.hasOwn(TIPS, key)) return null;
  return createPortal(
    <div ref={box} id={ID} role="tooltip" className="tooltip">
      {(student && STUDENT_TIPS[key]) || TIPS[key]}
    </div>,
    target.closest('dialog') ?? document.body,
  );
}
