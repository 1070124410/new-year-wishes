'use strict';

// Shared portrait canvas. All platform calls and persistent state belong to the adapter.
function createGame(c, io) {
  const W = 390, unit = io.width / W, H = io.height / unit;
  const top = Math.max(8, (io.top || 0) / unit + 4);
  const bottom = H - Math.max(14, (io.bottom || 0) / unit + 7);
  const compact = bottom - top < 645;
  const head = top + (compact ? 89 : 119), foot = bottom - 112;
  const cx = W / 2, starline = bottom - 96;
  const ink = '#401f33', cream = '#fff3d5', gold = '#ffcf78';
  const pi = Math.PI, tau = pi * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const seed = require('./wishes.js').map(([text,name],i)=>({text,name,id:'preset'+i,preset:true}));
  let items = [], total = 0, sync = 'loading', revision = 0, pending = false;
  let mode = 'wall', selected, pointer = null, offset = 0, speed = 1, paused = false;
  let clock = 0, last = null, hidden = false, pullAt = 0, note = '', noteUntil = 0;
  let draft = {text:'',name:''}, sending = false, editor = 0;
  let round = null, best = Number(io.getBest && io.getBest()) || 0;
  const sparks = [], buttons = [], labels = new Map();
  // Presets are display-only. Never send them to the service or count them as visitors.
  let flow = seed;
  function updateItems(list) {
    items = list;
    if (list.length >= seed.length) flow = list;
    else {
      const present = new Set(list.map(v=>v.text.trim()));
      const extras = seed.filter(v=>!present.has(v.text)).slice(0,seed.length-list.length);
      flow = list.concat(extras);
    }
    labels.clear();
  }
  const say = message => {note = message; noteUntil = clock + 2.8;};
  const change = next => {mode = next; pointer = null; buttons.length = 0; note = ''; editor++;};
  function refresh() {
    if (pending || sending) return;
    const rev = revision;
    pending = true;
    pullAt = clock + 15;
    io.get((err, data) => {
      pending = false;
      if (revision !== rev) return;
      if (err || !data || !Array.isArray(data.items)) {sync = 'error'; return;}
      sync = 'ok';
      if (pointer) return;
      if (data.items.length && (!items.length || items[0].id !== data.items[0].id)) offset = 0;
      updateItems(data.items);
      total = Number(data.total) || items.length;
    });
  }
  function publish() {
    if (sending) return;
    const text = draft.text.trim(), name = draft.name.trim();
    if (!text) {say('先写下心愿吧'); return;}
    sending = true;
    revision++;
    io.post({text,name}, (err, data) => {
      sending = false;
      if (err || !data || !data.item) {say(err || '没有保存成功，请稍后再试'); return;}
      updateItems([data.item, ...items.filter(v=>v.id !== data.item.id)]);
      total++;
      offset = 0;
      sync = 'ok';
      draft.text = '';
      change('wall');
      burst(cx, head + 80, 44);
      say('心愿已放飞');
    });
  }
  function write(key) {
    if (sending) return;
    const token = ++editor, limit = key === 'text' ? 100 : 12;
    io.write(key, draft[key], limit, value => {
      if (token === editor && mode === 'write' && !sending && typeof value === 'string') {
        draft[key] = Array.from(value).slice(0, limit).join('');
      }
    });
  }
  function path(x,y,w,h,r) {
    r = Math.min(r,w/2,h/2);
    c.beginPath(); c.moveTo(x+r,y); c.lineTo(x+w-r,y);
    c.quadraticCurveTo(x+w,y,x+w,y+r); c.lineTo(x+w,y+h-r);
    c.quadraticCurveTo(x+w,y+h,x+w-r,y+h); c.lineTo(x+r,y+h);
    c.quadraticCurveTo(x,y+h,x,y+h-r); c.lineTo(x,y+r);
    c.quadraticCurveTo(x,y,x+r,y); c.closePath();
  }
  function box(x,y,w,h,r,color,edge) {
    path(x,y,w,h,r); c.fillStyle=color; c.fill();
    if (edge) {c.strokeStyle=edge; c.lineWidth=1; c.stroke();}
  }
  function line(x,y,x2,y2,color,width=1) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(x2,y2);
    c.strokeStyle=color; c.lineWidth=width; c.stroke();
  }
  function dot(x,y,r,color) {
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle=color; c.fill();
  }
  function star(x,y,r,color,rot=0) {
    c.beginPath();
    for(let i=0;i<10;i++) {
      const a=rot+i*pi/5-pi/2, radius = i%2 ? r*.49 : r;
      const px=x+Math.cos(a)*radius, py=y+Math.sin(a)*radius;
      if(i)c.lineTo(px,py);else c.moveTo(px,py);
    }
    c.closePath(); c.fillStyle=color; c.fill();
  }
  function font(size,heavy) {c.font=(heavy?'bold ':'')+size+'px sans-serif';}
  function type(str,x,y,size,color=cream,align='center',heavy=false) {
    font(size,heavy); c.fillStyle=color; c.textAlign=align; c.textBaseline='middle';
    c.fillText(String(str),x,y);
  }
  function wrap(input,width,size,maxLines) {
    const key = width+'|'+size+'|'+maxLines+'|'+input;
    if (labels.has(key)) return labels.get(key);
    font(size,false);
    const out=[];
    let row='';
    for(const ch of Array.from(String(input).replace(/\s+/g,' '))) {
      if (row && c.measureText(row+ch).width > width) {
        const chars = Array.from(row);
        row = /[，。！？、；：）】]/.test(ch) && chars.length>1 ? chars.pop() : '';
        out.push(chars.join(''));
      }
      if (out.length === maxLines) {
        let tail = Array.from(out.pop());
        while(tail.length && c.measureText(tail.join('')+'…').width>width) tail.pop();
        out.push(tail.join('')+'…'); row=''; break;
      }
      row+=ch;
    }
    if (row) out.push(row);
    if (labels.size>350) labels.clear();
    labels.set(key,out);
    return out;
  }
  function tap(key,x,y,w,h,action) {buttons.push({key,x,y,w,h,action});}
  function pill(key,txt,x,y,w,h,action,main=false,size=16) {
    const bg=c.createLinearGradient(x,y,x+w,y+h);
    bg.addColorStop(0,main?'#ffedb8':'rgba(54,51,103,.97)');
    bg.addColorStop(1,main?'#ffb669':'rgba(22,24,66,.96)');
    box(x,y,w,h,h/2,bg,main?'#fff1c8':'rgba(255,224,182,.45)');
    type(txt,x+w/2,y+h/2+1,size,main?ink:cream,'center',main);
    tap(key,x,y,w,h,action);
  }
  function lantern(x,y,s) {
    c.save(); c.translate(x,y); c.scale(s,s);
    const g=c.createLinearGradient(-10,-17,7,17);
    g.addColorStop(0,'#fac494'); g.addColorStop(.48,'#fc6b42'); g.addColorStop(1,'#ffc955');
    c.beginPath();c.moveTo(-11,-12); c.quadraticCurveTo(-1,-17,11,-12);
    c.quadraticCurveTo(15,-4,7,12); c.lineTo(-7,12);
    c.quadraticCurveTo(-15,-4,-11,-12); c.closePath(); c.fillStyle=g;c.fill();
    line(-4,-13,-3,10,'rgba(255,238,162,.65)');
    line(4,-13,3,10,'rgba(255,238,162,.65)');
    box(-7,9,14,4,2,'#ffe49b'); dot(0,8,3,'#fff2bc');
    line(0,13,0,18,gold); dot(0,19,1.8,'#f0613b'); c.restore();
  }
  function burst(x,y,count=22) {
    for(let i=0;i<count;i++){
      const a=i*tau/count,v=38+Math.random()*102;
      sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.6+Math.random()*.45,
        color:['#ffe79e','#ff9782','#fff8ef','#f6aad1'][i%4]});
    }
  }
  function sky(dt) {
    const img=io.background;
    if (img && img.width && img.height) {
      const f=Math.max(W/img.width,H/img.height);
      c.drawImage(img,(W-img.width*f)*.58,H-img.height*f,img.width*f,img.height*f);
    } else {
      const g=c.createLinearGradient(0,0,0,H);
      g.addColorStop(0,'#131638');g.addColorStop(.5,'#313566');
      g.addColorStop(.82,'#84517a');g.addColorStop(1,'#ef8f64');
      c.fillStyle=g;c.fillRect(0,0,W,H);
    }
    const shade=c.createLinearGradient(0,0,0,H);
    shade.addColorStop(0,'rgba(10,9,41,.45)');shade.addColorStop(.24,'rgba(20,17,56,.04)');
    shade.addColorStop(.76,'rgba(15,13,45,.02)');shade.addColorStop(1,'rgba(19,14,40,.7)');
    c.fillStyle=shade;c.fillRect(0,0,W,H);
    for(let i=0;i<55;i++){
      const y=((i*113-clock*(2+i%4))%H+H)%H;
      c.globalAlpha=.54+.37*Math.sin(clock*1.8+i); dot((i*103)%W,y,i%9===0?1.65:.85,cream);
    }
    c.globalAlpha=1;
    for(let i=sparks.length-1;i>=0;i--){
      const p=sparks[i]; p.life-=dt;
      if(p.life<0){sparks.splice(i,1);continue;}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=77*dt;
      c.globalAlpha=Math.min(1,p.life*1.8);
      line(p.x,p.y,p.x-p.vx*.07,p.y-p.vy*.07,p.color,1.8);
    }
    c.globalAlpha=1;
  }
  function spacing() {return compact?150:173;}
  function card(v,x,y,i) {
    const w=162,h=102, a=x-w/2,b=y-h/2;
    const colors=[['#fff5d9','#ffdfa8'],['#ffebe0','#ffcfc3'],['#fff8e9','#ffecc7'],['#fff3e2','#ffd7bd']][i%4];
    const paper=c.createLinearGradient(a,b,a+w,b+h);
    paper.addColorStop(0,colors[0]);paper.addColorStop(1,colors[1]);
    box(a,b+4,w,h,15,'rgba(14,9,41,.2)');
    box(a,b,w,h,15,paper,'#fff7da');
    line(x,b-15,x,b+6,'#ffe099',2);
    dot(x,b+6,3,'#a85b39');
    lantern(x,b-29,1.28);
    const rows=wrap(v.text,w-24,16,2);
    rows.forEach((row,n)=>type(row,a+13,b+36+(n-(rows.length-1)/2)*22,16,ink,'left'));
    line(a+13,b+67,a+w-13,b+67,'rgba(146,64,47,.18)');
    star(a+19,b+84,6,'#c56736');
    type(wrap(v.name||'匿名',w-43,13,1)[0]||'匿名',a+32,b+85,13,'#804738','left');
    tap('wish:'+v.id,a,b-40,w,h+40,()=>{selected=v;change('detail');});
  }
  function bloom(x,y,r,color) {
    c.save();
    for(let i=0;i<24;i++){
      const a=tau*i/24;
      const end = r*(i%2?.7:1)+2*Math.cos(clock*1.6+i*2);
      const dx=Math.cos(a),dy=Math.sin(a);
      c.globalAlpha=.44;
      line(x+dx*end*.31,y+dy*end*.31,x+dx*end*.79,y+dy*end*.79,color,.9);
      c.globalAlpha=.68+.26*Math.cos(i*2+clock*2);
      dot(x+dx*end,y+dy*end,i%2?1:1.4,color);
    }
    c.restore();
  }
  function wall(dt) {
    const list=flow, space=spacing();
    const count=list.length;
    if (!paused && !pointer && mode==='wall') offset+=[14,28,53][speed]*dt;
    const group=Math.max(2,Math.ceil(count/2)*2), cycle=group*space/2;
    offset=(offset%cycle+cycle)%cycle;
    const area=foot-head;
    c.save(); c.beginPath();c.rect(0,head,W,area);c.clip();
    for(let i=0;i<count;i++){
      const y0=head+109+i*space/2;
      let y=y0-offset;
      if(y<head-57) y+=cycle;
      if(y<head-58 || y>foot+92) continue;
      const x=(i%2?284:106) + 3*Math.sin(offset/52+i);
      c.globalAlpha=clamp(Math.min(y-head+40,foot-y+70)/80,0,1);
      card(list[i],x,y,i);
    }
    c.restore();
    const state=sync==='error'?'暂未连上心愿墙  ·  轻触重试':'点一盏天灯，读一个心愿';
    const center=top+(compact?39:49);
    line(cx-64,top+10,cx-36,top+10,gold);line(cx+36,top+10,cx+64,top+10,gold);
    type('2 0 2 7',cx,top+11,14,gold,'center',true);
    bloom(44,center+2,compact?23:30,'#ffd284');
    bloom(W-43,center-4,compact?20:26,'#ffb998');
    if(io.titleFont) {
      c.font=(compact?40:47)+'px '+io.titleFont;
      c.fillStyle='#ffedbd';c.fillText('新年心愿墙',cx,center+2);
    } else type('新 年 心 愿 墙',cx,center,compact?29:34,'#ffedbd','center',true);
    type(state,cx,head-19,13,cream);
    if(sync==='error')tap('reload',30,head-35,W-60,35,refresh);
    const y=foot+4;
    box(26,y,W-52,43,22,'rgba(22,19,55,.82)','rgba(255,226,186,.44)');
    type(paused?'继续':'暂停',76,y+22,15,cream);
    if(!paused){box(43,y+15,4,14,1,gold);box(50,y+15,4,14,1,gold);}
    else {c.beginPath();c.moveTo(44,y+14);c.lineTo(55,y+22);c.lineTo(44,y+29);c.fillStyle=gold;c.fill();}
    tap('pause',26,y,83,43,()=>{paused=!paused;});
    line(110,y+10,110,y+33,'#78657c');
    ['慢速','常速','快速'].forEach((s,i)=>{
      const x=117+80*i;
      if(speed===i)box(x,y+5,79,33,17,'#ffe2a8');
      type(s,x+40,y+22,15,speed===i?ink:cream);
      tap('speed:'+i,x,y,80,43,()=>{speed=i;paused=false;});
    });
    pill('game','接星星',20,bottom-51,94,50,()=>change('intro'));
    pill('new','写下心愿',124,bottom-51,142,50,()=>change('write'),true,18);
    pill('share','邀好友',276,bottom-51,94,50,()=>io.share(say));
  }
  function modal(height,title) {
    const y=clamp((H-height)/2,top,Math.max(top,bottom-height));
    c.fillStyle='rgba(8,6,35,.66)';c.fillRect(0,0,W,H);
    const bg=c.createLinearGradient(0,y,0,y+height);
    bg.addColorStop(0,'#fff3d7');bg.addColorStop(1,'#ffe4bf');
    box(24,y,342,height,25,bg,'#fff6ed');
    type(title,cx,y+43,24,ink,'center',true);
    star(cx-91,y+42,6,'#c17443');star(cx+91,y+42,6,'#c17443');
    if(!sending){
      line(327,y+19,339,y+31,ink,2);line(327,y+31,339,y+19,ink,2);
      tap('close',308,y,53,54,()=>change('wall'));
    }
    return y;
  }
  function dialog() {
    if (mode==='detail') {
      const rows=wrap(selected.text,276,18,14);
      const h=Math.min(bottom-top,245+rows.length*26), y=modal(h,selected.preset?'预置心愿':'一盏心愿');
      const stride=Math.min(26,(h-204)/rows.length);
      rows.forEach((r,i)=>type(r,58,y+90+i*stride,18,ink,'left'));
      const name=wrap(selected.name||'匿名',268,16,1)[0]||'匿名';
      type('— '+name,332,y+h-101,16,'#864937','right');
      pill('return','回到心愿墙',58,y+h-70,274,48,()=>change('wall'));
    }
    if(mode==='write') {
      const y=modal(435,'点亮心愿');
      type('昵称和心愿将公开，请勿填写联系方式',cx,y+80,14,'#945039');
      box(46,y+102,298,57,14,'#fffaf0','#dbaa7e');
      type(wrap(draft.name||'昵称（可选，默认匿名）',260,16,1)[0]||'',61,y+132,16,draft.name?ink:'#946453','left');
      tap('name',46,y+102,298,57,()=>write('name'));
      box(46,y+170,298,164,14,'#fffaf0','#dbaa7e');
      const rows=wrap(draft.text||'新的一年，我希望……',265,16,9);
      const stride=Math.min(22,121/rows.length);
      rows.forEach((row,i)=>type(row,61,y+189+i*stride,Math.min(16,stride),draft.text?ink:'#946453','left'));
      type(Array.from(draft.text).length+' / 100',330,y+316,13,'#996753','right');
      tap('text',46,y+170,298,164,()=>write('text'));
      pill('submit',sending?'正在放飞…':'放飞心愿',46,y+356,298,53,publish);
    }
    if(mode==='intro'||mode==='result') {
      const over=mode==='result',y=modal(324,over?'繁星入怀':'接星星');
      if(over) {
        type('接到 '+round.score+' 颗星',cx,y+101,26,'#b45730','center',true);
        type('点燃 '+round.fireworks+' 束烟花    最佳 '+best+' 颗',cx,y+149,16,ink);
      } else {
        for(let i=-1;i<=1;i++)star(cx+i*37,y+91+Math.abs(i)*7,15,'#dd7935',i*.31);
        type('左右滑动灯笼，接住金色的星星',cx,y+132,17,ink);
        type('限时 20 秒，连续接住 3 颗放烟花',cx,y+165,15,'#945039');
      }
      pill('start',over?'再接一次':'开始接星',54,y+199,282,52,begin);
      type(over?'去许愿':'回到心愿墙',cx,y+281,16,ink);
      tap(over?'write':'return',77,y+257,236,53,()=>change(over?'write':'wall'));
    }
  }
  function begin() {
    round = {time:0, spawn:0, x:cx, score:0, combo:0, fireworks:0, stars:[], glow:0, num:0};
    change('play');
  }
  function steer(x) {round.x=clamp(x,37,W-37);}
  function play(dt) {
    const g=round;
    g.time+=dt; g.glow=Math.max(0,g.glow-dt);
    if(g.time>=20){
      if(g.score>best){best=g.score;if(io.setBest)io.setBest(best);}
      change('result');
      burst(cx,H*.27,45);
      return;
    }
    if(g.time>=g.spawn && g.time<18.75){
      const px=g.num===0 ? cx : 22+Math.random()*(W-44);
      g.stars.push({x:px,y:top+94,fy:top+94,age:0,fall:2.1-g.time*.043});
      g.num++;
      g.spawn+=.82-g.time*.019;
    }
    for(let i=g.stars.length-1;i>=0;i--) {
      const s=g.stars[i], py=s.y;
      s.age+=dt;
      const t=s.age/s.fall;
      s.y=s.fy+(starline-s.fy)*(.69*t+.31*t*t);
      if(py<starline+14 && s.y>=starline-14 && Math.abs(s.x-g.x)<=38) {
        g.stars.splice(i,1);g.score++;g.combo++;g.glow=.18;
        burst(s.x,starline,9);
        if(g.combo===3){g.combo=0;g.fireworks++;burst(clamp(s.x,90,W-90),top+141+Math.random()*94,39);}
        continue;
      }
      if(s.y>starline+14){g.combo=0;g.stars.splice(i,1);continue;}
      const tilt=Math.sin(s.age*4)*.25;
      dot(s.x,s.y,22,'rgba(255,188,81,.14)');
      dot(s.x,s.y-21,3,'rgba(255,210,147,.54)');
      dot(s.x,s.y-31,1.7,'rgba(255,210,147,.33)');
      star(s.x,s.y,16,'#f89c42',tilt);
      star(s.x,s.y-2,14,'#ffe398',tilt);
      star(s.x-2,s.y-4,7,'#fff4d5',tilt);
    }
    box(20,top+6,350,69,20,'rgba(21,17,53,.82)','rgba(255,226,186,.44)');
    star(49,top+34,12,gold);
    type(g.score,71,top+35,21,cream,'left',true);
    type(Math.ceil(20-g.time)+' 秒',cx,top+35,20,g.time>=16?'#ffbe8d':cream);
    type('退出',328,top+35,16,cream);
    tap('quit',283,top+6,87,60,()=>change('wall'));
    box(38,top+61,314,4,2,'#5c4c68');
    box(38,top+61,314*(1-g.time/20),4,2,gold);
    if(g.glow>0)dot(g.x,starline+20,44,'rgba(255,231,153,.36)');
    lantern(g.x,starline+32,2.25);
    box(g.x-34,starline-4,68,9,5,'#ffc86a','#ffeec6');
    box(47,bottom-34,296,34,17,'rgba(21,17,53,.75)');
    if(g.time<3)type('左右滑动，接住星星',cx,bottom-16,15);
    else{
      for(let i=0;i<3;i++)star(90+i*26,bottom-17,9,g.combo>i?gold:'#8e7485');
      type('已点燃 '+g.fireworks+' 束烟花',229,bottom-16,15);
    }
  }
  function frame(now) {
    if(hidden)return;
    const dt=last==null?0:clamp((now-last)/1000,0,.15);
    last=now; clock+=dt; buttons.length=0;
    if(mode==='wall' && clock>=pullAt)refresh();
    c.save(); c.scale(unit,unit);
    sky(dt);
    if(mode==='play')play(dt);
    if(mode==='wall')wall(dt);
    if(mode!=='wall' && mode!=='play')dialog();
    if(note && clock<noteUntil) {
      const rows=wrap(note,280,15,2);
      const pos=mode==='wall'?foot-66:top+2;
      box(37,pos,316,rows.length*22+20,19,'rgba(37,24,47,.94)');
      rows.forEach((str,i)=>type(str,cx,pos+i*22+22,15));
    }
    c.restore();
  }
  function down(px,py,id) {
    if(pointer || hidden)return;
    const x=px/unit,y=py/unit;
    const btn=buttons.slice().reverse().find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h &&
      (!b.key.startsWith('wish:')||(y>=head&&y<=foot)));
    pointer={id,x,y,start:offset,btn,drag:false,wall:mode==='wall'&&y>=head&&y<=foot,play:mode==='play'&&!btn};
    if(pointer.play)steer(x);
  }
  function move(px,py,id) {
    if(!pointer||pointer.id!==id)return;
    const x=px/unit,y=py/unit;
    if(pointer.play)steer(x);
    if(Math.abs(x-pointer.x)>9||Math.abs(y-pointer.y)>9)pointer.drag=true;
    if(pointer.wall&&pointer.drag)offset=pointer.start-(y-pointer.y);
  }
  function up(px,py,id) {
    if(!pointer||pointer.id!==id)return;
    move(px,py,id);
    const old=pointer;
    pointer=null;
    if(!old.drag&&old.btn)old.btn.action();
  }
  refresh();
  return {frame,down,move,up,
    cancel(id){if(pointer && (id==null || id===pointer.id))pointer=null;},
    hide(){pointer=null;hidden=true;last=null;},
    show(){hidden=false;last=null;pullAt=0;},
    inspect(){return {mode,paused,speed,offset,total,sync,round,buttons:buttons.map(({key,x,y,w,h})=>({key,x,y,w,h}))};}
  };
}
module.exports = createGame;
