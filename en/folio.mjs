// Reuse the same illustrations and projection as the Japanese edition.
const find = id => document.getElementById(id);
const zoom = find('zoom');
zoom.hidden = false;
zoom.addEventListener('click', async () => {
  const detail = find('zoomed').hidden;
  if (detail) {
    find('zoomed').loading = 'eager';
    try { await find('zoomed').decode(); }
    catch { find('model-state').textContent = 'Close-up unavailable'; return; }
  }
  zoom.setAttribute('aria-pressed', String(detail));
  find('full').hidden = detail;
  find('zoomed').hidden = !detail;
  zoom.textContent = detail ? 'Back to the full model' : 'Compare up close';
  find('model-state').textContent = detail ? 'Five predictions overlaid' : 'Reference model';
});

const buttons = find('responses').querySelectorAll('button');
find('responses').hidden = false;
for (const button of buttons) {
  button.addEventListener('click', () => {
    for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
    document.querySelector('.ending').textContent = 'Sam — ' + button.dataset.answer;
  });
}

async function startFlight() {
  const { recorder } = await import('../assets/world/trajectory.mjs');
  const canvas = find('flight');
  const { draw, hz } = await recorder(canvas);
  let floor = 'soft';
  const toggle = find('floor');
  function show() {
    const distance = draw(Math.round(hz * .9), floor, true);
    const label = floor === 'soft' ? 'Less bounce' : 'Training floor';
    toggle.textContent = floor === 'soft' ? 'Use the training floor' : 'Reduce the bounce';
    find('error').textContent = label + ' · ' + distance.toFixed(1) + ' cm error';
    canvas.setAttribute('aria-label', 'At 0.90 seconds. ' + find('error').textContent);
  }
  show();
  toggle.hidden = canvas.hidden = false;
  find('poster').hidden = true;
  toggle.addEventListener('click', () => {
    floor = floor === 'soft' ? 'normal' : 'soft';
    show();
  });
}
if ('IntersectionObserver' in window) {
  const near = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    near.disconnect();
    startFlight().catch(() => { /* Retain the recorded still. */ });
  }, { rootMargin: '480px' });
  near.observe(find('motion'));
} else startFlight().catch(() => {});
