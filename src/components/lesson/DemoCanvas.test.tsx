import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installMatchMedia } from '../../test/matchMedia';
import DemoCanvas from './DemoCanvas';

const context = {
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  moveTo: vi.fn(),
  lineTo: vi.fn(),
  stroke: vi.fn(),
  fillText: vi.fn(),
};
let frames: FrameRequestCallback[] = [];
const cancel = vi.fn(() => (frames = []));
const nextFrame = () => act(() => frames.splice(0).forEach((callback) => callback(0)));

beforeEach(() => {
  frames = [];
  // Its colors and line widths are set on it too.
  Object.values(context).forEach((value) => typeof value === 'function' && value.mockClear());
  cancel.mockClear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as never);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal('cancelAnimationFrame', cancel);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('demo canvas (v4.9.22 initDemoMedia)', () => {
  it('animates, can be paused, and stops when it goes away', () => {
    const { unmount } = render(<DemoCanvas theme="dark" />);
    expect(screen.getByRole('img', { name: /two moving waves/ })).toBeInTheDocument();
    nextFrame();
    expect(context.fillRect).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('button', { name: 'Pause animation' }));
    nextFrame();
    expect(frames).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Play animation' }));
    expect(frames).toHaveLength(1);
    unmount();
    expect(cancel).toHaveBeenCalled();
    expect(frames).toHaveLength(0);
  });

  it('starts still when reduced motion is asked for', () => {
    installMatchMedia({ '(prefers-reduced-motion: reduce)': true });
    render(<DemoCanvas theme="dark" />);

    expect(context.fillRect).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument();
  });
});
