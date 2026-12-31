import wishes from '../wishes.js';
import {button,inside,lantern,paintSky,pill,shower,star,text,dot,line} from '../art.js';

const limit=12;
const lanes=[.5,.23,.57,.8,.43,.17,.59,.37,.72,.54,.29,.69,.38,.22,.52,.8,.44];
const stars=lanes.map((x,i)=>({x,due:1.48+.81*i-.011*i*i}));
const ink='#512738', gold='#ffda8f', ivory='#fff3da';

export function createScene(){
  let app,assets,state,hit=[],touch,t=0,phase,selected;
  function setPage(next){phase=next;touch=null;hit=[];}
  function start(){
    state.round={at:0,count:0,boat:.5,goal:.5,flash:-5,fire:-3};
    setPage('play');
  }
  function tick(dt){
    const r=state.round,old=r.at,prev=r.boat;
    r.at=Math.min(limit,old+dt);
    r.boat+=(r.goal-r.boat)*(1-Math.exp(-dt*26));
    for(const s of stars){
      if(s.due<=old||s.due>r.at)continue;
      const f=(s.due-old)/(r.at-old);
      if(Math.abs((prev+(r.boat-prev)*f)-s.x)*app.box.width>68)continue;
      r.count++;r.flash=r.at;app.vibrate();
      if(r.count%3===0)r.fire=r.at;
    }
    if(r.at>=limit){state.recordBest(r.count);setPage('result');}
  }
  function add(key,x,y,w,h,label,main,fn){
    const box={key,x,y,w,h,fn};
    if(label)button(app,box,label,main,touch?.key===key);
    hit.push(box);
  }
  function caption(v,y,size=32,color=ivory){
    text(app,v,app.box.cx,y,size,color,app.box.width-16);
  }
  function wall(){
    const b=app.box,wall=state.wall,c=app.ctx,x=b.cx;
    const w=Math.min(b.width-12,520),half=w/2-9;
    const startY=b.top+158,end=b.bottom-272;
    caption('新年心愿墙',b.top+49,55,gold);
    caption(wishes.length+' 条预置心愿 · 点纸签看全文',b.top+114,29);
    const pitch=Math.min(246,Math.max(162,(end-startY)/3));
    const cycle=pitch*wishes.length;
    c.save();
    for(let i=0;i<wishes.length;i++){
      const dy=(((i*pitch-wall.offset)%cycle)+cycle+pitch)%cycle-pitch;
      const y=startY+pitch*.5+dy;
      const ch=Math.min(170,pitch-20), margin=ch/2-16;
      if(y<startY+margin||y>end-margin)continue;
      c.globalAlpha=Math.min(1,(y-startY-margin)/43,(end-y-margin)/43);
      const index=(state.focus+i+wishes.length-1)%wishes.length,[msg,name]=wishes[index];

      pill(c,x,y,w-10,ch,26,i%2?'#ffdfce':'#fff1ce','#fff4e3');
      lantern(c,x-w/2+58,y-5,.66);
      text(app,msg,x+42,y-18,32,ink,w-145,2);
      text(app,'— '+name,x+42,y+ch*.31,26,'#985548',w-115);
      const hi=Math.min(end,y+ch/2),lo=Math.max(startY,y-ch/2);
      if(c.globalAlpha>.42&&hi-lo>=88)add('wish'+index,x,(hi+lo)/2,w-10,hi-lo,'',false,()=>{
        state.chosen=index;selected=index;setPage('read');
      });
    }
    c.restore();
    add('pause',x-w*.25,b.bottom-194,half,92,wall.paused?'继续':'暂停',false,()=>wall.paused=!wall.paused);
    add('speed',x+w*.25,b.bottom-194,half,92,['慢速','常速','快速'][wall.speed],false,()=>{
      wall.speed=(wall.speed+1)%3;wall.paused=false;
    });
    add('start',x,b.bottom-73,w,102,'接星星',true,()=>{selected=state.focus;state.chosen=selected;start();});
  }
  function read(){
    const b=app.box,w=Math.min(b.width-14,486),[message,name]=wishes[selected];
    const y=b.top+b.height*.48,x=b.cx;
    caption('预置心愿 '+(selected+1)+' / '+wishes.length,b.top+b.height*.11,52,gold);
    lantern(app.ctx,x,b.top+b.height*.27,Math.min(1.8,b.height/790));
    text(app,message,x,y,46,ivory,w-10,2);
    caption('—  '+name+'  —',y+114,34,gold);
    caption('左右拖动，每 3 颗点亮烟花',b.bottom-304,28);
    add('light',x,b.bottom-198,w,102,'为心愿接星星',true,start);
    add('back',x,b.bottom-70,w*.73,94,'返回心愿墙',false,()=>setPage('wall'));
  }
  function play(){
    const b=app.box,c=app.ctx,r=state.round;
    const y0=b.top+146,goal=b.bottom-201,x=b.left+b.width*r.boat;
    caption('接住 '+r.count+' 颗      '+Math.ceil(limit-r.at)+' 秒',b.top+50,42,gold);
    line(c,b.left+18,b.top+105,b.width-36,0,'#6b5c77',7);
    line(c,b.left+18,b.top+105,(b.width-36)*(1-r.at/limit),0,gold,7);
    const age=r.at-r.fire;
    if(age<1.4){
      shower(c,b.cx-105,b.top+b.height*.32,age/1.25);
      shower(c,b.cx+113,b.top+b.height*.45,(age-.12)/1.25,'#ff9982');
    }
    for(const s of stars){
      const f=1+(r.at-s.due)/(1.6-.033*s.due);
      if(f<0||f>=1)continue;
      const sx=b.left+b.width*s.x,sy=y0+(goal-y0)*f*(.66+.34*f);
      line(c,sx,sy,0,-53,'rgba(255,216,130,.4)',7);
      dot(c,sx,sy,42,'rgba(255,188,71,.14)');star(c,sx,sy,29);
    }
    if(r.at-r.flash<.3)shower(c,x,goal,(r.at-r.flash)/.3,gold,.42);
    lantern(c,x,goal+61,1.02);
    pill(c,x,goal,130,14,7,gold,'#fff6c9');
    caption(r.at<3?'左右拖动，接住星星':'已点亮 '+Math.floor(r.count/3)+' 束烟花',b.bottom-33,30);
  }
  function result(){
    const b=app.box,n=state.round.count,y=b.top+b.height*.33,w=Math.min(b.width-12,438);
    lantern(app.ctx,b.cx,b.top+b.height*.155,1.34);
    caption('接住了 '+n+' 颗星',y,54,gold);
    caption('烟花 '+Math.floor(n/3)+' 束  ·  最好成绩 '+state.best+' 颗',y+81,30);
    caption('预置心愿',b.top+b.height*.49,28,gold);
    text(app,wishes[selected][0],b.cx,b.top+b.height*.585,40,ivory,w,2);
    add('again',b.cx,b.bottom-198,w,100,'再接一次',true,start);
    add('back',b.cx,b.bottom-70,w*.73,94,'返回心愿墙',false,()=>{state.round=null;setPage('wall');});
  }
  function steer(p){
    const b=app.box,x=Math.min(b.right-63,Math.max(b.left+63,p.x));
    state.round.goal=(x-b.left)/b.width;
  }
  return {
    mount(host){
      app=host;assets=app.createAssets();state=app.store;selected=state.chosen??state.focus;
      setPage(state.round?(state.round.at>=limit?'result':'play'):'wall');
    },
    unmount(){assets.dispose();assets=app=state=touch=null;hit=[];},
    onLayout(){touch=null;},
    cancelPress(){touch=null;},
    update(dt){
      t+=dt;
      if(!app.box)return;
      if(phase==='wall'&&!touch&&!state.wall.paused){
        state.wall.offset+=[24,54,106][state.wall.speed]*dt;
      }else if(phase==='play')tick(dt);
    },
    onPointer(type,p,e){
      if(!app.box)return;
      if(type==='pointerdown'){
        if(touch||!app.isPointInteractive(p))return;
        const target=hit.find(b=>inside(p,b));
        if(!target && phase!=='play')return;
        touch={id:e.pointerId,p,key:target?.key,target};
        if(phase==='play')steer(p);
        return;
      }
      if(!touch || touch.id!==e.pointerId)return;
      if(type==='pointercancel'||!app.isPointInteractive(p)){touch=null;return;}
      if(phase==='play')steer(p);
      if(type!=='pointerup')return;
      const {target,p:old}=touch;touch=null;
      if(target&&inside(p,target)&&Math.hypot(old.x-p.x,old.y-p.y)<25)target.fn();
    },
    render(){
      paintSky(app,assets,t);
      hit=[];
      if(!app.box)return;
      if(phase==='play')play();
      else if(phase==='read')read();
      else if(phase==='result')result();
      else wall();
    }
  };
}
