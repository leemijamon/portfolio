// ==========================================================
// 테스트 시안 : 걸어온 길 — 스크롤하면 캐릭터가 S자 길을 따라 걷는다
// - 길: 정거장 점(.cj__marker)의 실제 위치를 재서 SVG 곡선을 그림 → 반응형에서도 길과 점이 맞음
// - 이동: 화면 55% 높이(읽는 선)에 닿은 길의 지점을 목표로, 캐릭터가 부드럽게 따라감(보간)
// - 걷기: 실제로 움직이는 동안에만 스프라이트 4프레임 반복, 멈추면 서 있는 자세
// - 라이브러리 없이 SVG + requestAnimationFrame 만 사용
// ==========================================================
(() => {
  document.documentElement.classList.add('js');

  const section = document.querySelector('.cj');
  const road = document.getElementById('cj-road');
  if (!section || !road) return;

  const svg = road.querySelector('.cj__path');
  const [pathBase, pathDone, pathDash] = svg.querySelectorAll('path');
  const stops = [...road.querySelectorAll('.cj__stop')];
  const markers = stops.map((s) => s.querySelector('.cj__marker'));
  const walker = road.querySelector('.cj__walker');

  const READ_LINE = 0.55;      // 화면 위에서 55% 지점에 닿은 길까지 걸어감
  const EASE = 0.12;           // 따라가는 부드러움 (작을수록 천천히)
  const REVEAL_AHEAD = 170;    // 정거장 이만큼(px) 앞에서 글이 나타남
  const SPRITE_RATIO = 150 / 328;
  const FOOT = 0.985;          // 스프라이트 칸 높이 중 발바닥 위치

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => reduceQuery.matches || document.documentElement.classList.contains('is-reduced');

  let lut = { len: [], x: [], y: [] };  // 길 위 점 목록 (길이 → 좌표)
  let total = 0;
  let markerLen = [];
  let startLen = 0;
  let cur = 0;          // 캐릭터의 현재 위치(길이)
  let target = 0;       // 목표 위치(길이)
  let raf = 0;
  let lastTs = 0;
  let facingLeft = false;
  let walkDur = 0;
  let built = false;

  // ---------- 길 그리기 ----------
  function build() {
    const box = road.getBoundingClientRect();
    const pts = markers.map((m) => {
      const r = m.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    });

    let d = `M ${pts[0].x} ${pts[0].y - 48} L ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const h = (b.y - a.y) * 0.55;
      d += ` C ${a.x} ${a.y + h} ${b.x} ${b.y - h} ${b.x} ${b.y}`;
    }

    svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    [pathBase, pathDone, pathDash].forEach((p) => p.setAttribute('d', d));

    total = pathBase.getTotalLength();
    const n = Math.ceil(total / 3);
    lut = { len: new Float32Array(n + 1), x: new Float32Array(n + 1), y: new Float32Array(n + 1) };
    for (let i = 0; i <= n; i++) {
      const l = (total * i) / n;
      const p = pathBase.getPointAtLength(l);
      lut.len[i] = l; lut.x[i] = p.x; lut.y[i] = p.y;
    }

    markerLen = pts.map((p) => lenAtY(p.y));
    startLen = markerLen[0];

    pathDone.style.strokeDasharray = `${total} ${total}`;

    target = targetLen();
    if (!built) cur = target;     // 처음엔 현재 스크롤 위치에 바로 세움
    built = true;
    render(0);
    walker.classList.add('is-ready');
  }

  // 길은 위에서 아래로만 내려가므로 y → 길이를 이분 탐색으로 찾음
  function lenAtY(y) {
    const ys = lut.y;
    let lo = 0;
    let hi = ys.length - 1;
    if (y <= ys[0]) return 0;
    if (y >= ys[hi]) return total;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (ys[mid] < y) lo = mid; else hi = mid;
    }
    const t = (y - ys[lo]) / (ys[hi] - ys[lo] || 1);
    return lut.len[lo] + (lut.len[hi] - lut.len[lo]) * t;
  }

  function pointAt(len) {
    const n = lut.len.length - 1;
    const f = Math.max(0, Math.min(n, (len / total) * n));
    const i = Math.floor(f);
    const j = Math.min(n, i + 1);
    const t = f - i;
    return { x: lut.x[i] + (lut.x[j] - lut.x[i]) * t, y: lut.y[i] + (lut.y[j] - lut.y[i]) * t };
  }

  function targetLen() {
    const top = road.getBoundingClientRect().top;
    const y = window.innerHeight * READ_LINE - top;
    return Math.max(startLen, Math.min(total, lenAtY(y)));
  }

  // ---------- 그리기 ----------
  function render(speed) {
    const h = walker.offsetHeight;
    const w = h * SPRITE_RATIO;
    const p = pointAt(cur);
    walker.style.transform = `translate3d(${p.x - w / 2}px, ${p.y - h * FOOT + 4}px, 0)`;

    // 이동 방향에 따라 좌우 반전 (가로로 거의 안 움직이면 이전 방향 유지)
    const ahead = pointAt(Math.min(total, cur + 2));
    const behind = pointAt(Math.max(0, cur - 2));
    const movingDown = target >= cur;
    const dx = movingDown ? ahead.x - p.x : behind.x - p.x;
    if (Math.abs(dx) > 0.15) facingLeft = dx < 0;
    walker.classList.toggle('is-left', facingLeft);

    // 실제로 움직일 때만 걷기. 발걸음 빠르기는 이동 속도에 맞춤 (한 주기 ≈ 키의 1.1배 이동)
    const walking = speed > 6 && !isReduced();
    walker.classList.toggle('is-walking', walking);
    if (walking) {
      const dur = Math.max(0.32, Math.min(0.8, (h * 1.1) / speed));
      if (Math.abs(dur - walkDur) / (walkDur || 1) > 0.15) {
        walkDur = dur;
        walker.style.setProperty('--walk-dur', `${dur.toFixed(2)}s`);
      }
    }

    // 지나온 길 진하게
    pathDone.style.strokeDashoffset = `${total - cur}`;

    // 정거장 상태
    let current = -1;
    stops.forEach((stop, i) => {
      const passed = cur >= markerLen[i] - 6;
      stop.classList.toggle('is-passed', passed);
      if (passed) current = i;
      if (cur >= markerLen[i] - REVEAL_AHEAD) stop.classList.add('is-visible');
    });
    stops.forEach((stop, i) => stop.classList.toggle('is-current', i === current));
    section.classList.toggle('is-arrived', cur >= total - 1);
  }

  function tick(ts) {
    const dt = lastTs ? Math.min(64, ts - lastTs) : 16.7;
    lastTs = ts;
    const prev = cur;

    if (isReduced()) {
      cur = target;
    } else {
      const k = 1 - Math.pow(1 - EASE, dt / 16.7);
      cur += (target - cur) * k;
      if (Math.abs(target - cur) < 0.3) cur = target;
    }

    const speed = (Math.abs(cur - prev) / dt) * 1000; // px/초
    render(speed);

    if (cur !== target) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
      lastTs = 0;
      render(0); // 멈추면 서 있는 자세
    }
  }

  function onScroll() {
    if (!built) return;
    target = targetLen();
    if (!raf) raf = requestAnimationFrame(tick);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  new ResizeObserver(() => build()).observe(road);
  if (document.fonts) document.fonts.ready.then(build);
  build();

  // ---------- 검토 도구 (테스트 전용) ----------
  const size = document.getElementById('lab-size');
  const sizeOut = document.getElementById('lab-size-out');
  const reduce = document.getElementById('lab-reduce');
  const panel = document.getElementById('lab-panel');
  if (panel && window.innerWidth >= 768) panel.open = true; // 모바일에서는 접어 둠(글을 가리지 않게)
  if (size) {
    size.value = Math.round(walker.offsetHeight); // 화면 크기별 기본 키(PC 112 / 태블릿 100 / 모바일 72)
    sizeOut.textContent = size.value;
    size.addEventListener('input', () => {
      section.style.setProperty('--walker-h', `${size.value}px`);
      sizeOut.textContent = size.value;
      render(0);
    });
  }
  if (reduce) {
    reduce.addEventListener('change', () => {
      document.documentElement.classList.toggle('is-reduced', reduce.checked);
      onScroll();
    });
  }
})();
