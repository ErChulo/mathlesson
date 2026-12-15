// v4.9.22 "Development Assets": the roadmap of the old app, kept as a document. The current lesson
// generator prompt is in the Authoring guide.
import { useState } from 'react';
import roadmap from '../../authoring/legacyRoadmap.txt?raw';
import { downloadFile } from '../../lessons/importExport';

const NAME = 'mathlesson-roadmap-v4.9.16-jsxgraph-mobile-layout-hotfix.md';

export default function DevAssetsPanel() {
  const [status, setStatus] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(roadmap);
      setStatus('Roadmap copied.');
    } catch {
      setStatus('Clipboard unavailable. Download it, or select the text in the preview.');
    }
  }

  return (
    <>
      <h1>Development assets</h1>
      <p>
        The lesson generator prompt is in the Authoring guide. Below is the roadmap that came with v4.9.22; it describes that app, not
        this one.
      </p>
      <h2>Roadmap to future versions</h2>
      <div className="tool-actions">
        <button data-tip="copy-roadmap" type="button" onClick={() => void copy()}>
          Copy current roadmap
        </button>
        <button data-tip="download-roadmap" type="button" onClick={() => downloadFile(roadmap, 'text/markdown', NAME)}>
          Download current roadmap
        </button>
      </div>
      <p role="status">{status}</p>
      <details>
        <summary data-tip="preview-roadmap">Preview current roadmap text</summary>
        <pre className="table-scroll" tabIndex={0}>
          {roadmap}
        </pre>
      </details>
    </>
  );
}
