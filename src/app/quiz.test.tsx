import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';
import { storageKeys } from './storageKeys';

let storage: Storage;
beforeAll(async () => {
  await Promise.all([import('../renderers/katex/katexRuntime'), import('../components/quiz/QuizPanel')]);
}, 60_000);
beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const question = (n: number) => screen.getByRole('group', { name: `Question ${n} of 5` });
const radio = (n: number, name: RegExp | string) => within(question(n)).getByRole('radio', { name });

async function openQuiz() {
  click(/^Quiz/);
  await screen.findByRole('heading', { level: 1, name: 'Framework Demo quiz' });
}

async function answerAll() {
  fireEvent.click(radio(1, 'Plotly.js'));
  fireEvent.click(radio(2, 'True'));
  fireEvent.click(radio(3, 'False'));
  fireEvent.input(await within(question(4)).findByLabelText('Your answer'), { target: { value: '0' } });
  fireEvent.change(within(question(5)).getByLabelText('Your response'), { target: { value: 'readable' } });
}

describe('quiz', () => {
  it('submits, scores and locks the answers', async () => {
    render(<App />);
    await openQuiz();
    await answerAll();

    click('Submit quiz');

    expect(screen.getByRole('status', { name: 'Quiz score' })).toHaveTextContent('100%');
    expect(screen.getByText('4/4 auto-graded · Excellent')).toBeInTheDocument();
    expect(radio(1, 'Plotly.js')).toBeDisabled();
    await waitFor(() => expect(screen.getByRole('button', { name: /^Quiz/ })).toHaveAccessibleName(/100%/));
  });

  it('marks a perfect quiz with a seal and words, once, and shows it still on return without the flourish', async () => {
    const { unmount } = render(<App />);
    await openQuiz();
    await answerAll();
    click('Submit quiz');

    const verdict = screen.getByRole('status', { name: 'Quiz score' });
    expect(within(verdict).getByText('Full marks.')).toBeInTheDocument();
    expect(within(verdict).getByTestId('seal')).toHaveAttribute('data-tier', 'full');
    expect(verdict).toHaveClass('fresh');
    unmount();

    render(<App />);
    const again = await screen.findByRole('status', { name: 'Quiz score' });
    expect(within(again).getByText('Full marks.')).toBeInTheDocument();
    expect(again).not.toHaveClass('fresh');
  });

  it('answers a low score with encouragement and no seal', async () => {
    render(<App />);
    await openQuiz();
    fireEvent.click(radio(1, 'D3.js'));
    fireEvent.click(radio(2, 'False'));
    fireEvent.click(radio(3, 'True'));
    fireEvent.input(await within(question(4)).findByLabelText('Your answer'), { target: { value: '7' } });
    click('Submit quiz');

    const verdict = screen.getByRole('status', { name: 'Quiz score' });
    expect(within(verdict).getByText('Keep going.')).toBeInTheDocument();
    expect(within(verdict).queryByTestId('seal')).not.toBeInTheDocument();
    expect(verdict).toHaveTextContent('0%');
  });

  it('shows what was expected and the hint after a wrong math answer', async () => {
    render(<App />);
    await openQuiz();
    fireEvent.input(await within(question(4)).findByLabelText('Your answer'), { target: { value: '1' } });
    expect(screen.queryByText(/famous results/)).not.toBeInTheDocument();

    click('Submit quiz');

    expect(within(question(4)).getByText('Incorrect')).toBeInTheDocument();
    expect(question(4)).toHaveTextContent('Expected:');
    expect(question(4)).toHaveTextContent('This is one of the most famous results');
    expect(within(question(1)).getByText('No answer')).toBeInTheDocument();
  });

  it('keeps answers and the result across a reload, per lesson', async () => {
    const { unmount } = render(<App />);
    await openQuiz();
    await answerAll();
    click('Submit quiz');
    unmount();

    render(<App />);
    expect(await screen.findByRole('status', { name: 'Quiz score' })).toHaveTextContent('100%');
    expect(radio(1, 'Plotly.js')).toBeChecked();
    expect(await within(question(4)).findByLabelText('Your answer')).toHaveValue('0');
    expect(JSON.parse(storage.getItem(storageKeys.quiz('demo'))!).submitted).toBe(true);

    fireEvent.change(screen.getByLabelText('Lesson'), { target: { value: 'bayes' } });
    click(/^Quiz/);
    await screen.findByRole('heading', { level: 1, name: 'Bayesian Inference quiz' });
    expect(screen.queryByRole('status', { name: 'Quiz score' })).not.toBeInTheDocument();
  });

  it('reset clears the answers and the score', async () => {
    render(<App />);
    await openQuiz();
    await answerAll();
    click('Submit quiz');

    click('Reset quiz');

    expect(screen.queryByRole('status', { name: 'Quiz score' })).not.toBeInTheDocument();
    expect(radio(1, 'Plotly.js')).not.toBeChecked();
    expect(within(question(5)).getByLabelText('Your response')).toHaveValue('');
    await waitFor(() => expect(within(question(4)).getByLabelText('Your answer')).toHaveValue(''));
  });
});

describe('quiz review (QUIZ-004)', () => {
  it('jumps to the answers and back to the score after submitting', async () => {
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this);
    };
    render(<App />);
    await openQuiz();
    expect(screen.queryByRole('button', { name: 'Review answers' })).not.toBeInTheDocument();
    click('Submit quiz');

    click('Review answers');
    expect(scrolled.at(-1)).toBe(question(1));
    click('Back to score');
    expect(scrolled.at(-1)).toBe(screen.getByRole('status', { name: 'Quiz score' }));
  });
});

describe('score bar, Retake and Print (v4.9.22)', () => {
  it('shrinks the score to a bar while reviewing, and retakes from it', async () => {
    render(<App />);
    click('Quiz');
    await screen.findByRole('group', { name: 'Question 1 of 5' });
    click('Submit quiz');
    const score = () => screen.getByRole('status', { name: 'Quiz score' });
    expect(within(score()).getByRole('button', { name: 'Retake' })).toBeInTheDocument();
    click('Review answers');
    expect(score()).toHaveClass('compact');
    expect(score()).toHaveTextContent('Saved score');
    click('Back to score');
    expect(score()).not.toHaveClass('compact');
    click('Retake');
    expect(screen.queryByRole('status', { name: 'Quiz score' })).toBeNull();
  });

  it('opens the print view from the top bar', async () => {
    render(<App />);
    click('Print lesson');
    expect(await screen.findByRole('region', { name: 'Print view' }, { timeout: 30_000 })).toBeInTheDocument();
  }, 60_000);
});
