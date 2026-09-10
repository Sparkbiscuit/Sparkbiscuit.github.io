import { distributeHours } from './planning.mjs';
const playground = document.querySelector('.plan-playground');
if (playground) {
  const range = playground.querySelector('#demo-effort');
  const safe = playground.querySelector('#demo-safe');
  const output = playground.querySelector('#demo-hours');
  const result = playground.querySelector('#demo-result');
  const week = playground.querySelector('#demo-week');
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const busy = new Set();
  const buttons = names.map((name, day) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'demo-day';
    button.innerHTML = `<span class="day-name">${name.slice(0, 3)}</span><span class="day-thread" aria-hidden="true"><i></i><i></i></span><span class="day-load"></span><span class="day-state"></span>`;
    button.addEventListener('click', () => {
      busy.has(day) ? busy.delete(day) : busy.add(day);
      render();
    });
    week.append(button);
    return button;
  });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 700 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('demo-thread');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(path); week.prepend(svg);
  function render() {
    const hours = Number(range.value);
    const plan = distributeHours(hours, [...busy], safe.checked);
    output.value = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
    const spread = plan.loads.filter(Boolean).length;
    buttons.forEach((button, day) => {
      const blocked = busy.has(day);
      const load = plan.loads[day];
      const inSafeZone = safe.checked && day === 6 && !blocked;
      button.setAttribute('aria-pressed', String(blocked));
      button.setAttribute('aria-label', `${names[day]}: ${blocked ? 'busy' : load ? `${load} ${load === 1 ? 'hour' : 'hours'} planned` : inSafeZone ? 'Safe Zone' : 'free'}. ${blocked ? 'Make available' : 'Mark busy'}.`);
      button.dataset.load = load;
      button.dataset.safe = inSafeZone;
      button.style.setProperty('--knot-y', `${43 + Math.sin(day * .9) * 16}%`);
      button.querySelector('.day-load').textContent = load ? `${load}h` : '—';
      button.querySelector('.day-state').textContent = blocked ? 'Busy' : inSafeZone && !load ? 'Safe' : load ? 'Planned' : 'Free';
    });
    const knots = plan.loads.map((load, day) => load ? [50 + day * 100, 43 + Math.sin(day * .9) * 16] : null).filter(Boolean);
    path.setAttribute('d', knots.map(([x, y], index) => {
      if (!index) return `M${x},${y}`;
      const [px, py] = knots[index - 1];
      const middle = (x + px) / 2;
      return `C${middle},${py} ${middle},${y} ${x},${y}`;
    }).join(' '));
    const coverage = plan.shortfall ? `${plan.placed} of ${hours} ${hours === 1 ? 'hour fits' : 'hours fit'}. Make more time available for the remaining ${plan.shortfall} ${plan.shortfall === 1 ? 'hour' : 'hours'}.` : `${hours} ${hours === 1 ? 'hour' : 'hours'}, spread across ${spread} ${spread === 1 ? 'day' : 'days'}.`;
    const margin = !plan.shortfall && safe.checked ? (plan.usedSafeZone ? ' The plan uses Sunday to fit the work before the deadline.' : ' Your one-day Safe Zone stays clear.') : '';
    result.textContent = coverage + margin;
  }
  range.addEventListener('input', render);
  safe.addEventListener('change', render);
  playground.querySelector('#demo-reset').addEventListener('click', () => {
    busy.clear(); range.value = '4'; safe.checked = true; render();
  });
  render();
  playground.hidden = false;
}
