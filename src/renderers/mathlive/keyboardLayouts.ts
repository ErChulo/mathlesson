// The math keyboard's tabs. MathLive's own numeric tab draws its fraction key as "÷", so the
// keyboard opens on a tab of templates that look like what they insert (ADR-0020).

const key = (latex: string, extra?: { class: string }) => ({ latex, ...extra });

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

/** The template tab, then the tabs v4.9.22 had. */
export const keyboardLayouts = [templates, 'numeric', 'symbols', 'alphabetic', 'greek'];
