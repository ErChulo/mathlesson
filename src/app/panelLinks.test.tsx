// v4.9.22's jumps between the editor, the guide and the planners, and the planner's tool table.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryStorage } from '../test/storage';
import { App } from './App';

beforeAll(async () => {
  await Promise.all([
    import('../components/lesson/AdvancedPanelCard'),
    import('../components/editor/LessonEditor'),
    import('../components/authoring/PlannerPanel'),
    import('../components/authoring/GuidePanel'),
    import('../components/print/PrintPanel'),
  ]);
}, 60_000);
beforeEach(() => vi.stubGlobal('localStorage', createMemoryStorage()));
afterEach(() => vi.unstubAllGlobals());

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('authoring panels', () => {
  it('link to each other', async () => {
    render(<App />);
    click('Advanced panels');
    click('Lesson planner');
    await heading('Lesson planner');
    click('Open Lesson editor');
    await heading('Lesson editor');
    click('Open Authoring guide');
    await heading('Authoring guide');
    click('Open Lesson editor');
    await heading('Lesson editor');
    click('Open Print and Exports');
    await heading('Print and Exports');
    click('Open Lesson planner');
    await heading('Lesson planner');
  });

  it('list the tools a lesson uses, with how each is shown on slides and on paper', async () => {
    render(<App />);
    click('Advanced panels');
    click('Print and Exports');
    await heading('Print and Exports');
    const table = within(await screen.findByRole('table', { name: 'Tools in this lesson', hidden: true }));
    expect(table.getByRole('row', { name: /Plotly \/ Explore.*§2 Plotly Chart/, hidden: true })).toHaveTextContent('dedicated slide recommended');
    expect(table.getByRole('row', { name: /Mermaid/, hidden: true })).toBeInTheDocument();
  });
});
