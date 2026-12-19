// Piece 10: the lesson editor's actions. The same steps in both apps: make a lesson (3 sections, 4 questions), move and
// delete a section, save, reload, open it, take its quiz, edit and save again, export it, delete it.
import { open } from '../lib.mjs';

const SECTIONS = [['§1 Alpha', '<h1>Alpha</h1><p>First $x^2$ text.</p>'], ['§2 Beta', '<h1>Beta</h1><p>Second text.</p>'], ['§3 Gamma', '<h1>Gamma</h1><p>Third text.</p>']];
const flat = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();

const legacy = {
  async panel(page) { await page.evaluate(() => [...document.querySelectorAll('.nav-item')].find((n) => /Lesson Editor/.test(n.innerText)).click()); await page.waitForTimeout(600); },
  async fresh(page) { await page.evaluate(() => document.getElementById('ed-new-btn').click()); },
  async title(page, v) { await page.evaluate((v) => { const t = document.getElementById('ed-title'); t.value = v; t.dispatchEvent(new Event('input', { bubbles: true })); }, v); },
  async addSection(page, [label, content]) {
    await page.evaluate(() => document.getElementById('ed-add-sec').click());
    await page.evaluate(([l, c]) => { for (const [id, v] of [['ed-sec-label', l], ['ed-sec-content', c]]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }, [label, content]);
  },
  async pick(page, i) { await page.evaluate((i) => document.querySelectorAll('#ed-sec-list .ed-list-item, #ed-sec-list > *')[i].click(), i); },
  async sectionLabels(page) { return page.evaluate(() => [...document.querySelectorAll('#ed-sec-list > *')].map((e) => e.innerText.replace(/[↑↓✕]/g, '').replace(/\s+/g, ' ').trim())); },
  async moveUp(page, i) { await page.evaluate((i) => document.querySelectorAll('#ed-sec-list > *')[i].querySelectorAll('button')[0].click(), i); },
  async remove(page, i) { await page.evaluate((i) => document.querySelectorAll('#ed-sec-list > *')[i].querySelectorAll('button')[2].click(), i); },
  async quizTab(page) { await page.evaluate(() => document.querySelector('.ed-tab[data-tab="quiz"]').click()); },
  async addQuestion(page, q) {
    await page.evaluate(() => document.getElementById('ed-add-q').click());
    await page.evaluate((q) => {
      const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
      set('ed-q-type', q.type); set('ed-q-stem', q.stem);
      if (q.type === 'mc') { q.options.forEach((o, i) => set(`ed-opt-${i}`, o)); const r = document.querySelectorAll('#ed-mc-fields input[type=radio]')[q.answer]; r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
      if (q.type === 'tf') set('ed-tf-answer', String(q.answer));
      if (q.type === 'math') set('ed-math-answer', q.answer);
      set('ed-q-feedback', q.feedback);
    }, q);
  },
  async questionCount(page) { return page.evaluate(() => document.getElementById('ed-q-list').children.length); },
  async save(page) { await page.evaluate(() => document.getElementById('ed-save-btn').click()); await page.waitForTimeout(500); return flat(await page.evaluate(() => document.getElementById('ed-status').innerText)); },
  async savedTitles(page) { return page.evaluate(() => [...document.querySelectorAll('#lesson-select option')].filter((o) => o.text.includes('★')).map((o) => o.text.replace('★', '').trim())); },
  async exportDraft(page) {
    await page.evaluate(() => document.querySelector('[data-ed-mode="export"]').click());
    const d = page.waitForEvent('download', { timeout: 15000 });
    await page.evaluate(() => document.getElementById('ed-export-btn').click());
    return d;
  },
  async remove_lesson(page) { await page.evaluate(() => document.getElementById('ed-delete-btn').click()); await page.waitForTimeout(600); },
  async openSaved(page, title) { await page.selectOption('#ed-saved-select', { label: title }); await page.waitForTimeout(500); },
};

const react = {
  async panel(page) {
    const button = page.getByRole('button', { name: /^Lesson editor$/i });
    if (!(await button.isVisible())) await page.getByRole('button', { name: 'Advanced panels' }).click();
    await button.click();
    await page.waitForTimeout(600);
  },
  async fresh(page) { await page.getByRole('button', { name: 'New lesson' }).click(); },
  async title(page, v) { await page.getByLabel('Lesson title').fill(v); },
  async addSection(page, [label, content]) {
    // A new lesson starts with one section that already has placeholder text; the first call fills that one.
    if (react.used) await page.getByRole('button', { name: 'Add section' }).click();
    react.used = true;
    await page.getByLabel('Section label').fill(label);
    const box = page.getByLabel('Content (HTML and LaTeX)').last();
    await box.focus(); await page.keyboard.press('Control+A'); await page.keyboard.insertText(content);
  },
  async sectionLabels(page) { return page.locator('.editor-list').first().locator('li').allInnerTexts().then((a) => a.map(flat)); },
  async pick(page, i) { await page.locator('.editor-list').first().locator('li button').nth(i).click(); },
  async moveUp(page, i) { await react.pick(page, i); await page.getByRole('button', { name: 'Move section up' }).click(); },
  async remove(page, i) { await react.pick(page, i); await page.getByRole('button', { name: 'Delete section' }).click(); },
  async quizTab() {},
  async addQuestion(page, q) {
    await page.getByRole('button', { name: 'Add question' }).click();
    await page.getByLabel('Question type').selectOption(q.type);
    await page.getByLabel('Question', { exact: true }).fill(q.stem);
    if (q.type === 'mc') { for (const [i, o] of q.options.entries()) await page.getByLabel(`Option ${i + 1}`, { exact: true }).fill(o); await page.getByLabel(`Option ${q.answer + 1} is correct`).check(); }
    if (q.type === 'tf') await page.getByLabel('Correct answer').selectOption(String(q.answer));
    if (q.type === 'math') await page.getByLabel(/^Answer \(LaTeX/).fill(q.answer);
    await page.getByLabel('Feedback or model answer').fill(q.feedback);
  },
  async questionCount(page) { return page.locator('.editor-list').nth(1).locator('li').count(); },
  async save(page) { await page.getByRole('button', { name: 'Save', exact: true }).click(); await page.waitForTimeout(500); return flat(await page.getByRole('status', { name: 'Editor status' }).innerText()); },
  async savedTitles(page) { return page.evaluate(() => JSON.parse(localStorage.getItem('mlr_imported') ?? '[]').map?.((e) => e.lesson?.title) ?? []); },
  async exportDraft(page) { const d = page.waitForEvent('download', { timeout: 15000 }); await page.getByRole('button', { name: 'Export draft' }).click(); return d; },
  async remove_lesson(page) { await page.getByRole('button', { name: 'Delete lesson' }).click(); await page.waitForTimeout(600); },
  async openSaved(page, title) { await page.getByLabel('Saved lessons').selectOption({ label: title }); await page.waitForTimeout(500); },
};

const QUESTIONS = [
  { type: 'mc', stem: 'Pick two', options: ['one', 'two', 'three', 'four'], answer: 1, feedback: 'It is two.' },
  { type: 'tf', stem: 'Sky is blue', answer: true, feedback: 'Yes.' },
  { type: 'math', stem: 'Square of x', answer: 'x^2', feedback: 'x squared.' },
  { type: 'free', stem: 'Say something', feedback: 'Any answer.' },
];

export default async function editor(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    const api = name === 'legacy' ? legacy : react;
    react.used = false;
    const page = await open(browser, name);
    const messages = [];
    page.removeAllListeners('dialog');
    page.on('dialog', (d) => { messages.push(`${d.type()}: ${flat(d.message())}`); d.accept().catch(() => {}); });
    const rec = out[name];
    await api.panel(page);
    await api.fresh(page);
    await api.title(page, 'Edited Lesson');
    for (const s of SECTIONS) await api.addSection(page, s);
    rec['sections after adding'] = (await api.sectionLabels(page)).join(' | ');
    await api.moveUp(page, 2);
    rec['sections after moving third up'] = (await api.sectionLabels(page)).join(' | ');
    await api.remove(page, 0);
    rec['sections after deleting first'] = (await api.sectionLabels(page)).join(' | ');
    await api.quizTab(page);
    for (const q of QUESTIONS) await api.addQuestion(page, q);
    rec['questions'] = await api.questionCount(page);
    rec['save status'] = await api.save(page);
    rec['saved titles'] = (await api.savedTitles(page)).join(' | ');
    await page.reload(); await page.waitForTimeout(3000);
    rec['saved titles after reload'] = (await api.savedTitles(page)).join(' | ');
    await api.panel(page);
    await api.openSaved(page, 'Edited Lesson');
    rec['sections after reopening'] = (await api.sectionLabels(page)).join(' | ');
    rec['questions after reopening'] = await api.questionCount(page);
    await api.title(page, 'Edited Lesson v2');
    rec['save status again'] = await api.save(page);
    rec['saved titles after second save'] = (await api.savedTitles(page)).join(' | ');
    const dl = await api.exportDraft(page);
    const file = JSON.parse(await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8'));
    rec['export file name'] = dl.suggestedFilename();
    rec['export'] = `title=${file.title}; sections=${(file.sections ?? []).map((s) => s.label).join(',')}; questions=${(file.quiz ?? []).map((q) => q.type).join(',')}`;
    rec['exported section text'] = (file.sections ?? []).map((s) => flat(s.content)).join(' || ');
    // The new app may write several names for one thing (stem, question); compare what a person typed.
    const text = (q) => [q.stem ?? q.question, JSON.stringify(q.options ?? ''), String(q.answer), q.feedback ?? q.explanation].map(flat).join(' / ');
    rec['exported questions'] = (file.quiz ?? []).map(text).join(' || ');
    rec['exported file keys'] = Object.keys(file).filter((k) => ['schemaVersion', 'title', 'sections', 'quiz'].includes(k)).join(',');
    messages.length = 0;
    await api.remove_lesson(page);
    rec['delete confirm'] = messages.join(' ; ');
    rec['saved titles after delete'] = (await api.savedTitles(page)).join(' | ') || '(none)';
    await page.context().close();
  }
  return out;
}

export const compare = (a, b) => (String(a) === String(b) ? null : { kindDiffs: [`"${a}" vs "${b}"`], textDiff: false });
