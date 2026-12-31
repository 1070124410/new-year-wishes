import wishes from '../wishes.js';
import {button,inside,lantern,paintSky,pill,shower,star,text} from '../art.js';

export function createScene(){
  let app,assets,t=0,press,lit=-10;
  function places(){
    const {top,bottom}=app.safe,h=bottom-top;
    const entry=app.placeCenteredHitbox({preferredY:bottom-90,width:376,height:102,hardMinWidth:188,bottomGap:36});
    const card=app.placeCenteredHitbox({preferredY:top+h*.57,width:446,height:Math.max(112,Math.min(220,h*.23)),hardMinWidth:188});
    const rect=e=>({x:e.cx,y:e.cy,w:e.width,h:e.height});
    return {entry:rect(entry),card:rect(card),heading:top+.107*h,sub:top+.204*h,scale:Math.min(1,h/900)};
  }
  return {
    mount(host){app=host;assets=app.createAssets();},
    unmount(){assets.dispose();app=assets=press=null;},
    onLayout(){press=null;},
    cancelPress(){press=null;},
    update(dt){t+=dt;},
    onPointer(type,p,e){
      if(!app.box)return;
      if(type==='pointerdown'&&!press&&app.isPointInteractive(p)){
        const boxes=places();
        const key=['entry','card'].find(k=>inside(p,boxes[k]));
        if(key)press={id:e.pointerId,key,time:e.timeStamp,pos:p};
      }
      if(!press||press.id!==e.pointerId)return;
      if(type==='pointercancel'||Math.hypot(p.x-press.pos.x,p.y-press.pos.y)>26){press=null;return;}
      if(type!=='pointerup')return;
      const {key,time}=press;press=null;
      if(e.timeStamp-time>550||!inside(p,places()[key])||!app.isPointInteractive(p))return;
      if(key==='entry')return 'enter-detail';
      app.store.focus=(app.store.focus+1)%wishes.length;
      app.store.wall.offset=0;lit=t;app.vibrate();
    },
    render(){
      const c=app.ctx;
      paintSky(app,assets,t);
      if(!app.box)return;
      const {heading,sub,scale,entry,card}=places();
      const {x,y,w,h}=card, [wish,name]=wishes[app.store.focus];
      const span=app.centeredBand(heading-62,sub+28);
      text(app,'2 0 2 7',span.cx,heading-60*scale,32,'#ffcb74',span.width);
      text(app,'新年心愿墙',span.cx,heading+8,70*scale,'#fff1c3',span.width);
      text(app,'预置心愿 '+(app.store.focus+1)+' / '+wishes.length+' · 轻触换一张',span.cx,sub,29,'#fff8e9',span.width);
      lantern(c,x,y-h/2-84*scale+6*Math.sin(2*t),1.18*scale);
      shower(c,x,y-h/2-60,(t-lit)/1.15);
      pill(c,x,y+7,w,h,28,'#361935');
      pill(c,x,y,w,h,28,press?.key==='card'?'#ffca8f':'#fff0cd','#fffbd9');
      text(app,wish,x,y-h*.1,36,'#5f2433',w-40,2);
      text(app,'—  '+name+'  —',x,y+h*.315,28,'#924431',w-36);
      star(c,x-w/2+14,y-h/2+6,18);
      button(app,entry,'接星星点亮心愿',true,press?.key==='entry');
    }
  };
}
