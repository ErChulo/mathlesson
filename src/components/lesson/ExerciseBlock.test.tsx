import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createMathLiveAdapter } from '../../renderers/mathlive/mathliveAdapter';
import { createFakeMathLive } from '../../test/fakeMathLive';
import { ExerciseBlock } from './ExerciseBlock';

const adapter = createMathLiveAdapter(() => Promise.resolve(createFakeMathLive().runtime));
const exercise = { answer: 'x+1', hint: 'Factor first.' };

async function setup() {
  render(<ExerciseBlock adapter={adapter} exercise={exercise} sourceId="e" lessonId="l" sectionId="s" />);
  const field = await screen.findByLabelText('Your answer');
  // The button stays disabled until the answer field is ready.
  await waitFor(() => expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled());
  const check = () => fireEvent.click(screen.getByRole('button', { name: 'Check' }));
  const answer = (value: string) => {
    fireEvent.change(field, { target: { value } });
    check();
  };
  return { field: field as HTMLInputElement, check, answer };
}

describe('inline exercise (legacy exercise widget)', () => {
  it('asks for an answer first', async () => {
    const { check } = await setup();
    check();

    expect(screen.getByRole('status')).toHaveTextContent('Enter an answer first.');
  });

  it('shows the hint after the second wrong answer, not the first', async () => {
    const { answer } = await setup();
    answer('x');
    expect(screen.getByRole('status')).toHaveTextContent('Not quite — try again.');
    expect(screen.queryByText('Factor first.')).not.toBeInTheDocument();

    answer('x+2');
    expect(screen.getByRole('status')).toHaveTextContent('See hint below');
    expect(screen.getByText('Factor first.')).toBeInTheDocument();
  });

  it('keeps the hint on screen once it has appeared, even after a right answer (legacy)', async () => {
    const { answer } = await setup();
    answer('x');
    answer('x+2');
    expect(screen.getByText('Factor first.')).toBeInTheDocument();

    answer('1+x');
    expect(screen.getByRole('status')).toHaveTextContent('Correct');
    expect(screen.getByText('Factor first.')).toBeInTheDocument();
  });

  it('never shows the hint when the second try is right', async () => {
    const { answer } = await setup();
    answer('x');
    answer('1+x');
    expect(screen.queryByText('Factor first.')).not.toBeInTheDocument();
  });

  it('encourages after a wrong answer, differently each time, and not after a right one', async () => {
    const { answer } = await setup();
    answer('x');
    const first = screen.getByTestId('encouragement').textContent;
    expect(first).toBeTruthy();
    answer('x+2');
    const second = screen.getByTestId('encouragement').textContent;
    expect(second).not.toBe(first);

    answer('1+x');
    expect(screen.queryByTestId('encouragement')).not.toBeInTheDocument();
  });

  it('accepts an equivalent answer and locks', async () => {
    const { field, answer } = await setup();
    answer('1+x');

    expect(screen.getByRole('status')).toHaveTextContent('Correct');
    expect(screen.getByRole('button', { name: 'Check' })).toBeDisabled();
    expect(field.readOnly).toBe(true);
  });
});

// Gate A3 (ADR-0040): an exercise whose answer is an actuarial symbol.
describe('inline exercise in actuarial notation', () => {
  const symbol = { type: 'math', notation: 'ian', answer: '<act-px x="x" t="5"></act-px>' };

  async function setupSymbol() {
    render(<ExerciseBlock adapter={adapter} exercise={symbol} sourceId="e" lessonId="l" sectionId="s" />);
    const field = (await screen.findByLabelText('Your answer')) as HTMLInputElement;
    await waitFor(() => expect(screen.getByRole('button', { name: 'Check' })).toBeEnabled());
    const answer = (value: string) => {
      fireEvent.input(field, { target: { value } });
      fireEvent.click(screen.getByRole('button', { name: 'Check' }));
    };
    return { answer };
  }

  it('draws what is typed, and grades it as a symbol', async () => {
    const { answer } = await setupSymbol();
    expect(screen.getByText('Your answer will be drawn here as notation.')).toBeInTheDocument();

    answer('{}_{4}p_{x}');
    expect(await screen.findByRole('img', { name: 'Your answer as notation' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Not quite');

    answer('{}_5\\mathrm{p}_{ x }');
    expect(screen.getByRole('status')).toHaveTextContent('Correct');
  });

  it('draws no preview for an ordinary math exercise', async () => {
    await setup();
    expect(screen.queryByText('Your answer will be drawn here as notation.')).not.toBeInTheDocument();
  });
});
