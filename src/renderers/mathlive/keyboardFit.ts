// What the page does when the math keyboard opens or changes height.

/** Returns the handler for the keyboard's height. */
export function createKeyboardFit() {
  let open = 0;
  const reveal = () => {
    const field = document.activeElement;
    if (open && field?.tagName === 'MATH-FIELD') field.scrollIntoView({ block: 'nearest' });
  };
  // The keyboard opens on the press, before the field has the focus.
  document.addEventListener('focusin', reveal);

  return (height: number) => {
    open = height;
    document.documentElement.style.setProperty('--keyboard-inset', `${height}px`);
    if (height) document.documentElement.dataset.keyboard = 'open';
    else delete document.documentElement.dataset.keyboard;
    reveal();
  };
}
