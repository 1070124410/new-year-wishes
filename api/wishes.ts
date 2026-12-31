const PUBLIC_ORIGIN = "https://1070124410.github.io";
const selection = "id,name,text";
const normalize = (raw:unknown) => typeof raw === "string" ? raw.normalize("NFC")
  .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu, " ")
  .replace(/\s+/gu," ").trim() : "";
const digest = async (value:string) => {
  const bytes = await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b=>b.toString(16).padStart(2,"0")).join("");
};
const urlOrContact = /https?:|www\.|(?:^|\s)[^\s]+@[^\s]+\.[a-z]+|(?:\d[\s.-]*){11}|(?:微信|加群|加我|vx)\s*[:：号]?\s*[a-z0-9_-]{4,}/iu;
export async function handleWishes(request: Request, db: D1Database, limitBy:"ip"|"session"="ip") {
  const url = new URL(request.url);
  const origin=request.headers.get("origin");
  const base = {
    "Access-Control-Allow-Origin":origin||"*",
    "Access-Control-Allow-Methods":"GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":"Content-Type",
    "Access-Control-Max-Age":"3600",
    "Cache-Control":"no-store",
    "X-Content-Type-Options":"nosniff",
    "Vary":"Origin"
  };
  const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:base});
  const fail=(error:string,status=400)=>reply({error},status);
  if(origin && origin!==PUBLIC_ORIGIN && origin!==url.origin && !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
    return Response.json({error:"请从心愿墙打开"},{status:403});
  if(request.method==="OPTIONS") return new Response(null,{status:204,headers:base});
  if(!db) return fail("心愿墙暂时无法连接",503);
  try {
    if(request.method==="GET" && url.pathname==="/api/wishes"){
      const id=url.searchParams.get("id");
      if(id) {
        const item=await db.prepare("SELECT "+selection+" FROM wishes WHERE id=?").bind(id).first();
        return item?reply({item}):fail("心愿已收回或不存在",404);
      }
      const before=url.searchParams.get("before");
      const statement=before?
        db.prepare("SELECT "+selection+" FROM wishes WHERE seq < (SELECT seq FROM wishes WHERE id=?) ORDER BY seq DESC LIMIT 61").bind(before):
        db.prepare("SELECT "+selection+" FROM wishes ORDER BY seq DESC LIMIT 61");
      const [page,count]=await db.batch([statement,db.prepare("SELECT COUNT(*) as total FROM wishes")]);
      const items=page.results.slice(0,60);
      return reply({items,total:count.results[0].total,next:page.results.length>60?items[59].id:null});
    }
    if(request.method!=="POST") return fail("请求方式不支持",405);
    if(Number(request.headers.get("content-length"))>4096) return fail("内容太长了",413);
    const reader=request.body?.getReader();
    if(!reader) return fail("请写下心愿");
    const decoder=new TextDecoder();
    let size=0,raw="";
    while(true) {
      const {done,value}=await reader.read();
      if(done) break;
      size+=value.length;
      if(size>4096){await reader.cancel();return fail("内容太长了",413)}
      raw+=decoder.decode(value,{stream:true});
    }
    let input;
    try{input=JSON.parse(raw+decoder.decode())}catch{return fail("格式错误")}
    if(url.pathname==="/api/retract") {
      if(typeof input?.id!=="string"||typeof input?.key!=="string") return fail("缺少收回凭证");
      const r=await db.prepare("DELETE FROM wishes WHERE id=? AND delete_hash=?").bind(input.id,await digest(input.key)).run();
      return r.meta.changes?reply({ok:true}):fail("心愿已收回或无权操作",403);
    }
    if(url.pathname!=="/api/wishes") return fail("路径错误",404);
    const text=normalize(input?.text);
    const name=normalize(input?.name)||"匿名";
    if(!text || !/[^\p{Cf}\p{Z}\s]/u.test(text) || [...text].length>100) return fail("请写 1 至 100 个字的心愿");
    if([...name].length>12) return fail("昵称最多 12 个字");
    if(urlOrContact.test(name+" "+text)) return fail("请勿留下联系方式或链接");
    const id=crypto.randomUUID();
    const key=crypto.randomUUID();
    const now=Date.now();
    // Visitors can share a venue's network. Only keep a rotating hash for throttling.
    const session=typeof input.client==="string"&&/^[a-f0-9]{32}$/i.test(input.client)?input.client.toLowerCase():null;
    const source=limitBy==="session"?session:request.headers.get("CF-Connecting-IP");
    const throttle=source?await digest(source+"-"+Math.floor(now/3600000)):null;
    const args=[id,name,text,now,await digest(key),throttle,now-60000,throttle,now-12000,name,text,now-600000];
    const [,write]=await db.batch([
      db.prepare("UPDATE wishes SET throttle=NULL WHERE throttle IS NOT NULL AND created<?").bind(now-60000),
      db.prepare(`INSERT INTO wishes (id,name,text,created,delete_hash,throttle)
        SELECT ?,?,?,?,?,?
        WHERE (SELECT COUNT(*) FROM wishes WHERE created>=?) < 120
        AND NOT EXISTS (SELECT 1 FROM wishes WHERE throttle=? AND created>?)
        AND NOT EXISTS (SELECT 1 FROM wishes WHERE name=? AND text=? AND created>?)`).bind(...args)
    ]);
    if(!write.meta.changes) return fail("这盏灯刚刚放过了，或发送太快。请稍后再试",429);
    return reply({item:{id,name,text},key},201);
  } catch {return fail("暂时无法同步，请稍后再试",503)}
}
