// ==========================================================
// main.js
// ==========================================================

// S01-4 hero-visual : 히어로가 화면 밖이면 반복 모션 정지
const heroVisual = document.getElementById('hero-visual');

if (heroVisual && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    heroVisual.classList.toggle('is-paused', !entry.isIntersecting);
  });
  observer.observe(heroVisual);
}
