import test from 'node:test'
import assert from 'node:assert/strict'
import QR from 'qrcode'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'
import {cardHash,readCard,cleanWish} from '../web/cards.js'

test('a shared card contains only the nickname and wish, even when the lamp has a deletion key',()=>{
  const wish={name:'小舟',text:'愿我们常见面 🌙'}
  const hash=cardHash({...wish,id:'device-123',key:'private-key',local:true})
  assert.match(hash,/^#card=[A-Za-z0-9_-]+$/)
  const payload=JSON.parse(Buffer.from(hash.slice(6),'base64url').toString('utf8'))
  assert.deepEqual(payload,[wish.name,wish.text])
  assert.deepEqual(readCard(hash),{...wish,card:true})
})

test('a 300 CSS pixel card QR at 2x resolution preserves a full-length Unicode wish',async()=>{
  const wish={name:'星🌟'.repeat(6),text:'愿🎇'.repeat(50)}
  const url='https://1070124410.github.io/new-year-wishes/'+cardHash(wish)
  const {width,height,data}=PNG.sync.read(await QR.toBuffer(url,{
    width:600,margin:4,errorCorrectionLevel:'M',color:{dark:'#14214b'}
  }))
  const scan=jsQR(new Uint8ClampedArray(data),width,height)
  assert.equal(scan?.data,url)
  assert.deepEqual(readCard(new URL(scan.data).hash),{...wish,card:true})
})

test('local wishes use the same nickname, Unicode, length and contact rules as the wall',()=>{
  assert.deepEqual(cleanWish('  ','  平安\n\u202e 喜乐 '),{name:'匿名',text:'平安 喜乐'})
  assert.deepEqual(cleanWish('Cafe\u0301','☀️'),{name:'Café',text:'☀️'})
  for(const [name,text] of [['','\u200b'],['','🎇'.repeat(101)],['灯'.repeat(13),'好'],
    ['','https://example.com'],['13800138000','好'],['','加我：test123']]){
    assert.equal(cleanWish(name,text),null)
  }
})

test('untrusted links cannot open malformed, oversized or prohibited cards',()=>{
  const forge=payload=>'#card='+Buffer.from(JSON.stringify(payload)).toString('base64url')
  for(const hash of ['#wish=old-id','#card=','#card=%%%','#card='+'A'.repeat(5000),
    forge(['小舟',42]),forge(['小舟','愿望','key']),forge(['小舟','https://example.com']),
    forge(['小舟','愿'.repeat(101)]),forge({id:'fake',name:'小舟',text:'内容'})]){
    assert.equal(readCard(hash),null)
  }
})
