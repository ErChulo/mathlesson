import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DemoAudio, { toneSamples } from './DemoAudio';

const sources: Array<{ start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }> = [];
const contexts: FakeContext[] = [];

class FakeContext {
  sampleRate = 100;
  currentTime = 0;
  destination = {};
  close = vi.fn();
  constructor() {
    contexts.push(this);
  }
  createBuffer(_: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource() {
    const source = { start: vi.fn(), stop: vi.fn(), connect: vi.fn(), buffer: null };
    sources.push(source);
    return source;
  }
}

beforeEach(() => {
  sources.length = 0;
  contexts.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', FakeContext);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const after = (seconds: number) => {
  contexts.at(-1)!.currentTime = seconds;
  act(() => void vi.advanceTimersByTime(100));
};

describe('demo audio (v4.9.22 initDemoMedia)', () => {
  it('plays a three-second tone and shows the progress', () => {
    render(<DemoAudio />);
    expect(screen.getByText('0.0 / 3.0 s')).toBeInTheDocument();
    expect(contexts).toHaveLength(0);

    click('Play');
    after(1.5);

    expect(sources[0].start).toHaveBeenCalled();
    expect(screen.getByText('1.5 / 3.0 s')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Audio progress' })).toHaveAttribute('value', '1.5');
  });

  it('resets when the tone ends, on Stop, and frees the audio on unmount', () => {
    const { unmount } = render(<DemoAudio />);
    click('Play');
    after(3.2);
    expect(screen.getByText('0.0 / 3.0 s')).toBeInTheDocument();
    expect(contexts[0].close).toHaveBeenCalled();

    click('Play');
    click('Stop');
    expect(sources[1].stop).toHaveBeenCalled();

    click('Play');
    unmount();
    expect(contexts[2].close).toHaveBeenCalled();
  });

  it('says so where the browser has no Web Audio', () => {
    vi.stubGlobal('AudioContext', undefined);
    render(<DemoAudio />);

    click('Play');

    expect(screen.getByText('This browser cannot play the sound.')).toBeInTheDocument();
  });

  it('fades in and out and never clips', () => {
    const samples = toneSamples(1000);

    expect(samples).toHaveLength(3000);
    expect(samples[0]).toBe(0);
    expect(Math.abs(samples[2999])).toBeLessThan(0.02);
    expect(Math.max(...samples.map(Math.abs))).toBeLessThan(1);
  });
});
