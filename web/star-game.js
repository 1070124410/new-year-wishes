// A round runs on visible play time. Positions and hit times survive a resize.
const ROUND = 20;
const TAU = Math.PI * 2;
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));

const template = `
  <style>
    :host{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden;
      color:#fff2d3;background:linear-gradient(#11163999,#191f5622 60%,#13194fad),#10163c url("./sky.webp") center bottom/cover;
      font:16px/1.5 "PingFang SC","Microsoft Yahei",system-ui,sans-serif;user-select:none;-webkit-user-select:none;
      -webkit-tap-highlight-color:transparent;touch-action:none;overscroll-behavior:none}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    .stage{position:relative;width:min(100%,max(340px,70vh),540px);height:100%;overflow:hidden;
      background:linear-gradient(90deg,#14174740,transparent 13% 87%,#14174740)}
    canvas{display:block;position:absolute;width:100%;height:100%;inset:0;touch-action:none;cursor:crosshair;outline:none}
    header{position:absolute;top:calc(env(safe-area-inset-top,0px) + 10px);inset-inline:18px;
      display:flex;align-items:center;gap:18px;pointer-events:none;padding-bottom:10px;font-variant-numeric:tabular-nums;text-shadow:0 2px 8px #091039}
    header div{display:flex;align-items:center;gap:8px}
    header strong{font-size:23px;line-height:1}
    header svg{width:25px;height:25px}
    header i{height:3px;position:absolute;inset: auto 0 0;border-radius:4px;background:#e5deff33;overflow:hidden}
    header b{display:block;height:100%;background:#ffe0a1;transform-origin:left}
    button{cursor:pointer;border-radius:30px;color:inherit;font:inherit;font-weight:600;background:#1a214a9c;border:1px solid #ffefce66;height:48px}
    button:focus-visible{outline:3px solid #fff8e1;outline-offset:3px}
    button:active{transform:scale(.97)}
    #exit{display:grid;place-items:center;pointer-events:auto;width:44px;height:44px;margin-left:auto}
    #exit svg{width:20px;height:20px}
    .intro,.end{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;
      align-items:center;gap:9px;text-shadow:0 2px 12px #0a143b;text-align:center;pointer-events:none}
    .intro{padding-bottom:9vh}
    h2,p{margin:0}
    h2{font:700 clamp(30px,6vh,45px)/1.4 "Songti SC",SimSun,serif;letter-spacing:.08em;text-indent:.08em}
    .intro p{color:#fff4df;font-weight:500}
    .intro h2{font:normal clamp(36px,7vh,58px)/1.25 Wish,"Songti SC",serif}
    .intro small{font-size:14px;color:#ffdc9a}
    .end{background:radial-gradient(ellipse,#111a48dc 0%,#141a48a1 48%,transparent 79%);pointer-events:auto}
    .end nav{display:flex;gap:12px;margin-top:20px}
    .end button{min-width:116px;padding:0 18px}
    #write{color:#511d21;background:linear-gradient(#ffdf96,#ffad66);border-color:#ffe2a9}
    .floor{position:absolute;bottom:calc(20px + env(safe-area-inset-bottom,0px));visibility:hidden}
    @media(min-width:550px){.stage{box-shadow:0 0 200px 150px #060e2c66;border-inline:1px solid #e6c3a324}}
    .keyboard{display:none}
    @media(pointer:fine){.keyboard{display:inline}.touch{display:none}}
    @media(max-height:495px){header{padding-bottom:4px;top:calc(env(safe-area-inset-top,0px) + 2px)}
      .intro,.end{padding:0;gap:2px}.end nav{margin-top:10px}.floor{bottom:env(safe-area-inset-bottom,0px)}}
  </style>
  <div class="stage" role="dialog" aria-modal="true" aria-label="接星星">
    <canvas tabindex="0" aria-label="左右拖动或用左右方向键移动纸船，接住星星，连续三颗点亮烟花。"></canvas>
    <div class="floor"></div>
    <div class="intro">
      <h2>接星星</h2>
      <p><span class="touch">左右滑动</span><span class="keyboard">拖动或按左右方向键</span>，让纸船接住星星</p>
      <small>连续接住 3 颗，点亮烟花</small>
    </div>
    <div class="end" hidden>
      <h2 aria-live="polite"></h2><p></p>
      <nav><button id="retry" type="button">再玩一次</button><button id="write" type="button">去许愿</button></nav>
    </div>
    <header>
      <div><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2l3.2 6.35L22 9.5l-5 5 1.2 7L12 18l-6.2 3.5 1.2-7-5-5 6.8-1.15z" fill="#ffcd65" stroke="#fff1aa" stroke-width="2" stroke-linejoin="round"/></svg><strong id="score">0</strong></div>
      <div role="timer"><strong id="time">20</strong>秒</div>
      <button id="exit" type="button" aria-label="退出接星星"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M5 19L19 5"/></svg></button>
      <i><b></b></i>
    </header>
  </div>
`;

// Deterministic lanes make it possible to improve a run. Distances stay
// reachable by keyboard even during the quicker final section.
function sequence() {
  const lanes = [.27,.68,.42,.19,.53,.78,.42,.64,.30,.13,.45,.72,.47,.84,.62,.28,.51,.77,.42,.17,.48,.70,.37,.15,.51,.82,.62,.39,.67];
  return lanes.map((lane, i) => ({
    lane, due: 1.28 + i * .83 - .0062 * i * i, spin: i * 1.69, caught:false
  }));
}

export function startGame(container, onExit, onWrite) {
  const host = document.createElement('div');
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = template;
  container.append(host);
  const find = s => root.querySelector(s);
  const canvas = find('canvas'), ctx = canvas.getContext('2d');
  const intro = find('.intro'), end = find('.end'), bar = find('header b');
  const counter = find('#score'), timer = find('#time');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const events = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal:events.signal });
  let w, h, scale, water, top;
  let mode, time, last, score, chain, longest, boat, goal, press, kick, toast, stars;
  let frame = 0;
  const keys = new Set(), sparks = [];
  const resize = () => {
    w = canvas.clientWidth; h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    scale = Math.min(w / 390, h / 490, 1.32);
    top = find('header').offsetTop + find('header').offsetHeight + 18 * scale;
    water = find('.floor').offsetTop - 65 * scale;
    if (mode) draw(0);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function release() {
    if (press != null && canvas.hasPointerCapture(press)) canvas.releasePointerCapture(press);
    press = null;
    keys.clear();
  }
  function cleanup() {
    if (events.signal.aborted) return;
    events.abort();
    release();
    cancelAnimationFrame(frame);
    observer.disconnect();
    host.remove();
  }
  function reset() {
    cancelAnimationFrame(frame);
    release();
    stars = sequence();
    sparks.length = 0;
    toast = null;
    goal = boat = .5;
    kick = score = time = chain = longest = 0;
    counter.textContent = '0'; timer.textContent = String(ROUND);
    end.hidden = true; intro.hidden = false;
    mode = 'ready';
    last = performance.now();
    frame = requestAnimationFrame(loop);
    canvas.focus({preventScroll:true});
  }
  function begin() {
    if (mode !== 'ready') return;
    mode = 'play';
    intro.hidden = true;
    last = performance.now();
  }
  function complete() {
    mode = 'done';
    release();
    end.hidden = false;
    find('.end h2').textContent = '接住了 ' + score + ' 颗星';
    find('.end p').textContent = longest >= 3 ? '最高 ' + longest + ' 连击，愿星光照亮新年' :
      score ? '再试试连着接住三颗星吧' : '看准落点，提前把纸船移过去';
    find('#retry').focus({preventScroll:true});
  }
  function move(e) {
    goal = clamp((e.clientX - canvas.getBoundingClientRect().left) / w, 0, 1);
  }
  listen(canvas,'pointerdown',e => {
    if (press != null || mode === 'done' || e.button !== 0) return;
    begin(); press = e.pointerId;
    canvas.setPointerCapture(press);
    move(e);
  });
  listen(canvas,'pointermove',e => { if (press === e.pointerId) move(e); });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    listen(canvas,type,e => { if (e.pointerId === press) press = null; });
  }
  listen(window,'keydown',e => {
    if (mode !== 'done' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      begin();
      // A short keystroke may be released between two animation frames.
      if (!keys.has(e.key)) goal += e.key === 'ArrowLeft' ? -.065 : .065;
      keys.add(e.key);
    }
    if (e.key === 'Tab') {
      const nodes = mode === 'done' ? [find('#retry'),find('#write'),find('#exit')] : [canvas,find('#exit')];
      e.preventDefault();
      nodes[(nodes.indexOf(root.activeElement) + (e.shiftKey ? -1 : 1) + nodes.length) % nodes.length].focus();
    }
  });
  listen(window,'keyup',e => keys.delete(e.key));
  listen(window,'blur', release);
  listen(document,'visibilitychange',() => { release(); last = performance.now(); });
  listen(find('#exit'),'click',() => { cleanup(); onExit(); });
  listen(find('#write'),'click',() => { cleanup(); onWrite(); });
  listen(find('#retry'),'click',() => { reset(); begin(); });

  function burst(x,y,big,color) {
    if (reduced) return;
    const total = big ? 48 : 12;
    for (let i=0; i<total; i++) {
      const angle = TAU * i / total;
      const speed = (.6 + Math.random() * .6) * (big ? 176 : 77);
      sparks.push({x,y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-34,
        age:0,life:big ? 1.08 : .5,color:i%3 ? color : '#ffefbd'});
    }
  }
  function catchStar(star) {
    score++; chain++;
    longest = Math.max(chain, longest);
    counter.textContent = String(score);
    star.caught = true; kick = 1;
    toast = {at:time, x:star.lane, message:chain > 1 ? chain + ' 连击' : '+1'};
    burst(star.lane*w,water-24*scale,false,'#ffc64a');
    if (chain%3 === 0) {
      burst(w*.29,top+(water-top)*.25,true,'#ff966c');
      burst(w*.73,top+(water-top)*.38,true,'#ffce6f');
    }
  }
  function update(dt) {
    const prev = time;
    time = Math.min(ROUND, time+dt);
    const edge = 46 * scale / w;
    if (keys.size) goal += (Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'))) * dt * 1.16;
    goal = clamp(goal, edge, 1-edge);
    const from = boat;
    boat += (goal-boat)*(1-Math.exp(-33*dt));
    kick = Math.max(0,kick-dt*4.8);
    for (const star of stars) {
      if (star.due <= prev || star.due > time) continue;
      // Interpolate to the actual crossing inside the frame, including on slow devices.
      const at = from + (boat-from)*(star.due-prev)/dt;
      if (Math.abs(at - star.lane)*w <= 51*scale) catchStar(star);
      else chain = 0;
    }
    const left = String(Math.ceil(ROUND - time));
    if (timer.textContent !== left) timer.textContent = left;
    for (let i=sparks.length-1;i>=0;i--) {
      const p = sparks[i];
      p.age += dt;
      if (p.age >= p.life) { sparks.splice(i,1); continue; }
      p.vx *= Math.exp(-dt); p.vy += dt * 100;
      p.x += p.vx * dt * scale; p.y += p.vy * dt * scale;
    }
    if (time >= ROUND) complete();
  }
  function polygon(fill, ...coords) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.moveTo(coords[0],coords[1]);
    for (let i=2;i<coords.length;i+=2) ctx.lineTo(coords[i],coords[i+1]);
    ctx.closePath(); ctx.fill();
  }
  function glow(radius, color) {
    const g = ctx.createRadialGradient(0,0,0,0,0,radius);
    g.addColorStop(0,color); g.addColorStop(1,'#ff981000');
    ctx.fillStyle = g;
    ctx.fillRect(-radius,-radius,radius*2,radius*2);
  }
  function drawStar(x,y,turn,alpha) {
    ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale);
    ctx.globalAlpha = alpha;
    glow(42,'#ffae34a6');
    const tail = ctx.createLinearGradient(0,0,0,-56);
    tail.addColorStop(0,'#ffd471ac'); tail.addColorStop(1,'#ffe19300');
    polygon(tail,-9,0,0,-58,9,0);
    ctx.rotate(turn);
    const gold = ctx.createLinearGradient(0,-15,0,15);
    gold.addColorStop(0,'#fffbb0'); gold.addColorStop(1,'#ffa31d');
    ctx.beginPath();
    for (let i=0;i<10;i++) {
      const a = i*TAU/10, r = i%2 ? 7.7 : 14.5;
      ctx.lineTo(Math.sin(a)*r,-Math.cos(a)*r);
    }
    ctx.closePath(); ctx.lineJoin='round'; ctx.lineWidth=3.6;
    ctx.strokeStyle='#fff1a8'; ctx.stroke(); ctx.fillStyle=gold; ctx.fill();
    polygon('#fffbd4',-4,-3,0,-14,2,-4,0,1);
    ctx.restore();
  }
  function drawBoat(t) {
    const x = boat*w;
    ctx.save(); ctx.translate(x,water); ctx.scale(scale,scale);
    for (let i=0;i<5;i++) {
      const r = 46+i*5 + Math.sin(t*2 + i)*6;
      ctx.fillStyle = i%2 ? '#ffc77a88' : '#ffefbd88';
      ctx.beginPath(); ctx.ellipse(Math.sin(i*2+t)*9,i*4,r,1,0,0,TAU); ctx.fill();
    }
    ctx.translate(0, Math.sin(t*3)*1.5 + kick*5);
    ctx.rotate(clamp(goal-boat,-.12,.12) + .028*Math.sin(t*2));
    glow(70,'#ffbb448f');
    polygon('#fff2cc',-32,-10,0,-43,30,-10);
    polygon('#ffb64b',0,-43,5,-11,30,-10);
    polygon('#d25731',-46,-26,0,-17,46,-26,24,0,-24,0);
    polygon('#ff8f57',-46,-26,24,0,-24,0);
    polygon('#ffcc74',46,-26,24,0,-24,0);
    polygon('#fff0c3',46,-26,-24,0,0,-12);
    ctx.fillStyle='#763429';
    for (const dx of [-6,6]) {
      ctx.beginPath(); ctx.ellipse(dx,-25,1.7,kick>.58 ? .7 : 2.5,0,0,TAU); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0,-24,2.5,.2,Math.PI-.2);
    ctx.lineWidth=1.4; ctx.strokeStyle='#763429'; ctx.stroke();
    ctx.restore();
  }
  function draw(t) {
    if (!w || !h) return;
    if (reduced) t=0;
    ctx.clearRect(0,0,w,h);
    bar.style.transform = 'scaleX(' + (1-time/ROUND) + ')';
    const river = ctx.createLinearGradient(0,water-15,0,h);
    river.addColorStop(0,'#314d8500'); river.addColorStop(.28,'#24396caf'); river.addColorStop(1,'#0a1439db');
    ctx.fillStyle=river;ctx.fillRect(0,water-15,w,h-water+15);
    for (const p of sparks) {
      ctx.globalAlpha = (1-p.age/p.life)**.75;
      ctx.strokeStyle=p.color; ctx.lineWidth=2*scale;
      ctx.beginPath();ctx.moveTo(p.x,p.y);
      ctx.lineTo(p.x-p.vx*.055*scale,p.y-p.vy*.055*scale);ctx.stroke();
    }
    ctx.globalAlpha=1;
    if (mode === 'ready') {
      for (const [x,y] of [[.24,.23],[.68,.11],[.78,.7]]) {
        drawStar(w*x,top+(water-top)*y+Math.sin(t*2+x*11)*5,.32*Math.sin(t+x*11),1);
      }
    } else {
      for (const star of stars) {
        if (star.caught) continue;
        const progress = 1+(time-star.due)/(2.52-star.due*.04);
        if (progress < 0 || progress>1.3) continue;
        const y = top+(water-top-28*scale)*progress**1.2;
        const drift = reduced ? 0 : 14*Math.sin(t*2+star.spin)*(1-progress);
        drawStar(star.lane*w+drift, y, Math.sin(t*3+star.spin)*.33,
          clamp(Math.min(progress*7,(water+12*scale-y)/(31*scale)),0,1));
      }
    }
    drawBoat(t);
    if (toast && time-toast.at < .55) {
      const age = (time-toast.at)/.55;
      ctx.save(); ctx.globalAlpha = Math.min(1,2-2*age);
      ctx.fillStyle='#fff4bf'; ctx.textAlign='center'; ctx.font='bold 19px system-ui';
      ctx.shadowColor='#361f64'; ctx.shadowBlur=5;
      ctx.fillText(toast.message,clamp(toast.x*w,44,w-44),water-60*scale-age*28);
      ctx.restore();
    }
  }
  function loop(now) {
    if (!document.hidden && mode === 'play') update(Math.max(0,(now-last)/1000));
    last = now;
    draw(now/1000);
    if (mode !== 'done') frame = requestAnimationFrame(loop);
  }
  resize();
  reset();
  return cleanup;
}
