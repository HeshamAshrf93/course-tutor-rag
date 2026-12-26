/* Small dependency-free SVG charts in the Mo3ed style. Every chart has an aria-label summary for screen readers. */
import { getLang } from "../lib/i18n.js";

const W = 560, H = 220, PAD = { l: 44, r: 12, t: 12, b: 30 };
const fmtDay = (d) => new Date(d).toLocaleDateString(getLang() === "ar" ? "ar-EG" : "en-GB", { day: "numeric", month: "short" });
const niceMax = (v) => {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
};

/** series: [{ values:number[], color, dashed?, label, area? }], labels: date strings */
export function LineChart({ labels, series, label, yTitle }) {
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const x = (i) => PAD.l + (labels.length < 2 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const y = (v) => PAD.t + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
  const every = Math.max(1, Math.ceil(labels.length / 5));
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} dir="ltr">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="tick">{t.toLocaleString()}</text>
          </g>
        ))}
        {labels.map((d, i) => ((i % every === 0 && labels.length - 1 - i >= every / 2) || i === labels.length - 1) && (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="tick">{fmtDay(d)}</text>
        ))}
        {series.map((s, k) => {
          const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
          return (
            <g key={k}>
              {s.area && <polygon points={`${x(0)},${y(0)} ${pts} ${x(s.values.length - 1)},${y(0)}`} fill={s.color} opacity="0.12" />}
              <polyline points={pts} fill="none" stroke={s.color} strokeWidth="2.5" strokeDasharray={s.dashed ? "6 5" : undefined} strokeLinejoin="round" />
              {!s.dashed && s.values.length <= 40 && s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.6" fill={s.color} />)}
            </g>
          );
        })}
        {yTitle && <text x={12} y={PAD.t + ih / 2} transform={`rotate(-90 12 ${PAD.t + ih / 2})`} textAnchor="middle" className="tick">{yTitle}</text>}
      </svg>
      {series.length > 1 && (
        <figcaption className="legend">
          {series.map((s) => <span key={s.label}><i style={{ background: s.color, opacity: s.dashed ? 0.6 : 1 }} />{s.label}</span>)}
        </figcaption>
      )}
    </figure>
  );
}

/** bars: [{ label, value (0-100 or null) }]; the lowest bar is highlighted with `flag` text */
export function BarChart({ bars, label, flag }) {
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b - 10;
  const vals = bars.map((b) => b.value).filter((v) => v != null);
  const low = vals.length > 1 ? Math.min(...vals) : null;
  const bw = Math.min(64, (iw / Math.max(1, bars.length)) * 0.62);
  const x = (i) => PAD.l + (iw / bars.length) * (i + 0.5);
  const y = (v) => PAD.t + 14 + ih - (v / 100) * ih;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} dir="ltr">
        {[0, 25, 50, 75, 100].map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="tick">{t}%</text>
          </g>
        ))}
        {bars.map((b, i) => {
          const v = b.value ?? 0, isLow = b.value != null && b.value === low;
          return (
            <g key={i}>
              <rect x={x(i) - bw / 2} y={y(v)} width={bw} height={y(0) - y(v)} rx="4" className={isLow ? "bar low" : "bar"} />
              <text x={x(i)} y={y(v) - 5} textAnchor="middle" className="bar-label">{b.value == null ? "—" : `${b.value}%`}</text>
              <text x={x(i)} y={H - 8} textAnchor="middle" className="tick">{b.label}</text>
            </g>
          );
        })}
      </svg>
      {low != null && flag && <figcaption className="legend"><span className="flag">{flag}</span></figcaption>}
    </figure>
  );
}

/** steps: [{ label, value }] — widths shrink with the value */
export function Funnel({ steps, label, onOpen }) {
  const top = Math.max(1, steps[0]?.value || 0);
  return (
    <div className="funnel" role={onOpen ? "group" : "img"} aria-label={label}>
      {steps.map((s, i) => {
        const Tag = onOpen ? "button" : "div";
        return (
          <Tag key={i} {...(onOpen ? { type: "button", "aria-haspopup": "dialog", onClick: () => onOpen(s) } : {})} className={`funnel-step s${i}`} style={{ width: `${Math.max(38, (s.value / top) * 100)}%` }}>
            <span>{s.label}</span><b>{s.value.toLocaleString()}</b>
          </Tag>
        );
      })}
    </div>
  );
}

export function Meter({ value, max, label, text }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="meter-row">
      <div className="meter-head"><span>{label}</span><span className="muted" dir="ltr">{text}</span><b>{pct}%</b></div>
      <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
