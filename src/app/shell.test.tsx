import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mobileMediaQuery } from '../design/breakpoints';
import { installMatchMedia } from '../test/matchMedia';
import { App } from './App';
import { storageKeys } from './storageKeys';

const lightQuery = '(prefers-color-scheme: light)';
const html = document.documentElement;

beforeEach(() => {
  window.localStorage.clear();
  html.removeAttribute('data-theme');
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('U6: the default theme follows prefers-color-scheme', () => {
  it('uses light when the system is light and nothing is stored, and writes nothing', () => {
    installMatchMedia({ [lightQuery]: true });
    render(<App />);

    expect(html.dataset.theme).toBe('light');
    expect(window.localStorage.getItem(storageKeys.theme)).toBeNull();
  });

  it('uses dark when the system is dark and nothing is stored', () => {
    installMatchMedia({ [lightQuery]: false });
    render(<App />);
    expect(html.dataset.theme).toBe('dark');
  });

  it('follows a live system change while the user has not chosen', () => {
    const media = installMatchMedia({ [lightQuery]: false });
    render(<App />);
    expect(html.dataset.theme).toBe('dark');

    act(() => media.set(lightQuery, true));
    expect(html.dataset.theme).toBe('light');
  });

  it('an explicit choice wins over the system and is stored', () => {
    const media = installMatchMedia({ [lightQuery]: true });
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Dark theme' }));
    expect(html.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem(storageKeys.theme)).toBe('"dark"');

    act(() => media.set(lightQuery, true));
    expect(html.dataset.theme).toBe('dark');
  });

  it('a stored theme wins over the system on load', () => {
    window.localStorage.setItem(storageKeys.theme, '"dark"');
    installMatchMedia({ [lightQuery]: true });
    render(<App />);
    expect(html.dataset.theme).toBe('dark');
  });
});

const openView = async () => fireEvent.click(await screen.findByRole('button', { name: 'View' }, { timeout: 20_000 }));

describe('the View menu holds the layout controls', () => {
  beforeEach(() => {
    installMatchMedia({ [lightQuery]: false });
  });

  const viewButton = () => screen.getByRole('button', { name: 'View' });
  const wide = () => screen.queryByRole('button', { name: 'Wide content' });

  it('is closed at first and opens and closes from its button', async () => {
    render(<App />);
    await screen.findByRole('button', { name: 'View' }, { timeout: 20_000 });
    expect(viewButton()).toHaveAttribute('aria-expanded', 'false');
    expect(wide()).toBeNull();

    fireEvent.click(viewButton());
    expect(viewButton()).toHaveAttribute('aria-expanded', 'true');
    expect(wide()).toBeInTheDocument();

    fireEvent.click(viewButton());
    expect(wide()).toBeNull();
  });

  it('closes on Escape and returns focus to its button', async () => {
    render(<App />);
    await openView();
    wide()!.focus();
    fireEvent.keyDown(wide()!, { key: 'Escape' });
    expect(wide()).toBeNull();
    expect(viewButton()).toHaveFocus();
  });

  it('closes on a press outside it, and when focus leaves it, but not for a choice inside', async () => {
    render(<App />);
    await openView();
    fireEvent.pointerDown(wide()!);
    fireEvent.click(wide()!);
    expect(wide()).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(wide()).toBeNull();

    fireEvent.click(viewButton());
    fireEvent.blur(wide()!, { relatedTarget: screen.getByRole('button', { name: 'Dark theme' }) });
    expect(wide()).toBeNull();
  });
});

describe('U7: shell controls are toggles with aria-pressed and stable names', () => {
  beforeEach(() => {
    installMatchMedia({ [lightQuery]: false });
  });

  it('the theme toggle keeps its name and flips aria-pressed', () => {
    render(<App />);
    const toggle = screen.getByRole('button', { name: 'Dark theme' });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Dark theme' })).toBe(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(html.dataset.theme).toBe('light');
  });

  it('the wide content toggle keeps its name and flips aria-pressed', async () => {
    render(<App />);
    await openView();
    const toggle = screen.getByRole('button', { name: 'Wide content' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(toggle).toHaveAccessibleName('Wide content');
  });

  it('the sidebar mode is a labelled group of 3 toggles with exactly one pressed', async () => {
    const { container } = render(<App />);
    await openView();
    const group = screen.getByRole('group', { name: 'Sidebar' });
    const buttons = within(group).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['Expanded', 'Collapsed', 'Hidden']);
    const pressed = () => buttons.filter((button) => button.getAttribute('aria-pressed') === 'true').map((button) => button.textContent);

    expect(pressed()).toEqual(['Expanded']);
    fireEvent.click(within(group).getByRole('button', { name: 'Hidden' }));
    expect(pressed()).toEqual(['Hidden']);
    expect(container.querySelector('.app-shell')).toHaveClass('sidebar-hidden');
  });
});

describe('U5: the mobile drawer moves, traps and returns focus', () => {
  const sidebar = () => screen.getByRole('complementary', { name: 'Lesson navigation' });
  const menuButton = () => screen.getByRole('button', { name: 'Open navigation menu' });
  const focusables = () => [...sidebar().querySelectorAll<HTMLElement>('button, select')];
  // jsdom does not implement inert, and Safari < 15.5 ignores it. Remove it anyway, so these
  // tests prove that wrap and return work from the app's own focus management.
  const dropInert = () => document.querySelectorAll('[inert]').forEach((element) => element.removeAttribute('inert'));

  function openDrawer() {
    installMatchMedia({ [mobileMediaQuery]: true });
    render(<App />);
    fireEvent.click(menuButton());
  }

  // iOS Safari does not open the picker of a <select> that a script has focused.
  it('moves focus to the drawer itself when it opens, never onto the lesson select', () => {
    openDrawer();
    expect(document.activeElement).toBe(sidebar());
  });

  it('keeps Shift+Tab from the drawer itself inside the drawer, without inert', () => {
    openDrawer();
    dropInert();
    fireEvent.keyDown(sidebar(), { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(focusables().at(-1));
  });

  it('makes the background inert while open, and the closed drawer inert', () => {
    openDrawer();
    expect(screen.getByRole('banner')).toHaveAttribute('inert');
    expect(screen.getByRole('main')).toHaveAttribute('inert');
    expect(sidebar()).not.toHaveAttribute('inert');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(sidebar()).toHaveAttribute('inert');
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
  });

  it('wraps Tab from the last control to the first, and Shift+Tab from the first to the last, without inert', () => {
    openDrawer();
    dropInert();
    const [first, ...rest] = focusables();
    const last = rest[rest.length - 1];

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('pulls focus back into the drawer if it lands outside while open, without inert', () => {
    openDrawer();
    dropInert();

    act(() => screen.getByRole('main').focus());
    expect(sidebar()).toContainElement(document.activeElement as HTMLElement);
  });

  it('returns focus to the menu button on Escape, without inert', () => {
    openDrawer();
    dropInert();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.activeElement).toBe(menuButton());
  });

  it('returns focus to the menu button after choosing a section', () => {
    openDrawer();
    fireEvent.click(screen.getByRole('button', { name: /Arquero Table/ }));
    expect(document.activeElement).toBe(menuButton());
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');
  });

  it('on desktop the sidebar is never inert and nothing traps focus', () => {
    installMatchMedia({ [mobileMediaQuery]: false });
    render(<App />);
    expect(sidebar()).not.toHaveAttribute('inert');
    expect(screen.getByRole('main')).not.toHaveAttribute('inert');

    const [, ...rest] = focusables();
    const last = rest[rest.length - 1];
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(last);
  });
});
