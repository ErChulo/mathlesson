/** Only what media-src allows (tools/build/csp.mjs): a data: URL, or a file next to the app. */
const playable = (src: string) => /^\s*data:audio\//i.test(src) || !/^\s*([a-z][a-z0-9+.-]*:|[\\/]{2})/i.test(src);

/** A lesson's narration (v4.9.22 #lesson-audio), with the browser's own controls. */
export default function Narration({ src, label }: { src: string; label: string }) {
  return (
    <div className="narration">
      <span>{label}</span>
      {playable(src) ? (
        <audio controls preload="metadata" src={src} aria-label={label} />
      ) : (
        <p className="renderer-diagnostic">
          This narration cannot be played: the app does not load sound from other sites. A file next to the app, or one inside the lesson, works.
        </p>
      )}
    </div>
  );
}
