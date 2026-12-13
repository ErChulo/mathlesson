// A slide deck of one lesson, in a copy made by "Download slide deck" (v4.9.22 Reveal export).
import { deckWarnings } from '../export/warnings';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Reveal from 'reveal.js';
import 'reveal.js/reveal.css';
import { LessonContent } from '../components/lesson/LessonContent';
import type { Lesson } from '../lessons/types';
import { deckSlides } from './slides';

const typing = () => document.activeElement?.matches('input, textarea, select, math-field, [contenteditable="true"]') ?? false;

export default function DeckPage({ lesson }: { lesson: Lesson }) {
  const slides = useMemo(() => deckSlides(lesson, deckWarnings(lesson)), [lesson]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  // Charts and diagrams need a visible box to measure, so a slide is drawn when first shown.
  const [shown, setShown] = useState<ReadonlySet<number>>(() => new Set([0]));

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = 'dark';
    document.body.setAttribute('theme', 'dark');
  }, []);

  useEffect(() => {
    const portrait = window.innerHeight > window.innerWidth;
    const deck = new Reveal(rootRef.current!, {
      hash: true,
      slideNumber: 'c/t',
      center: false,
      // The slide is shaped like the screen, so text stays readable on a phone held upright.
      width: portrait ? 420 : 960,
      height: portrait ? 720 : 640,
      margin: 0.04,
      maxScale: 2,
      scrollActivationWidth: 0,
      keyboardCondition: () => !typing(),
    });
    const show = (h: number) => setShown((current) => (current.has(h) ? current : new Set(current).add(h)));
    deck.on('slidechanged', (event) => show((event as unknown as { indexh: number }).indexh));
    void deck.initialize().then(() => show(deck.getIndices().h));
    return () => deck.destroy();
  }, []);

  return (
    <div className="deck">
      <div ref={rootRef} className="reveal">
        <div className="slides">
          {slides.map((html, i) => (
            <section key={i}>
              <div className="slide-body">
                {shown.has(i) ? (
                  <LessonContent
                    content={html}
                    figuresKey={String(lesson.figuresFrom ?? '')}
                    tables={lesson.tables} plots={lesson.plots}
                    lessonId="deck"
                    sectionId={`slide-${i}`}
                    theme="dark"
                    layoutKey="deck"
                  />
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
