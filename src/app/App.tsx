import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { KaTeXBlock } from '../components/renderers/KaTeXBlock';
import { MediaBlock } from '../components/renderers/MediaBlock';
import { MermaidBlock } from '../components/renderers/MermaidBlock';
import { PlotlyBlock } from '../components/renderers/PlotlyBlock';
import { SvgBlock } from '../components/renderers/SvgBlock';
import { mobileMediaQuery } from '../design/breakpoints';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { usePersistentJsonState, usePersistentRawState } from '../hooks/usePersistentState';
import { useReducedMotion } from '../hooks/useReducedMotion';
import {
  defaultLayoutState,
  isLayoutState,
  isStoredTheme,
  type LayoutState,
  type SidebarMode,
  type ThemeName,
} from './persistence';
import { storageKeys } from './storageKeys';
import {
  advancedPanels,
  firstLessonKey,
  getLessonByKey,
  isKnownLessonKey,
  isPanelIdForLesson,
  type AdvancedPanel,
  type ShellSection,
} from './phaseOneData';

const sidebarModes: Array<{ mode: SidebarMode; label: string }> = [
  { mode: 'expanded', label: 'Expanded' },
  { mode: 'collapsed', label: 'Collapsed' },
  { mode: 'hidden', label: 'Hidden' },
];
const lightSchemeQuery = '(prefers-color-scheme: light)';
const focusableSelector = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

function focusablesIn(container: HTMLElement | null): HTMLElement[] {
  return container ? [...container.querySelectorAll<HTMLElement>(focusableSelector)] : [];
}

function isAdvancedOpenValue(value: string): boolean {
  return value === '1' || value === '0';
}


export function App() {
  const [lessonKey, setLessonKey] = usePersistentJsonState(storageKeys.lesson, firstLessonKey, isKnownLessonKey);
  const lesson = getLessonByKey(lessonKey);
  const isLessonPanelId = useCallback((value: unknown): value is string => isPanelIdForLesson(lesson, value), [lesson]);
  const [activePanelId, setActivePanelId] = usePersistentJsonState(
    storageKeys.section(lesson.key),
    lesson.sections[0].id,
    isLessonPanelId,
  );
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

  const activeSection = lesson.sections.find((section) => section.id === activePanelId);
  const activeAdvancedPanel = advancedPanels.find((panel) => panel.id === activePanelId);
  const activePanel = activeSection ?? activeAdvancedPanel ?? lesson.sections[0];
  const advancedOpen = advancedOpenRaw === '1';

  // A layout effect: the theme is on <html> before the first paint, and before renderer
  // effects read the tokens (src/design/tokens.ts).
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full';
  }, [reducedMotion]);

  useEffect(() => {
    if (!isPanelIdForLesson(lesson, activePanelId)) {
      setActivePanelId(lesson.sections[0].id);
    }
  }, [activePanelId, lesson, setActivePanelId]);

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
    if (drawerOpen) focusablesIn(sidebarRef.current)[0]?.focus();
    else if (drawerWasOpen.current && isMobile) menuButtonRef.current?.focus();
    drawerWasOpen.current = drawerOpen;
  }, [drawerOpen, isMobile]);

  useEffect(() => {
    if (!drawerOpen) return undefined;

    function keepFocusInDrawer(event: FocusEvent) {
      const drawer = sidebarRef.current;
      if (drawer && event.target instanceof Node && !drawer.contains(event.target)) focusablesIn(drawer)[0]?.focus();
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
    if (event.shiftKey && document.activeElement === first) {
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
  }

  function selectLesson(nextLessonKey: string) {
    if (!isKnownLessonKey(nextLessonKey)) return;
    startTransition(() => setLessonKey(nextLessonKey));
    setMobileSidebarOpen(false);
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
        inert={isMobile && !mobileSidebarOpen}
        onKeyDown={wrapDrawerFocus}
      >
        <div className="sidebar-logo">
          <span className="logo-mark">ML</span>
          <span>
            <strong>MathLesson</strong>
            <small>React migration shell</small>
          </span>
        </div>

        <label className="field-label" htmlFor="lesson-select">
          Lesson
        </label>
        <select
          id="lesson-select"
          value={lesson.key}
          onChange={(event) => selectLesson(event.target.value)}
        >
          <option value="demo">Framework Demo</option>
          <option value="audit">Phase 0 Audit</option>
        </select>

        <nav className="nav-group" aria-label="Lesson sections">
          <div className="nav-group-title">Sections</div>
          {lesson.sections.map((section) => (
            <button
              key={section.id}
              className={section.id === activePanelId ? 'nav-item active' : 'nav-item'}
              type="button"
              onClick={() => activatePanel(section.id)}
            >
              <span>{section.label}</span>
            </button>
          ))}
        </nav>

        <div className="nav-separator" />

        <button className="nav-disclosure" type="button" onClick={toggleAdvancedOpen} aria-expanded={advancedOpen}>
          Advanced panels
        </button>
        {advancedOpen ? (
          <nav className="nav-group" aria-label="Advanced panels">
            {advancedPanels.map((panel) => (
              <button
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
      </aside>

      {mobileSidebarOpen ? (
        <button
          aria-label="Close navigation"
          className="sidebar-backdrop"
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
        />
      ) : null}

      <header className="topbar" inert={drawerOpen}>
        <div>
          <p className="eyebrow">Phase 1 shell</p>
          <div className="breadcrumb">
            <span>{lesson.title}</span>
            <span>/</span>
            <span>{activePanel.label}</span>
          </div>
        </div>
        <div className="topbar-actions" role="group" aria-label="Shell controls">
          <span className="status-chip">v4.9.22 baseline preserved</span>
          <button
            type="button"
            className="toggle"
            aria-pressed={theme === 'dark'}
            onClick={() => setStoredTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            Dark theme
          </button>
          <div className="segmented layout-control" role="group" aria-label="Sidebar">
            {sidebarModes.map(({ mode, label }) => (
              <button key={mode} type="button" className="toggle" aria-pressed={layout.sidebar === mode} onClick={() => setSidebarMode(mode)}>
                {label}
              </button>
            ))}
          </div>
          <button type="button" className="toggle layout-control" aria-pressed={layout.wide} onClick={toggleWideContent}>
            Wide content
          </button>
        </div>
      </header>

      <main className="content" id="content" tabIndex={-1} inert={drawerOpen}>
        <section className="panel-card" aria-labelledby="panel-heading">
          {'heading' in activePanel ? (
            <LessonPanel lessonId={lesson.key} layoutKey={`${layout.sidebar}:${layout.wide}`} section={activePanel} theme={theme} />
          ) : (
            <AdvancedPanelCard panel={activePanel} />
          )}
        </section>
      </main>
    </div>
  );
}

function LessonPanel({
  layoutKey,
  lessonId,
  section,
  theme,
}: {
  layoutKey: string;
  lessonId: string;
  section: ShellSection;
  theme: ThemeName;
}) {
  return (
    <>
      <p className="panel-eyebrow">{section.eyebrow}</p>
      <h1 id="panel-heading">{section.heading}</h1>
      {section.body.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
      {section.mathBlocks?.map((source) => (
        <KaTeXBlock key={source.sourceId} lessonId={lessonId} sectionId={section.id} source={source} />
      ))}
      {section.mermaidBlocks?.map((source) => (
        <MermaidBlock key={source.sourceId} lessonId={lessonId} sectionId={section.id} source={source} theme={theme} />
      ))}
      {section.svgBlocks?.map((source) => (
        <SvgBlock key={source.sourceId} lessonId={lessonId} sectionId={section.id} source={source} />
      ))}
      {section.mediaBlocks?.map((source) => (
        <MediaBlock key={source.sourceId} lessonId={lessonId} sectionId={section.id} source={source} />
      ))}
      {section.plotlyBlocks?.map((source) => (
        <PlotlyBlock key={source.sourceId} layoutKey={layoutKey} lessonId={lessonId} sectionId={section.id} source={source} theme={theme} />
      ))}
      <div className="phase-boundary" role="note">
        Phase 2 mounts only approved adapter slices here. Quiz, authoring, import/export, MathLive, and other renderer
        behavior remains in the preserved baseline until its migration phase.
      </div>
    </>
  );
}

function AdvancedPanelCard({ panel }: { panel: AdvancedPanel }) {
  return (
    <>
      <p className="panel-eyebrow">{panel.status}</p>
      <h1 id="panel-heading">{panel.label}</h1>
      <p>{panel.summary}</p>
      <div className="phase-boundary" role="note">
        This destination exists so Phase 1 can validate navigation and layout without mounting deferred feature code.
      </div>
    </>
  );
}
