import http from "node:http"
import {readFile} from "node:fs/promises"
const types={jpg:'image/jpeg',webp:'image/webp',html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',svg:'image/svg+xml',woff:'font/woff',png:'image/png'}
const port=Number(process.env.PORT||4387)
http.createServer(async (req,res)=>{
  const pathname=new URL(req.url,'http://localhost').pathname
  const file=pathname.endsWith('/')?'index.html':pathname.split('/').pop()
  const type=types[file.split('.').pop()]
  if(!type) return res.writeHead(404).end()
  try{
    let data=await readFile(new URL('../docs/'+file,import.meta.url))
    if(process.env.LOCAL_API && file==='app.js') data=Buffer.from(data.toString().replaceAll('https://wish-river-2027.effervescentfancy2048.chatgpt.site',process.env.LOCAL_API))
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'}).end(data)
  } catch {res.writeHead(404).end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/new-year-wishes/'))
