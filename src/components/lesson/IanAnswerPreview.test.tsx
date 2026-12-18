// Gate A3 (ADR-0040): the student's entry drawn as notation, by the owner's components, under the math field.
import { render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IanAnswerPreview } from './IanAnswerPreview';

describe('the preview of an answer in actuarial notation', () => {
  it('says what it is for before anything is typed', () => {
    render(<IanAnswerPreview latex="" />);
    expect(screen.getByText('Your answer will be drawn here as notation.')).toBeInTheDocument();
  });

  it('says so when the entry is not a symbol, instead of drawing nothing', () => {
    render(<IanAnswerPreview latex="x+1" />);
    expect(screen.getByRole('status')).toHaveTextContent('Not a symbol I can read yet.');
  });

  it('draws a symbol from the four corners with the library, named for a screen reader', async () => {
    render(<IanAnswerPreview latex="{}_{5}p_{x}" />);
    const drawn = await screen.findByRole('img', { name: 'Your answer as notation' });
    const symbol = drawn.querySelector('act-symb')!;
    expect(symbol).toHaveAttribute('principal', 'p');
    expect(symbol).toHaveAttribute('ll', '5');
    expect(symbol).toHaveAttribute('lr', 'x');
    await waitFor(() => expect(customElements.get('act-symb')).toBeDefined());
  });

  it('draws the accent, the angle and a mark over a status, in the library’s own macros', async () => {
    render(<IanAnswerPreview latex="\ddot{a}_{\overset{1}{x}:\overline{n|}}^{(12)}" />);
    const symbol = (await screen.findByRole('img')).querySelector('act-symb')!;
    expect(symbol).toHaveAttribute('accent', 'due');
    expect(symbol).toHaveAttribute('ur', '(12)');
    expect(symbol).toHaveAttribute('lr', '\\nthtop{1}{x}:\\angl{n}');
  });

  it('draws a two-letter symbol with the scripts the library gives it', async () => {
    render(<IanAnswerPreview latex="\left(Ia\right)_{x:\overline{n|}}" />);
    const macro = (await screen.findByRole('img')).querySelector('act-math')!;
    expect(macro.textContent).toBe('\\actsymb{\\twoletsymb{I}{a}}{x:\\angl{n}}');
  });

  it('follows the entry as it changes', async () => {
    const { rerender } = render(<IanAnswerPreview latex="A_{x}" />);
    await screen.findByRole('img');
    rerender(<IanAnswerPreview latex="not a symbol" />);
    expect(screen.getByRole('status')).toHaveTextContent('Not a symbol');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('draws a roof and a precedence number in the library’s own words', async () => {
    render(<IanAnswerPreview latex="A_{\overgroup{\overset{1}{x}\underset{2}{y}}:\overline{n|}}" />);
    const symbol = (await screen.findByRole('img')).querySelector('act-symb')!;
    expect(symbol).toHaveAttribute('lr', '\\overanglebracket{\\nthtop{1}{x}\\nthbottom{2}{y}}:\\angl{n}');
  });

  it('draws a bar over a joint status as the joint bar', async () => {
    render(<IanAnswerPreview latex="A_{\overline{xy}}" />);
    expect((await screen.findByRole('img')).querySelector('act-symb')).toHaveAttribute('lr', '\\joint{xy}');
  });
});
