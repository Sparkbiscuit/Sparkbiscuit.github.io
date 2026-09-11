// A bounded what-if: mark days busy or change the hours, and watch the sessions find their place.
import { distributeHours } from './planning.mjs';

const demo = document.querySelector('.plan-demo');
if (demo) {
  const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const DEFAULT_HOURS = 4;
  const svgNS = 'http://www.w3.org/2000/svg';
  const range = demo.querySelector('#plan-hours');
  const output = demo.querySelector('#plan-hours-value');
  const safe = demo.querySelector('#plan-safe');
  const week = demo.querySelector('#plan-week');
  const status = demo.querySelector('#plan-status');
  const reset = demo.querySelector('#plan-reset');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const busy = new Set();
  let demoRunning = false;
  let timers = [];
  let drawnPath = '';

  const thread = document.createElementNS(svgNS, 'svg');
  thread.classList.add('plan-thread');
  thread.setAttribute('aria-hidden', 'true');
  const strokes = ['plan-thread-glow', 'plan-thread-core'].map(className => {
    const path = document.createElementNS(svgNS, 'path');
    path.classList.add(className);
    thread.append(path);
    return path;
  });
  const due = document.createElement('span');
  due.className = 'plan-due';
  due.setAttribute('aria-hidden', 'true');

  const days = NAMES.map((name, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day';
    button.style.setProperty('--y', `${34 + Math.sin(index * .9) * 12}%`);
    button.innerHTML = `<span class="day-name" aria-hidden="true">${name.slice(0, 3)}</span><span class="day-track" aria-hidden="true"><i></i><i></i></span><span class="day-note" aria-hidden="true"></span>`;
    button.addEventListener('click', () => {
      stopDemo();
      toggle(index);
    });
    return button;
  });
  week.append(thread, ...days, due);

  function toggle(index) {
    if (busy.has(index)) busy.delete(index);
    else busy.add(index);
    render(true);
  }

  function render(weave = false) {
    const hours = Number(range.value);
    const plan = distributeHours(hours, [...busy], safe.checked);
    output.value = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
    range.style.setProperty('--range-fill', `${((hours - Number(range.min)) / (Number(range.max) - Number(range.min))) * 100}%`);
    range.setAttribute('aria-valuetext', output.value);

    days.forEach((button, index) => {
      const blocked = busy.has(index);
      const load = plan.loads[index];
      const safeDay = safe.checked && index === 6 && !blocked;
      button.setAttribute('aria-pressed', String(blocked));
      button.dataset.load = load;
      button.dataset.safe = String(safeDay);
      button.querySelector('.day-note').textContent = blocked ? 'Busy' : load ? `${load}h` : safeDay ? 'Safe' : '';
      const state = blocked ? 'busy' : load ? `${load} ${load === 1 ? 'hour' : 'hours'} planned` : safeDay ? 'Safe Zone, kept clear' : 'free';
      button.setAttribute('aria-label', `${NAMES[index]}, ${state}`);
    });

    const last = plan.loads.findLastIndex(Boolean);
    if (plan.shortfall) {
      status.textContent = `${plan.shortfall} ${plan.shortfall === 1 ? 'hour doesn’t' : 'hours don’t'} fit this week.`;
    } else if (safe.checked) {
      status.textContent = plan.usedSafeZone ? 'Done Sunday, using the Safe Zone.' : `Done ${NAMES[last]}. Safe Zone clear.`;
    } else {
      status.textContent = `Done ${NAMES[last]}.`;
    }
    status.dataset.short = String(plan.shortfall > 0);

    const changed = busy.size > 0 || hours !== DEFAULT_HOURS || !safe.checked;
    reset.classList.toggle('is-shown', changed && !demoRunning);
    requestAnimationFrame(() => drawThread(weave));
  }

  // The thread runs from the week's edge through every session to the deadline, measured from the real layout.
  function drawThread(weave) {
    const box = week.getBoundingClientRect();
    if (!box.width) return;
    const centre = element => {
      const rect = element.getBoundingClientRect();
      return [rect.left + rect.width / 2 - box.left, rect.top + rect.height / 2 - box.top];
    };
    const points = [];
    days.forEach(button => {
      const knots = button.querySelectorAll('.day-track i');
      for (let index = 0; index < Number(button.dataset.load); index++) points.push(centre(knots[index]));
    });
    const sunday = days[6].getBoundingClientRect();
    const [, sundayY] = centre(days[6].querySelector('.day-track i'));
    const end = [sunday.right - box.left, sundayY];
    due.style.left = `${end[0]}px`;
    due.style.top = `${end[1]}px`;
    points.unshift([0, points[0]?.[1] ?? end[1]]);
    points.push(end);
    const d = points.map(([x, y], index) => {
      if (!index) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = points[index - 1];
      const middle = ((px + x) / 2).toFixed(1);
      return `C${middle} ${py.toFixed(1)} ${middle} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join('');

    thread.setAttribute('viewBox', `0 0 ${box.width.toFixed(1)} ${box.height.toFixed(1)}`);
    if (d === drawnPath && !weave) return;
    drawnPath = d;
    strokes.forEach(path => path.setAttribute('d', d));
    const length = strokes[1].getTotalLength();
    thread.classList.remove('is-weaving');
    strokes.forEach(path => {
      path.style.strokeDasharray = `${length} ${length}`;
      path.style.strokeDashoffset = weave && !reduce.matches ? length : 0;
    });
    if (!weave || reduce.matches) return;
    thread.getBoundingClientRect();
    thread.classList.add('is-weaving');
    strokes.forEach(path => { path.style.strokeDashoffset = 0; });
  }

  function stopDemo() {
    timers.forEach(clearTimeout);
    timers = [];
    days.forEach(button => button.classList.remove('is-pressing'));
    if (demoRunning) {
      demoRunning = false;
      render();
    }
  }

  const press = index => {
    days[index].classList.add('is-pressing');
    timers.push(setTimeout(() => {
      days[index].classList.remove('is-pressing');
      toggle(index);
    }, 200));
  };

  range.addEventListener('input', () => { stopDemo(); render(); });
  safe.addEventListener('change', () => { stopDemo(); render(); });
  reset.addEventListener('click', () => {
    stopDemo();
    busy.clear();
    range.value = DEFAULT_HOURS;
    safe.checked = true;
    render(true);
  });
  new ResizeObserver(() => drawThread(false)).observe(week);

  demo.hidden = false;
  render();

  // The first time the week comes into view, the thread weaves in and Wednesday shows how a busy day moves the plan.
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      watcher.disconnect();
      demoRunning = true;
      drawThread(true);
      timers.push(setTimeout(() => press(2), 1500));
      timers.push(setTimeout(() => press(2), 1500 + 2600));
      timers.push(setTimeout(() => { demoRunning = false; render(); }, 1500 + 2600 + 400));
    }, { threshold: .6 });
    watcher.observe(demo);
  }
}
