# ADR-0029: A student copy is the self-contained app with one lesson

Date: 2026-12-12. Status: accepted.

## Decision

"Download student copy" writes one HTML file: the script, styles, policy and notices of the self-contained build (ADR-0012), plus the lesson as `application/json`, which is data and is never run. With that data present the app shows only that lesson and hides lesson files and the advanced panels. v4.9.22 generated a second, smaller player written as strings; here there is one player, so the copy cannot drift from it.

The web build cannot read its own files (`connect-src 'none'`). The policy is unchanged: the offline build also writes `dist/offline-app.js`, a same-origin script of about 10 MB that loads only when a student copy is made from the web. The web deploy therefore builds both targets.

The lesson goes through the sanitizer again when the copy is opened. A copy keeps its progress under its own lesson key.

## Costs

- A student copy is about 10 MB whatever the lesson holds.
- Hiding the authoring tools is not a lock: the file contains the lesson's answers, as a v4.9.22 export did.
- Browsers that share storage between local files may show the same notes in two copies of the same lesson.

## Not tested

A student copy on a real iPhone (EXP-004); only Chromium phone emulation.
