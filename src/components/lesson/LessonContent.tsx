import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { runLinkScript } from '../../scripts/native';
import { prepareSection } from './prepareSection';
import { focusScrollers } from './scrollFocus';
import { prepareVideos } from './videoBlocks';

// What a section's slots are drawn with. Loaded when a section has one, so it and the blocks behind
// it stay out of the initial chunk (gate G6). Not lazy(): React would then show the slots one by one
// as each block's own code arrives, and the page would jump.
type SlotViewComponent = typeof import('./SlotView').default;
let loadedSlotView: SlotViewComponent | undefined;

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
  const [SlotView, setSlotView] = useState<SlotViewComponent | undefined>(() => loadedSlotView);

  useEffect(() => {
    if (SlotView || !prepared.slots.length) return undefined;
    let cancelled = false;
    void import('./SlotView').then((module) => {
      loadedSlotView = module.default;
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
    setHosts([...container.querySelectorAll('[data-ml-slot]')]);
    return () => container.removeEventListener('click', runLinkScript);
  }, [prepared]);

  useEffect(() => {
    let cancelled = false;
    void import('../../renderers/katex/katexRuntime').then(({ typesetMath }) => {
      if (cancelled || !containerRef.current) return;
      typesetMath(containerRef.current);
      focusScrollers(containerRef.current);
    });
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
