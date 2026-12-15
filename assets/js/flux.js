// The stills carry the composition. Fetch a single moving version only on view.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const automatic = () => !reduced.matches && !connection?.saveData && 'IntersectionObserver' in window;
  const compact = matchMedia('(max-width: 800px)');

  for (const section of document.querySelectorAll('[data-flux]')) {
    const name = section.dataset.flux;
    const video = section.querySelector('video');
    const button = section.querySelector('.flux-control');
    const playLabel = button.getAttribute('aria-label');
    const mp4 = video.canPlayType('video/mp4; codecs="avc1.640028"');
    const webm = video.canPlayType('video/webm; codecs="vp9"');
    if (!mp4 && !webm) continue;

    let visible = !('IntersectionObserver' in window);
    let requested = automatic();
    let failed = false;
    let attempt = 0;
    let fallback = !mp4;
    button.hidden = false;
    video.muted = true;

    function label() {
      const playing = !video.paused && !failed;
      button.classList.toggle('playing', playing);
      button.setAttribute('aria-label', playing ? playLabel.replace('再生', '一時停止') : playLabel);
    }

    function sync() {
      const id = ++attempt;
      if (!requested || !visible || document.hidden || failed) {
        video.pause();
        label();
        return;
      }
      if (!video.hasAttribute('src')) {
        const suffix = fallback ? '.webm' : compact.matches ? '-small.mp4' : '.mp4';
        video.src = 'assets/flux/' + name + suffix;
      }
      video.play().catch(error => {
        // A pause or a format switch can cancel a pending play request.
        if (id !== attempt || error.name === 'AbortError') return;
        if (error.name === 'NotAllowedError') requested = false;
        label();
      });
      label();
    }

    video.addEventListener('playing', () => {
      video.classList.add('ready');
      label();
    });
    video.addEventListener('pause', label);
    video.addEventListener('error', () => {
      video.classList.remove('ready');
      if (!fallback && webm) {
        fallback = true;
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
