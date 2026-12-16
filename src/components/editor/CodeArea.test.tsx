// v4.9.22 edited section HTML and code blocks with line numbers, coloring, two-space indents and
// bracket matching.
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { CodeArea } from './CodeArea';

function Editor({ start, language = 'html' }: { start: string; language?: 'html' | 'code' }) {
  const [value, setValue] = useState(start);
  return <CodeArea label="Source" language={language} rows={4} value={value} onChange={setValue} />;
}
const area = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Source' });
const lines = (view: HTMLElement) => [...view.querySelectorAll('.code-line')].map((line) => line.textContent);
const colored = (view: HTMLElement, kind: string) => [...view.querySelectorAll(`.tok-${kind}`)].map((token) => token.textContent);

describe('the code editor', () => {
  it('numbers every line, empty ones and the last one included', () => {
    const { container } = render(<Editor start={'a\n\nb\n'} />);
    expect(lines(container)).toEqual(['a\n', '\n', 'b\n', '\n']);
  });

  it('colors HTML and LaTeX, and leaves an apostrophe in prose alone', () => {
    const source = '<!-- note\n2 -->\n<p class="x">Euler\'s $e^{i\\pi}$ isn\'t</p>';
    const { container } = render(<Editor start={source} />);
    expect(colored(container, 'comment')).toEqual(['<!-- note', '2 -->']);
    expect(colored(container, 'tag')).toEqual(['<p', '>', '</p', '>']);
    expect(colored(container, 'name')).toEqual(['class']);
    expect(colored(container, 'string')).toEqual(['"x"']);
    expect(colored(container, 'math')).toEqual(['$e^{i\\pi}$']);
    expect(lines(container).join('')).toBe(`${source}\n`);
  });

  it('colors code blocks as code', () => {
    const { container } = render(<Editor language="code" start={"const a = 'x'; // 2\nreturn 2.5;"} />);
    expect(colored(container, 'keyword')).toEqual(['const', 'return']);
    expect(colored(container, 'string')).toEqual(["'x'"]);
    expect(colored(container, 'comment')).toEqual(['// 2']);
    expect(colored(container, 'number')).toEqual(['2.5']);
  });

  it('indents two spaces on Tab, leaves Shift+Tab to move away, and keeps the indent on Enter', () => {
    render(<Editor start="  ab" />);
    area().setSelectionRange(4, 4);
    fireEvent.keyDown(area(), { key: 'Tab' });
    expect(area()).toHaveValue('  ab  ');
    expect(area().selectionStart).toBe(6);
    expect(fireEvent.keyDown(area(), { key: 'Tab', shiftKey: true })).toBe(true);
    fireEvent.keyDown(area(), { key: 'Enter' });
    expect(area()).toHaveValue('  ab  \n  ');
  });

  it('marks the bracket that matches the one by the cursor', () => {
    const { container } = render(<Editor language="code" start="f(a[0])" />);
    area().setSelectionRange(2, 2);
    fireEvent.select(area());
    expect(colored(container, 'bracket')).toEqual(['(', ')']);
  });
});
