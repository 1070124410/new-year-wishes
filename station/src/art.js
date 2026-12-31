import sky from './background.js';

const tau = Math.PI * 2;
// Keep names and short phrases intact when the Chinese copy has no central comma.
const firstLines = ['今年想带爸妈','希望小狗的白胡子','希望奶奶能一直','想把那本写了三年',
  '在陌生城市交到','今年要学会做','希望抢到两张','勇敢一点，去面试',
  '希望我的第一款小游戏','想遇见一个不用假装开心','练出人生第一个'];
export function text(app, value, x, y, size, color, width=620, lines=1) {
  if(lines===2 && value.length*size>width){
    // Prefer a punctuation break, keeping both lines the same size on narrow cards.
    const comma=value.indexOf('，')+1;
    const half=Math.ceil(value.length/2);
    const first=firstLines.find(part=>value.startsWith(part));
    const mid=first ? first.length : comma && Math.abs(comma-half)<=3 ? comma : half;
    const fit=Math.min(size,Math.floor(width/Math.max(mid,value.length-mid)));
    text(app,value.slice(0,mid),x,y-fit*.65,fit,color,width);
    text(app,value.slice(mid),x,y+fit*.65,fit,color,width);
    return;
  }
  app.ctx.fillStyle=color;
  app.drawFittedText(value,x,y,width,lines*size*1.38,{fontFamily:app.font,fontSize:size,minFontSize:24,maxLines:lines,lineHeight:1.32});
}
export function dot(c,x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
export function line(c,x,y,dx,dy,color,width=2){
  c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
export function star(c,x,y,r){
  c.save();c.translate(x,y);c.beginPath();
  for(let i=0;i<10;i++){
    const a=i*tau/10-Math.PI/2,rad=r*(i%2 ? .49:1);
    if(i)c.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);else c.moveTo(0,-rad);
  }
  c.closePath();c.fillStyle='#ffd16b';c.fill();c.lineWidth=2;c.strokeStyle='#fff4bc';c.stroke();c.restore();
}
export function pill(c,x,y,w,h,r,color,edge){
  const l=x-w/2,t=y-h/2;
  c.beginPath();c.moveTo(l+r,t);
  c.arcTo(l+w,t,l+w,t+h,r);c.arcTo(l+w,t+h,l,t+h,r);
  c.arcTo(l,t+h,l,t,r);c.arcTo(l,t,l+w,t,r);
  c.fillStyle=color;c.fill();
  if(edge){c.lineWidth=2;c.strokeStyle=edge;c.stroke();}
}
export function lantern(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s);
  for(const r of [95,72,56])dot(c,0,0,r,'rgba(255,150,60,0.065)');
  c.beginPath();c.moveTo(-46,-56);c.quadraticCurveTo(0,-69,46,-56);
  c.quadraticCurveTo(52,-14,29,52);c.lineTo(-29,52);c.quadraticCurveTo(-52,-14,-46,-56);
  c.fillStyle='#fc633c';c.fill();
  c.beginPath();c.moveTo(-40,-45);c.quadraticCurveTo(0,-54,40,-45);
  c.lineTo(26,46);c.lineTo(-26,46);c.fillStyle='#ff9b47';c.fill();
  for(const k of [-1,1])line(c,k*23,-57,-k*11,105,'#ffcf73',2);
  dot(c,0,32,20,'#ffc956');dot(c,0,36,12,'#fff2b3');
  pill(c,0,51,62,9,4,'#ffd881','#a84b34');
  line(c,0,55,0,17,'#ffd887');dot(c,0,73,5,'#ff6746');c.restore();
}
export function button(app,rect,value,main,pressed=false){
  const {x,y,w,h}=rect;
  pill(app.ctx,x,y,w,h,h/2,pressed?'#fdaf67':main?'#ffda8f':'#242443',main?'#fff2c9':'#c39778');
  text(app,value,x,y+1,36,(main||pressed)?'#582336':'#ffedcd',w-16);
}
export const inside=(p,r)=>p&&Math.abs(p.x-r.x)<=r.w/2 && Math.abs(p.y-r.y)<=r.h/2;

export function shower(c,x,y,life,color='#ffe4a0',size=1){
  if(life<0 || life>=1)return;
  c.globalAlpha=Math.sin(life*Math.PI)**.6;
  for(let i=0;i<42;i++){
    const a=tau*i/42,r=(1-(1-life)**3)*size*(i%2?175:110);
    const dx=Math.cos(a)*r,dy=Math.sin(a)*r;
    const px=x+dx,py=y+dy+life*life*62;
    line(c,px,py,-dx*.21,-dy*.21-3,color,i%2?2:4);
    dot(c,px,py,3,'#fff6cb');
  }
  c.globalAlpha=1;
}

export function paintSky(app,assets,t){
  const c=app.ctx, {width:w,height:h}=app.canvas;
  c.setTransform(1,0,0,1,0,0);
  const image=sky&&assets.get(sky);
  if(image){
    const k=Math.max(w/image.width,h/image.height);
    c.drawImage(image,(w-image.width*k)/2,h-image.height*k,image.width*k,image.height*k);
    c.fillStyle='rgba(8,6,39,.37)';c.fillRect(0,0,w,h);
  }else{
    c.fillStyle="#14143b";c.fillRect(0,0,w,h);
    const bg=c.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,'#14143b');bg.addColorStop(.55,'#393766');bg.addColorStop(.79,'#be696b');bg.addColorStop(1,'#171830');
    c.fillStyle=bg;c.fillRect(0,0,w,h);
  }
  app.applyDesignTransform();
  if(!image){
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(-800,2600);
      for(let x=-800;x<=1520;x+=18)c.lineTo(x,1160+j*105+Math.sin(x*.01+j)*56+Math.sin(x*.019+j)*38);
      c.lineTo(1520,2600);c.fillStyle=['#70395a','#38284f','#1a1736'][j];c.fill();
    }
  }
  for(let i=0;i<72;i++){
    c.globalAlpha=.6+.35*Math.sin(t*1.2+i);
    dot(c,(i*313)%766,(i*677)%1548,i%9?1.5:3,'#fff8cc');
  }
  c.globalAlpha=1;
  for(let j=0;j<8;j++)lantern(c,j%2?653-j*5:46+j*9,1480-((423*j+16*t)%1480),.19+(j%3)*.085);
  shower(c,112,400,(t%5)/2,'#ffb897',.92);
  shower(c,640,286,((t+2.4)%5)/2,'#ffe994',.74);
}
