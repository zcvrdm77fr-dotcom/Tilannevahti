'use client'
import React,{useEffect,useRef,useState,useMemo} from 'react'
import {createPortal} from 'react-dom'
import type {Map as LMap,LatLngBounds} from 'leaflet'
import {places, type Place, type Point, type Report} from '../lib/model'
import {mapLayer,type LayerPrefs} from '../lib/map-layer'
import {SymbolIcon} from './common'

export type MapApi={
 home:()=>void;all:()=>void;go:(p:Point,z?:number)=>void;zoom:(delta:number)=>void;fit:(list:Point[])=>void
}
type Props={
 reports:Report[]; prefs:LayerPrefs;selected:string;hovered:string;focus:Point|null;onGroup:(rs:Report[])=>void
 onMap:(m:MapApi|null)=>void;onBounds:(b:LatLngBounds)=>void;onClear:()=>void;onZoom:(z:number)=>void
}
type Pin={x:number;y:number;list:Report[]}
type Box={x:number;y:number;w:number;h:number}
type Label={x:number;y:number;name:string;level:string;dot:boolean;px:number;py:number}
const foreign:Place[]=[
 ['Tukholma',59.329,18.069,890000],['Tallinna',59.437,24.753,451000],['Pietari',59.934,30.325,5900000],
 ['Viipuri',60.71,28.75,75000],['Petroskoi',61.785,34.35,230000],['Sortavala',61.7,30.68,18000],
 ['Uumaja',63.825,20.265,130000],['Luulaja',65.584,22.154,79000],['Sundsvall',62.39,17.31,99000],
 ['Örnsköldsvik',63.29,18.72,55000],['Skellefteå',64.75,20.95,71000],['Kiiruna',67.85,20.225,22000],
 ['Narva',59.38,28.18,58000],['Haapsalu',58.94,23.54,10700],['Gävle',60.67,17.14,76000],
 ['Kostamus',64.59,30.59,26000],['Käkisalmi',61.04,30.13,18000],['Murmansk',68.97,33.08,260000],
 ['Tromssa',69.65,18.96,76000],['Alta',69.97,23.27,22000],['Narvik',68.43,17.43,18000],
].map(([name,lat,lng,pop])=>({name:String(name),lat:+lat,lng:+lng,pop:+pop}))
const allCities=[...places,...foreign].sort((a,b)=>b.pop-a.pop)
const geoLabels:[string, number, number,number,number][]=[
 ['SELKÄMERI',61.98,19.65,-71,7.8],['SUOMENLAHTI',59.78,25.25,-8,8.2],
 ['PERÄMERI',64.52,23.22,-37,7.6],['LAATOKKA',60.9,31.42,-20,8.6],
 ['ITÄMERI',58.84,20.9,0,6.8],['POHJANLAHTI',62.2,19.6,-71,6.0],
 ['RUOTSI',63.96,16.75,0,7.2],['VENÄJÄ',63.41,32.36,0,7.2],['VIRO',58.75,25.45,0,7.1],
 ['NORJA',69.53,21.04,0,7.2]
]
function positions(map:LMap,rs:Report[],selected:string,labels:boolean,focus:Point|null){
 const size=map.getSize(), z=map.getZoom(), mobile=size.x<600, r=mobile?18:20
 const delta=map.containerPointToLayerPoint([0,0])
 const at=(p:Point)=>map.latLngToLayerPoint([p.lat,p.lng])
 const visible=(p:Point)=>{
  const v=at(p).subtract(delta)
  return v.x>-130&&v.x<size.x+130&&v.y>-100&&v.y<size.y+100
 }
 const pins:Pin[]=[], towns:Label[]=[], blocked:Box[]=[]
 const list=selected?[...rs].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected)):rs
 for(const event of list) {
   if(!visible(event))continue
   const {x,y}=at(event)
   const prev=pins.find(p=>Math.hypot(p.x-x,p.y-y)<r*2+7)
   if(prev) prev.list.push(event)
   else pins.push({x,y,list:[event]})
 }
 for(const p of pins)blocked.push({x:p.x,y:p.y,w:r*2+8,h:r*2+6})
 const fp=focus?at(focus):null
 if(fp)blocked.push({x:fp.x,y:fp.y,w:20,h:20})
 const taken=(x:number,y:number,w:number,h:number)=>blocked.some(b=>Math.abs(b.x-x)<(w+b.w)/2&&Math.abs(b.y-y)<(h+b.h)/2)
 if(labels) {
   const main=new Set(pins.map(p=>p.list[0].city))
   const min=z<5.4?50000:z<5.9?33000:z<6.45?20000:z<7?11000:z<7.7?5500:z<8.5?2400:0
   const weight=(c:Place)=>c.pop+(main.has(c.name)?62000:0)+(c.name==='Helsinki'?600000:0)
   const cities=allCities.filter(c=>(c.pop>=min||main.has(c.name)||focus&&c.lat===focus.lat)&&visible(c)).sort((a,b)=>weight(b)-weight(a))
   for(const c of cities){
     const {x,y}=at(c), marked=main.has(c.name)
     const major=c.pop>=100000||c.name==='Rovaniemi'||c.name==='Vaasa'
     const level=major?'major':c.pop>=40000||marked?'town':'minor'
     const fs=major?mobile?14:16:level==='town'?mobile?12:14:12
     const w=Math.ceil(c.name.length*fs*.58)+7,h=fs+4
     const d=marked?r+4:6
     const nearPin=pins.some(p=>Math.hypot(p.x-x,p.y-y)<r+4)
     if(!marked&&nearPin)continue
     const choices=marked?[[0,d+h/2],[d+w/2,1],[-d-w/2,1],[0,-d-h/2]]:[[w/2+6,0],[-w/2-6,0],[0,6+h/2],[0,-6-h/2]]
     for(const [dx,dy] of choices){
       const screenX=x+dx-delta.x,screenY=y+dy-delta.y
       if(screenX-w/2<1||screenX+w/2>size.x-1||screenY-h/2<2||screenY+h/2>size.y-(mobile?34:14))continue
       if(!taken(x+dx,y+dy,w+2,h+2)){
         blocked.push({x:x+dx,y:y+dy,w:w+6,h:h+6})
         towns.push({name:c.name,x:x+dx,y:y+dy,level,dot:!nearPin,px:x,py:y})
         break
       }
     }
   }
 }
 const seas=geoLabels.filter(([text,a,b,,max])=>z<max&&visible({lat:a,lng:b})&&!(text==='SELKÄMERI'&&z<6))
   .map(([text,a,b,rot])=>({text,rot,...at({lat:a,lng:b})}))
   .filter(t=>t.x-delta.x>55&&t.x-delta.x<size.x-55&&t.y-delta.y>33&&t.y-delta.y<size.y-45&&!taken(t.x,t.y,Math.abs(t.rot)>50?30:110,Math.abs(t.rot)>50?110:22))
 return {pins,towns,seas,fp}
}

export default function MapView(props:Props){
 const ref=useRef<HTMLDivElement>(null)
 const [state,setState]=useState<{map:LMap;pane:HTMLElement;L:typeof import('leaflet')}|null>(null)
 const [rev,update]=useState(0),[limited,setLimited]=useState(false),[error,setError]=useState(false)
 const latest=useRef(props)
 latest.current=props
 useEffect(()=>{
  let dead=false,dispose=()=>{}
  import('leaflet').then(lib=>{
    if(!ref.current||dead)return
    const L=lib.default||lib
    const map=L.map(ref.current,{
     zoomControl:false,attributionControl:false,minZoom:4.7,maxZoom:12.5,zoomSnap:.05,zoomDelta:.75,
     maxBounds:[[56.4,9],[72.9,42]],maxBoundsViscosity:.85,fadeAnimation:false,
     preferCanvas:true,wheelPxPerZoomLevel:115,zoomAnimation:false,markerZoomAnimation:false,
     keyboard:true, inertia:true
    })
    const pane=map.createPane('places')
    pane.style.pointerEvents='none'
    pane.style.zIndex='520'
    const home=()=>{
      const s=map.getSize()
      const z=Math.max(4.85,Math.min(7.1,Math.log2(Math.min(s.x/8.9,s.y/(s.x<600?10.3:10.15)))))
      map.setView([s.x<600?62.8:62.68,25.25],z,{animate:false})
    }
    const fit=(ps:Point[])=>{
      if(!ps.length)return home()
      const s=map.getSize()
      map.fitBounds(ps.map(p=>[p.lat,p.lng] as [number,number]),{animate:false,maxZoom:8.6,paddingTopLeft:[Math.min(s.x*.15,115),Math.min(s.y*.25,102)],paddingBottomRight:[Math.min(s.x*.17,120),Math.min(s.y*.22,90)]})
    }
    const changed=()=>{
      if(dead)return
      update(r=>r+1)
      latest.current.onBounds(map.getBounds())
      latest.current.onZoom(map.getZoom())
      if(map.getZoom()<7.5)setLimited(false)
    }
    map.on('moveend',changed)
    map.on('click',()=>latest.current.onClear())
    L.DomEvent.disableClickPropagation(pane)
    L.DomEvent.disableScrollPropagation(pane)
    home()
    L.control.scale({position:'bottomleft',imperial:false,maxWidth:97}).addTo(map)
    const observer=new ResizeObserver(()=>map.invalidateSize({animate:false,debounceMoveend:true}))
    observer.observe(ref.current)
    setState({map,pane,L})
    latest.current.onMap({home,all:()=>fit([{lat:59.78,lng:19.2},{lat:70.13,lng:31.6}]),
      go:(p,z=8)=>map.setView([p.lat,p.lng],z,{animate:false}),fit,
      zoom:delta=>map.setZoom(Math.max(4.7,Math.min(map.getZoom()+delta,12.5)),{animate:false})})
    dispose=()=>{observer.disconnect();map.remove();latest.current.onMap(null)}
  }).catch(()=>setError(true))
  return ()=>{dead=true;dispose()}
 },[])
 useEffect(()=>{
   if(!state)return
   const layer=mapLayer(state.L,props.prefs,setLimited)
   state.map.addLayer(layer)
   return ()=>{state.map.removeLayer(layer)}
 },[state,props.prefs])
 const pos=useMemo(()=>state?positions(state.map,props.reports,props.selected,props.prefs.labels,props.focus):null,
  [state,rev,props.reports,props.prefs.labels,props.selected,props.focus])
 return <>
  <div ref={ref} className="map" aria-label="Suomen tapahtumakartta" role="region"/>
  {error&&<div className="map-notice">Karttaa ei saatu avattua. Lataa sivu uudelleen.</div>}
  {limited&&<div className="map-notice">Yleiskartta käytössä. Tarkempaa karttaa ei saatu.</div>}
  {state&&pos&&createPortal(<div className="annotations">
    {props.prefs.labels&&pos.seas.map(({text,rot,x,y})=><span key={text} className={'water-label '+(['RUOTSI','VENÄJÄ','VIRO','NORJA'].includes(text)?'country':'')} style={{left:x,top:y,transform:'translate(-50%,-50%) rotate('+rot+'deg)'}}>{text}</span>)}
    {pos.towns.map(t=><React.Fragment key={t.name}>
     {t.dot&&<span className={'town-dot '+t.level} style={{left:t.px,top:t.py}}/>}
     <span className={'town-label '+t.level} style={{left:t.x,top:t.y}}>{t.name}</span>
    </React.Fragment>)}
    {pos.fp&&<div className="location-ring" style={{left:pos.fp.x,top:pos.fp.y}}/>}
    {pos.pins.map(p=>{
      const primary=p.list[0], hot=p.list.some(e=>e.id===props.hovered), sel=p.list.some(e=>e.id===props.selected)
      const current=(hot&&p.list.find(e=>e.id===props.hovered))||primary
      const group=p.list.length>1
      const text=group?p.list.length+' tapahtumaa':primary.title
      return <button key={primary.id} type="button" aria-label={primary.city+', '+text}
        className={'event-pin '+current.type+(sel?' selected':'')+(hot?' hot':'')}
        style={{left:p.x,top:p.y}} onClick={e=>{e.stopPropagation();props.onGroup(p.list)}}>
        <SymbolIcon type={current.type} drone={current.drone} size={21}/>{group&&<span className="pin-count">{p.list.length}</span>}
        <span aria-hidden="true" className="pin-hint"><b>{current.city}</b>{hot?current.title:text}</span>
      </button>
    })}
  </div>,state.pane)}
 </>
}
