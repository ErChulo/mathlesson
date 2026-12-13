# ADR-0024: Statistics on jStat, plotted with the shipped Plotly traces

Date: 2026-12-12. Status: accepted.

## Decision

Bundle `jstat` 1.9.6 (MIT; its `package.json` has only the old `licenses` list, so the notices manifest records it), which v4.9.22 used for its distributions, in a chunk that loads with the statistics panel or a lesson statistics block. simple-statistics is not added: mean, median and variance are a few lines.

The shipped Plotly bundle has no histogram trace (ADR-0017), so the app counts the bins and draws bars. No budget changed.

A statistics block's configuration comes from lesson HTML, so it is parsed as JSON and every size in it is bounded.

## What differs from v4.9.22

- Binomial and Poisson probabilities are drawn as bars at whole numbers, not as a line through 81 points.
- A simulation repeats with its seed for every distribution; v4.9.22 drew gamma samples without the seed.
- For a binomial simulation, `n` is the number of trials and `samples` the number of draws; v4.9.22 used `n` for both.
- Parameters that give no distribution (a negative sd) are refused with a message instead of showing NaN.
- Inserting a result into a lesson waits for the editor's insert controls (gate M8b).
