// What v4.9.22 did to a lesson's <video> elements (initVideoBlocks).

/** Controls, inline playback, and a note naming the file when it cannot load. Safe to call twice. */
export function prepareVideos(root: ParentNode) {
  root.querySelectorAll('video').forEach((video) => {
    if (video.dataset.ready) return;
    video.dataset.ready = 'true';
    video.controls = true;
    if (!video.hasAttribute('preload')) video.setAttribute('preload', 'metadata');
    video.setAttribute('playsinline', '');
    const sources = [...video.querySelectorAll('source')];
    const src = video.getAttribute('src') ?? sources[0]?.getAttribute('src') ?? '';
    let told = false;
    const fail = () => {
      if (told) return;
      told = true;
      const note = document.createElement('p');
      note.className = 'unsupported-block';
      note.setAttribute('role', 'status');
      note.textContent = `Video could not load: ${src || 'no file named'}. Check that the file is in the same folder as the app and that its name matches exactly.`;
      video.after(note);
    };
    // A missing file raises the error on the <source>, not on the video.
    [video, ...sources].forEach((element) => element.addEventListener('error', fail));
    // v4.9.22 started loading every video here. Without this, preload="none" never tries, so a missing file is never reported.
    try {
      video.load();
    } catch {
      // A browser that cannot load media has nothing to report.
    }
  });
}
