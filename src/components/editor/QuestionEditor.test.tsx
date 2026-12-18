// Gate A3 (ADR-0040): a quiz question whose answer is an actuarial symbol is authored with the symbol fields.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { QuizQuestion } from '../../lessons/types';
import { QuestionEditor } from './QuestionEditor';

describe('the question editor, for an answer in actuarial notation', () => {
  it('offers it for a math question only', () => {
    const { rerender } = render(<QuestionEditor question={{ type: 'math', stem: '', answer: '' }} onChange={() => undefined} />);
    expect(screen.getByLabelText('Answer is actuarial notation')).not.toBeChecked();
    rerender(<QuestionEditor question={{ type: 'tf', stem: '', answer: true }} onChange={() => undefined} />);
    expect(screen.queryByLabelText('Answer is actuarial notation')).not.toBeInTheDocument();
  });

  it('marks the question and stores the symbol as its answer', () => {
    const onChange = vi.fn<(question: QuizQuestion) => void>();
    const { rerender } = render(<QuestionEditor question={{ type: 'math', stem: 'Q', answer: '2x' }} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Answer is actuarial notation'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ notation: 'ian', answer: expect.stringContaining('<act-') }));

    const marked = onChange.mock.lastCall![0];
    rerender(<QuestionEditor question={marked} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Symbol'), { target: { value: 'act-px' } });
    fireEvent.change(screen.getByLabelText('Duration (lower left)'), { target: { value: '5' } });
    expect(String(onChange.mock.lastCall![0].answer)).toMatch(/^<act-px x="x" t="5"/);
  });

  it('takes the mark off and gives back a plain answer field', () => {
    const onChange = vi.fn<(question: QuizQuestion) => void>();
    render(<QuestionEditor question={{ type: 'math', stem: 'Q', notation: 'ian', answer: '<act-px x="x"></act-px>' }} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Answer is actuarial notation'));
    const next = onChange.mock.lastCall![0];
    expect(next.notation).toBeUndefined();
    expect(next.answer).toBe('');
  });

  it('keeps the symbol an author already stored, instead of replacing it with a sample', () => {
    const onChange = vi.fn<(question: QuizQuestion) => void>();
    render(<QuestionEditor question={{ type: 'math', stem: 'Q', notation: 'ian', answer: '<act-annuity x="y" n="k" due></act-annuity>' }} onChange={onChange} />);
    expect(screen.getByLabelText('Symbol')).toHaveValue('act-annuity');
    expect(screen.getByLabelText(/^Status or age/)).toHaveValue('y');
    expect(onChange).not.toHaveBeenCalled();
  });
});

// ADR-0040/0041: the answer form offers only what a student can build and the reader can match.
describe('the symbol fields of an answer', () => {
  const open = () => {
    render(<QuestionEditor question={{ type: 'math', stem: 'Q', notation: 'ian', answer: '<act-ax x="x" n="n"></act-ax>' }} onChange={() => undefined} />);
    return screen.getByLabelText('Symbol') as HTMLSelectElement;
  };

  it('lists the letters, the general symbol and the two-letter symbol, not the angle, roof or precedence elements', () => {
    const tags = [...open().options].map((option) => option.value);
    expect(tags).toEqual(expect.arrayContaining(['act-ax', 'act-annuity', 'act-px', 'act-symb', 'act-twolet']));
    for (const tag of ['act-angl', 'act-roof', 'act-preced', 'act-math']) expect(tags).not.toContain(tag);
  });

  it('has no prefix field, which a student cannot enter', () => {
    open();
    expect(screen.queryByLabelText(/prefix/i)).not.toBeInTheDocument();
  });

  it('keeps both in the Insert bar form, which is for lessons', () => {
    render(<QuestionEditor question={{ type: 'math', stem: 'Q', answer: '' }} onChange={() => undefined} />);
    expect(screen.queryByLabelText('Symbol')).not.toBeInTheDocument();
  });
});
