// Gate A3 (ADR-0040): a quiz question whose answer is an actuarial symbol.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { Lesson } from '../../lessons/types';
import type { QuizState } from '../../quiz/quizState';
import QuizPanel from './QuizPanel';

const lesson: Lesson = {
  schemaVersion: 'mathlesson.lesson.v1',
  title: 'Notation',
  audio: { src: '', label: 'Narration' },
  sections: [{ id: 's-1', label: '§1', content: '<p>x</p>' }],
  quiz: [{ type: 'math', notation: 'ian', stem: 'Write the probability that (x) survives 5 years.', answer: '<act-px x="x" t="5"></act-px>', hint: 'Duration at the lower left.' }],
};

function Harness() {
  const [state, setState] = useState<QuizState>({ answers: {}, submitted: false });
  return <QuizPanel lessonId="l" lesson={lesson} state={state} onChange={(update) => setState(update)} theme="light" layoutKey="standard" />;
}

const type = async (value: string) => fireEvent.input(await screen.findByLabelText('Your answer'), { target: { value } });

describe('a quiz question in actuarial notation', () => {
  it('draws the answer as it is typed', async () => {
    render(<Harness />);
    expect(await screen.findByText('Your answer will be drawn here as notation.')).toBeInTheDocument();
    await type('{}_{5}p_{x}');
    expect(await screen.findByRole('img', { name: 'Your answer as notation' })).toBeInTheDocument();
  });

  it('marks a symbol right however it was typed', async () => {
    render(<Harness />);
    await type('{}_5\\mathrm{p}_{ x }');
    fireEvent.click(screen.getByRole('button', { name: 'Submit quiz' }));
    expect(await screen.findByText('Correct')).toBeInTheDocument();
  });

  it('shows the expected symbol drawn, not its markup run into math', async () => {
    render(<Harness />);
    await type('{}_{4}p_{x}');
    fireEvent.click(screen.getByRole('button', { name: 'Submit quiz' }));
    await screen.findByText('Incorrect');
    const group = screen.getByRole('group', { name: 'Question 1 of 1' });
    expect(within(group).getByText(/Expected:/)).toBeInTheDocument();
    expect(group.querySelector('.question-result act-px')).toHaveAttribute('t', '5');
    expect(group.querySelector('.question-result')!.textContent).not.toContain('<act-px');
    expect(group.querySelector('.question-result .katex-error')).toBeNull();
  });
});
