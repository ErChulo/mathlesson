// Every section of a lesson, laid out for paper. The print panel and Ctrl+P both use it.
import type { Lesson } from '../../lessons/types';
import { LessonContent } from '../lesson/LessonContent';
import { chosenPreset, PRESETS } from './presets';

type Props = { lesson: Lesson; figuresKey: string };

/** Paper is light, and only what is being printed goes on it. */
export function onPaper(on: boolean, theme: string) {
  document.documentElement.dataset.theme = on ? 'light' : theme;
  document.documentElement.classList.toggle('printing-lesson', on);
}

export function PrintView({ lesson, figuresKey }: Props) {
  const preset = chosenPreset();
  return (
    <section className={`print-view preset-${preset}`} aria-label="Print view">
      <style>{`@page { ${PRESETS[preset].page}; }`}</style>
      {lesson.sections.map((section) => (
        <div key={section.id} className="print-section">
          <LessonContent
            content={section.content}
            figuresKey={figuresKey}
            tables={lesson.tables} plots={lesson.plots}
            lessonId="print"
            sectionId={section.id}
            theme="light"
            layoutKey={preset}
          />
        </div>
      ))}
    </section>
  );
}
