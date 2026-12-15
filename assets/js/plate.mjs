import { weave } from './pleat.mjs';

const plate = document.querySelector('.plate');
const pleat = plate.querySelector('#pleat');
const matrix = plate.querySelector('#distances');
const link = plate.querySelector('.structure');
const image = plate.querySelector('img');
const controls = plate.querySelector('.plate-views');
const caption = plate.querySelector('.plate-caption');
const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-width: 801px)');
const captions = {
  structure: 'PDB 8ZNL　PD-L1（青）とバインダー（水色）。\n金色はPD-L1の接触残基。',
  pleat: '一本の曲線から、ねじれた面へ。',
  distances: 'PDB 8ZNLの座標を読み込んでいます。'
};

// Share the exhibit's parser and geometry. Never substitute simulated coordinates.
async function loadDistances() {
  const [response, { parsePDB }, { buildGeometry }] = await Promise.all([
    fetch(new URL('../data/8znl-ab.pdb', import.meta.url)),
    import('./design/reference.mjs'),
    import('./design/geometry.mjs')
  ]);
  if (!response.ok) throw new Error('8ZNL unavailable');
  const { binder } = parsePDB(await response.text());
  const { distances } = buildGeometry(binder);
  drawDistances(distances);
  return 'PDB 8ZNL　A鎖の8番と46番は ' + distances[7][45].toFixed(2) +
    ' Å。\n点が濃いほどCα間の距離が短い。';
}

function drawDistances(rows) {
  const ctx = matrix.getContext('2d');
  const size = rows.length;
  const unit = 16, margin = (matrix.width - size * unit) / 2;
  const offset = i => (i + .5) * unit;
  ctx.setTransform(1, 0, 0, 1, margin, margin);
  ctx.clearRect(-margin, -margin, matrix.width, matrix.height);
  for (const [i, row] of rows.entries()) {
    for (const [j, distance] of row.entries()) {
      const k = Math.min(distance / 25, 1);
      ctx.fillStyle = 'hsl(' + (174 + k * 40) + ' 57% ' + (22 + 69 * k) + '%)';
      ctx.beginPath();
      ctx.arc(offset(j), offset(i), 7 - k * 4.25, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  const x = offset(7), y = offset(45), end = size * unit + 10;
  ctx.strokeStyle = ctx.fillStyle = '#142c32';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, -10);
  ctx.lineTo(x, y);
  ctx.lineTo(end, y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.font = '42px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('8', x, -24);
  ctx.fillText('46', end + 37, y + 15);
}

let view;
let distances;
async function select(next) {
  view = next;
  const graph = next === 'distances';
  link.href = graph ? '#designGeometry' : '#designJourney';
  link.toggleAttribute('data-graph-example', graph);
  link.setAttribute('aria-label', graph
    ? '8番目と46番目の距離を3Dで見る'
    : 'PD-L1とバインダーの実験構造を使ったMorphēの3D展示へ');
  for (const button of controls.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  }
  pleat.hidden = next !== 'pleat';
  matrix.hidden = next !== 'distances';
  image.style.visibility = next === 'structure' ? 'visible' : 'hidden';
  caption.textContent = captions[next];
  if (next === 'pleat') render();
  if (next !== 'distances') return;
  try {
    if (!distances) distances = loadDistances();
    captions.distances = await distances;
    if (view === next) caption.textContent = captions.distances;
  } catch {
    distances = null;
    if (view !== next) return;
    select('structure');
    caption.textContent = '座標を取得できなかったため、PDB 8ZNLの実験構造を表示しています。';
  }
}

let frame;
let lastAngle;
function render() {
  frame = 0;
  if (view !== 'pleat') return;
  const box = plate.getBoundingClientRect();
  if (lastAngle !== undefined && motion.matches && (box.bottom <= 0 || box.top >= innerHeight)) return;
  const t = motion.matches ? Math.max(0, -box.top / box.height) : 0;
  const angle = -.23 + .32 * t * t * (3 - 2 * t);
  const width = Math.min(1760, Math.round(box.width * 2));
  if (pleat.width === width && lastAngle === angle) return;
  if (pleat.width !== width || lastAngle === undefined) {
    pleat.width = width;
    pleat.height = Math.round(width * .77);
  }
  weave(pleat, angle, box.width < 480 ? 24 : 36);
  lastAngle = angle;
}

function requestRender() {
  if (!frame && view === 'pleat') frame = requestAnimationFrame(render);
}

if (pleat.getContext('2d') && matrix.getContext('2d')) {
  controls.hidden = false;
  select('pleat');
  controls.addEventListener('click', event => {
    if (event.target.dataset.view) select(event.target.dataset.view);
  });
  const observer = new ResizeObserver(requestRender);
  observer.observe(plate);
  motion.addEventListener('change', requestRender);
  window.addEventListener('scroll', () => {
    if (motion.matches) requestRender();
  }, { passive: true });
}
