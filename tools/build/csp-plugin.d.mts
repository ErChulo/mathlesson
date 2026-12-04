import type { Plugin } from 'vite';
import type { CspTarget } from './csp.mjs';

export function cspPlugin(target: CspTarget, options?: { root?: string }): Plugin;
export function readVercelCsp(root: string): string | null;
