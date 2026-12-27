import {ShieldAlert, TriangleAlert,CarFront,Flame, Drone, Radar} from 'lucide-react'
import type { Category } from '../lib/model'
export const cats={
 crime:{icon:ShieldAlert,name:'Rikokset',label:'Rikos'},
 danger:{icon:TriangleAlert,name:'Vaaratilanteet',label:'Vaaratilanne'},
 fire:{icon:Flame,name:'Tulipalot',label:'Tulipalo'},
 traffic:{icon:CarFront,name:'Liikenne',label:'Liikenne'},
 air:{icon:Radar,name:'Ilmatila',label:'Ilmatila'}
}
export function SymbolIcon({type,size=20,drone=false}:{type:Category;size?:number;drone?:boolean}){
 const I=type==='air'&&drone?Drone:cats[type].icon
 return <I aria-hidden="true" size={size} strokeWidth={2.15}/>
}
