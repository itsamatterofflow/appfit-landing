(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motionQuery.matches;

  /* Smooth line + area path through a list of values */
  function paths(vals, w, h) {
    const mn = Math.min(...vals), mx = Math.max(...vals), n = vals.length;
    const pts = vals.map((v, i) => [i * w / (n - 1), h - 12 - (v - mn) / ((mx - mn) || 1) * (h - 36)]);
    const f = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
    let d = 'M' + f(pts[0]);
    for (let i = 0; i < n - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += ' C' + [c1, c2, p2].map(f).join(' ');
    }
    return { line: d, area: d + ' L' + w + ' ' + h + ' L0 ' + h + ' Z' };
  }

  /* ---------- Hero: time range switcher ---------- */
  const RANGES = {
    '1D': { vals: [14, 22, 18, 27, 24, 33, 29, 41], total: 208, delta: '12%', label: 'Today, by 3-hour block' },
    '1W': { vals: [150, 172, 160, 195, 181, 166, 207, 232], total: 1284, delta: '8%', label: 'Jan 1 to Jan 7, 2026' },
    '1M': { vals: [910, 1020, 980, 1180, 1120, 1260, 1390, 1460], total: 5320, delta: '21%', label: 'Last 4 weeks' }
  };
  const totalEl = $('#range-total');
  let shown = 1284, raf = 0;

  function drawChart(key) {
    const p = paths(RANGES[key].vals, 400, 140);
    $('#chart-line').setAttribute('d', p.line);
    $('#chart-area').setAttribute('d', p.area);
  }

  function setRange(key) {
    const r = RANGES[key];
    $$('#ranges button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === key)));
    $('#range-label').textContent = r.label;
    $('#range-delta').textContent = r.delta;
    drawChart(key);
    cancelAnimationFrame(raf);
    const from = shown, to = r.total;
    if (reduced()) { shown = to; totalEl.textContent = to.toLocaleString('en-US'); return; }
    const t0 = performance.now(), dur = 700;
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      shown = Math.round(from + (to - from) * e);
      totalEl.textContent = shown.toLocaleString('en-US');
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  $$('#ranges button').forEach(b => b.addEventListener('click', () => setRange(b.dataset.range)));
  drawChart('1W');

  /* ---------- Hero: mockup tilts toward the pointer ---------- */
  const stage = $('#stage'), mock = $('#mock');
  stage.addEventListener('mousemove', (e) => {
    if (reduced()) return;
    const r = stage.getBoundingClientRect();
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 8;
    const rx = -((e.clientY - r.top) / r.height - 0.5) * 6;
    mock.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  });
  stage.addEventListener('mouseleave', () => { mock.style.transform = ''; });

  /* ---------- Ticker: duplicate items for a seamless loop ---------- */
  const track = $('#ticker');
  $$('li', track).forEach(li => {
    const c = li.cloneNode(true);
    c.setAttribute('aria-hidden', 'true');
    track.appendChild(c);
  });

  /* ---------- How it works: tabs that advance on their own ---------- */
  const grid = $('#how-grid');
  const tabs = $$('[role="tab"]', grid);
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  let step = 0, timer = 0, paused = false;

  function goStep(i, focus) {
    step = i;
    tabs.forEach((t, j) => {
      const on = j === i;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
      // restart the progress bar animation on the newly selected tab
      const bar = $('.progress', t);
      bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
    });
    if (focus) tabs[i].focus();
  }

  function restart() {
    clearInterval(timer);
    grid.classList.toggle('static', reduced());
    if (reduced()) return;
    timer = setInterval(() => { if (!paused && !document.hidden) goStep((step + 1) % tabs.length); }, 6000);
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { goStep(i); restart(); });
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (k) { e.preventDefault(); goStep((i + k + tabs.length) % tabs.length, true); restart(); }
      if (e.key === 'Home') { e.preventDefault(); goStep(0, true); restart(); }
      if (e.key === 'End') { e.preventDefault(); goStep(tabs.length - 1, true); restart(); }
    });
  });
  const pause = () => { paused = true; grid.classList.add('paused'); };
  const resume = () => { paused = false; grid.classList.remove('paused'); };
  grid.addEventListener('mouseenter', pause);
  grid.addEventListener('mouseleave', resume);
  grid.addEventListener('focusin', pause);
  grid.addEventListener('focusout', (e) => { if (!grid.contains(e.relatedTarget)) resume(); });

  // Step 1: focus chips (pick one)
  const chips = $$('#chips .chip');
  chips.forEach(c => c.addEventListener('click', () => chips.forEach(o => o.setAttribute('aria-pressed', String(o === c)))));

  // Step 2: connect toggles
  $$('#panel-1 .source').forEach(src => {
    const btn = $('.connect', src), desc = $('.source-desc', src);
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? 'Connected ✓' : 'Connect';
      desc.textContent = on ? 'Connected. Events are syncing.' : desc.dataset.desc;
    });
  });

  restart();
  motionQuery.addEventListener?.('change', restart);

  /* ---------- Timeline: slider through time with AppFit ---------- */
  const ERAS = [
    { label: 'First time', title: 'Your first visit', body: 'Pick a focus and connect a source. AppFit suggests metrics to start with while your data loads.', bars: [0,0,0,0,0,0,0,0,0,0,0,0], avg: '0', range: 'No data yet', start: 'Week 1', end: 'Week 12', empty: true },
    { label: '1 day', title: 'After one day', body: 'Your first numbers land. Today sits next to your focus, so you know the setup worked.', bars: [0,0,0,0,0,0,0,0,0,0,0,36], avg: '182', range: 'Since today', start: 'Week 1', end: 'Week 12', empty: false },
    { label: '1 week', title: 'After one week', body: 'Trends start to show. Your summary points out what went up, what went down and who changed what.', bars: [0,0,0,0,0,48,62,55,70,58,76,82], avg: '1,284', range: 'Last 7 days', start: 'Day 1', end: 'Day 7', empty: false },
    { label: '1 year', title: 'After one year', body: 'Compare any month to the same month last year. Goals and history help the team plan what comes next.', bars: [44,52,49,61,57,66,72,63,78,84,80,95], avg: '5,320', range: 'Last 12 months', start: 'Jan', end: 'Dec', empty: false }
  ];
  const slider = $('#era'), eraBtns = $$('#eras .era-btn'), barEls = $$('#bars > span');
  const replay = (el) => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = 'rise-in .5s cubic-bezier(.22,1,.36,1)'; };

  function setEra(i, animate) {
    const e = ERAS[i];
    slider.value = i;
    slider.setAttribute('aria-valuetext', e.label);
    eraBtns.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    $('#era-label').textContent = e.label;
    $('#era-title').textContent = e.title;
    $('#era-body').textContent = e.body;
    $('#era-range').textContent = e.range;
    $('#era-avg').textContent = e.avg;
    $('#era-start').textContent = e.start;
    $('#era-end').textContent = e.end;
    $('#bars').setAttribute('aria-label', `Bar chart of new installs, ${e.range.toLowerCase()}, average ${e.avg}`);
    $('#bars-empty').hidden = !e.empty;
    barEls.forEach((b, j) => {
      b.style.transitionDelay = j * 35 + 'ms';
      b.style.height = Math.max(e.bars[j], 0.5) + '%';
    });
    if (animate && !reduced()) replay($('#era-card'));
  }
  slider.addEventListener('input', () => setEra(Number(slider.value), true));
  eraBtns.forEach((b, i) => b.addEventListener('click', () => setEra(i, true)));
  setEra(2, false);

  /* ---------- Mobile: phone sparkline ---------- */
  const ph = paths([3, 5, 4, 6, 5, 4, 8, 11], 400, 140);
  $('#phone-line').setAttribute('d', ph.line);
  $('#phone-area').setAttribute('d', ph.area);
})();
