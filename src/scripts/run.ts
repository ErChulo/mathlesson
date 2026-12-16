// The two places v4.9.22 lessons make tables with a script: an Arquero block
// (<script type="text/arquero">) and the lesson's `tables` functions. Both are read and computed by
// this app; neither is run as JavaScript (ADR-0031).
import { parse } from 'acorn';
import { Closure, Interpreter } from './interpret';
import { Table } from './table';
import { LIMITS, TableScriptError, toText, unsupported, Unsupported } from './values';

export { Table, TableScriptError, Unsupported };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function syntax(code: string): any {
  if (code.length > LIMITS.code) throw new TableScriptError('The script is too large.');
  try {
    return parse(code, { ecmaVersion: 2022, sourceType: 'script', allowReturnOutsideFunction: true });
  } catch (cause) {
    throw new TableScriptError(`Syntax: ${(cause as Error).message}`);
  }
}

/** Every failure, the interpreter's own or JavaScript's, is a message fit to show. */
export function guarded<T>(work: () => T): T {
  try {
    return work();
  } catch (cause) {
    if (cause instanceof TableScriptError) throw cause;
    if (cause instanceof RangeError) throw new TableScriptError('The script asks for something too large or too deep.');
    throw new TableScriptError((cause as Error).message);
  }
}

const html = (run: Interpreter, result: unknown) => {
  if (result === null || result === undefined) return '';
  if (result instanceof Table) return toText(run.invoke(run.value(syntax('renderAqTable').body[0].expression), [result]));
  return toText(result);
};

/** What an Arquero block's script returns. */
export function evaluateScript(code: string): unknown {
  return guarded(() => new Interpreter().run(syntax(code).body));
}

/** The HTML an Arquero block's script builds. It is unsanitized lesson content. */
export function runTableScript(code: string): string {
  return guarded(() => {
    const run = new Interpreter();
    return html(run, run.run(syntax(code).body));
  });
}

/** The HTML one of a lesson's `tables` functions builds. */
export function runTableFunction(source: string): string {
  return guarded(() => {
    const run = new Interpreter();
    return html(run, run.invoke(functionFrom(run, source, 'table'), []));
  });
}

/** The function a lesson saved as text, in `plots` or `tables`. */
export function functionFrom(run: Interpreter, source: string, what: string): Closure {
  const [statement, ...more] = syntax(`(${source}\n)`).body;
  if (more.length || statement?.type !== 'ExpressionStatement') throw unsupported(`A ${what} that is not one function`);
  const fn = run.value(statement.expression);
  if (!(fn instanceof Closure)) throw unsupported(`A ${what} that is not a function`);
  return fn;
}
