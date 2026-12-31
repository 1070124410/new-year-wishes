import wishes from '../douyin/wishes.js'
export const starters=wishes.map(([text,name],i)=>({text,name,id:'newyear-'+(i+1),sample:true}))
export function collection(items){
  const texts=new Set(items.map(w=>w.text))
  return items.concat(starters.filter(w=>!texts.has(w.text)).slice(0,Math.max(0,32-items.length)))
}
