import {readFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'

const root='/petal-post/'
const site=new URL('./petal-post/',import.meta.url)
let index

// Keep the static site independent of SQLite. Only requests for the letter page
// need the HTML and its compressed representation, both immutable in this image.
async function page(){
  if(!index){
    const html=await readFile(new URL('index.html',site))
    index={html,gzip:gzipSync(html)}
  }
  return index
}

export async function petalPost(req,url){
  if(!['GET','HEAD'].includes(req.method)){
    return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}})
  }
  if(url.pathname==='/petal-post'){
    return new Response(null,{status:308,headers:{Location:root+url.search}})
  }
  const name=url.pathname.slice(root.length)||'index.html'
  const headers={
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff'
  }
  let body
  if(name==='index.html'){
    const {html,gzip}=await page()
    const accepts=(req.headers['accept-encoding']||'').split(',').some(value=>{
      const [encoding,weight='1']=value.trim().split(/\s*;\s*q\s*=\s*/i)
      return encoding.toLowerCase()==='gzip'&&Number(weight)>0
    })
    body=accepts?gzip:html
    if(accepts)headers['Content-Encoding']='gzip'
    headers.Vary='Accept-Encoding'
    headers['Content-Type']='text/html; charset=utf-8'
    headers['Cache-Control']='no-cache'
    headers['Content-Security-Policy']="default-src 'none'; img-src 'self' data: blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  }else if(/^[a-z0-9-]+-[a-f0-9]{8}\.webp$/.test(name)&&name.length<100){
    try{
      body=await readFile(new URL(name,site))
    }catch(error){
      if(error.code==='ENOENT')return new Response(null,{status:404})
      throw error
    }
    headers['Content-Type']='image/webp'
    headers['Cache-Control']='public, max-age=31536000, immutable'
  }else{
    return new Response(null,{status:404})
  }
  headers['Content-Length']=String(body.length)
  return new Response(req.method==='HEAD'?null:body,{headers})
}
