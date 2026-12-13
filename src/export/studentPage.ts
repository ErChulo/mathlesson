// A student copy of one lesson (v4.9.22 buildStudentLessonHTML): the self-contained app with the
// lesson embedded as inert data. The app reads it and shows that lesson alone (app/student.ts).
import { STUDENT_DATA_ID } from '../app/student';
import type { Lesson } from '../lessons/types';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The policy allows the app script by its hash, so its text is copied exactly. Only what the
 * build put in the page is taken; whatever is on screen is left behind. `content` comes before
 * `http-equiv` so the build's CSP check does not read this template as a second policy.
 */
export function buildStudentPage(app: Document, lesson: Lesson, dataId = STUDENT_DATA_ID): string {
  const policy = app.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content');
  const script = app.querySelector('script[type="module"]:not([src])')?.textContent;
  const style = app.querySelector('style[rel="stylesheet"]')?.textContent;
  if (!policy || !script || !style) throw new Error('A student copy can only be made from the built app.');
  const icon = app.querySelector('link[rel="icon"]')?.getAttribute('href') ?? '';
  const notices = app.getElementById('third-party-notices')?.innerHTML ?? '';
  // "<" escaped, so no text in the lesson can end the element.
  const data = JSON.stringify(lesson).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta content="${escape(policy)}" http-equiv="Content-Security-Policy">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<link rel="shortcut icon" href="${escape(icon)}">
<title>${escape(lesson.title)}</title>
<script type="module">${script}</script>
<style rel="stylesheet">${style}</style>
</head>
<body>
<div id="root"></div>
<script type="application/json" id="${dataId}">${data}</script>
<template id="third-party-notices">${notices}</template>
</body>
</html>
`;
}
