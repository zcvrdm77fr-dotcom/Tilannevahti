import type * as Leaflet from 'leaflet'
import { type Paths, readAtlas, readVector } from './atlas'
import packed from './tiles.json'
const blocks:Record<string,number[]>=packed
type XYTile={x:number;y:number;z:number}
export type LayerPrefs={roads:boolean;borders:boolean;labels:boolean;terrain:boolean}
const local=(z:number,x:number,y:number)=>z===7&&x>=68&&x<=77&&y>=27&&y<=39||z===6&&x>=31&&x<=41&&y>=12&&y<=21
const requestCache = new Map<string,Promise<ArrayBuffer>>()
let activeUrl:Promise<string>|null=null
async function planet(){
 if(!activeUrl)activeUrl=fetch('https://tiles.openfreemap.org/planet',{credentials:'omit',signal:AbortSignal.timeout(4900)}).then(r=>r.json()).then(data=>{
    const route=String((data as {tiles:string[]}).tiles[0])
    if(!route.startsWith('https://tiles.openfreemap.org/planet/'))throw Error()
    return route
 }).catch(e=>{activeUrl=null;throw e})
 return activeUrl
}
function getBytes(url:string) {
 const hit=requestCache.get(url)
 if(hit)return hit
 const pending=fetch(url,{credentials:url.startsWith('/')?'same-origin':'omit',signal:AbortSignal.timeout(6900)}).then(r=>{
    if(!r.ok||r.headers.get('Content-Type')?.includes('html'))throw new Error('Kartta-aineisto ei vastannut')
    return r.arrayBuffer()
 }).catch(e=>{requestCache.delete(url);throw e})
 requestCache.set(url,pending)
 if(requestCache.size>100)requestCache.delete(requestCache.keys().next().value!)
 return pending
}
async function tile({x,y,z}:XYTile):Promise<Paths>{
 if(local(z,x,y)){
   const [part,start,n]=blocks[z+'-'+x+'-'+y]
   const data=await getBytes('./atlas/'+part+'.bin')
   if(start+n>data.byteLength)throw new Error('Karttaruutu on vajaa')
   return readAtlas(data.slice(start,start+n))
 }
 const u=(await planet()).replace('{z}',String(z)).replace('{x}',String(x)).replace('{y}',String(y))
 return readVector(await getBytes(u),z)
}
function paint(ctx:CanvasRenderingContext2D,paths:Paths,prefs:LayerPrefs,z:number,scale=1,tx=0,ty=0) {
 const size=ctx.canvas.width
 ctx.save()
 ctx.fillStyle=prefs.terrain?'#203343':'#223547'
 ctx.fillRect(0,0,size,size)
 ctx.scale(size/4096*scale,size/4096*scale)
 ctx.translate(-tx*4096,-ty*4096)
 ctx.lineJoin='round'
 ctx.lineCap='round'
 function draw(i:number,fill:string,stroke?:string,width=0,dash:number[]=[]){
   const lines=paths[i]
   if(!lines?.length)return
   ctx.beginPath()
   for (const l of lines) {
     ctx.moveTo(l[0].x,l[0].y)
     for (let j=1;j<l.length;j++)ctx.lineTo(l[j].x,l[j].y)
     if(fill)ctx.closePath()
   }
   if(fill){ctx.fillStyle=fill;ctx.fill()}
   if(stroke&&width){
     ctx.setLineDash(dash.map(d=>d*16/scale))
     ctx.lineWidth=width*16/scale;ctx.strokeStyle=stroke;ctx.stroke()
   }
 }
 if(prefs.terrain){
   draw(0,'#1b303a')
   draw(1,'#21363f')
   draw(2,'#2d4050')
 }
 draw(3,'','#0c2032',z>8?1.45:.9)
 draw(4,'#0c1c2f','#294055',.52)
 draw(14,'#384b5c')
 if(prefs.borders){
   draw(10,'','#506175',.74,[1,3])
   draw(11,'','#48576b',.85,[4,3])
   draw(12,'','#7a899d',1.45,[6,3])
 }
 if(prefs.roads){
   const mul=z>=10?1.45:z>=8?1.17:1
   draw(13,'','#586174',.88,[3,2])
   draw(5,'','#35485a',z>=12?1.4:.77)
   draw(6,'','#3e546b',.82*mul)
   draw(7,'','#415971',.91*mul)
   draw(8,'','#526980',1.06*mul)
   draw(9,'','#60768b',1.34*mul)
 }
 ctx.restore()
}

export function mapLayer(L:typeof Leaflet,prefs:LayerPrefs,onFallback:(minimal:boolean)=>void) {
 const Atlas=L.GridLayer.extend({
   createTile(c:Leaflet.Coords,done:Leaflet.DoneCallback){
     const t=document.createElement('canvas')
     t.width=t.height=window.devicePixelRatio>2?768:512
     const ctx=t.getContext('2d',{alpha:false})!
     const complete=()=>done(undefined,t)
     const parent=(z:number)=>{
       const scale=2**(c.z-z),x=Math.floor(c.x/scale),y=Math.floor(c.y/scale)
       if(!local(z,x,y))return Promise.reject()
       return tile({x,y,z}).then(p=>paint(ctx,p,prefs,z,scale,c.x/scale-x,c.y/scale-y))
     }
     if(c.z>7) {
       // The detailed tiles can be unavailable. Show a bundled regional map immediately.
       let detail=false
       const base=parent(7).catch(()=>parent(6)).then(()=>{if(!detail)complete()})
       base.catch(()=>{})
       tile(c).then(p=>{base.catch(()=>{}).finally(()=>{
          paint(ctx,p,prefs,c.z);detail=true
          if(!t.classList.contains('leaflet-tile-loaded'))complete()
       })}).catch(()=>{onFallback(true);base.catch(complete)})
     }else{
       tile(c).then(p=>{paint(ctx,p,prefs,c.z);complete()}).catch(()=>{
         parent(6).then(complete).catch(()=>{onFallback(true);complete()})
       })
     }
     return t
   }
 })
 return new (Atlas as unknown as typeof Leaflet.GridLayer)({noWrap:true,updateWhenIdle:true,minNativeZoom:6,maxNativeZoom:13,keepBuffer:1,tileSize:256,
   className:'atlas-layer'}) as Leaflet.GridLayer
}
