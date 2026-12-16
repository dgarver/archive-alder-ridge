import { type KeyboardEvent, type PointerEvent, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

/**
 * Small, dependency-free charts. Two validated hues only (both pass the six palette checks
 * against the white surface): ORANGE for demand and the main measure, BLUE for supply or
 * excluded values. Text never wears a series color. Every chart has a table view for
 * screen readers, and hover or keyboard focus shows exact values.
 */
export const ORANGE = '#B4501E';
export const BLUE = '#2F72C8';
/** Single-series supply charts. Not a categorical slot, so it never reads as a category. */
export const SLATE = '#55606B';
const GRID = '#ECE6DE';
const AXIS_TEXT = '#5F5850';

/** Measures before first paint, so a chart never renders wider than its container. */
function useWidth<T extends HTMLElement>(fallback = 300) {
  const ref = useRef<T>(null);
  const [w, setW] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setW(Math.max(220, Math.round(el.getBoundingClientRect().width)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceMax(v: number) {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * exp;
}

const fmt = (n: number) => n.toLocaleString('en-US');

function SrTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="sr-only">
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; kind?: 'line' | 'dash' | 'box' | 'faded' }[] }) {
  return (
    <ul className="legend" aria-hidden="true">
      {items.map((it) => (
        <li key={it.label}>
          <svg width="18" height="10">
            {it.kind === 'line' && <line x1="1" y1="5" x2="17" y2="5" stroke={it.color} strokeWidth="2" strokeLinecap="round" />}
            {it.kind === 'dash' && <line x1="1" y1="5" x2="17" y2="5" stroke={it.color} strokeWidth="2" strokeDasharray="4 3" />}
            {(!it.kind || it.kind === 'box') && <rect x="2" y="0" width="12" height="10" rx="2" fill={it.color} />}
            {it.kind === 'faded' && <rect x="2" y="0" width="12" height="10" rx="2" fill={it.color} opacity="0.4" />}
          </svg>
          {it.label}
        </li>
      ))}
    </ul>
  );
}

/* --------------------------------------------------------------- sparkline */

export function Sparkline({ values, label }: { values: number[]; label: string }) {
  const w = 96;
  const h = 28;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [2 + (i * (w - 6)) / (values.length - 1), h - 4 - ((v - min) / span) * (h - 8)] as const);
  const last = pts[pts.length - 1];
  return (
    <svg className="sparkline" width={w} height={h} role="img" aria-label={label}>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={ORANGE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r="3.5" fill={ORANGE} stroke="#fff" strokeWidth="2" />
    </svg>
  );
}

/* ---------------------------------------------------- weekly trend (x shared) */

interface WeeklyProps {
  title: string;
  unit: string;
  labels: string[];
  actual: number[];
  projected: number[];
  color: string;
  kind: 'line' | 'columns';
  height?: number;
}

/**
 * Weekly values: actual weeks then projected weeks, on one x-axis so two of these
 * stacked (demand above, supply below) line up as small multiples. One y-axis each.
 */
export function WeeklyChart({ title, unit, labels, actual, projected, color, kind, height = 150 }: WeeklyProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const values = [...actual, ...projected];
  const n = values.length;
  const pad = { l: 40, r: 12, t: 12, b: 24 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(...values) * 1.05);
  const band = iw / n;
  const x = (i: number) => pad.l + band * i + band / 2;
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const splitX = pad.l + band * actual.length;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - pad.l) / band);
    setHover(i >= 0 && i < n ? i : null);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n) - 1));
    else return;
    e.preventDefault();
  };

  const linePath = (from: number, to: number) => values.slice(from, to).map((v, k) => `${k ? 'L' : 'M'}${x(from + k)},${y(v)}`).join(' ');
  const barW = Math.min(24, band * 0.6);

  return (
    <figure className="chart" ref={ref}>
      <figcaption className="chart-title">{title}</figcaption>
      <div className="chart-plot">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${title}. Use the arrow keys to read each week.`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          <rect x={splitX} y={pad.t} width={width - pad.r - splitX} height={ih} fill="#F6F1EA" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="axis">{fmt(t)}</text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % 3 === 0 || i === n - 1 ? (
              <text key={l} x={x(i)} y={height - 6} textAnchor="middle" className="axis">{l}</text>
            ) : null,
          )}
          <text x={splitX + 6} y={pad.t + 12} className="axis">Projected</text>
          {kind === 'line' ? (
            <>
              <path d={`${linePath(0, actual.length)} L${x(actual.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={color} opacity="0.1" />
              <path d={linePath(0, actual.length)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              <path d={linePath(actual.length - 1, n)} fill="none" stroke={color} strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />
              <circle cx={x(actual.length - 1)} cy={y(actual[actual.length - 1])} r="4" fill={color} stroke="#fff" strokeWidth="2" />
            </>
          ) : (
            values.map((v, i) => {
              const h = (v / max) * ih;
              const top = y(v);
              const r = Math.min(4, h);
              return (
                <path
                  key={i}
                  d={`M${x(i) - barW / 2},${y(0)} V${top + r} Q${x(i) - barW / 2},${top} ${x(i) - barW / 2 + r},${top} H${x(i) + barW / 2 - r} Q${x(i) + barW / 2},${top} ${x(i) + barW / 2},${top + r} V${y(0)} Z`}
                  fill={color}
                  opacity={i >= actual.length ? 0.4 : hover === i ? 0.85 : 1}
                />
              );
            })
          )}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke={AXIS_TEXT} strokeWidth="1" />}
          <text x={kind === 'line' ? x(actual.length - 1) - 6 : x(actual.length - 1)} y={y(actual[actual.length - 1]) - 9} textAnchor={kind === 'line' ? 'end' : 'middle'} className="axis strong">
            {fmt(actual[actual.length - 1])}
          </text>
        </svg>
        {hover !== null && (
          <div className="tooltip" style={{ left: Math.min(Math.max(x(hover), 70), width - 70) }} role="status">
            <strong>{fmt(values[hover])}</strong> {unit}
            <span>
              Week ending {labels[hover]}
              {hover >= actual.length ? ' · projected' : ''}
            </span>
          </div>
        )}
      </div>
      <SrTable caption={title} head={['Week ending', unit, 'Type']} rows={labels.map((l, i) => [l, values[i], i >= actual.length ? 'Projected' : 'Actual'])} />
    </figure>
  );
}

/* --------------------------------------------------- horizontal bars (rows) */

export interface BarRow {
  label: ReactNode;
  value: number;
  color: string;
  note?: string;
}

export function HBars({ title, rows, unit, max }: { title: string; rows: BarRow[]; unit: string; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value));
  return (
    <figure className="chart hbars">
      <figcaption className="chart-title">{title}</figcaption>
      <div className="hbar-rows" aria-hidden="true">
        {rows.map((r, i) => (
          <div className="hbar-row" key={i} title={`${typeof r.label === 'string' ? r.label : ''}: ${fmt(r.value)} ${unit}`}>
            <span className="hbar-label">
              {r.label}
              {r.note && <span className="muted small"> · {r.note}</span>}
            </span>
            <span className="hbar-track">
              <span className="hbar-fill" style={{ width: `${Math.max(r.value > 0 ? 1.5 : 0, (r.value / top) * 100)}%`, background: r.color }} />
              <span className="hbar-value">{fmt(r.value)}</span>
            </span>
          </div>
        ))}
      </div>
      <SrTable caption={title} head={['Item', unit]} rows={rows.map((r) => [typeof r.label === 'string' ? r.label : '', r.value])} />
    </figure>
  );
}

/* ------------------------------------------------------------ waterfall */

export function AudienceWaterfall({
  start,
  steps,
  eligible,
  startLabel,
}: {
  start: number;
  steps: { label: string; removed: number; remaining: number }[];
  eligible: number;
  startLabel: string;
}) {
  const rows = [
    { label: startLabel, remaining: start, removed: 0, before: start },
    ...steps.map((s, i) => ({ label: s.label, remaining: s.remaining, removed: s.removed, before: i === 0 ? start : steps[i - 1].remaining })),
  ];
  return (
    <figure className="chart waterfall">
      <figcaption className="chart-title">Who we can reach: exclusions applied in order</figcaption>
      <Legend items={[{ label: 'Still reachable', color: ORANGE }, { label: 'Excluded at this step', color: BLUE }]} />
      <div className="hbar-rows" aria-hidden="true">
        {rows.map((r) => (
          <div className="hbar-row" key={r.label}>
            <span className="hbar-label">{r.removed ? `− ${r.label.toLowerCase()}` : r.label}</span>
            <span className="hbar-track">
              <span className="wf-stack" style={{ width: `${(r.before / start) * 100}%` }}>
                <span className="hbar-fill" style={{ flex: r.remaining, background: ORANGE }} />
                {r.removed > 0 && <span className="hbar-fill" style={{ flex: r.removed, background: BLUE, minWidth: 3 }} />}
              </span>
              <span className="hbar-value">{r.removed ? `−${fmt(r.removed)}` : fmt(r.remaining)}</span>
            </span>
          </div>
        ))}
        <div className="hbar-row total">
          <span className="hbar-label">Eligible owners</span>
          <span className="hbar-track">
            <span className="hbar-fill" style={{ width: `${(eligible / start) * 100}%`, background: ORANGE }} />
            <span className="hbar-value">{fmt(eligible)}</span>
          </span>
        </div>
      </div>
      <SrTable
        caption="Audience exclusions"
        head={['Step', 'Removed', 'Remaining']}
        rows={[...rows.map((r) => [r.label, r.removed, r.remaining]), ['Eligible owners', '', eligible]]}
      />
    </figure>
  );
}

/** One whole split into parts (tall segmented bar), with its legend. */
export function SplitBar({ parts, label }: { parts: { label: string; value: number; color: string }[]; label: string }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <figure className="chart">
      <figcaption className="chart-title">{label}</figcaption>
      <div className="splitbar" role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${fmt(p.value)}`).join(', ')}`}>
        {parts.map((p) => (
          <span key={p.label} style={{ flex: p.value, background: p.color }} title={`${p.label}: ${fmt(p.value)}`}>
            {fmt(p.value)}
          </span>
        ))}
      </div>
      <Legend items={parts.map((p) => ({ label: `${p.label} (${Math.round((p.value / total) * 100)}%)`, color: p.color }))} />
    </figure>
  );
}

/** Accepted so far, the projected range, and the plan’s forecast on one scale. */
export function ProjectionBar({ soFar, low, high, forecast, max, title }: { soFar: number; low: number; high: number; forecast: number; max: number; title: string }) {
  const top = niceMax(max * 1.1);
  const p = (v: number) => `${(v / top) * 100}%`;
  return (
    <figure className="chart">
      <figcaption className="chart-title">{title}</figcaption>
      <div className="projbar" role="img" aria-label={`${soFar} accepted so far. Projected ${low} to ${high} by day 45. Plan forecast ${forecast}.`}>
        <span className="projbar-range" style={{ left: p(low), width: `calc(${p(high)} - ${p(low)})`, background: ORANGE }} />
        <span className="projbar-fill" style={{ width: p(soFar), background: ORANGE }} />
        <span className="projbar-ref" style={{ left: p(forecast) }} />
      </div>
      <div className="projbar-scale" aria-hidden="true">
        <span>0</span>
        <span>{fmt(top)}</span>
      </div>
      <Legend
        items={[
          { label: `Accepted so far: ${fmt(soFar)}`, color: ORANGE },
          { label: `Projected range: ${fmt(low)}–${fmt(high)}`, color: ORANGE, kind: 'faded' },
          { label: `Plan forecast: ${fmt(forecast)}`, color: AXIS_TEXT, kind: 'dash' },
        ]}
      />
    </figure>
  );
}

/* ------------------------------------------------- stacked weekly columns */

export interface StackSeries {
  label: string;
  color: string;
  actual: number[];
  projected: number[];
}

/** Weekly columns stacked by category, actual then projected (faded), with a legend and hover totals. */
export function StackedWeekly({ title, unit, labels, series, height = 170 }: { title: string; unit: string; labels: string[]; series: StackSeries[]; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const nActual = series[0]?.actual.length ?? 0;
  const n = labels.length;
  const values = (k: number) => series.map((s) => (k < nActual ? s.actual[k] : s.projected[k - nActual]) ?? 0);
  const totals = Array.from({ length: n }, (_, k) => values(k).reduce((a, b) => a + b, 0));
  const pad = { l: 44, r: 12, t: 12, b: 24 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const max = niceMax(Math.max(1, ...totals) * 1.05);
  const band = iw / n;
  const x = (i: number) => pad.l + band * i + band / 2;
  const y = (v: number) => pad.t + ih - (v / max) * ih;
  const barW = Math.min(24, band * 0.62);
  const splitX = pad.l + band * nActual;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - pad.l) / band);
    setHover(i >= 0 && i < n ? i : null);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n) - 1));
    else return;
    e.preventDefault();
  };

  return (
    <figure className="chart" ref={ref}>
      <figcaption className="chart-title">{title}</figcaption>
      {series.length > 1 && <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
      <div className="chart-plot">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${title}. Use the arrow keys to read each week.`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          <rect x={splitX} y={pad.t} width={width - pad.r - splitX} height={ih} fill="#F6F1EA" />
          {[0, max / 2, max].map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="axis">{fmt(t)}</text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % 3 === 0 || i === n - 1 ? (
              <text key={l} x={x(i)} y={height - 6} textAnchor="middle" className="axis">{l}</text>
            ) : null,
          )}
          <text x={splitX + 6} y={pad.t + 12} className="axis">Projected</text>
          {Array.from({ length: n }, (_, i) => {
            let base = 0;
            const vs = values(i);
            const topIndex = vs.reduce((acc, v, k) => (v > 0 ? k : acc), -1);
            return (
              <g key={i} opacity={i >= nActual ? 0.45 : hover === i ? 0.85 : 1}>
                {vs.map((v, k) => {
                  if (v <= 0) return null;
                  const y0 = y(base);
                  base += v;
                  const y1 = y(base);
                  const h = y0 - y1;
                  const r = k === topIndex ? Math.min(4, h) : 0;
                  const l = x(i) - barW / 2;
                  const rr = l + barW;
                  return (
                    <path
                      key={k}
                      d={`M${l},${y0} V${y1 + r} Q${l},${y1} ${l + r},${y1} H${rr - r} Q${rr},${y1} ${rr},${y1 + r} V${y0} Z`}
                      fill={series[k].color}
                      stroke="#fff"
                      strokeWidth={series.length > 1 ? 1 : 0}
                    />
                  );
                })}
              </g>
            );
          })}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke={AXIS_TEXT} strokeWidth="1" />}
          <text x={x(nActual - 1)} y={y(totals[nActual - 1]) - 8} textAnchor="middle" className="axis strong">
            {fmt(totals[nActual - 1])}
          </text>
        </svg>
        {hover !== null && (
          <div className="tooltip" style={{ left: Math.min(Math.max(x(hover), 90), width - 90) }} role="status">
            <strong>{fmt(totals[hover])}</strong> {unit}
            <span>
              Week ending {labels[hover]}
              {hover >= nActual ? ' · projected' : ''}
            </span>
            {series.length > 1 &&
              series.map((s, k) => (
                <span key={s.label} className="tt-row">
                  <i style={{ background: s.color }} /> {s.label}: {fmt(values(hover)[k])}
                </span>
              ))}
          </div>
        )}
      </div>
      <SrTable
        caption={title}
        head={['Week ending', ...series.map((s) => s.label), 'Total', 'Type']}
        rows={labels.map((l, i) => [l, ...values(i), totals[i], i >= nActual ? 'Projected' : 'Actual'])}
      />
    </figure>
  );
}

/* ---------------------------------------------- cumulative benefit by rank */

/** Running total of net benefit as items are added in ranked order, with the cut line marked. */
export function CumulativeBenefit({ values, names, cut, title }: { values: number[]; names: string[]; cut: number; title: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const height = 132;
  const pad = { l: 46, r: 10, t: 14, b: 22 };
  const iw = width - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const n = values.length;
  const max = niceMax(Math.max(...values) * 1.08);
  const x = (i: number) => pad.l + (iw * i) / Math.max(1, n - 1);
  const y = (v: number) => pad.t + ih - (Math.max(0, v) / max) * ih;
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const cutX = x(cut - 1);
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left - pad.l) / iw) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === 'ArrowRight') setHover((h) => Math.min(n - 1, (h ?? -1) + 1));
    else if (e.key === 'ArrowLeft') setHover((h) => Math.max(0, (h ?? n) - 1));
    else return;
    e.preventDefault();
  };
  const money = (v: number) => (v < 0 ? '−' : '') + '$' + Math.abs(Math.round(v)).toLocaleString('en-US');
  return (
    <figure className="chart cumulative" ref={ref}>
      <figcaption className="chart-title">{title}</figcaption>
      <div className="chart-plot">
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`${title}. Use the arrow keys to read each item.`}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          {[0, max / 2, max].map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
              <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" className="axis">{money(t)}</text>
            </g>
          ))}
          <rect x={cutX} y={pad.t} width={width - pad.r - cutX} height={ih} fill="#F6F1EA" />
          <path d={`${path} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill={ORANGE} opacity="0.08" />
          <path d={path} fill="none" stroke={ORANGE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <line x1={cutX} x2={cutX} y1={pad.t} y2={pad.t + ih} stroke={AXIS_TEXT} strokeWidth="1" strokeDasharray="4 3" />
          <circle cx={cutX} cy={y(values[cut - 1])} r="4" fill={ORANGE} stroke="#fff" strokeWidth="2" />
          <text x={cutX - 6} y={y(values[cut - 1]) - 8} textAnchor="end" className="axis strong">
            {money(values[cut - 1])}
          </text>
          <text x={cutX + 6} y={pad.t + 12} className="axis">Below the line</text>
          <text x={pad.l} y={height - 6} className="axis">Item 1</text>
          <text x={width - pad.r} y={height - 6} textAnchor="end" className="axis">{n}</text>
          {hover !== null && (
            <>
              <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} stroke={AXIS_TEXT} strokeWidth="1" />
              <circle cx={x(hover)} cy={y(values[hover])} r="4" fill={ORANGE} stroke="#fff" strokeWidth="2" />
            </>
          )}
        </svg>
        {hover !== null && (
          <div className="tooltip" style={{ left: Math.min(Math.max(x(hover), 90), width - 90) }} role="status">
            <strong>{money(values[hover])}</strong> with the top {hover + 1}
            <span>Adds {names[hover]}</span>
          </div>
        )}
      </div>
      <SrTable caption={title} head={['Rank', 'Item added', 'Cumulative net benefit']} rows={values.map((v, i) => [i + 1, names[i], Math.round(v)])} />
    </figure>
  );
}
