import { useEffect } from 'react';

/** Where an arrow key already means something: typing, choosing, or scrolling a focused region. */
const USES_ARROWS = 'input, textarea, select, math-field, [contenteditable], [tabindex]:not(button), .jxgbox';

/** Right and down go to the next section, left and up to the one before, as in v4.9.22. */
const STEPS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export function useArrowNavigation(step: (by: 1 | -1) => void) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!Object.hasOwn(STEPS, event.key)) return;
      if (event.target instanceof Element && event.target.closest(USES_ARROWS)) return;
      event.preventDefault();
      step(STEPS[event.key]);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step]);
}
