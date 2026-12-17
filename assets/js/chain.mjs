import { whenApproaching } from './design/loading.mjs';
import { loadReference } from './design/reference.mjs';
import { createBackbone, drawChain } from './chain-drawing.mjs';

const chain = document.querySelector('#chain');
const canvas = chain.querySelector('canvas');
const slider = chain.querySelector('input');
const toggle = chain.querySelector('#chain-toggle');
const reset = chain.querySelector('#chain-reset');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

whenApproaching(
  chain,
  () => ['#chain', '#work-morphe'].includes(location.hash),
  async () => {
    try {
      const { binder } = await loadReference();
      const context = canvas.getContext('2d');
      if (!context) throw Error('Canvas unavailable');
      start(context, createBackbone(binder.map(({ x, y, z }) => [x, y, z])));
    } catch {
      chain.dataset.state = 'unavailable';
      const status = chain.querySelector('#chain-status');
      status.textContent =
        '模型を読み込めませんでした。折りたたむと2つの印は近づきます。下の図で立体構造をご覧ください。';
      status.hidden = false;
      canvas.hidden = toggle.hidden = chain.querySelector('.chain-tools').hidden = true;
    }
  }
);

function start(ctx, backbone) {
  let amount = 0,
    yaw = 0,
    pitch = 0,
    drag,
    animation,
    frame = 0;
  const lead = chain.querySelector('#chain-lead');
  const result = chain.querySelector('#chain-result');
  const action = toggle.querySelector('span');

  function requestDraw() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(now) {
    frame = 0;
    if (animation) {
      const { to, from, azimuth, elevation, start } = animation;
      const elapsed = Math.max(0, now - start);
      const u = reduced.matches ? 1 : Math.min(1, elapsed / (1750 * Math.abs(to - from) + 340));
      const ease = (1 - Math.cos(u * Math.PI)) / 2;
      yaw = azimuth * (1 - ease);
      pitch = elevation * (1 - ease);
      setAmount(from + (to - from) * ease);
      if (u < 1) requestDraw();
      else animation = null;
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(2, devicePixelRatio || 1, 1900 / Math.max(w, h));
    const width = Math.round(w * scale),
      height = Math.round(h * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawChain(ctx, backbone, amount, w, h, yaw, pitch);
  }

  function setAmount(value) {
    const wasFolded = amount >= 0.96;
    amount = value;
    const folded = amount >= 0.96;
    slider.value = String(Math.round(amount * 1000));
    slider.setAttribute(
      'aria-valuetext',
      amount === 0 ? '広げた状態' : amount === 1 ? '折りたたんだ状態' : Math.round(amount * 100) + '%'
    );
    if (wasFolded !== folded) {
      // Keep the control in place while the visual explanation gives way to the model.
      lead.style.visibility = folded ? 'hidden' : '';
      result.textContent = folded ? '折りたたむと、8番目と46番目の赤い印が近づきました。' : '';
      action.textContent = folded ? 'もう一度広げる' : '折りたたむ';
    }
  }

  function turn(azimuth, elevation) {
    animation = null;
    yaw = azimuth;
    pitch = Math.max(-Math.PI * 0.49, Math.min(Math.PI * 0.49, elevation));
    requestDraw();
  }
  reset.onclick = () => turn(0, 0);
  toggle.onclick = () => {
    const to = animation ? 1 - animation.to : amount >= 0.96 ? 0 : 1;
    animation = { to, from: amount, azimuth: yaw, elevation: pitch, start: performance.now() };
    requestDraw();
  };
  slider.onpointerdown = () => {
    animation = null;
  };
  slider.oninput = () => {
    animation = null;
    setAmount(slider.valueAsNumber / 1000);
    requestDraw();
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return;
    animation = null;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    turn(drag.yaw + (e.clientX - drag.x) * 0.009, drag.pitch - (e.clientY - drag.y) * 0.009);
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onkeydown = (e) => {
    const arrows = {
      ArrowLeft: [-0.16, 0],
      ArrowRight: [0.16, 0],
      ArrowUp: [0, 0.16],
      ArrowDown: [0, -0.16],
    };
    if (e.key === 'Home') turn(0, 0);
    else if (Object.hasOwn(arrows, e.key)) {
      const [dx, dy] = arrows[e.key];
      turn(yaw + dx, pitch + dy);
    } else return;
    e.preventDefault();
  };
  new ResizeObserver(requestDraw).observe(canvas);
  slider.disabled = toggle.disabled = reset.disabled = false;
  chain.dataset.state = 'ready';
  requestDraw();
}
