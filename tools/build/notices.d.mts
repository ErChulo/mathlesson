export type FileRecord = {
  file: string;
  sha256: string;
  source: string;
  url?: string;
  commit?: string;
  retrieved?: string;
  borrowedFrom?: string;
  laterThanRelease?: boolean;
};
export type VendoredEntry = {
  name: string;
  requestedAs: string;
  range: string;
  version: string;
  license: string;
  declaredLicense?: string;
  files: FileRecord[];
};
export type VendoredManifest = { host: string; listedBy: string; created: string; packages: VendoredEntry[] };
export type Notice = {
  kind: 'package' | 'font' | 'vendored';
  name: string;
  version: string;
  license: string;
  notes: string[];
  texts: Array<{ title: string; text: string }>;
};

export const ALLOWED_LICENSES: readonly string[];
export const VENDORED_EXCEPTIONS: Readonly<Record<string, string>>;
export function licenseAllowed(expression: unknown, options?: { font?: boolean; vendoredKey?: string; packageKey?: string }): boolean;
export function findLicenseFiles(dir: string): string[];
export function collectNotices(input: { root: string; packageDirs: string[]; overridesDir: string }): Notice[];
export function renderNotices(notices: Notice[]): string;
export function noticeHeading(notice: Pick<Notice, 'kind' | 'name' | 'version'>): string;
export function missingNotices(input: { root: string; packageDirs: string[]; packages: string[]; text: string }): string[];
export function validateVendored(vendoredDir: string): string[];
export function embedNotices(html: string, text: string): string;
export function readEmbeddedNotices(html: string): string | null;
export function compareNotices(text: string, html: string): string[];
