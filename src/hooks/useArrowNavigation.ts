import { useEffect } from 'react';

/** Where an arrow key already means something: typing, choosing, or scrolling a focused region. */
const USES_ARROWS = 'input, textarea, select, math-field, [contenteditable], [tabindex]:not(button), .jxgbox';

/**
 * Left and right arrows move between sections, as in v4.9.22. It also took up and down, which
 * stopped the page from scrolling by keyboard, so those are left to the browser.
 */
export function useArrowNavigation(step: (by: 1 | -1) => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (event.target instanceof Element && event.target.closest(USES_ARROWS)) return;
      step(event.key === 'ArrowRight' ? 1 : -1);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step]);
}
