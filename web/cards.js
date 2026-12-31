// Keep local lamps and cards within the same content limits as api/wishes.ts.
const normalize=value=>value.normalize('NFC')
  .replace(/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu,' ')
  .replace(/\s+/gu,' ').trim()
const contact=/https?:|www\.|(?:^|\s)[^\s]+@[^\s]+\.[a-z]+|(?:\d[\s.-]*){11}|(?:微信|加群|加我|vx)\s*[:：号]?\s*[a-z0-9_-]{4,}/iu

export function cleanWish(name,text){
  if(typeof name!=='string'||typeof text!=='string')return null
  name=normalize(name)||'匿名'
  text=normalize(text)
  if([...name].length>12||[...text].length>100||!/[^\p{Cf}\p{Z}\s]/u.test(text))return null
  if(contact.test(name+' '+text)||/[\ud800-\udfff]/u.test(name+text))return null
  return {name,text}
}

// A link is a copy. Never serialize the local record, its id or its deletion key.
export function cardHash({name,text}){
  const bytes=new TextEncoder().encode(JSON.stringify([name,text]))
  return '#card='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}
export function readCard(hash){
  if(hash.length>900||!/^#card=[\w-]+$/.test(hash))return null
  try{
    const raw=atob(hash.slice(6).replaceAll('-','+').replaceAll('_','/'))
    const bytes=Uint8Array.from(raw,ch=>ch.charCodeAt(0))
    const fields=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
    if(!Array.isArray(fields)||fields.length!==2)return null
    const wish=cleanWish(...fields)
    return wish?{...wish,card:true}:null
  }catch{return null}
}
