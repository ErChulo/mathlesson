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
const actuarial = {
  label: 'A\u2093',
  tooltip: 'Actuarial notation',
  rows: [
    [key('A_{#?}', { tooltip: 'A: life insurance' }), key('a_{#?}', { tooltip: 'a: life annuity' }), key('s_{#?}', { tooltip: 's: accumulated annuity' }), key('E_{#?}', { tooltip: 'E: pure endowment' }), key('p_{#?}', { tooltip: 'p: survival probability' }), key('q_{#?}', { tooltip: 'q: mortality probability' }), key('\\ell_{#?}', { tooltip: 'l: lives surviving' }), key('d_{#?}', { tooltip: 'd: deaths' })],
    [
      key('V_{#?}', { tooltip: 'V: benefit reserve' }),
      key('W_{#?}', { tooltip: 'W: paid-up insurance benefit' }),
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
      '[left]',
      '[right]',
    ],
    [key('x'), key('y'), key('n'), key('t'), key('m'), key(':', { tooltip: 'Colon between the lives of a status' }), key('(12)', { tooltip: 'Frequency: twelve times a year' }), '[backspace]'],
  ],
};

/**
 * The tab for the status under a symbol (ADR-0041): the roof over a joint status, the bar over one, and a precedence
 * number over or under a status. They wrap the selection, so a student can type `xy` and then put a roof over it.
 */
const status = {
  label: 'x̂y',
  tooltip: 'Roof and precedence',
  rows: [
    [
      key('\\overgroup{#@}', { tooltip: 'Roof over a joint status, such as xy' }),
      key('\\overline{#@}', { tooltip: 'Bar over a joint status' }),
      key('\\overset{1}{#@}', { tooltip: 'Precedence 1 above the status' }),
      key('\\overset{2}{#@}', { tooltip: 'Precedence 2 above the status' }),
      key('\\underset{1}{#@}', { tooltip: 'Precedence 1 below the status' }),
      key('\\underset{2}{#@}', { tooltip: 'Precedence 2 below the status' }),
      key('\\overset{#?}{#@}', { tooltip: 'Another number above the status' }),
      key('\\underset{#?}{#@}', { tooltip: 'Another number below the status' }),
    ],
    [key('x'), key('y'), key('z'), key('n'), key(':', { tooltip: 'Colon between the lives of a status' }), key('\\overline{#?|}', { tooltip: 'The angle round a term: n|' }), '[left]', '[right]'],
    ['[1]', '[2]', '[3]', '[4]', '[5]', key('(12)', { tooltip: 'Frequency: twelve times a year' }), key('t'), '[backspace]'],
  ],
};

export const actuarialLayouts = [actuarial, status];

/** The template tab, then the tabs v4.9.22 had. */
export const keyboardLayouts = [templates, 'numeric', 'symbols', 'alphabetic', 'greek'];
