// How to write a lesson for this app, and the prompt for having one generated (v4.9.22 panel-guide).
import { useState } from 'react';
import prompt from '../../authoring/lessonPrompt.txt?raw';

const PROMPT_FILE = 'prompt-for-JSON-lesson-v1.12.txt';

const shape = `{
  "schemaVersion": "mathlesson.lesson.v1",
  "title": "My lesson",
  "audio": { "src": "", "label": "Narration" },
  "sections": [{ "id": "intro", "label": "§1 Introduction", "content": "<h2>Hello</h2>" }],
  "quiz": [{ "type": "mc", "stem": "Pick one", "options": ["A", "B"], "answer": 0, "feedback": "Because." }]
}`;

const blocks: Array<[string, string]> = [
  ['Callouts', '<div class="callout def"> with a <div class="callout-tag">. Kinds: def, thm, id, rmk, ex, prf, exr.'],
  ['Grids', '<div class="ml-grid grid-2"> or grid-3, with one <div class="ml-grid-cell"> per column.'],
  ['Explorations', '<div class="explore-widget" data-explore="2d" data-fn="(x,p) => …" data-params=\'[…]\'>. The function is JavaScript; 3d takes (x,y,p).'],
  ['Diagrams', '<pre class="mermaid"> with a Mermaid diagram.'],
  ['Geometry', '<div class="jsx-wrap"> with a <script type="text/jsxgraph"> that calls board.create, or data-init="circleTheoremBoard" or derivativeBoard. The code runs with board and JXG.'],
  ['Charts from a function', '<div data-plot="name">, with plots.name in the lesson file as "(L, el) => Plotly.newPlot(el, data, layout)". The function is JavaScript and draws with Plotly.'],
  ['Tables from data', '<div class="aq-wrap"> with a <script type="text/arquero"> that ends with return renderAqTable(tbl, "Title"). The script runs with aq and renderAqTable.'],
  ['Actuarial notation', '<act-annuity x="x" n="n" due>, <act-ax>, <act-px>… or <act-math>\\Ax{\\termxn}</act-math>: the owner\'s IAN components. Insert them from the Insert bar (Actuarial symbol or macro); the bar adds role="img" and a spoken aria-label. They do not show in v4.9.22. An exercise or quiz question can ask for its answer in them: tick "Answer is actuarial notation" and the student gets an Actuarial tab on the math keyboard.'],
  ['Statistics', 'A block inserted from the Statistics panel, which keeps its settings in data-stat-config.'],
  ['Pictures and video', 'Inline <svg>, or <video controls> with a file that sits next to the app. Pictures from other sites are blocked.'],
  ['Exercises', '<div class="exercise-widget" data-type="math" data-answer="2x" data-hint="…"> with a <div class="exercise-prompt">.'],
];

export default function GuidePanel() {
  const [status, setStatus] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setStatus('Copied.');
    } catch {
      setStatus('Could not copy. Open the full text below and select it, or download it.');
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([prompt], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = PROMPT_FILE;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <h1>Authoring guide</h1>

      <h2>Ways to make a lesson</h2>
      <ul>
        <li>Write it in the Lesson editor, then use Save and preview.</li>
        <li>Write a JSON file and use Import lesson.</li>
        <li>Give the prompt below and your source material to a language model, and import what it returns.</li>
      </ul>

      <h2>Lesson file</h2>
      <pre className="guide-code" tabIndex={0}>
        {shape}
      </pre>
      <p>Quiz types: mc (answer is the option number, from 0), tf (true or false), math (compared as math), free (graded only when it has an answer).</p>

      <h2>Section content</h2>
      <p>
        Content is HTML. Math goes between $…$ or \(…\) inside a line, and between $$…$$ or \[…\] on its own line. The HTML is shown as written, with its styles, controls and
        event handlers. A plain script tag does not run; use the blocks below. A lesson can run code, so import lessons only from people you trust.
      </p>
      <dl>
        {blocks.map(([name, how]) => (
          <div key={name}>
            <dt>
              <strong>{name}</strong>
            </dt>
            <dd>{how}</dd>
          </div>
        ))}
      </dl>

      <h2>Keeping your work</h2>
      <p>
        Saved lessons, the editor draft, notes and answers stay in this browser only. Use Export lesson to keep a copy; Clear saved data removes everything on this
        device.
      </p>

      <h2>Prompt library: lesson generator v1.12</h2>
      <div className="tool-actions">
        <button data-tip="copy-prompt" type="button" onClick={() => void copy()}>
          Copy prompt
        </button>
        <button data-tip="download-prompt" type="button" onClick={download}>
          Download prompt
        </button>
      </div>
      <p role="status" aria-label="Prompt">
        {status}
      </p>
      <details>
        <summary data-tip="full-prompt">Open the full prompt</summary>
        <pre className="guide-code" tabIndex={0}>
          {prompt}
        </pre>
      </details>
    </>
  );
}
