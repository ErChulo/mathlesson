// v4.9.22 "Stress Test Runner": what to try with a heavy lesson, and a log kept in this browser.
import { useState } from 'react';
import { storageKeys } from '../../app/storageKeys';
import { usePersistentJsonState } from '../../hooks/usePersistentState';

const CHECKS = [
  ['Import', 'Confirm the lesson loads immediately.'],
  ['Render', 'Visit every section.'],
  ['Console', 'Record any console error.'],
  ['JSON', 'Export the lesson and import it again.'],
  ['Student', 'Download the student copy.'],
  ['Slides', 'Check the slide plan and the slide deck.'],
  ['Print', 'Check the print view.'],
];
const isText = (value: unknown): value is string => typeof value === 'string';

export default function StressPanel({ lessonKey }: { lessonKey: string }) {
  const [notes, setNotes] = usePersistentJsonState(storageKeys.stressNotes(lessonKey), '', isText);
  const [log, setLog] = usePersistentJsonState(storageKeys.stressLog, '', isText);
  const [status, setStatus] = useState('Log is local to this browser.');

  async function copy() {
    try {
      await navigator.clipboard.writeText(log);
      setStatus('Log copied to clipboard.');
    } catch {
      setStatus('Clipboard unavailable. Select and copy the log.');
    }
  }

  return (
    <>
      <h1>Stress test log</h1>
      <p>Import heavy lessons one at a time and note what breaks.</p>
      <ul>
        {CHECKS.map(([what, how]) => (
          <li key={what}>
            <strong>{what}</strong>: {how}
          </li>
        ))}
      </ul>
      <label>
        Bug and friction log
        <textarea
          className="section-notes"
          rows={8}
          value={log}
          placeholder={'File:\nSection:\nProblem:\nExpected improvement:'}
          onChange={(event) => {
            setLog(event.target.value);
            setStatus('Saved locally.');
          }}
        />
      </label>
      <div className="tool-actions">
        <button data-tip="copy-log" type="button" onClick={() => void copy()}>
          Copy log
        </button>
        <button
          data-tip="clear-log"
          type="button"
          onClick={() => {
            if (!window.confirm('Clear the local stress-test log?')) return;
            setLog('');
            setStatus('Log cleared.');
          }}
        >
          Clear log
        </button>
      </div>
      <p role="status">{status}</p>
      <details>
        <summary data-tip="stress-notes">My Notes</summary>
        <textarea
          className="section-notes"
          rows={5}
          aria-label="My notes for this page"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </details>
    </>
  );
}
