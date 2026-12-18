import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ACTUARIAL_SELECTOR, loadActuarial } from '../../renderers/actuarial/load';
import { loadKatex } from '../../renderers/katex/load';
import { loadable } from '../../scripts/loadable';
import { runLinkScript } from '../../scripts/native';
import { prepareSection } from './prepareSection';
import { focusScrollers } from './scrollFocus';
import { prepareVideos } from './videoBlocks';

// What a section's slots are drawn with. Loaded when a section has one, so it and the blocks behind
// it stay out of the initial chunk (gate G6). Not lazy(): React would then show the slots one by one
// as each block's own code arrives, and the page would jump.
type SlotViewComponent = typeof import('./SlotView').default;
export const loadSlotView = loadable(() => import('./SlotView'));

export type LessonContentProps = {
  content: string;
  /** The built-in lesson whose charts and tables the content may use. */
  figuresKey: string;
  /** The lesson's `tables` and `plots` functions. */
  tables?: unknown;
  plots?: unknown;
  lessonId: string;
  sectionId: string;
  theme: 'light' | 'dark';
  layoutKey: string;
};

/** Mount with a key per lesson and section: the DOM below is owned here, not by React. */
export function LessonContent({ content, figuresKey, tables, plots, ...context }: LessonContentProps) {
  const prepared = useMemo(() => prepareSection(content, figuresKey, tables, plots), [content, figuresKey, tables, plots]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hosts, setHosts] = useState<Element[]>([]);
  const [SlotView, setSlotView] = useState<SlotViewComponent | undefined>(() => loadSlotView.now()?.default);

  useEffect(() => {
    if (SlotView || !prepared.slots.length) return undefined;
    let cancelled = false;
    void loadSlotView().then((module) => {
      if (!cancelled) setSlotView(() => module.default);
    });
    return () => {
      cancelled = true;
    };
  }, [SlotView, prepared]);

  useLayoutEffect(() => {
    const container = containerRef.current!;
    container.replaceChildren(prepared.fragment.cloneNode(true));
    container.addEventListener('click', runLinkScript);
    prepareVideos(container);
    // The author's IAN components upgrade once the library defines them.
    if (container.querySelector(ACTUARIAL_SELECTOR)) void loadActuarial().catch(() => undefined);
    setHosts([...container.querySelectorAll('[data-ml-slot]')]);
    return () => container.removeEventListener('click', runLinkScript);
  }, [prepared]);

  // A layout effect, so that math already loaded is set in the same pass (the Print menu).
  useLayoutEffect(() => {
    let cancelled = false;
    const typeset = ({ typesetMath }: NonNullable<ReturnType<typeof loadKatex.now>>) => {
      if (cancelled || !containerRef.current) return;
      typesetMath(containerRef.current);
      focusScrollers(containerRef.current);
    };
    const loaded = loadKatex.now();
    if (loaded) typeset(loaded);
    else void loadKatex().then(typeset);
    return () => {
      cancelled = true;
    };
  }, [prepared]);

  // What overflows changes with the viewport and the layout.
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => focusScrollers(container));
    observer.observe(container);
    return () => observer.disconnect();
  }, [prepared]);

  return (
    <>
      <div ref={containerRef} className="lesson-content" />
      {hosts.map((host) => {
        const index = Number(host.getAttribute('data-ml-slot'));
        const slot = prepared.slots[index];
        return slot && SlotView
          ? createPortal(
              <Suspense fallback={null}>
                <SlotView slot={slot} index={index} figuresKey={figuresKey} {...context} />
              </Suspense>,
              host,
              String(index),
            )
          : null;
      })}
    </>
  );
}
