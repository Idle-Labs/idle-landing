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
