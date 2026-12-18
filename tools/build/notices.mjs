// Third-party license notices (gate G7b, ADR-0014). node:fs and node:crypto only.
// Input: the package directories whose code is in a bundle (chunk-map-plugin.mjs). Output: one text
// with the full license texts. A missing text or a license outside the allowlist throws.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export const ALLOWED_LICENSES = Object.freeze(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'MPL-2.0', '0BSD']);
const FONT_LICENSES = ['OFL-1.1'];

// For the vendored Plotly list only, and only at these exact versions. Never for the chunk map.
export const VENDORED_EXCEPTIONS = Object.freeze({
  'gl-mat4@1.2.0': 'Zlib',
  // Declares "SEE LICENSE IN LICENSE.txt"; the manifest records BSD-3-Clause for this version.
  '@plotly/mapbox-gl@1.13.4': 'BSD-3-Clause',
});

// A license outside the allowlist, accepted for one exact package version (ADR-0039). The package is the
// owner's own IAN components: MIT code, and a font subset under the GUST Font License (LPPL-1.3c).
export const PACKAGE_EXCEPTIONS = Object.freeze({ 'actuarial-symbols@1.2.0': 'LPPL-1.3c' });

// Packages whose license text is another repository's. The notice must say so.
const BORROWED = { 'color-normalize': 'color-rgba' };
const DECLARED_ELSEWHERE = { '@plotly/mapbox-gl@1.13.4': 'SEE LICENSE IN LICENSE.txt' };

const FONT_HOSTS = ['katex'];
const PLOTLY_HOST = 'plotly.js-dist-min';
const RULE = '='.repeat(80);

/**
 * `A OR B` needs one allowed id, `A AND B` needs all. Anything else that is not a plain id fails.
 * `vendoredKey` ("name@version") switches on the version-pinned exceptions.
 */
export function licenseAllowed(expression, { font = false, vendoredKey, packageKey } = {}) {
  if (typeof expression !== 'string') return false;
  const allowed = (id) =>
    ALLOWED_LICENSES.includes(id) || (font && FONT_LICENSES.includes(id)) || (vendoredKey !== undefined && VENDORED_EXCEPTIONS[vendoredKey] === id) ||
    (packageKey !== undefined && PACKAGE_EXCEPTIONS[packageKey] === id);
  const body = expression.trim().replace(/^\((.*)\)$/, '$1');
  if (/ OR /.test(body) && !/ AND |[()]/.test(body)) return body.split(' OR ').some(allowed);
  return body.split(' AND ').every(allowed);
}

/** LICENSE, LICENCE, COPYING and NOTICE files, with or without a suffix; never scripts. */
export function findLicenseFiles(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && /^(licen[cs]e|copying|notice)([-.][\w.-]*)?$/i.test(e.name) && !/\.(?:[cm]?[jt]s|json)$/i.test(e.name))
    .map((e) => e.name)
    .sort();
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');
// Output uses LF and no BOM, so the file and the HTML parser agree byte for byte.
const normalize = (text) => text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');

/** Read an override file, refusing it if it is not the file the manifest recorded. */
function readRecorded(dir, record) {
  const buffer = readFileSync(join(dir, record.file));
  if (sha256(buffer) !== record.sha256) throw new Error(`Notices: ${record.file} does not match its sha256 in the manifest.`);
  return normalize(buffer.toString('utf8'));
}

const title = (record) => record.file.split('/').at(-1);

function sourceNote(record) {
  const name = title(record);
  switch (record.source) {
    case 'readme-section':
      return `${name}: copied from the package's README.`;
    case 'repository-later':
      return `${name}: from the project's repository, committed LATER than the released version: ${record.url} (commit ${record.commit}).`;
    case 'borrowed':
      return `${name}: BORROWED from the ${record.borrowedFrom?.split('/').at(-1)} repository (${record.borrowedFrom}), file ${record.url} (commit ${record.commit}). This package publishes no license file of its own.`;
    case 'web-page':
      return `${name}: text of ${record.url}, retrieved ${record.retrieved}.`;
    case 'font-name-table':
      return `${name}: copyright records read from the font files.`;
    default:
      return null;
  }
}

function recordedNotice(base, dir, records) {
  return {
    ...base,
    notes: records.map(sourceNote).filter(Boolean),
    texts: records.map((record) => ({ title: title(record), text: readRecorded(dir, record) })),
  };
}

function packageNotice(dir, overrides, overridesDir) {
  const pkg = readJson(join(dir, 'package.json'));
  const key = `${pkg.name}@${pkg.version}`;
  const override = overrides.packages[key];
  const license = override?.license ?? pkg.license;
  if (!licenseAllowed(license, { packageKey: key })) throw new Error(`Notices: ${key} has license ${JSON.stringify(license)}, which is not on the allowlist.`);
  const base = { kind: 'package', name: pkg.name, version: pkg.version, license };

  if (override?.files) return recordedNotice(base, overridesDir, override.files);
  const files = findLicenseFiles(dir);
  if (!files.length) throw new Error(`Notices: ${key} has no license file and no override for this exact version.`);
  return { ...base, notes: [], texts: files.map((file) => ({ title: file, text: normalize(readFileSync(join(dir, file), 'utf8')) })) };
}

/** Problems with the committed vendored list: licenses, labels, hashes and stray files. */
export function validateVendored(vendoredDir) {
  const problems = [];
  const listed = new Set();
  for (const entry of readJson(join(vendoredDir, 'manifest.json')).packages) {
    const key = `${entry.name}@${entry.version}`;
    if (!licenseAllowed(entry.license, { vendoredKey: key })) problems.push(`${key}: license ${entry.license} is not on the allowlist.`);
    if (entry.declaredLicense && DECLARED_ELSEWHERE[key] !== entry.declaredLicense) {
      problems.push(`${key}: replacing the declared license is not on the allowlist for this version.`);
    }
    if (!entry.files?.length) problems.push(`${key}: no license text.`);
    const lender = BORROWED[entry.name];
    if (lender && !entry.files?.some((f) => f.source === 'borrowed' && f.borrowedFrom?.endsWith(`/${lender}`))) {
      problems.push(`${key}: its text must be labelled borrowed from ${lender}.`);
    }
    for (const record of entry.files ?? []) {
      listed.add(record.file);
      const path = join(vendoredDir, record.file);
      if (!existsSync(path)) problems.push(`${key}: ${record.file} is missing.`);
      else if (sha256(readFileSync(path)) !== record.sha256) problems.push(`${key}: ${record.file} does not match its sha256.`);
    }
  }
  for (const file of readdirSync(join(vendoredDir, 'texts'), { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = relative(vendoredDir, join(file.parentPath, file.name)).replaceAll('\\', '/');
    if (!listed.has(path)) problems.push(`${path} is not in the manifest.`);
  }
  return problems;
}

function vendoredNotices(overridesDir, hostKey) {
  const dir = join(overridesDir, 'plotly-vendored');
  const manifest = readJson(join(dir, 'manifest.json'));
  if (manifest.host !== hostKey) {
    throw new Error(`Notices: plotly-vendored was made for ${manifest.host}, but ${hostKey} is bundled. Make the list again.`);
  }
  const problems = validateVendored(dir);
  if (problems.length) throw new Error(`Notices: plotly-vendored:\n- ${problems.join('\n- ')}`);
  return manifest.packages.map((entry) =>
    recordedNotice({ kind: 'vendored', name: entry.name, version: entry.version, license: entry.license }, dir, entry.files),
  );
}

/** Prebuilt files that hold other packages, which no chunk names (ADR-0037). */
const PACKED_INSIDE = { 'node_modules/arquero': ['node_modules/@uwdata/flechette', 'node_modules/acorn'] };

/** One notice per bundled package version, plus bundled fonts and the code vendored in Plotly. */
export function collectNotices({ root, packageDirs, overridesDir }) {
  const overrides = readJson(join(overridesDir, 'manifest.json'));
  const byKey = new Map();
  const add = (notice) => byKey.set(noticeHeading(notice), notice);
  const addFont = ({ name, license, files }, from) => {
    if (!licenseAllowed(license, { font: true })) throw new Error(`Notices: ${name} license is not on the allowlist.`);
    add(recordedNotice({ kind: 'font', name, version: from, license }, overridesDir, files));
  };

  // Font files kept in src/styles/fonts are in every build, so no chunk names them.
  for (const font of overrides.bundledFonts) addFont(font, font.version);

  const inside = packageDirs.flatMap((dir) => PACKED_INSIDE[dir] ?? []);
  for (const packageDir of [...packageDirs, ...inside]) {
    const notice = packageNotice(join(root, packageDir), overrides, overridesDir);
    add(notice);
    const key = `${notice.name}@${notice.version}`;
    if (FONT_HOSTS.includes(notice.name)) {
      const fonts = overrides.fonts[key];
      if (!fonts) throw new Error(`Notices: no font license override for ${key}.`);
      addFont(fonts, key);
    }
    if (notice.name === PLOTLY_HOST) vendoredNotices(overridesDir, key).forEach(add);
  }

  const order = (notice) => `${['package', 'font', 'vendored'].indexOf(notice.kind)} ${notice.name} ${notice.version}`;
  return [...byKey.values()].sort((a, b) => (order(a) < order(b) ? -1 : 1));
}

export function noticeHeading({ kind, name, version }) {
  if (kind === 'font') return `FONTS: ${name} (from ${version})`;
  if (kind === 'vendored') return `LISTED FOR PLOTLY: ${name}@${version}`;
  return `PACKAGE: ${name}@${version}`;
}

export function renderNotices(notices) {
  const intro = [
    'THIRD-PARTY NOTICES',
    '',
    'MathLesson is under the MIT license. This build also contains third-party code and fonts,',
    'under the licenses below. "LISTED FOR PLOTLY" entries are the direct dependencies of',
    'plotly.js: its prebuilt basic bundle may not use all of them.',
  ].join('\n');
  const sections = notices.map((notice) =>
    [
      RULE,
      noticeHeading(notice),
      `License: ${notice.license}`,
      ...notice.notes.map((note) => `Note: ${note}`),
      ...notice.texts.flatMap(({ title: name, text }) => ['', `----- ${name} -----`, text]),
    ].join('\n'),
  );
  return `${[intro, ...sections].join('\n\n')}\n`;
}

/** Chunk-map package names and bundled package versions that the text has no notice for. */
export function missingNotices({ root, packageDirs, packages, text }) {
  const missing = [];
  for (const name of packages) {
    if (!text.includes(`\nPACKAGE: ${name}@`)) missing.push(`${name}: in the chunk map, but has no notice.`);
  }
  for (const dir of packageDirs) {
    const path = join(root, dir, 'package.json');
    if (!existsSync(path)) continue;
    const { name, version } = readJson(path);
    if (!text.includes(`\n${noticeHeading({ kind: 'package', name, version })}\n`)) missing.push(`${name}@${version}: bundled, but has no notice.`);
  }
  return missing;
}

// A <template> is parsed but never rendered or run, and it is not a script, so the CSP and its
// script hashes do not change. Escaping "<" also keeps the text out of the CSP checks' patterns.
const OPEN = '<template id="third-party-notices">';
const CLOSE = '</template>';

export function embedNotices(html, text) {
  const at = html.lastIndexOf('</body>');
  if (at === -1) throw new Error('Notices: HTML has no </body>.');
  const escaped = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `${html.slice(0, at)}${OPEN}${escaped}${CLOSE}\n${html.slice(at)}`;
}

export function readEmbeddedNotices(html) {
  const start = html.lastIndexOf(OPEN);
  if (start === -1) return null;
  const end = html.indexOf(CLOSE, start);
  if (end === -1) return null;
  return html.slice(start + OPEN.length, end).replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
}

export function compareNotices(text, html) {
  const embedded = readEmbeddedNotices(html);
  if (embedded === null) return ['T2 has no third-party notices template.'];
  return embedded === text ? [] : ['The T2 notices are not equal to the T1 notices file.'];
}
