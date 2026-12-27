import { TRAFFIC, parseTraffic } from './feeds.ts'
import { archive, ordered, type Payload, type Report, categories } from './model.ts'

const origin='https://raw.githubusercontent.com/zcvrdm77fr-dotcom/Tilannevahti/data/current.json'
const age=(ts?:string)=>ts?Date.now()-Date.parse(ts):Infinity
function valid(r:Report){
 return typeof r?.title==='string' && typeof r.city==='string' && categories.includes(r.type) &&
 Number.isFinite(r.lat) && Number.isFinite(r.lng) && Number.isFinite(Date.parse(r.time)) &&
 /^https:\/\/(poliisi\.fi\/-\/|liikennetilanne\.fintraffic\.fi\/)/.test(r.url)
}
async function load(url:string,api=false) {
 const response=await fetch(url,{headers:api?{Accept:'application/vnd.github.raw+json'}:{},credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8500)})
 if(!response.ok)throw Error('Tiedostoa ei saatu')
 const data=await response.json() as Payload
 if(!Array.isArray(data.reports)||!Number.isFinite(Date.parse(data.asOf))||!data.reports.every(valid))throw Error('Virheellinen tiedoteaineisto')
 return data
}

const api='https://api.github.com/repos/zcvrdm77fr-dotcom/Tilannevahti/contents/current.json?ref=data'
let previous:Payload|undefined
async function snapshot(manual:boolean) {
 const latest=manual?load(api,true).catch(()=>undefined):undefined
 const data=await load(origin+'?v='+Math.floor(Date.now()/300000)).catch(()=>undefined)
 if(manual||!data||!data.police||age(data.policeAt)>1800000){
  const fresh=await (latest??load(api,true).catch(()=>undefined))
  if(fresh&&(!data||age(fresh.asOf)<=age(data.asOf)))return fresh
 }
 return data
}
async function roads(){
 const res=await fetch(TRAFFIC,{cache:'no-store',credentials:'omit',headers:{'Digitraffic-User':'Tilannevahti/1.0'},signal:AbortSignal.timeout(7000)})
 if(!res.ok)throw Error()
 const reports=parseTraffic(await res.json(),Date.now())
 return {reports,trafficAt:new Date().toISOString(),traffic:true}
}
export async function fetchReports(manual=false):Promise<Payload>{
 const direct=manual?roads().catch(()=>undefined):undefined
 const current=await snapshot(manual)
 const fallback=(!current||age(current.policeAt)>1800000)?await load('./current.json').catch(()=>undefined):undefined
 const sources=[current,previous,fallback].filter((s):s is Payload=>!!s)
 const p=sources.slice().sort((a,b)=>age(a.policeAt)-age(b.policeAt))[0]
 const t=sources.slice().sort((a,b)=>age(a.trafficAt)-age(b.trafficAt))[0]
 const traffic=(await (direct??(!t?.traffic||age(t?.trafficAt)>240000?roads().catch(()=>undefined):undefined)))??t
 if(!p&&!traffic)throw Error('Ei yhteyttä')
 const police=!!p?.police&&age(p.policeAt)<10800000
 const trafficAt=traffic?.trafficAt
 const fresh=!!traffic?.traffic&&age(trafficAt)<1800000
 const notices=(p?.reports??archive).filter(r=>r.source==='Poliisi')
 const roadList=age(trafficAt)<3600000?traffic.reports.filter(r=>r.source==='Fintraffic'&&(!r.end||Date.parse(r.end)>Date.now())):[]
 const result={police,traffic:fresh,policeAt:p?.policeAt,trafficAt,
  asOf:[p?.policeAt,trafficAt].filter((v):v is string=>!!v).sort().at(-1)??p?.asOf,
  reports:ordered([...notices,...roadList])}
 previous=result
 return result
}
