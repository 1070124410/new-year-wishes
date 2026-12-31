// One decorative texture shared by all lanterns. All visitor text lives in DOM text nodes.
const colors = [
  ['#e85430','#ff9143','#ffe799','#fffcd0'],
  ['#cd4451','#ff875d','#ffcf93','#fff1c3'],
  ['#df6625','#ffb53c','#ffe494','#fffdd5'],
  ['#ce5341','#f88f62','#ffda92','#fffbd1']
]
export function paper(i) {
  const [deep,edge,inner,base]=colors[i%colors.length]
  const id='g'+i
  return `<svg viewBox="0 0 220 187" aria-hidden="true">
    <defs>
      <radialGradient id="${id}" cx=".5" cy=".75" r=".79">
        <stop stop-color="${base}"/><stop offset=".50" stop-color="${inner}"/><stop offset=".87" stop-color="${edge}"/><stop offset="1" stop-color="${deep}"/>
      </radialGradient>
      <linearGradient id="${id}b"><stop stop-color="${deep}"/><stop offset=".5" stop-color="#fff7ab"/><stop offset="1" stop-color="${deep}"/></linearGradient>
    </defs>
    <path d="M22 18Q110 -1 198 18Q205 20 204 34L187 131Q185 142 176 144Q110 157 44 144Q35 142 33 131L16 34Q14 21 22 18Z" fill="url(#${id})" stroke="#ffca76" stroke-width="1.2"/>
    <path d="M22 18Q110 1 198 18Q110 11 22 18M16 30L32 23L48 143L35 137ZM204 30L188 23L172 143L185 137Z" fill="${deep}" opacity=".36"/>
    <path d="M32 23Q110 9 188 23L172 141M32 23L48 141M18 28L32 23M202 28L188 23M19 33Q108 12 201 33M37 129Q108 144 183 129M37 133Q108 148 183 133" fill="none" stroke="#ffedaa" opacity=".78"/>
    <path d="M37 76L40 98M109 12V24M186 77L183 99" stroke="#fff5c8" opacity=".25"/>
    <g fill="#fff5b8">
      <path d="M110 13L112 21L121 23L112 25L110 33L108 25L99 23L108 21Z" />
      <circle cx="94" cy="23" r="1.4"/><circle cx="126" cy="23" r="1.4"/>
      <path d="M34 39l1 5 5 1-5 1-1 5-1-5-5-1 5-1ZM184 103l1 5 5 1-5 1-1 5-1-5-5-1 5-1Z"/>
    </g>
    <ellipse cx="110" cy="144" rx="63" ry="7" fill="url(#${id}b)" stroke="${deep}" stroke-width="1.6"/>
    <ellipse cx="110" cy="143" rx="49" ry="4" fill="#fffbba"/>
    <path d="M88 149L110 159L132 149M110 149V167" stroke="#ffba52" stroke-width="1.5" fill="none"/>
    <path d="M110 164Q106 165 106 179L110 177L114 179Q114 165 110 164" fill="#ff7443" stroke="#ffb24b"/>
    <path d="M105 160L110 155L115 160L110 165Z" fill="#fe4840" stroke="#ffdf8f"/>
  </svg>`
}
export function night(canvas) {
  const ctx=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let w,h,last=0,burst=[],flares=[]
  function size(){
    w=innerWidth;h=innerHeight
    const d=Math.min(devicePixelRatio||1,2)
    canvas.width=w*d;canvas.height=h*d;ctx.setTransform(d,0,0,d,0,0)
    flares=Array.from({length:Math.min(80,w/10)},()=>[Math.random()*w,Math.random()*h*.84,Math.random()*12])
  }
  size();addEventListener('resize',size)
  function fireworks(x=w/2,y=h*.42){
    if(reduced)return
    const t=performance.now()
    for(let j=0;j<46;j++){
      const theta=j*Math.PI*2/46,scale=(j%3===0?.58:1)*Math.min(w*.17,115)
      burst.push({x,y,t,dx:Math.cos(theta)*scale,dy:Math.sin(theta)*scale})
    }
  }
  function draw(t){
    if (t-last<(burst.length?24:55)) return
    last=t
    ctx.clearRect(0,0,w,h)
    ctx.fillStyle='#ffe99f'
    for(const [x,y,f] of flares){
      const wave=reduced? .2:Math.sin(t*.0013+f)
      ctx.globalAlpha=.46+.34*wave
      const r=1.4+wave*.9
      ctx.beginPath();ctx.moveTo(x-r*2,y);ctx.quadraticCurveTo(x,y,x,y-r*2.7);ctx.quadraticCurveTo(x,y,x+r*2,y);ctx.quadraticCurveTo(x,y,x,y+r*2.7);ctx.quadraticCurveTo(x,y,x-r*2,y);ctx.fill()
    }
    burst=burst.filter(b=>t-b.t<1450)
    for (const b of burst){
      const p=Math.max(0,(t-b.t)/1450),q=1-(1-p)**3
      ctx.globalAlpha=Math.sqrt(1-p)
      ctx.lineWidth=1.6;ctx.strokeStyle='#ffda87'
      ctx.beginPath();ctx.moveTo(b.x+b.dx*(q-.085),b.y+b.dy*(q-.085)+26*p*p)
      ctx.lineTo(b.x+b.dx*q,b.y+b.dy*q+29*p*p);ctx.stroke()
    }
    ctx.globalAlpha=1
  }
  if(w<780&&!reduced)fireworks(.08*w,.24*h)
  return {draw,fireworks}
}
