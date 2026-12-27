import {readFile,writeFile,rename} from 'node:fs/promises'
import {parsePolice,parseTraffic,policeLead,combine,POLICE,TRAFFIC} from '../lib/feeds.ts'

const path=process.argv[2]||'public/current.json'
let old={}
try{old=JSON.parse(await readFile(path,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}
const last=old.reports || []
const headers={'User-Agent':'Tilannevahti/1.0 (+https://github.com/zcvrdm77fr-dotcom/Tilannevahti)','Accept-Encoding':'gzip'}
async function get(url,timeout=20000){
  const res=await fetch(url,{headers:{...headers,...(url===TRAFFIC?{'Digitraffic-User':'Tilannevahti/1.0',Accept:'application/json'}:{})},signal:AbortSignal.timeout(timeout),redirect:'error'})
  if(!res.ok)throw Error(new URL(url).hostname+' HTTP '+res.status)
  return res
}
async function retry(read){
 for(let attempt=0;;attempt++){
  try{return await read()}catch(err){
   if(attempt===2)throw err
   await new Promise(resolve=>setTimeout(resolve,3000*(attempt+1)))
  }
 }
}
const [p,t]=await Promise.allSettled([
 retry(()=>get(POLICE).then(r=>r.text()).then(xml=>parsePolice(xml,Date.now()))),
 retry(()=>get(TRAFFIC).then(r=>r.json()).then(data=>parseTraffic(data,Date.now())))
])
const police=p.status==='fulfilled',traffic=t.status==='fulfilled'
if(!police)console.warn('Poliisi',p.reason.message)
if(!traffic)console.warn('Fintraffic',t.reason.message)
if(!police&&!traffic)throw Error('Kumpikaan lähde ei vastannut. Säilytetään aiempi aineisto.')
const time=new Date().toISOString()
const ps=police?p.value:last.filter(r=>r.id.startsWith('p-'))
const ts=traffic?t.value:last.filter(r=>r.source==='Fintraffic'&&(!r.end||Date.parse(r.end)>Date.now()))
const known=new Map(last.map(r=>[r.id,r]))
for(const r of ps){
 const prev=known.get(r.id)
 if(prev?.time===r.time&&prev.title===r.title&&!r.body)r.body=prev.body||''
}
// Tiedotteen julkinen ingressi on lisätieto. Jätä henkilö- ja osoitetiedot alkuperäiseen lähteeseen.
const need=ps.filter(r=>!r.body&&!/kadonn|kadoks|katoami|löyty|etsii|laps|nuor|alaikä|seksuaali/i.test(r.title)&&/^https:\/\/poliisi\.fi\/-\/[\w%.-]+$/.test(r.url))
if(police) for (const r of need.slice(0,8)) {
 try{
  const lead=policeLead(await (await get(r.url,6000)).text())
  const sentence=lead.match(/^.{25,210}?[.!?](?=\s+\p{Lu}|$)/u)?.[0]
  if(sentence&&sentence!==r.title&&sentence.split(/\s+/).length<=25&&!/@|\d{3}[- ]\d{3}|\d{1,2}-vuot|kadon|kadoks|henkilötunto|osoittee|ikäinen|niminen|etsii/i.test(sentence))r.body=sentence
 }catch{}
}
const reports=combine(ps,ts)
if(reports.some(r=>!Number.isFinite(Date.parse(r.time))||!Number.isFinite(r.lat)||!Number.isFinite(r.lng)||!r.title||!r.url))throw Error('Virheellinen tapahtuma')
if(new Set(reports.map(r=>r.id)).size!==reports.length)throw Error('Tapahtumien tunnisteet eivät ole yksilöllisiä')
const next={police,traffic,asOf:time,policeAt:police?time:old.policeAt,trafficAt:traffic?time:old.trafficAt,reports}
console.log('Poliisi:',ps.length,'Fintraffic:',ts.length,'Yhteensä arkisto mukaan lukien:',reports.length)
// Record every successful check, even when the reports have not changed.
await writeFile(path+'.tmp',JSON.stringify(next,null,1)+'\n')
await rename(path+'.tmp',path)
