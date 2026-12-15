import { useEffect, useRef, useState } from 'react';
import { analyse, MODES, ranked, tier, type Mode, type Recorder } from './uxStats';

const TABS = [
  ['frequency', 'Frequency'],
  ['transitions', 'Transitions'],
  ['markov', 'Markov matrix'],
  ['insights', 'Insights'],
  ['events', 'Recent events'],
  ['sessions', 'Sessions'],
] as const;
type Tab = (typeof TABS)[number][0];

export function Dashboard({ recorder, onClose }: { recorder: Recorder; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('frequency');
  const [, setChanges] = useState(0);
  const [copied, setCopied] = useState('');
  const close = useRef<HTMLButtonElement | null>(null);
  const data = recorder.data();
  const refresh = () => setChanges((n) => n + 1);

  useEffect(() => close.current?.focus(), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(recorder.data(), null, 2));
      setCopied('Copied.');
    } catch {
      setCopied('Clipboard unavailable.');
    }
  }

  const list = ranked(data.counts);
  const max = list[0]?.[1] ?? 0;
  const mk = analyse(data.counts, data.seq);
  const groups = (title: string, lines: string[]) => (
    <div>
      <h3>{title}</h3>
      {lines.length ? lines.map((line) => <p key={line}>{line}</p>) : <p>None yet.</p>}
    </div>
  );

  return (
    <div className="ux-overlay">
      <div
        className="ux-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="UX Stats"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <div className="tool-actions">
          <strong>UX Stats</strong>
          <span>{`Events: ${data.events.length} · Sessions: ${data.sessions.length} · This session: ${data.currentSession.events} · Kept in this browser only`}</span>
          <label>
            Mode
            <select
              className="answer-input"
              value={data.uxMode}
              onChange={(event) => {
                recorder.setMode(event.target.value as Mode);
                refresh();
              }}
            >
              {Object.entries(MODES).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button data-tip="ux-close" ref={close} type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="tool-actions" role="group" aria-label="Views">
          {TABS.map(([id, label]) => (
            <button data-tip="ux-tab" key={id} type="button" className="toggle" aria-pressed={tab === id} onClick={() => setTab(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="ux-body" tabIndex={0} role="region" aria-label="Statistics">
          {tab === 'frequency' ? (
            <table>
              <tbody>
                {list.map(([id, n]) => (
                  <tr key={id}>
                    <td>{id}</td>
                    <td>
                      <progress max={max} value={n} aria-label={`${id}: ${n}`} />
                    </td>
                    <td>{n}</td>
                    <td>{tier(n, max)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {tab === 'transitions' ? (
            <ol>
              {ranked(data.seq)
                .slice(0, 120)
                .map(([pair, n]) => (
                  <li key={pair}>{`${pair}: ${n}`}</li>
                ))}
            </ol>
          ) : null}
          {tab === 'markov' ? (
            <table>
              <thead>
                <tr>
                  <th>From \ to</th>
                  {mk.nodes.map((id) => (
                    <th key={id}>{id}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mk.nodes.map((from) => (
                  <tr key={from}>
                    <th>{from}</th>
                    {mk.nodes.map((to) => (
                      <td key={to}>{mk.probability[from][to] ? `${Math.round(mk.probability[from][to] * 100)}%` : ''}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
          {tab === 'insights' ? (
            <>
              {groups('Strong couplings', mk.strong.slice(0, 10).map(([a, b, p]) => `${a} → ${b}: ${Math.round(p * 100)}%`))}
              {groups('Behavioral clusters', mk.clusters.map((group) => group.join(' · ')))}
              {groups('Dead ends', mk.deadEnds)}
              {groups('Bottlenecks', mk.bottlenecks)}
              {groups('Rarely reached', mk.orphans)}
            </>
          ) : null}
          {tab === 'events' ? (
            <ol>
              {data.events
                .slice(-150)
                .reverse()
                .map((event, i) => (
                  <li key={i}>{`${event.t.slice(11, 19)} · ${event.type} · ${event.id}${event.value ? ` (${event.value})` : ''} · ${event.uxMode}`}</li>
                ))}
            </ol>
          ) : null}
          {tab === 'sessions' ? (
            data.sessions.length ? (
              <ol>
                {data.sessions
                  .slice(-60)
                  .reverse()
                  .map((one, i) => (
                    <li key={i}>{`${one.start.replace('T', ' ').slice(0, 16)} · ${one.duration_s}s · ${one.events} events · ${one.last_panel ?? '—'}`}</li>
                  ))}
              </ol>
            ) : (
              <p>No completed sessions yet.</p>
            )
          ) : null}
        </div>
        <div className="tool-actions">
          <span>Shift+T opens and closes this.</span>
          <span role="status">{copied}</span>
          <button
            data-tip="ux-clear"
            type="button"
            onClick={() => {
              if (!window.confirm('Clear all local UX stats data?')) return;
              recorder.clear();
              onClose();
            }}
          >
            Clear all data
          </button>
          <button data-tip="ux-copy" type="button" onClick={() => void copy()}>
            Copy JSON
          </button>
        </div>
      </div>
    </div>
  );
}
