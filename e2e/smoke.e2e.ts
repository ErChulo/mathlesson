import { expect, isNetwork, openApp, openNavigation, targetIds, test } from './support/fixtures';

for (const target of targetIds) {
  test.describe(`smoke ${target}`, () => {
    test('the app mounts on the default screen', async ({ page }) => {
      await openApp(page, target);

      await expect(page.getByRole('heading', { level: 1, name: 'Framework Demo' })).toBeVisible();
      await expect(page.locator('.breadcrumb')).toContainText('Overview & Math');
    });

    test('section switch and lesson switch', async ({ page }) => {
      await openApp(page, target);

      await openNavigation(page);
      await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name: /Arquero Table/ }).click();
      await expect(page.locator('.breadcrumb')).toContainText('Arquero Table');

      await openNavigation(page);
      await page.locator('#lesson-select').selectOption('bayes');
      await expect(page.locator('.breadcrumb')).toContainText('Bayesian Inference');
      await expect(page.getByRole('heading', { level: 1, name: 'Introduction' })).toBeVisible();

      // B1 in a real browser: the Demo lesson remembers its section.
      await openNavigation(page);
      await page.locator('#lesson-select').selectOption('demo');
      await expect(page.locator('.breadcrumb')).toContainText('Arquero Table');
    });

    // Every built-in section under the real CSP: the guard fails on any violation or page error.
    test('every built-in section renders', async ({ page }) => {
      await openApp(page, target);
      for (const lesson of ['demo', 'bayes', 'annuity', 'calculus']) {
        await openNavigation(page);
        await page.locator('#lesson-select').selectOption(lesson);
        // A switch is a transition: the old page stays up until the new one is ready. Wait for
        // the new one, or the checks below read the old page and then lose it.
        // The title is read by value: until then the select can still show the previous lesson.
        await expect(page.locator('.breadcrumb')).toContainText((await page.locator(`#lesson-select option[value="${lesson}"]`).textContent())!);
        const buttons = page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button');
        for (let index = 0; index < (await buttons.count()); index += 1) {
          await openNavigation(page);
          await buttons.nth(index).click();
          // Not by role: on a phone the menu has closed, and its buttons are out of the role tree.
          await expect(page.locator('[aria-label="Lesson sections"] button').nth(index)).toHaveAttribute('aria-current', 'page');
          await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
          const content = page.locator('.lesson-content');
          await expect.poll(() => content.evaluate((node) => /\\\(|\\\[|\$\$/.test(
            [...node.querySelectorAll('p, .callout, .math-display')].filter((el) => !el.querySelector('code, pre')).map((el) => el.textContent).join(' '),
          )), { message: `${lesson} section ${index + 1}: math left untypeset` }).toBe(false);
          for (const plot of await content.locator('.plotly-block').all()) await expect(plot.locator('.main-svg').first()).toBeVisible();
          await expect(content.locator('.renderer-diagnostic')).toHaveCount(0);
        }
      }
    });

    test('inline exercise: the keyboard opens on a press only, and an answer is graded', async ({ page }) => {
      await openApp(page, target);
      const exercise = page.locator('.exercise-widget').nth(1);
      const field = exercise.locator('math-field');
      await expect(field).toBeVisible();
      const keyboard = page.locator('.ML__keyboard.is-visible');
      await expect(keyboard).toHaveCount(0);

      await field.click();
      await expect(keyboard).toHaveCount(1);
      // Keys sent before the field has focus are lost, which a slow runner showed.
      await expect(field).toBeFocused();
      await page.keyboard.type('1+x', { delay: 50 });
      await expect.poll(() => field.evaluate((el) => (el as unknown as { getValue(format: string): string }).getValue('latex'))).toBe('1+x');
      await exercise.getByRole('button', { name: 'Check' }).click();

      await expect(exercise.locator('.exercise-result')).toHaveText('✓ Correct!');
      await expect(keyboard).toHaveCount(0);
    });

    test('quiz: answer, submit, and keep the result across a reload', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: /^Quiz/ }).click();
      const question = (n: number) => page.getByRole('group', { name: `Question ${n} of 5` });

      await question(1).getByRole('radio', { name: 'Plotly.js' }).check();
      await question(2).getByRole('radio', { name: 'True' }).check();
      await question(3).getByRole('radio', { name: 'False' }).check();
      const field = question(4).locator('math-field');
      await field.click();
      await expect(field).toBeFocused();
      await page.keyboard.type('0', { delay: 50 });
      await question(5).getByRole('textbox', { name: 'Your response' }).click();
      await page.keyboard.type('readable');
      await page.getByRole('button', { name: 'Submit quiz' }).click();

      const score = page.getByRole('status', { name: 'Quiz score' });
      await expect(score).toContainText('100%');
      await page.reload();
      await expect(score).toContainText('100%');
      await expect(question(5).getByRole('textbox', { name: 'Your response' })).toHaveValue('readable');
    });

    test('geometry boards draw, follow a narrow window and move a point', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: /Diagrams & Geometry/ }).click();
      const tangent = page.getByRole('figure', { name: /Derivative Explorer/ }).locator('.jxgbox');
      await expect(tangent.locator('svg')).toBeVisible();
      const readout = tangent.locator('svg text').filter({ hasText: 'f(x) =' }).first();
      await expect(readout).toContainText('x = 1.00');
      // The board keeps its height: resizing it must not feed back into what is measured.
      await page.waitForTimeout(1000);
      expect((await tangent.boundingBox())!.height).toBeGreaterThan(300);
      await tangent.scrollIntoViewIfNeeded();

      const size = page.viewportSize()!;
      await page.setViewportSize({ width: size.height, height: size.width });
      // The board has to have followed, both ways: turned to landscape it grows, and a drag placed
      // by the box would miss the point while the drawing is still the narrow one. Both are measured
      // together, because the page is still settling just after the turn.
      const behind = async () => Math.abs((await tangent.locator('svg').boundingBox())!.width - (await tangent.boundingBox())!.width);
      await expect.poll(behind).toBeLessThanOrEqual(3);

      // P starts at (1, f(1) = 0.1) on a board from -5 to 5.
      await tangent.scrollIntoViewIfNeeded();
      const at = (await tangent.boundingBox())!;
      const start = { x: at.x + at.width * 0.6, y: at.y + at.height * 0.49 };
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + at.width * 0.2, start.y, { steps: 8 });
      await page.mouse.up();
      await expect(readout).not.toContainText('x = 1.00');
    });

    test('import and export: a lesson file round-trips', async ({ page }, testInfo) => {
      await openApp(page, target);
      await openNavigation(page);
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Export lesson' }).click();
      const exported = testInfo.outputPath('demo.json');
      await (await download).saveAs(exported);

      await page.getByLabel('Lesson files to import').setInputFiles(exported);
      await expect(page.getByRole('status', { name: 'Import result' })).toContainText('1 imported');
      await page.reload();
      await openNavigation(page);
      await expect(page.getByLabel('Lesson', { exact: true })).toHaveValue(/^user_/);
      await page.getByRole('button', { name: /Plotly Chart/ }).click();
      // An imported built-in lesson keeps its charts.
      await expect(page.locator('.plotly-block .js-plotly-plot').first()).toBeVisible();
    });

    test('demo audio plays and reports its progress', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: /Audio & Video/ }).click();
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect.poll(() => page.getByRole('progressbar', { name: 'Audio progress' }).getAttribute('value')).not.toBe('0');
      await page.getByRole('button', { name: 'Stop' }).click();
      await expect(page.getByText('0.0 / 3.0 s')).toBeVisible();
    });

    test('demo canvas moves until paused', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: /Audio & Video/ }).click();
      const canvas = page.getByRole('img', { name: /two moving waves/ });
      const frame = () => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
      const first = await frame();
      await expect.poll(frame).not.toBe(first);

      await page.getByRole('button', { name: 'Pause animation' }).click();
      const paused = await frame();
      await page.waitForTimeout(200);
      expect(await frame()).toBe(paused);
    });

    test('explorations: a slider redraws the curve, and the surface rotates', async ({ page }) => {
      await openApp(page, target);
      const curve = page.getByRole('figure', { name: /Sine wave/ });
      await expect(curve.locator('.js-plotly-plot')).toBeVisible();
      // Plotly rescales the axis, so the drawn path can stay the same: read the values it was given.
      const peak = () => curve.locator('.js-plotly-plot').evaluate((el) => Math.max(...(el as unknown as { data: Array<{ y: number[] }> }).data[0].y));
      expect(await peak()).toBeCloseTo(1, 1);
      await curve.getByRole('slider', { name: /Amplitude/ }).fill('3');
      await expect.poll(peak).toBeCloseTo(3, 1);

      const surface = page.locator('.exploration-plot.js-plotly-plot').last();
      await surface.scrollIntoViewIfNeeded();
      await expect(surface.locator('canvas').first()).toBeVisible();
      const camera = () => surface.evaluate((el) => JSON.stringify((el as unknown as { _fullLayout: { scene: { _scene: { getCamera(): unknown } } } })._fullLayout.scene._scene.getCamera()));
      const start = await camera();
      const box = (await surface.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 10, { steps: 4 });
      await page.mouse.up();
      await expect.poll(camera).not.toBe(start);
    });

    // The phone keyboard: a fraction key that looks like one, keys on screen, the field in sight.
    for (const [shape, width, height] of [['upright', 390, 664], ['narrow', 320, 568], ['sideways', 750, 340], ['small sideways', 568, 320]] as const) {
      test(`math keyboard on a phone, ${shape}`, async ({ page, isMobile }, testInfo) => {
        test.skip(!isMobile, 'phone layout');
        await page.setViewportSize({ width, height });
        await openApp(page, target);
        const field = page.locator('math-field').first();
        await field.scrollIntoViewIfNeeded();
        await field.click();
        await expect(field).toBeFocused();

        const fraction = page.locator('.ML__keyboard .ml-frac-key');
        await expect(fraction.locator('.ML__mfrac').first()).toBeVisible();
        const plate = page.locator('.ML__keyboard .MLK__plate');
        // The keyboard slides in; measure once it has stopped.
        await expect.poll(() => plate.evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBeLessThanOrEqual(height + 1);
        const outside = await page.locator('.ML__keyboard .MLK__keycap:visible').evaluateAll((keys) =>
          keys.filter((key) => {
            const box = key.getBoundingClientRect();
            return box.left < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1;
          }).length,
        );
        expect(outside, 'keys off the screen').toBe(0);
        // What is drawn on a key (icon, fraction bar, box) stays inside the key.
        const clipped = await page.locator('.ML__keyboard .MLK__rows:visible .MLK__row > div').evaluateAll((keys) =>
          keys.flatMap((key) => {
            const box = key.getBoundingClientRect();
            const spills = [...key.querySelectorAll(':scope > svg, .ML__box-placeholder, .ML__frac-line')].some((part) => {
              const drawn = part.getBoundingClientRect();
              return drawn.height > 0 && (drawn.top < box.top - 1 || drawn.bottom > box.bottom + 1);
            });
            return box.height && spills ? [key.getAttribute('aria-label') ?? key.className] : [];
          }),
        );
        expect(clipped, 'keys that cut off their symbol').toEqual([]);
        await expect.poll(() => field.evaluate((el) => el.getBoundingClientRect().bottom - document.querySelector('.ML__keyboard .MLK__plate')!.getBoundingClientRect().top)).toBeLessThanOrEqual(1);
        const backspace = page.locator('.ML__keyboard .MLK__rows:visible .action.right > svg').first();
        const room = await backspace.evaluate((icon) => {
          const drawn = icon.getBoundingClientRect();
          return icon.parentElement!.getBoundingClientRect().right - drawn.right;
        });
        expect(room, 'space beside the backspace icon').toBeGreaterThanOrEqual(8);
        if (height < width) await expect(page.getByRole('button', { name: 'Open navigation menu' })).toBeHidden();
        await page.screenshot({ path: testInfo.outputPath(`keyboard-${target}-${width}x${height}.png`) });

        await fraction.click();
        await expect.poll(() => field.evaluate((el) => (el as unknown as { value: string }).value)).toContain('\\frac');

        await expect(page.getByText('Turn your phone sideways')).toHaveCount(0);
      });
    }

    test('calculator: differentiates and typesets, under the content security policy', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: 'Advanced panels' }).click();
      await openNavigation(page);
      await page.getByRole('button', { name: 'Calculator' }).click();
      await page.getByRole('button', { name: 'Derivative example' }).click();
      await page.getByRole('button', { name: 'Run' }).click();
      const result = page.getByRole('status', { name: 'Result' });
      await expect(result.locator('pre')).toContainText('cos(x)');
      await expect(result.locator('.katex').first()).toBeVisible();
      // math.js, for units as v4.9.22 had them.
      await page.getByLabel('Expression or equation').fill('5 cm to inch');
      await page.getByLabel('Operation').selectOption('evaluate');
      await page.getByRole('button', { name: 'Run' }).click();
      await expect(result.locator('pre')).toContainText('result: 1.9685039370079 inch');
    });

    test('statistics: a table and a plot, under the content security policy', async ({ page }) => {
      await openApp(page, target);
      await openNavigation(page);
      await page.getByRole('button', { name: 'Advanced panels' }).click();
      await openNavigation(page);
      await page.getByRole('button', { name: 'Statistics' }).click();
      await page.getByRole('button', { name: 'Run', exact: true }).click();
      await expect(page.getByRole('row', { name: 'median 5' })).toBeVisible();
      await expect(page.locator('.plotly-frame .bars path').first()).toBeAttached();
    });

    test('theme toggle switches and persists', async ({ page }) => {
      await openApp(page, target);
      const html = page.locator('html');
      await expect(html).toHaveAttribute('data-theme', 'dark');

      const toggle = page.getByRole('button', { name: 'Dark theme' });
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await toggle.click();
      await expect(html).toHaveAttribute('data-theme', 'light');
      await expect(toggle).toHaveAttribute('aria-pressed', 'false');

      await page.reload();
      await expect(html).toHaveAttribute('data-theme', 'light');
    });

    if (target === 'T2') {
      test('N6: T2 from file:// makes 0 network requests during the smoke flow', async ({ page, guard }) => {
        await openApp(page, target);
        // G7b: the third-party notices travel inside the file, inert and unrendered.
        const notices = page.locator('template#third-party-notices');
        await expect(notices).toBeHidden();
        expect(await notices.evaluate((node: HTMLTemplateElement) => node.content.textContent)).toContain('THIRD-PARTY NOTICES');
        await expect(page.locator('.katex').first()).toBeVisible();
        await openNavigation(page);
        await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name: /Diagrams/ }).click();
        await expect(page.locator('.mermaid-block svg').first()).toBeVisible();
        await openNavigation(page);
        await page.getByRole('navigation', { name: 'Lesson sections' }).getByRole('button', { name: /Plotly Chart/ }).click();
        await expect(page.locator('.main-svg').first()).toBeVisible();
        await page.getByRole('button', { name: 'Dark theme' }).click();
        await page.waitForTimeout(500);

        expect(guard.requests.length, 'the page loaded at least its own file').toBeGreaterThan(0);
        expect(guard.requests.filter((url) => isNetwork(url))).toEqual([]);
      });
    }
  });
}
