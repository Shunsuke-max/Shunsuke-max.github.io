// A native fragment can arrive before the first IntersectionObserver delivery.
export function whenApproaching(element, isScene, load) {
    if (!('IntersectionObserver' in window) || isScene()) {
        load();
        return;
    }
    let started = false;
    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) start();
    }, { rootMargin: '680px 0px' });
    function onHashChange() {
        if (isScene()) start();
    }
    function start() {
        if (started) return;
        started = true;
        observer.disconnect();
        window.removeEventListener('hashchange', onHashChange);
        load();
    }
    window.addEventListener('hashchange', onHashChange);
    observer.observe(element);
}
