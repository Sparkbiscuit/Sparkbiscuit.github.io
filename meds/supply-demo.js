// Illustrative arithmetic only: no visitor health information is requested or stored.
const lab = document.querySelector('.supply-lab');
if (lab) {
  const range = lab.querySelector('#supply-count');
  const timeline = lab.querySelector('.supply-timeline');
  const bars = Array.from({ length: 28 }, () => {
    const bar = document.createElement('i');
    timeline.append(bar);
    return bar;
  });
  function render() {
    const count = Number(range.value);
    const days = count / 2;
    lab.querySelector('#supply-days').textContent = days;
    lab.querySelector('#supply-tablets').value = `${count} tablets`;
    lab.querySelector('#supply-result').textContent = `${count} tablets ÷ 2 per day = ${days} ${days === 1 ? 'day' : 'days'} of supply.`;
    bars.forEach((bar, index) => bar.classList.toggle('filled', index < days));
    range.setAttribute('aria-valuetext', `${count} tablets, ${days} ${days === 1 ? 'day' : 'days'} of supply`);
  }
  range.addEventListener('input', render);
  render();
  lab.hidden = false;
}
