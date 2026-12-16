// A lesson's board code that the app cannot read: it runs as JavaScript in a sandboxed frame, which
// is also where the board is shown (ADR-0037).
import { useEffect, useRef, useState } from 'react';
import { runInFrame } from '../../sandbox/frame';

export default function SandboxBoard({ code, title, height }: { code: string; title: string; height: number }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const style = getComputedStyle(document.documentElement);
    const token = (name: string) => style.getPropertyValue(name).trim();
    return runInFrame(frameRef.current!, { kind: 'board', code, height, colors: { text: token('--color-text'), muted: token('--color-text-muted') } }, (reply) => {
      if ('error' in reply) setProblem(`Geometry board: ${reply.error}`);
    });
  }, [code, height]);

  return (
    <figure className="geometry-board">
      <figcaption>{title}</figcaption>
      <div className="geometry-frame">
        <iframe ref={frameRef} className="sandbox-board" title={title} height={height} />
      </div>
      {problem ? <p className="renderer-diagnostic">{problem}</p> : null}
    </figure>
  );
}
