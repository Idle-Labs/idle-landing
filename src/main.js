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

// Hero illustration: re-split the pool across lending markets every few seconds.
const rebal = document.querySelector('.rebal');
if (rebal && !reduced) {
  const segs = [...rebal.querySelectorAll('.rebal__bar span')];
  const pcts = [...rebal.querySelectorAll('.rebal__legend b')];
  const splits = [
    [45, 25, 20, 10],
    [20, 40, 25, 15],
    [30, 15, 40, 15],
    [15, 30, 20, 35],
    [35, 30, 10, 25],
  ];
  let step = 0;
  const count = (el, from, to) => {
    const t0 = performance.now();
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 1200);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = `${Math.round(from + (to - from) * e)}%`;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  setInterval(() => {
    if (document.hidden) return;
    const prev = splits[step];
    step = (step + 1) % splits.length;
    const next = splits[step];
    segs.forEach((s, i) => s.style.setProperty('--w', next[i]));
    pcts.forEach((p, i) => count(p, prev[i], next[i]));
    rebal.classList.remove('is-moving');
    void rebal.offsetWidth;
    rebal.classList.add('is-moving');
  }, 3200);
}
