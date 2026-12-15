export function setupWorks(root) {
  const rows = [...root.querySelectorAll('.selected-works li')];
  const art = [...root.querySelectorAll('.plates img')];
  let current = rows.findIndex(row => row.classList.contains('chosen'));

  // An instantaneous jump from the cover can outrun native lazy loading.
  // Warm only the selected work. The others can wait until the index is near.
  function prepare(image) {
    image.loading = 'eager';
    return image.decode ? image.decode() : Promise.resolve();
  }
  const warm = () => prepare(art[current]).catch(() => {});
  if (location.hash === '#works' ||
      (!navigator.connection?.saveData && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    warm();
  }
  for (const link of document.querySelectorAll('a[href="#works"]')) {
    link.addEventListener('click', warm);
    if (!navigator.connection?.saveData) {
      link.addEventListener('pointerenter', warm, {once: true});
      link.addEventListener('focus', warm, {once: true});
    }
  }

  async function choose(index) {
    if (index === current) return;
    current = index;
    rows.forEach((row, i) => {
      row.classList.toggle('chosen', i === index);
      row.querySelector('button').setAttribute('aria-pressed', String(i === index));
    });
    // Preserve the last painted plate across slow decodes and fast pointer sweeps.
    try {
      await prepare(art[index]);
    } catch {
      return;
    }
    if (index === current) art.forEach((image, i) => image.classList.toggle('visible', i === index));
  }
  rows.forEach((row, i) => {
    row.addEventListener('pointermove', event => {
      if (event.pointerType === 'mouse' && (event.movementX || event.movementY)) choose(i);
    });
    row.addEventListener('focusin', () => choose(i));
    row.querySelector('button').addEventListener('click', () => choose(i));
  });
}
