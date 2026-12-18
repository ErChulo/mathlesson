import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InsertBar } from './InsertBar';

function open(choice: string) {
  const onInsert = vi.fn();
  render(<InsertBar onInsert={onInsert} />);
  fireEvent.change(screen.getByLabelText('Insert'), { target: { value: choice } });
  return onInsert;
}

describe('the plot forms keep the fields of the v4.9.22 form', () => {
  it('2D: axis labels and height are written', () => {
    const onInsert = open('explore-2d');
    fireEvent.change(screen.getByLabelText('x label'), { target: { value: 't' } });
    fireEvent.change(screen.getByLabelText('y label'), { target: { value: 'v' } });
    fireEvent.change(screen.getByLabelText('Height (px)'), { target: { value: '320' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert block' }));

    const html = onInsert.mock.calls[0][0] as string;
    expect(html).toContain('data-xlabel="t" data-ylabel="v"');
    expect(html).toContain('style="height:320px;"');
  });

  it('3D: the y range replaces the labels', () => {
    const onInsert = open('explore-3d');
    expect(screen.queryByLabelText('x label')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('y from'), { target: { value: '-1' } });
    fireEvent.change(screen.getByLabelText('y to'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Insert block' }));

    expect(onInsert.mock.calls[0][0]).toContain('data-yrange="[-1,2]"');
  });
});
