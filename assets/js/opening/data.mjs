// Plume and FoldLens share the same display curves. Fetch once and check length
// before exposing a typed array. A failed request leaves the static figure usable.
function loadFile(name, bytes) {
  let task;
  return () => {
    if (!task) {
      const url = new URL('../../opening/' + name, import.meta.url);
      task = fetch(url)
        .then(response => response.ok ? response.arrayBuffer() : null)
        .then(buffer => buffer?.byteLength === bytes ? buffer : null)
        .catch(() => null);
    }
    return task;
  };
}

export const displayData = loadFile('display.bin', 2962 * 7 * 5 * 2);
export const plumeData = loadFile('guide.bin', 16 * 3 * 192 * 9 * 2);

export function frameUrl(index) {
  const name = 'v' + String(index).padStart(2, '0') + '.webp';
  return new URL('../../opening/frames/' + name, import.meta.url).href;
}
