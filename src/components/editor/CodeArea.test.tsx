// v4.9.22 edited section HTML and code blocks in CodeMirror 5 with the material-darker theme.
import { act, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Editor as CodeMirrorEditor } from 'codemirror';
import { CodeArea } from './CodeArea';

vi.unmock('./codeMirrorRuntime');

// jsdom measures nothing. Set before anything runs, and kept: CodeMirror also measures on timers.
beforeAll(() => {
  const box = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
  Object.assign(Range.prototype, { getBoundingClientRect: () => box, getClientRects: () => Object.assign([box], { item: () => box }) });
});

const changed = vi.fn();
function Editor({ start, language = 'html' }: { start: string; language?: 'html' | 'code' }) {
  const [value, setValue] = useState(start);
  return <CodeArea label="Source" language={language} rows={4} value={value} onChange={(next) => (changed(next), setValue(next))} />;
}
async function editor(container: HTMLElement) {
  await waitFor(() => expect(container.querySelector('.CodeMirror')).not.toBeNull());
  return (container.querySelector('.CodeMirror') as HTMLElement & { CodeMirror: CodeMirrorEditor }).CodeMirror;
}

describe('the code editor', () => {
  it('is CodeMirror, set up as v4.9.22 set it up', async () => {
    const { container } = render(<Editor start={'<p>a</p>'} />);
    const cm = await editor(container);
    for (const [option, value] of Object.entries({ mode: 'htmlmixed', theme: 'material-darker', lineNumbers: true, lineWrapping: true, indentUnit: 2, tabSize: 2, matchBrackets: true })) {
      expect(cm.getOption(option as 'mode'), option).toBe(value);
    }
    expect(screen.getByText('HTML + LaTeX source · syntax highlighting on')).toBeInTheDocument();
    expect(cm.getValue()).toBe('<p>a</p>');
  });

  it('colors code blocks as JavaScript and reports what is typed', async () => {
    const { container } = render(<Editor language="code" start="return 1;" />);
    const cm = await editor(container);
    expect(cm.getOption('mode')).toBe('javascript');
    act(() => cm.setValue('return 2;'));
    expect(changed).toHaveBeenLastCalledWith('return 2;');
    expect(cm.getValue()).toBe('return 2;');
  });
});
