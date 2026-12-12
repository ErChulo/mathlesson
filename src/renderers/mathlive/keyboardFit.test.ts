import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKeyboardFit } from './keyboardFit';

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
});

describe('fitting the page to the math keyboard', () => {
  it('reserves room for the keyboard and scrolls the field into view', () => {
    const field = document.createElement('math-field');
    field.tabIndex = 0;
    field.scrollIntoView = vi.fn();
    document.body.append(field);
    field.focus();

    createKeyboardFit()(218);

    expect(document.documentElement.style.getPropertyValue('--keyboard-inset')).toBe('218px');
    expect(field.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('marks the page while the keyboard is up', () => {
    const fit = createKeyboardFit();
    fit(218);
    expect(document.documentElement.dataset.keyboard).toBe('open');
    fit(0);
    expect(document.documentElement.dataset.keyboard).toBeUndefined();
  });

  it('scrolls a field that takes focus after the keyboard opened', () => {
    const field = document.createElement('math-field');
    field.tabIndex = 0;
    field.scrollIntoView = vi.fn();
    document.body.append(field);

    createKeyboardFit()(218);
    field.focus();

    expect(field.scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
  });

  it('adds nothing to the page: the keyboard works upright, so there is no notice', () => {
    createKeyboardFit()(218);

    expect(document.body).toBeEmptyDOMElement();
  });
});
