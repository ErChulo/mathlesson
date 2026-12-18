// The Insert bar's forms for the author's IAN components (ADR-0039): pick a symbol and fill its fields,
// or pick a macro. What will be written is drawn beside the form by the library itself.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ACTUARIAL_SYMBOLS, actuarialHtml, findSymbol, macroHtml, spokenLabel, valuesOfMarkup, type ActuarialValues } from '../../editor/actuarial';
import { ACTUARIAL_MACROS } from '../../editor/actuarialMacros';
import { IanMarkup } from '../lesson/IanMarkup';

const ANSWER_TAGS = new Set(['act-ax', 'act-annuity', 'act-sx', 'act-ex', 'act-px', 'act-qx', 'act-lx', 'act-dx', 'act-vx', 'act-wx', 'act-symb', 'act-twolet']);

export type InsertOptions = { inline?: boolean };
type Props = { onInsert: (html: string, options?: InsertOptions) => void };

function Preview({ html }: { html: string }) {
  // The markup comes from the generator, which escapes it.
  return (
    <p className="ian-preview" role="group" aria-label="Preview">
      <IanMarkup html={html} />
    </p>
  );
}

function attempt(make: () => string): { html: string; problem: string } {
  try {
    return { html: make(), problem: '' };
  } catch (cause) {
    return { html: '', problem: (cause as Error).message };
  }
}

/**
 * The fields of one symbol, and a drawing of it. Used to insert a symbol into a lesson, and to write the
 * answer a student is asked for (ADR-0040): `start` is a symbol already written, so that editing does not replace it.
 */
export function ActuarialSymbolFields({ start, onHtml, forAnswer = false, children }: { start?: string; onHtml: (html: string) => void; forAnswer?: boolean; children?: (html: string) => ReactNode }) {
  const first = useMemo(() => (start ? valuesOfMarkup(start) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [tag, setTag] = useState(first?.tag ?? ACTUARIAL_SYMBOLS[0].tag);
  const symbol = findSymbol(tag)!;
  // An answer is one symbol that a student can build on the keyboard (ADR-0040): not an angle, a roof or a precedence
  // element on its own (those are written inside a status), and with no outer prefix.
  const offered = forAnswer ? ACTUARIAL_SYMBOLS.filter((one) => ANSWER_TAGS.has(one.tag) || one.tag === first?.tag) : ACTUARIAL_SYMBOLS;
  const fields = forAnswer ? symbol.fields.filter((field) => field.name !== 'prefix') : symbol.fields;
  const [values, setValues] = useState<ActuarialValues>(first?.values ?? symbol.sample);
  const set = (name: string, value: string | boolean) => {
    changed.current = true;
    setValues({ ...values, [name]: value });
  };
  const html = attempt(() => actuarialHtml(tag, values)).html;
  // A symbol being edited is reported only once the author has changed it.
  const changed = useRef(!first);
  useEffect(() => {
    if (changed.current) onHtml(html);
  }, [html]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <label>
        Symbol
        <select
          className="answer-input"
          value={tag}
          onChange={(event) => {
            changed.current = true;
            setTag(event.target.value);
            setValues(findSymbol(event.target.value)!.sample);
          }}
        >
          {offered.map((one) => (
            <option key={one.tag} value={one.tag}>
              {one.label}
            </option>
          ))}
        </select>
      </label>
      {fields.map((field) =>
        field.kind === 'flag' ? (
          <label key={`${tag}-${field.name}`} className="ian-flag">
            <input type="checkbox" checked={values[field.name] === true} onChange={(event) => set(field.name, event.target.checked)} /> {field.label}
          </label>
        ) : field.kind === 'choice' ? (
          <label key={`${tag}-${field.name}`}>
            {field.label}
            <select className="answer-input" value={String(values[field.name] ?? '')} onChange={(event) => set(field.name, event.target.value)}>
              {field.options!.map((option) => (
                <option key={option} value={option}>
                  {option || 'none'}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label key={`${tag}-${field.name}`}>
            {field.label}
            <input className="answer-input" autoCapitalize="none" spellCheck={false} placeholder={field.hint} value={String(values[field.name] ?? '')} onChange={(event) => set(field.name, event.target.value)} />
          </label>
        ),
      )}
      {symbol.content ? (
        <label>
          {symbol.content.label}
          <input className="answer-input" autoCapitalize="none" spellCheck={false} value={String(values.content ?? '')} onChange={(event) => set('content', event.target.value)} />
        </label>
      ) : null}
      {!forAnswer ? (
        <label>
          Spoken description (optional)
          <input className="answer-input" placeholder={spokenLabel(tag, values)} value={String(values.label ?? '')} onChange={(event) => set('label', event.target.value)} />
        </label>
      ) : null}
      <Preview html={html} />
      {children?.(html)}
    </>
  );
}

export function ActuarialSymbolForm({ onInsert }: Props) {
  return (
    <ActuarialSymbolFields onHtml={() => undefined}>
      {(html) => (
        <div className="tool-actions">
          <button data-tip="insert-symbol" type="button" onClick={() => onInsert(html, { inline: true })}>
            Insert symbol
          </button>
        </div>
      )}
    </ActuarialSymbolFields>
  );
}

export function ActuarialMacroForm({ onInsert }: Props) {
  const [macro, setMacro] = useState('');
  const [label, setLabel] = useState('');
  const [find, setFind] = useState('');
  const [problem, setProblem] = useState('');
  const groups = useMemo(() => {
    const wanted = find.trim().toLowerCase();
    return ACTUARIAL_MACROS.map((group) => ({
      ...group,
      rows: group.rows.filter((row) => !wanted || `${row.name} ${row.description}`.toLowerCase().includes(wanted)),
    })).filter((group) => group.rows.length);
  }, [find]);
  const { html } = attempt(() => macroHtml(macro, label));

  return (
    <>
      <label>
        Find a macro
        <input className="answer-input" type="search" value={find} onChange={(event) => setFind(event.target.value)} />
      </label>
      <div className="ian-macro-list" role="group" aria-label="Macros">
        {groups.map((group) => (
          <section key={group.id}>
            <h3>{group.title}</h3>
            <ul>
              {group.rows.map((row) => (
                <li key={row.name}>
                  <button data-tip="pick-macro" type="button" title={row.syntax} onClick={() => { setMacro(row.sample); setProblem(''); }}>
                    {row.name}
                  </button>{' '}
                  <span>{row.description}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length ? null : <p>No macro matches.</p>}
      </div>
      <label>
        Macro
        <input className="answer-input" autoCapitalize="none" spellCheck={false} value={macro} onChange={(event) => { setMacro(event.target.value); setProblem(''); }} />
      </label>
      <label>
        Spoken description (optional)
        <input className="answer-input" value={label} onChange={(event) => setLabel(event.target.value)} />
      </label>
      <Preview html={html} />
      {problem ? <p role="alert">{problem}</p> : null}
      <div className="tool-actions">
        <button
          data-tip="insert-symbol"
          type="button"
          onClick={() => {
            const made = attempt(() => macroHtml(macro, label));
            if (made.problem) setProblem(made.problem);
            else onInsert(made.html, { inline: true });
          }}
        >
          Insert symbol
        </button>
      </div>
    </>
  );
}
