import { describe, expect, it } from 'vitest';
import { deckSlides, sectionSlides } from './slides';

const labels = (content: string) => sectionSlides(content).map((slide) => slide.label);
const prose = (word: string) => `<p>${word} ${'x'.repeat(700)}</p>`;

describe('slide breaks (v4.9.22 rules)', () => {
  it('breaks where the author says, by comment or by rule', () => {
    expect(labels('<p>one</p><!-- slide --><p>two</p><hr class="slide-break"><p>three</p>')).toEqual(['one', 'two', 'three']);
  });

  it('splits a part that is too long for one slide, keeping blocks whole', () => {
    const slides = sectionSlides(prose('a') + prose('b') + prose('c'));

    expect(slides).toHaveLength(3);
    expect(slides[0].html).toBe(prose('a'));
  });

  it('gives a visual its own slide, with the heading that introduces it', () => {
    const slides = sectionSlides('<p>intro</p><h3>The curve</h3><div data-plot="c"></div><p>after</p>');

    expect(slides.map((slide) => slide.visual)).toEqual([false, true, false]);
    expect(slides[1].html).toBe('<h3>The curve</h3><div data-plot="c"></div>');
    expect(slides[1].label).toBe('The curve');
  });

  // v4.9.22 gives 65 points to each formula and 160 to each element with "callout" in its class.
  it.each([
    ['inline formulas', `<p>${'x'.repeat(200)} ${'\\(a\\) '.repeat(6)}</p>`],
    ['a callout and its tag', `<div class="callout thm"><div class="callout-tag">T</div>${'x'.repeat(320)}</div>`],
  ])('counts %s toward a full slide, as v4.9.22 did', (_, block) => {
    expect(sectionSlides(block + block)).toHaveLength(2);
  });

  it('gives a grid layout its own slide, as v4.9.22 did', () => {
    const slides = sectionSlides('<p>intro</p><div class="ml-grid cols-2"><div class="ml-grid-cell">a</div></div><p>after</p>');

    expect(slides.map((slide) => slide.visual)).toEqual([false, true, false]);
  });

  it('keeps loose text, escaped', () => {
    expect(sectionSlides('a &lt;b&gt; c')[0].html).toBe('a &lt;b&gt; c');
  });
});

describe('deck (EXP-005)', () => {
  it('is a title, the sections in order, then the quiz on one slide', () => {
    const slides = deckSlides({
      schemaVersion: 'mathlesson.lesson.v1',
      title: 'A <b> deck',
      audio: { src: '', label: '' },
      sections: [{ id: 'a', label: 'A', content: '<p>body</p>' }],
      quiz: [{ type: 'mc', stem: '1 < 2?', options: ['yes', '<no>'] }, { type: 'tf', stem: 'Sure?' }],
    });

    expect(slides).toEqual([
      '<h1>A &lt;b&gt; deck</h1>',
      '<p>body</p>',
      // Every question on one slide, as in v4.9.22.
      expect.stringMatching(/^<h1>Quiz<\/h1><h2>Question 1<\/h2><div>1 &lt; 2\?<\/div><ol type="A"><li>yes<\/li><li>&lt;no&gt;<\/li><\/ol><h2>Question 2<\/h2><div>Sure\?<\/div>/),
    ]);
  });
});
