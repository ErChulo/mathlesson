/** Only what media-src allows (tools/build/csp.mjs): a data: URL, a file next to the app, or https. */
const local = (src: string) => /^\s*data:audio\//i.test(src) || !/^\s*([a-z][a-z0-9+.-]*:|[\\/]{2})/i.test(src);

/** The host of an https address; empty for anything else. */
function site(src: string): string {
  if (!/^\s*https:\/\//i.test(src)) return '';
  try {
    return new URL(src).host;
  } catch {
    return '';
  }
}

/** A lesson's narration (v4.9.22 #lesson-audio), with the browser's own controls. */
export default function Narration({ src, label }: { src: string; label: string }) {
  const from = site(src);
  return (
    <div className="narration">
      <span>{label}</span>
      {from || local(src) ? (
        // Another site is not contacted until Play is pressed (ADR-0035).
        <audio controls preload={from ? 'none' : 'metadata'} src={src} aria-label={label} />
      ) : (
        <p className="renderer-diagnostic">
          This narration cannot be played. It needs an https address, a file next to the app, or sound inside the lesson.
        </p>
      )}
      {from ? <small>This sound comes from {from}.</small> : null}
    </div>
  );
}
