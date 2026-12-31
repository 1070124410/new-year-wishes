import QR from 'qrcode'
import {collection,starters} from './collection.js'
import {flow} from './flow.js'
import {startGame} from './star-game.js'
const $=s=>document.querySelector(s)
const panel=$('#panel'),sheet=$('#sheet'),game=$('#game'),wall=$('#wall')
const site='https://1070124410.github.io/new-year-wishes/'
const api='https://wish-river-2027.effervescentfancy2048.chatgpt.site'
const icons={
  list:'<path d="M7 5h13M7 12h13M7 19h13"/><path stroke-width="3" d="M3 5h.1M3 12h.1M3 19h.1"/>',
  star:'<path fill="currentColor" d="m12 2 3 6.4 7 .9-5.2 4.9 1.4 7-6.2-3.4-6.2 3.4 1.4-7L2 9.3l7-.9z"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  qr:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-3m-4-4v4m7-7v.1"/>',
  pen:'<path d="M13 5H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-6m1-9a2 2 0 0 1 1 3L11 16l-4 1 1-4L18 3a2 2 0 0 1 2 0ZM16 5l3 3"/>',
  pause:'<path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/>',
  resume:'<path d="M7 4v16l12-8Z" fill="currentColor"/>'
}
function icon(name){return '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">'+icons[name]+'</svg>'}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
let toastTimer,clean,posting=false,latest=[],nextPage=null,epoch=0,online=null
const length=s=>[...s].length
const local={
  get(k,def){try{return JSON.parse(localStorage.getItem('nyt27.'+k))??def}catch{return def}},
  set(k,v){try{localStorage.setItem('nyt27.'+k,JSON.stringify(v));return true}catch{return false}}
}
const myItems=local.get('mine',[])
const hidden=new Set(local.get('hidden',[]))
const visible=w=>!hidden.has(w.id)
const stream=flow(detail,()=>sheet.open||!game.hidden)
function syncControls(){
  const btn=$('#pause'),paused=stream.state.paused
  btn.title=paused?'继续飘动':'暂停飘动'
  btn.setAttribute('aria-label',btn.title)
  btn.firstElementChild.innerHTML=icon(paused?'resume':'pause')
  document.querySelectorAll('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.speed===stream.state.speed)))
}
stream.state.speed=local.get('speed',1)
syncControls()
$('#pause').onclick=()=>{stream.state.paused=!stream.state.paused;syncControls()}
for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{
  stream.state.speed=+b.dataset.speed;local.set('speed',stream.state.speed)
  stream.state.paused=false;syncControls()
}
function toast(t){
  $('#toast').textContent=t
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',2900)
}
function show(html){
  panel.innerHTML=html
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
  $('#close').focus({preventScroll:true})
}
function close(){
  if(!posting)sheet.close()
}
$('#close').onclick=close
sheet.oncancel=e=>{if(posting)e.preventDefault()}
sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}})
sheet.onclose=()=>{if(!sheet.open){panel.replaceChildren();render()}}
function render(){
  $('#count').textContent=online!==false?'点一盏天灯，读一个心愿':'离线赏灯 · 留言服务暂不可用'
  if(!sheet.open&&game.hidden)stream.display(latest.filter(visible))
}
async function request(path,body) {
  const abort=new AbortController(),tid=setTimeout(()=>abort.abort(),12000)
  try{
    const r=await fetch(api+'/api/'+path,{method:body?'POST':'GET',signal:abort.signal,referrerPolicy:'no-referrer',...(body?{headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)}:{})})
    const data=await r.json()
    if(!r.ok)throw Object.assign(Error(data.error||'暂时无法同步'),{public:true,status:r.status})
    return data
  }catch(e){if(e.public)throw e;throw Error('连不上心愿墙，请稍后再试。')}
  finally{clearTimeout(tid)}
}
async function refresh(){
  const turn=++epoch
  try{
    const page=await request('wishes')
    if(turn!==epoch)return
    if(!Array.isArray(page.items))throw Error()
    online=true;latest=page.items;nextPage=page.next
  }catch{if(turn===epoch)online=false}
  render()
}
const action=(id,label,cls='cta')=>'<button class="'+cls+'" id="'+id+'">'+label+'</button>'
const heading=(title,plain=false)=>'<h2 id="sheetTitle"'+(plain?' class="plain"':'')+'>'+title+'</h2>'
const errorLine='<p class="error" role="alert"></p>'
const stamp='<img class="stamp" alt="" src="./icon.svg">'
function compose(){
  show(heading('写下心愿')+`<form>
    <label for="text">新年心愿<small id="left"></small></label>
    <textarea id="text" name="text" placeholder="新的一年，我希望……" required maxlength="200" rows="4"></textarea>
    <label for="name">昵称<small>选填，最多 12 字</small></label>
    <input id="name" name="name" placeholder="匿名" autocomplete="off" maxlength="24">
    <p class="sub">心愿和昵称将公开展示，请勿填写联系方式。</p>
    <p class="sub" id="draftInfo">${online===false?"暂时连不上心愿墙，可先写下草稿。":""}</p>
    ${errorLine}<button type="submit" class="cta" id="send">放飞心愿</button>
  </form>`)
  const text=$('#text'),name=$('#name'),send=$('#send')
  name.value=local.get('name','')
  text.value=local.get('draft','')
  function count(){
    const n=length(text.value)
    $('#left').textContent=n+' / 100'
    send.disabled=n>100||!text.value.trim()||length(name.value.trim())>12||posting
    const saved=local.set('draft',text.value)
    if(online===false && text.value)$('#draftInfo').textContent=saved?'草稿已存在这台设备上，尚未发送。':'草稿未保存，请勿关闭页面。'
  }
  text.oninput=count;name.oninput=count;count()
  $('form').onsubmit=async e=>{
    e.preventDefault()
    if(posting||send.disabled)return
    posting=true;send.disabled=text.disabled=name.disabled=true;send.textContent='放飞中…'
    $('.error').textContent=''
    try{
      const {item,key}=await request('wishes',{name:name.value.trim(),text:text.value.trim()})
      epoch++;online=true
      local.set('name',name.value.trim());local.set('draft','')
      myItems.unshift({...item,key})
      const saved=local.set('mine',myItems)
      latest=[item,...latest.filter(w=>w.id!==item.id)]
      sheet.close()
      render()
      stream.fire(innerWidth*.38,innerHeight*.34)
      setTimeout(()=>stream.fire(innerWidth*.67,innerHeight*.47),300)
      toast(saved?'心愿已放飞，在「全部心愿」里可以找到它':'心愿已放飞。此设备无法保存收回凭证')
    }catch(err){
      $('.error').textContent=err.message
      if(!err.public && local.set('draft',text.value))$('#draftInfo').textContent='草稿已保存在本机，未公开发送。'
      send.disabled=text.disabled=name.disabled=false;send.textContent='重新放飞'
    }finally{posting=false}
  }
}
function detail(item,back){
  const mine=myItems.find(w=>w.id===item.id)
  show(stamp+heading(item.sample?'预置心愿':'心愿详情',true)+'<blockquote></blockquote><p class="sub" id="author"></p>'+errorLine+
    action('another','分享这盏灯')+
    '<div class="center">'+(back?action('back','返回列表','link'):'')+
    (item.sample?'':action('remove',mine?'收回心愿':'隐藏这条心愿','link'))+'</div>')
  $('blockquote').textContent=item.text
  $('#author').textContent='— '+item.name+' —'
  $('#another').onclick=()=>share(item)
  if(back)$('#back').onclick=back
  if(!item.sample)$('#remove').onclick=()=>{
    show(heading(mine?'收回这盏心愿灯？':'在此设备隐藏？',true)+'<p class="sub">'+(mine?'收回后，大家将无法再查看这条心愿。':'只影响这台设备上的显示。')+'</p>'+errorLine+
      action('ok',mine?'确认收回':'隐藏')+'<div class="center">'+action('cancel','取消','link')+'</div>')
    $('#cancel').onclick=()=>detail(item,back)
    $('#ok').onclick=async()=>{
      if(mine){
        $('#ok').disabled=$('#cancel').disabled=true;posting=true
        try{await request('retract',{id:item.id,key:mine.key})}
        catch(err){$('.error').textContent=err.message;$('#ok').disabled=$('#cancel').disabled=false;return}
        finally{posting=false}
        myItems.splice(myItems.indexOf(mine),1);local.set('mine',myItems)
        latest=latest.filter(w=>w.id!==item.id);epoch++
      }else{hidden.add(item.id);local.set('hidden',[...hidden])}
      close();toast(mine?'已收回心愿':'已在此设备隐藏')
      refresh()
    }
  }
}
function browse(mine=false,extra=[],cursor=nextPage,scroll=0){
  show(heading('全部心愿',true)+'<div class="tabs">'+action('all','心愿墙',mine?'':'chosen')+action('own','我的心愿',mine?'chosen':'')+'</div><div id="entries"></div>'+errorLine+
    action('writeNow','写下心愿'))
  $('#all').onclick=()=>browse();$('#own').onclick=()=>browse(true);$('#writeNow').onclick=compose
  const list=$('#entries')
  const data=mine?myItems:collection([...latest,...extra].filter(visible))
  if(!data.length){
    const msg=document.createElement('p')
    msg.className='sub';msg.textContent=mine?'这台设备还没有放飞的心愿':online?'还没有心愿，来点亮第一盏灯吧':'暂时连不上心愿墙'
    list.append(msg)
  }
  for(const item of data){
    const btn=document.createElement('button'),by=document.createElement('small')
    btn.className='row';btn.textContent=item.text;by.textContent='— '+item.name+(item.sample?' · 预置心愿':'')
    btn.append(by);btn.onclick=()=>{const y=list.scrollTop;detail(item,()=>browse(mine,extra,cursor,y))}
    list.append(btn)
  }
  if(!mine&&cursor){
    const more=document.createElement('button')
    more.className='link';more.textContent='查看更早的心愿'
    more.onclick=async()=>{
      more.disabled=true
      try{
        const page=await request('wishes?before='+encodeURIComponent(cursor))
        if(more.isConnected)browse(false,[...extra,...page.items],page.next,list.scrollTop)
      }catch(e){if(more.isConnected){$('.error').textContent=e.message;more.disabled=false}}
    }
    list.append(more)
  }
  list.scrollTop=scroll
}
async function share(item){
  const url=site+(item?'#wish='+encodeURIComponent(item.id):'')
  show(heading('扫码分享',true)+'<p class="sub">'+(item?'扫码打开这盏灯，也写下你的心愿':'邀请朋友一起放飞新年心愿')+'</p><img id="qr" alt="新年心愿墙二维码"><p class="sub">长按图片保存二维码</p>'+action('copy','复制链接')+'<div class="center">'+action('save','保存二维码','link')+(!item?action('poster','邀请海报','link'):'')+(navigator.share?action('native','分享给朋友','link'):'')+'</div>'+errorLine)
  const img=$('#qr')
  img.src=item?await QR.toDataURL(url,{margin:4,scale:12,errorCorrectionLevel:'Q',color:{dark:'#14214b'}}):'./invite.png'
  if(!img.isConnected)return
  $('#save').onclick=()=>{const a=document.createElement('a');a.href=img.src;a.download='2027新年心愿墙.png';a.click()}
  $('#copy').onclick=async e=>{
    const b=e.currentTarget
    try{await navigator.clipboard.writeText(url);b.textContent='已复制'}
    catch{if(b.isConnected){const i=document.createElement('input');i.value=url;i.readOnly=true;$('.error').before(i);i.select();$('.error').textContent='长按复制上方链接'}}
  }
  if($('#poster'))$('#poster').onclick=()=>{
    show(heading('邀请海报',true)+'<img id="posterImg" src="./invitation.jpg" alt="2027 新年心愿墙扫码邀请海报"><p class="sub">长按海报保存，发给朋友一起许愿</p>'+action('download','保存海报'))
    $('#download').onclick=()=>{
      const a=document.createElement('a')
      a.href='./invitation.jpg'
      a.download='2027新年心愿墙.jpg'
      a.click()
    }
  }
  if($('#native'))$('#native').onclick=()=>navigator.share({title:'新年心愿墙',url}).catch(()=>{})
}
$('#browse').onclick=()=>browse()
$('#write').onclick=compose
$('#share').onclick=()=>share()
function leave(){clean?.();clean=null;game.hidden=true;wall.inert=false;$('#play').focus();render()}
$('#play').onclick=()=>{wall.inert=true;game.hidden=false;clean=startGame(game,leave,()=>{leave();compose()})}
addEventListener('keydown',e=>{if(e.key==='Escape'&&!game.hidden)leave()})
async function linked(){
  const id=new URLSearchParams(location.hash.slice(1)).get('wish')
  if(!id||id.length>60)return
  const starter=starters.find(w=>w.id===id)
  if(starter)return detail(starter)
  try{
    const {item}=await request('wishes?id='+encodeURIComponent(id))
    if(!sheet.open&&game.hidden)detail(item)
  }catch(e){toast(e.message)}
}
addEventListener('hashchange',linked)
linked();refresh()
setInterval(()=>{if(!document.hidden&&!sheet.open&&game.hidden&&!posting)refresh()},15000)
addEventListener('online',refresh)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
