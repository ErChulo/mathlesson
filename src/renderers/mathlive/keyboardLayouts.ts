// The math keyboard's tabs. MathLive's own numeric tab draws its fraction key as "÷", so the
// keyboard opens on a tab of templates that look like what they insert (ADR-0020).

const key = (latex: string, extra?: { class?: string; tooltip?: string; label?: string }) => ({ latex, ...extra });

const templates = {
  label: '▢/▢',
  tooltip: 'Fractions, powers and roots',
  rows: [
    [key('\\frac{#@}{#?}', { class: 'ml-frac-key' }), key('#@^2'), key('#@^{#?}'), key('#@_{#?}'), key('\\sqrt{#0}'), key('\\sqrt[#?]{#0}'), key('\\left(#0\\right)'), key('\\left|#0\\right|')],
    ['[7]', '[8]', '[9]', '[+]', key('x'), key('y'), key('n'), key('\\pi')],
    ['[4]', '[5]', '[6]', '[-]', '[*]', '[=]', key('e^{#?}'), key('\\ln')],
    ['[1]', '[2]', '[3]', '[0]', '[.]', '[left]', '[right]', '[backspace]'],
  ],
};

/**
 * The tab for answers in actuarial notation (ADR-0040): one key for each corner of the symbol and each
 * accent, so the student builds `{}_{5}p_{x}` or `\ddot{a}_{x:\overline{n|}}` without knowing the TeX.
 * The field shows TeX; the notation itself is drawn under it by the owner's components.
 */
export const actuarialLayout = {
  label: 'A\u2093',
  tooltip: 'Actuarial notation',
  rows: [
    [key('A_{#?}'), key('a_{#?}'), key('s_{#?}'), key('E_{#?}'), key('p_{#?}'), key('q_{#?}'), key('\\ell_{#?}'), key('d_{#?}')],
    [
      key('V_{#?}'),
      key('W_{#?}'),
      key('\\ddot{#@}', { tooltip: 'Due: two dots over the letter' }),
      key('\\bar{#@}', { tooltip: 'Continuous: a bar over the letter' }),
      key('\\tilde{#@}', { tooltip: 'Paid-up: a tilde over the letter' }),
      key('\\mathring{#@}', { tooltip: 'Complete: a ring over the letter' }),
      key('\\overline{#?|}', { tooltip: 'The angle round a term: n|' }),
      key('\\left(#?#?\\right)', { tooltip: 'A two-letter symbol, such as (Ia)' }),
    ],
    [
      key('{}_{#?}', { label: '↙', tooltip: 'Lower left: duration or deferral' }),
      key('{}^{#?}', { label: '↖', tooltip: 'Upper left' }),
      key('_{#?}', { label: '↘', tooltip: 'Lower right: the status' }),
      key('^{#?}', { label: '↗', tooltip: 'Upper right: frequency, such as (12)' }),
      key('\\overset{#?}{#?}', { tooltip: 'A mark over a status, such as 1 over x' }),
      key('\\underset{#?}{#?}', { tooltip: 'A mark under a status' }),
      '[left]',
      '[right]',
    ],
    [key('x'), key('y'), key('n'), key('t'), key('m'), key(':'), key('(12)'), '[backspace]'],
  ],
};

/** The template tab, then the tabs v4.9.22 had. */
export const keyboardLayouts = [templates, 'numeric', 'symbols', 'alphabetic', 'greek'];
