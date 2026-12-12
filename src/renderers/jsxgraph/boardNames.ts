/** The boards the app can draw. Lessons pick one by name; they never supply code (ADR-0010). */
export const BOARD_NAMES = ['circleTheoremBoard', 'derivativeBoard'] as const;

export type BoardName = (typeof BOARD_NAMES)[number];

export const isBoardName = (value: unknown): value is BoardName => (BOARD_NAMES as readonly unknown[]).includes(value);
