// Shared helpers for tools/parity/compare-apps.mjs: open v4.9.22 and the React app, and read a section.

export const APPS = {
  legacy: { url: `file://${process.cwd()}/legacy/mathlesson-v4.9.22/mathlesson.v4.9.22.html` },
  react: { url: `file://${process.cwd()}/dist-offline/index.html` },
};

export async function open(browser, name, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
  await page.goto(APPS[name].url, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  return page;
}

const clean = (text) => text.replace(/[​ ]/g, ' ').replace(/\s+/g, ' ').trim();

/** What a section looks like once it is drawn: its words and how many of each kind of thing it holds. */
export const signature = () => {
  const root = document.querySelector('.panel.active') ?? document.querySelector('#content .panel-card');
  if (!root) return null;
  // The app's own controls are not lesson content: hide them while reading, then show them again.
  const chrome = [...root.querySelectorAll('.mark-done-btn, .notes-panel, .section-notes, button.mark-done, .panel-actions, .section-actions, [data-app-chrome], nav, style, .katex-mathml, .section-footer, .notes-overlay, .notes-sheet, .notes-tab')];
  const before = chrome.map((el) => el.style.display);
  for (const el of chrome) el.style.display = 'none';
  const copy = root;
  const count = (selector) => root.querySelectorAll(selector).length;
  const kinds = {
    katex: count('.katex'),
    svg: count('svg'),
    canvas: count('canvas'),
    plotly: count('.js-plotly-plot'),
    jsxgraph: count('.jxgbox'),
    table: count('table'),
    mathField: count('math-field'),
    img: count('img'),
    video: count('video'),
    audio: count('audio'),
    callout: count('.callout'),
    exercise: count('.exercise-widget'),
    heading: count('h1, h2, h3, h4'),
  };
  const headings = [...copy.querySelectorAll('h1, h2, h3, h4')].filter((h) => h.checkVisibility?.()).map((h) => h.textContent.replace(/\s+/g, ' ').trim());
  const result = { kinds, headings, text: copy.innerText.replace(/[\u200b\u00a0]/g, ' ').replace(/\s+/g, ' ').trim() };
  chrome.forEach((el, k) => { el.style.display = before[k]; });
  return result;
};

