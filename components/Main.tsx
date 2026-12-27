'use client'
import React,{useEffect,useRef,useState,useMemo, useCallback} from 'react'
import { Bookmark,RefreshCw,Info,Clock3,Layers3, Map as MapIcon, LocateFixed, Plus,Minus,Search,SlidersHorizontal,
 ChevronDown, Check, X, MapPin, Drone,
 ArrowDownWideNarrow,ChevronUp, Maximize,
 PanelRightClose, PanelRightOpen } from 'lucide-react'
import type {LatLngBounds} from 'leaflet'
import {archive,categories,places,ordered,fold,shortTime,fullDate,clock,km,type Point,type Place,type Payload,type Report,type Category} from '../lib/model'
import type {LayerPrefs} from '../lib/map-layer'
import {fetchReports} from '../lib/client'
import {cats,SymbolIcon} from './common'
import MapView,{type MapApi} from './MapView'
import {Details,About,DroneGuide} from './Details'

type View='map'|'drones'|'saved'
type Menu='filter'|'time'|'search'|'layers'|'sort'|'about'|''
type Sheet='normal'|'full'|'peek'|'detail'
const times=[[1,'24 h'],[3,'3 vrk'],[7,'7 vrk'],[14,'14 vrk'],[30,'30 vrk'],[0,'Kaikki']] as const
const sortOpts=['Uusimmat','Vanhimmat','Paikkakunta']
const tabs=[{key:'map',text:'Tilannekartta',icon:MapIcon},{key:'drones',text:'Droonit',icon:Drone},{key:'saved',text:'Tallennetut',icon:Bookmark}] as const
const defaultLayers:LayerPrefs={terrain:true,roads:true,borders:true,labels:true}
const defaultCities=['Helsinki','Tampere','Turku','Oulu','Jyväskylä','Kuopio']
const DAY=86400000
const favouritesKey='tv-saved-v1'
const initial=ordered(archive)
const when=(d:number)=>times.find(([num])=>num===d)![1]
const labelFor=(count:number)=>count===1?'tapahtuma':'tapahtumaa'
function Toggle({on}:{on:boolean}){return <span aria-hidden="true" className={'switch '+(on?'on':'')}><i/></span>}
function ToolButton({title,click,children,active=false,disabled=false,extra=''}:{title:string;click:()=>void;children:React.ReactNode;active?:boolean;disabled?:boolean;extra?:string}){
 return <button type="button" className={'tool-button '+(active?'active ':'')+extra} title={title} aria-label={title} onClick={click} disabled={disabled}>{children}</button>
}
function EventRow({r,active,onShow,onHover,onSave,now,distance}:{r:Report;active:boolean;onShow:()=>void;onHover:(id:string)=>void;onSave:()=>void;now:number;distance?:number}){
 return <article className={'event-row '+r.type} onMouseEnter={()=>onHover(r.id)} onMouseLeave={()=>onHover('')}>
  <button className="event-main" onClick={onShow}>
   <span className="event-icon"><SymbolIcon type={r.type} drone={r.drone} size={22}/></span>
   <span className="event-copy">
    <span className="event-meta"><span className="tag">{r.drone?'Drooni':cats[r.type].label}</span>
      {r.observed?<time title={'Havainto '+r.observed}>{r.observed}</time>:<time dateTime={r.time} title={fullDate(r.time)+' klo '+clock(r.time)}>{shortTime(r.time,now)}</time>}
    </span>
    <strong>{r.title}</strong>
    <span className="event-location"><MapPin size={14}/>{r.city}{distance!==undefined?' · '+Math.round(distance)+' km':''}</span>
   </span>
  </button>
  <button type="button" aria-label={(active?'Poista tallennus – ':'Tallenna – ')+r.title} title={active?'Poista tallennus':'Tallenna'} aria-pressed={active} onClick={onSave} className={'row-save '+(active?'saved':'')}><Bookmark size={17} fill={active?'currentColor':'none'}/></button>
 </article>
}
export default function Main({start}:{start:number}){
 const [now,setNow]=useState(start), [payload,setPayload]=useState<Payload|null>(null)
 const [lastOk,setLastOk]=useState('')
 const [failed,setFailed]=useState(false),[busy,setBusy]=useState(true)
 const [view,setView]=useState<View>('map')
 const [prefs,setPrefs]=useState(defaultLayers)
 const [menu,setMenu]=useState<Menu>('')
 const [days,setDays]=useState(7)
 const [types,setTypes]=useState<Category[]>(categories)
 const [city,setCity]=useState<Place|null>(null)
 const [term,setTerm]=useState(''), [idx,setIdx]=useState(0)
 const [near,setNear]=useState<Point|null>(null),[locating,setLocating]=useState(false)
 const [sort,setSort]=useState(0),[inMap,setInMap]=useState(false),[bounds,setBounds]=useState<LatLngBounds|null>(null)
 const [saved,setSaved]=useState<Report[]>([])
 const [selected,setSelected]=useState<Report|null>(null),[hovered,hover]=useState('')
 const [group,setGroup]=useState<Report[]>([])
 const [sheet,setSheet]=useState<Sheet>('normal'),[collapse,setCollapse]=useState(false)
 const [zoom,setZoom]=useState(6)
 const [message,setMessage]=useState('')
 const [ready,setReady]=useState(false)
 const api=useRef<MapApi|null>(null),search=useRef<HTMLInputElement>(null),scroll=useRef<HTMLDivElement>(null), drag=useRef<number|null>(null)
 const lock=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const geoToken=useRef(0)
 const previousFeedY=useRef(0)
 const onMap=useCallback((m:MapApi|null)=>{api.current=m;setReady(Boolean(m))},[])
 const flash=useCallback((s:string)=>{
   if(timer.current)clearTimeout(timer.current)
   setMessage(s);timer.current=setTimeout(()=>setMessage(''),3600)
 },[])
 const fetchData=useCallback(async(manual=false)=>{
   if(lock.current)return
   lock.current=true;setBusy(true)
   try{
    const result=await fetchReports()
    setPayload(prev=>{
      // Retain results from a temporarily unavailable source in this open tab.
      if(!prev || result.police&&result.traffic)return result
      const keep=prev.reports.filter(r=>(!result.police&&r.source==='Poliisi'||!result.traffic&&r.source==='Fintraffic')&&!result.reports.some(e=>e.id===r.id))
      return {...result,reports:ordered([...result.reports,...keep])}
    })
    if(result.police||result.traffic)setLastOk(result.asOf)
    setFailed(false)
    if(manual)flash(result.police&&result.traffic?'Tiedotteet tarkistettu':result.police||result.traffic?'Vain toinen lähde vastasi':'Tiedotteiden haku epäonnistui')
   }catch{setFailed(true);if(manual)flash('Tiedotteita ei voitu päivittää')}
   finally{lock.current=false;setBusy(false);setNow(Date.now())}
 },[flash])
 useEffect(()=>{
   try{const local=JSON.parse(localStorage.getItem(favouritesKey)||'[]')
    if(Array.isArray(local))setSaved(local.filter(r=>r&&typeof r.id==='string'&&categories.includes(r.type)&&Number.isFinite(Date.parse(r.time))&&/^https:\/\/(poliisi\.fi|liikennetilanne\.fintraffic\.fi)\//.test(r.url)))
   }catch{}
   fetchData()
   const live=()=>{if(!document.hidden){setNow(Date.now());fetchData()}}
   const t1=setInterval(live,300000),t2=setInterval(()=>setNow(Date.now()),60000)
   document.addEventListener('visibilitychange',live)
   return ()=>{clearInterval(t1);clearInterval(t2);document.removeEventListener('visibilitychange',live);if(timer.current)clearTimeout(timer.current)}
 },[fetchData])
 const reports=useMemo(()=>payload?.reports??initial,[payload])
 const activeReports=useMemo(()=>reports.filter(r=>!r.end||Date.parse(r.end)>now),[reports,now])
 const joined=useMemo(()=>view==='saved'?ordered(saved.map(r=>reports.find(x=>x.id===r.id)||r)):view==='drones'?activeReports.filter(r=>r.drone):activeReports,[view,activeReports,saved,reports])
 const scoped=useMemo(()=>joined.filter(r=>(view!=='map'||days===0||Date.parse(r.time)>=now-days*DAY)&&(!city||r.city===city.name)&&(!near||km(near,r)<=50)),[joined,days,now,view,city,near])
 const filtered=useMemo(()=>scoped.filter(r=>view!=='map'||types.includes(r.type)),[scoped,view,types])
 const list=useMemo(()=>{
   let rows=group.length?group:filtered.filter(r=>!inMap||!bounds||bounds.contains([r.lat,r.lng]))
   if(sort===1)rows=[...rows].reverse()
   if(sort===2)rows=[...rows].sort((a,b)=>a.city.localeCompare(b.city,'fi'))
   return rows
 },[filtered,inMap,bounds,sort,group])
 const query=fold(term.trim())
 const options=useMemo(()=>{
   const matches=(query?places.filter(c=>fold(c.name).startsWith(query)||c.sv&&fold(c.sv).startsWith(query)):
    defaultCities.map(x=>places.find(c=>c.name===x)!)).slice(0,6)
   const stories=query.length<2?[]:joined.filter(r=>fold(r.title).includes(query)).slice(0,4)
   return {matches,stories}
 },[joined,query])
 const countOptions=options.matches.length+options.stories.length
 const down=failed||!!payload&&!payload.police&&!payload.traffic
 const partial=!!payload&&!down&&(!payload.police||!payload.traffic)
 const stamp=payload?clock(payload.policeAt||payload.asOf):''
 const status=busy?'Päivitetään…':down?'Ei yhteyttä':partial?'Osittain päivitetty':'Tiedot klo '+stamp
 const timeRange=(d:number)=>{setDays(d);setGroup([]);setSelected(null);setMenu('');setSheet('normal')}
 function clearDetail(){setSelected(null);setGroup([]);hover('')}
 function resetScope(){geoToken.current++;setLocating(false);setCity(null);setNear(null);setTerm('');setInMap(false);clearDetail();setMenu('')}
 function resetAll(){
   resetScope();setDays(7);setTypes(categories);setSort(0);setView('map');setCollapse(false);setSheet('normal')
   requestAnimationFrame(()=>api.current?.home())
 }
 function switchTab(v:View){
   resetScope();setView(v);setSort(0);setCollapse(false);setSheet('normal')
   if(v==='map')requestAnimationFrame(()=>api.current?.home())
 }
 function toggle(m:Menu){setMenu(menu===m?'':m)}
 function persist(r:Report){
   const exists=saved.some(x=>x.id===r.id), next=exists?saved.filter(x=>x.id!==r.id):[r,...saved]
   setSaved(next)
   if(exists&&view==='saved'){
     if(selected?.id===r.id)setSelected(null)
     setGroup(group.filter(g=>g.id!==r.id))
   }
   try{localStorage.setItem(favouritesKey,JSON.stringify(next));flash(exists?'Tallennus poistettu':'Tapahtuma tallennettu')}
   catch{flash('Tallennus toimii vain tämän istunnon ajan')}
 }
 function focusReport(r:Report,fromMap=false){
   if(!selected)previousFeedY.current=scroll.current?.scrollTop||0
   setSelected(r);setMenu('');setCollapse(false);hover('');setSheet('detail')
   const z=r.accuracy==='area'?5.8:r.accuracy==='city'?7.4:10
   if(!fromMap||window.innerWidth<781)requestAnimationFrame(()=>api.current?.go(r,z))
 }
 function openGroup(rows:Report[]){
   setGroup([]);setMenu('');hover('')
   if(rows.length===1){focusReport(rows[0],true);return}
   setSelected(null);setGroup(rows);setCollapse(false);setSheet('normal')
   if(rows.some(r=>r.city!==rows[0].city))requestAnimationFrame(()=>api.current?.fit(rows))
 }
 function chooseCity(c:Place){
   resetScope();setCity(c);setCollapse(false);setSheet('normal')
   requestAnimationFrame(()=>api.current?.go(c,8))
 }
 function pickOption(i:number){
   const c=options.matches[i]
   if(c){chooseCity(c);return}
   const event=options.stories[i-options.matches.length]
   if(event){resetScope();if(view==='map'){setTypes(categories);setDays(0)}focusReport(event)}
 }
 function unselectPlace(){
   resetScope();setSheet('normal')
   if(view==='map')api.current?.home();else api.current?.fit(joined)
 }
 function findMe(){
   if(near){unselectPlace();return}
   if(!navigator.geolocation){flash('Sijaintia ei tueta. Hae paikkakuntaa nimellä.');return}
   const token=++geoToken.current
   setLocating(true);setMenu('')
   navigator.geolocation.getCurrentPosition(data=>{
    if(token!==geoToken.current)return
    setLocating(false)
    const p={lat:data.coords.latitude,lng:data.coords.longitude}
    if(p.lat<59||p.lat>71||p.lng<18||p.lng>32){flash('Kartta kattaa Suomen. Hae paikkakuntaa nimellä.');return}
    resetScope();setNear(p);setCollapse(false);setSheet('normal')
    requestAnimationFrame(()=>api.current?.go(p,window.innerWidth<781?7.3:8))
   },err=>{if(token===geoToken.current){setLocating(false);flash(err.code===1?'Sijaintilupaa ei saatu. Hae paikkakuntaa nimellä.':'Sijainti ei löytynyt. Hae paikkakuntaa nimellä.')}},{timeout:9500,maximumAge:60000})
 }
 function chooseType(t:Category,legend=false){
   if(view!=='map')setView('map')
   const next=legend?(types.length===1&&types.includes(t)?categories:[t]):types.includes(t)?types.filter(x=>x!==t):[...types,t]
   setTypes(next.length?next:categories);clearDetail();setSheet('normal')
   if(legend)setMenu('')
 }
 useEffect(()=>{
  if(!ready||view==='map'||city||near)return
  const toFrame=view==='drones'?reports.filter(r=>r.drone):saved
  const t=setTimeout(()=>api.current?.fit(toFrame),10)
  return ()=>clearTimeout(t)
 },[ready,view])
 useEffect(()=>{previousFeedY.current=0;if(scroll.current)scroll.current.scrollTop=0},[view,city,days,group,types,sort,near])
 useEffect(()=>{if(scroll.current)scroll.current.scrollTop=selected?0:previousFeedY.current},[selected])
 useEffect(()=>{
   const key=(e:KeyboardEvent)=>{
    if(e.key==='Escape'){
     if(menu){setMenu('');search.current?.blur()}
     else if(selected){setSelected(null);setSheet('normal')}
     else if(group.length)setGroup([])
     else if(near||city)unselectPlace()
    }
    if(e.key==='/'&&menu!=='about'&&!(e.target instanceof HTMLInputElement)){e.preventDefault();search.current?.focus()}
   }
   const check=(e:PointerEvent)=>{
     if(!menu||menu==='about')return
     if(!(e.target as Element).closest('[data-menu="'+menu+'"]'))setMenu('')
   }
   window.addEventListener('keydown',key);document.addEventListener('pointerdown',check)
   return ()=>{window.removeEventListener('keydown',key);document.removeEventListener('pointerdown',check)}
 })
 const heightName=sheet==='full'?'Pienennä tapahtumalistaa':'Laajenna tapahtumalista'
 const heading=view==='map'?'Tapahtumat':view==='saved'?'Tallennetut':'Droonit'
 const gotLocation=!!(near||city)
 const currentArea=near?'Oma sijainti · 50 km':city?.name
 const groupCities=[...new Set(group.map(r=>r.city))]
 const isSaved=(r:Report)=>saved.some(t=>t.id===r.id)
 function renderRow(r:Report){return <EventRow key={r.id} r={r} active={isSaved(r)} onShow={()=>focusReport(r)} onHover={hover} onSave={()=>persist(r)} now={now} distance={near?km(near,r):undefined}/>}
 return <main className={'app shell-'+sheet+(collapse?' collapsed':'')+(menu==='search'?' searching':'')}>
  <header className="top">
   <button className="brand" onClick={resetAll} title="Tilannevahdin aloitusnäkymä"><img src="./favicon.svg" width={38} height={38} alt=""/><span>Tilannevahti</span></button>
   <nav className="tabs" aria-label="Päänavigointi">
    {tabs.map(({key,text,icon:Icon})=><button key={key} className={view===key?'current':''} aria-label={text} title={text} onClick={()=>switchTab(key)} aria-pressed={view===key}>
      <Icon size={19}/><span>{text}</span>{key==='saved'&&!!saved.length&&<i>{saved.length}</i>}
    </button>)}
   </nav>
   <div className="top-right">
    <button className={'fresh '+(down||partial?'warn':'')} title={status+' · Näytä lähteet'} aria-label={status+' · Näytä lähteet'} onClick={()=>setMenu('about')}><i/><span>{status}</span></button>
    <button className="plain refresh" aria-label="Päivitä tiedotteet" title="Päivitä tiedotteet" disabled={busy} onClick={()=>fetchData(true)}><RefreshCw size={17} className={busy?'spin':''}/></button>
    <span className="split"/>
    <button className="plain" title="Tietoa palvelusta" aria-label="Tietoa palvelusta" onClick={()=>setMenu('about')}><Info size={21}/></button>
   </div>
  </header>
  <section className="workspace">
   <section className="map-area" aria-label="Kartta ja suodattimet">
    <MapView reports={filtered} onGroup={openGroup} onBounds={setBounds} onZoom={setZoom} prefs={prefs} onMap={onMap}
     hovered={hovered} selected={selected?.id||''} focus={city||near} onClear={()=>{setMenu('');search.current?.blur();if(selected||group.length){clearDetail();setSheet('normal')}}}/>
    <div className="tools">
     <div className="searchbox" data-menu="search">
      <div className={'float search-field '+(menu==='search'?'focused':'')}>
       {gotLocation?<MapPin size={20} className="accent"/>:<Search size={20}/>}
       <input ref={search} value={term} role="combobox" aria-expanded={menu==='search'} aria-controls="suggestions" aria-label="Hae paikkakuntaa tai tapahtumaa" autoComplete="off" spellCheck={false}
        placeholder={currentArea||'Hae paikkakuntaa…'} className={gotLocation?'has-area':''} onChange={e=>{setTerm(e.target.value);setIdx(0);setMenu('search')}}
        onClick={()=>setMenu('search')} onFocus={()=>{setMenu('search');setIdx(0)}}
        onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(countOptions){pickOption(idx);search.current?.blur()}}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setIdx((idx+(e.key==='ArrowDown'?1:-1)+countOptions)%(countOptions||1))}}}/>
       {gotLocation||term||menu==='search'?<button className="clear" aria-label="Tyhjennä haku" onClick={()=>{if(gotLocation)unselectPlace();else{setTerm('');setMenu('')}}}><X size={18}/></button>:<kbd>/</kbd>}
      </div>
      {menu==='search'&&<div id="suggestions" role="listbox" className="popover suggestions">
       {options.matches.length>0&&<h4>{term?'Paikkakunnat':'Paikkakuntia'}</h4>}
       {options.matches.map((c,i)=><button key={c.name} className={idx===i?'option active':'option'} onClick={()=>pickOption(i)} role="option" aria-selected={idx===i}><MapPin size={16}/>{c.name}<small>{joined.filter(r=>r.city===c.name&&(view!=='map'||days===0||Date.parse(r.time)>=now-days*DAY)).length}</small></button>)}
       {!!options.stories.length&&<h4>Tapahtumat kaikilta ajoilta</h4>}
       {options.stories.map((r,j)=><button key={r.id} className={'option story-option '+(idx===options.matches.length+j?'active ':'')+r.type} role="option" aria-selected={idx===options.matches.length+j} onClick={()=>pickOption(options.matches.length+j)}><SymbolIcon type={r.type} drone={r.drone} size={17}/><span>{r.title}</span></button>)}
       {!countOptions&&<div className="no-hits">Ei osumia. Kokeile kunnan nimeä.</div>}
      </div>}
     </div>
     {view==='map'&&<div className="filter-item" data-menu="filter">
      <button className={'filter-button float '+(types.length<5||menu==='filter'?'chosen':'')} aria-label="Suodattimet" title="Suodattimet" aria-expanded={menu==='filter'} onClick={()=>toggle('filter')}>
        <SlidersHorizontal size={18}/><span>Suodattimet</span>{types.length<5&&<i>{types.length}</i>}
      </button>
      {menu==='filter'&&<div className="popover filter-panel">
        <div className="pop-title"><h3>Suodattimet</h3><button className="plain" aria-label="Sulje suodattimet" onClick={()=>setMenu('')}><X size={19}/></button></div>
        <h4>Aikaväli</h4><div className="time-grid">{times.map(([n,t])=><button key={n} className={days===n?'chosen':''} aria-pressed={days===n} onClick={()=>{setDays(n);clearDetail()}}>{t}</button>)}</div>
        <div className="filter-head"><h4>Tapahtumatyyppi</h4><button onClick={()=>{setTypes(categories);clearDetail()}}>Valitse kaikki</button></div>
        {categories.map(c=><button key={c} className={'filter-line '+c} onClick={()=>chooseType(c)} role="checkbox" aria-checked={types.includes(c)}>
         <SymbolIcon type={c} size={19}/>{c==='air'?'Droonit ja ilmatila':cats[c].name}<small>{scoped.filter(r=>r.type===c).length}</small><span className={'check '+(types.includes(c)?'on':'')}>{types.includes(c)&&<Check size={14} strokeWidth={3}/>}</span></button>)}
        <div className="pop-bottom"><button className="soft" onClick={()=>{setTypes(categories);setDays(7);clearDetail()}}>Palauta</button><button className="primary" onClick={()=>{setMenu('');setCollapse(false);setSheet('normal')}}>Näytä {filtered.length} {labelFor(filtered.length)}</button></div>
      </div>}
     </div>}
    </div>
    <div className="layer-wrap" data-menu="layers">
     <ToolButton title="Karttatasot" click={()=>toggle('layers')} active={menu==='layers'} extra="float"><Layers3 size={21}/></ToolButton>
     {menu==='layers'&&<div className="popover layer-panel"><div className="pop-title"><h3>Karttatasot</h3><button className="plain" aria-label="Sulje karttatasot" onClick={()=>setMenu('')}><X size={19}/></button></div>
      {([['labels','Paikannimet'],['roads','Tiet'],['borders','Aluerajat'],['terrain','Maastovärit']] as const).map(([k,label])=><button className="layer-line" key={k} role="switch" aria-checked={prefs[k]} onClick={()=>setPrefs({...prefs,[k]:!prefs[k]})}>{label}<Toggle on={prefs[k]}/></button>)}
     </div>}
    </div>
    <div className="map-buttons">
     <ToolButton title={near?'Poista lähialuerajaus':'Näytä tiedotteet 50 km:n säteellä'} click={findMe} active={!!near} disabled={locating} extra="float locate">
       {locating?<RefreshCw size={20} className="spin"/>:<LocateFixed size={21}/>}
     </ToolButton>
     <ToolButton title="Näytä koko Suomi" click={()=>{api.current?.all();setMenu('')}} extra="float all-finland"><Maximize size={19}/></ToolButton>
     <div className="float zoom">
      <ToolButton title="Lähennä" click={()=>api.current?.zoom(.85)} disabled={zoom>=12.5}><Plus size={22}/></ToolButton>
      <ToolButton title="Loitonna" click={()=>api.current?.zoom(-.85)} disabled={zoom<=4.7}><Minus size={22}/></ToolButton>
     </div>
    </div>
    {view==='map'&&<div className="legend float" aria-label="Valitse tapahtumatyyppi">
     {categories.map(c=><button className={c+(types.includes(c)?'':' off')} key={c} aria-pressed={types.includes(c)} onClick={()=>chooseType(c,true)} title={c==='air'?'Droonit ja ilmatila':cats[c].name}>
      <i/>{cats[c].name}
     </button>)}
    </div>}
    <div className="attribution"><a target="_blank" rel="noreferrer" href="https://openfreemap.org/">OpenFreeMap</a> © <a target="_blank" rel="noreferrer" href="https://openmaptiles.org/">OpenMapTiles</a> © <a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></div>
    {collapse&&<button className="show-list float" onClick={()=>setCollapse(false)}><PanelRightOpen size={18}/>Tapahtumat</button>}
   </section>
   
<aside className="sidebar" aria-label="Tapahtumaluettelo">
    <div className="grip" onPointerDown={e=>{drag.current=e.clientY;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerUp={e=>{const dy=e.clientY-(drag.current??e.clientY);drag.current=null;if(Math.abs(dy)>18)setSheet(dy>0?sheet==='full'?'normal':'peek':sheet==='peek'?'normal':'full');else setSheet(sheet==='full'?'normal':'full')}}><i/></div>
    <div className="side-head">
     <div className="side-leading">
      {selected||group.length>0?<button className="back" onClick={()=>{if(selected)setSelected(null);else setGroup([]);setSheet('normal');hover('')}}>
       <X size={19}/>{selected?'Tapahtuman tiedot':'Valitut tapahtumat'}</button>:
       <><h1>{heading}</h1><span className="count">{list.length}</span></>}
     </div>
     <div className="side-actions">
      {!selected&&!group.length&&view==='map'&&<div className="time-wrap" data-menu="time">
       <button className={'time-btn '+(menu==='time'?'active':'')} onClick={()=>toggle('time')} aria-label={'Aikaväli '+when(days)} aria-expanded={menu==='time'}><Clock3 size={16}/>{when(days)}<ChevronDown size={15}/></button>
       {menu==='time'&&<div className="popover time-menu">{times.map(([n,t])=><button key={n} className={'option '+(days===n?'active':'')} onClick={()=>timeRange(n)}>{t}{days===n&&<Check size={16}/>}</button>)}</div>}
      </div>}
      <button className="plain collapse" title="Piilota sivupalkki" aria-label="Piilota sivupalkki" onClick={()=>{setCollapse(true);setMenu('')}}><PanelRightClose size={19}/></button>
      <button className="plain mobile-toggle" aria-label={heightName} onClick={()=>setSheet(sheet==='full'?'normal':'full')}>{sheet==='full'?<ChevronDown size={20}/>:<ChevronUp size={20}/>}</button>
     </div>
    </div>
    {!selected&&!group.length&&<div className="side-sub">
      <div className="sort-wrap" data-menu="sort">
       <button className="sort" aria-label={'Järjestä – '+sortOpts[sort]} onClick={()=>toggle('sort')} aria-expanded={menu==='sort'}><ArrowDownWideNarrow size={16}/>{sortOpts[sort]}<ChevronDown size={14}/></button>
       {menu==='sort'&&<div className="popover sort-menu">{sortOpts.map((label,i)=><button key={i} className={'option '+(i===sort?'active':'')} onClick={()=>{setSort(i);setMenu('')}}>{label}{i===sort&&<Check size={16}/>}</button>)}</div>}
      </div>
      <button className="limit" type="button" onClick={()=>setInMap(!inMap)} role="switch" aria-checked={inMap}>Vain kartta-alue<Toggle on={inMap}/></button>
    </div>}
    <div className="side-scroll" ref={scroll}>
     {selected?<>
       <Details r={selected} key={selected.id} isSaved={isSaved(selected)} onSave={()=>persist(selected)} onFocus={()=>{setSheet('normal');requestAnimationFrame(()=>api.current?.go(selected,selected.accuracy==='city'?8:selected.accuracy==='area'?6:11))}}/>
       {filtered.some(r=>r.id!==selected.id&&r.city===selected.city)&&<><h3 className="related">Muita tiedotteita alueelta</h3>{filtered.filter(r=>r.id!==selected.id&&r.city===selected.city).map(renderRow)}</>}
      </>:<>
      {view==='drones'&&<div className="drone-intro"><p>Poliisin tiedottamat droonitapaukset. Arkistossa näkyy havaintopäivä, kun se on tiedossa. Kartta ei seuraa lentoja reaaliajassa.</p><DroneGuide/></div>}
      {down&&view==='map'&&<button className="source-warning" onClick={()=>setMenu('about')}><Info size={16}/><span>Päivitys ei onnistunut. {lastOk?'Edellinen haku '+fullDate(lastOk)+' klo '+clock(lastOk):'Näytetään arkisto.'}</span></button>}
      {partial&&view==='map'&&<button className="source-warning" onClick={()=>setMenu('about')}><Info size={16}/><span>{payload?.police?'Fintrafficin':'Poliisin'} tiedot voivat olla vanhentuneita.</span></button>}
      {group.length>0&&<div className="group-head"><MapPin size={17}/><span>{groupCities.join(', ')}</span><b>{group.length}</b></div>}
      {view==='saved'&&!!list.length&&<div className="saved-hint">Tälle laitteelle tallennetut tiedotteet voivat olla vanhentuneita.</div>}
      {list.map(renderRow)}
      {!list.length&&<div className="empty">
        {view==='saved'&&!saved.length?<><Bookmark size={33}/><h3>Ei vielä tallennuksia</h3><p>Napauta tapahtuman kirjanmerkkiä, niin löydät sen myöhemmin täältä.</p><button className="soft" onClick={resetAll}>Avaa tilannekartta</button></>:<>
        <MapPin size={32}/><h3>{inMap?'Ei tiedotteita kartta-alueella':'Ei tiedotteita tällä rajauksella'}</h3>
        <p>{city?'Alueelta ei löytynyt valintoihin sopivia tiedotteita.':near?'Läheltäsi ei löytynyt tiedotteita.':'Kokeile toista aikaväliä tai laajempaa aluetta.'}</p>
        {view==='map'&&days!==0&&<button className="soft" onClick={()=>{setDays(0);setTypes(categories);setInMap(false)}}>Kaikki ajankohdat</button>}
        <button className="soft" onClick={()=>{if(gotLocation)unselectPlace();else if(inMap)setInMap(false);else resetAll()}}>{gotLocation?'Poista aluerajaus':inMap?'Näytä kartan ulkopuolisetkin':'Tyhjennä suodattimet'}</button></>}
       </div>}
      {list.length>0&&<div className="feed-end"><Info size={15}/><span>Tiedotteiden ajat ovat Suomen ajassa. Tarkista ajantasaiset ohjeet alkuperäisestä lähteestä.</span></div>}
     </>}
    </div>
   </aside>
  </section>
  {message&&<div className="toast" role="status">{message}</div>}
  {menu==='about'&&<About payload={payload} failed={failed} close={()=>setMenu('')}/>}
 </main>
}
