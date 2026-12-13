import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test as base, type Page } from '@playwright/test';

/** The two delivery targets (ADR-0012 rule 4). */
export const targets = {
  T1: { name: 'T1 web (vite preview)', app: 'http://127.0.0.1:4173/', fixture: 'http://127.0.0.1:4174/' },
  T2: {
    name: 'T2 offline (file://)',
    app: pathToFileURL(join(process.cwd(), 'dist-offline/index.html')).href,
    fixture: pathToFileURL(join(process.cwd(), 'e2e/.build/fixture-offline/index.html')).href,
  },
} as const;

export type TargetId = keyof typeof targets;
export const targetIds = Object.keys(targets) as TargetId[];

export type CspViolation = { directive: string; blocked: string; sample: string };

type Guard = {
  /** Every request the page made, in order. */
  requests: string[];
  /** Requests that finished with a response. */
  completed: string[];
  dialogs: string[];
  pageErrors: string[];
  consoleCsp: string[];
  /** Every console error; a test that causes one on purpose calls expectViolations(). */
  consoleErrors: string[];
  violations(): Promise<CspViolation[]>;
  /** For the negative-control test only: skip the 0-violation assertion at teardown. */
  expectViolations(): void;
};

// Init scripts are injected by the browser driver and are exempt from the page CSP.
const listener = `
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push({
    directive: e.effectiveDirective, blocked: e.blockedURI, sample: e.sample,
  }));`;

const cspMessage = /Content.Security.Policy/i;

async function readViolations(page: Page): Promise<CspViolation[]> {
  if (page.isClosed()) return [];
  return page.evaluate(() => (window as unknown as { __csp?: CspViolation[] }).__csp ?? []).catch(() => []);
}

/**
 * Every test gets a guard. It fails the test on any CSP violation, any CSP console
 * message or any uncaught page error (item 3g), unless the test opts out.
 */
export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ page }, use) => {
      let violationsExpected = false;
      const guard: Guard = {
        requests: [],
        completed: [],
        dialogs: [],
        pageErrors: [],
        consoleCsp: [],
        consoleErrors: [],
        violations: () => readViolations(page),
        expectViolations: () => {
          violationsExpected = true;
        },
      };

      await page.addInitScript(listener);
      page.on('request', (request) => guard.requests.push(request.url()));
      page.on('requestfinished', (request) => guard.completed.push(request.url()));
      page.on('dialog', (dialog) => {
        guard.dialogs.push(dialog.message());
        void dialog.dismiss();
      });
      page.on('pageerror', (error) => guard.pageErrors.push(String(error)));
      page.on('console', (message) => {
        if (cspMessage.test(message.text())) guard.consoleCsp.push(message.text());
        if (message.type() === 'error') guard.consoleErrors.push(message.text().slice(0, 300));
      });

      await use(guard);

      if (!violationsExpected) {
        expect(await readViolations(page), 'CSP violations').toEqual([]);
        expect(guard.consoleCsp, 'CSP console messages').toEqual([]);
        expect(guard.consoleErrors, 'console errors').toEqual([]);
      }
      expect(guard.pageErrors, 'uncaught page errors').toEqual([]);
      expect(guard.dialogs, 'dialogs opened by the page').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** A URL that leaves the machine: anything but the file itself, inline data, or the test servers. */
export function isNetwork(url: string, allowedOrigins: string[] = []): boolean {
  const { protocol, origin } = new URL(url);
  if (['file:', 'data:', 'blob:', 'about:'].includes(protocol)) return false;
  return !allowedOrigins.includes(origin);
}

export async function openApp(page: Page, target: TargetId) {
  await page.goto(targets[target].app);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** On narrow viewports the section list is in a drawer. */
export async function openNavigation(page: Page) {
  const menu = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menu.isVisible()) await menu.click();
}
