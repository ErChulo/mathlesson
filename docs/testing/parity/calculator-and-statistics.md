# Calculator and Statistics, side by side (2026-12-18)

Tools: `node tools/parity/compare-apps.mjs calculator` (162 cases) and `node tools/parity/compare-apps.mjs statistics` (55 cases).

## Calculator

Every operation (evaluate, simplify, expand, factor, differentiate, integrate, solve, substitute, latex) on 18 inputs:
polynomials, trig, exponentials, a fraction, plain numbers, units, an equation, two variables, a substitution, empty and
blank input, a missing bracket, division by zero, an unknown function, LaTeX typed in.

Fixed (test first, `calculate.test.ts`): **simplify and expand on an equation** lost the `=0`. The old app keeps the
equation (`-4+x^2=0`). The new one now does too.

Same value, written another way (term order, `1/(1+x^2)` as `(1+x^2)^-1`): not counted as a difference. The tool checks
the value at three points.

Differences that stay, with the reason:

- `e^(2x)`: the old app turns `e` into a fraction of two big numbers and gives nonsense. The new one gives `e^(2*x)`.
- Factor, differentiate, integrate on an equation: the old app stops with an internal error ("isConstant is not a
  function"). The new one works on left minus right.
- Integrals of `(x+1)^3` and `sin(x)*cos(x)`: both apps give a right answer; they differ by a constant.
- `solve` shows the answers in braces `{-1, -2}`; the old app used square brackets `[-1,-2]`. The old app also answers
  `[0]` for `solve sqrt(-4)` and `solve foo(3)`; the new one gives no solution. The old one ignores substitutions in
  `solve`; the new one applies them.
- `factor 2+3*4`: the old app gives 14, the new one `2*7`.
- Error wording ("Missing closed bracket" / "Missing closing bracket", "Division by zero not allowed!" / "Division by
  zero is not defined!") comes from the libraries. The old file loads them without a version; the new app pins them.
- LaTeX typed into a text operation (`\frac{x}{2}` in simplify): the old app answers `frac`, which is wrong. The new
  one says the character is not supported.
- `latex` of `1/0`: the old app gives `\frac{1}{0}`; the new one reports division by zero.

## Statistics

Descriptive on 10 data sets, every distribution (normal, exponential, gamma, binomial, Poisson) with good and bad
parameters, simulations, regression on 8 data sets, life table on 5.

Result: the result tables are identical in 51 of 55 cases. The other 4 are bad input where the new app is clearer:

- one data value: the old app says "sampleVariance requires at least two data points" and shows nothing; the new one
  shows the summary.
- no data: the new app says "Enter numeric data." / "Enter qx values."
- regression with all x equal: the old app shows no table and no message; the new one says "The x values must not all
  be the same."

Simulations are random. Only their row labels were compared; the seeded runs were compared earlier.
