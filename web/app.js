import QR from 'qrcode'
import {cardHash,readCard,cleanWish} from './cards.js'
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
let myItems=local.get('mine',[])
// A shared link may open a second tab while the original wall stays open.
function updateMine(add,removeId,confirmed=false){
  const next=local.get('mine',myItems).filter(w=>w.id!==removeId)
  if(add)next.unshift(add)
  const saved=local.set('mine',next)
  if(saved||confirmed)myItems=next
  return saved
}
addEventListener('storage',e=>{
  if(e.key==='nyt27.mine'){
    myItems=local.get('mine',[])
    render()
  }
})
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
function deviceItems(){return myItems.filter(w=>w.device)}
function render(){
  $('#count').textContent=online!==false?'点一盏天灯，读一个心愿':'公共墙暂不可用 · 可在本机放飞'
  if(!sheet.open&&game.hidden)stream.display([...deviceItems(),...latest.filter(visible)])
}
async function request(path,body) {
  const abort=new AbortController(),tid=setTimeout(()=>abort.abort(),body?12000:6500)
  try{
    const r=await fetch(api+'/api/'+path,{method:body?'POST':'GET',signal:abort.signal,referrerPolicy:'no-referrer',...(body?{headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify(body)}:{})})
    const data=await r.json()
    if(!r.ok){
      if(r.status<500&&typeof data?.error==='string')throw Object.assign(Error(data.error),{public:true})
      throw Error()
    }
    return data
  }catch(e){if(e.public)throw e;throw Error('暂时无法连接公共墙，请检查网络后重试。')}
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
  if(turn===epoch){
    render()
    if($('#check')?.disabled&&!posting)updateMode()
  }
}
const action=(id,label,cls='cta')=>'<button type="button" class="'+cls+'" id="'+id+'">'+label+'</button>'
const heading=(title,plain=false)=>'<h2 id="sheetTitle"'+(plain?' class="plain"':'')+'>'+title+'</h2>'
const errorLine='<p class="error" role="alert"></p>'
const stamp='<img class="stamp" alt="" src="./icon.svg">'
function fly(message){
  sheet.close()
  render()
  stream.fire(innerWidth*.38,innerHeight*.34)
  setTimeout(()=>stream.fire(innerWidth*.67,innerHeight*.47),300)
  toast(message)
}
function storeLamp(wish,received=false){
  if(local.get('mine',myItems).some(w=>w.device&&w.name===wish.name&&w.text===wish.text)){
    $('.error').textContent='这盏灯已经在本机了，可在「我的心愿」查看。'
    return false
  }
  const lamp={name:wish.name,text:wish.text,id:'device-'+crypto.getRandomValues(new Uint32Array(4)).join('-'),device:true,received}
  if(!updateMine(lamp)){
    $('.error').textContent='浏览器无法保存，请先复制心愿再离开。'
    return false
  }
  return true
}
function clearDraft(){
  local.set('name',$('#name').value.trim())
  if(local.get('draft','')!==$('#text').value)return
  local.set('draft','')
  local.set('draftName',null)
}
function updateMode(){
  const send=$('#send'),save=$('#store'),check=$('#check')
  send.hidden=online!==true
  save.className=online?'link':'cta'
  check.hidden=online===true
  check.disabled=online===null
  check.textContent=online===null?'正在连接公共墙…':'重新连接公共墙'
  $('#mode').textContent=online?'发布后，所有人都能看到心愿和昵称。':
    (online===false?'暂时连不上公共墙。':'')+'本机放飞只保存在当前浏览器，可单独扫码分享。'
}
function compose(){
  show(heading('写下心愿')+`<form>
    <label for="text">新年心愿<small id="left"></small></label>
    <textarea id="text" name="text" placeholder="新的一年，我希望……" required maxlength="200" rows="4"></textarea>
    <label for="name">昵称<small>选填，最多 12 字</small></label>
    <input id="name" name="name" placeholder="匿名" autocomplete="off" maxlength="24">
    <p class="sub" role="status" id="mode"></p>
    <p class="sub" id="draftInfo"></p>
    ${errorLine}
    <div class="choices">
      ${action('send','发布到公共墙')}${action('check','重新连接公共墙','link')}
      ${action('store','在本机放飞')}
    </div>
  </form>`)
  const text=$('#text'),name=$('#name'),send=$('#send'),save=$('#store')
  name.value=local.get('draftName',local.get('name',''))
  text.value=local.get('draft','')
  function count(){
    const n=length(text.value)
    $('#left').textContent=n+' / 100'
    send.disabled=save.disabled=n>100||!text.value.trim()||length(name.value.trim())>12||posting
    const saved=local.set('draft',text.value)&&local.set('draftName',name.value)
    $('#draftInfo').textContent=saved?(n?'草稿已存本机，请勿填写联系方式。':'请勿填写联系方式。'):'草稿无法保存，请先复制心愿再离开。'
  }
  text.oninput=count;name.oninput=count;count();updateMode()
  $('form').onsubmit=e=>e.preventDefault()
  $('#check').onclick=()=>{
    online=null
    updateMode()
    refresh()
  }
  save.onclick=()=>{
    const wish=cleanWish(name.value,text.value)
    if(!wish){$('.error').textContent='请填写有效心愿，去掉联系方式和链接。';return}
    if(!storeLamp(wish))return
    clearDraft()
    fly('已在本机放飞，轻点这盏灯即可分享')
  }
  send.onclick=()=>publish({name:name.value.trim(),text:text.value.trim()})
}
async function publish(wish,original){
  if(posting)return
  const send=$('#send')
  const inputs=panel.querySelectorAll('button,textarea,input')
  posting=true
  for(const input of inputs)input.disabled=true
  send.textContent='发布中…'
  $('.error').textContent=''
  try{
    const {item,key}=await request('wishes',{name:wish.name,text:wish.text})
    if(!item?.id||!key)throw Error()
    epoch++;online=true
    if(!original)clearDraft()
    const saved=updateMine({...item,key},original?.id,true)
    latest=[item,...latest.filter(w=>w.id!==item.id)]
    fly(saved?'已发布到公共墙':'已公开发布，但此浏览器无法保存收回凭证')
  }catch(err){
    for(const input of inputs)input.disabled=false
    send.textContent='发布到公共墙'
    if(!err.public){
      epoch++;online=false
      if(!original)updateMode()
      else send.textContent='重新发布到公共墙'
    }
    $('.error').textContent=err.public?err.message:'未收到发布确认。再次发布前，请先查看公共墙，避免重复。'
  }finally{posting=false}
}
function detail(item,back){
  const mine=!item.card&&myItems.find(w=>w.id===item.id)
  const title=item.card?'朋友分享的心愿':item.device?(item.received?'收到的心愿':'本机心愿'):item.sample?'预置心愿':'心愿详情'
  const note=item.card?'这盏灯来自分享链接。收下后仅保存在当前浏览器。':item.device?'仅保存在当前浏览器，不会自动发布。':''
  show(stamp+heading(title,true)+'<blockquote></blockquote><p class="sub" id="author"></p>'+
    (note?'<p class="sub">'+note+'</p>':'')+errorLine+
    (item.card?action('keep','收进本机心愿墙'):action('another','分享这盏灯'))+
    '<div class="center">'+(back?action('back','返回列表','link'):'')+
    (item.card?action('respond','我也要写心愿','link'):'')+
    (item.device&&!item.received?action('publish','发布到公共墙','link'):'')+
    (item.sample||item.card?'':action('remove',item.device?'从本机移除':mine?'收回心愿':'隐藏这条心愿','link'))+'</div>')
  $('blockquote').textContent=item.text
  $('#author').textContent='— '+item.name+' —'
  if(item.card){
    $('#keep').onclick=()=>{
      if(!storeLamp(item,true))return
      fly('已收进本机心愿墙')
      history.replaceState(null,'',location.pathname+location.search)
    }
    $('#respond').onclick=compose
    return
  }
  $('#another').onclick=()=>share(item)
  if(back)$('#back').onclick=back
  if(item.sample)return
  if(item.device){
    if(!item.received)$('#publish').onclick=()=>{
      show(heading('公开这盏灯？',true)+'<blockquote></blockquote><p class="sub" id="author"></p>'+
        '<p class="sub">发布后，所有人都能看到心愿和昵称。请勿填写联系方式。</p>'+errorLine+
        action('send','发布到公共墙')+'<div class="center">'+action('cancel','取消','link')+'</div>')
      $('blockquote').textContent=item.text
      $('#author').textContent='— '+item.name+' —'
      $('#cancel').onclick=()=>detail(item,back)
      $('#send').onclick=()=>publish(item,item)
    }
    $('#remove').onclick=()=>{
      show(heading('从本机移除？',true)+'<p class="sub">已分享的链接和二维码仍能打开原文。</p>'+errorLine+
        action('ok','确认移除')+'<div class="center">'+action('cancel','取消','link')+'</div>')
      $('#cancel').onclick=()=>detail(item,back)
      $('#ok').onclick=()=>{
        if(!updateMine(null,item.id)){$('.error').textContent='移除失败，请检查浏览器存储。';return}
        close();toast('已从本机移除')
      }
    }
    return
  }
  $('#remove').onclick=()=>{
    show(heading(mine?'收回这盏心愿灯？':'在此设备隐藏？',true)+'<p class="sub">'+(mine?'收回后，大家将无法再查看这条心愿。':'只影响这台设备上的显示。')+'</p>'+errorLine+
      action('ok',mine?'确认收回':'隐藏')+'<div class="center">'+action('cancel','取消','link')+'</div>')
    $('#cancel').onclick=()=>detail(item,back)
    $('#ok').onclick=async()=>{
      if(mine){
        $('#ok').disabled=$('#cancel').disabled=true;posting=true
        try{await request('retract',{id:item.id,key:mine.key})}
        catch(err){$('.error').textContent=err.message;$('#ok').disabled=$('#cancel').disabled=false;return}
        finally{posting=false}
        updateMine(null,mine.id,true)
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
  const data=mine?myItems:collection([...deviceItems(),...latest,...extra].filter(visible))
  if(!data.length){
    const msg=document.createElement('p')
    msg.className='sub';msg.textContent=mine?'这台设备还没有放飞的心愿':online?'还没有心愿，来点亮第一盏灯吧':'暂时连不上心愿墙'
    list.append(msg)
  }
  for(const item of data){
    const btn=document.createElement('button'),by=document.createElement('small')
    btn.className='row';btn.textContent=item.text;by.textContent='— '+item.name+(item.device?(item.received?' · 本机收到':' · 仅本机'):item.sample?' · 预置心愿':'')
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
  const card=item?.device
  const url=site+(card?cardHash(item):item?'#wish='+encodeURIComponent(item.id):'')
  show(heading('扫码分享',true)+'<p class="sub">'+(card?'链接和二维码含心愿全文与昵称。任何拿到的人都能查看，分享后无法撤回。':item?'扫码打开这盏灯，也写下你的心愿':'邀请朋友一起放飞新年心愿')+'</p><img id="qr" alt="新年心愿墙二维码"><p class="sub">长按图片保存二维码</p>'+action('copy','复制链接')+'<div class="center">'+action('save','保存二维码','link')+(!item?action('poster','邀请海报','link'):'')+(navigator.share?action('native','分享给朋友','link'):'')+'</div>'+errorLine)
  const img=$('#qr')
  if(card)img.className='card-qr'
  img.src=item?await QR.toDataURL(url,{margin:4,scale:12,errorCorrectionLevel:card?'M':'Q',color:{dark:'#14214b'}}):'./invite.png'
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
  if(posting||!game.hidden)return
  if(location.hash.startsWith('#card=')){
    const item=readCard(location.hash)
    if(!item)return toast('心愿链接不完整或无效，请重新扫码。')
    return detail(item)
  }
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
