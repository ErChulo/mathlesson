/**
 * The one mobile breakpoint. CSS cannot read a custom property inside @media, so app.css
 * repeats this value; src/design/breakpoints.test.ts checks that they are equal.
 */
export const MOBILE_BREAKPOINT_PX = 780;
export const mobileMediaQuery = `(max-width: ${MOBILE_BREAKPOINT_PX}px)`;
