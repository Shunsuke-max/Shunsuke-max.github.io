// The stills carry the composition. Fetch a single moving version only on view.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const automatic = () => !reduced.matches && !connection?.saveData && 'IntersectionObserver' in window;
  const compact = matchMedia('(max-width: 800px)');

  // Choose once on first play. A resize should never restart a playing loop.
  function sourcesFor(name, video, mp4, webm) {
    const sources = [];
    const desktop = name === 'plume' && !compact.matches;
    if (desktop) {
      // object-fit: cover scales the 16:10 frame by the larger dimension.
      const pixels = Math.max(video.clientWidth, video.clientHeight * 1.6) * (window.devicePixelRatio || 1);
      const mbps = connection?.downlink;
      const slow = connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType)
        || (mbps > 0 && mbps < 5);
      if (!slow) {
        const av1 = video.canPlayType('video/mp4; codecs="av01.0.08M.08"');
        const avc = video.canPlayType('video/mp4; codecs="avc1.640032"');
        const fast = !(mbps > 0 && mbps < 8);
        if (fast && (pixels > 1920 || (!av1 && !avc))) {
          if (video.canPlayType('video/mp4; codecs="av01.0.12M.08"')) sources.push('plume-2880.mp4');
          if (webm) sources.push('plume-2880.webm');
        }
        if (av1) sources.push('plume-1920-av1.mp4');
        if (avc) sources.push('plume-1920.mp4');
      }
      if (mp4) sources.push('plume.mp4?v=2');
      if (webm) sources.push('plume-1440.webm');
    } else {
      if (mp4) sources.push(name + (compact.matches ? '-small.mp4' : '.mp4'));
      if (webm) sources.push(name + '.webm');
    }
    return sources;
  }

  for (const section of document.querySelectorAll('[data-flux]')) {
    const name = section.dataset.flux;
    const video = section.querySelector('video');
    const button = section.querySelector('.flux-control');
    const playLabel = button.getAttribute('aria-label');
    const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"');
    const webm = video.canPlayType('video/webm; codecs="vp9"');
    if (!mp4 && !webm) continue;

    let visible = !('IntersectionObserver' in window);
    // A sticky viewport can remain intersecting while its cover has dissolved.
    // Preserve pause intent while the opening renderer holds the current frame.
    let held = false;
    let requested = automatic();
    let failed = false;
    let attempt = 0;
    let sources;
    button.hidden = false;
    video.muted = true;

    function label() {
      const playing = !video.paused && !failed;
      button.classList.toggle('playing', playing);
      button.setAttribute('aria-label', playing ? playLabel.replace('再生', '一時停止') : playLabel);
    }

    function sync() {
      const id = ++attempt;
      if (held || !requested || !visible || document.hidden || failed) {
        video.pause();
        label();
        return;
      }
      if (!video.hasAttribute('src')) {
        if (!sources) sources = sourcesFor(name, video, mp4, webm);
        video.src = 'assets/flux/' + sources.shift();
      }
      video.play().catch(error => {
        // A pause or a format switch can cancel a pending play request.
        if (id !== attempt || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') requested = false;
        label();
      });
      label();
    }

    if (name === 'plume') {
      section.addEventListener('fluxhold', ({ detail }) => {
        held = detail;
        sync();
      });
    }
    video.addEventListener('playing', () => {
      video.classList.add('ready');
      label();
    });
    video.addEventListener('pause', label);
    video.addEventListener('error', () => {
      video.classList.remove('ready');
      if (sources?.length) {
        video.removeAttribute('src');
        sync();
      } else {
        failed = true;
        button.hidden = true;
        sync();
      }
    });
    button.addEventListener('click', () => {
      requested = video.paused;
      visible = true;
      sync();
    });

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= .01;
        sync();
      }, { threshold: .01 });
      // Allow fragment navigation to settle before fetching either film.
      if (location.hash && location.hash !== '#main' && document.readyState !== 'complete') {
        window.addEventListener('load', () => requestAnimationFrame(() => observer.observe(section)), { once: true });
      } else {
        observer.observe(section);
      }
    }
    document.addEventListener('visibilitychange', sync);
    function preferencesChanged() {
      if (!automatic()) {
        requested = false;
        sync();
      }
    }
    reduced.addEventListener('change', preferencesChanged);
    connection?.addEventListener?.('change', preferencesChanged);
  }
})();
