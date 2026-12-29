// The opening: a flat map, the drop into the street, then the headline. After that a second film loops.
const hero = document.querySelector('.hero'), intro = hero.querySelector('.intro'), loop = hero.querySelector('.loop');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let started = false, over = false;
const speak = () => hero.classList.remove('opening');
const settle = () => {
  if (over) return; over = true; speak(); if (calm) return intro.remove();
  loop.addEventListener('playing', () => intro.remove(), { once: true }); loop.play().catch(() => intro.remove());
  new IntersectionObserver(([e]) => { if (e.isIntersecting) loop.play().catch(() => {}); else loop.pause(); }).observe(hero);
};
if (calm) settle();
else {
  intro.addEventListener('playing', () => { started = true; hero.classList.add('rolling'); }, { once: true });
  intro.addEventListener('timeupdate', () => { if (intro.currentTime > 5.1) speak(); });
  intro.addEventListener('ended', settle); intro.addEventListener('error', settle);
  intro.play().catch(settle);
  setTimeout(() => { if (!started) settle(); }, 3000);
  addEventListener('scroll', speak, { once: true, passive: true });
  if (!intro.paused && intro.currentTime > 0) { started = true; hero.classList.add('rolling'); }
}
