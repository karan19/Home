import data from '../config/clearwater.json' with {type:'json'};
import {inside} from './aspen.js';
export const clearwater=typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('neighborhood')==='clearwater';
export const {blocks,road,coast,pier}=data;
function along(points,x){
  const i=points.findIndex(p=>p[0]>=x);
  if(i<=0)return points[i===0?0:points.length-1][1];
  const [a,b]=points[i-1],[c,d]=points[i];
  return b+(d-b)*(x-a)/(c-a);
}
export const shore=x=>along(coast,x);
export const gulfview=x=>along(road,x);
export const walkZ=x=>x< -78?gulfview(-78)+11+.105*(x+78):gulfview(x)+11-5*Math.max(0,1-Math.abs(x-211)/33);
export const pierX=z=>pier[2][0]+(pier[0][0]-pier[2][0])*(z-pier[2][1])/(pier[0][1]-pier[2][1]);
export const deck=z=>-.2+Math.min(1,Math.max(0,(z+54)/43))*2.5;
export const sand=(x,z)=>-.25-Math.min(18,Math.max(0,z-shore(x)+18))*.11;
export const palms=[],parasols=[],towers=[[-211,11],[-55,26],[112,57],[346,85]];
for(let x=-296;x<474;x+=11){
  if(Math.abs(x)<14)continue;
  palms.push([x,walkZ(x)+4.4],[x+3,walkZ(x)-4.4]);
}
for(let x=-284;x<361;x+=7){
  if(Math.abs(x%49)<8)continue;
  for(const row of [0,1]){
    const z=shore(x)-25-row*8;
    if(towers.every(([a,b])=>Math.hypot(x-a,z-b)>6))parasols.push([x,z]);
  }
}
const lots=blocks.map(([, ,p])=>{
  const xs=p.map(v=>v[0]),zs=p.map(v=>v[1]);
  return {left:Math.min(...xs),right:Math.max(...xs),near:Math.min(...zs),far:Math.max(...zs),p};
});
export function beachSurface(x,z,y=-.25){
  const offset=Math.abs(x-pierX(z));
  if(z>=-54&&z<=252&&offset<3.6 && Math.abs(deck(z)-y)<.5)return deck(z);
  if((y>-.13&&z> -52&&z<253&&offset<4.3)||y>.3||x< -570||x>595||z< -104||z>shore(x)+1)return null;
  if(lots.some(l=>x>l.left&&x<l.right&&z>l.near&&z<l.far&&inside(x,z,l.p)))return null;
  if(palms.some(([a,b])=>Math.abs(x-a)<.44&&Math.abs(z-b)<.44)||
     towers.some(([a,b])=>Math.abs(x-a)<2.2&&Math.abs(z-b)<2.5)||
     parasols.some(([a,b])=>Math.abs(x-a)<1.6&&Math.abs(z-b)<1.42))return null;
  return sand(x,z);
}
export const beachStops=[
 ['Hyatt Regency',117,16,.46,.28],
 ['Wyndham Grand',-66,24,-.16,.23],
 ['Hilton Clearwater Beach',-535,-55,-.65,.15],
 ['Opal Sands Resort',470,122,-.79,.26],
 ['Beach Walk',-39,walkZ(-39),-1.74,.01],
 ['Gulf shoreline',-245,shore(-245)-4,2.19,-.03],
 ['Pier 60',pierX(26),26,Math.PI-.17,-.05],
 ['Lifeguard tower',-65,38,-.7,.025],
 ['Opal Sands approach',427,walkZ(427),-1.76,.09],
 ['Gulfview Boulevard',82,gulfview(82)+5,1.32,.09]
].map(([name,x,z,yaw,pitch])=>({name,x,z,yaw,pitch,y:name==='Pier 60'?deck(z):sand(x,z)}));
