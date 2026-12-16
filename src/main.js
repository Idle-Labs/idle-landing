// Idle legacy site.
// Scroll work is kept cheap: styles that cascade (--p) only change when their value
// changes by a visible step, and the timeline line is clipped on its own element.

const timeline = document.querySelector('.timeline');
const fill = document.querySelector('.timeline__fill');
const events = [...document.querySelectorAll('.event')];
const yearEl = document.querySelector('[data-year-display]');
const pareto = document.querySelector('.event--pareto');
const handoff = document.querySelector('.handoff');
const recover = document.querySelector('#recover');
const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

const clamp = (v) => Math.min(1, Math.max(0, v));

/* Sticky year: digits roll up (forward) or down (backward) when the year changes */
let shownYear = '';
function renderYear(year) {
  yearEl.textContent = '';
  for (const ch of year) {
    const d = document.createElement('span');
    d.className = 'd';
    const inner = document.createElement('span');
    inner.textContent = ch;
    d.append(inner);
    yearEl.append(d);
  }
  shownYear = year;
}
const pipesMQ = window.matchMedia('(min-width: 1100px) and (min-height: 640px)');
const pipes = document.querySelector('.story__pipes');
const story = document.querySelector('#story');

function setYear(year, final) {
  if (!yearEl) return;
  yearEl.classList.toggle('is-final', final);
  if (year === shownYear) return;
  if (pipesMQ.matches && shownYear && !reduced) {
    // Pipes layout: the new year slides out of the right pipe, the old one moves on.
    yearEl.getAnimations().forEach((a) => a.cancel());
    const dir = Number(year) > Number(shownYear) ? 1 : -1;
    shownYear = year;
    const out = yearEl.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${dir * 24}%)`, opacity: 0 }], { duration: 180, easing: 'ease-in', fill: 'forwards' });
    out.finished.then(() => {
        renderYear(year);
        out.cancel();
        yearEl.animate([{ transform: `translateX(${dir > 0 ? -100 : 24}%)`, opacity: dir > 0 ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: 560, easing: EASE_OUT });
      }, () => {});
    return;
  }
  if (!shownYear || reduced || year.length !== shownYear.length) {
    renderYear(year);
    return;
  }
  const dir = Number(year) > Number(shownYear) ? 1 : -1;
  const slots = [...yearEl.querySelectorAll('.d')];
  [...year].forEach((ch, i) => {
    const slot = slots[i];
    const current = slot.lastElementChild;
    if (current.textContent === ch) return;
    // drop anything still mid-roll so rapid scrolling never stacks digits
    while (slot.children.length > 1) slot.firstElementChild.remove();
    const next = document.createElement('span');
    next.textContent = ch;
    slot.append(next);
    const opts = { duration: 520, easing: EASE_OUT, delay: (year.length - 1 - i) * 40, fill: 'both' };
    current.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${-dir * 100}%)`, opacity: 0 }], opts)
      .finished.then(() => current.remove(), () => {});
    next.animate([{ transform: `translateY(${dir * 100}%)`, opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], opts);
  });
  shownYear = year;
}

let lastP = -1;
let lastFill = -1;
function update() {
  if (!timeline) return;
  const vh = window.innerHeight;
  const focus = vh * 0.55; // the reading line

  const t = timeline.getBoundingClientRect();
  const f = Math.round(clamp((focus - t.top) / t.height) * 1000) / 1000;
  if (fill && f !== lastFill) {
    fill.style.clipPath = `inset(0 0 ${((1 - f) * 100).toFixed(1)}% 0)`;
    lastFill = f;
  }

  let current = events[0];
  for (const ev of events) {
    const seen = reduced || ev.getBoundingClientRect().top < focus;
    if (ev.classList.contains('is-seen') !== seen) ev.classList.toggle('is-seen', seen);
    if (seen) current = ev;
  }
  if (current) setYear(current.dataset.year, current === pareto);

  if (pipes && story && pipesMQ.matches) {
    // Visible while the year is pinned to the pipe: from the story's start until the rail stops sticking.
    const r = story.getBoundingClientRect();
    const rail = yearEl.parentElement.getBoundingClientRect();
    const on = r.top < vh * 0.4 && rail.bottom > vh - 20;
    if (pipes.classList.contains('is-on') !== on) pipes.classList.toggle('is-on', on);
  }

  // Colour handoff: starts when the Pareto event reaches the reading line, completes
  // when the Pareto call to action is in view, then hands back to Idle navy.
  if (pareto && handoff) {
    const start = pareto.getBoundingClientRect().top - focus;
    const end = handoff.getBoundingClientRect().top - vh * 0.6;
    let p = start >= 0 ? 0 : clamp(-start / Math.max(1, -start + end));
    if (recover) p *= clamp((recover.getBoundingClientRect().top - vh * 0.35) / (vh * 0.5));
    p = Math.round(p * 40) / 40; // 40 visible steps; no restyle when nothing changes
    if (p !== lastP) {
      root.style.setProperty('--p', String(p));
      lastP = p;
    }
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

/* Hero donut: re-split the pool every few seconds while the blended APY drifts up in a range.
   Pauses when off screen or in a background tab. */
const donut = document.querySelector('.donut');
if (donut) {
  const segs = [...donut.querySelectorAll('.donut__seg')];
  const pcts = [...donut.querySelectorAll('.donut__legend b')];
  const apyEl = donut.querySelector('[data-apy]');
  const C = 2 * Math.PI * 80;
  const GAP = 1.2;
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
  let visible = true;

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

  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting)).observe(donut);

  if (!reduced) {
    setInterval(() => {
      if (document.hidden || !visible) return;
      step = (step + 1) % splits.length;
      const toA = splits[step];
      const toY = nextApy(apy);
      animate(alloc, toA, apy, toY);
      alloc = toA.slice();
      apy = toY;
    }, 3200);
  }
}

/* Copy buttons */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('.copy');
  if (!btn) return;
  const src = btn.dataset.copyFrom ? document.querySelector(btn.dataset.copyFrom) : null;
  const text = src ? src.textContent.trim() : btn.dataset.copy;
  if (!text || !(await copyText(text))) return;
  btn.classList.add('is-copied');
  btn.setAttribute('aria-label', 'Copied');
  clearTimeout(btn._t);
  btn._t = setTimeout(() => {
    btn.classList.remove('is-copied');
    btn.setAttribute('aria-label', src ? 'Copy amount' : `Copy ${btn.dataset.copy}`);
  }, 1400);
});

/* Token amount -> 18-decimal integer, exact (string maths, no floating point) */
const convIn = document.querySelector('[data-conv-in]');
const convOut = document.querySelector('[data-conv-out]');
const convErr = document.querySelector('[data-conv-err]');
if (convIn && convOut) {
  const toWei = (raw) => {
    const v = raw.trim().replace(/,/g, '.').replace(/_/g, '');
    if (!v) return '';
    const m = /^(\d*)(?:\.(\d{0,18}))?$/.exec(v);
    if (!m || (m[1] === '' && !m[2])) return null;
    const wei = (BigInt(m[1] || '0') * 10n ** 18n + BigInt((m[2] || '').padEnd(18, '0') || '0')).toString();
    return wei;
  };
  convIn.addEventListener('input', () => {
    const wei = toWei(convIn.value);
    convErr.hidden = wei !== null;
    if (wei === null) return;
    convOut.textContent = wei === '' ? '1500000000000000000' : wei;
  });
}

// Safety notice before the legacy app or the docs. Accepted once per browser session.
const guard = document.querySelector('[data-guard-dialog]');
if (guard && guard.showModal) {
  const ack = guard.querySelector('[data-guard-ack]');
  const go = guard.querySelector('[data-guard-go]');
  let target = null;
  ack.addEventListener('change', () => { go.disabled = !ack.checked; });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button !== 0) return;
    if (!(a.hasAttribute('data-guard') || a.hostname === 'app.idle.finance')) return;
    let ok = false;
    try { ok = sessionStorage.getItem('idle-guard') === '1'; } catch {}
    if (ok) return;
    e.preventDefault();
    target = { href: a.href, newTab: e.metaKey || e.ctrlKey || a.target === '_blank' };
    ack.checked = false; go.disabled = true;
    guard.returnValue = '';
    guard.showModal();
  });
  guard.addEventListener('close', () => {
    if (guard.returnValue !== 'go' || !target) return;
    try { sessionStorage.setItem('idle-guard', '1'); } catch {}
    if (target.newTab) window.open(target.href, '_blank', 'noopener');
    else window.location.href = target.href;
    target = null;
  });
  guard.addEventListener('click', (e) => { if (e.target === guard) guard.close('cancel'); });
}

// Footer mascot: hover waves (CSS), click makes it hop and spin.
const bot = document.querySelector('[data-bot]');
if (bot && !reduced) {
  bot.addEventListener('click', () => {
    bot.classList.remove('is-hop');
    void bot.offsetWidth; // restart the animation on repeated clicks
    bot.classList.add('is-hop');
  });
  bot.addEventListener('animationend', (e) => { if (e.animationName === 'bot-hop') bot.classList.remove('is-hop'); });
}
