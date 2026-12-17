import { loadable } from '../../scripts/loadable';

export const loadKatex = loadable(() => import('./katexRuntime'));
