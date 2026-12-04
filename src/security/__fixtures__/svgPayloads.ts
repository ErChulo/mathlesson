/** The four sanitizer bypasses confirmed by audit finding S1. */
export const s1Payloads = {
  foreignObjectIframe:
    '<svg viewBox="0 0 10 10"><foreignObject width="10" height="10"><iframe xmlns="http://www.w3.org/1999/xhtml" srcdoc="&lt;script&gt;parent.__pwned=1&lt;/script&gt;"></iframe></foreignObject></svg>',
  tabInScheme: '<svg viewBox="0 0 10 10"><a href="java&#x09;script:window.__pwned=1"><circle cx="5" cy="5" r="4"/></a></svg>',
  animateHref:
    '<svg viewBox="0 0 10 10"><a href="#safe"><animate attributeName="href" values="0;javascript:window.__pwned=1"/><circle cx="5" cy="5" r="4"/></a></svg>',
  styleElement: '<svg viewBox="0 0 10 10"><style>body{display:none}</style><rect width="10" height="10"/></svg>',
} as const;

/** N1: an inline style that lifts the SVG out of its figure and over the whole page. */
export const n1Payloads = {
  fixedOverlay:
    '<svg viewBox="0 0 10 10" width="10" height="10" style="position:fixed;inset:0;z-index:2147483647;width:100vw;height:100vh;background:red"><rect width="10" height="10"/></svg>',
} as const;

/**
 * N2: Mermaid copies classDef values into the diagram's <style>. Each value tries to
 * close the scoped rule and start a global one that hides the page.
 */
export const n2MermaidPayloads = {
  bodyDisplayNone: 'flowchart LR\n  A[Node]:::evil --> B\n  classDef evil fill:#f00}body{display:none}',
  universalHidden: 'flowchart LR\n  A[Node]:::evil --> B\n  classDef evil fill:#f00}*{visibility:hidden}',
  rootDisplayNone: 'flowchart LR\n  A[Node]:::evil --> B\n  classDef evil fill:#f00}#root{display:none}',
} as const;
