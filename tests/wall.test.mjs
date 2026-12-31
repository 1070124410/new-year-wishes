import test from 'node:test'
import assert from 'node:assert/strict'
import {collection,starters} from '../web/collection.js'
import {readFile} from 'node:fs/promises'
import {PNG} from 'pngjs'
import jsQR from 'jsqr'

test("32 prewritten wishes, visitors first, no duplicate text",()=>{
 assert.equal(starters.length,32)
 assert.equal(new Set(starters.map(w=>w.text)).size,32)
 assert.ok(starters.every(w=>w.sample && w.name && w.text))
 const real={id:'abc',text:starters[1].text,name:'visitor'}
 const all=collection([real]);assert.equal(all[0],real)
 assert.equal(all.length,32);assert.equal(all.filter(w=>w.text===real.text).length,1)
 const many=Array.from({length:80},(_,i)=>({id:String(i),name:'n',text:String(i)}))
 assert.deepEqual(collection(many),many)
})
test("the invitation QR decodes to the Pages URL",async()=>{
 const {data,width,height}=PNG.sync.read(await readFile(new URL('../docs/invite.png',import.meta.url)))
 assert.equal(jsQR(new Uint8ClampedArray(data),width,height).data,'https://1070124410.github.io/new-year-wishes/')
})
test("local-only D1 write, duplicate prevention, read from a second client and undo", {skip:!process.env.TEST_LOCAL_D1},async()=>{
 const root='http://127.0.0.1:8789/api/'
 const post=(path,body)=>fetch(root+path,{method:'POST',body:JSON.stringify(body),headers:{'Origin':'https://1070124410.github.io'}})
 for(const text of ['  ','㊗'.repeat(101),'https://example.com'])assert.equal((await post('wishes',{text})).status,400)
 const body={name:'小船',text:'隔离验证 '+String(Date.now()).slice(-7)+' 🌊'}
 const r=await post('wishes',body)
 assert.equal(r.headers.get('Access-Control-Allow-Origin'),'https://1070124410.github.io')
 assert.equal(r.status,201)
 const {item,key}=await r.json()
 assert.equal((await post('wishes',body)).status,429)
 const list=await (await fetch(root+'wishes')).json()
 assert.deepEqual(list.items.find(w=>w.id===item.id),{id:item.id,...body})
 assert.deepEqual((await (await fetch(root+'wishes?id='+item.id)).json()).item,item)
 assert.equal((await post('retract',{id:item.id,key:'wrong'})).status,403)
 assert.equal((await post('retract',{id:item.id,key})).status,200)
 assert.equal((await fetch(root+'wishes?id='+item.id)).status,404)
})
