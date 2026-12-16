import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Narration from './Narration';

const audio = () => screen.getByLabelText<HTMLAudioElement>('Intro');

describe('lesson narration (v4.9.22 #lesson-audio)', () => {
  it.each(['data:audio/wav;base64,UklGRg==', 'audio/intro.mp3'])('offers controls for %s, without autoplay', (src) => {
    render(<Narration src={src} label="Intro" />);

    expect(audio()).toHaveAttribute('src', src);
    expect(audio()).toHaveAttribute('controls');
    expect(audio()).not.toHaveAttribute('autoplay');
  });

  it('plays narration from another website, without contacting it before Play (ADR-0035)', () => {
    render(<Narration src="https://example.com/a.mp3" label="Intro" />);

    expect(audio()).toHaveAttribute('src', 'https://example.com/a.mp3');
    expect(audio()).toHaveAttribute('preload', 'none');
    expect(screen.getByText(/comes from example\.com/)).toBeInTheDocument();
  });

  it.each(['//example.com/a.mp3', 'javascript:alert(1)', ' HTTP://example.com/a.mp3', 'https:', 'file:///a.mp3'])(
    'explains instead of loading %s',
    (src) => {
      const { container } = render(<Narration src={src} label="Intro" />);

      expect(container.querySelector('audio')).toBeNull();
      expect(screen.getByText(/cannot be played/)).toBeInTheDocument();
    },
  );
});
