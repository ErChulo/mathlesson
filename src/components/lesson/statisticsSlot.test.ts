import { describe, expect, it } from 'vitest';
import { prepareSection } from './prepareSection';

const config = { op: 'summary', data: '1,2,3' };

describe('statistics blocks (RND-008)', () => {
  it('become a slot that carries their configuration', () => {
    const { slots } = prepareSection(`<div class="stat-block" data-stat-type="summary" data-stat-config='${JSON.stringify(config)}'></div>`, '');

    expect(slots).toEqual([{ kind: 'statistics', config: JSON.stringify(config) }]);
  });

  it('leave a plain styled box as it is', () => {
    const { slots, fragment } = prepareSection('<div class="stat-block"><p>Notes</p></div>', '');

    expect(slots).toEqual([]);
    expect(fragment.textContent).toBe('Notes');
  });
});
