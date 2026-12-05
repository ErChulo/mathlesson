import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MOBILE_BREAKPOINT_PX, mobileMediaQuery } from './breakpoints';

describe('mobile breakpoint', () => {
  it('equals every max-width @media value in app.css (CSS cannot read the JS constant)', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    const values = [...css.matchAll(/@media[^{]*max-width:\s*(\d+)px/g)].map((match) => Number(match[1]));

    expect(values.length).toBeGreaterThan(0);
    expect(new Set(values)).toEqual(new Set([MOBILE_BREAKPOINT_PX]));
    expect(mobileMediaQuery).toBe(`(max-width: ${MOBILE_BREAKPOINT_PX}px)`);
  });
});
