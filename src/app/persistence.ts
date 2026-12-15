export type SidebarMode = 'expanded' | 'collapsed' | 'hidden';

export type LayoutState = {
  sidebar: SidebarMode;
  wide: boolean;
  /** Where the notes page was left, as a share of the width (SectionNotes checks the range). */
  notes?: number;
};

export type ThemeName = 'dark' | 'light';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const defaultLayoutState: LayoutState = {
  sidebar: 'expanded',
  wide: false,
};

export function isThemeName(value: unknown): value is ThemeName {
  return value === 'dark' || value === 'light';
}

/** A stored theme: an explicit choice, or null when the theme follows the OS (U6). */
export function isStoredTheme(value: unknown): value is ThemeName | null {
  return value === null || isThemeName(value);
}

export function isSidebarMode(value: unknown): value is SidebarMode {
  return value === 'expanded' || value === 'collapsed' || value === 'hidden';
}

export function isLayoutState(value: unknown): value is LayoutState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<LayoutState>;
  return isSidebarMode(candidate.sidebar) && typeof candidate.wide === 'boolean';
}

export function readJsonValue<T>(
  storage: StorageLike | undefined,
  key: string,
  fallback: T,
  isValid: (value: unknown) => value is T,
): T {
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(key);
    if (raw === null) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValid(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonValue<T>(storage: StorageLike | undefined, key: string, value: T): void {
  if (!storage) return;

  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Preserve the forgiving persistence behavior observed in the baseline.
  }
}

export function readRawValue(
  storage: StorageLike | undefined,
  key: string,
  fallback: string,
  isValid: (value: string) => boolean,
): string {
  if (!storage) return fallback;

  try {
    const raw = storage.getItem(key);
    return raw !== null && isValid(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function writeRawValue(storage: StorageLike | undefined, key: string, value: string): void {
  if (!storage) return;

  try {
    storage.setItem(key, value);
  } catch {
    // Preserve the forgiving persistence behavior observed in the baseline.
  }
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function isStringRecord(value: unknown): value is Record<string, string> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value) && Object.values(value as object).every((item) => typeof item === 'string');
}
