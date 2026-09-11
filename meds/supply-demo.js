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
  const status = demo.querySelector('#supply-status');
  const refill = demo.querySelector('#supply-refill');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const shortDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const max = Number(range.max);
  let wasLow = false;
  let frame = 0;
  let timers = [];
  let announcement = 0;

  function render(tablets) {
    const left = Math.floor(tablets / PER_DAY);
    const low = left <= LOW_DAYS;
    const runOut = new Date();
    runOut.setDate(runOut.getDate() + left);
    const when = left === 0 ? 'out today' : `around ${shortDate.format(runOut)}`;
    days.textContent = left;
    forecast.textContent = low ? `Act soon · ${when}` : `Runs out ${when}`;
    onHand.textContent = `${tablets} ${tablets === 1 ? 'tablet' : 'tablets'} on hand`;
    demo.style.setProperty('--fill', (Math.min(left, FULL_DAYS) / FULL_DAYS * 100).toFixed(1));
    range.style.setProperty('--range-fill', `${(tablets / max * 100).toFixed(1)}%`);
    range.setAttribute('aria-valuetext', `${tablets} tablets, about ${left} ${left === 1 ? 'day' : 'days'} of supply`);
    demo.classList.toggle('is-low', low);
    // Announce once the value settles, so a drag or refill animation reports where it lands.
    clearTimeout(announcement);
    announcement = setTimeout(() => {
      if (low === wasLow) return;
      wasLow = low;
      status.textContent = low
        ? `Refill soon. About ${left} ${left === 1 ? 'day' : 'days'} of supply left.`
        : `Supply looks fine. Runs out ${when}.`;
    }, 450);
  }

  function animateTo(target, duration) {
    cancelAnimationFrame(frame);
    const from = Number(range.value);
    if (reduce.matches) {
      range.value = target;
      return render(target);
    }
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const value = Math.round((from + (target - from) * eased) / PER_DAY) * PER_DAY;
      range.value = value;
      render(value);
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
    render(Number(range.value));
  });
  refill.addEventListener('click', () => {
    stopDemo();
    animateTo(Math.min(max, Number(range.value) + 60), 900);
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

  render(Number(range.value));
  wasLow = false;
  status.textContent = '';
  demo.hidden = false;
}
