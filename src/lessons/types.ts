// Lesson model, mathlesson.lesson.v1 (docs/audit/schema-inventory.md).
// Unknown properties are kept: every type carries an index signature.
// `content`, stems and feedback are unsanitized lesson HTML. Sanitize before rendering.

export type LessonSection = {
  id: string;
  label: string;
  content: string;
  [key: string]: unknown;
};

export type QuizQuestion = {
  type?: string;
  [key: string]: unknown;
};

export type Lesson = {
  schemaVersion: string;
  title: string;
  audio: { src: string; label: string; [key: string]: unknown };
  sections: LessonSection[];
  quiz: QuizQuestion[];
  [key: string]: unknown;
};

export type BlockType =
  | 'heading'
  | 'paragraph'
  | 'math'
  | 'callout'
  | 'grid'
  | 'mermaid'
  | 'jsxgraph'
  | 'plotly'
  | 'explore-2d'
  | 'explore-3d'
  | 'table'
  | 'svg'
  | 'stat-block'
  | 'exercise'
  | 'manim'
  | 'break'
  | 'layout-control'
  | 'html-fallback';

/** A view derived from section content. The content string stays the canonical source. */
export type LessonBlock = {
  type: BlockType;
  /** Element name, `#text` or `#comment`. */
  originalType: string;
  rendererSource: string;
  displayHTML: string;
};
