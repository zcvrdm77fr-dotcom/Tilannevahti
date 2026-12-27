import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as file} from 'node:fs'
import {classify,locate,parsePolice,parseTraffic,isDrone} from '../lib/feeds.ts'
import {places,archive,km} from '../lib/model.ts'
import {readAtlas} from '../lib/atlas.ts'
const getJSON=path=>JSON.parse(file(path,'utf8'))
test('Tiedotteen kunta, ei poliisilaitoksen nimeä tai monen kunnan arvausta',()=>{
 for(const [text,city] of [['Kolari Turussa','Turku'],['Varkaus Naantalissa','Naantali'],['Kolarissa sattui kolari','Kolari'],['Varkaudessa tapahtui varkaus','Varkaus'],['Kolari ohi ajaessa',undefined],['Joensuussa','Joensuu'],['Turussa','Turku'],['Helsingissä','Helsinki'],['Oulun poliisilaitoksen tehtävät',undefined],['Espoossa ja Helsingissä',undefined],['Rikoksia Seinäjoella','Seinäjoki'],['palo Pudasjärvellä','Pudasjärvi'],['Lounais-Suomen poliisin tiedote',undefined],['havainto Iitissä','Iitti'],['Hämeenlinnan kuolonkolari','Hämeenlinna'],['varkaus Naantalissa','Naantali']])assert.equal(locate(text)?.name,city,text)
 assert.equal(places.length,308)
 assert.equal(new Set(places.map(c=>c.name)).size,308)
 assert(places.every(p=>p.lat>59.3&&p.lat<70.6&&p.lng>18&&p.lng<32))
 assert(km(places.find(s=>s.name==='Turku'),places.find(s=>s.name==='Naantali'))<20)
})
test('Erota ilmatilatapaukset ja droonit, sulje pois aiheeseen kuulumattomat otsikot',()=>{
 assert(!isDrone('Pudonnut ohjus'))
 assert(isDrone('Miehittämätön ilma-alus putosi'))
 assert.equal(classify('Poliisi ei epäile henkirikosta'),'danger')
 assert.equal(classify('Tiedote droonihavainnosta'),'air')
 assert.equal(classify('Nainen ryöstettiin Turussa'),'crime')
 assert.equal(classify('Lappeenrannassa syttyi tulipalo'),'fire')
 assert.equal(classify('Usean auton kolari Helsingissä'),'traffic')
 assert.equal(classify('Uutisia sijaintitiedoista'),null)
})
test('RSS-osoite, aikarajaus, päällekkäisyydet ja virheellinen syöte',()=>{
 const t=Date.parse('2026-12-27T12:05Z')
 const item='<item><title>Kolari Turussa</title><link>https://poliisi.fi/-/esimerkkitiedote</link><pubDate>Sun, 27 Dec 2026 12:00:00 GMT</pubDate></item>'
 const xml='<rss><channel>'+item+item+'</channel></rss>'
 assert.equal(parsePolice(xml,t).length,1)
 assert.equal(parsePolice(xml.replaceAll('poliisi.fi','example.com'),t).length,0)
 assert.equal(parsePolice(xml,t+90*86400000).length,0)
 assert.throws(()=>parsePolice('<html>Virhe</html>',t))
})
test('Liikennetiedote poistuu päättymishetkellä',()=>{
 const time=Date.parse('2026-12-27T12:05Z')
 const roads={features:[{properties:{situationId:'test',versionTime:'2026-12-27T12:00Z',announcements:[{language:'fi',title:'Tiedote',location:{description:'Turku'},timeAndDuration:{endTime:'2026-12-27T12:10Z'}}]},geometry:{type:'Point',coordinates:[22.3,60.4]}}]}
 assert.equal(parseTraffic(roads,time).length,1)
 assert.equal(parseTraffic(roads,time+300000).length,0)
})
test('Arkisto ja ensimmäinen tilannekuva',()=>{
 const reports=getJSON('public/current.json').reports
 assert.equal(new Set(reports.map(r=>r.id)).size,reports.length)
 assert(archive.every(s=>places.some(p=>s.city===p.name&&s.lat===p.lat&&s.lng===p.lng)))
 assert(archive.every(s=>s.url.startsWith('https://poliisi.fi/-/')))
})
test('Kaikki 240 paikallista karttaruutua ovat luettavissa',()=>{
 const index=getJSON('lib/tiles.json')
 assert.equal(Object.keys(index).length,240)
 for(const [part,offset,bytes] of Object.values(index)){
  const contents=file('public/atlas/'+part+'.bin')
  assert(offset+bytes<=contents.length)
  const paths=readAtlas(contents.subarray(offset,offset+bytes))
  assert(paths.some(lines=>lines.length))
 }
})
