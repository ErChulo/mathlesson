import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Narration from './Narration';

describe('lesson narration (v4.9.22 #lesson-audio)', () => {
  it.each(['data:audio/wav;base64,UklGRg==', 'audio/intro.mp3'])('offers controls for %s, without autoplay', (src) => {
    render(<Narration src={src} label="Intro" />);
    const audio = screen.getByLabelText<HTMLAudioElement>('Intro');

    expect(audio).toHaveAttribute('src', src);
    expect(audio).toHaveAttribute('controls');
    expect(audio).not.toHaveAttribute('autoplay');
  });

  it.each(['https://example.com/a.mp3', '//example.com/a.mp3', 'javascript:alert(1)', ' HTTP://example.com/a.mp3'])(
    'explains instead of loading %s, which the content policy blocks',
    (src) => {
      const { container } = render(<Narration src={src} label="Intro" />);

      expect(container.querySelector('audio')).toBeNull();
      expect(screen.getByText(/cannot be played/)).toBeInTheDocument();
    },
  );
});
