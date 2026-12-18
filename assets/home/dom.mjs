const one = (s, c = document) => c.querySelector(s),
  all = (s, c = document) => Array.from(c.querySelectorAll(s));
const reduce = matchMedia('(prefers-reduced-motion: reduce)'),
  phone = matchMedia('(max-width:760px)');
const watch = (el, fn, margin = '250px') => {
  if (!('IntersectionObserver' in window)) {
    fn();
    return;
  }
  const ob = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        ob.disconnect();
        fn();
      }
    },
    { rootMargin: margin }
  );
  ob.observe(el);
};

export { one, all, reduce, phone, watch };
