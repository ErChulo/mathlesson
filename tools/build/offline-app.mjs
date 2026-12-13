// Runs after the offline build: gives the web build a copy of the self-contained app, so it can
// make student copies without fetching (connect-src is 'none'). Loaded only when asked for.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

if (existsSync('dist')) {
  writeFileSync('dist/offline-app.js', `window.mlOfflineApp=${JSON.stringify(readFileSync('dist-offline/index.html', 'utf8'))};\n`);
}
