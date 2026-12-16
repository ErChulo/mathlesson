// Reads a table script's syntax tree and computes it. Nothing is handed to JavaScript to run: each
// construct accepted here is carried out by this file, and every other one is refused by name.
import type { Node } from 'acorn';
import { globals } from './library';
import type { Group } from './table';
import { Aggregate } from './table';
import { fitsItems, fitsText, isRecord, LIMITS, Native, propertyName, record, TableScriptError, toText, unsupported, type Record_, Unsupported } from './values';
import { memberOf } from './members';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Ast = any;

type Binding = { value: unknown; constant: boolean };
export class Scope {
  private readonly names = new Map<string, Binding>();
  /** `ofFunction` marks the scope that `var` declares in. */
  constructor(
    private readonly parent?: Scope,
    private readonly ofFunction = false,
  ) {}
  varHome(): Scope {
    return this.ofFunction || !this.parent ? this : this.parent.varHome();
  }
  has(name: string) {
    return this.names.has(name);
  }
  /** The next turn of a `for (let …)` loop: its own variables, starting from this turn's values. */
  nextTurn(): Scope {
    const next = new Scope(this.parent);
    this.names.forEach((binding, name) => next.declare(name, binding.value, binding.constant));
    return next;
  }
  declare(name: string, value: unknown, constant = false) {
    this.names.set(name, { value, constant });
  }
  find(name: string): Binding | undefined {
    return this.names.get(name) ?? this.parent?.find(name);
  }
}

export class Closure {
  constructor(
    readonly params: Ast[],
    readonly body: Ast,
    readonly scope: Scope,
    readonly expression: boolean,
  ) {}
}

type Completion = { kind: 'return' | 'break' | 'continue'; value?: unknown } | undefined;
/** The table row a script's function is being evaluated for. */
type RowContext = { group: Group; pattern: Ast; index: number };
const SKIPPED = Symbol('optional chain');

const primitive = (value: unknown) => (typeof value === 'object' && value !== null ? toText(value) : value) as number;

const OPERATORS: Record<string, (a: number, b: number) => unknown> = {
  '-': (a, b) => a - b,
  '*': (a, b) => a * b,
  '/': (a, b) => a / b,
  '%': (a, b) => a % b,
  '**': (a, b) => a ** b,
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
};

function add(a: unknown, b: unknown): unknown {
  const [x, y] = [primitive(a), primitive(b)] as unknown[];
  if (typeof x === 'string' || typeof y === 'string') {
    const [left, right] = [String(x), String(y)];
    fitsText(left.length + right.length);
    return left + right;
  }
  return (x as number) + (y as number);
}

function binary(operator: string, a: unknown, b: unknown): unknown {
  if (operator === '+') return add(a, b);
  if (operator === '===') return a === b;
  if (operator === '!==') return a !== b;
  // Loose equality, on primitives only: null and undefined match each other.
  // eslint-disable-next-line eqeqeq
  if (operator === '==') return a == b;
  // eslint-disable-next-line eqeqeq
  if (operator === '!=') return a != b;
  if (!Object.hasOwn(OPERATORS, operator)) throw unsupported(`The "${operator}" operator`);
  return OPERATORS[operator](primitive(a), primitive(b));
}

export class Interpreter {
  private steps = 0;
  private depth = 0;
  private context: RowContext | undefined;
  private running = false;
  private readonly root = new Scope();

  /** `extra` adds to, or replaces, the names every script has. */
  constructor(extra: Array<[string, unknown]> = []) {
    for (const [name, value] of [...globals(this), ...extra]) this.root.declare(name, value, true);
  }

  charge(amount = 1) {
    this.steps += amount;
    if (this.steps > LIMITS.steps) throw new TableScriptError('The script does too much work.');
  }

  /** Runs a list of statements in a new scope; the value of its `return`. */
  run(statements: Ast[]): unknown {
    this.running = true;
    try {
      return this.block(statements, new Scope(this.root, true))?.value;
    } finally {
      this.running = false;
    }
  }

  /**
   * A script's function as the app may call it later, such as a curve JSXGraph draws or a drag
   * handler. Each call has its own budget, and one that fails gives no value instead of throwing.
   */
  external(fn: Closure): (...args: unknown[]) => unknown {
    return (...args) => {
      if (!this.running) this.steps = LIMITS.steps - LIMITS.stepsPerCall;
      try {
        const result = this.invoke(fn, args.map((arg) => (typeof arg === 'number' ? arg : undefined)));
        return typeof result === 'object' && !Array.isArray(result) ? undefined : result;
      } catch {
        return Number.NaN;
      }
    };
  }

  value(node: Node): unknown {
    return this.evaluate(node, new Scope(this.root));
  }

  invoke(fn: unknown, args: unknown[]): unknown {
    this.charge();
    if (fn instanceof Native && fn.call) return fn.call(args);
    if (!(fn instanceof Closure)) throw unsupported('Calling something that is not a function');
    if ((this.depth += 1) > LIMITS.depth) throw new TableScriptError('The calls go too deep.');
    try {
      const scope = new Scope(fn.scope, true);
      fn.params.forEach((param, i) => this.bind(param, param.type === 'RestElement' ? args.slice(i) : args[i], scope, false));
      if (fn.expression) return this.evaluate(fn.body, scope);
      return this.block(fn.body.body, scope)?.value;
    } finally {
      this.depth -= 1;
    }
  }

  /** Evaluates a table expression for one row; aggregates inside it run over the row's group. */
  forRow(fn: unknown, row: Record_ | undefined, group: Group, index: number): unknown {
    if (fn instanceof Aggregate) return this.aggregate(fn, group);
    if (!(fn instanceof Closure)) return fn;
    const outer = this.context;
    this.context = { group, pattern: fn.params[0], index };
    try {
      return this.invoke(fn, [row]);
    } finally {
      this.context = outer;
    }
  }

  rowNumber(): number {
    if (!this.context) throw unsupported('row_number outside a table expression');
    return this.context.index + 1;
  }

  private aggregate(spec: Aggregate, group: Group) {
    this.charge(group.rows.length + 1);
    const column = spec.column;
    return spec.compute(group.rows.map((row) => [column === undefined ? undefined : row[column], ...spec.rest]));
  }

  private bind(pattern: Ast, value: unknown, scope: Scope, constant: boolean) {
    switch (pattern.type) {
      case 'Identifier':
        scope.declare(pattern.name, value, constant);
        return;
      case 'RestElement':
        this.bind(pattern.argument, value, scope, constant);
        return;
      case 'AssignmentPattern':
        this.bind(pattern.left, value === undefined ? this.evaluate(pattern.right, scope) : value, scope, constant);
        return;
      case 'ArrayPattern':
        if (!Array.isArray(value)) throw unsupported('Unpacking something that is not a list');
        pattern.elements.forEach((element: Ast, i: number) => {
          if (element) this.bind(element, element.type === 'RestElement' ? value.slice(i) : value[i], scope, constant);
        });
        return;
      case 'ObjectPattern':
        for (const property of pattern.properties) {
          if (property.type !== 'Property') throw unsupported('This way of unpacking');
          this.bind(property.value, memberOf(this, value, this.keyOf(property, scope)), scope, constant);
        }
        return;
      default:
        throw unsupported(pattern.type);
    }
  }

  private declare(node: Ast, scope: Scope) {
    const hoisted = node.kind === 'var';
    const home = hoisted ? scope.varHome() : scope;
    for (const declaration of node.declarations) {
      // `var a;` leaves an earlier `a` as it is.
      if (hoisted && !declaration.init && declaration.id.type === 'Identifier' && home.has(declaration.id.name)) continue;
      this.bind(declaration.id, declaration.init ? this.evaluate(declaration.init, scope) : undefined, home, node.kind === 'const');
    }
  }

  private keyOf(property: Ast, scope: Scope): string {
    if (property.computed) return propertyName(this.evaluate(property.key, scope));
    return propertyName(property.key.type === 'Identifier' ? property.key.name : property.key.value);
  }

  private block(statements: Ast[], scope: Scope): Completion {
    for (const statement of statements) {
      if (statement.type === 'FunctionDeclaration') scope.declare(statement.id.name, new Closure(statement.params, statement.body, scope, false));
    }
    for (const statement of statements) {
      const done = this.execute(statement, scope);
      if (done) return done;
    }
    return undefined;
  }

  private execute(node: Ast, scope: Scope): Completion {
    this.charge();
    switch (node.type) {
      case 'VariableDeclaration':
        this.declare(node, scope);
        return undefined;
      case 'ExpressionStatement':
        this.evaluate(node.expression, scope);
        return undefined;
      case 'ReturnStatement':
        return { kind: 'return', value: node.argument ? this.evaluate(node.argument, scope) : undefined };
      case 'BlockStatement':
        return this.block(node.body, new Scope(scope));
      case 'IfStatement': {
        const branch = this.evaluate(node.test, scope) ? node.consequent : node.alternate;
        return branch ? this.execute(branch, new Scope(scope)) : undefined;
      }
      case 'ForStatement':
      case 'WhileStatement': {
        let loop = new Scope(scope);
        const perTurn = node.init?.type === 'VariableDeclaration' && node.init.kind !== 'var';
        if (node.init) {
          if (node.init.type === 'VariableDeclaration') this.execute(node.init, loop);
          else this.evaluate(node.init, loop);
        }
        while (!node.test || this.evaluate(node.test, loop)) {
          this.charge();
          const done = this.execute(node.body, new Scope(loop));
          if (done?.kind === 'return') return done;
          if (done?.kind === 'break') break;
          // A function made in this turn keeps this turn's variables.
          if (perTurn) loop = loop.nextTurn();
          if (node.update) this.evaluate(node.update, loop);
        }
        return undefined;
      }
      case 'ForOfStatement': {
        const list = this.evaluate(node.right, scope);
        if (!Array.isArray(list)) throw unsupported('for…of over something that is not a list');
        for (const item of list) {
          this.charge();
          const turn = new Scope(scope);
          if (node.left.type === 'VariableDeclaration') {
            this.bind(node.left.declarations[0].id, item, node.left.kind === 'var' ? turn.varHome() : turn, false);
          } else this.reference(node.left, turn).set(item);
          const done = this.execute(node.body, turn);
          if (done?.kind === 'return') return done;
          if (done?.kind === 'break') break;
        }
        return undefined;
      }
      case 'BreakStatement':
        return { kind: 'break' };
      case 'ContinueStatement':
        return { kind: 'continue' };
      case 'FunctionDeclaration':
      case 'EmptyStatement':
        return undefined;
      default:
        throw unsupported(node.type);
    }
  }

  /** A place that can be assigned. Its object and key are evaluated once, as in `a[i++] += 1`. */
  private reference(target: Ast, scope: Scope): { get: () => unknown; set: (value: unknown) => void } {
    if (target.type === 'Identifier') {
      return {
        get: () => this.evaluate(target, scope),
        set: (value) => {
          const binding = scope.find(target.name);
          if (!binding || binding.constant) throw unsupported(`Assigning to "${target.name}"`);
          binding.value = value;
        },
      };
    }
    if (target.type !== 'MemberExpression') throw unsupported('This assignment');
    const object = this.evaluate(target.object, scope);
    const key = this.memberKey(target, scope);
    return {
      get: () => memberOf(this, object, key),
      set: (value) => {
        if (Array.isArray(object)) {
          const index = Number(key);
          if (!Number.isInteger(index) || index < 0) throw unsupported(`Setting "${key}" on a list`);
          fitsItems(index + 1);
          object[index] = value;
          return;
        }
        if (!isRecord(object)) throw unsupported('Changing this value');
        object[key] = value;
      },
    };
  }

  private memberKey(node: Ast, scope: Scope): string {
    return propertyName(node.computed ? this.evaluate(node.property, scope) : node.property.name);
  }

  private list(nodes: Ast[], scope: Scope): unknown[] {
    const out: unknown[] = [];
    for (const node of nodes) {
      if (node?.type === 'SpreadElement') {
        const spread = this.evaluate(node.argument, scope);
        if (!Array.isArray(spread)) throw unsupported('Spreading something that is not a list');
        fitsItems(out.length + spread.length);
        this.charge(spread.length);
        out.push(...spread);
      } else out.push(node ? this.evaluate(node, scope) : undefined);
    }
    return out;
  }

  private call(node: Ast, scope: Scope): unknown {
    const fn = this.evaluate(node.callee, scope);
    if (node.optional && (fn === null || fn === undefined)) throw SKIPPED;
    // An aggregate inside a table expression: its arguments are read once for each row of the group.
    if (fn instanceof Native && fn.members.has('aggregate') && this.context) {
      const { group, pattern } = this.context;
      if (!group.cache.has(node)) {
        const outer = this.context;
        this.context = undefined;
        try {
          const rows = group.rows.map((row) => {
            this.charge();
            const inner = new Scope(scope);
            if (pattern) this.bind(pattern, row, inner, false);
            return this.list(node.arguments, inner);
          });
          const spec = this.invoke(fn, []) as Aggregate;
          group.cache.set(node, spec.compute(rows));
        } finally {
          this.context = outer;
        }
      }
      return group.cache.get(node);
    }
    return this.invoke(fn, this.list(node.arguments, scope));
  }

  private evaluate(node: Ast, scope: Scope): unknown {
    this.charge();
    switch (node.type) {
      case 'Literal':
        if (node.regex || node.bigint) throw unsupported(node.regex ? 'A regular expression' : 'A BigInt');
        return node.value;
      case 'Identifier': {
        const binding = scope.find(node.name);
        if (!binding) throw new Unsupported(`"${node.name}" is not available to lesson scripts.`);
        return binding.value;
      }
      case 'TemplateLiteral': {
        let out = '';
        node.quasis.forEach((quasi: Ast, i: number) => {
          out += quasi.value.cooked + (i < node.expressions.length ? toText(this.evaluate(node.expressions[i], scope)) : '');
          fitsText(out.length);
        });
        return out;
      }
      case 'ArrayExpression': {
        const out = this.list(node.elements, scope);
        fitsItems(out.length);
        return out;
      }
      case 'ObjectExpression': {
        const out = record();
        for (const property of node.properties) {
          if (property.type === 'SpreadElement') {
            const spread = this.evaluate(property.argument, scope);
            if (isRecord(spread)) Object.assign(out, spread);
          } else {
            if (property.kind !== 'init') throw unsupported('A getter or setter');
            out[this.keyOf(property, scope)] = this.evaluate(property.value, scope);
          }
        }
        return out;
      }
      case 'ArrowFunctionExpression':
      case 'FunctionExpression':
        if (node.async || node.generator) throw unsupported('An async or generator function');
        return new Closure(node.params, node.body, scope, node.expression === true);
      case 'ChainExpression':
        try {
          return this.evaluate(node.expression, scope);
        } catch (cause) {
          if (cause === SKIPPED) return undefined;
          throw cause;
        }
      case 'MemberExpression': {
        const object = this.evaluate(node.object, scope);
        if (node.optional && (object === null || object === undefined)) throw SKIPPED;
        return memberOf(this, object, this.memberKey(node, scope));
      }
      case 'CallExpression':
        return this.call(node, scope);
      case 'BinaryExpression':
        return binary(node.operator, this.evaluate(node.left, scope), this.evaluate(node.right, scope));
      case 'LogicalExpression': {
        const left = this.evaluate(node.left, scope);
        if (node.operator === '&&') return left && this.evaluate(node.right, scope);
        if (node.operator === '||') return left || this.evaluate(node.right, scope);
        return left ?? this.evaluate(node.right, scope);
      }
      case 'UnaryExpression': {
        const value = this.evaluate(node.argument, scope);
        if (node.operator === '!') return !value;
        if (node.operator === '-') return -primitive(value);
        if (node.operator === '+') return Number(primitive(value));
        if (node.operator === 'typeof') return value instanceof Closure || value instanceof Native ? 'function' : typeof value;
        throw unsupported(`The "${node.operator}" operator`);
      }
      case 'ConditionalExpression':
        return this.evaluate(this.evaluate(node.test, scope) ? node.consequent : node.alternate, scope);
      case 'AssignmentExpression': {
        const place = this.reference(node.left, scope);
        const value =
          node.operator === '='
            ? this.evaluate(node.right, scope)
            : binary(node.operator.slice(0, -1), place.get(), this.evaluate(node.right, scope));
        place.set(value);
        return value;
      }
      case 'UpdateExpression': {
        const place = this.reference(node.argument, scope);
        const before = Number(primitive(place.get()));
        const after = node.operator === '++' ? before + 1 : before - 1;
        place.set(after);
        return node.prefix ? after : before;
      }
      case 'SequenceExpression':
        return this.list(node.expressions, scope).at(-1);
      default:
        throw unsupported(node.type);
    }
  }
}
