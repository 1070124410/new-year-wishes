import {paper,night} from './sky.js'
import {collection} from './collection.js'
export function flow(open, locked){
  const sky=document.querySelector('#sky')
  const scene=night(document.querySelector('#stars'))
  let slots=[],distance=0,last=performance.now(),source=[],pressed=null
  const state={paused:matchMedia('(prefers-reduced-motion: reduce)').matches,speed:1}
  function layout(){
    sky.style.setProperty('--sky-top',document.querySelector('header').getBoundingClientRect().bottom+3+'px')
    const w=sky.clientWidth,h=sky.clientHeight
    const cols=Math.max(2,Math.min(8,Math.floor(w/218)))
    const cell=w/cols, size=Math.min(238,cell*.998,Math.max(150,h*.51))
    const height=size*.85
    const step=Math.max(height+4,Math.min(h*.5,height*1.16))
    const rows=Math.max(2,Math.ceil((h+height)/step))
    const data=collection(source)
    const center=Math.floor((cols-1)/2)
    const order=Array.from({length:cols},(_,i)=>i).sort((a,b)=>Math.abs(a-center)-Math.abs(b-center))
    sky.style.setProperty('--txt',Math.max(15,Math.min(size/12.1,19))+'px')
    sky.style.setProperty('--by',Math.max(12,Math.min(size/15,14))+'px')
    distance=0
    slots=[]
    const fragment=document.createDocumentFragment()
    // Each lane has its own loop length so the last, incomplete row leaves no gaps.
    for (let i=0;i<data.length;i++){
      const col=order[i%cols],row=Math.floor(i/cols)
      const loop=Math.ceil((data.length-i%cols)/cols)*step
      const el=document.createElement('button')
      el.className='lamp'
      el.style.width=size+'px'
      el.innerHTML='<span class="paper">'+paper(i)+'<span class="words"><span class="wish"></span><span class="by"><span></span></span></span></span>'
      const item=data[i]
      el.querySelector('.wish').textContent=item.text
      el.querySelector('.by span').textContent=(item.device?'本机 · ':'')+item.name
      el.addEventListener('click',e=>{if(!e.detail||!dragged)open(item)})
      const shifts=[.05,-.34,.16,-.19,.13,-.32]
      const phase=col===center?.06:shifts[col%shifts.length]
      const a=(cell-size)*.32
      const x=cell*col+(cell-size)/2+(i%2===0?a:-a)
      const y=step*(row+phase)+h*.10
      slots.push({el,loop,x,y,height,tilt:[-3,3,-1.6,3.3,-2,1][i%6]})
      fragment.appendChild(el)
    }
    sky.replaceChildren(fragment)
    position()
  }
  function position(){
    const h=sky.clientHeight
    for(const s of slots){
      const y=((s.y-distance+s.height)%s.loop+s.loop)%s.loop-s.height
      const hide=y>h-10||y+s.height<10
      if (s.hide!==hide){
        s.el.hidden=hide
        s.hide=hide
      }
      if(hide)continue
      s.el.style.transform='translate3d('+s.x+'px,'+y+'px,0) rotate('+s.tilt+'deg)'
    }
  }
  let dragged=false
  sky.addEventListener('pointerdown',e=>{
    if(pressed!==null||!e.isPrimary)return
    dragged=false
    pressed={id:e.pointerId,y:e.clientY,dist:distance}
    e.target.setPointerCapture?.(e.pointerId)
  })
  sky.addEventListener('pointermove',e=>{
    if(e.pointerId!==pressed?.id)return
    if(Math.abs(pressed.y-e.clientY)>7)dragged=true
    if(dragged){distance=pressed.dist+pressed.y-e.clientY;position()}
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])sky.addEventListener(event,e=>{
    if(e.pointerId===pressed?.id)pressed=null
  })
  sky.addEventListener('wheel',e=>{distance+=Math.max(-75,Math.min(e.deltaY,75));position()},{passive:true})
  window.addEventListener('blur',()=>pressed=null)
  window.addEventListener('resize',layout)
  function tick(now){
    const dt=Math.min(70,now-last)/1000;last=now
    if(!locked()&&!document.hidden){
      if(!pressed&&!state.paused){distance+=dt*[8,19,47][state.speed];position()}
      if(!state.paused)scene.draw(now)
    }
    requestAnimationFrame(tick)
  }
  layout()
  requestAnimationFrame(tick)
  return {state,fire:scene.fireworks,display(items){
    if(pressed)return
    if(items.map(s=>s.id).join('/')===source.map(s=>s.id).join('/'))return
    source=items.slice()
    layout()
  }}
}
