import { useEffect, useState } from "react";
import { t, useLang } from "../lib/i18n.js";

const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };

/** Animated data structure: a few frames (push, pop, insert…) played one after another. */
export default function Viz({ viz }) {
  useLang();
  const frames = viz?.frames ?? [];
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(!reduced());
  useEffect(() => { setI(0); setPlaying(!reduced()); }, [viz]);
  useEffect(() => {
    if (!playing || frames.length < 2) return;
    if (i >= frames.length - 1) { setPlaying(false); return; }
    const id = setTimeout(() => setI((x) => x + 1), 1400);
    return () => clearTimeout(id);
  }, [playing, i, frames.length]);
  if (!frames.length) return null;
  const f = frames[Math.min(i, frames.length - 1)];

  return (
    <figure className="viz" aria-label={t("viz.label")}>
      <div className="viz-stage" dir="ltr" key={i}>
        {viz.type === "stack" && <Stack f={f} />}
        {viz.type === "queue" && <Row f={f} ends={["front", "rear"]} />}
        {viz.type === "array" && <Row f={f} index />}
        {viz.type === "linked_list" && <List f={f} />}
        {viz.type === "tree" && <Tree f={f} />}
      </div>
      <figcaption>
        <span className="viz-op" dir="ltr" aria-live="polite">{f.label}</span>
        <span className="viz-count">{i + 1} / {frames.length}</span>
        <span className="viz-ctl">
          <button type="button" className="ghost small" onClick={() => { setPlaying(false); setI(Math.max(0, i - 1)); }} disabled={i === 0} aria-label={t("viz.prev")}>‹</button>
          <button type="button" className="ghost small" onClick={() => { if (i >= frames.length - 1) setI(0); setPlaying(!playing); }}>
            {playing ? t("viz.pause") : i >= frames.length - 1 ? t("viz.replay") : t("viz.play")}</button>
          <button type="button" className="ghost small" onClick={() => { setPlaying(false); setI(Math.min(frames.length - 1, i + 1)); }} disabled={i >= frames.length - 1} aria-label={t("viz.next")}>›</button>
        </span>
      </figcaption>
    </figure>
  );
}

const cell = (x, k, f) => <span key={k} className={`viz-cell ${f.focus === k ? "focus" : ""} ${x === null ? "empty" : ""}`}>{x ?? "∅"}</span>;

function Stack({ f }) {
  return (
    <div className="viz-stack">
      {f.items.length ? f.items.map((x, k) => (
        <div key={k} className="viz-stack-row">{cell(x, k, f)}{k === 0 && <span className="viz-tag">top</span>}</div>
      )) : <span className="viz-empty">empty</span>}
      <div className="viz-base" />
    </div>
  );
}

function Row({ f, ends, index }) {
  if (!f.items.length) return <span className="viz-empty">empty</span>;
  return (
    <div className="viz-row">
      {f.items.map((x, k) => (
        <div key={k} className="viz-col">
          {cell(x, k, f)}
          {index && <span className="viz-idx">{k}</span>}
          {ends && k === 0 && <span className="viz-tag">{ends[0]}</span>}
          {ends && k === f.items.length - 1 && k !== 0 && <span className="viz-tag">{ends[1]}</span>}
        </div>
      ))}
    </div>
  );
}

function List({ f }) {
  return (
    <div className="viz-row">
      <span className="viz-tag">head</span>
      {f.items.map((x, k) => <span key={k} className="viz-node">{cell(x, k, f)}<span className="viz-arrow" aria-hidden="true">→</span></span>)}
      <span className="viz-null">null</span>
    </div>
  );
}

function Tree({ f }) {
  const items = f.items;
  const depth = Math.max(1, Math.ceil(Math.log2(items.length + 1)));
  const W = 320, H = depth * 64, pos = [];
  items.forEach((_, k) => {
    const level = Math.floor(Math.log2(k + 1)), first = 2 ** level - 1, n = 2 ** level;
    pos[k] = { x: ((k - first + 0.5) / n) * W, y: level * 64 + 26 };
  });
  return (
    <svg className="viz-tree" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={items.filter((x) => x !== null).join(", ")}>
      {items.map((x, k) => (k > 0 && x !== null && items[Math.floor((k - 1) / 2)] !== null
        ? <line key={`l${k}`} x1={pos[Math.floor((k - 1) / 2)].x} y1={pos[Math.floor((k - 1) / 2)].y} x2={pos[k].x} y2={pos[k].y} /> : null))}
      {items.map((x, k) => (x === null ? null : (
        <g key={k} className={f.focus === k ? "focus" : ""} transform={`translate(${pos[k].x} ${pos[k].y})`}>
          <circle r="17" /><text textAnchor="middle" dy="5">{x}</text>
        </g>
      )))}
    </svg>
  );
}
