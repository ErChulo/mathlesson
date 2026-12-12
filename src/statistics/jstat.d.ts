// The parts of jStat the app calls; the package has no types.
declare module 'jstat' {
  export const jStat: {
    normal: { pdf(x: number, mean: number, sd: number): number; cdf(x: number, mean: number, sd: number): number; inv(p: number, mean: number, sd: number): number };
    exponential: { pdf(x: number, rate: number): number; cdf(x: number, rate: number): number; inv(p: number, rate: number): number };
    gamma: { pdf(x: number, shape: number, scale: number): number; cdf(x: number, shape: number, scale: number): number; inv(p: number, shape: number, scale: number): number };
    binomial: { pdf(k: number, n: number, p: number): number; cdf(k: number, n: number, p: number): number };
    poisson: { pdf(k: number, lambda: number): number; cdf(k: number, lambda: number): number };
  };
}
