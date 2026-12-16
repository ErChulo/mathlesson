// v4.9.22 drew 3D explorations with Plotly: zoom, values under the pointer, contour lines and
// numbered axes.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Surface } from './Surface';

// z = x over x in 0..4, y in 0..2.
const heights = Array.from({ length: 5 }, () => [0, 1, 2, 3, 4]);
const draw = () => render(<Surface heights={heights} xrange={[0, 4]} yrange={[0, 2]} label="Ramp" />);
const surface = () => screen.getByRole('group', { name: /Ramp/ });
const svg = (container: HTMLElement) => container.querySelector('svg')!;
const width = (container: HTMLElement) => Number(svg(container).getAttribute('viewBox')!.split(' ')[2]);

describe('3D surface', () => {
  it('numbers its three axes and names them', () => {
    const { container } = draw();
    const axis = (name: string) => [...container.querySelectorAll(`[data-axis="${name}"] text`)].map((text) => text.textContent);

    expect(axis('x')).toEqual(['0', '2', '4', 'x']);
    expect(axis('y')).toEqual(['0', '1', '2', 'y']);
    expect(axis('z')).toEqual(['-4', '0', '4', 'z']);
  });

  it('draws lines of equal height', () => {
    const { container } = draw();

    expect(container.querySelectorAll('.surface-contour').length).toBeGreaterThan(0);
  });

  it('tells the values of the point under the pointer, until it leaves', () => {
    const { container } = draw();
    expect(screen.queryByText(/^x = /)).not.toBeInTheDocument();

    fireEvent.pointerOver(container.querySelector('polygon[data-at="2,3"]')!);
    expect(screen.getByText('x = 3, y = 1, z = 3')).toBeInTheDocument();

    fireEvent.pointerLeave(surface());
    expect(screen.queryByText(/^x = /)).not.toBeInTheDocument();
  });

  it('zooms with + and −, within limits, and with the wheel without scrolling the page', () => {
    const { container } = draw();
    const whole = width(container);

    fireEvent.keyDown(surface(), { key: '+' });
    expect(width(container)).toBeLessThan(whole);
    fireEvent.keyDown(surface(), { key: '-' });
    expect(width(container)).toBeCloseTo(whole);
    for (let i = 0; i < 40; i++) fireEvent.keyDown(surface(), { key: '+' });
    expect(width(container)).toBeCloseTo(whole / 4);

    fireEvent.keyDown(surface(), { key: '0' });
    expect(width(container)).toBeCloseTo(whole);
    expect(fireEvent.wheel(surface(), { deltaY: -100 })).toBe(false);
    expect(width(container)).toBeLessThan(whole);
  });

  it('zooms when two fingers move apart', () => {
    const { container } = draw();
    const whole = width(container);
    const pointer = (type: string, pointerId: number, clientX: number) => {
      const event = new MouseEvent(type, { clientX, clientY: 0, bubbles: true });
      Object.defineProperty(event, 'pointerId', { value: pointerId });
      fireEvent(surface(), event);
    };

    pointer('pointerdown', 1, 100);
    pointer('pointerdown', 2, 200);
    pointer('pointermove', 2, 300);
    expect(width(container)).toBeCloseTo(whole / 2);
    pointer('pointerup', 1, 100);
    pointer('pointerup', 2, 300);
  });
});
