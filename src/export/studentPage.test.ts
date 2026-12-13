import { describe, expect, it } from 'vitest';
import { buildStudentPage } from './studentPage';
import type { Lesson } from '../lessons/types';

const app = () =>
  new DOMParser().parseFromString(
    `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-abc='">
     <title>App</title><script type="module">const a = "<div>" && 1 < 2;</script><style rel="stylesheet">.a::before{content:"<"}</style></head>
     <body><div id="root"><p>whatever is on screen</p></div><template id="third-party-notices">MIT &lt;someone&gt;</template></body></html>`,
    'text/html',
  );

const lesson: Lesson = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'Limits <& "friends">',
  audio: { src: '', label: '' },
  sections: [{ id: 'a', label: 'A', content: '<p></script><script>alert(1)</script></p>' }],
  quiz: [],
};

describe('student page (EXP-003)', () => {
  const page = buildStudentPage(app(), lesson);
  const built = new DOMParser().parseFromString(page, 'text/html');

  it('carries the app and its policy unchanged, so the script hash still matches', () => {
    expect(built.querySelector('meta[http-equiv]')!.getAttribute('content')).toBe("default-src 'none'; script-src 'sha256-abc='");
    expect(built.querySelector('script[type="module"]')!.textContent).toBe('const a = "<div>" && 1 < 2;');
    expect(built.querySelector('style')!.textContent).toBe('.a::before{content:"<"}');
    expect(built.getElementById('third-party-notices')!.innerHTML).toBe('MIT &lt;someone&gt;');
    expect(built.getElementById('root')!.childElementCount).toBe(0);
  });

  it('holds the lesson as data that cannot end its own element', () => {
    expect(built.querySelectorAll('script')).toHaveLength(2);
    expect(JSON.parse(built.getElementById('ml-student-lesson')!.textContent!)).toEqual(lesson);
    expect(built.title).toBe(lesson.title);
  });

  it('says so when it is given a page that is not the self-contained app', () => {
    expect(() => buildStudentPage(new DOMParser().parseFromString('<p>dev server</p>', 'text/html'), lesson)).toThrow(/built app/);
  });
});
