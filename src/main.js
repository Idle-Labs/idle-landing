// Story timeline: fill the line, mark events as they pass, keep the sticky year in sync,
// and shift the page from Idle navy to Pareto ink as the story reaches Pareto.

const timeline = document.querySelector('.timeline');
const events = [...document.querySelectorAll('.event')];
const yearEl = document.querySelector('[data-year-display]');
const pareto = document.querySelector('.event--pareto');
const handoff = document.querySelector('.handoff');
const recover = document.querySelector('#recover');
const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v) => Math.min(1, Math.max(0, v));

function setYear(year, final) {
  if (!yearEl || yearEl.textContent === year) return;
  yearEl.textContent = year;
  yearEl.classList.toggle('is-final', final);
}

function update() {
  if (!timeline) return;
  const vh = window.innerHeight;
  const focus = vh * 0.55; // the reading line

  const t = timeline.getBoundingClientRect();
  timeline.style.setProperty('--fill', clamp((focus - t.top) / t.height).toFixed(4));

  let current = events[0];
  for (const ev of events) {
    const top = ev.getBoundingClientRect().top;
    const seen = top < focus;
    ev.classList.toggle('is-seen', seen || reduced);
    if (seen) current = ev;
  }
  if (current) setYear(current.dataset.year, current === pareto);

  // Colour handoff: starts when the Pareto event reaches the reading line,
  // completes when the Pareto call to action is in view.
  if (pareto && handoff) {
    const start = pareto.getBoundingClientRect().top - focus;
    const end = handoff.getBoundingClientRect().top - vh * 0.6;
    let p = start >= 0 ? 0 : clamp(-start / Math.max(1, -start + end));
    // ...and hands back to Idle navy for the sections that follow the story.
    if (recover) {
      const r = recover.getBoundingClientRect().top;
      p *= clamp((r - vh * 0.35) / (vh * 0.5));
    }
    root.style.setProperty('--p', p.toFixed(3));
  }
}

let queued = false;
function onScroll() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    update();
  });
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
update();

// Hero donut: re-split the pool across lending markets every few seconds,
// while the blended APY in the centre drifts upward within a range.
const donut = document.querySelector('.donut');
if (donut) {
  const segs = [...donut.querySelectorAll('.donut__seg')];
  const pcts = [...donut.querySelectorAll('.donut__legend b')];
  const apyEl = donut.querySelector('[data-apy]');
  const C = 2 * Math.PI * 80;
  const GAP = 1.2; // % of the ring left empty between segments
  const splits = [
    [45, 25, 20, 10],
    [22, 38, 25, 15],
    [30, 15, 40, 15],
    [16, 30, 20, 34],
    [36, 28, 12, 24],
  ];
  const APY_MIN = 3.8;
  const APY_MAX = 9.4;
  let alloc = splits[0].slice();
  let apy = 4.2;
  let step = 0;

  const draw = (a) => {
    let offset = 0;
    segs.forEach((s, i) => {
      const len = Math.max(0, a[i] - GAP);
      s.setAttribute('stroke-dasharray', `${(len / 100) * C} ${C}`);
      s.setAttribute('stroke-dashoffset', `${-(offset / 100) * C}`);
      offset += a[i];
    });
    pcts.forEach((p, i) => (p.textContent = `${Math.round(a[i])}%`));
  };
  const showApy = (v) => (apyEl.textContent = `${v.toFixed(2)}%`);
  draw(alloc);
  showApy(apy);

  // Mostly up, sometimes a small dip; eases back down near the top of the range.
  const nextApy = (v) => {
    let d = Math.random() < 0.72 ? 0.25 + Math.random() * 0.75 : -(0.15 + Math.random() * 0.5);
    if (v + d > APY_MAX) d = -(0.6 + Math.random() * 0.9);
    return Math.min(APY_MAX, Math.max(APY_MIN, v + d));
  };

  const animate = (fromA, toA, fromY, toY, ms = 1400) => {
    const t0 = performance.now();
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      draw(fromA.map((f, i) => f + (toA[i] - f) * e));
      showApy(fromY + (toY - fromY) * e);
      if (k < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  if (!reduced) {
    setInterval(() => {
      if (document.hidden) return;
      step = (step + 1) % splits.length;
      const toA = splits[step];
      const toY = nextApy(apy);
      animate(alloc, toA, apy, toY);
      alloc = toA.slice();
      apy = toY;
    }, 3200);
  }
}
