// ==========================================================
// main.js
// ==========================================================

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// S01-1 hero-greeting : "안녕하세요!" 한 번 타이핑 (약 1.2초)
//   - 화면 읽기 프로그램은 .sr-only 문장을 읽음 (타이핑 글자는 aria-hidden)
//   - 동작 줄이기 설정이면 처음부터 전체 노출
const typingEl = document.querySelector('[data-typing]');

if (typingEl && !reduceMotion) {
  const greeting = typingEl.closest('.hero__greeting');
  const chars = Array.from(typingEl.textContent.trim());
  const total = 1200; // ms
  const step = total / chars.length;
  let index = 0;

  typingEl.textContent = '';
  greeting.classList.add('is-typing');

  const type = () => {
    index += 1;
    typingEl.textContent = chars.slice(0, index).join('');

    if (index < chars.length) {
      window.setTimeout(type, step);
    } else {
      greeting.classList.remove('is-typing');
    }
  };

  window.setTimeout(type, 300); // 첫 화면이 그려진 뒤 시작
}

// S01-4 hero-visual : 히어로가 화면 밖이면 반복 모션 정지
const heroVisual = document.getElementById('hero-visual');

if (heroVisual && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    heroVisual.classList.toggle('is-paused', !entry.isIntersecting);
  });
  observer.observe(heroVisual);
}
