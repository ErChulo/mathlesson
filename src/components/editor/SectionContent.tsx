// A section's HTML, edited whole or one top-level block at a time.
import { useRef, useState } from 'react';
import { insertAt, insertInline } from '../../editor/insert';
import { newBlock } from '../../editor/blockRecord';
import { moved, replaced, without } from '../../editor/draft';
import { splitBlocks } from '../../editor/segments';
import { parseBlocks } from '../../lessons/blocks';
import { BlockRecordFields } from './BlockRecordFields';
import { CodeArea } from './CodeArea';
import type { InsertOptions } from './ActuarialInsert';
import { InsertBar } from './InsertBar';

type CodeMirrorHandle = { getCursor(): unknown; indexFromPos(position: unknown): number };

/**
 * Where the author's cursor is: in CodeMirror once it has loaded (its hidden textarea never learns the
 * cursor), else in the plain textarea. Nothing when the field never had one, so an insert appends.
 */
function cursorOf(root: HTMLElement | null): number | undefined {
  const editor = (root?.querySelector('.CodeMirror') as (HTMLElement & { CodeMirror?: CodeMirrorHandle }) | null)?.CodeMirror;
  const at = editor ? editor.indexFromPos(editor.getCursor()) : root?.querySelector('textarea')?.selectionStart;
  return at && at > 0 ? at : undefined;
}

function describe(source: string): string {
  const [block] = parseBlocks(source);
  if (!block) return 'empty';
  const text = new DOMParser().parseFromString(`<body>${source}`, 'text/html').body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  return `${block.type}${text ? `: ${text.slice(0, 40)}` : ''}`;
}

export function SectionContent({ content, onChange }: { content: string; onChange: (content: string) => void }) {
  const [byBlock, setByBlock] = useState(false);
  const [at, setAt] = useState(0);
  const whole = useRef<HTMLDivElement | null>(null);
  const blocks = byBlock ? splitBlocks(content) : [];
  const index = Math.min(at, blocks.length - 1);
  const block = blocks[index];
  const write = (next: string[]) => onChange(next.join(''));
  // A block that ends a file may lack the line break that would separate it from a neighbor.
  const lines = blocks.map((one) => (one.endsWith('\n') ? one : `${one}\n`));

  function insert(html: string, { inline = false }: InsertOptions = {}) {
    if (!byBlock) {
      // At the cursor; a field that never had one appends.
      const place = cursorOf(whole.current) ?? content.length;
      onChange((inline ? insertInline : insertAt)(content, place, html));
    } else {
      // A symbol is part of a sentence; as a block of its own it is a paragraph.
      const block = inline ? `<p>${html}</p>\n` : html;
      write(blocks.length ? [...blocks.slice(0, index), lines[index], block, ...blocks.slice(index + 1)] : [block]);
      setAt(blocks.length ? index + 1 : 0);
    }
  }

  return (
    <>
      <div className="tool-actions">
        <button data-tip="whole-section" type="button" aria-pressed={!byBlock} onClick={() => setByBlock(false)}>
          Edit whole section
        </button>
        <button data-tip="by-block" type="button" aria-pressed={byBlock} onClick={() => setByBlock(true)}>
          Edit by block
        </button>
      </div>
      {byBlock ? (
        <>
          <ol className="editor-blocks" aria-label="Blocks">
            {blocks.map((one, i) => (
              <li key={i}>
                <button data-tip="pick-block" type="button" aria-pressed={i === index} onClick={() => setAt(i)}>
                  {describe(one)}
                </button>
              </li>
            ))}
          </ol>
          <div className="tool-actions">
            <button data-tip="add-paragraph" type="button" onClick={() => insert(newBlock('paragraph'))}>
              Add paragraph
            </button>
            <button data-tip="add-math" type="button" onClick={() => insert(newBlock('math'))}>
              Add math
            </button>
            <button data-tip="rebuild" type="button" onClick={() => onChange(blocks.map((one) => one.trim()).filter(Boolean).join('\n\n'))}>
              Rebuild section HTML
            </button>
          </div>
          {block === undefined ? (
            <p>This section is empty. Insert a block below.</p>
          ) : (
            <>
              <CodeArea label="Block source" language="html" rows={8} value={block} onChange={(next) => write(replaced(blocks, index, next))} />
              <div className="tool-actions">
                <button
                  data-tip="block-up"
                  type="button"
                  disabled={index === 0}
                  onClick={() => {
                    write(moved(lines, index, -1));
                    setAt(index - 1);
                  }}
                >
                  Move block up
                </button>
                <button
                  data-tip="block-down"
                  type="button"
                  disabled={index === blocks.length - 1}
                  onClick={() => {
                    write(moved(lines, index, 1));
                    setAt(index + 1);
                  }}
                >
                  Move block down
                </button>
                <button data-tip="duplicate-block" type="button" onClick={() => write([...blocks.slice(0, index), lines[index], ...blocks.slice(index)])}>
                  Duplicate block
                </button>
                <button data-tip="delete-block" type="button" onClick={() => write(without(blocks, index))}>
                  Delete block
                </button>
              </div>
              <BlockRecordFields key={`${index}:${block}`} source={block} onApply={(next) => write(replaced(blocks, index, next))} />
            </>
          )}
        </>
      ) : (
        <div ref={whole}>
          <CodeArea label="Content (HTML and LaTeX)" language="html" rows={12} value={content} onChange={onChange} />
        </div>
      )}
      <InsertBar onInsert={insert} />
    </>
  );
}
