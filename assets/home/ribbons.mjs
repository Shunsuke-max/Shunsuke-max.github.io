import { displayData } from '../js/opening/data.mjs';
import { makeCloseup } from './closeup.mjs';
/* The 5 display meshes use a common coordinate frame. Each record is the centre
   of a ribbon section, a transverse vector and its baked occlusion. */
export async function makeRibbons() {
  const c = document.querySelector('#structure'),
    ctx = c.getContext('2d', { alpha: false });
  if (!ctx) return;
  const buffer = await displayData();
  if (!buffer) return false;
  const input = new Int16Array(buffer),
    N = 2962,
    cut = 2473;
  const selectors = Array.from(document.querySelectorAll('[data-model]'));
  const values = selectors.map((b) => b.getAttribute('aria-label').split('、').at(-1));
  if (input.length !== selectors.length * N * 7) return false;
  const meshes = selectors.map((_, k) => {
    const start = k * N * 7;
    return Float32Array.from(input.subarray(start, start + N * 7),
      (v, j) => v / (j % 7 < 3 ? 620 : j % 7 < 6 ? 16000 : 30000));
  });
  const pos = new Float32Array(N * 7),
    norm = new Float32Array(3 * N),
    sun = [-0.4, -0.6, 0.71];
  let img,
    zbuf,
    id = 0,
    a = 0,
    b = 0,
    pointer = null,
    raf = 0,
    lastWidth = 0,
    lastHeight = 0;
  const clamp = (v, m = 1) => Math.min(m, Math.max(0, v));
  const closeup = makeCloseup(c);
  const legend = document.querySelector('#modelText');
  const lead = document.querySelector('.fold .case-lead');
  const initial = lead.textContent;
  const observation = document.querySelector('#fold-observation');
  const original = observation.cloneNode(true);
  const lens = document.querySelector('#inspect-difference');
  let requested = 0;
  function dropPending() {
    requested++;
    lens.removeAttribute('aria-busy');
  }
  const overlay = document.querySelector('#overlay');
  // The scroll close-up is a sequence of stills. In manual comparison,
  // the solid model and all four traces share one camera and one scale.
  let stacked = false, layered = false;
  function readout() {
    selectors.forEach((btn, i) => btn.setAttribute('aria-pressed', stacked || i === id));
    overlay.setAttribute('aria-pressed', layered);
    overlay.title = layered ? '選択した予測だけを表示' : '5つの予測を重ねたまま回転できます';
    overlay.querySelector('.layer-label').textContent = stacked ? '全体で比較' : layered ? '1つに戻す' : '5つを重ねる';
    lens.setAttribute('aria-pressed', stacked);
    lens.querySelector('span').textContent = stacked ? '全体に戻す' : '違いを拡大';
    lead.textContent = stacked ? '重ねても、線が少しはみ出す。'
      : layered ? '細い線は、残り4つの予測。' : initial;
    if (stacked) observation.textContent = '珊瑚色のリボンの縁に注目。細い4本の線が、ほかの予測です。';
    else if (id || layered) observation.textContent = '下の数値は01と比べた形全体のずれ。小さいほど、形がよく似ています。';
    else observation.replaceChildren(...original.cloneNode(true).childNodes);
    legend.classList.toggle('show-gesture', !stacked && id === 0);
    const label = 'Model 0' + (id + 1);
    legend.textContent = stacked
      ? '01–05 · 重ね合わせ'
      : label + ' · ' + (id ? 'RMSD ' + values[id].split('RMSD ')[1] : '基準');
    const description = stacked ? '太いリボンはモデル01。細い線は残り4つの予測' : label + '。' + values[id] + (layered ? '。細い線は残り4つの予測' : '');
    c.setAttribute('aria-label', description + '。ドラッグまたは矢印で回転。Homeで向きを戻す。');
  }
  function setModel(index) {
    id = index;
    readout();
    schedule();
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(render);
  }
  function render() {
    raf = 0;
    const w = c.clientWidth || c.parentElement.clientWidth,
      h = c.clientHeight || c.parentElement.clientHeight;
    if (w < 5 || h < 5) return;
    const scale = Math.min(1550 / w, Math.max(1.5, window.devicePixelRatio), reveal < 1 ? 1 : pointer ? 1.16 : 3.2);
    const W = Math.round(w * scale),
      H = Math.round(h * scale);
    if (W !== lastWidth || H !== lastHeight) {
      lastWidth = c.width = W;
      lastHeight = c.height = H;
      img = ctx.createImageData(W, H);
      zbuf = new Float32Array(W * H);
    }
    zbuf.fill(-100);
    const dst = img.data;
    dst.fill(255);
    const sa = Math.sin(a),
      ca = Math.cos(a),
      sb = Math.sin(b),
      cb = Math.cos(b);
    const dirs = meshes[id];
    let mx = 43,
      my = 26.9;
    for (let i = 0; i < N; i++) {
      const t = i * 7;
      for (let u = t; u < t + 6; u += 3) {
        let x = dirs[u],
          y = dirs[u + 1],
          z = dirs[u + 2];
        const zz = -sa * x + ca * z;
        pos[u] = ca * x + sa * z;
        pos[u + 1] = cb * y - sb * zz;
        pos[u + 2] = sb * y + cb * zz;
      }
      pos[t + 6] = dirs[t + 6];
      mx = Math.max(mx, Math.abs(pos[t]) + 2.3);
      my = Math.max(my, Math.abs(pos[t + 1]) + 2.3);
    }
    if (layered) {
      for (const model of meshes) {
        if (model === dirs) continue;
        for (let j = 0; j < model.length; j += 7) {
          const x = model[j], y = model[j + 1], z = model[j + 2];
          mx = Math.max(mx, Math.abs(ca * x + sa * z) + 2.3);
          my = Math.max(my, Math.abs(cb * y - sb * (-sa * x + ca * z)) + 2.3);
        }
      }
    }
    const zoom = Math.min(W / (2 * mx), H / (2 * my)) * 0.99;
    for (let i = 0; i < N; i++) {
      const j = i * 7,
        k = i * 3,
        lo = i === 0 || i === cut ? j : j - 7,
        hi = i === N - 1 || i === cut - 1 ? j : j + 7;
      const x = pos[hi] - pos[lo],
        y = pos[hi + 1] - pos[lo + 1],
        z = pos[hi + 2] - pos[lo + 2];
      const dx = y * pos[j + 5] - z * pos[j + 4],
        dy = z * pos[j + 3] - x * pos[j + 5],
        dz = x * pos[j + 4] - y * pos[j + 3];
      const d = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      norm[k] = dx * d;
      norm[k + 1] = dy * d;
      norm[k + 2] = dz * d;
    }
    // A curved cross-section, rim light and depth testing preserve the folds.
    const lanes = reveal < 1 ? 5 : Math.min(13, Math.ceil(zoom * 0.85) + 3),
      grid = new Float32Array((lanes + 1) * 6 * 2);
    let r0 = 0,
      r1 = (lanes + 1) * 6;
    function triangle(i, j, k) {
      const x0 = grid[i],
        y0 = grid[i + 1],
        x1 = grid[j],
        y1 = grid[j + 1],
        x2 = grid[k],
        y2 = grid[k + 1];
      const xlo = Math.max(0, Math.ceil(Math.min(x0, x1, x2))),
        xhi = Math.min(W - 1, Math.floor(Math.max(x0, x1, x2)));
      const ylo = Math.max(0, Math.ceil(Math.min(y0, y1, y2))),
        yhi = Math.min(H - 1, Math.floor(Math.max(y0, y1, y2)));
      if (xlo > xhi || ylo > yhi) return;
      const u = x1 - x0,
        v = y1 - y0,
        g = x2 - x0,
        h = y2 - y0,
        det = u * h - g * v;
      if (Math.abs(det) < 0.00001) return;
      const ia = h / det,
        ib = -g / det,
        ic = -v / det,
        ie = u / det;
      for (let y = ylo; y <= yhi; y++) {
        let t = (xlo - x0) * ia + (y - y0) * ib,
          d = (xlo - x0) * ic + (y - y0) * ie;
        for (let x = xlo; x <= xhi; x++, t += ia, d += ic) {
          const p = 1 - t - d;
          if (t < -0.0008 || d < -0.0008 || p < -0.0008) continue;
          const o = y * W + x,
            z = grid[i + 2] * p + grid[j + 2] * t + grid[k + 2] * d;
          if (zbuf[o] >= z) continue;
          zbuf[o] = z;
          const address = 4 * o;
          for (let q = 0; q < 3; q++)
            dst[address + q] = grid[i + 3 + q] * p + grid[j + 3 + q] * t + grid[k + 3 + q] * d;
        }
      }
    }
    for (let i = 0; i < N; i++) {
      const k = 7 * i,
        m = 3 * i,
        hot = i >= cut;
      const ww = Math.hypot(pos[k + 3], pos[k + 4], pos[k + 5]) || 1;
      for (let s = 0; s <= lanes; s++) {
        const t = (2 * s) / lanes - 1,
          shell = 0.155 * Math.sqrt(Math.max(0, 1 - t * t));
        const r = r1 + s * 6,
          offset = norm[m + 2] < 0 ? -1 : 1;
        grid[r] = W * 0.5 + zoom * (pos[k] + t * pos[k + 3] + norm[m] * shell * offset);
        grid[r + 1] = H * 0.5 + zoom * (pos[k + 1] + t * pos[k + 4] + norm[m + 1] * shell * offset);
        grid[r + 2] = pos[k + 2] + t * pos[k + 5] + norm[m + 2] * shell * offset;
        let d = (0.29 * t + 0.55 * t ** 9) / ww;
        let nx = norm[m] * offset + d * pos[k + 3],
          ny = norm[m + 1] * offset + d * pos[k + 4],
          nz = norm[m + 2] * offset + d * pos[k + 5],
          L = Math.sqrt(nx * nx + ny * ny + nz * nz);
        const lighting = (sun[0] * nx + sun[1] * ny + sun[2] * nz) / L;
        const gloss = Math.pow(clamp((-0.25 * nx - 0.27 * ny + 0.93 * nz) / L), 16);
        const rim = s === 0 || s === lanes ? 0.21 : 0;
        const l = clamp(
          0.44 + 0.405 * lighting - 0.46 * pos[k + 6] + 0.005 * pos[k + 2] + 0.08 * Math.cos(t * 19) * 0.26 + rim
        );
        const z = clamp(0.35 * gloss + 0.42 * rim + 0.45 * Math.pow(l, 4));
        const low = hot ? [113, 22, 16] : [0, 48, 57],
          high = hot ? [275, 118, 87] : [42, 198, 184];
        for (let q = 0; q < 3; q++) grid[r + 3 + q] = (low[q] + (high[q] - low[q]) * l) * (1 - z) + z * 255;
        if (i === 0 || i === cut || s === 0) continue;
        const v = r0 + s * 6;
        triangle(v - 6, v, r - 6);
        triangle(r - 6, v, r);
      }
      const tmp = r1;
      r1 = r0;
      r0 = tmp;
    }
    ctx.putImageData(img, 0, 0);
    if (layered) {
      ctx.save();
      ctx.lineWidth = Math.max(1, scale * 0.85);
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const model of meshes) {
        if (model === dirs) continue;
        for (const [start, end, colour] of [[0, cut, '#00666087'], [cut, N, '#dd412bc4']]) {
          // Draw the two edges of each ribbon. Break the path at occluded
          // points, and never connect the end of a chain to the next one.
          ctx.beginPath();
          for (const side of [-1, 1]) {
            let visible = false;
            for (let j = start * 7; j < end * 7; j += 7) {
              const x = model[j] + side * model[j + 3];
              const y = model[j + 1] + side * model[j + 4];
              const z = model[j + 2] + side * model[j + 5];
              const zz = -sa * x + ca * z;
              const X = W / 2 + zoom * (ca * x + sa * z);
              const Y = H / 2 + zoom * (cb * y - sb * zz);
              if (sb * y + cb * zz < zbuf[Math.round(Y) * W + Math.round(X)]) {
                visible = false;
                continue;
              }
              if (visible) ctx.lineTo(X, Y);
              else ctx.moveTo(X, Y);
              visible = true;
            }
          }
          ctx.strokeStyle = colour;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // Trace both chains at their projected coordinates before the surface reaches them.
    if (reveal < 1) {
      const front = (1.54 * reveal - 0.26) * W;
      const tilt = (Y) => front - (Y / H - 0.5) * 0.44 * W;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tilt(0), 0);
      ctx.lineTo(tilt(H), H);
      ctx.lineTo(W + 1, H);
      ctx.lineTo(W + 1, 0);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let chain = 0; chain < 2; chain++) {
        const lo = chain ? cut : 0,
          hi = chain ? N : cut;
        for (let lane = 0; lane < 8; lane++) {
          const v = lane / 3.5 - 1;
          ctx.beginPath();
          for (let i = lo; i < hi; i += 2) {
            const j = i * 7;
            ctx.lineTo(W * 0.5 + zoom * (pos[j] + v * pos[j + 3]), H * 0.5 + zoom * (pos[j + 1] + v * pos[j + 4]));
          }
          ctx.strokeStyle = chain ? 'rgba(215,68,32,.65)' : 'rgba(2,116,112,.55)';
          ctx.lineWidth = (lane === 0 || lane === 7 ? 1.5 : 0.94) * Math.max(0.66, W / 930);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    c.hidden = false;
    document.querySelector('#first').hidden = true;
  }
  let reveal = 1,
    previousPhase = '';
  c.scan = (model, phase, progress = 0) => {
    if (layered) return;
    const focus = closeup?.scan(progress, phase);
    if (focus) model = 0;
    const compare = focus && progress >= 0.2;
    if (stacked !== compare) {
      stacked = compare;
      readout();
    }
    if (phase > 0.996) phase = 1;
    const stamp = model + ':' + phase.toFixed(3);
    if (previousPhase === stamp && id === model) return;
    previousPhase = stamp;
    reveal = phase;
    a = -(1 - phase) * 1.04;
    b = (1 - phase) * 0.22;
    if (model !== id) setModel(model);
    else schedule();
  };
  c.takeOver = () => {
    dropPending();
    closeup?.hide();
    if (stacked) {
      stacked = false;
      readout();
    }
    previousPhase = '';
    if (reveal < 1) {
      reveal = 1;
      a = b = 0;
      schedule();
    }
  };
  c.release = () => {
    if (lens.hasAttribute('aria-busy')) dropPending();
    if (!layered && !stacked) return;
    c.takeOver();
    layered = false;
    previousPhase = '';
    readout();
    schedule();
  };
  if (closeup) {
    lens.hidden = false;
    lens.addEventListener('click', async () => {
      if (stacked) {
        c.takeOver();
        schedule();
        return;
      }
      const ticket = ++requested;
      lens.setAttribute('aria-busy', 'true');
      try {
        await closeup.prepareDetail();
        if (ticket !== requested) return;
        // Preserve the model, angle and overlay for the return trip.
        stacked = true;
        readout();
        closeup.detail();
      } catch {
        if (ticket === requested) observation.textContent = '拡大画像を読み込めません。下の「5つを重ねる」で全体を比較できます。';
      } finally {
        if (ticket === requested) lens.removeAttribute('aria-busy');
      }
    });
  }
  overlay.addEventListener('click', () => {
    const hadCloseup = stacked;
    c.takeOver();
    layered = hadCloseup || !layered;
    readout();
    schedule();
  });
  document.querySelector('#model-fallback').hidden = true;
  document.querySelector('.spechelp').hidden = document.querySelector('.models').hidden = false;
  const reset = () => {
    a = b = 0;
    schedule();
  };
  document.querySelector('#reset').onclick = reset;
  selectors.forEach((e, i) => (e.onclick = () => setModel(i)));
  c.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0) {
      c.setPointerCapture(e.pointerId);
      pointer = [e.clientX, e.clientY, a, b];
    }
  });
  c.addEventListener('pointermove', (e) => {
    if (!e.isPrimary || !pointer) return;
    if (e.pointerType === 'touch' && !pointer[4]) {
      const dx = Math.abs(e.clientX - pointer[0]),
        dy = Math.abs(e.clientY - pointer[1]);
      if (dx < 6 || dy > dx) return;
      c.dispatchEvent(new Event('turn-model', { bubbles: true }));
      pointer[4] = true;
      pointer[2] = a;
      pointer[3] = b;
    }
    a = pointer[2] + (e.clientX - pointer[0]) * 0.009;
    b = pointer[3] - (e.clientY - pointer[1]) * 0.009;
    schedule();
  });
  c.addEventListener('lostpointercapture', () => {
    pointer = null;
    schedule();
  });
  c.addEventListener('keydown', (e) => {
    if (e.key === 'Home') reset();
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      a += e.key === 'ArrowLeft' ? -0.13 : e.key === 'ArrowRight' ? 0.13 : 0;
      b += e.key === 'ArrowUp' ? 0.13 : e.key === 'ArrowDown' ? -0.13 : 0;
      schedule();
    } else return;
    e.preventDefault();
  });
  new ResizeObserver(() => {
    if (stacked) c.reframe?.();
    schedule();
  }).observe(c.parentElement);
  setModel(0);
  document.dispatchEvent(new Event('morphe-ready'));
  return true;
}
