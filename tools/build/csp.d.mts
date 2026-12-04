export type CspTarget = 'web' | 'offline';
export type CspDirective = [string, string[]];
export type CspOptions = { scriptHashes?: string[] };
export type FoundScript = { attributes: string; text: string; inline: boolean };

export function cspDirectives(target: CspTarget, options?: CspOptions): CspDirective[];
export function serializeCsp(directives: CspDirective[]): string;
export function cspHeader(target: CspTarget, options?: CspOptions): string;
export function webResponseHeaders(): Record<string, string>;
export function parseCsp(csp: string): CspDirective[];
export function findScripts(html: string): FoundScript[];
export function sha256Source(text: string): string;
export function hashInlineScripts(html: string): string[];
export function readMetaCsp(html: string): string[];
export function injectOfflineCsp(html: string): string;
export function verifyBuiltHtml(html: string, target: CspTarget): string[];
