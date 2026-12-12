// What the page does when the math keyboard opens or changes height.

function rotateTip(dismiss: () => void): HTMLElement {
  const tip = document.createElement('div');
  tip.className = 'rotate-hint';
  tip.setAttribute('role', 'status');
  const text = document.createElement('span');
  text.textContent = 'Turn your phone sideways for a wider keyboard.';
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Dismiss';
  // Keep the focus, and so the caret, in the field being typed in.
  button.addEventListener('pointerdown', (event) => event.preventDefault());
  button.addEventListener('click', dismiss);
  tip.append(text, button);
  return tip;
}

/**
 * Returns the handler for the keyboard's height. The tip is v4.9.22's "rotate your phone" hint;
 * app.css shows it only on a phone held upright.
 */
export function createKeyboardFit() {
  let dismissed = false;
  const tip = rotateTip(() => {
    dismissed = true;
    tip.hidden = true;
  });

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
    if (!tip.isConnected) document.body.append(tip);
    tip.hidden = dismissed || height === 0;
    reveal();
  };
}
