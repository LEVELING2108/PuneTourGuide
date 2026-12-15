import { useId } from 'react';
import { niceMax, num } from '../lib/format';
import { useWidth } from '../lib/hooks';

/** Hand-drawn SVG charts in the kit's style, drawn at their real width so text never stretches. */

export function Sparkline({ values, color }: { values: (number | null)[]; color: string }) {
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] !== null);
  const max = Math.max(1, ...pts.map((p) => p[1]));
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * 120;
  const y = (v: number) => 32 - (v / max) * 28;
  return (
    <svg viewBox="0 0 120 36" width="120" height="36" aria-hidden="true">
      <polyline points={pts.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export type Series = { name: string; color: string; values: (number | null)[]; area?: boolean };

const PAD = { left: 48, right: 8, top: 8, bottom: 28 };

function Axes({ w, h, max, labels, every }: { w: number; h: number; max: number; labels: string[]; every: number }) {
  const inner = h - PAD.top - PAD.bottom;
  const step = labels.length > 1 ? (w - PAD.left - PAD.right) / (labels.length - 1) : 0;
  return (
    <>
      {[0, 1, 2, 3, 4].map((t) => {
        const y = PAD.top + inner - (t / 4) * inner;
        return (
          <g key={t}>
            <line x1={PAD.left} x2={w - PAD.right} y1={y} y2={y} className="gl" />
            <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="axis">
              {num(Math.round((max * t) / 4))}
            </text>
          </g>
        );
      })}
      {labels.map((l, i) =>
        i % every === 0 ? (
          <text key={i} x={PAD.left + i * step} y={h - 6} textAnchor="middle" className="axis">
            {l}
          </text>
        ) : null
      )}
    </>
  );
}

/** Lines over days or hours. A gap (null) breaks the line: no made-up values for days not counted. */
export function LineChart({ series, labels, height = 300, label }: { series: Series[]; labels: string[]; height?: number; label: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const gid = useId().replace(/:/g, '');
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null))));
  const inner = height - PAD.top - PAD.bottom;
  const step = labels.length > 1 ? (w - PAD.left - PAD.right) / (labels.length - 1) : 0;
  const x = (i: number) => PAD.left + i * step;
  const y = (v: number) => PAD.top + inner - (v / max) * inner;
  const every = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor(w / 90))));

  // Runs of consecutive known values, drawn as separate lines
  const runs = (values: (number | null)[]) => {
    const out: [number, number][][] = [];
    let cur: [number, number][] = [];
    values.forEach((v, i) => {
      if (v === null) {
        if (cur.length) out.push(cur);
        cur = [];
      } else cur.push([x(i), y(v)]);
    });
    if (cur.length) out.push(cur);
    return out;
  };

  return (
    <div ref={ref} className="chart">
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${height}`} width={w} height={height} role="img" aria-label={label}>
          <Axes w={w} h={height} max={max} labels={labels} every={every} />
          {series.map((s, si) => (
            <g key={s.name}>
              {s.area && (
                <defs>
                  <linearGradient id={`${gid}-${si}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor={s.color} stopOpacity=".24" />
                    <stop offset="1" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                </defs>
              )}
              {runs(s.values).map((run, ri) => (
                <g key={ri}>
                  {s.area && run.length > 1 && (
                    <polygon
                      points={[`${run[0][0]},${y(0)}`, ...run.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`), `${run[run.length - 1][0]},${y(0)}`].join(' ')}
                      fill={`url(#${gid}-${si})`}
                    />
                  )}
                  {run.length === 1 ? (
                    <circle cx={run[0][0]} cy={run[0][1]} r="3" fill={s.color} />
                  ) : (
                    <polyline points={run.map(([px, py]) => `${px.toFixed(1)},${py.toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                  )}
                </g>
              ))}
            </g>
          ))}
          {series.map((s) => {
            const lastIdx = s.values.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0).pop();
            return lastIdx === undefined ? null : <circle key={s.name} cx={x(lastIdx)} cy={y(s.values[lastIdx] as number)} r="4" fill={s.color} stroke="var(--panel)" strokeWidth="2" />;
          })}
        </svg>
      )}
    </div>
  );
}

/** Grouped bars per day (e.g. SOS alerts and live shares). */
export function BarChart({ series, labels, height = 260, label }: { series: Series[]; labels: string[]; height?: number; label: string }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null))));
  const inner = height - PAD.top - PAD.bottom;
  const slot = labels.length ? (w - PAD.left - PAD.right) / labels.length : 0;
  const bar = Math.max(2, Math.min(14, (slot * 0.7) / series.length));
  const every = Math.max(1, Math.ceil(labels.length / Math.max(2, Math.floor(w / 90))));
  return (
    <div ref={ref} className="chart">
      {w > 0 && (
        <svg viewBox={`0 0 ${w} ${height}`} width={w} height={height} role="img" aria-label={label}>
          {[0, 1, 2, 3, 4].map((t) => {
            const y = PAD.top + inner - (t / 4) * inner;
            return (
              <g key={t}>
                <line x1={PAD.left} x2={w - PAD.right} y1={y} y2={y} className="gl" />
                <text x={PAD.left - 8} y={y + 4} textAnchor="end" className="axis">
                  {num(Math.round((max * t) / 4))}
                </text>
              </g>
            );
          })}
          {labels.map((l, i) => {
            const cx = PAD.left + slot * i + slot / 2;
            return (
              <g key={i}>
                {series.map((s, si) => {
                  const v = s.values[i];
                  if (v === null || v === undefined || v === 0) return null;
                  const hgt = (v / max) * inner;
                  const bx = cx - (bar * series.length) / 2 + si * bar;
                  return (
                    <rect key={s.name} x={bx} y={PAD.top + inner - hgt} width={bar - 1} height={hgt} rx="2" fill={s.color}>
                      <title>{`${l}: ${num(v)} ${s.name.toLowerCase()}`}</title>
                    </rect>
                  );
                })}
                {i % every === 0 && (
                  <text x={cx} y={height - 6} textAnchor="middle" className="axis">
                    {l}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

export function Legend({ series }: { series: Pick<Series, 'name' | 'color'>[] }) {
  return (
    <span className="legend">
      {series.map((s) => (
        <span key={s.name}>
          <i style={{ background: s.color }} />
          {s.name}
        </span>
      ))}
    </span>
  );
}

/** One horizontal meter per row (top places, languages, Google budget). */
export function Bars({ rows, color = 'var(--blue)', max }: { rows: { label: string; value: number }[]; color?: string; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.label}>
          <span>{r.label}</span>
          <span className="meter">
            <i style={{ width: `${Math.min(100, (r.value / top) * 100)}%`, background: color }} />
          </span>
          <b className="num">{num(r.value)}</b>
        </li>
      ))}
    </ul>
  );
}
