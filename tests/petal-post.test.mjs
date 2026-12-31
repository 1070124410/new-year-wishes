import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {test} from 'node:test'
import {createWallServer} from '../server/index.mjs'

test('petal post opens at its own path and serves every image without exposing wall files',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'petal-post-'))
  const server=createWallServer(dir)
  t.after(async()=>{
    await new Promise(resolve=>server.close(resolve))
    await rm(dir,{recursive:true,force:true})
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const origin='http://127.0.0.1:'+server.address().port
  const get=(path,options)=>fetch(origin+path,{redirect:'manual',...options})
  const base='/petal-post/'
  const redirect=await get('/petal-post?v=2')
  assert.equal(redirect.status,308)
  assert.equal(new URL(redirect.headers.get('location'),origin).href,origin+base+'?v=2')

  const page=await get(base,{headers:{'accept-encoding':'gzip'}})
  assert.equal(page.status,200)
  assert.equal(page.headers.get('content-encoding'),'gzip')
  const html=await page.text()
  assert.match(html,/<title>花语邮局/)
  const plain=await get(base+'index.html',{headers:{'accept-encoding':'identity'}})
  assert.equal(plain.status,200)
  assert.equal(plain.headers.get('content-encoding'),null)
  assert.equal(await plain.text(),html)
  const noGzip=await get(base,{method:'HEAD',headers:{'accept-encoding':'br, gzip;q=0'}})
  assert.equal(noGzip.headers.get('content-encoding'),null)
  for(const path of [base,base+'index.html']){
    const head=await get(path,{method:'HEAD'})
    assert.equal(head.status,200)
    assert.match(head.headers.get('content-type'),/^text\/html/)
    assert.equal(await head.text(),'')
  }

  const files=JSON.parse(html.match(/<script[^>]+id="files"[^>]*>([\s\S]*?)<\/script>/)[1])
  const images=Object.values(files).flat().filter(Boolean)
  assert.ok(images.length>0)
  for(const file of images){
    assert.equal(new URL(file,origin+base).href,origin+base+file)
    const image=await get(base+file)
    assert.equal(image.status,200,file)
    assert.match(image.headers.get('cache-control'),/immutable/)
    assert.equal(image.headers.get('content-type'),'image/webp')
    assert.equal(Buffer.from(await image.arrayBuffer()).toString('ascii',8,12),'WEBP',file)
  }

  assert.equal((await get(base,{method:'POST'})).status,405)
  for(const path of ['missing.webp','server/index.mjs','..%2Fserver%2Findex.mjs']){
    assert.equal((await get(base+path)).status,404,path)
  }
  assert.deepEqual(await (await get('/healthz')).json(),{ok:true})
})
