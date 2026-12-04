/** The four sanitizer bypasses confirmed by audit finding S1. */
export const s1Payloads = {
  foreignObjectIframe:
    '<svg viewBox="0 0 10 10"><foreignObject width="10" height="10"><iframe xmlns="http://www.w3.org/1999/xhtml" srcdoc="&lt;script&gt;parent.__pwned=1&lt;/script&gt;"></iframe></foreignObject></svg>',
  tabInScheme: '<svg viewBox="0 0 10 10"><a href="java&#x09;script:window.__pwned=1"><circle cx="5" cy="5" r="4"/></a></svg>',
  animateHref:
    '<svg viewBox="0 0 10 10"><a href="#safe"><animate attributeName="href" values="0;javascript:window.__pwned=1"/><circle cx="5" cy="5" r="4"/></a></svg>',
  styleElement: '<svg viewBox="0 0 10 10"><style>body{display:none}</style><rect width="10" height="10"/></svg>',
} as const;
