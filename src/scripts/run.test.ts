// Table scripts of v4.9.22 lessons, read and computed without running them. Expected values are
// those of Arquero 8.0.3 for the same scripts.
import { describe, expect, it } from 'vitest';
import { evaluateScript, runTableFunction, runTableScript, Table } from './run';

const values = (code: string) => {
  const table = evaluateScript(code) as Table;
  return { columns: table.columns, rows: table.objects().map((row) => table.columns.map((column) => row[column])) };
};
const cells = (html: string) => [...new DOMParser().parseFromString(html, 'text/html').querySelectorAll('tr')].map((row) => [...row.children].map((cell) => cell.textContent));

const SNIPPET = `
const raw = [
  {group:"A", value:10},
  {group:"A", value:14},
  {group:"B", value:20},
  {group:"B", value:22}
];
const tbl = aq.from(raw)
  .groupby("group")
  .rollup({ avg_value: d => aq.op.mean(d.value) })
  .orderby("group");
return renderAqTable(tbl, "Arquero summary");
`;

const DEMO = `() => {
      const aq = window.aq;
      const raw = [
        {dept:"Math",  score:88, students:32},
        {dept:"Math",  score:91, students:28},
        {dept:"Stats", score:79, students:45},
        {dept:"Stats", score:83, students:40},
        {dept:"CS",    score:94, students:55},
        {dept:"CS",    score:90, students:50},
      ];
      const tbl = aq.from(raw)
        .groupby("dept")
        .rollup({
          n:        aq.op.sum("students"),
          avg_score: d => aq.op.mean(d.score),
          max_score: d => aq.op.max(d.score),
        })
        .orderby("dept");
      return renderAqTable(tbl, "Exam Results by Department — Arquero Group-by");
    }`;

const MORTALITY = `() => {
      const ages=[55,56,57,58,59,60,61,62,63,64,65];
      const qx  =[.0068,.0075,.0083,.0093,.0105,.0118,.0134,.0153,.0175,.0200,.0230];
      let px=1, rows=[];
      ages.forEach((age,i)=>{
        rows.push({Age:age,"q_x":qx[i].toFixed(4),"p_x":(1-qx[i]).toFixed(4),"ₜp₅₅":px.toFixed(4)});
        px*=(1-qx[i]);
      });
      let h='<table><thead><tr>'+Object.keys(rows[0]).map(k=>\`<th>\${k}</th>\`).join('')+'</tr></thead><tbody>';
      rows.forEach(r=>{h+='<tr>'+Object.values(r).map(v=>\`<td>\${v}</td>\`).join('')+'</tr>';});
      return h+'</tbody></table>';
    }`;

const S = `const s = aq.from([{k:'b',v:3,w:1},{k:'a',v:1,w:2},{k:'b',v:8,w:3},{k:'a',v:null,w:4},{k:'c',v:5,w:5}]);`;

describe('lesson scripts of v4.9.22', () => {
  it('draws the inserted example, with two decimals', () => {
    const html = runTableScript(SNIPPET);
    expect(html).toContain('Arquero summary');
    expect(cells(html)).toEqual([['group', 'avg_value'], ['A', '12.00'], ['B', '21.00']]);
  });

  it('draws the demo lesson table function', () => {
    expect(cells(runTableFunction(DEMO))).toEqual([
      ['dept', 'n', 'avg_score', 'max_score'],
      ['CS', '105.00', '92.00', '94.00'],
      ['Math', '60.00', '89.50', '91.00'],
      ['Stats', '85.00', '81.00', '83.00'],
    ]);
  });

  it('draws the life table, a plain JavaScript table function', () => {
    const rows = cells(runTableFunction(MORTALITY));
    expect(rows).toHaveLength(12);
    expect(rows[0]).toEqual(['Age', 'q_x', 'p_x', 'ₜp₅₅']);
    expect(rows[1]).toEqual(['55', '0.0068', '0.9932', '1.0000']);
    expect(rows[2]).toEqual(['56', '0.0075', '0.9925', '0.9932']);
  });

  it('reads a table made from columns', () => {
    expect(values('return aq.table({x:[1,2,3], y:[1,4,9]});')).toEqual({ columns: ['x', 'y'], rows: [[1, 1], [2, 4], [3, 9]] });
  });

  it('summarizes groups as Arquero does', () => {
    const { columns, rows } = values(`${S} return s.groupby('k').rollup({ n: aq.op.count(), valid: d => aq.op.valid(d.v), med: d => aq.op.median(d.v), sd: d => aq.op.stdev(d.v), var: d => aq.op.variance(d.v), mn: d => aq.op.min(d.v), wsum: d => aq.op.sum(d.v * d.w), nd: d => aq.op.distinct(d.w) });`);
    expect(columns).toEqual(['k', 'n', 'valid', 'med', 'sd', 'var', 'mn', 'wsum', 'nd']);
    expect(rows).toEqual([
      ['b', 2, 2, 5.5, expect.closeTo(3.5355339, 6), 12.5, 3, 27, 2],
      ['a', 2, 1, 1, undefined, undefined, 1, 2, 2],
      ['c', 1, 1, 5, undefined, undefined, 5, 25, 1],
    ]);
  });

  it('filters, derives, orders, selects and slices', () => {
    expect(
      values(`${S} return s.filter(d => d.w > 1).derive({ z: d => d.v * 2 + d.w, row: () => aq.op.row_number(), total: d => aq.op.sum(d.w) }).orderby(aq.desc('k'), 'w').select('k', 'w', 'z', 'row', 'total').slice(0, 3);`),
    ).toEqual({ columns: ['k', 'w', 'z', 'row', 'total'], rows: [['c', 5, 15, 4, 14], ['b', 3, 19, 2, 14], ['a', 2, 4, 1, 14]] });
  });

  it.each([
    ['s.groupby(\'k\').derive({ share: d => d.w / aq.op.sum(d.w) }).ungroup()', ['k', 'v', 'w', 'share'], [['b', 3, 1, 0.25], ['a', 1, 2, 1 / 3], ['b', 8, 3, 0.75], ['a', null, 4, 2 / 3], ['c', 5, 5, 1]]],
    ["s.orderby('v')", ['k', 'v', 'w'], [['a', null, 4], ['a', 1, 2], ['b', 3, 1], ['c', 5, 5], ['b', 8, 3]]],
    ["s.orderby(aq.desc('v'))", ['k', 'v', 'w'], [['b', 8, 3], ['c', 5, 5], ['b', 3, 1], ['a', 1, 2], ['a', null, 4]]],
    ["s.groupby('k').count().orderby(aq.desc('count'), 'k')", ['k', 'count'], [['a', 2], ['b', 2], ['c', 1]]],
    ["s.dedupe('k').rename({ v: 'value' })", ['k', 'value', 'w'], [['b', 3, 1], ['a', 1, 2], ['c', 5, 5]]],
    ["s.join(aq.from([{k:'a',name:'Alpha'},{k:'b',name:'Beta'}]), 'k')", ['k', 'v', 'w', 'name'], [['b', 3, 1, 'Beta'], ['a', 1, 2, 'Alpha'], ['b', 8, 3, 'Beta'], ['a', null, 4, 'Alpha']]],
    ["s.join_left(aq.from([{k:'a',name:'Alpha'},{k:'b',name:'Beta'}]), 'k')", ['k', 'v', 'w', 'name'], [['b', 3, 1, 'Beta'], ['a', 1, 2, 'Alpha'], ['b', 8, 3, 'Beta'], ['a', null, 4, 'Alpha'], ['c', 5, 5, undefined]]],
    ["s.rollup({ a: d => aq.op.average(d.v), q: d => aq.op.quantile(d.w, 0.25), r: d => aq.op.round(aq.op.mean(d.w) / 7) })", ['a', 'q', 'r'], [[4.25, 2, 0]]],
  ])('computes %s', (expression, columns, rows) => {
    expect(values(`${S} return ${expression};`)).toEqual({ columns, rows });
  });

  it('writes a missing result as "undefined", as the old file did', () => {
    const spread = runTableScript(`${S} return renderAqTable(s.groupby('k').rollup({ sd: d => aq.op.stdev(d.v) }), "T");`);
    expect(cells(spread)[2]).toEqual(['a', 'undefined']);
    const joined = runTableScript(`${S} return renderAqTable(s.join_left(aq.from([{k:'a',name:'Alpha'}]), 'k'), "T");`);
    expect(cells(joined)[1]).toEqual(['b', '3.00', '1.00', 'undefined']);
  });

  it('allows the data to be built with loops', () => {
    expect(values('const raw = []; for (let i = 1; i <= 3; i++) { raw.push({ i, sq: i ** 2 }); } return aq.from(raw);').rows).toEqual([[1, 1], [2, 4], [3, 9]]);
  });
});

describe('lesson scripts are read, never run', () => {
  it.each([
    'return window.fetch("https://example.org");',
    'return fetch("https://example.org");',
    'return window.location.href;',
    'return globalThis;',
    'return document.cookie;',
    'return localStorage.getItem("x");',
    'return "".constructor.constructor("return 1")();',
    'return [].__proto__;',
    'const a = {}; a["__pro" + "to__"].x = 1; return "";',
    'const a = {}; return a["const" + "ructor"];',
    'return aq.from.constructor("alert(1)")();',
    'return (() => this)();',
    'import("x"); return "";',
    'return new Function("return 1")();',
    'return eval("1");',
    'const { constructor: c } = []; return c;',
  ])('refuses %s', (code) => expect(() => runTableScript(code)).toThrow(/not supported|not available|Syntax/));

  it.each([
    'while (true) {}',
    'for (;;) {}',
    'const f = () => f(); return f();',
    'return "x".repeat(1e9);',
    'let s = "xxxxxxxx"; for (let i = 0; i < 40; i++) s += s; return s;',
    'return Array.from({ length: 1e9 });',
    'const a = []; a[1e9] = 1; return "";',
    'const a = []; for (let i = 0; i < 20000; i++) a.push("x".repeat(1000000)); return "";',
  ])('stops %s', (code) => expect(() => runTableScript(code)).toThrow(/too (much|large|deep|many)|not supported/));

  it('leaves the shared prototypes alone', () => {
    expect(() => runTableScript('const o = {}; o.__proto__.polluted = 1; return "";')).toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('says what it could not read', () => {
    expect(() => runTableScript('return aq.from([]).pivot("a");')).toThrow('pivot');
    expect(() => runTableScript('return renderAqTable(')).toThrow(/Syntax/);
  });
});

describe('what a script can use', () => {
  const result = (code: string) => evaluateScript(code);

  it.each<[string, unknown]>([
    ['[1,2,3].map(x => x * 2)', [2, 4, 6]],
    ['[[1],[2]].flatMap(x => x)', [1, 2]],
    ['[1,2,3].filter(x => x > 1)', [2, 3]],
    ['[1,2,3].find(x => x > 1) + [1,2,3].findIndex(x => x > 1)', 3],
    ['[1,2].some(x => x > 1) && [1,2].every(x => x > 0)', true],
    ['[1,2,3].reduce((a, b) => a + b) + [1].reduce((a, b) => a + b, 10)', 17],
    ['[1,2].concat([3]).reverse().join("-")', '3-2-1'],
    ['[3,1,2].slice(0).sort((a, b) => a - b)', [1, 2, 3]],
    ['["b","a"].sort()', ['a', 'b']],
    ['[1,2].includes(2) && [1,2].indexOf(2) === 1 && [1,2].length === 2', true],
    ['" Ab ".trim().toUpperCase() + "Ab".toLowerCase() + "xy".charAt(1)', 'ABaby'],
    ['"a,b".split(",")[1] + "abc".slice(1) + "abc"[0] + "abc".length', 'bbca3'],
    ['"abc".includes("b") && "abc".startsWith("a") && "abc".endsWith("c") && "abc".indexOf("c") === 2', true],
    ['"7".padStart(3, "0") + "7".padEnd(3) + "ab".repeat(2)', '0077  abab'],
    ['"a-a".replace("a", "b") + "a-a".replaceAll("a", "b") + "x".toString()', 'b-ab-bx'],
    ['(1.5).toFixed(2) + (2).toString() + (1234.5).toLocaleString() + (12).toPrecision(3) + (10).toExponential(1)', '1.5021,234.512.01.0e+1'],
    ['Math.round(2.5) + Math.max(1, 2) + Math.floor(Math.PI)', 8],
    ['Object.entries({a: 1}).map(([k, v]) => k + v)', ['a1']],
    ['Array.isArray([]) && Array.from([1,2], x => x * 3).join() === "3,6" && Array.from({length: 2}, (_, i) => i)[1] === 1', true],
    ['Number("4") + parseInt("5px") + parseFloat("1.5") + String(1)', '10.51'],
    ['Number.isFinite(1) && Number.isInteger(2) && isFinite("3") && !isNaN(4)', true],
    ['NaN !== NaN && Infinity > 1 && undefined == null && 1 != 2 && typeof 1 === "number" && typeof Math.abs === "function"', true],
    ['((a, b = 2, ...c) => a + b + c.length)(1, undefined, 3, 4)', 5],
    ['(() => { const [x, ...y] = [1, 2, 3]; const { z = 4 } = {}; return x + y.length + z; })()', 7],
    ['(() => { let n = 0; for (const x of [1,2,3]) { if (x === 2) continue; if (x === 3) break; n += x; } return n; })()', 1],
    ['(() => { let i = 0; while (i < 3) i++; return -i + +"2" + 7 % 4 + 2 ** 3 - (i <= 3 ? 1 : 0) - --i; })()', 7],
    ['(() => { function twice(x) { return x * 2; } return [...[1, 2], twice(2)]; })()', [1, 2, 4]],
    ['({ ...{a: 1}, ["b"]: 2 }).b + ({a: null}.a?.b ?? 3) + (null ?? 1) + (0 || 2) + (1, 2)', 10],
  ])('%s', (expression, expected) => expect(result(`return ${expression};`)).toEqual(expected));

  it('has the table helpers and every aggregate', () => {
    const t = 'const t = aq.from([{a: 2, s: "x"}, {a: 4, s: "y"}]);';
    expect(result(`${t} return [t.numRows(), t.columnNames().join(), t.array("a"), t.get("s", 1), t.objects()[0].a, t.reify().numRows()];`)).toEqual([2, 'a,s', [2, 4], 'y', 2, 2]);
    const all = result(`${t} const op = aq.op; return t.rollup({ invalid: d => op.invalid(d.a), product: d => op.product(d.a), mean: d => op.mean(d.a), vp: d => op.variancep(d.a), sp: d => op.stdevp(d.a), none: d => op.min(d.nothing), top: d => op.max(d.s), low: d => op.lower(op.max(d.s)), up: d => op.upper(op.min(d.s)), twice: aq.op.sum("a") });`) as Table;
    expect(all.objects()[0]).toMatchObject({ invalid: 0, product: 8, mean: 3, vp: 1, sp: 1, top: 'y', low: 'y', up: 'X', twice: 6 });
    expect(result(`${t} return t.groupby({ big: d => d.a > 3 }).count({ as: "n" }).array("n");`)).toEqual([1, 1]);
    expect(result(`${t} return t.select({ a: "n" }).orderby(d => -d.n).array("n");`)).toEqual([4, 2]);
    expect(result(`${t} return aq.table({ k: [1, 2] }).derive({ e: aq.escape(d => d.k + 1) }).array("e");`)).toEqual([2, 3]);
  });

  it('shows a table that is returned without renderAqTable, and nothing for no return', () => {
    expect(cells(runTableScript('return aq.table({x:[1]});'))).toEqual([['x'], ['1.00']]);
    expect(runTableScript('const x = 1;')).toBe('');
  });

  it.each(['const a = 1; a = 2;', 'return aq.from(5);', 'return aq.table([1]);', 'return /x/;', 'return new Date();', 'return aq.table({x:[1]}).select("nope");', 'return renderAqTable(1);', 'return [].reduce((a) => a);'])(
    'reports %s',
    (code) => expect(() => runTableScript(code)).toThrow(),
  );

  it('accepts only one function as a lesson table', () => {
    expect(() => runTableFunction('1 + 1')).toThrow('not a function');
    expect(() => runTableFunction('() => 1); (2')).toThrow(/not one function|Syntax/);
    expect(runTableFunction('function () { return "<p>a</p>"; }')).toBe('<p>a</p>');
  });
});

// Constructs the interpreter accepts must mean what they mean in JavaScript. Each script here is our
// own, so the expected value comes from running it.
describe('the same result as JavaScript', () => {
  it.each([
    'const f=[]; for (let i=0;i<3;i++) f.push(() => i); return f.map((g) => g()).join();',
    'const f=[]; for (let i=0;i<4;i++) { if (i===1) continue; f.push(() => i); } return f.map((g) => g()).join();',
    'let out=""; for (let i=0;i<6;i++) { if (i===1) i = 3; out += i; } return out;',
    'const f=[]; for (var i=0;i<3;i++) f.push(() => i); return f.map((g) => g()).join();',
    'if (true) { var y = 2; } return y;',
    'for (var i=0;i<3;i++) {} return i;',
    'var total = 0; for (var x of [1,2]) { var last = x; total += x; } return [total,last,x].join();',
    'const g = () => { if (true) { var z = 5; } return z; }; return g();',
    'var a = 1; if (true) { var a = 2; var a; } return a;',
    'const a=[1,2]; let i=0; a[i++] += 10; return a.join()+":"+i;',
    'const a=[1,2]; let i=0; a[i++]++; return a.join()+":"+i;',
    'let x = 1; const f = () => { x = 10; return 2; }; x += f(); return x;',
    'return ["b","A","a","B"].sort().join();',
  ])('%s', (code) => expect(evaluateScript(code)).toBe(new Function(code)()));
});
