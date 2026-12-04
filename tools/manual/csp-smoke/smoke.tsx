// Manual CSP smoke fixture (ADR-0015). Built by tools/manual/csp-smoke.mjs with the
// real web and offline Vite configs. It is never part of dist/ or dist-offline/.
// It renders the real renderer components, then sets window.__smokeDone.
import { createRoot } from 'react-dom/client';
import { KaTeXBlock } from '../../../src/components/renderers/KaTeXBlock';
import { MermaidBlock } from '../../../src/components/renderers/MermaidBlock';
import { PlotlyBlock } from '../../../src/components/renderers/PlotlyBlock';
import { SvgBlock } from '../../../src/components/renderers/SvgBlock';
import '../../../src/styles/app.css';

// Every diagram keyword accepted by the Mermaid adapter's allowlist.
export const mermaidCorpus: Record<string, string> = {
  flowchart: 'flowchart LR\n  A[Start] --> B{Check}\n  B -->|yes| C[Done]',
  graph: 'graph TD\n  A --> B',
  sequenceDiagram: 'sequenceDiagram\n  Alice->>Bob: Hi\n  Bob-->>Alice: Hello',
  'stateDiagram-v2': 'stateDiagram-v2\n  [*] --> Still\n  Still --> [*]',
  stateDiagram: 'stateDiagram\n  [*] --> Moving',
  classDiagram: 'classDiagram\n  Animal <|-- Duck\n  Animal : +int age',
  erDiagram: 'erDiagram\n  CUSTOMER ||--o{ ORDER : places',
  journey: 'journey\n  title Lesson\n  section Learn\n    Read: 5: Me',
  gantt: 'gantt\n  dateFormat YYYY-MM-DD\n  section Unit\n  Lesson :a1, 2026-01-01, 3d',
  pie: 'pie title Pets\n  "Dogs" : 4\n  "Cats" : 3',
  mindmap: 'mindmap\n  root((Math))\n    Algebra\n    Geometry',
  timeline: 'timeline\n  title History\n  2020 : Start\n  2021 : Next',
  gitGraph: 'gitGraph\n  commit\n  branch dev\n  commit\n  checkout main\n  merge dev',
  quadrantChart: 'quadrantChart\n  x-axis Low --> High\n  y-axis Low --> High\n  Point A: [0.3, 0.6]',
};

const lesson = { lessonId: 'csp-smoke', sectionId: 'csp-smoke' };

function Smoke() {
  return (
    <main>
      <section data-smoke="katex">
        <KaTeXBlock {...lesson} source={{ sourceId: 'k1', displayMode: true, tex: '\\int_0^1 \\frac{x^2}{\\sqrt{1+x}}\\,dx = \\sum_{n=0}^{\\infty} \\binom{n}{k}' }} />
        <KaTeXBlock {...lesson} source={{ sourceId: 'k2', displayMode: false, tex: 'e^{i\\pi} + 1 = 0' }} />
      </section>
      <section data-smoke="mermaid">
        {Object.entries(mermaidCorpus).map(([kind, source]) => (
          <MermaidBlock key={kind} {...lesson} theme="dark" source={{ sourceId: `m-${kind}`, diagramId: `m-${kind}`, source }} />
        ))}
      </section>
      <section data-smoke="plotly">
        <PlotlyBlock
          {...lesson}
          theme="dark"
          layoutKey="smoke"
          source={{
            sourceId: 'p1',
            plotId: 'p1',
            title: 'Scatter and bar',
            data: [
              { type: 'scatter', mode: 'lines+markers', x: [1, 2, 3, 4], y: [1, 4, 9, 16] },
              { type: 'bar', x: [1, 2, 3, 4], y: [2, 3, 1, 4] },
            ],
            layout: { title: { text: 'CSP smoke' } },
          }}
        />
      </section>
      <section data-smoke="svg">
        <SvgBlock
          {...lesson}
          source={{
            sourceId: 's1',
            title: 'Circle',
            markup: '<svg width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="40" fill="none" stroke="currentColor" stroke-width="4"/><text x="60" y="65" text-anchor="middle" fill="currentColor">r = 40</text></svg>',
          }}
        />
      </section>
    </main>
  );
}

const expectedMermaid = Object.keys(mermaidCorpus).length;

function counts() {
  const q = (selector: string) => document.querySelectorAll(selector).length;
  return {
    katex: q('[data-smoke="katex"] .katex'),
    // Figures that contain a rendered diagram (one per corpus entry).
    mermaid: Array.from(document.querySelectorAll('[data-smoke="mermaid"] figure')).filter((f) => f.querySelector('svg')).length,
    plotly: q('[data-smoke="plotly"] .main-svg'),
    svg: q('[data-smoke="svg"] svg'),
    diagnostics: q('.renderer-diagnostic'),
  };
}

createRoot(document.getElementById('root')!).render(<Smoke />);

const started = Date.now();
const timer = window.setInterval(() => {
  const c = counts();
  const complete = c.katex >= 2 && c.mermaid >= expectedMermaid && c.plotly >= 1 && c.svg >= 1;
  if (complete || Date.now() - started > 45_000) {
    window.clearInterval(timer);
    (window as unknown as { __smokeDone: unknown }).__smokeDone = { complete, expectedMermaid, ...c };
  }
}, 250);
