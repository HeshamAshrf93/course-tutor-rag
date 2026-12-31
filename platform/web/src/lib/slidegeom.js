// Selecting on the slide: from a rectangle or a tap to the words there. No dependencies.
/** The words inside the rectangle, line by line. A line cut in the middle is widened to whole words. */
export function textIn(items, r) {
  const hit = [];
  for (const i of items) {
    const overlapY = Math.min(i.y + i.h, r.y + r.h) - Math.max(i.y, r.y);
    const x0 = Math.max(i.x, r.x), x1 = Math.min(i.x + i.w, r.x + r.w);
    if (overlapY < i.h * 0.4 || x1 <= x0) continue;
    let s = i.str;
    if (!i.rtl && i.w > 0) {
      let a = Math.round(((x0 - i.x) / i.w) * s.length), b = Math.round(((x1 - i.x) / i.w) * s.length);
      while (a > 0 && /\S/.test(s[a - 1])) a--;
      while (b < s.length && /\S/.test(s[b])) b++;
      s = s.slice(a, b);
    }
    if (s.trim()) hit.push({ ...i, s: s.trim() });
  }
  let out = "", last = null;
  for (const i of hit) { out += (last === null ? "" : Math.abs(i.y - last) > i.h * 0.6 ? "\n" : " ") + i.s; last = i.y; }
  return out.trim();
}

/** The line under a tap, with the lines right above and below it that belong to the same paragraph. */
export function lineAt(items, x, y) {
  const on = items.find((i) => x >= i.x - 0.01 && x <= i.x + i.w + 0.01 && y >= i.y && y <= i.y + i.h);
  if (!on) return null;
  const box = { x0: on.x, y0: on.y, x1: on.x + on.w, y1: on.y + on.h };
  for (let grew = true; grew;) {
    grew = false;
    for (const i of items) {
      if (i.y >= box.y0 - 1e-6 && i.y + i.h <= box.y1 + 1e-6 && i.x >= box.x0 - 1e-6 && i.x + i.w <= box.x1 + 1e-6) continue;
      const near = i.y < box.y1 + on.h * 0.35 && i.y + i.h > box.y0 - on.h * 0.35 && i.x < box.x1 + on.h && i.x + i.w > box.x0 - on.h;
      if (!near || Math.abs(i.h - on.h) > on.h * 0.15) continue;   // another font size: a title, not the same paragraph
      box.x0 = Math.min(box.x0, i.x); box.y0 = Math.min(box.y0, i.y); box.x1 = Math.max(box.x1, i.x + i.w); box.y1 = Math.max(box.y1, i.y + i.h); grew = true;
    }
  }
  return { x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 };
}
