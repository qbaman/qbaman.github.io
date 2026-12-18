(() => {
  'use strict';
  const canvas = document.querySelector('#track');
  const ctx = canvas.getContext('2d');
  const play = document.querySelector('#play');
  const pause = document.querySelector('#pause');
  const overlay = document.querySelector('#overlay');
  const prompt = document.querySelector('#prompt');
  const scoreLabel = document.querySelector('#score');
  const bestLabel = document.querySelector('#best');
  const menu = document.querySelector('#menuBtn');
  const HEIGHT = 300;
  const birdX = 72;
  const birdRadius = 7;
  const key = 'qbaman-best-flight';
  let best = 0;
  try { best = Number(localStorage.getItem(key)) || 0; } catch {}
  bestLabel.textContent = best;

  let width, scale;
  let y = 144, velocity = 0, distance = 0, score = 0;
  function firstRing() {
    return { x: birdX + 167, y: 144, radius: 50, passed: false };
  }
  let rings = [firstRing()], lastTime, frame;
  let state = 'ready';

  function polygon(fill, points) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }

  function skyline(offset, spacing, base, color) {
    const first = Math.floor(offset / spacing);
    for (let i = first; i <= first + width / spacing + 1; i++) {
      const x = i * spacing - offset;
      const top = base - 18 * (1 + Math.sin(i * 1.73));
      ctx.fillStyle = color;
      ctx.fillRect(x, top, spacing - 3, HEIGHT - top);
      polygon(color, [[x + 4,top],[x + 4,top - 6],[x + spacing - 12,top - 6],[x + spacing - 12,top]]);
      if (i % 3 === 0) {
        ctx.fillStyle = '#62626a';
        ctx.fillRect(x + 8, top + 7, 3, 2);
      }
    }
  }
  function draw() {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = '#0b0b10';
    ctx.fillRect(0, 0, width, HEIGHT);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = i % 4 ? '#434349' : '#a0a0aa';
      ctx.fillRect(((i*167-distance*.05)%width+width)%width, (i*37+22)%230, 1.4, 1.4);
    }
    ctx.fillStyle = '#d4d4dc';
    ctx.beginPath();
    ctx.arc(width*.72, 57, 18, 0, Math.PI*2);
    ctx.fill();
    ctx.fillStyle = '#0b0b10';
    ctx.beginPath();
    ctx.arc(width*.72-7, 51, 17, 0, Math.PI*2);
    ctx.fill();
    skyline(distance*.13, 49, 260, '#1b1b23');
    skyline(distance*.30, 38, 279, '#2b2b33');
    for (const ring of rings) {
      const x = ring.x - distance;
      ctx.save();
      ctx.strokeStyle = ring.passed ? '#686871' : '#eeeef8';
      ctx.lineWidth = 3;
      ctx.shadowBlur = ring.passed ? 0 : 10;
      ctx.shadowColor = '#eeeefa';
      ctx.beginPath();
      ctx.ellipse(x, ring.y, 12, ring.radius, .06, 0, Math.PI*2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(birdX,y);
    ctx.rotate(Math.max(-.47,Math.min(.75,velocity/420)));
    const wing = Math.max(-23,Math.min(9,velocity*.1));
    polygon('#c9c9d3',[[-24,8],[-5,-1],[11,-6],[21,-3],[12,0],[1,8],[-10,7]]);
    polygon('#fafafa',[[-3,4],[-17,wing],[8,-3]]);
    polygon('#81818a',[[-3,4],[8,-3],[0,7]]);
    ctx.restore();
  }
  function resize() {
    const rect = canvas.getBoundingClientRect();
    const unit = rect.height / HEIGHT;
    width = rect.width / unit;
    scale = unit * Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(HEIGHT * scale);
    draw();
  }
  let runNumber = 0;
  function finish() {
    state = 'over';
    if (score > best) {
      best = score;
      bestLabel.textContent = best;
      try { localStorage.setItem(key,String(best)); } catch {}
    }
    prompt.textContent = score + (score === 1 ? ' ring' : ' rings');
    play.textContent = 'fly again';
    pause.disabled = true;
    overlay.hidden = false;
    const finishedRun = runNumber;
    window.QbamanLeaderboard?.offer('flight', score, () => state === 'over' && finishedRun === runNumber);
  }
  function tick(now) {
    const dt = Math.min((now-lastTime)/1000,.032);
    lastTime = now;
    // Gain speed quickly in the opening rings, then approach 247 units per second.
    const speed = 137 + 110 * score / (score + 7);
    distance += speed * dt;
    velocity += 455*dt;
    y += velocity*dt;
    let missed = y < birdRadius || y > HEIGHT-birdRadius;
    for (const ring of rings) {
      if (!ring.passed && ring.x-distance <= birdX) {
        if (Math.abs(y-ring.y) + birdRadius > ring.radius) { missed = true; break; }
        ring.passed = true;
        scoreLabel.textContent = ++score;
      }
    }
    rings = rings.filter(ring => ring.x-distance > -20);
    let last = rings[rings.length-1];
    while (last.x-distance < width+30) {
      last = {x:last.x+190, y:Math.max(62,Math.min(HEIGHT-65,last.y+(Math.random()-.5)*108)),
              radius:Math.max(32,49-score*.65), passed:false};
      rings.push(last);
    }
    draw();
    if (missed) finish();
    else frame = requestAnimationFrame(tick);
  }
  function start() {
    if (state === 'running' || menu.getAttribute('aria-expanded') === 'true') return;
    if (state !== 'paused') {
      runNumber++;
      score = distance = 0;
      scoreLabel.textContent = 0;
      y = 145;
      velocity = -135;
      rings = [firstRing()];
    }
    state = 'running';
    overlay.hidden = true;
    pause.disabled = false;
    canvas.focus({preventScroll:true});
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function halt() {
    if (state !== 'running') return;
    state = 'paused';
    cancelAnimationFrame(frame);
    prompt.textContent = 'paused';
    play.textContent = 'resume';
    overlay.hidden = false;
    pause.disabled = true;
  }
  function flap() { if (state === 'running') velocity = -166; }
  play.addEventListener('click',start);
  pause.addEventListener('click',()=>{halt();play.focus();});
  canvas.addEventListener('pointerdown',event=>{event.preventDefault();flap();});
  document.addEventListener('keydown',event=>{
    if (menu.getAttribute('aria-expanded')==='true' || event.target.closest('button,a')) return;
    if (['Space','ArrowUp'].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) { if (state==='running') flap(); else start(); }
    }
  });
  new MutationObserver(()=>{if (menu.getAttribute('aria-expanded')==='true') halt();})
    .observe(menu,{attributes:true,attributeFilter:['aria-expanded']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) halt();});
  window.addEventListener('pagehide',halt);
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
