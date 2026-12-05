import type { Plugin } from 'vite';

export const CHUNK_MAP_FILE: string;
export function packageDirsOf(chunk: { modules: Record<string, { renderedLength: number }> }, root?: string): string[];
export function chunkMapPlugin(): Plugin;
