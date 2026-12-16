import { lazy, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { LessonContent } from '../components/lesson/LessonContent';
import { mobileMediaQuery } from '../design/breakpoints';
import { useArrowNavigation } from '../hooks/useArrowNavigation';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { usePersistentJsonState, usePersistentRawState } from '../hooks/usePersistentState';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  defaultLayoutState,
  isLayoutState,
  isStoredTheme,
  isStringArray,
  isStringRecord,
  type LayoutState,
  type SidebarMode,
  type ThemeName,
} from './persistence';
import { storageKeys } from './storageKeys';
import { advancedPanels, type AdvancedPanel } from './advancedPanels';
import { studentLessons } from './student';
import { builtinLessons } from '../lessons/builtin';
import { isImportedList, type ImportedLesson } from '../lessons/importedLessons';
import type { Lesson, LessonSection } from '../lessons/types';
import { emptyQuizState, isQuizState, type QuizState } from '../quiz/quizState';

const firstLessonKey = Object.keys(builtinLessons)[0];
const TOC_ID = 'toc';
const QUIZ_ID = 'quiz';
// The quiz and its grading load when first opened (gate G6).
const AdvancedPanelCard = lazy(() => import('../components/lesson/AdvancedPanelCard'));
const TableOfContents = lazy(() => import('../components/lesson/TableOfContents'));
const ViewMenu = lazy(() => import('./ViewMenu'));
const SectionNotes = lazy(() => import('../components/lesson/SectionNotes'));
const Mastery = lazy(() => import('../components/student/Mastery'));
const StudentControls = lazy(() => import('../components/lesson/StudentControls'));
const QuizPanel = lazy(() => import('../components/quiz/QuizPanel'));
const PrintKey = lazy(() => import('../components/print/PrintKey'));
const QuizBadge = lazy(() => import('../components/quiz/QuizBadge'));
const LessonFiles = lazy(() => import('../components/lesson/LessonFiles'));
const Narration = lazy(() => import('../components/lesson/Narration'));
const Tooltips = lazy(() => import('../components/tips/Tooltips'));
const noImports: ImportedLesson[] = [];

function isPanelId(lesson: Lesson, value: unknown): value is string {
  return value === TOC_ID || value === QUIZ_ID || lesson.sections.some((s) => s.id === value) || advancedPanels.some((panel) => panel.id === value);
}

const lightSchemeQuery = '(prefers-color-scheme: light)';
const focusableSelector = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function focusablesIn(container: HTMLElement | null): HTMLElement[] {
  return container ? [...container.querySelectorAll<HTMLElement>(focusableSelector)] : [];
}

function isAdvancedOpenValue(value: string): boolean {
  return value === '1' || value === '0';
}


export function App() {
  const [imported, setImported] = usePersistentJsonState(storageKeys.imported, noImports, isImportedList);
  const [student] = useState(studentLessons);
  const [printAsked, setPrintAsked] = useState(false);
  const lessons = useMemo(
    () => student ?? { ...builtinLessons, ...Object.fromEntries(imported.map((entry) => [entry.key, entry.lesson])) },
    [imported, student],
  );
  const isKnownLessonKey = useCallback((value: unknown): value is string => typeof value === 'string' && Object.hasOwn(lessons, value), [lessons]);
  const [selectedKey, setLessonKey] = usePersistentJsonState(storageKeys.lesson, firstLessonKey, isKnownLessonKey);
  // A removed lesson leaves its key selected until something else is chosen.
  const lessonKey = isKnownLessonKey(selectedKey) ? selectedKey : Object.keys(lessons)[0];
  const lesson = lessons[lessonKey];
  // An exported built-in lesson says whose charts and tables it uses.
  const figuresKey = Object.hasOwn(builtinLessons, lessonKey) ? lessonKey : String(lesson.figuresFrom ?? '');
  const isLessonPanelId = useCallback((value: unknown): value is string => isPanelId(lesson, value), [lesson]);
  const [activePanelId, setActivePanelId, setPanelOf] = usePersistentJsonState(
    storageKeys.section(lessonKey),
    lesson.sections[0].id,
    isLessonPanelId,
  );
  const [visited, setVisited] = usePersistentJsonState<string[]>(storageKeys.visited(lessonKey), [], isStringArray);
  const [done, setDone] = usePersistentJsonState<string[]>(storageKeys.done(lessonKey), [], isStringArray);
  const [notes, setNotes] = usePersistentJsonState<Record<string, string>>(storageKeys.notes(lessonKey), {}, isStringRecord);
  const [quiz, setQuiz] = usePersistentJsonState<QuizState>(storageKeys.quiz(lessonKey), emptyQuizState, isQuizState);
  // U6: a stored theme is the user's explicit choice. Without one, the theme follows the OS.
  const [storedTheme, setStoredTheme] = usePersistentJsonState<ThemeName | null>(storageKeys.theme, null, isStoredTheme);
  const systemLight = useMediaQuery(lightSchemeQuery);
  const theme: ThemeName = storedTheme ?? (systemLight ? 'light' : 'dark');
  const [layout, setLayout] = usePersistentJsonState<LayoutState>(
    storageKeys.layout,
    defaultLayoutState,
    isLayoutState,
  );
  const [advancedOpenRaw, setAdvancedOpenRaw] = usePersistentRawState(
    storageKeys.advancedNavOpen,
    '0',
    isAdvancedOpenValue,
  );
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const isMobile = useMediaQuery(mobileMediaQuery);
  const drawerOpen = isMobile && mobileSidebarOpen;
  const sidebarRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const drawerWasOpen = useRef(false);

  const activeAdvancedPanel = advancedPanels.find((panel) => panel.id === activePanelId);
  const showToc = activePanelId === TOC_ID;
  const showQuiz = activePanelId === QUIZ_ID;
  const activeSection =
    activeAdvancedPanel || showToc || showQuiz ? undefined : (lesson.sections.find((section) => section.id === activePanelId) ?? lesson.sections[0]);
  const activeLabel = activeSection?.label ?? activeAdvancedPanel?.label ?? (showQuiz ? 'Quiz' : 'Table of contents');
  const activeSectionId = activeSection?.id;
  const [finished, setFinished] = useState<string | null>(null);
  const doneCount = lesson.sections.filter((section) => done.includes(section.id)).length;
  const advancedOpen = advancedOpenRaw === '1';

  useArrowNavigation((by) => {
    const next = lesson.sections[lesson.sections.findIndex((section) => section.id === activeSectionId) + by];
    if (activeSectionId && next) activatePanel(next.id);
  });

  // A layout effect: the theme is on <html> before the first paint, and before renderer
  // effects read the tokens (src/design/tokens.ts).
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    // MathLive's keyboard and fields read the theme from <body>.
    document.body.setAttribute('theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
  }, [reducedMotion]);

  // As in v4.9.22, showing a section marks it visited.
  useEffect(() => {
    if (activeSectionId && !visited.includes(activeSectionId)) {
      setVisited((current) => (current.includes(activeSectionId) ? current : [...current, activeSectionId]));
    }
  }, [activeSectionId, setVisited, visited]);

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileSidebarOpen(false);
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  // U5: focus moves into the open drawer and back to the menu button when it closes. This and
  // the focus guard below do not rely on `inert` (Safari < 15.5 ignores it); `inert` is an extra layer.
  useEffect(() => {
    // The drawer itself, not its first control: that is the lesson <select>, and iOS Safari does not
    // open the picker of a <select> that a script has focused.
    if (drawerOpen) sidebarRef.current?.focus();
    else if (drawerWasOpen.current && isMobile) menuButtonRef.current?.focus();
    drawerWasOpen.current = drawerOpen;
  }, [drawerOpen, isMobile]);

  useEffect(() => {
    if (!drawerOpen) return undefined;

    function keepFocusInDrawer(event: FocusEvent) {
      const drawer = sidebarRef.current;
      if (drawer && event.target instanceof Node && !drawer.contains(event.target)) drawer.focus();
    }

    document.addEventListener('focusin', keepFocusInDrawer);
    return () => document.removeEventListener('focusin', keepFocusInDrawer);
  }, [drawerOpen]);

  function wrapDrawerFocus(event: ReactKeyboardEvent<HTMLElement>) {
    if (!drawerOpen || event.key !== 'Tab') return;
    const items = focusablesIn(sidebarRef.current);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === sidebarRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function activatePanel(panelId: string) {
    startTransition(() => setActivePanelId(panelId));
    setMobileSidebarOpen(false);
    // A student copy keeps the panel in its address, so that it can be linked to.
    if (student) window.history.replaceState(null, '', `#${panelId}`);
  }

  function selectLesson(nextLessonKey: string) {
    if (!isKnownLessonKey(nextLessonKey)) return;
    startTransition(() => setLessonKey(nextLessonKey));
    setMobileSidebarOpen(false);
  }

  /** For the editor: a lesson and one of its panels. An empty key means the first lesson. */
  function showLesson(key: string, panelId: string) {
    const next = key || firstLessonKey;
    setPanelOf(storageKeys.section(next), panelId);
    setLessonKey(next);
  }

  function setSidebarMode(sidebar: SidebarMode) {
    setLayout((current) => ({ ...current, sidebar }));
  }

  function toggleWideContent() {
    setLayout((current) => ({ ...current, wide: !current.wide }));
  }

  function toggleAdvancedOpen() {
    setAdvancedOpenRaw(advancedOpen ? '0' : '1');
  }

  function toggleDone(sectionId: string) {
    setFinished(!done.includes(sectionId) && lesson.sections.every((section) => section.id === sectionId || done.includes(section.id)) ? sectionId : null);
    setDone((current) => (current.includes(sectionId) ? current.filter((id) => id !== sectionId) : [...current, sectionId]));
  }

  function writeNote(sectionId: string, text: string) {
    setNotes((current) => ({ ...current, [sectionId]: text }));
  }

  const appClassName = [
    'app-shell',
    `sidebar-${layout.sidebar}`,
    layout.wide ? 'wide-content' : '',
    mobileSidebarOpen ? 'mobile-sidebar-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={appClassName}>
      <button
        data-tip="menu"
        ref={menuButtonRef}
        aria-label="Open navigation menu"
        className="mobile-menu-button"
        inert={drawerOpen}
        type="button"
        onClick={() => setMobileSidebarOpen(true)}
      >
        Menu
      </button>

      <aside
        ref={sidebarRef}
        className="sidebar"
        aria-label="Lesson navigation"
        tabIndex={isMobile ? -1 : undefined}
        inert={isMobile && !mobileSidebarOpen}
        onKeyDown={wrapDrawerFocus}
      >
        <div className="sidebar-logo">
          <span className="logo-mark">ML</span>
          <span>
            <strong>MathLesson</strong>
            <small>Lesson player</small>
          </span>
        </div>

        {student ? null : (
          <>
            <label className="field-label" htmlFor="lesson-select">
              Lesson
            </label>
            <select
              id="lesson-select"
              value={lessonKey}
              onChange={(event) => selectLesson(event.target.value)}
            >
              {Object.entries(lessons).map(([key, { title }]) => (
                <option key={key} value={key}>
                  {title}
                </option>
              ))}
            </select>
          </>
        )}

        <SectionNav sections={lesson.sections} activeId={activePanelId} visited={visited} done={done} onSelect={activatePanel} />
        <p className="progress-label">
          {doneCount} of {lesson.sections.length} sections done
        </p>
        <div className="nav-group">
          <button data-tip="toc" className={showToc ? 'nav-item active' : 'nav-item'} type="button" onClick={() => activatePanel(TOC_ID)}>
            Table of contents
          </button>
          {lesson.quiz.length ? (
            <button data-tip="quiz" className={showQuiz ? 'nav-item active' : 'nav-item'} type="button" onClick={() => activatePanel(QUIZ_ID)}>
              <span>Quiz</span>
              {quiz.submitted ? (
                <Suspense fallback={null}>
                  <QuizBadge lesson={lesson} state={quiz} />
                </Suspense>
              ) : null}
            </button>
          ) : null}
        </div>

        {student ? (
          <Suspense fallback={null}>
            <StudentControls lessonKey={lessonKey} title={lesson.title} open={(id) => setActivePanelId(isLessonPanelId(id) ? id : TOC_ID)} />
          </Suspense>
        ) : (
          <>
            <div className="nav-separator" />

            <button data-tip="advanced" className="nav-disclosure" type="button" onClick={toggleAdvancedOpen} aria-expanded={advancedOpen}>
              Advanced panels
            </button>
            {advancedOpen ? (
              <nav className="nav-group" aria-label="Advanced panels">
                {advancedPanels.map((panel) => (
                  <button
                    data-tip={`panel:${panel.id}`}
                    key={panel.id}
                    className={panel.id === activePanelId ? 'nav-item active' : 'nav-item'}
                    type="button"
                    onClick={() => activatePanel(panel.id)}
                  >
                    <span>{panel.label}</span>
                  </button>
                ))}
              </nav>
            ) : null}
          </>
        )}
        {student ? null : (
          <div className="sidebar-files">
            <Suspense fallback={null}>
              <LessonFiles
                lessonKey={lessonKey}
                lesson={lesson}
                imported={imported}
                onChange={(next, show) => {
                  setImported(next);
                  // Not selectLesson: it does not know the new lesson until the next render, and it closes
                  // the phone menu, which holds the import result.
                  setLessonKey(show ?? firstLessonKey);
                }}
              />
            </Suspense>
          </div>
        )}
      </aside>

      {mobileSidebarOpen ? (
        <button
          data-tip="close-menu"
          aria-label="Close navigation"
          className="sidebar-backdrop"
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
        />
      ) : null}

      <header className="topbar" inert={drawerOpen}>
        <div>
          <div className="breadcrumb">
            <span>{lesson.title}</span>
            <span>/</span>
            <span>{activeLabel}</span>
          </div>
        </div>
        <div className="topbar-actions" role="group" aria-label="Shell controls">
          {student ? null : (
            <button
              data-tip="print"
              type="button"
              className="toggle"
              onClick={() => {
                activatePanel('print-export');
                setPrintAsked(true);
              }}
            >
              <span aria-hidden="true">🖨</span>
              <span className="narrow-hidden"> Print lesson</span>
            </button>
          )}
          <button
            data-tip="theme"
            type="button"
            className="toggle"
            aria-pressed={theme === 'dark'}
            onClick={() => setStoredTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            Dark theme
          </button>
          <Suspense fallback={null}>
            <ViewMenu layout={layout} onSidebar={setSidebarMode} onWide={toggleWideContent} />
          </Suspense>
        </div>
      </header>

      <main className="content" id="content" tabIndex={-1} inert={drawerOpen}>
        {/* Above the panel, so it keeps playing from one section to the next. */}
        {lesson.audio.src ? (
          <Suspense fallback={null}>
            <Narration key={lessonKey} src={lesson.audio.src} label={lesson.audio.label} />
          </Suspense>
        ) : null}
        {student ? (
          <Suspense fallback={null}>
            <Mastery part="page" {...{ lessonKey, lesson, done, quiz }} progress={showToc || showQuiz} />
          </Suspense>
        ) : null}
        <section className="panel-card" aria-label={activeLabel}>
          {activeSection ? (
            <>
              <LessonContent
                key={`${lessonKey}:${activeSection.id}`}
                content={activeSection.content}
                figuresKey={figuresKey}
                tables={lesson.tables} plots={lesson.plots}
                lessonId={lessonKey}
                sectionId={activeSection.id}
                theme={theme}
                layoutKey={`${layout.sidebar}:${layout.wide}`}
              />
              <div className="section-footer">
                <button data-tip={done.includes(activeSection.id) ? 'done' : 'mark-done'} type="button" className="toggle" aria-pressed={done.includes(activeSection.id)} onClick={() => toggleDone(activeSection.id)}>
                  {done.includes(activeSection.id) ? 'Done' : 'Mark as done'}
                </button>
                {student ? (
                  <Suspense fallback={null}>
                    <Mastery part="closing" {...{ lessonKey, lesson, done, quiz }} />
                  </Suspense>
                ) : finished === activeSection.id && done.includes(finished) ? (
                  <p role="status" data-testid="lesson-complete" className="lesson-complete">
                    All {lesson.sections.length} sections done. Well read.
                  </p>
                ) : null}
                <Suspense fallback={null}>
                  <SectionNotes
                    text={notes[activeSection.id] ?? ''}
                    onChange={(text) => writeNote(activeSection.id, text)}
                    position={layout.notes}
                    onPosition={(position) => setLayout((current) => ({ ...current, notes: position }))}
                  />
                </Suspense>
              </div>
            </>
          ) : showQuiz ? (
            <Suspense fallback={null}>
              <QuizPanel
                key={lessonKey}
                lessonId={lessonKey}
                lesson={lesson}
                state={quiz}
                onChange={setQuiz}
                submitOnEnter={Boolean(student)}
                theme={theme}
                layoutKey={`${layout.sidebar}:${layout.wide}`}
              />
            </Suspense>
          ) : activeAdvancedPanel ? (
            <Suspense fallback={null}>
              <AdvancedPanelCard
                panel={activeAdvancedPanel}
                {...{ lessonKey, lesson, figuresKey, imported, theme }}
                onImportedChange={setImported}
                onShow={showLesson}
                onOpen={activatePanel}
                printAsked={printAsked}
                onPrintShown={() => setPrintAsked(false)}
                layoutKey={`${layout.sidebar}:${layout.wide}`}
              />
            </Suspense>
          ) : (
            <Suspense fallback={null}>
              <TableOfContents title={lesson.title} sections={lesson.sections} visited={visited} done={done} notes={notes} onSelect={activatePanel} />
            </Suspense>
          )}
        </section>
      </main>
      <Suspense fallback={null}>
        <Tooltips student={Boolean(student)} />
        <PrintKey {...{ lessonKey, lesson, figuresKey, theme }} />
      </Suspense>
    </div>
  );
}

function SectionNav({
  sections,
  activeId,
  visited,
  done,
  onSelect,
}: {
  sections: LessonSection[];
  activeId: string;
  visited: string[];
  done: string[];
  onSelect: (id: string) => void;
}) {
  return (
    <nav className="nav-group" aria-label="Lesson sections">
      <div className="nav-group-title">Sections</div>
      {sections.map((section) => {
        const status = done.includes(section.id) ? 'done' : visited.includes(section.id) ? 'visited' : '';
        return (
          <button
            data-tip="section"
            key={section.id}
            className={section.id === activeId ? 'nav-item active' : 'nav-item'}
            type="button"
            aria-current={section.id === activeId ? 'page' : undefined}
            onClick={() => onSelect(section.id)}
          >
            <span>{section.label}</span>
            {status ? (
              <>
                <span className={`section-mark ${status}`} aria-hidden="true">
                  {status === 'done' ? '✓' : '•'}
                </span>
                <span className="visually-hidden">, {status}</span>
              </>
            ) : null}
          </button>
        );
      })}
    </nav>
  );
}
