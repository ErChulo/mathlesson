import { useState } from 'react';
import { readRecord, RECORD_TYPES, recordHtml, type RecordType } from '../../editor/blockRecord';

/** Changes are applied on request: a half-typed tag must not be read back into the field. */
export function BlockRecordFields({ source, onApply }: { source: string; onApply: (source: string) => void }) {
  const [record, setRecord] = useState(() => readRecord(source));

  return (
    <>
      <label>
        Record type
        <select className="answer-input" value={record.type} onChange={(event) => setRecord({ ...record, type: event.target.value as RecordType })}>
          {RECORD_TYPES.map((one) => (
            <option key={one} value={one}>
              {one}
            </option>
          ))}
        </select>
      </label>
      <label>
        Title / label
        <input className="answer-input" value={record.title} onChange={(event) => setRecord({ ...record, title: event.target.value })} />
      </label>
      <label>
        Block body
        <textarea className="section-notes editor-code" rows={5} spellCheck={false} autoCapitalize="none" value={record.body} onChange={(event) => setRecord({ ...record, body: event.target.value })} />
      </label>
      <div className="tool-actions">
        <button data-tip="apply-record" type="button" onClick={() => onApply(recordHtml(record))}>
          Apply block record
        </button>
      </div>
    </>
  );
}
