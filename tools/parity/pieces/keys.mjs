// Piece 8: keys and phone size. The same keys are pressed in both apps and the same taps made on an iPhone-sized
// window. Compared: which section is on screen after each key, whether typing is left alone, what Escape closes,
// whether Enter in a math answer submits, how the side menu behaves on a phone, and whether the math keyboard opens.
import { open } from '../lib.mjs';

const where = (page, name) =>
  page.evaluate((legacy) => {
    const root = legacy ? document.querySelector('.panel.active') : document.querySelector('#content');
    return (root?.querySelector('h1')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
  }, name === 'legacy');

async function goToLesson(page, name, key) {
  await page.selectOption('#lesson-select', key);
  await page.waitForTimeout(1000);
  if (name === 'legacy') await page.evaluate(() => document.querySelectorAll('#section-nav .nav-item')[0].click());
  else await page.evaluate(() => [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText))[0].click());
  await page.waitForTimeout(800);
  await page.evaluate(() => document.activeElement?.blur?.());
}

async function arrows(page, name) {
  const out = {};
  await goToLesson(page, name, 'bayes');
  out.start = await where(page, name);
  const trail = [];
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(500);
    trail.push(`${key.replace('Arrow', '')}:${await where(page, name)}`);
  }
  out.trail = trail;
  return out;
}

async function typingIsLeftAlone(page, name) {
  // The Calculator's text box, with the arrow keys pressed inside it: the section on screen must not change.
  if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="calculator"]').click());
  else { await page.getByRole('button', { name: 'Advanced panels' }).click(); await page.getByRole('button', { name: 'Calculator' }).click(); }
  await page.waitForTimeout(800);
  const field = name === 'legacy' ? page.locator('#calc-input') : page.getByLabel('Expression or equation');
  await field.fill('abc');
  await field.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  const stillThere = await page.evaluate((legacy) => (legacy ? document.querySelector('.panel.active')?.id === 'panel-calculator' : !!document.querySelector('[role=status][aria-label=Result], textarea')), name === 'legacy');
  return { stayed: stillThere && (await field.inputValue()) === 'abc' };
}

async function escapeCloses(page, name) {
  await goToLesson(page, name, 'demo');
  if (name === 'legacy') await page.evaluate(() => [...document.querySelectorAll('.nav-item')].find((n) => /Lesson Editor/.test(n.innerText)).click());
  else { await page.getByRole('button', { name: 'Advanced panels' }).click(); await page.getByRole('button', { name: 'Lesson Editor' }).click(); }
  await page.waitForTimeout(800);
  const opened = await page.evaluate((legacy) => (legacy ? document.getElementById('editor-overlay').classList.contains('open') : !!document.querySelector('.lesson-editor, [aria-label="Lesson editor"], #content h1')), name === 'legacy');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const closed = await page.evaluate((legacy) => (legacy ? !document.getElementById('editor-overlay').classList.contains('open') : !document.querySelector('.lesson-editor')), name === 'legacy');
  return { opened, closed };
}

async function phone(browser, name) {
  const page = await open(browser, name, { width: 390, height: 844 });
  const out = {};
  const state = () => page.evaluate((legacy) => {
    const side = document.querySelector(legacy ? '#sidebar' : '.sidebar');
    const rect = side?.getBoundingClientRect();
    return rect ? rect.right > 40 && rect.left > -rect.width + 1 : false;
  }, name === 'legacy');
  const toggle = () => page.evaluate((legacy) => (legacy ? document.getElementById('hamburger') : document.querySelector('button[aria-label*="menu" i], button[aria-label*="navigation" i]')).click(), name === 'legacy');
  out.startsClosed = !(await state());
  await toggle();
  await page.waitForTimeout(600);
  out.opensOnTap = await state();
  if (name === 'legacy') await page.locator('#section-nav .nav-item').nth(1).click();
  else await page.locator('nav[aria-label="Lesson sections"] button').filter({ hasNotText: /table of contents/i }).nth(1).click();
  await page.waitForTimeout(700);
  out.closesWhenSectionChosen = !(await state());
  await toggle();
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  out.escapeCloses = !(await state());
  await toggle();
  await page.waitForTimeout(600);
  await page.mouse.click(380, 400);
  await page.waitForTimeout(600);
  out.backdropCloses = !(await state());
  await page.context().close();
  return out;
}

async function enterSubmits(page, name) {
  await goToLesson(page, name, 'bayes');
  if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="quiz"]').click());
  else await page.getByRole('button', { name: /^Quiz/ }).click();
  await page.waitForTimeout(1000);
  await page.evaluate((legacy) => {
    const field = [...document.querySelectorAll(legacy ? '#quiz-questions math-field' : 'fieldset.question math-field')][0];
    field.focus();
    field.setValue('8/12');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }, name === 'legacy');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2500);
  return page.evaluate((legacy) => ({ submitted: legacy ? [...document.querySelectorAll('#quiz-questions .q-result')].some((e) => e.innerText.trim()) : !!document.querySelector('.question-result') }), name === 'legacy');
}

async function calcShortcut(page, name) {
  if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="calculator"]').click());
  else { await page.getByRole('button', { name: 'Advanced panels' }).click(); await page.getByRole('button', { name: 'Calculator' }).click(); }
  await page.waitForTimeout(800);
  const field = name === 'legacy' ? page.locator('#calc-input') : page.getByLabel('Expression or equation');
  await field.fill('2+3*4');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(700);
  return page.evaluate((legacy) => ({ ran: legacy ? /completed/.test(document.getElementById('calc-status').innerText) : !!document.querySelector('[role=status][aria-label=Result] pre') }), name === 'legacy');
}

async function mathKeyboard(browser, name) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const page = await context.newPage();
  await page.goto(name === 'legacy' ? `file://${process.cwd()}/legacy/mathlesson-v4.9.22/mathlesson.v4.9.22.html` : `file://${process.cwd()}/dist-offline/index.html`);
  await page.waitForTimeout(3500);
  // On a phone the lesson list sits in the closed side menu, so choose from the page itself.
  await page.evaluate(() => { const list = document.getElementById('lesson-select'); list.value = 'bayes'; list.dispatchEvent(new Event('change', { bubbles: true })); });
  await page.waitForTimeout(800);
  if (name === 'legacy') await page.evaluate(() => document.querySelector('.nav-item[data-panel="quiz"]').click());
  else { await page.evaluate(() => document.querySelector('button[aria-label*="menu" i], button[aria-label*="navigation" i]').click()); await page.waitForTimeout(500); await page.getByRole('button', { name: /^Quiz/ }).click(); }
  await page.waitForTimeout(1200);
  const field = page.locator(name === 'legacy' ? '#quiz-questions math-field, #quiz-questions input.mobile-math-input' : 'fieldset.question math-field').first();
  await field.scrollIntoViewIfNeeded();
  await field.tap();
  await page.waitForTimeout(1500);
  const shown = await page.evaluate(() => {
    const keyboard = window.mathVirtualKeyboard;
    const panel = document.querySelector('.ML__keyboard, .MLK__plate, math-virtual-keyboard');
    return Boolean(keyboard?.visible) || Boolean(panel && panel.getBoundingClientRect().height > 40);
  });
  await context.close();
  return { opensOnTap: shown };
}

async function rotation(browser, name) {
  const result = {};
  for (const [label, viewport] of [['portrait', { width: 390, height: 844 }], ['landscape', { width: 844, height: 390 }]]) {
    const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
    const page = await context.newPage();
    await page.goto(name === 'legacy' ? `file://${process.cwd()}/legacy/mathlesson-v4.9.22/mathlesson.v4.9.22.html` : `file://${process.cwd()}/dist-offline/index.html`);
    await page.waitForTimeout(3500);
    const sections = await page.evaluate((legacy) => (legacy ? document.querySelectorAll('#section-nav .nav-item').length : [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText)).length), name === 'legacy');
    const wide = [];
    for (let i = 0; i < sections; i++) {
      await page.evaluate(({ i, legacy }) => (legacy ? document.querySelectorAll('#section-nav .nav-item')[i] : [...document.querySelectorAll('nav[aria-label="Lesson sections"] button')].filter((b) => !/table of contents/i.test(b.innerText))[i]).click(), { i, legacy: name === 'legacy' });
      await page.waitForTimeout(1800);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (overflow > 1) wide.push(i + 1);
    }
    result[label] = { sections, sidewaysScroll: wide };
    await context.close();
  }
  return result;
}

export default async function keys(browser) {
  const out = { legacy: {}, react: {} };
  for (const name of ['legacy', 'react']) {
    let page = await open(browser, name);
    out[name].arrows = await arrows(page, name);
    out[name].typing = await typingIsLeftAlone(page, name);
    await page.context().close();
    page = await open(browser, name);
    out[name].enter = await enterSubmits(page, name);
    await page.context().close();
    page = await open(browser, name);
    out[name].calc = await calcShortcut(page, name);
    await page.context().close();
    page = await open(browser, name);
    out[name].escape = await escapeCloses(page, name);
    await page.context().close();
    out[name].phone = await phone(browser, name);
    out[name].mathKeyboard = await mathKeyboard(browser, name);
    out[name].rotation = await rotation(browser, name);
  }
  return out;
}

export const compare = (a, b) => (JSON.stringify(a) === JSON.stringify(b) ? null : { kindDiffs: [`old ${JSON.stringify(a)}`, `new ${JSON.stringify(b)}`], textDiff: false });
