// The app's side of the sandbox for lesson JavaScript (ADR-0037). The frame has only `allow-scripts`:
// an opaque origin with no way to the app's page or storage, under the app's own Content-Security-Policy,
// which gives it no network. Lesson code never runs outside it.
import boot from './boot.json';
import { librariesFor } from './libraries';

export type Job =
  | { kind: 'table'; code: string; isFunction: boolean }
  | { kind: 'chart'; code: string }
  | { kind: 'sample'; code: string; surface: boolean; xs: number[]; ys: number[]; params: Record<string, number> }
  | { kind: 'board'; code: string; height: number; colors: { text: string; muted: string } };

export type Reply = { done: unknown } | { error: string };

const PAGE = `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;background:transparent}</style><script>${boot.script}</script>`;
const TIMEOUT = 15_000;

/** Loads the job into `frame` and reports once. Returns a function that stops listening. */
export function runInFrame(frame: HTMLIFrameElement, job: Job, reply: (result: Reply) => void): () => void {
  let stopped = false;
  let timer = 0;
  const finish = (result: Reply) => {
    if (stopped) return;
    window.clearTimeout(timer);
    reply(result);
  };
  const listen = (event: MessageEvent) => {
    if (event.source !== frame.contentWindow || !event.data) return;
    const data = event.data as { ready?: unknown; done?: unknown; error?: unknown };
    if (data.ready) {
      void librariesFor(job.kind).then((sources) => {
        if (stopped) return;
        for (const source of sources) frame.contentWindow?.postMessage(source, '*');
        frame.contentWindow?.postMessage(`__run(${JSON.stringify(job)})`, '*');
      }, () => finish({ error: 'The script could not load.' }));
    } else if (data.error !== undefined) finish({ error: String(data.error).slice(0, 300) });
    else if (data.done !== undefined) finish({ done: data.done });
  };
  window.addEventListener('message', listen);
  timer = window.setTimeout(() => finish({ error: 'The script did not finish.' }), TIMEOUT);
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.srcdoc = PAGE;
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.removeEventListener('message', listen);
  };
}

/** A frame that is never shown, and stays until closed, for a script that has more to do later. */
export function openHidden(job: Job, reply: (result: Reply) => void): { send(source: string): void; close(): void } {
  const frame = document.createElement('iframe');
  frame.hidden = true;
  document.body.append(frame);
  const stop = runInFrame(frame, job, reply);
  return {
    send: (source) => frame.contentWindow?.postMessage(source, '*'),
    close: () => {
      stop();
      frame.remove();
    },
  };
}

/** Runs a job in a frame that is never shown, then removes it. */
export function runHidden(job: Job, reply: (result: Reply) => void): () => void {
  const frame = openHidden(job, (result) => {
    frame.close();
    reply(result);
  });
  return frame.close;
}
