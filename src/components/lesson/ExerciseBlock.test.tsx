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
