import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {createWallServer} from '../server/index.mjs'

const origin='https://1070124410.github.io'
const post=(url,body,headers={})=>fetch(url,{
  method:'POST',headers:{origin,...headers},body:JSON.stringify(body)
})

async function wall(t){
  const dir=await mkdtemp(join(tmpdir(),'wish-wall-'))
  let server
  async function stop(){
    if(!server?.listening)return
    server.close()
    await once(server,'close')
  }
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true})})
  return async()=>{
    await stop()
    server=createWallServer(dir)
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    return 'http://127.0.0.1:'+server.address().port
  }
}

test('a Pages visitor publishes once, another reader sees it after restart, only the author can retract',async t=>{
  const start=await wall(t)
  const url=await start()
  const wish={name:'海鸥',text:'今年和家人一起去看海 🌊'}
  const response=await post(url+'/api/wishes',wish)
  assert.equal(response.status,201)
  assert.equal(response.headers.get('access-control-allow-origin'),origin)
  const {item,key}=await response.json()
  assert.ok(item.id&&key)
  assert.deepEqual(item,{id:item.id,...wish})
  assert.deepEqual(await (await fetch(url+'/api/wishes')).json(),{items:[item],total:1,next:null})

  const restarted=await start()
  const detail=restarted+'/api/wishes?id='+item.id
  assert.deepEqual(await (await fetch(detail)).json(),{item})
  assert.equal((await post(restarted+'/api/retract',{id:item.id,key:'wrong'})).status,403)
  assert.equal((await post(restarted+'/api/retract',{id:item.id,key})).status,200)
  assert.equal((await fetch(detail)).status,404)
})

test('the readiness probe checks the wall without serving storage or source files',async t=>{
  const start=await wall(t)
  const url=await start()
  assert.deepEqual(await (await fetch(url+'/healthz')).json(),{ok:true})
  for(const path of ['/wishes.sqlite','/data/wishes.sqlite','/api/wishes.ts','/server/index.mjs']){
    assert.equal((await fetch(url+path)).status,404)
  }
  const api=url+'/api/wishes'
  assert.equal((await fetch(api,{headers:{origin:'https://example.org'}})).status,403)
  assert.equal((await fetch(api,{method:'OPTIONS',headers:{origin}})).status,204)
  assert.equal((await post(api,{text:'x'.repeat(4096)})).status,413)
  assert.equal((await post(api,{text:' '})).status,400)
  assert.equal((await post(api,{text:'早睡'})).status,201)
  assert.equal((await post(api,{text:'早起'})).status,201)
})

test('two visitors on the same network can publish together but repeated posts are limited',async t=>{
  const start=await wall(t)
  const api=await start()+'/api/wishes'
  const first='a'.repeat(32),second='8'.repeat(32)
  const [a,b]=await Promise.all([
    post(api,{text:'去听音乐会',client:first}),
    post(api,{text:'有空多陪家人',client:second})
  ])
  assert.deepEqual([a.status,b.status],[201,201])
  assert.equal((await post(api,{text:'有空多陪家人',client:'c'.repeat(32)})).status,429)
  assert.equal((await post(api,{text:'早点睡觉',client:second})).status,429)
  const page=await (await fetch(api)).json()
  assert.equal(page.total,2)
  for(const item of page.items)assert.deepEqual(Object.keys(item).sort(),['id','name','text'])
})
