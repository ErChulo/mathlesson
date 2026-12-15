// Every button the app draws has a tooltip, and every tooltip key has a text.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { advancedPanels } from '../../app/advancedPanels';
import { TIPS } from './tips';

const sources = (readdirSync('src', { recursive: true }) as string[])
  .filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
  .map((file) => join('src', file));

/** The opening tags of a file's buttons and disclosures: up to the ">" outside braces and quotes. */
function controls(file: string) {
  const source = readFileSync(file, 'utf8');
  return [...source.matchAll(/<(?:button|summary)\b/g)].map((match) => {
    let end = match.index + match[0].length;
    for (let depth = 0, quote = ''; end < source.length; end += 1) {
      const character = source[end];
      if (quote) quote = character === quote ? '' : quote;
      else if (character === '"' || character === "'" || character === '`') quote = character;
      else if (character === '{') depth += 1;
      else if (character === '}') depth -= 1;
      else if (character === '>' && !depth) break;
    }
    const tag = source.slice(match.index, end);
    const tip = /\bdata-tip=(?:"([^"]*)"|\{([^}]*(?:\$\{[^}]*\}[^}]*)?)\})/.exec(tag);
    return { at: `${file}:${source.slice(0, match.index).split('\n').length}`, tip };
  });
}

/** The keys written out: the whole attribute, or the branches of a ?: (not the things compared). */
function literals(tip: RegExpExecArray): string[] {
  if (tip[1] !== undefined) return [tip[1]];
  return [...tip[2].matchAll(/[?:]\s*'([^']+)'/g)].map((found) => found[1]);
}

const all = sources.flatMap(controls);

describe('button tooltips', () => {
  it('are on every button and disclosure', () => {
    expect(all.length).toBeGreaterThan(80);
    expect(all.filter((control) => !control.tip).map((control) => control.at)).toEqual([]);
  });

  it('each name a text', () => {
    const unknown = all.flatMap(({ at, tip }) =>
      tip ? literals(tip).filter((key) => !Object.hasOwn(TIPS, key)).map((key) => `${at} ${key}`) : [],
    );
    expect(unknown).toEqual([]);
  });

  it('cover every advanced panel', () => {
    expect(advancedPanels.filter((panel) => !Object.hasOwn(TIPS, `panel:${panel.id}`))).toEqual([]);
  });
});
