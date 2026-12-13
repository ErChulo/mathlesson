// Answers a student might type. [expected, [inputs]]
const R = String.raw;
// [expected, [student inputs...]]
export const CORPUS = [
  [R`x+1`, [R`x+1`, R`1+x`, R`x + 1`, R`x+2`, R`x+1.0`, R`y+1`, R`(x+1)`, R`\left(x+1\right)`, R`f(x)=x+1`, R`y=x+1`]],
  [R`\frac{n(n+1)}{2}`, [R`\frac{n^2+n}{2}`, R`\frac{n}{2}(n+1)`, R`0.5n(n+1)`, R`n(n+1)/2`, R`\frac12n(n+1)`, R`\frac{n(n-1)}{2}`, R`\dfrac{n\left(n+1\right)}{2}`]],
  [R`e^{-R}-1`, [R`-(1-e^{-R})`, R`-1+e^{-R}`, R`\exp(-R)-1`, R`\frac{1}{e^R}-1`, R`e^{-R}`, R`\exponentialE^{-R}-1`]],
  [R`\frac{1}{2}`, [R`0.5`, R`.5`, R`1/2`, R`\frac{2}{4}`, R`50\%`, R`0,5`, R`x=\frac12`]],
  [R`\frac13`, [R`0.333`, R`0.333333`, R`0.3333333`, R`1/3`]],
  [R`\pi`, [R`\pi`, R`3.14159265`, R`3.14159`, R`3.14`, R`pi`]],
  [R`2\sqrt{2}`, [R`\sqrt{8}`, R`\sqrt8`, R`2^{3/2}`, R`2.828427`, R`2.828`, R`-2\sqrt2`]],
  [R`\sin(2x)`, [R`2\sin x\cos x`, R`2\sin(x)\cos(x)`, R`\sin 2x`, R`2\sin x`]],
  [R`1`, [R`\sin^2x+\cos^2x`, R`\sin^2(x)+\cos^2(x)`, R`x^0`, R`\ln e`, R`\log 10`, R`\log_{10}10`, R`\frac{x}{x}`, R`1.0000001`, R`1.001`, R`0!`]],
  [R`3`, [R`\log_2 8`, R`\log_{2}\left(8\right)`, R`\sqrt[3]{27}`, R`|-3|`, R`\left|-3\right|`, R`x=3`, R`3 cm`, R`3\text{ cm}`, R`\binom{3}{1}`, R`+3`, R`3.0`, R`III`]],
  [R`x^2-1`, [R`(x-1)(x+1)`, R`\left(x+1\right)\left(x-1\right)`, R`x^{2}-1`, R`-1+x^2`, R`x^2+1`]],
  [R`\frac{x^2}{2}+C`, [R`\frac12x^2+C`, R`0.5x^2+C`, R`\frac{x^2}{2}+c`, R`\frac{x^2}{2}`]],
  [R`(1,2)`, [R`(1,2)`, R`\left(1,2\right)`, R`(1, 2)`, R`(2,1)`, R`1,2`]],
  [R`\{1,2\}`, [R`\{1,2\}`, R`\lbrace1,2\rbrace`, R`\{2,1\}`]],
  [R`x>2`, [R`x>2`, R`2<x`, R`x\gt2`, R`x\ge2`, R`x<2`]],
  [R`[0,1]`, [R`[0,1]`, R`\left\lbrack0,1\right\rbrack`, R`(0,1)`]],
  [R`\infty`, [R`\infty`, R`+\infty`, R`-\infty`]],
  [R`10^{3}`, [R`1000`, R`1,000`, R`1\,000`, R`10^3`, R`1e3`]],
  [R`i`, [R`i`, R`\sqrt{-1}`, R`\imaginaryI`]],
  [R`x=2`, [R`x=2`, R`2=x`, R`2`, R`x=3`]],
  [R`\ln(x^2)`, [R`2\ln x`, R`2\ln(x)`, R`2\ln|x|`, R`\log(x^2)`]],
  [R`\sqrt{x^2}`, [R`|x|`, R`x`]],
  [R`boundary`, [R`boundary`, R`Boundary`, R`boundary.`, R`the boundary`, R`\text{boundary}`, R`yradnuob`]],
  [R`decreasing`, [R`Decreasing`, R`\mathrm{decreasing}`, R`increasing`]],
];
