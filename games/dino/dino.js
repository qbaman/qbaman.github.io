(() => {
  'use strict';
  const canvas = document.querySelector('#track');
  const ctx = canvas.getContext('2d');
  const overlay = document.querySelector('#overlay');
  const prompt = document.querySelector('#prompt');
  const play = document.querySelector('#play');
  const pause = document.querySelector('#pause');
  const distance = document.querySelector('#distance');
  const record = document.querySelector('#best');
  const menu = document.querySelector('#menuBtn');
  const storageKey = 'qbaman-best-dino';
  let best = 0;
  try { best = Number(localStorage.getItem(storageKey)) || 0; } catch {}
  record.textContent = best + ' m';

  const runnerX = 54;
  let width, height, ground, scale;
  let state = 'ready';
  let travel = 0;
  let altitude = 0;
  let velocity = 0;
  let nextRock = 0;
  let rocks = [];
  let lastTime = 0;
  let frame;
  function polygon(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  }
  function ridge(color, base, amplitude, offset) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 6; x += 6) {
      const t = (x + offset) / 85;
      ctx.lineTo(x, base - amplitude * Math.abs(Math.sin(t) + .37 * Math.sin(2.8*t)));
    }
    ctx.lineTo(width + 6, height);
    ctx.fill();
  }
  const body = new Path2D('M-35 -14 Q-23 -12 -17 -23 Q-7 -38 9 -28 L11 -40 L19 -33 L23 -40 L24 -30 L37 -36 L32 -25 L40 -25 L33 -15 Q29 -10 17 -14 Q4 -5 -14 -12 Q-24 -9 -35 -14Z');
  function runner() {
    const phase = travel / 11;
    const stride = altitude > 0 ? 3 : Math.sin(phase) * 5;
    ctx.save();
    ctx.translate(runnerX, ground - altitude);
    ctx.lineCap = 'round';
    for (const [hip, swing, color] of [[-9,-stride,'#888'],[11,stride,'#888'],[-13,stride,'#eee'],[7,-stride,'#eee']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hip,-16);
      ctx.lineTo(hip+swing,-7);
      ctx.lineTo(hip+swing*1.4+2,-2-Math.max(0,swing*.55));
      ctx.stroke();
    }
    ctx.fillStyle = '#eee';
    ctx.fill(body);
    polygon('#9b9b9b',[[9,-28],[13,-36],[20,-30],[17,-17]]);
    ctx.fillStyle = '#161616';
    ctx.beginPath();
    ctx.arc(26,-23,1.7,0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
  function draw() {
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0,0,width,height);
    for (let i=0;i<54;i++) {
      ctx.fillStyle = i%3 ? '#55555a' : '#a2a2a5';
      ctx.fillRect(((i*179-travel*.018)%width+width)%width,(i*43+12)%(ground*.74),1.2,1.2);
    }
    const moonX = width*.74, moonY = height*.25;
    const halo = ctx.createRadialGradient(moonX,moonY,8,moonX,moonY,52);
    halo.addColorStop(0,'#ffffff1c');
    halo.addColorStop(1,'#ffffff00');
    ctx.fillStyle=halo;
    ctx.fillRect(moonX-52,moonY-52,104,104);
    ctx.beginPath();
    ctx.arc(moonX,moonY,15,0,2*Math.PI);
    ctx.fillStyle='#c4c4c8';
    ctx.fill();
    ridge('#19191c',ground-16,37,travel*.12);
    ridge('#28282b',ground-5,18,travel*.30+58);
    ctx.fillStyle='#161618';
    ctx.fillRect(0,ground,width,height-ground);
    ctx.fillStyle='#77777b';
    ctx.fillRect(0,ground,width,1);
    for(let x=-(travel%51);x<width;x+=51) {
      ctx.fillStyle='#424246';
      ctx.fillRect(x,ground+8,13,1);
      ctx.fillRect(x+18,ground+17,4,1);
    }
    for (const rock of rocks) {
      const x=rock.x-travel, h=rock.h, w=rock.w;
      polygon('#d3d3d8',[[x,ground],[x+w*.12,ground-h*.58],[x+w*.62,ground-h],[x+w,ground]]);
      polygon('#727278',[[x+w*.12,ground-h*.58],[x+w*.62,ground-h],[x+w*.53,ground],[x,ground]]);
      polygon('#a6a6ad',[[x+w*.57,ground],[x+w*.92,ground-h*.49],[x+w,ground]]);
    }
    runner();
  }
  function resize() {
    const rect=canvas.getBoundingClientRect();
    const unit=Math.min(rect.height/208,rect.width/420);
    const dpr=Math.min(window.devicePixelRatio||1,2);
    canvas.width=Math.round(rect.width*dpr);
    canvas.height=Math.round(rect.height*dpr);
    width=rect.width/unit;
    height=rect.height/unit;
    ground=height-27;
    scale=dpr*unit;
    draw();
  }
  function finish() {
    state='over';
    const score=Math.floor(travel/12);
    if(score>best) {
      best=score;
      record.textContent=best+' m';
      try { localStorage.setItem(storageKey,String(best)); } catch {}
    }
    prompt.textContent='run ended · '+score+' m';
    play.textContent='play again';
    pause.disabled=true;
    overlay.hidden=false;
    if(window.QbamanLeaderboard) window.QbamanLeaderboard.offer('dino',score);
  }
  function step(now) {
    const dt=Math.min((now-lastTime)/1000,.032);
    lastTime=now;
    const speed=Math.min(362,195+travel*.008);
    travel+=speed*dt;
    velocity-=790*dt;
    altitude=Math.max(0,altitude+velocity*dt);
    if (!altitude) velocity=0;
    while(nextRock<travel+width+50) {
      rocks.push({x:nextRock,w:18+Math.random()*12,h:20+Math.random()*10});
      nextRock+=speed*(1.25+Math.random()*.5)+55;
    }
    rocks=rocks.filter(rock=>rock.x+rock.w>travel);
    distance.textContent=Math.floor(travel/12)+' m';
    draw();
    if(rocks.some(rock=>rock.x-travel+4<runnerX+19 && rock.x-travel+rock.w-4>runnerX-12 && altitude+4<rock.h)) {
      finish();
      return;
    }
    frame=requestAnimationFrame(step);
  }
  function startOrResume() {
    if(state==='running' || menu.getAttribute('aria-expanded')==='true') return;
    if(state!=='paused') {
      travel=altitude=velocity=0;
      nextRock=runnerX+335;
      rocks=[];
      distance.textContent='0 m';
    }
    state='running';
    overlay.hidden=true;
    pause.disabled=false;
    canvas.focus({preventScroll:true});
    lastTime=performance.now();
    frame=requestAnimationFrame(step);
  }
  function halt() {
    if(state!=='running') return;
    cancelAnimationFrame(frame);
    state='paused';
    prompt.textContent='paused';
    play.textContent='resume';
    overlay.hidden=false;
    pause.disabled=true;
  }
  function jump() {
    if(state==='running' && altitude===0) velocity=307;
  }
  play.addEventListener('click',startOrResume);
  pause.addEventListener('click',()=>{halt();play.focus();});
  canvas.addEventListener('pointerdown',event=>{event.preventDefault();jump();});
  document.addEventListener('keydown',event=>{
    if(menu.getAttribute('aria-expanded')==='true' || event.target.closest('a,button')) return;
    if(event.code==='Space' || event.code==='ArrowUp') {
      event.preventDefault();
      if(event.repeat) return;
      if(state==='running') jump(); else startOrResume();
    }
  });
  new MutationObserver(()=>{if(menu.getAttribute('aria-expanded')==='true') halt();})
    .observe(menu,{attributes:true,attributeFilter:['aria-expanded']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) halt();});
  window.addEventListener('pagehide',halt);
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
