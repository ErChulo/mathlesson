const LINES = [
  'Mistakes are how this sticks. Have another go.',
  'Slow down and check each step. You can get this.',
  'Being stuck is part of it. Take a breath, or read the section once more.',
];

/** A few kind words after a wrong answer; `attempt` counts wrong answers so far, from 1. */
export function encouragement(attempt: number): string {
  return LINES[Math.min(Math.max(attempt, 1), LINES.length) - 1];
}
