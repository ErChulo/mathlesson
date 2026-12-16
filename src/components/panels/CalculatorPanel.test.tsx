import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CalculatorPanel from './CalculatorPanel';

const run = () => fireEvent.click(screen.getByRole('button', { name: 'Run' }));
const result = () => screen.getByRole('status', { name: 'Result' });

describe('calculator panel', () => {
  it('runs the chosen operation', async () => {
    render(<CalculatorPanel />);
    fireEvent.change(screen.getByLabelText('Expression or equation'), { target: { value: 'x^3' } });
    fireEvent.change(screen.getByLabelText('Operation'), { target: { value: 'differentiate' } });
    run();

    expect(await screen.findByText(/engine: Nerdamer[\s\S]*result: 3\*x\^2/)).toBeInTheDocument();
  });

  it('loads an example, and says what went wrong', async () => {
    render(<CalculatorPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Solve example' }));
    expect(screen.getByLabelText('Operation')).toHaveValue('solve');

    fireEvent.change(screen.getByLabelText('Expression or equation'), { target: { value: '' } });
    run();

    expect(await screen.findByText('Enter an expression first.')).toBeInTheDocument();
    expect(result()).toHaveTextContent('Enter an expression first.');
  });
});
