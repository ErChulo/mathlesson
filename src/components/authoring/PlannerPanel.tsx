// The lesson planner and diagnostics for the selected lesson (v4.9.22 panel-lessonplanner).
import { useMemo, useState } from 'react';
import { planLesson } from '../../authoring/planner';
import { findProblems } from '../../authoring/problems';
import type { Lesson } from '../../lessons/types';

export default function PlannerPanel({ lesson, figuresKey }: { lesson: Lesson; figuresKey: string }) {
  const plans = useMemo(() => planLesson(lesson), [lesson]);
  const problems = useMemo(() => findProblems(lesson, figuresKey), [lesson, figuresKey]);
  // The plan is always current; scanning says what was read (v4.9.22).
  const [scanned, setScanned] = useState('');
  const summary: Array<[string, number]> = [
    ['Sections', plans.length],
    ['High-density sections', plans.filter((plan) => plan.risk === 'high').length],
    ['Visual blocks', plans.reduce((sum, plan) => sum + plan.counts.visuals, 0)],
    ['Practice gaps', plans.filter((plan) => plan.actions.some((action) => action.token === 'practice')).length],
    ['Problems', problems.length],
  ];

  return (
    <>
      <h1>Lesson planner</h1>
      <p>This reads “{lesson.title}” and changes nothing. To work on it, open it in the Lesson editor and save.</p>
      <div className="tool-actions">
        <button
          data-tip="scan-lesson"
          type="button"
          onClick={() => setScanned(`Scanned “${lesson.title}”: ${plans.length} sections, ${problems.length} problems.`)}
        >
          Scan Active Lesson
        </button>
      </div>
      <p role="status" aria-label="Lesson scan">
        {scanned}
      </p>
      <dl className="plan-summary">
        {summary.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <h2>Problems</h2>
      {problems.length ? (
        <ul aria-label="Problems">
          {problems.map((problem, i) => (
            <li key={i}>
              <strong>{problem.where}:</strong> {problem.message}
            </li>
          ))}
        </ul>
      ) : (
        <p>Everything in this lesson can be shown and graded.</p>
      )}

      <h2>Sections</h2>
      {plans.map((plan, i) => (
        <article key={i} className="plan-card">
          <h3>{plan.label}</h3>
          <p className="surface-scale">
            {plan.role} · density {plan.risk} · text {plan.counts.text} · equations {plan.counts.equations} · visuals {plan.counts.visuals} · callouts{' '}
            {plan.counts.callouts} · tables {plan.counts.tables}
          </p>
          <ul>
            {plan.actions.map((action) => (
              <li key={action.token}>{action.text}</li>
            ))}
          </ul>
        </article>
      ))}
    </>
  );
}
