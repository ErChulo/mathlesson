// v4.9.22: on a phone held upright, a math answer field suggests turning it, until dismissed.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { createMathLiveAdapter } from '../../renderers/mathlive/mathliveAdapter';
import { createFakeMathLive } from '../../test/fakeMathLive';
import { createMemoryStorage } from '../../test/storage';
import { AnswerField } from './AnswerField';

const adapter = createMathLiveAdapter(() => Promise.resolve(createFakeMathLive().runtime));
const screenIs = (upright: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: upright, media: query, addEventListener() {}, removeEventListener() {} }));

beforeEach(() => vi.stubGlobal('localStorage', createMemoryStorage()));
afterEach(() => vi.unstubAllGlobals());

async function field(kind: 'math' | 'text' = 'math') {
  const view = render(<AnswerField adapter={adapter} kind={kind} sourceId="q" lessonId="l" sectionId="s" />);
  const input = await waitFor(() => screen.getByLabelText('Your answer'));
  return { ...view, input };
}
const hint = () => screen.queryByRole('status', { name: 'Math input tip' });

describe('the rotate-your-phone hint', () => {
  it('shows while a math field has focus on an upright phone, and stays away once dismissed', async () => {
    screenIs(true);
    const first = await field();
    expect(hint()).not.toBeInTheDocument();
    fireEvent.focus(first.input);
    expect(hint()).toHaveTextContent('rotate landscape only while entering a math answer');
    fireEvent.blur(first.input);
    expect(hint()).not.toBeInTheDocument();
    fireEvent.focus(first.input);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(hint()).not.toBeInTheDocument();
    first.unmount();
    const again = await field();
    fireEvent.focus(again.input);
    expect(hint()).not.toBeInTheDocument();
  });

  it('does not show on a wider or turned screen, or for a text answer', async () => {
    screenIs(false);
    const wide = await field();
    fireEvent.focus(wide.input);
    expect(hint()).not.toBeInTheDocument();
    wide.unmount();
    screenIs(true);
    const text = await field('text');
    fireEvent.focus(text.input);
    expect(hint()).not.toBeInTheDocument();
  });
});
