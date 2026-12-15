import { useEffect, useRef, useState } from 'react';

const DURATION = 3;

/** The demo lesson's tone (v4.9.22 makeAudioBuffer): 440 Hz and two overtones, faded in and out. */
export function toneSamples(sampleRate: number): number[] {
  return Array.from({ length: sampleRate * DURATION }, (_, i) => {
    const t = i / sampleRate;
    const envelope = Math.min(t / 0.05, 1, (DURATION - t) / 0.1);
    const wave = (hz: number) => Math.sin(2 * Math.PI * hz * t);
    return 0.35 * envelope * (wave(440) + 0.4 * wave(880) + 0.15 * wave(1320));
  });
}

type Playing = { context: AudioContext; source: AudioBufferSourceNode; timer: number };

export default function DemoAudio() {
  const playing = useRef<Playing | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  function release() {
    const current = playing.current;
    if (!current) return;
    playing.current = null;
    window.clearInterval(current.timer);
    try {
      current.source.stop();
    } catch {
      // Already stopped.
    }
    void current.context.close();
  }

  function stop() {
    release();
    setElapsed(null);
  }

  // Leaving the section ends the sound.
  useEffect(() => release, []);

  function play() {
    stop();
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) {
      setFailed(true);
      return;
    }
    const context = new Context();
    const samples = toneSamples(context.sampleRate);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    const startedAt = context.currentTime;
    source.start();
    const timer = window.setInterval(() => {
      const seconds = context.currentTime - startedAt;
      if (seconds >= DURATION) stop();
      else setElapsed(seconds);
    }, 100);
    playing.current = { context, source, timer };
    setElapsed(0);
  }

  return (
    <div className="demo-audio">
      <button data-tip="audio-play" type="button" onClick={play}>
        Play
      </button>
      <div className="demo-audio-progress">
        <progress aria-label="Audio progress" max={DURATION} value={elapsed ?? 0} />
        <span>
          {(elapsed ?? 0).toFixed(1)} / {DURATION.toFixed(1)} s
        </span>
      </div>
      <button data-tip="audio-stop" type="button" onClick={stop}>
        Stop
      </button>
      {failed ? <p className="renderer-diagnostic">This browser cannot play the sound.</p> : null}
    </div>
  );
}
