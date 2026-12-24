/* Scroll position, expressed as time through the film. Each .chapter element
   owns one unit: 0-0.8 while its text is pinned, 0.8-1 while it scrolls away. */
export const journey = {
  t: 0, target: 0, velocity: 0, covered: false,
  pointer: { x: 0, y: 0 }, drag: { x: 0, y: 0 },
  labels: {}, words: {}, room: null, floor: null, silk: null,
};
const PIN = 0.8;
let chapters = [];
export function measure() {
  const y = window.scrollY;
  chapters = [...document.querySelectorAll(".chapter")].map((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top + y, height: r.height };
  });
  readScroll();
}
export function readScroll() {
  if (!chapters.length) return;
  const y = window.scrollY, vh = window.innerHeight;
  let i = chapters.length - 1;
  while (i > 0 && y < chapters[i].top) i--;
  const { top, height } = chapters[i];
  const hold = Math.max(1, height - vh), rel = Math.max(0, y - top);
  journey.target = i + (rel <= hold ? (rel / hold) * PIN : PIN + Math.min(1, (rel - hold) / vh) * (1 - PIN));
  journey.covered = y > top + height + vh * 0.05;
}

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const ramp = (t, a, b) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };

/* Monotone cubic through [time, value] keys: no overshoot, no stop-and-go. */
export function track(keys) {
  const n = keys.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  const tan = keys.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const a = slope[i - 1], b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (t) => {
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * tan[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * tan[i + 1];
  };
}
