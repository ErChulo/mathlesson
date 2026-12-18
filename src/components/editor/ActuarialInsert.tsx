// The Insert bar's forms for the author's IAN components (ADR-0039): pick a symbol and fill its fields,
// or pick a macro. What will be written is drawn beside the form by the library itself.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ACTUARIAL_SYMBOLS, actuarialHtml, findSymbol, macroHtml, spokenLabel, type ActuarialValues } from '../../editor/actuarial';
import { ACTUARIAL_MACROS } from '../../editor/actuarialMacros';
import { loadActuarial } from '../../renderers/actuarial/load';

export type InsertOptions = { inline?: boolean };
type Props = { onInsert: (html: string, options?: InsertOptions) => void };

function Preview({ html }: { html: string }) {
  const host = useRef<HTMLSpanElement | null>(null);
  useLayoutEffect(() => {
    // Parsed apart from the page, then moved in: the markup comes from the generator, which escapes it.
    const element = new DOMParser().parseFromString(`<body>${html}`, 'text/html').body.firstElementChild;
    host.current?.replaceChildren(...(element ? [document.importNode(element, true)] : []));
    void loadActuarial().catch(() => undefined);
  }, [html]);
  return (
    <p className="ian-preview" role="group" aria-label="Preview">
      <span ref={host} />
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

export function ActuarialSymbolForm({ onInsert }: Props) {
  const [tag, setTag] = useState(ACTUARIAL_SYMBOLS[0].tag);
  const symbol = findSymbol(tag)!;
  const [values, setValues] = useState<ActuarialValues>(symbol.sample);
  const set = (name: string, value: string | boolean) => setValues({ ...values, [name]: value });
  const html = attempt(() => actuarialHtml(tag, values)).html;

  return (
    <>
      <label>
        Symbol
        <select
          className="answer-input"
          value={tag}
          onChange={(event) => {
            setTag(event.target.value);
            setValues(findSymbol(event.target.value)!.sample);
          }}
        >
          {ACTUARIAL_SYMBOLS.map((one) => (
            <option key={one.tag} value={one.tag}>
              {one.label}
            </option>
          ))}
        </select>
      </label>
      {symbol.fields.map((field) =>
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
      <label>
        Spoken description (optional)
        <input className="answer-input" placeholder={spokenLabel(tag, values)} value={String(values.label ?? '')} onChange={(event) => set('label', event.target.value)} />
      </label>
      <Preview html={html} />
      <div className="tool-actions">
        <button data-tip="insert-symbol" type="button" onClick={() => onInsert(html, { inline: true })}>
          Insert symbol
        </button>
      </div>
    </>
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
