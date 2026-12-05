export type BudgetChunk = {
  file: string;
  name: string;
  isEntry: boolean;
  imports: string[];
  dynamicImports: string[];
  packages: string[];
  bytes: number;
  gzipBytes: number;
};

export const HEAVY_RENDERER_PACKAGES: string[];
export function packageOf(id: string): string | null;
export function initialChunks<T extends Pick<BudgetChunk, 'file' | 'isEntry' | 'imports'>>(chunks: T[]): T[];
export function classifyChunk(chunk: Pick<BudgetChunk, 'isEntry' | 'name' | 'packages'>): string;
export function checkBudget(input: { chunks: BudgetChunk[]; offline: { bytes: number; gzipBytes: number }; budget: unknown }): string[];
export function limitPaths(budget: unknown, prefix?: string): string[];
export function checkBudgetLog(budget: unknown): string[];
