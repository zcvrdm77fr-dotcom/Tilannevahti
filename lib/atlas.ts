import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'

// The same rendering model is used for the bundled overview and zoomed-in OpenFreeMap tiles.
type XY = { x: number; y: number }
export type Paths = XY[][][]
export function readVector(bytes: ArrayBuffer | Uint8Array, z: number) {
  const tile = new VectorTile(new Pbf(bytes))
  const paths: Paths = Array.from({length: 15}, () => [])
  for (const layer of ['landcover','landuse','waterway','water','transportation','boundary','building']) {
    const data = tile.layers[layer]
    if (!data) continue
    for (let i=0; i<data.length; i++) {
      const feature=data.feature(i), p=feature.properties, k=p.class
      let code=-1
      if (layer==='landcover') code=k==='wood'||k==='forest'?0:k==='grass'||k==='farmland'?1:-1
      if (layer==='landuse') code=k==='residential'||k==='industrial'||k==='commercial'||k==='suburb'?2:-1
      if (layer==='waterway') code=k==='river'||k==='canal'?3:-1
      if (layer==='water') code=4
      if (layer==='boundary' && !+p.maritime) code=+p.admin_level<=2?12:+p.admin_level<=4?11:z>8&&+p.admin_level<=8?10:-1
      if (layer==='transportation') {
        if (k==='motorway') code=9
        else if (k==='trunk') code=8
        else if (k==='primary') code=7
        else if (k==='secondary'||k==='tertiary') code=6
        else if (k==='minor'||k==='service'||k==='street'||k==='residential'||k==='track') code=5
        else if (k==='rail' && z>10) code=13
      }
      if (layer==='building') code=14
      if (code<0) continue
      for (const line of feature.loadGeometry()) {
        if (line.length<2) continue
        if (feature.extent!==4096) for (const pt of line) {pt.x*=4096/feature.extent;pt.y*=4096/feature.extent}
        paths[code].push(line)
      }
    }
  }
  return paths
}

export function readAtlas(a:ArrayBuffer) {
  const p=new Pbf(a)
  const paths:Paths=Array.from({length:15},()=>[])
  while(p.pos<p.length) {
    const k=p.readVarint(), n=p.readVarint()
    let x=0,y=0
    const l:XY[]=[]
    for(let i=0;i<n;i++) l.push({x:x+=p.readSVarint(),y:y+=p.readSVarint()})
    paths[k].push(l)
  }
  return paths
}
