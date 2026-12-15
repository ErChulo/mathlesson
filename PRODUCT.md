# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The owner, an actuary, first. Then actuary coworkers who need help with a topic or want to explore.
They read lessons with a lot of mathematical notation, work quiz questions, and sometimes write,
import, present or print lessons. Phones are a first-class way to read.

## Product Purpose

A lesson player and editor for mathematical and applied-mathematical lessons: math, diagrams, charts,
geometry boards, a quiz with answer checking, calculator and statistics, import and export, printing,
a student copy and a slide deck.

## Positioning

The whole app, lessons included, runs from one offline HTML file. It also runs on the web.

## Capabilities and Constraints

- React and TypeScript, built with Vite: a web build and a single offline file.
- Everything must work offline: fonts and images are bundled, and only local fonts are allowed.
- Behavior and keyboard/ARIA contracts must not change in a visual redesign.
- Design values live in `src/styles/tokens.css`; light and dark themes use the same token names.
- Bundle budgets are in `perf-budget.json` and are not raised without the owner's agreement.

## Evidence on Hand

Four built-in lessons: Framework Demo, Bayesian Inference, Life Annuities, Integral Calculus
(`src/lessons/builtin/`).

## Product Principles

- The math and the text come first; controls stay out of the way.
- Nothing is cut off: formulas, tables and figures are reachable in full on a phone.
- Look made for this product, not like any web app.

## Accessibility & Inclusion

Text contrast at least WCAG AA in both themes. Reduced motion is respected.

Results that would be wrong, in the owner's words: childish or gamified; texture that hurts reading;
a generic web app; cramped or busy; truncated material; poor contrast; pixelated graphics.
