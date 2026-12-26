import '../plume/cover.js?v=scroll';
import '../world/world.mjs?v=gallery';
import { one, all, watch } from './dom.mjs';
import { setupSelection } from './selection.mjs';
import { markDetail } from './etchings.mjs';
import { setupOffscript } from './offscript.mjs';
import { startMotion } from './motion.mjs';

// A link from another page should open on its destination. Keep smooth
// native scrolling for subsequent links within this document.
if (location.hash) {
  document.documentElement.style.scrollBehavior = 'auto';
  addEventListener(
    'pageshow',
    () => {
      requestAnimationFrame(() => document.documentElement.style.removeProperty('scroll-behavior'));
    },
    { once: true }
  );
}

// Reserve room only for a physical scrollbar when a dialog locks the page.
if (document.documentElement.clientWidth < innerWidth) document.documentElement.classList.add('has-gutter');
// The pronunciation study is an optional lead-in, never an extra stop on
// the default route. Once opened, keep its space for back/forward and scroll.
const speech = one('#work-speech');
function openSpeech() {
  if (speech.classList.contains('screening')) return;
  const next = one('#work-offscript');
  const before = next.getBoundingClientRect().top;
  speech.classList.add('screening');
  // Preserve the reader's position while inserting the film above the link.
  if (before < innerHeight) scrollBy({ top: next.getBoundingClientRect().top - before, behavior: 'instant' });
}
for (const link of all('a[href="#work-speech"]')) {
  link.addEventListener('click', (e) => {
    if (!(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) openSpeech();
  });
}
setupOffscript();
startMotion(setupSelection());
const header = one('.mast'),
  nav = all('.main-nav a');
let pending = false;
function mark() {
  pending = false;
  const y = header.offsetHeight + 45;
  let now = 'home';
  for (const name of ['works', 'work-foldlens', 'work-world', 'work-speech', 'work-offscript', 'research', 'all', 'about']) {
    const rect = one('#' + name).getBoundingClientRect();
    if (rect.height && rect.top <= y) now = name;
  }
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 6) now = 'about';
  if (header.dataset.scene !== now) {
    header.dataset.scene = now;
    for (const x of nav) {
      if (x.hash === '#' + (now.startsWith('work-') || now === 'all' ? 'works' : now))
        x.setAttribute('aria-current', 'location');
      else x.removeAttribute('aria-current');
    }
  }
  header.classList.toggle('past', scrollY > 12);
}
function sync() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(mark);
}
addEventListener('scroll', sync, { passive: true });
addEventListener('resize', sync);
mark();
watch(
  one('#work-foldlens'),
  async () => {
    let ready = false;
    try {
      const { makeRibbons } = await import('./ribbons.mjs');
      ready = await makeRibbons();
    } catch {
      // Keep the original still and link to the expanded view.
    }
    if (!ready) {
      one('#first').loading = 'eager';
      one('#first').hidden = false;
      one('#structure').hidden = true;
      one('#model-fallback').hidden = false;
      one('.models').hidden = one('.spechelp').hidden = true;
    }
  },
  '770px'
);
function setSpot() {
  const hash = location.hash.slice(1);
  if (hash === 'speech' || hash === 'work-speech') openSpeech();
  const remap = { 'more-projects': 'all', main: 'home', speech: 'work-speech', offscript: 'work-offscript', world: 'work-world' };
  if (Object.hasOwn(remap, hash)) document.getElementById(remap[hash])?.scrollIntoView();
}
addEventListener('hashchange', () => {
  if (restorePanel()) return;
  for (const x of all('dialog[open]')) x.close();
  const previous = returnSpot;
  returnSpot = null;
  if (previous && previous.hash === location.hash) {
    // Cancel any native smooth scroll to a stale fragment. The reader may
    // have scrolled from the last linked section all the way to the index.
    scrollTo({ top: previous.top, behavior: 'instant' });
    previous.trigger.focus({ preventScroll: true });
  } else setSpot();
});

for (const d of all('dialog')) {
  one('.close', d).onclick = () => d.close();
  d.addEventListener('click', (e) => {
    const b = d.getBoundingClientRect();
    if (e.target === d && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom))
      d.close();
  });
}
const drawer = one('#drawer');
const archive = all('.catalog a');
markDetail(one('#zoom .drawer-head'), '#work-speech');
async function setupMini(id) {
  if (id === 'ensemble') {
    const group = all('[data-contact]', drawer);
    for (const button of group)
      button.onclick = () => {
        for (const bar of group) bar.setAttribute('aria-pressed', bar === button);
        one('#barResult', drawer).textContent = button.dataset.contact;
      };
    group[0].click();
  }
  if (id === 'morphe') {
    const c = one('.chain-mini canvas', drawer),
      ctx = c.getContext('2d');
    if (!ctx) return;
    const slider = one('#foldChain', drawer);
    let backbone, drawChain;
    try {
      const [{ loadReference }, drawing] = await Promise.all([
        import('../js/design/reference.mjs'),
        import('../js/chain-drawing.mjs'),
      ]);
      const { binder } = await loadReference();
      if (!c.isConnected) return;
      backbone = drawing.createBackbone(binder.map(({ x, y, z }) => [x, y, z]));
      drawChain = drawing.drawChain;
    } catch {
      if (!c.isConnected) return;
      c.parentElement.textContent = '模型を読み込めませんでした。';
      return;
    }
    function updateChain() {
      const t = slider.valueAsNumber / 100,
        points = backbone(t);
      const d = Math.hypot(...points[7].map((v, i) => v - points[45][i]));
      ctx.clearRect(0, 0, c.width, c.height);
      drawChain(ctx, backbone, t, c.width, c.height, 0, 0);
      one('#chainDist', drawer).value = d.toFixed(1) + ' Å';
    }
    slider.oninput = updateChain;
    updateChain();
  }
}

// Give each short project a shareable location. One visit to the drawer
// takes one Back action even after stepping through several projects.
const triggers = all('[data-panel]');
let returnSpot = null;
drawer.addEventListener('cancel', e => {
  if (!history.state?.fromPortfolio) return;
  e.preventDefault();
  history.back();
});
function restorePanel() {
  const link = triggers.find(el => location.hash === '#project-' + el.dataset.panel);
  if (!link) return false;
  if (!drawer.open) {
    link.scrollIntoView({ block: 'center', behavior: 'instant' });
    link.focus({ preventScroll: true });
  }
  exhibit(link.dataset.panel, true);
  return true;
}
drawer.addEventListener('close', () => {
  if (drawer.open || location.hash !== '#project-' + drawer.dataset.current) return;
  if (history.state?.fromPortfolio) history.back();
  else history.replaceState(null, '', drawer.dataset.current === 'about-more' ? '#about' : '#all');
});

function exhibit(id, restoring = false) {
  const item = document.getElementById('panel-' + id);
  if (!item) return;
  const address = '#project-' + id;
  if (!restoring) {
    if (drawer.open) history.replaceState(history.state, '', address);
    else {
      returnSpot = { hash: location.hash, top: scrollY, trigger: triggers.find(el => el.dataset.panel === id) };
      history.pushState({ fromPortfolio: true }, '', address);
    }
  }
  drawer.dataset.current = id;
  one('#player').pause();
  one('.inside', drawer).replaceChildren(item.content.cloneNode(true));
  one('.panel-heading', drawer).id = 'drawerTitle';
  drawer.setAttribute('aria-labelledby', 'drawerTitle');
  one('.drawer-head>span', drawer).textContent = item.dataset.name;
  markDetail(one('.drawer-head', drawer), id);
  const tray = one('.nextlink', drawer);
  tray.replaceChildren();
  const index = archive.findIndex((el) => el.dataset.panel === id);
  if (index >= 0) {
    const next = archive[(index + 1) % archive.length];
    const btn = document.createElement('button');
    btn.textContent = '次の作品　' + next.querySelector('b').firstChild.textContent + '　→';
    btn.onclick = () => {
      if (next.dataset.panel) exhibit(next.dataset.panel);
      else {
        if (next.hash === '#work-speech') openSpeech();
        drawer.close();
        location.replace(next.hash);
      }
    };
    tray.append(btn);
  }
  setupMini(id);
  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
  one('.close', drawer).focus({ preventScroll: true });
}
triggers.forEach((btn) =>
  btn.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    exhibit(btn.dataset.panel);
  })
);
if (!restorePanel()) setSpot();
