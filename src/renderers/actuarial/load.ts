// The author's own IAN components (npm actuarial-symbols, ADR-0039). Loaded only by a section that
// uses one, so the library stays out of the initial load (gate G6). Importing the package defines the
// `act-` tags; an element already in the page upgrades when they are defined.
import { loadable } from '../../scripts/loadable';

export const loadActuarial = loadable(() => import('actuarial-symbols'));

export { ACTUARIAL_SELECTOR, ACTUARIAL_TAGS } from './tags';

/** Whether lesson HTML, as text, holds one. */
export const usesActuarial = (html: string) => /<act-/i.test(html);
