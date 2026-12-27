import places from './places.json' with {type:'json'}
import reports from './reports.json' with {type:'json'}

export { places }
export type Category='crime'|'danger'|'traffic'|'fire'|'air'
export const categories:Category[]=['crime','danger','traffic','fire','air']
export type Point={lat:number;lng:number}
export type Place=Point & {name:string;sv?:string;pop:number}
export type Report=Point & {
  id:string;type:Category;title:string;body:string;city:string;source:'Poliisi'|'Fintraffic';
  time:string;url:string;accuracy:'city'|'point'|'road'|'area';end?:string;drone?:boolean;observed?:string
}
export type Payload={ reports:Report[];police:boolean;traffic:boolean;asOf:string;policeAt?:string;trafficAt?:string }
export const archive=reports as Report[]
export const fold=(s:string)=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
export function km(a:Point,b:Point) {
  const rad=Math.PI/180
  const h=Math.sin((a.lat-b.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lng-b.lng)*rad/2)**2
  return 12742*Math.asin(Math.sqrt(h))
}
export function ordered(list:Report[]) {
  return [...list].sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))
}
export const accuracyLabel={city:'Kunnan keskusta, suuntaa antava sijainti',point:'Liikennetiedotteen ilmoittama kohta',road:'Tiedotteen tieosuuden likimääräinen sijainti',area:'Laaja alue, suuntaa antava sijainti'}
const digits=new Intl.DateTimeFormat('fi-FI',{timeZone:'Europe/Helsinki',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const calendar=new Intl.DateTimeFormat('fi-FI',{timeZone:'Europe/Helsinki',year:'numeric',month:'numeric',day:'numeric'})
export const clock=(d:string|number)=>digits.format(new Date(d))
export const fullDate=(d:string|number)=>calendar.format(new Date(d))
export function shortTime(s:string,now:number) {
 const d=Date.parse(s)
 if(fullDate(now)===fullDate(d))return clock(s)
 if(fullDate(now-86400000)===fullDate(d))return 'Eilen '+clock(s)
 return now-d<30*86400000 ?fullDate(d).slice(0,-4)+' '+clock(d):fullDate(d)
}
