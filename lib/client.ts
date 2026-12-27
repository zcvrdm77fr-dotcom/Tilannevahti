import { TRAFFIC, parseTraffic } from './feeds'
import { ordered, type Payload, type Report, categories } from './model'

const origin='https://raw.githubusercontent.com/zcvrdm77fr-dotcom/Tilannevahti/data/current.json'
const age=(ts?:string)=>ts?Date.now()-Date.parse(ts):Infinity
function valid(r:Report){
 return typeof r?.title==='string' && typeof r.city==='string' && categories.includes(r.type) &&
 Number.isFinite(r.lat) && Number.isFinite(r.lng) && Number.isFinite(Date.parse(r.time)) &&
 /^https:\/\/(poliisi\.fi\/-\/|liikennetilanne\.fintraffic\.fi\/)/.test(r.url)
}
async function load(url:string) {
 const response=await fetch(url,{credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8500)})
 if(!response.ok)throw Error('Tiedostoa ei saatu')
 const data=await response.json() as Payload
 if(!Array.isArray(data.reports)||!Number.isFinite(Date.parse(data.asOf))||!data.reports.every(valid))throw Error('Virheellinen tiedoteaineisto')
 return data
}

export async function fetchReports():Promise<Payload>{
 const data=await load(origin).catch(()=>load('./current.json'))
 // Do not call an old snapshot a recent check, even if it is served with status 200.
 data.police=data.police&&age(data.policeAt)<3*3600000
 if(!data.traffic||age(data.trafficAt)>240000){
  try{
   const res=await fetch(TRAFFIC,{credentials:'omit',headers:{'Digitraffic-User':'Tilannevahti/1.0'},signal:AbortSignal.timeout(7000)})
   if(!res.ok)throw Error()
   const roads=parseTraffic(await res.json(),Date.now())
   data.reports=ordered([...data.reports.filter(r=>r.source!=='Fintraffic'),...roads])
   data.traffic=true
   data.trafficAt=new Date().toISOString()
  }catch{data.traffic=data.traffic&&age(data.trafficAt)<1800000}
 }
 if(!data.traffic&&age(data.trafficAt)>3600000)data.reports=data.reports.filter(r=>r.source!=='Fintraffic')
 return data
}
