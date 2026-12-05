// e2e payload fixture (gate G4: N1, N2, N3; gate G5: N1 paint containment). Built by e2e/build-fixtures.mjs with the real
// web and offline Vite configs and CSP. It mounts every payload through the real
// renderer components (SvgBlock -> svgAdapter -> sanitizeSvg, MermaidBlock -> Mermaid),
// with the app's own stylesheet and shell landmarks, then sets window.__payloadsDone.
import { createRoot } from 'react-dom/client';
import { MermaidBlock } from '../../../src/components/renderers/MermaidBlock';
import { SvgBlock } from '../../../src/components/renderers/SvgBlock';
import { n1Payloads, n2MermaidPayloads, s1Payloads } from '../../../src/security/__fixtures__/svgPayloads';
import '../../../src/styles/app.css';

const lesson = { lessonId: 'e2e-payloads', sectionId: 'e2e-payloads' };
// Gate G5 (N1 leftover): an outer SVG that tries to paint far outside its block without
// positioning, through a huge shape and overflow="visible". Paint containment clips it.
export const paintPayloads: Record<string, string> = {
  paintOverflow:
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120" overflow="visible" style="overflow:visible">' +
    '<rect x="-4000" y="-4000" width="8000" height="8000" fill="#ff0000"/></svg>',
};
const svgCorpus: Record<string, string> = { ...s1Payloads, ...n1Payloads, ...paintPayloads };

function Payloads() {
  return (
    <>
      <header className="topbar">
        <p>Payload fixture</p>
      </header>
      <main className="content">
        <section aria-label="SVG payloads">
          {Object.entries(svgCorpus).map(([name, markup]) => (
            <div key={name} data-payload={name} style={{ width: 160, height: 160, margin: 8, overflow: "visible" }}>
              <SvgBlock {...lesson} source={{ sourceId: `svg-${name}`, title: name, markup }} />
            </div>
          ))}
        </section>
        <section aria-label="Mermaid payloads">
          {Object.entries(n2MermaidPayloads).map(([name, source]) => (
            <div key={name} data-payload={name}>
              <MermaidBlock {...lesson} theme="dark" source={{ sourceId: `m-${name}`, diagramId: `m-${name}`, source }} />
            </div>
          ))}
        </section>
        {/* A control diagram: proves Mermaid renders at all, so N2 cannot pass by rendering nothing. */}
        <div data-payload="mermaidControl">
          <MermaidBlock {...lesson} theme="dark" source={{ sourceId: 'm-control', diagramId: 'm-control', source: 'flowchart LR\n  A[Start] --> B[End]\n  classDef ok fill:#f00\n  class A ok' }} />
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Payloads />);

const svgCount = Object.keys(svgCorpus).length;
const mermaidCount = Object.keys(n2MermaidPayloads).length + 1;
const started = Date.now();
const timer = window.setInterval(() => {
  const svg = document.querySelectorAll('[data-payload] [data-renderer-adapter="svg"]').length;
  const mermaid = document.querySelectorAll('[data-payload] [data-renderer-adapter="mermaid"]').length;
  const complete = svg >= svgCount && mermaid >= mermaidCount;
  if (complete || Date.now() - started > 45_000) {
    window.clearInterval(timer);
    (window as unknown as { __payloadsDone: unknown }).__payloadsDone = { complete, svg, mermaid, svgCount, mermaidCount };
  }
}, 100);
