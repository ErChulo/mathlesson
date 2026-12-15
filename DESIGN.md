---
name: MathLesson
description: A working notebook lying open, with the lesson on one page and your notes on the other.
colors:
  paper: "#d3d9dc"
  leaf: "#e9edef"
  ink: "#141c33"
  ink-muted: "#38455e"
  ribbon-red: "#8c2f39"
  ribbon-red-deep: "#6f222b"
  on-ribbon: "#ffffff"
  rule: "#8d9bab"
  cover: "#22304a"
  focus-blue: "#1148a0"
  warning: "#7a3a08"
  night-paper: "#1b2233"
  night-leaf: "#273049"
  night-ink: "#e3e7f1"
  night-ink-muted: "#a9b3c8"
  night-ribbon: "#f0a9b0"
  night-ribbon-deep: "#e88b94"
  night-on-ribbon: "#200b10"
  night-rule: "#3f4a66"
  night-cover: "#0a0e18"
  night-focus: "#9cc4ff"
  night-warning: "#fbbf24"
typography:
  display:
    fontFamily: "MathLesson Alegreya, Georgia, Times New Roman, serif"
    fontSize: "clamp(2rem, 1rem + 2.4vw, 3rem)"
    fontWeight: 700
    lineHeight: 1.1
  headline:
    fontFamily: "MathLesson Alegreya, Georgia, Times New Roman, serif"
    fontSize: "clamp(1.75rem, 1.2rem + 2vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  title:
    fontFamily: "MathLesson Alegreya, Georgia, Times New Roman, serif"
    fontSize: "1.4em"
    fontWeight: 700
  body:
    fontFamily: "MathLesson Alegreya, Georgia, Times New Roman, serif"
    fontSize: "clamp(1.0625rem, 0.25rem + 0.9vw, 1.25rem)"
    fontWeight: 400
    lineHeight: 1.7
  label:
    fontFamily: "MathLesson Alegreya Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
rounded:
  sm: "0.25rem"
  md: "0.25rem"
  lg: "0.375rem"
  pill: "999px"
spacing:
  hairline: "0.125rem"
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  inset: "1rem"
  block: "1.25rem"
  sidebar: "1.25rem"
  section: "2rem"
components:
  button:
    backgroundColor: "{colors.leaf}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 1rem"
  section-tab:
    backgroundColor: "{colors.night-leaf}"
    rounded: "{rounded.lg}"
    padding: "0.75rem 1rem"
  section-tab-open:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
  field:
    backgroundColor: "{colors.leaf}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "0.5rem 0.75rem"
  tooltip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.md}"
    padding: "0.25rem 0.5rem"
---

# Design System: MathLesson

The normative values are in `src/styles/tokens.css`, under the names used there; the frontmatter mirrors them. How the pieces are built is in [docs/design/design-system.md](docs/design/design-system.md).

## Overview

**Creative North Star: "The Open Notebook"**

The app is a notebook lying open on its navy cover. The lesson is on one page, your notes on the other, and the sections are tabs at the edge of the page. The notes page slides over the lesson and nothing under it moves. What is read is set in a book face; what is pressed is set in its sans companion.

Feedback is a teacher's pen on that page: a drawn tick, a few words, and a seal when the work is whole. Both themes are the same notebook, by day and by lamplight; neither is the main one, and without a stored choice the app follows the system.

**Key Characteristics:**
- A cover and a page: the sidebar is dark in both themes, the page follows the theme.
- One red, used for what is open, named or earned.
- Rules and tone separate things; shadow means something lies on top.
- Theorems, definitions and questions are set into the text, without boxes.

## Colors

Cool paper, blue-black ink and one ribbon of red.

### Primary
- **Ribbon Red** (`ribbon-red`, `night-ribbon`): lesson subheadings, the names of definitions and theorems, question legends, the open or pressed state, the score ring, the seal and the underline on the mastery page. The deeper tone (`ribbon-red-deep`, `night-ribbon-deep`) is its stronger companion, and in the dark theme the accent border.

### Neutral
- **Paper** (`paper`, `night-paper`): the page.
- **Leaf** (`leaf`, `night-leaf`): buttons, fields and menus, a sheet laid on the page. Renderer blocks have their own near tints.
- **Ink** (`ink`, `night-ink`) and **muted ink** (`ink-muted`, `night-ink-muted`): text, and the secondary text beside it.
- **Rule** (`rule`, `night-rule`): borders, table rules and chart grids.
- **Cover** (`cover`, `night-cover`): the frame around the page and the ground of the sidebar.

### Signals
- **Focus blue** (`focus-blue`, `night-focus`): the keyboard focus outline only.
- **Warning** (`warning`, `night-warning`): diagnostics.

### Named Rules
**The Ribbon Rule.** Red marks what is open, what is named and what was earned. It is never a background wash or an ornament.

**The Cover Rule.** Inside the sidebar the usual color names are re-pointed in `tokens.css`; a rule there never needs a color of its own.

## Typography

**Lesson font:** Alegreya (Georgia, Times New Roman, serif), bundled, roman and italic.
**Control font:** Alegreya Sans (system sans), bundled, 400 and 700.

One family in two hands: the serif carries reading and mathematics, the sans carries controls, table heads and labels.

### Hierarchy
- **Display** (700, `clamp(2rem, 1rem + 2.4vw, 3rem)`, 1.1): the lesson's title, balanced.
- **Headline** (700, `clamp(1.75rem, 1.2rem + 2vw, 2.75rem)`, 1.1, -0.02em): a panel's title, at most 24ch.
- **Title** (700, 1.4em, Ribbon Red): lesson subheadings, with more room above than below.
- **Body** (400, `clamp(1.0625rem, 0.25rem + 0.9vw, 1.25rem)`, 1.7): lesson text, a step larger than the controls around it. Display math is 1.1em.
- **Label** (700, 0.8125rem): field labels and group titles.

### Named Rules
**The Two Hands Rule.** What is read is serif; what is pressed or filled in is sans, even inside a lesson. The notes are writing, so they are serif.

## Layout

A sidebar (280px, 84px collapsed) and a content column (980px, 1280px when wide). Text measure is about 68ch. From 860px of page width the notes lie over the right of the lesson, 5 parts lesson to 4 notes, and a 56px strip of a tucked-away page always shows. Below that the notes are a sheet pulled up from the bottom. At 780px and below the sidebar is a drawer and the header is one row. Spacing is tight inside a group and generous between groups (2rem around sections, `2em` around a definition).

### Named Rules
**The Still Page Rule.** Covering a page never rewraps it. An uncovered page may use the room; neither is ever narrower than it starts.

## Elevation & Depth

Flat. Tone and ruled lines separate things.

### Shadow Vocabulary
- **Lifted** (`--shadow-lg`: `0 18px 40px #141c3340`, dark `#00000073`): the View menu, tooltips and the mastery page.
- **Sheet edge** (`--shadow-sheet`: `-18px 0 30px -14px #141c3366`, dark `#000000aa`): the notes page where it lies over the lesson.

### Named Rules
**The On-Top Rule.** A shadow means this lies over something else. Panels, blocks and buttons at rest cast none.

## Shapes

Nearly square: 4px on buttons, fields and tooltips, 6px on the mastery page and the section tabs (rounded on their left only, so that the open one joins the page). Pills are for the score ring. Borders are 1px; a table head has 2px beneath. The one curved flourish is the wax seal's sixteen scallops.

## Components

### Buttons
Small, plain slips of paper.
- **Shape:** 4px corners, 1px rule border, `0.5rem 1rem`, sans, on one line.
- **Hover:** Ribbon Red border.
- **Keyboard focus:** the red border and a 2px focus-blue outline at 2px offset.
- **Pressed toggle** (`aria-pressed`): active surface, red border, red text, bold. The name does not change.
- **In the sidebar:** no border or fill until it is the open one.

### Section tabs
The signature of the navigation: each section a tab against the cover; the open one takes the page's color, goes bold and reaches the page. A tick or a dot says done or visited, with the word for screen readers.

### Notes page
A second page with its own edge to drag (`role="separator"`; arrows, Home, End, Enter or double click to reset). On a narrow screen, a sheet with a grip and "My notes".

### Fields
Leaf background, 1px rule border, 4px corners, the surrounding font.

### Lesson blocks
Definitions, theorems and other callouts have a red name and room around them, no box. Tables have horizontal rules only. Charts and diagrams keep their frames.

### Tooltips
An inverted slip (ink behind, paper text) under its button, beside it in the sidebar. Escape closes it, and the pointer can move onto it. None on touch.

### Marks of success
A tick that draws itself; a seal (`Seal.tsx`) that grows with the grade and gains a ring at 90% and a ripple at 100%. In a student copy, passing opens the mastery page: the seal stamps down, the title is underlined by hand. Each plays once, takes under two seconds, and is still under reduced motion.

## Do's and Don'ts

### Do:
- **Do** add a new value to `tokens.css`, in both theme blocks for a color or shadow, then use `var(--…)`.
- **Do** keep every color as plain hex under the same name in both themes; charts and diagrams parse them.
- **Do** keep text at WCAG AA or better in both themes.
- **Do** give every button a tooltip that says what happens.
- **Do** let a mark of success grow with the effort: less for one exercise, most for the whole lesson.

### Don't:
- **Don't** make it childish or gamified: no confetti, sound, streaks or looping motion.
- **Don't** add texture that hurts reading, or a grid behind the lesson.
- **Don't** let it look like a generic web app: no card around every block, no small label above a panel's title.
- **Don't** cram the page, cut off a formula, table or figure, or use pixelated graphics.
- **Don't** shrink a page to make room for the notes.
