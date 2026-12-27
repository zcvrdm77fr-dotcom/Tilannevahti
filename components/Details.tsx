'use client'
import React,{useEffect,useRef,useState} from "react"
import {Bookmark, MapPin, X, Clock3, LocateFixed, Link2, Check, Globe2, Drone, TriangleAlert, ExternalLink, Radio} from "lucide-react"
import {cats, SymbolIcon} from "./common"
import {type Report, type Payload, accuracyLabel,clock,fullDate} from "../lib/model"

export function DroneGuide(){
 return <div className="guidance">
   <Drone size={22} />
   <div><h3>Jos löydät pudonneen droonin</h3>
   <p>Pysy etäällä. Älä koske laitteeseen tai sen osiin. Ilmoita löydöstä hätänumeroon 112.</p>
   <a target="_blank" rel="noopener noreferrer" href="https://poliisi.fi/-/poliisi-tarkastaa-havaintoa-miehittamattomaan-ilma-alukseen-liittyen">Poliisin ohje</a></div>
 </div>
}
type DetailProps={r:Report;isSaved:boolean;onSave:()=>void;onFocus:()=>void}
export function Details({r,isSaved,onSave,onFocus}:DetailProps){
 const [copied,mark]=useState(false),[manual,setManual]=useState(false)
 async function copy(){
   try{await navigator.clipboard.writeText(r.url);mark(true);setTimeout(()=>mark(false),2500)}catch{setManual(true)}
 }
 return <div className={'details '+r.type}>
  <div className="detail-top">
    <span className="event-icon"><SymbolIcon type={r.type} drone={r.drone} size={25}/></span>
    <div><div className="tag">{r.drone?'Drooni':cats[r.type].label}</div><b>{r.city}</b></div>
    <button className={'square save '+(isSaved?'saved':'')} onClick={onSave} title={isSaved?'Poista tallennus':'Tallenna tapahtuma'} aria-label={isSaved?'Poista tallennus':'Tallenna tapahtuma'} aria-pressed={isSaved}><Bookmark size={21} fill={isSaved?'currentColor':'none'}/></button>
  </div>
  <h2>{r.title}</h2>
  {r.observed&&<div className="metadata"><MapPin size={15}/>Havaintopäivä {r.observed}</div>}
  <div className="metadata"><Clock3 size={15}/>{r.source==='Poliisi'?'Julkaistu':'Päivitetty'} {fullDate(r.time)} klo {clock(r.time)}</div>
  {!!r.end&&<div className="metadata"><Clock3 size={15}/>Arvioitu päättyminen {fullDate(r.end)} klo {clock(r.end)}</div>}
  {r.body?<p className="description">{r.body}</p>:<p className="description muted">Tarkempi tapahtumakuvaus on poliisin alkuperäisessä tiedotteessa.</p>}
  <button className="location-info" onClick={onFocus} aria-label="Keskitä tapahtumaan">
    <MapPin size={20}/><span><b>{r.city}</b><small>{accuracyLabel[r.accuracy]}</small></span><LocateFixed size={19}/>
  </button>
  <div className="source">Lähde <b>{r.source==='Fintraffic'?'Fintraffic / Digitraffic':'Poliisi'}</b></div>
  <div className="detail-links">
   <a className="primary" target="_blank" rel="noopener noreferrer" href={r.url}>{r.source==='Poliisi'?'Lue alkuperäinen tiedote':'Avaa Fintrafficin kartta'} <ExternalLink size={16}/></a>
   <button className="square" onClick={copy} aria-label="Kopioi lähdelinkki" title="Kopioi lähdelinkki">{copied?<Check size={19}/>:<Link2 size={19}/>}</button>
  </div>
  {manual&&<input aria-label="Lähteen osoite" className="copy-link" readOnly value={r.url} onFocus={e=>e.target.select()} autoFocus/>}
  {copied&&<div className="copied" role="status">Lähdelinkki kopioitu</div>}
  {r.drone&&<DroneGuide/>}
  <p className="fine">{r.source==='Poliisi'?'Ajankohta kertoo, milloin poliisi julkaisi tiedotteen. Tilanne on voinut muuttua.':'Tarkista liikenteen ajantasaiset rajoitukset Fintrafficista.'}</p>
 </div>
}

export function About({payload,close,failed}:{payload:Payload|null;close:()=>void;failed:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=ref.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={ref} className="about" aria-labelledby="about-title" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
  <section>
   <div className="modal-nav"><h2 id="about-title">Tietoa Tilannevahdista</h2><button className="plain" aria-label="Sulje" onClick={close}><X size={21}/></button></div>
   <div className="modal-body">
    <p>Tilannevahti kokoaa julkisia tiedotteita Suomen kartalle. Kaikki rikokset ja vaaratilanteet eivät päädy julkisiin tiedotteisiin.</p>
    <div className="callout"><TriangleAlert size={20}/><span>Hätätilanteessa soita <b>112</b>. Seuraa viranomaisten ohjeita ja virallisia vaaratiedotteita.</span></div>
    <h3><Radio size={18}/>Tietolähteet</h3>
    <div className="status-list">
     {([['Poliisi','https://poliisi.fi/rss-syotteet',payload?.police],['Fintraffic / Digitraffic','https://www.digitraffic.fi/tieliikenne/',payload?.traffic]] as const).map(([name,url,ok])=><div key={name}>
       <a target="_blank" rel="noopener noreferrer" href={url}>{name}</a>
       <span className={ok&&!failed?'good':''}>{failed?'Haku epäonnistui':!payload?'Tarkistetaan':ok?'Haettu '+clock((name==='Poliisi'?payload.policeAt:payload.trafficAt)||payload.asOf) :(name==='Poliisi'?payload.policeAt:payload.trafficAt)?'Viimeksi '+fullDate((name==='Poliisi'?payload.policeAt:payload.trafficAt)!)+' klo '+clock((name==='Poliisi'?payload.policeAt:payload.trafficAt)!):'Ei tuoretta tietoa'}</span>
     </div>)}
    </div>
    <p>Avoin sivu tarkistaa uudet tiedot viiden minuutin välein. Tiedotteiden haku on ajastettu 10 minuutin välein. GitHubin ajastus voi viivästyä. Päivityspainike tarkistaa uusimman julkaistun poliisiaineiston ja hakee liikennetiedot suoraan Fintrafficilta. Poliisin uusimmista julkaisuista näytetään ne, joiden aihe ja kunta tunnistuvat otsikosta. Luokittelu on automaattinen ja voi erehtyä. Fintrafficilta haetaan voimassa olevat liikennetiedotteet.</p>
    <p>Mukana on myös lähteistä koottuja yhteenvetoja ja vanhempia droonitapauksia. Aika on tiedotteen julkaisu- tai päivitysaika Suomen ajassa. Samasta tilanteesta voi olla useampi tiedote. Tarkista tiedot aina lähteestä.</p>
    <h3><MapPin size={18}/>Sijainnin tarkkuus</h3>
    <p>Poliisin tiedotteet sijoitetaan kunnan keskustaan. Liikennetiedote voi koskea pistettä, tieosuutta tai laajaa aluetta. Numero merkin vieressä kertoo ryhmän tapahtumien määrän. Droonin kuvake tarkoittaa drooniin liittyvää tiedotetta. Tutkan kuvake merkitsee muuta ilmatilatapausta.</p>
    <p>Oma sijaintisi käsitellään vain selaimessa. Tallennetut tapahtumat säilyvät tässä selaimessa. Tiedotteet ladataan GitHubista ja liikennetietoja myös suoraan Fintrafficilta. Tarkempi kartta lataa näkyvän alueen karttaruutuja OpenFreeMapista.</p>
    <DroneGuide/>
    <h3><Globe2 size={18}/>Aineistot ja lisenssit</h3>
    <p className="credits">
     Tiedotteet ja tiivistelmät perustuvat <a href="https://poliisi.fi/ajankohtaista" target="_blank" rel="noreferrer">poliisin uutisiin</a>. Liikennetietojen lähde on <a href="https://www.digitraffic.fi/" target="_blank" rel="noreferrer">Fintraffic / digitraffic.fi</a> (<a target="_blank" href="https://creativecommons.org/licenses/by/4.0/deed.fi" rel="noreferrer">CC BY 4.0</a>). Tiedot on ryhmitelty ja sijainteja yleistetty.<br/><br/>
     Kartta © <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">OpenFreeMap</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a>. Kartta-aineisto © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMapin tekijät</a> (ODbL). <a href="./aineisto.txt" target="_blank" rel="noreferrer">Yleiskartan aineisto</a>. Kuntien nimet © <a href="https://geo.stat.fi/" target="_blank" rel="noreferrer">Tilastokeskus 2025</a> ja sijainnit © <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">GeoNames</a> (CC BY 4.0, muokattu).
    </p>
   </div>
  </section>
 </dialog>
}
