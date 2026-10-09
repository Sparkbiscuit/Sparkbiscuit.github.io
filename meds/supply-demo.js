// Illustrative arithmetic only: no visitor health information is requested or stored.
const demo = document.querySelector('.supply-demo');
if (demo) {
  const PER_DAY = 2;
  const LOW_DAYS = 7;
  const FULL_DAYS = 30;
  const range = demo.querySelector('#supply-count');
  const days = demo.querySelector('#supply-days');
  const forecast = demo.querySelector('#supply-forecast');
  const onHand = demo.querySelector('#supply-on-hand');
  const why = demo.querySelector('#supply-why');
  const status = demo.querySelector('#supply-status');
  const refill = demo.querySelector('#supply-refill');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const max = Number(range.max);
  let wasLow = false;
  let frame = 0;
  let timers = [];
  let announcement = 0;
  // What the "Why this date?" lines start from: the slider sets a count, and
  // Add refill adds to it until the next count, as the app's ledger does.
  let counted = Number(range.value);
  let refilled = 0;

  const tablets = n => `${n} ${n === 1 ? 'tablet' : 'tablets'}`;

  function runOutDate(count) {
    const date = new Date();
    date.setDate(date.getDate() + Math.floor(count / PER_DAY));
    return date;
  }

  // The app's empty-supply wording, so the example never says "around today" over nothing.
  function conclusion(count) {
    return count === 0 ? 'No confirmed supply remains' : `Runs out around ${shortDate.format(runOutDate(count))}`;
  }

  // The same lines, in the same words, as the app's "Why this date?" for a scheduled medication.
  function renderWhy() {
    const total = counted + refilled;
    const today = shortDate.format(new Date());
    const lines = refilled > 0 && counted === 0
      ? [['', `${tablets(total)} after the refill on ${today}`]]
      : [['', `Counted ${tablets(counted)} on ${today}`]];
    if (refilled > 0 && counted > 0) lines.push(['', `+${tablets(refilled)} from 1 refill`]);
    lines.push(['is-total', `= ${tablets(total)} on hand`]);
    lines.push(['', `Uses ${tablets(PER_DAY)} a day`]);
    lines.push([total === 0 ? 'is-end is-warn' : 'is-end', conclusion(total)]);
    why.replaceChildren(...lines.map(([kind, text]) => {
      const item = document.createElement('li');
      if (kind) item.className = kind;
      item.textContent = text;
      return item;
    }));
  }

  function render(count) {
    const left = Math.floor(count / PER_DAY);
    const low = left <= LOW_DAYS;
    days.textContent = left;
    forecast.textContent = count === 0
      ? conclusion(0)
      : low ? `Act soon · around ${shortDate.format(runOutDate(count))}` : conclusion(count);
    onHand.textContent = `${tablets(count)} on hand`;
    demo.style.setProperty('--fill', (Math.min(left, FULL_DAYS) / FULL_DAYS * 100).toFixed(1));
    range.style.setProperty('--range-fill', `${(count / max * 100).toFixed(1)}%`);
    range.setAttribute('aria-valuetext', `${count} tablets, about ${left} ${left === 1 ? 'day' : 'days'} of supply`);
    demo.classList.toggle('is-low', low);
    // Announce once the value settles, so a drag or refill animation reports where it lands.
    clearTimeout(announcement);
    announcement = setTimeout(() => {
      if (low === wasLow) return;
      wasLow = low;
      status.textContent = low
        ? `Refill soon. About ${left} ${left === 1 ? 'day' : 'days'} of supply left.`
        : `Supply looks fine. ${conclusion(count)}.`;
    }, 450);
  }

  // A count moves with the slider; a refill keeps the count and shows its own line.
  function animateTo(target, duration, asRefill = false) {
    cancelAnimationFrame(frame);
    const from = Number(range.value);
    if (asRefill) {
      refilled = target - counted;
      renderWhy();
    }
    const settle = value => {
      range.value = value;
      if (!asRefill) {
        counted = value;
        refilled = 0;
        renderWhy();
      }
      render(value);
    };
    if (reduce.matches) return settle(target);
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      settle(Math.round((from + (target - from) * eased) / PER_DAY) * PER_DAY);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  const stopDemo = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  range.addEventListener('pointerdown', () => { stopDemo(); cancelAnimationFrame(frame); });
  range.addEventListener('input', () => {
    stopDemo();
    cancelAnimationFrame(frame);
    counted = Number(range.value);
    refilled = 0;
    renderWhy();
    render(counted);
  });
  refill.addEventListener('click', () => {
    stopDemo();
    animateTo(Math.min(max, counted + refilled + 60), 900, true);
  });

  // The first time the card comes into view, it shows what it's for: supply dips low, the warning arrives, then it recovers.
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      watcher.disconnect();
      timers.push(setTimeout(() => animateTo(10, 1500), 600));
      timers.push(setTimeout(() => animateTo(28, 1200), 600 + 1500 + 2400));
    }, { threshold: .55 });
    watcher.observe(demo);
  }

  renderWhy();
  render(Number(range.value));
  wasLow = false;
  status.textContent = '';
  demo.hidden = false;
}
