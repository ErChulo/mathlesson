import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

const WIDTH = 800;
const HEIGHT = 200;

/** One frame of v4.9.22's placeholder for a video: two moving waves. */
function draw(canvas: HTMLCanvasElement, time: number) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const style = getComputedStyle(document.documentElement);
  const color = (token: string) => style.getPropertyValue(token).trim();
  const wave = (stroke: string, width: number, y: (x: number) => number) => {
    context.beginPath();
    context.strokeStyle = color(stroke);
    context.lineWidth = width;
    for (let x = 0; x < WIDTH; x++) {
      const at = HEIGHT / 2 + y(x / WIDTH) * HEIGHT;
      if (x === 0) context.moveTo(x, at);
      else context.lineTo(x, at);
    }
    context.stroke();
  };
  context.fillStyle = color('--color-surface');
  context.fillRect(0, 0, WIDTH, HEIGHT);
  wave('--color-accent', 2, (x) => Math.sin(x * 4 * Math.PI + time) * 0.28 + Math.sin(x * 8 * Math.PI + time * 1.5) * 0.1);
  wave('--color-warning', 1.5, (x) => Math.cos(x * 6 * Math.PI + time * 0.8) * 0.18);
  context.fillStyle = color('--color-text-muted');
  context.font = '11px monospace';
  context.fillText("Canvas placeholder — replace with <video src='scene.mp4'>", 12, HEIGHT - 10);
}

export default function DemoCanvas({ theme }: { theme: 'light' | 'dark' }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef(0);
  const reducedMotion = useReducedMotion();
  const [choice, setChoice] = useState<boolean | null>(null);
  const running = choice ?? !reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current!;
    // The colors follow the theme, so a paused frame is drawn again too.
    draw(canvas, timeRef.current);
    if (!running) return undefined;
    let frame = 0;
    const step = () => {
      timeRef.current += 0.04;
      draw(canvas, timeRef.current);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [running, theme]);

  return (
    <div className="demo-canvas">
      <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} role="img" aria-label="Animation of two moving waves" />
      <button data-tip="animation" type="button" onClick={() => setChoice(!running)}>
        {running ? 'Pause animation' : 'Play animation'}
      </button>
    </div>
  );
}
