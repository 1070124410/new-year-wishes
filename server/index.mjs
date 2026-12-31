import {createServer} from 'node:http'
import {chownSync,mkdirSync} from 'node:fs'
import {handleWishes} from '../api/wishes.ts'
import {openWall} from './sqlite.mjs'
import {petalPost} from './petal-post.mjs'

async function dispatch(req,db){
  const url=new URL('http://wall.internal'+req.url)
  if(url.pathname==='/petal-post'||url.pathname.startsWith('/petal-post/')){
    return petalPost(req,url)
  }
  if(req.method==='GET'&&url.pathname==='/healthz'){
    db.prepare('UPDATE wishes SET name=name WHERE 0').run()
    return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}})
  }
  if(!['/api/wishes','/api/retract'].includes(url.pathname)){
    return new Response(null,{status:404})
  }
  if(!['GET','POST','OPTIONS'].includes(req.method))return new Response(null,{status:405})
  const headers=new Headers()
  for(const field of ['origin','content-length']){
    if(req.headers[field])headers.set(field,req.headers[field])
  }
  const request=new Request(url,{
    method:req.method,headers,
    ...(req.method==='POST'?{body:req,duplex:'half'}:{})
  })
  return handleWishes(request,db,'session')
}

export function createWallServer(dir){
  const db=openWall(dir)
  const server=createServer({requestTimeout:15000},async(req,res)=>{
    try{
      const response=await dispatch(req,db)
      const body=Buffer.from(await response.arrayBuffer())
      res.writeHead(response.status,Object.fromEntries(response.headers)).end(body)
    }catch{
      res.writeHead(503,{'Cache-Control':'no-store'}).end()
    }
  })
  server.on('close',()=>db.close())
  return server
}

if(import.meta.main){
  const dir=process.env.DATA_DIR||'/data/wall'
  // Newly mounted volumes can be root-owned. Drop all privileges before
  // opening SQLite or accepting any requests in the official Node image.
  if(process.getuid?.()===0){
    mkdirSync(dir,{recursive:true,mode:0o700})
    chownSync(dir,1000,1000)
    process.setgroups([])
    process.setgid('node')
    process.setuid('node')
  }
  const server=createWallServer(dir)
  server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>{
    console.log('Wish wall listening on',server.address().port)
  })
  process.once('SIGTERM',()=>server.close())
  process.once('SIGINT',()=>server.close())
}
