// The built app as a document. The self-contained build is that document already; the web build
// has it in offline-app.js (tools/build/offline-app.mjs), loaded from its own origin when asked.
type WithApp = Window & { mlOfflineApp?: string };

export function appDocument(): Promise<Document> {
  if (document.querySelector('script[type="module"]:not([src])')) return Promise.resolve(document);
  const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html');
  const loaded = (window as WithApp).mlOfflineApp;
  if (loaded) return Promise.resolve(parse(loaded));
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('offline-app.js', document.baseURI).href;
    script.onload = () => resolve(parse((window as WithApp).mlOfflineApp ?? ''));
    script.onerror = () => {
      script.remove();
      reject(new Error('The app could not be downloaded. Check the connection and try again.'));
    };
    document.head.append(script);
  });
}
