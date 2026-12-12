/** Gives each region that scrolls sideways a tab stop, and takes it away when it no longer does. */
export function focusScrollers(root: Element): void {
  root.querySelectorAll('.katex-display, .table-scroll, pre').forEach((region) => {
    if (region.scrollWidth > region.clientWidth) region.setAttribute('tabindex', '0');
    else region.removeAttribute('tabindex');
  });
}
