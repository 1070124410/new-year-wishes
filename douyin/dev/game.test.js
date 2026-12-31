'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const createGame = require('../core.js');

function context() {
  const rendered = [];
  const noop = () => {};
  return {
    rendered,
    save:noop,restore:noop,scale:noop,translate:noop,rotate:noop,beginPath:noop,
    moveTo:noop,lineTo:noop,quadraticCurveTo:noop,closePath:noop,rect:noop,
    fillRect:noop,arc:noop,fill:noop,clip:noop,stroke:noop,drawImage:noop,
    createLinearGradient:()=>({addColorStop:noop}),
    measureText(t) {return {width: Array.from(t).length * Number.parseInt(this.font,10)};},
    fillText(s,x,y) {assert.ok(Number.isFinite(x+y));rendered.push(s);}
  };
}
function setup(options={}) {
  let now=0;
  const ctx=context();
  const io={
    width:390,height:844,top:50,bottom:34,
    get(done) {done(null,{items:[],total:0});}, ...options
  };
  const g=createGame(ctx,io);
  const state=g.inspect;
  const scale=io.width/390;
  const advance=(n=0,step=100)=>{
    const end=now+n;
    do{now=Math.min(end,now+step);ctx.rendered.length=0;g.frame(now);}while(now<end);
  };
  const center=key=>{
    const b=state().buttons.find(b=>b.key===key);
    assert.ok(b,'No control '+key+' on '+state().mode);
    return [(b.x+b.w/2)*scale,(b.y+b.h/2)*scale];
  };
  const tap=key=>{
    const p=center(key);
    g.down(...p,2);g.up(...p,2);
    advance();
  };
  advance();
  return {g,state,tap,advance,center,ctx};
}
test('wall speed, press to freeze, open detail and resume the prior speed',()=>{
  const {state,tap,advance,g,center}=setup();
  tap('speed:2');
  advance(1000);
  assert.equal(Math.round(state().offset),53);
  tap('pause');
  const at=state().offset;
  advance(700);
  const xy=center('wish:preset2');
  g.down(...xy,1);advance(600);g.up(...xy,1);advance();
  assert.equal(state().mode,'detail');
  assert.equal(state().offset,at);
  tap('return');advance(500);assert.equal(state().offset,at);
  tap('speed:0');advance(1000);
  assert.equal(Math.round(state().offset-at),14);
});
test('dragging paper or canceling a tap does not open details',()=>{
  const {state,advance,g,center}=setup();
  const [x,y]=center('wish:preset1');
  g.down(x,y,9);g.move(x,y-60,9);g.up(x,y-60,9);
  assert.equal(state().offset,60);
  assert.equal(state().mode,'wall');
  advance();
  g.down(x,y-60,9);g.cancel(9);g.up(x,y-60,9);
  assert.equal(state().mode,'wall');
});
test('submit requires a response, recover from an error and keep the draft, reject double taps',()=>{
  const actions=[],requests=[];
  const {state,tap,ctx,advance}=setup({
    get(done){done('暂未连上');},
    write(key,value,limit,done){done(key==='text'?'雪'.repeat(99)+'💫'+'尾':'阿七');},
    post(obj,done){requests.push(obj);actions.push(done);}
  });
  assert.ok(ctx.rendered.some(s=>s.includes('轻触重试')));
  tap('new');tap('submit');assert.equal(requests.length,0);
  tap('name');tap('text');tap('submit');tap('submit');
  assert.equal(requests.length,1);
  assert.equal(Array.from(requests[0].text).length,100);
  actions[0]('稍后再试');advance();
  assert.equal(state().mode,'write');
  assert.ok(ctx.rendered.includes('稍后再试'));
  tap('submit');assert.deepEqual(requests[1],requests[0]);
  actions[1](null,{item:{...requests[1],id:'a1'}});advance();
  assert.equal(state().mode,'wall');assert.equal(state().total,1);
  tap('wish:a1');
  assert.ok(ctx.rendered.join('').includes(requests[0].text));
});
test('second finger cannot seize control, physical contact scores and missed stars break a streak',()=>{
  const {g,state,tap,advance}=setup();
  tap('game');tap('start');
  g.down(70,714,1);g.down(260,712,2);
  g.move(320,705,2);assert.equal(state().round.x,70);
  advance(1200);assert.equal(state().round.score,0);
  g.move(195,705,1);advance(950,50);
  assert.equal(state().round.score,1);
  g.cancel(1);g.move(25,720,1);assert.equal(state().round.x,195);
  const next=state().round.stars[0];
  g.down(next.x<195?340:54,714,3);
  advance(850,50);
  assert.equal(state().round.score,1);
  assert.equal(state().round.combo,0);
});
test('20 seconds of foreground time, catch with a held gesture, no accidental restart and clear results',()=>{
  let best=0;
  const {g,state,tap,advance}=setup({setBest:n=>best=n});
  tap('game');tap('start');
  g.down(195,720,55);
  advance(1000);
  const elapsed=state().round.time;g.hide();advance(30000);assert.equal(state().round.time,elapsed);
  g.show();advance();g.down(195,720,55);
  for(let i=0;i<400 && state().mode==='play';i++){
    const next=state().round.stars[0];
    if(next)g.move(next.x,724,55);
    advance(50);
  }
  assert.equal(state().mode,'result');
  assert.ok(best>=12);assert.ok(state().round.fireworks>=3);
  g.up(195,480,55);advance();assert.equal(state().mode,'result');
  tap('start');assert.equal(state().round.score,0);
  assert.equal(state().round.time,0);
});
test('a small phone uses OS pixels for pointing and retains an actionable safe area',()=>{
  const {tap,state,center}=setup({width:320,height:568,top:66,bottom:30});
  const p=center('new');
  assert.ok(p[1]<538 && p[1]>490);
  tap('new');tap('close');tap('game');tap('start');tap('quit');
  assert.equal(state().mode,'wall');
});
test('game.js native adapter uses HTTPS, routes keyboard events, sends one POST and requests a friend share',()=>{
  const vm=require('node:vm');
  const fs=require('node:fs');
  const ctx=context();
  let frame, keyboard, sharing;
  const touch={}, key={}, calls=[];
  const host={
    createCanvas(){return {getContext:()=>ctx};},
    getSystemInfoSync(){return {windowWidth:390,windowHeight:844,statusBarHeight:46,pixelRatio:2,safeArea:{bottom:810}};},
    createImage(){return {};},
    onTouchStart(fn){touch.start=fn;},onTouchEnd(fn){touch.end=fn;},
    onTouchMove(fn){touch.move=fn;},onTouchCancel(fn){touch.cancel=fn;},
    onKeyboardInput(fn){key.input=fn;},onKeyboardConfirm(fn){key.confirm=fn;},onKeyboardComplete(fn){key.complete=fn;},
    showKeyboard(opts){keyboard=opts;},
    onShow(){},onHide(){},
    shareAppMessage(opts){sharing=opts;},
    request(options){
      calls.push(options);
      assert.match(options.url,/^https:\/\/[^/]+\/api\/wishes$/);
      if(options.method==='GET')options.success({statusCode:200,data:{items:[],total:0}});
      else options.success({statusCode:201,data:JSON.stringify({item:{...options.data,id:'real'}})});
    }
  };
  const entry=fs.readFileSync(require.resolve('../game.js'),'utf8');
  vm.runInNewContext(entry,{
    tt:host,require:file=>require('../'+file),requestAnimationFrame(fn){frame=fn;}
  });
  function tap(x,y) {
    const evt={changedTouches:[{identifier:7,clientX:x,clientY:y}]};
    touch.start(evt);touch.end(evt);ctx.rendered.length=0;frame();
  }
  tap(316,784);assert.ok(sharing.title.includes('心愿'));
  tap(195,786);tap(190,335);
  assert.equal(keyboard.maxLength,12);
  key.input({value:'小诗'});key.complete({value:'小诗'});
  tap(190,425);assert.equal(keyboard.maxLength,100);
  key.confirm({value:'去看星辰大海'});key.complete({value:'去看星辰大海'});
  tap(170,589);
  assert.deepEqual(calls.map(r=>r.method),['GET','POST']);
  const {client,...body}=calls[1].data;
  assert.match(client,/^[a-f0-9]{32}$/);
  assert.deepEqual(body,{name:'小诗',text:'去看星辰大海'});
  assert.ok(ctx.rendered.includes('小诗'));
});

test('presets fill a quiet wall locally, are identified in details and never inflate real totals',()=>{
  const {state,tap,ctx}=setup();
  assert.equal(state().total,0);
  assert.ok(state().buttons.filter(b=>b.key.startsWith('wish:preset')).length>=5);
  assert.ok(!ctx.rendered.some(s=>/示例|第一盏|已点亮|预置心愿/.test(s)));
  tap('wish:preset0');
  assert.ok(ctx.rendered.includes('预置心愿'));
});
test('new live wishes come first, duplicate presets are omitted and incoming wishes take priority',()=>{
  const initial={id:'a',name:'阿朵',text:require('../wishes.js')[0][0]};
  let list=[initial];
  const {state,tap,ctx,advance}=setup({get(done){done(null,{items:list,total:list.length});}});
  const wishes=()=>state().buttons.filter(b=>b.key.startsWith('wish:')).map(b=>b.key);
  assert.equal(wishes()[0],'wish:a');
  assert.ok(wishes().includes('wish:preset1'));
  assert.ok(!wishes().includes('wish:preset0'));
  tap('wish:a');
  assert.ok(ctx.rendered.includes('一盏心愿'));
  tap('return');
  list=[{id:'b',text:'春天要见好朋友',name:'阿信'},initial];
  advance(4800);
  assert.equal(state().total,1);
  advance(700);
  assert.equal(wishes()[0],'wish:b');
  assert.equal(state().total,2);
});
test('a busy wall has no preset substitutions through a complete scroll cycle',()=>{
  const count=require('../wishes.js').length+2;
  const items=Array.from({length:count},(_,i)=>({id:'live'+i,name:'访客',text:'去第'+i+'座城市'}));
  const {state,tap,advance}=setup({get(done){done(null,{items,total:count});}});
  tap('speed:2');
  const seen=new Set();
  for(let t=0;t<count*1800;t+=500){
    state().buttons.filter(b=>b.key.startsWith('wish:')).forEach(b=>seen.add(b.key));
    advance(500);
  }
  assert.equal(seen.size,count);
  assert.ok(Array.from(seen).every(k=>k.startsWith('wish:live')));
});

test('punctuation on the third line cannot leak a stray character below a truncated note',()=>{
  const item={id:'long-wish',name:'小水',text:'风'.repeat(15)+'雪！'};
  const {ctx,tap}=setup({get(done){done(null,{items:[item],total:1});}});
  assert.ok(!ctx.rendered.includes('雪'));
  assert.ok(ctx.rendered.some(s=>s.endsWith('…')));
  tap('wish:long-wish');
  assert.ok(ctx.rendered.join('').includes(item.text));
});
