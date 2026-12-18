// Gate G7b: third-party license notices (ADR-0014). Fixtures live in temp directories, and no
// test touches the network: the committed override files are checked against their manifests.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { hashInlineScripts } from '../../tools/build/csp.mjs';
import { noticesPlugin } from '../../tools/build/notices-plugin.mjs';
import {
  collectNotices,
  compareNotices,
  embedNotices,
  licenseAllowed,
  missingNotices,
  readEmbeddedNotices,
  renderNotices,
  validateVendored,
  type VendoredManifest,
} from '../../tools/build/notices.mjs';

const overridesDir = join(process.cwd(), 'tools/build/license-overrides');
const vendoredDir = join(overridesDir, 'plotly-vendored');
const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const manifest = (): VendoredManifest => readJson(join(vendoredDir, 'manifest.json'));

const temps: string[] = [];
function temp() {
  const dir = mkdtempSync(join(tmpdir(), 'notices-'));
  temps.push(dir);
  return dir;
}
afterEach(() => temps.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

/** A fake project whose node_modules holds the given packages. */
function project(packages: Record<string, { version?: string; license?: string; files?: Record<string, string> }>) {
  const root = temp();
  for (const [name, { version = '1.0.0', license, files = {} }] of Object.entries(packages)) {
    const dir = join(root, 'node_modules', name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, version, license }));
    for (const [file, text] of Object.entries(files)) writeFileSync(join(dir, file), text);
  }
  return { root, packageDirs: Object.keys(packages).map((name) => `node_modules/${name}`) };
}

const mit = { license: 'MIT', files: { LICENSE: 'MIT text for <a> & co\n' } };

describe('(a) every bundled package has a notice', () => {
  it('writes the full license texts of every file, and ignores scripts', () => {
    const fixture = project({
      dual: { license: '(MPL-2.0 OR Apache-2.0)', files: { LICENSE: 'apache body', 'LICENSE-MPL': 'mpl body', 'license-update.mjs': 'not a license' } },
    });
    const text = renderNotices(collectNotices({ ...fixture, overridesDir }));
    expect(text).toContain('apache body');
    expect(text).toContain('mpl body');
    expect(text).not.toContain('not a license');
    expect(missingNotices({ ...fixture, packages: ['dual'], text })).toEqual([]);
  });

  it('reports a chunk-map package that has no notice', () => {
    const fixture = project({ one: mit, two: mit });
    const text = renderNotices(collectNotices({ root: fixture.root, packageDirs: ['node_modules/one'], overridesDir }));
    expect(missingNotices({ ...fixture, packages: ['one', 'two', 'ghost'], text }).join('\n')).toMatch(/two[\s\S]*ghost/);
  });
});

// ADR-0037: arquero.min.js is bundled as text, with these packed inside it.
describe('libraries packed inside a bundled file', () => {
  it('lists what arquero.min.js holds along with Arquero', () => {
    const text = renderNotices(collectNotices({ root: process.cwd(), packageDirs: ['node_modules/arquero'], overridesDir }));
    for (const name of ['arquero@', '@uwdata/flechette@', 'acorn@']) expect(text).toContain(`PACKAGE: ${name}`);
  });
});

describe('(b) license allowlist', () => {
  it.each(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'MPL-2.0', '0BSD', '(MPL-2.0 OR Apache-2.0)'])('allows %s', (id) => {
    expect(licenseAllowed(id)).toBe(true);
  });

  it.each(['GPL-3.0', 'AGPL-3.0-only', 'LGPL-2.1', 'Zlib', 'OFL-1.1', 'SEE LICENSE IN LICENSE.txt', '(MIT AND GPL-2.0)', '', undefined])(
    'refuses %s',
    (id) => expect(licenseAllowed(id)).toBe(false),
  );

  it('allows OFL-1.1 for fonts only', () => {
    expect(licenseAllowed('OFL-1.1', { font: true })).toBe(true);
  });

  it.each([
    ['gl-mat4@1.2.0', 'Zlib', true],
    ['gl-mat4@1.2.1', 'Zlib', false],
    ['@plotly/mapbox-gl@1.13.4', 'SEE LICENSE IN LICENSE.txt', false],
  ])('vendored %s as %s: %s', (vendoredKey, id, allowed) => {
    expect(licenseAllowed(id, { vendoredKey })).toBe(allowed);
  });

  it.each([
    ['actuarial-symbols@1.2.0', 'MIT AND LPPL-1.3c', true],
    ['actuarial-symbols@1.2.1', 'MIT AND LPPL-1.3c', false],
    [undefined, 'MIT AND LPPL-1.3c', false],
    ['actuarial-symbols@1.2.0', 'MIT AND GPL-2.0', false],
  ])('IAN components %s as %s: %s', (packageKey, id, allowed) => {
    expect(licenseAllowed(id, { packageKey })).toBe(allowed);
  });

  it('carries the LPPL and GUST font texts of the IAN components (A1)', () => {
    const text = renderNotices(collectNotices({ root: process.cwd(), packageDirs: ['node_modules/actuarial-symbols'], overridesDir }));
    expect(text).toContain('PACKAGE: actuarial-symbols@1.2.0');
    expect(text).toContain('License: MIT AND LPPL-1.3c');
    expect(text).toMatch(/LPPL-1\.3c\.txt/);
    expect(text).toMatch(/GUST-FONT-LICENSE\.txt/);
    expect(text).toContain('Permission is hereby granted, free of charge');
  });

  it('fails the collection on a copyleft or unknown license', () => {
    for (const license of ['GPL-3.0', undefined]) {
      const fixture = project({ bad: { license, files: { LICENSE: 'text' } } });
      expect(() => collectNotices({ ...fixture, overridesDir })).toThrow(/bad@1\.0\.0.*allowlist/);
    }
  });

  it('never lends the vendored exceptions to a package in the chunk map', () => {
    const fixture = project({ 'gl-mat4': { version: '1.2.0', license: 'Zlib', files: { LICENSE: 'z' } } });
    expect(() => collectNotices({ ...fixture, overridesDir })).toThrow(/allowlist/);
  });
});

describe('(c) T1 file and T2 text are equal', () => {
  const html = '<!doctype html><html><head><meta charset="utf-8"><script>const s="</body>";</script></head><body><div></div></body></html>';
  const text = 'a <script>alert(1)</script> & &lt; </template> <b onload=x>\n';

  it('round-trips through an inert template that a real parser reads back', () => {
    const built = embedNotices(html, text);
    const document = new DOMParser().parseFromString(built, 'text/html');
    const template = document.querySelector<HTMLTemplateElement>('template#third-party-notices');
    expect(template?.content.textContent).toBe(text);
    expect(template?.content.children).toHaveLength(0);
    expect(readEmbeddedNotices(built)).toBe(text);
    expect(compareNotices(text, built)).toEqual([]);
  });

  it('leaves the CSP script hashes unchanged', () => {
    expect(hashInlineScripts(embedNotices(html, text))).toEqual(hashInlineScripts(html));
  });

  it('reports missing or different T2 text', () => {
    expect(compareNotices(text, html)).toHaveLength(1);
    expect(compareNotices(`${text}more`, embedNotices(html, text))).toHaveLength(1);
  });
});

describe('(d) a package without a license file fails the build', () => {
  function runPlugin(root: string, name: string) {
    const plugin = noticesPlugin('web', { root, overridesDir });
    const generate = plugin.generateBundle as (this: unknown, options: unknown, bundle: unknown) => void;
    const id = join(root, 'node_modules', name, 'index.js');
    generate.call({ emitFile: () => '' }, {}, { 'a.js': { type: 'chunk', modules: { [id]: { renderedLength: 1 } } } });
  }

  it('throws from the plugin hook', () => {
    const { root } = project({ bare: { license: 'MIT' } });
    expect(() => runPlugin(root, 'bare')).toThrow(/bare@1\.0\.0.*no license file/);
  });

  it('does not apply an override to another version', () => {
    const { root } = project({ fastdom: { version: '1.0.13', license: 'MIT' } });
    expect(() => runPlugin(root, 'fastdom')).toThrow(/fastdom@1\.0\.13.*no license file/);
  });

  it('fails when an override file no longer matches its sha256', () => {
    const copy = temp();
    cpSync(overridesDir, copy, { recursive: true });
    writeFileSync(join(copy, 'packages/fastdom@1.0.12.txt'), 'edited');
    const fixture = project({ fastdom: { version: '1.0.12', license: 'MIT' } });
    expect(() => collectNotices({ ...fixture, overridesDir: copy })).toThrow(/sha256/);
  });
});

describe('vendored Plotly manifest', () => {
  const copyVendored = (edit: (m: VendoredManifest, dir: string) => void) => {
    const dir = temp();
    cpSync(vendoredDir, dir, { recursive: true });
    const m = manifest();
    edit(m, dir);
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m));
    return validateVendored(dir);
  };
  const entry = (m: VendoredManifest, name: string) => m.packages.find((p) => p.name === name)!;

  it('matches the committed files', () => {
    expect(validateVendored(vendoredDir)).toEqual([]);
    for (const p of manifest().packages) {
      for (const f of p.files) {
        expect(createHash('sha256').update(readFileSync(join(vendoredDir, f.file))).digest('hex'), f.file).toBe(f.sha256);
      }
    }
  });

  it('lists exactly the dependencies the registry reported', () => {
    const deps: Record<string, string> = readJson(join(vendoredDir, 'npm-dependencies.json'));
    expect(manifest().packages.map((p) => p.requestedAs).sort()).toEqual(Object.keys(deps).sort());
    expect(readdirSync(join(vendoredDir, 'texts'))).toHaveLength(Object.keys(deps).length);
  });

  it('records where later and web-page texts came from', () => {
    for (const name of ['has-hover', 'color-alpha', 'color-rgba', 'svg-path-sdf']) {
      const [file] = entry(manifest(), name).files;
      expect(file).toMatchObject({ source: 'repository-later', laterThanRelease: true });
      expect(file.commit).toMatch(/^[0-9a-f]{40}$/);
    }
    const [page] = entry(manifest(), 'native-promise-only').files;
    expect(page).toMatchObject({ source: 'web-page', url: 'https://getify.mit-license.org/', retrieved: '2026-12-05' });
  });

  it('reports an edited file, an unlisted file and a new version of an excepted package', () => {
    expect(copyVendored((m, dir) => writeFileSync(join(dir, m.packages[0].files[0].file), 'x')).join()).toMatch(/sha256/);
    expect(copyVendored((_m, dir) => writeFileSync(join(dir, 'texts', 'extra.txt'), 'x')).join()).toMatch(/not in the manifest/);
    for (const name of ['gl-mat4', '@plotly/mapbox-gl']) {
      expect(copyVendored((m) => (entry(m, name).version = '9.9.9')).join()).toMatch(/allowlist/);
    }
  });

  it('fails if the "borrowed" label is missing', () => {
    const unlabelled = copyVendored((m) => {
      const [file] = entry(m, 'color-normalize').files;
      file.source = 'npm-tarball';
      delete file.borrowedFrom;
    });
    expect(unlabelled.join()).toMatch(/color-normalize.*borrowed/);

    const fixture = project({ 'plotly.js-dist-min': { version: '2.32.0', ...mit } });
    const notices = collectNotices({ ...fixture, overridesDir });
    const borrowed = notices.find((n) => n.name === 'color-normalize')!;
    const text = renderNotices([borrowed]);
    expect(text).toContain('BORROWED from the color-rgba repository (https://github.com/colorjs/color-rgba)');
    expect(text).toContain('(c) 2017 Dima Yv. MIT License');
    expect(text).toContain('Copyright (c) [2017] Dmitry Iv <dfcreative@gmail.com>');
  });

  it('refuses a bundled Plotly version that the list was not made for', () => {
    const fixture = project({ 'plotly.js-dist-min': { version: '2.33.0', ...mit } });
    expect(() => collectNotices({ ...fixture, overridesDir })).toThrow(/plotly-vendored.*2\.32\.0/);
  });
});

describe('fonts kept in the repository', () => {
  const fonts = () => readJson(join(overridesDir, 'manifest.json')).bundledFonts as Array<{ name: string; fontFiles: Array<{ file: string; sha256: string }> }>;

  it('lists every font file, at its recorded sha256', () => {
    const listed = fonts().flatMap((font) => font.fontFiles);
    expect(listed.map((font) => font.file).sort()).toEqual(readdirSync('src/styles/fonts').map((name) => `src/styles/fonts/${name}`).sort());
    for (const font of listed) expect(createHash('sha256').update(readFileSync(font.file)).digest('hex'), font.file).toBe(font.sha256);
  });

  it('carries the OFL notice of each family, whatever packages are bundled', () => {
    const text = renderNotices(collectNotices({ root: process.cwd(), packageDirs: [], overridesDir }));
    for (const name of ['Alegreya', 'Alegreya Sans']) expect(text).toContain(`FONTS: ${name} (from @fontsource`);
    expect(text).toContain('SIL OPEN FONT LICENSE Version 1.1');
  });
});
