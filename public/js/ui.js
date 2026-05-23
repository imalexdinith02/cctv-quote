/** Shared UI: brand logo, scroll animations, smooth panels */
async function loadBrandLogo(imgEl, fallbackEl) {
  if (!imgEl) return;
  try {
    const res = await fetch('/api/assets/public');
    const data = await res.json();
    if (data.assets?.logo) {
      imgEl.src = data.assets.logo + '?t=' + Date.now();
      imgEl.classList.remove('hidden');
      if (fallbackEl) fallbackEl.classList.add('hidden');
      return;
    }
  } catch {
    /* use fallback paths */
  }
  imgEl.src = '/assets/1.jpg?t=' + Date.now();
  imgEl.onerror = () => {
    imgEl.src = '/assets/1.png?t=' + Date.now();
    imgEl.onerror = () => {
      imgEl.src = '/assets/1.svg';
    };
  };
  imgEl.classList.remove('hidden');
  if (fallbackEl) fallbackEl.classList.add('hidden');
}

function initScrollReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('revealed');
          observer.unobserve(e.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -40px 0px' }
  );
  document.querySelectorAll('.reveal-on-scroll').forEach((el) => observer.observe(el));
}

function initSmoothScrollPanels() {
  document.querySelectorAll('.panel-scroll').forEach((el) => {
    el.style.scrollBehavior = 'smooth';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initScrollReveal();
  initSmoothScrollPanels();
});
