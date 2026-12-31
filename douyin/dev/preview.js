'use strict';

// Isolated fixture. No live API requests or writes during local testing.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const files = {'/':'dev/index.html', '/sky.jpg':'sky.jpg','/ma.woff':'ma.woff', '/core.js':'core.js', '/wishes.js':'wishes.js'};
const items = [];
http.createServer(async(req,res)=>{
  const url = new URL(req.url,'http://localhost').pathname;
  const json=(status,obj)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(obj));};
  if(url==='/api/wishes') {
    if(req.method==='GET')return json(200,{items,total:items.length});
    if(req.method!=='POST')return json(405,{error:'请使用 POST'});
    let body='';
    for await(const chunk of req){body+=chunk;if(body.length>2048)return json(413,{error:'内容太长'});}
    try {
      const data=JSON.parse(body);
      const text=String(data.text||'').trim(), name=String(data.name||'').trim()||'匿名';
      if(!text || Array.from(text).length>100 || Array.from(name).length>12) return json(400,{error:'昵称或心愿长度不符'});
      const item={id:randomUUID(),text,name};
      items.unshift(item);
      return json(201,{item});
    }catch(_){return json(400,{error:'无效请求'});}
  }
  if(!Object.hasOwn(files,url))return json(404,{});
  const mime=url==='/'?'text/html':url.endsWith('.jpg')?'image/jpeg':url.endsWith('.woff')?'font/woff':'text/javascript';
  res.writeHead(200,{'content-type':mime+'; charset=utf-8','cache-control':'no-store'});
  fs.createReadStream(path.join(__dirname,'..',files[url])).pipe(res);
}).listen(Number(process.env.PORT)||4391,'127.0.0.1',function(){
  console.log('抖音小游戏 · 本地预览 http://127.0.0.1:'+this.address().port);
});
