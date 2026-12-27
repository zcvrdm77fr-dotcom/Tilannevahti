import {places,archive,ordered} from './model.ts'
import type { Category, Report } from './model.ts'

export const POLICE='https://poliisi.fi/uutishuone/-/asset_publisher/Y5EKMNXbjFZD/rss'
export const TRAFFIC='https://tie.digitraffic.fi/api/traffic-message/v2/traffic-announcements'
const linked=new Set(archive.map(r=>r.url))
// Earlier stories superseded by an update in the local, source-linked collection.
for(const slug of [
  'pyhajarven-havukkamaen-eristysalue-on-purettu','pyhajarvella-alas-ammuttu-ohjus-raivattiin-onnistuneesti',
  'poliisi-etsii-keminmaassa-kadonnutta-miesta','poliisi-pyytaa-havaintoja-keminmaasta-kadonneesta-miehesta',
  'poliisi-on-aloittanut-esitutkinnan-kahdesta-murhan-yrityksesta-kouvolassa','poliisilla-on-usean-partion-tehtava-kouvolassa',
  'liikenneonnettomuus-pieksamaella','vakivaltarikos-yksityisasunnossa-turussa'
])linked.add('https://poliisi.fi/-/'+slug)
const irregular:Record<string,string>={
 Helsinki:'Helsingi',Turku:'Turu',Tampere:'Tamperee',Porvoo:'Porvoo',Rauma:'Rauma',Lahti:'Lahde',Vaasa:'Vaasa',Hamina:'Hamina',Pori:'Pori',Oulu:'Oulu',
 Hanko:'Hango',Raahe:'Raahee',Sodankylä:'Sodankylä',Iitti:'Iiti',Ii:'Ii',Hailuoto:'Hailuodo',Kemi:'Kemi',
 Lieto:'Liedo',Kitee:'Kitee',Kangasala:'Kangasala',Kurikka:'Kurika',Jämsä:'Jämsä',Juuka:'Juua',Hattula:'Hattula',
 Muhos:'Muhokse',Keminmaa:'Keminmaa',Sastamala:'Sastamala',Vihti:'Vihdi',Kannus:'Kannukse',Alavus:'Alavude',Varkaus:'Varkaude',
 Kärkölä:'Kärkölä',Nokia:'Nokia',Ylöjärvi:'Ylöjärve',Pälkäne:'Pälkänee',Sievi:'Sievi',Uusikaupunki:'Uudenkaupungi',
 Kankaanpää:'Kankaanpää',Keitele:'Keitelee',Punkalaidun:'Punkalaitume',Lempäälä:'Lempäälä',Loppi:'Lope',Luoto:'Luodo',
 Outokumpu:'Outokummu',Oripää:'Oripää',Kihniö:'Kihniö',Paimio:'Paimio',Kustavi:'Kustavi',Virrat:'Virroi',Salo:'Salo',
 Akaa:'Akaa',Kaskinen:'Kaskisi',Ikaalinen:'Ikaalisi',Kaarina:'Kaarina',Hämeenkyrö:'Hämeenkyrö',Kouvola:'Kouvola',
 Kuortane:'Kuortanee',Liminka:'Liminga',Pöytyä:'Pöytyä',Sysmä:'Sysmä',Nurmes:'Nurmekse',Leppävirta:'Leppävirra',
 Kittilä:'Kittilä',Savitaipale:'Savitaipalee',Mustasaari:'Mustasaare',Luhanka:'Luhanga',Saarijärvi:'Saarijärve',
 Savonlinna:'Savonlinna',Rautalampi:'Rautalamme',Pudasjärvi:'Pudasjärve',Heinola:'Heinola'
}
function stem(s:string) {
 return irregular[s]||s.replace(/joki$/,'joe').replace(/järvi$/,'järve').replace(/vesi$/,'vede').replace(/mäki$/,'mäe')
 .replace(/lahti$/,'lahde').replace(/niemi$/,'nieme').replace(/koski$/,'koske').replace(/saari$/,'saare').replace(/salmi$/,'salme')
 .replace(/ranta$/,'ranna').replace(/lampi$/,'lamme').replace(/kaupunki$/,'kaupungi').replace(/nen$/,'se').replace(/kka$/,'ka')
}
const words=new Map<string,(typeof places)[number]>()
for(const place of places) {
 const n=place.name
 const root=stem(n)
 const names=[n,root+'n',root+'ssa',root+'ssä',root+'sta',root+'stä',root+'lla',root+'llä',root+'lta',root+'ltä',root+'lle',n+n.at(-1)+'n',root+'seen',n+'seen',root+'hen']
 if(n==='Iitti')names.push('Iitissä','Iitistä','Iittiin')
 if(n==='Huittinen')names.push('Huittisten','Huittisissa','Huittisista')
 if(n==='Raahe')names.push('Raahen','Raahessa','Raahesta','Raaheen')
 if(n==='Tampere')names.push('Tampereen','Tampereella','Tampereelta','Tampereelle')
 if(n==='Helsinki')names.push('Helsinkiin')
 if(n==='Turku')names.push('Turkuun')
 for(const w of names)words.set(w,place)
}
export function locate(text:string) {
 // Don't assign the location of a police unit, regional reference or courthouse.
 const cleaned=text
 .replace(/^(?:Kolari|Varkaus)(?=\s|$|[,.!?:])/u,'')
 .replace(/\p{Lu}[\p{L}-]+n (?:poliisilaito|poliisin|käräjäoikeu|seudun|seudulla|hovioikeu|alueen poliisi)/gu,' ')
 const hits=(cleaned.match(/[\p{L}-]+/gu)||[]).map(w=>words.get(w)).filter(w=>!!w)
 return hits.length && hits.every(p=>p===hits[0])?hits[0]:undefined
}
export const isDrone=(text:string)=>/droon|drone|lennok|miehittämättöm|miehittämätön/i.test(text)
export function classify(s:string):Category|null{
 if(/aukioloa|poliisiaseman|poliisipäällik|huutokau|liikenteenvalvonta[a ]|poliisi (?:rekrytoi|muistuttaa|valvoo|vierailee)|valvontamaraton/i.test(s))return null
 if(/ei epäile (?:henki)?rikos/i.test(s))return 'danger'
 if(isDrone(s)||/ilmatila|ilma-alus|ohju[sk]|ilmailurajoit|lentokielto/i.test(s))return 'air'
 if(/tulipalo|tulessa|paloi\b|rakennuspalo|maastopalo|metsäpalo|autopalo|palonsy|palama|tulen irti|tuhopol|huoneistopalo/i.test(s))return 'fire'
 if(/kolari|suojatieonnettom|liikenneonnettom|ulosajo|suistui|jalankulkij|törmä|ylinopeu|tieltä|auton alle|junan alle|liikenneriko|ratti(j|r)|huumekusk|liikenneturvallisuud|ajokiell|liikenne poikki/i.test(s))return 'traffic'
 if(/rikos|rikok|murha|murto|murro|murtaud|varkau|varastet|anast|väkival|surma|puukot|ampu[mij]|ryöst|pahoinpit|tappo|tappoa|tapon|tappel|huumau|petos|petok|huija|näpist|kiinniot|seksuaali|vahingonte|vangit|vangitt|uhkail|ilkival|epäil|räjäytettiin|poliisi tutkii/i.test(s))return 'crime'
 if(/onnettom|vaaratil|kadon|kadoks|etsint|katoami|löytynyt|räjäh|räjäyt|eristys|varoittaa|vaaraa|poliisioperaatio|poliisitehtäv|poliisilla on|tapaturm|meneht|loukkaant|hukkui|kuolema|kuoli|romaht|romahd|pelast|ammus/i.test(s))return 'danger'
 return null
}
function decode(s:string){
 return s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^<>]+>/g,' ').replace(/&(?:[a-z]+|#\d+|#x[\da-f]+);/gi,m=>{
  const table:Record<string,string>={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' '}
  if(m.startsWith('&#')) {const n=m[2]==='x'?parseInt(m.slice(3),16):parseInt(m.slice(2));return n>0&&n<0x110000?String.fromCodePoint(n):''}
  return table[m]||' '
 }).replace(/\s+/g,' ').trim()
}
const parseTag=(entry:string,key:string)=>decode(entry.split('<'+key+'>')[1]?.split('</'+key+'>')[0]||'')
export function parsePolice(xml:string,now:number):Report[] {
 if (!xml.includes('<rss')||!xml.includes('<item>')) throw Error('Poliisin syötettä ei saatu')
 const out:Report[]=[]
 const seen=new Set(linked)
 for (const item of xml.split('<item>').slice(1,151)){
  const title=parseTag(item,'title'),url=parseTag(item,'link'), time=Date.parse(parseTag(item,'pubDate'))
  if(!/^https:\/\/poliisi\.fi\/-\/[\w%.-]+\/?$/.test(url)||seen.has(url)||!Number.isFinite(time)||time>now+300000||time<now-31*86400000)continue
  const loc=locate(title), type=classify(title)
  if (!type||!loc)continue
  seen.add(url)
  const desc=parseTag(item,'description')
  out.push({id:'p-'+url.split('/').pop(),title,city:loc.name,lat:loc.lat,lng:loc.lng,type,source:'Poliisi',url,time:new Date(time).toISOString(),
    body:desc!==title?desc.slice(0,480):'',accuracy:'city',drone:isDrone(title)})
 }
 return out
}
export function policeLead(text:string){
 const lead=text.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i)?.[1]
 if (!lead)return ''
 return decode(lead).replace(/\b[A-Za-zÀ-ž-]+(?:tie|katu|kuja|polku|raitti|väylä|kaari|ranta|rinne|aukio)\s+\d+[\w –-]*?(?=\s|\.|,|$)/gi,'').replace(/\s+/g,' ').slice(0,520)
}
type RoadNotice={language:string;title:string;location?:{description:string};locationDetails?:{roadAddressLocation?:{primaryPoint?:{municipality:string;roadName?:string}}};features?:{name:string}[];comment?:string;timeAndDuration?:{endTime?:string;startTime?:string}}
type RoadData={features:{properties:{situationId:string;versionTime:string;releaseTime:string;announcements:RoadNotice[]};geometry:{type:string;coordinates:unknown}}[]}
function coordinates(raw:unknown,level=0):number[][]{
 if(!Array.isArray(raw)||level>5)return []
 if(typeof raw[0]==='number'&&typeof raw[1]==='number')return [raw]
 return raw.flatMap(c=>coordinates(c,level+1))
}
export function parseTraffic(data:RoadData,now:number):Report[] {
 if(!Array.isArray(data?.features))throw Error('Liikennetietoja ei saatu')
 const out:Report[]=[]
 for (const feature of data.features.slice(0,300)) {
  const p=feature.properties, g=feature.geometry
  const a=p?.announcements?.find(a=>a.language==='fi')
  if(!a||!g||!p.situationId)continue
  const end=a.timeAndDuration?.endTime, start=a.timeAndDuration?.startTime
  const time=Date.parse(p.versionTime||p.releaseTime)
  if(!Number.isFinite(time)||time>now+300000||(end&&Date.parse(end)<=now)||(start&&Date.parse(start)>now))continue
  const loc=a.locationDetails?.roadAddressLocation?.primaryPoint
  const area=g.type.includes('Polygon')
  const points=coordinates(g.coordinates)
  if(!points.length)continue
  let [lng,lat]=points[Math.floor(points.length/2)]
  if(area){
    let x=0,y=0
    for(const pt of points){x+=pt[0];y+=pt[1]}
    lng=x/points.length;lat=y/points.length
  }
  if(!(lat>=59.3&&lat<=70.3&&lng>18&&lng<32))continue
  const desc=a.location?.description||''
  const city=loc?.municipality||desc.split(/[.\n]/)[0]?.trim().slice(0,48)
  if(!city)continue
  const reasons=a.features?.map(x=>x.name).filter(Boolean)||[]
  const title=reasons[0]||a.title.split('.')[0]||'Liikennetiedote'
  const body=[desc,...reasons.slice(1),a.comment].filter(Boolean).join('\n')
  out.push({id:'t-'+p.situationId,type:/liukas|ajokeli|myrsky|tulva|lumipyry/i.test(title)?'danger':'traffic',
   title,city,lat,lng,body,accuracy:area?'area':g.type==='Point'?'point':'road',time:new Date(time).toISOString(),
   end:end&&Number.isFinite(Date.parse(end))?end:undefined,source:'Fintraffic',url:'https://liikennetilanne.fintraffic.fi/'})
 }
 return out
}
export function combine(current:Report[],traffic:Report[]) {
 return ordered([...archive,...current,...traffic])
}
