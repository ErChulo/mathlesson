import { useState } from 'react';
import { CODE_TYPES, codeExample, codeHelp, duplicateBlock, findCodeBlocks, removeBlock, replaceBlock, validateCode, type CodeBlock, type CodeType } from '../../editor/codeBlocks';
import type { LessonSection } from '../../lessons/types';

type Picked = Pick<CodeBlock, 'sectionIndex' | 'type' | 'index'>;

export function CodeBlocks({ sections, onChange }: { sections: LessonSection[]; onChange: (sectionIndex: number, content: string) => void }) {
  const [filter, setFilter] = useState<CodeType | 'all'>('all');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const blocks = findCodeBlocks(sections);
  const shown = blocks.filter((block) => filter === 'all' || block.type === filter);
  const same = (a: Picked, b: Picked | null) => a.sectionIndex === b?.sectionIndex && a.type === b.type && a.index === b.index;
  const block = blocks.find((one) => same(one, picked));

  function pick(next: CodeBlock | Picked, source: string) {
    setPicked({ sectionIndex: next.sectionIndex, type: next.type, index: next.index });
    setCode(source);
    setMessage('');
  }

  const validate = (type: CodeType, source: string) => {
    const result = validateCode(type, source);
    setMessage(`${result.ok ? '✓' : '⚠'} ${result.message}`);
    return result;
  };

  function save(target: CodeBlock) {
    const result = validate(target.type, code);
    if (!result.ok && !window.confirm(`${result.message}\n\nSave anyway?`)) return;
    try {
      onChange(target.sectionIndex, replaceBlock(sections[target.sectionIndex].content, target, code));
      setMessage('✓ Code saved.');
    } catch (cause) {
      setMessage(`⚠ ${(cause as Error).message}`);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('✓ Copied to clipboard.');
    } catch {
      setMessage('Clipboard unavailable. Select and copy manually.');
    }
  }

  return (
    <>
      <h2>Code blocks</h2>
      <label>
        Block type
        <select
          className="answer-input"
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value as CodeType | 'all');
            setPicked(null);
          }}
        >
          <option value="all">All block types</option>
          {Object.entries(CODE_TYPES).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {shown.length ? (
        <ol className="editor-blocks" aria-label="Code blocks">
          {shown.map((one) => (
            <li key={`${one.sectionIndex}-${one.type}-${one.index}`}>
              <button data-tip="pick-code" type="button" aria-pressed={same(one, picked)} onClick={() => pick(one, one.code)}>
                {`${CODE_TYPES[one.type].label}: ${one.section} — ${one.name}`}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p>No editable code blocks found. Insert Mermaid, Plotly, JSXGraph, video or SVG content into a section.</p>
      )}
      {block ? (
        <>
          <p>{codeHelp[block.type]}</p>
          <label>
            {`${CODE_TYPES[block.type].label} source`}
            <textarea className="section-notes editor-code" rows={8} spellCheck={false} autoCapitalize="none" value={code} onChange={(event) => setCode(event.target.value)} />
          </label>
          <div className="tool-actions">
            <button data-tip="validate-code" type="button" onClick={() => validate(block.type, code)}>
              Validate
            </button>
            <button
              data-tip="code-example"
              type="button"
              onClick={() => {
                const example = codeExample(block.type);
                setCode(example);
                validate(block.type, example);
              }}
            >
              Insert example
            </button>
            <button data-tip="copy-code" type="button" onClick={() => void copy()}>
              Copy
            </button>
            <button
              data-tip="duplicate-code"
              type="button"
              onClick={() => {
                onChange(block.sectionIndex, duplicateBlock(sections[block.sectionIndex].content, block));
                pick({ ...block, index: block.index + 1 }, block.code);
              }}
            >
              Duplicate
            </button>
            <button
              data-tip="delete-code"
              type="button"
              onClick={() => {
                if (!window.confirm('Delete this code block?')) return;
                onChange(block.sectionIndex, removeBlock(sections[block.sectionIndex].content, block));
                setPicked(null);
              }}
            >
              Delete
            </button>
            <button data-tip="save-code" type="button" onClick={() => save(block)}>
              Save code
            </button>
          </div>
        </>
      ) : null}
      <p role="status" aria-label="Code block">
        {message}
      </p>
    </>
  );
}
