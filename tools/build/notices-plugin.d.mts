import type { Plugin } from 'vite';

export const NOTICES_FILE: string;
export function noticesPlugin(target: 'web' | 'offline', options?: { root?: string; overridesDir?: string }): Plugin;
