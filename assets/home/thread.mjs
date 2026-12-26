import { one } from './dom.mjs';
import { smooth } from '../js/opening/projection.mjs';

// Coordinates start on the last sound wave and finish at the upper tip
// of the ribbon. The line lives in the gap between the two sticky stages.
export function makeThread(track) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'thread');
  track.append(svg);
  const paths = Array.from({ length: 27 }, () => {
    const p = document.createElementNS(svg.namespaceURI, 'path');
    p.setAttribute('pathLength', '1');
    svg.append(p);
    return p;
  });
  const header = one('.mast'),
    selection = one('.selection'),
    view = one('.specimen-view');
  let height = 1;
  function layout() {
    const frame = one('.art-frame').getBoundingClientRect();
    const stage = selection.getBoundingClientRect();
    const box = view.getBoundingClientRect();
    const wide = one('.selection-split').getBoundingClientRect().width > frame.width * 1.35;
    const w = document.documentElement.clientWidth;
    height = stage.height;
    const h = height;
    svg.style.top = -h + 'px';
    svg.style.height = h + track.firstElementChild.offsetHeight + 'px';
    const half = Math.min(frame.width * 0.5, frame.height * 0.582);
    const x = frame.left + frame.width / 2 + 0.848 * half;
    const y = frame.top - stage.top + frame.height / 2 - 0.164 * half;
    const overview = Math.min(box.width, box.height * 1.48);
    const tipX = box.left + box.width / 2 + overview * 0.462;
    const offset = parseFloat(track.firstElementChild.style.getPropertyValue('--fig-y')) || 0;
    const tipY =
      h + box.top + box.height / 2 - view.closest('.fold').getBoundingClientRect().top - offset - overview * 0.263;
    paths.forEach((p, i) => {
      const f = i === paths.length - 1 ? 0 : i / (paths.length - 2) - 0.5;
      const d = f * Math.min(w * 0.1, h * 0.12);
      // The narrow layout passes around the catalogue, outside the text.
      const bend = wide
        ? [x + w * 0.135, y + h * 0.048 + d, 0.19 * w, h * 0.86 - d, 0.32 * w, h * 0.976 + d * 0.24]
        : [0.99 * w + d * 0.15, y, 0.965 * w, h * 0.75, 0.975 * w + d * 0.2, h * 0.87];
      const sweep = wide
        ? [0.46 * w, h * 1.1 + d * 0.85, 0.92 * w, h * 0.855 - d, 0.972 * w, h * 1.065]
        : [
            0.99 * w,
            h * 1.065 + d,
            0.05 * w,
            h * 0.92 - d * 0.65,
            0.06 * w,
            h * 1.04,
            0.08 * w,
            h * 1.16 + d,
            0.97 * w,
            h * 0.947 - d,
            0.974 * w,
            h * 1.158,
          ];
      const end = [
        0.997 * w,
        tipY - 0.1 * h + d * 0.3,
        Math.min(w * 0.998, tipX + 0.044 * w),
        tipY - 0.022 * w,
        tipX,
        tipY,
      ];
      p.setAttribute('d', 'M' + x + ' ' + y + ' C' + [...bend, ...sweep, ...end].join(' '));
    });
  }
  function follow(local) {
    const t = 1 + local / height;
    selection.classList.toggle('departing', t > 0.08);
    // Short screens shift the pinned article up. End the flourish before it
    // can cross the credit or the heading, regardless of that sticky inset.
    const room = track.getBoundingClientRect().top - header.offsetHeight;
    const alpha = smooth(0, 0.17, t) * (1 - smooth(0.81, 0.97, t)) * smooth(8, 98, room);
    svg.style.opacity = alpha;
    if (!alpha) return;
    const tail = smooth(0.4, 1.14, t);
    const head = smooth(-0.04, 0.73, t);
    svg.style.strokeDasharray = head - tail + ' 1';
    svg.style.strokeDashoffset = -tail;
  }
  return { layout, follow };
}
