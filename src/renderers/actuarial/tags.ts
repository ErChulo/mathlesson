// The IAN components' 16 tag names. No imports: the KaTeX chunk reads this too, and must not be
// joined to the library's loader (gate G6).
export const ACTUARIAL_TAGS: readonly string[] = [
  'angl', 'roof', 'preced', 'twolet', 'symb', 'ax', 'annuity', 'sx', 'ex', 'px', 'qx', 'lx', 'dx', 'vx', 'wx', 'math',
].map((tag) => `act-${tag}`);

export const ACTUARIAL_SELECTOR = ACTUARIAL_TAGS.join(',');
