// Run with node scripts/aspen.mjs. Cache municipal GeoJSON and Terrarium PNGs outside the repo.
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {PNG} from 'pngjs';
const dir=process.env.ASPEN_CACHE || '/tmp/aspen-cache';
mkdirSync(dir,{recursive:true});
function file(name,url){
  const path=dir+'/'+name;
  if(!existsSync(path)) execFileSync('curl',['-fsSL','--retry','2',url,'-o',path]);
  return readFileSync(path);
}
function features(name,url){
  const params=new URLSearchParams({where:'1=1',geometry:'-106.832,39.189,-106.823,39.196',geometryType:'esriGeometryEnvelope',inSR:4326,outSR:4326,outFields:'*',f:'geojson'});
  const data=JSON.parse(file(name+'.geojson',url+'/query?'+params));
  if(!data.features?.length || data.exceededTransferLimit) throw Error(name+' query incomplete');
  return data.features;
}
const roads=features('Pitkin','https://maps.pitkincounty.com/arcgis/rest/services/Hosted/Road_Centerline_%28HFV%29/FeatureServer/23');
const structures=features('Aspen','https://maps.cityofaspen.com/server/rest/services/Aspen/AspenEditEnabled/FeatureServer/6');
// Rotate to align local X with W Bleeker between N 4th and N 5th.
const lon=-106.82786643,lat=39.19334206,angle=.2565;
const c=Math.cos(angle),s=Math.sin(angle), round=v=>Math.round(v*100)/100;
function local([lng,l]){
  const e=(lng-lon)*86393,d=(lat-l)*111019;
  return [round(c*e+s*d),round(c*d-s*e+15)];
}
const tiles=new Map();
function dem(x,z,zoom){
  const lng=lon+(x*c-(z-15)*s)/86393,l=lat-(x*s+(z-15)*c)/111019;
  const n=256*2**zoom;
  const a=(lng+180)*n/360-.5,b=(1-Math.asinh(Math.tan(l*Math.PI/180))/Math.PI)*n/2-.5;
  function at(i,j){
    const u=i>>8,v=j>>8,key='asp'+zoom+'-'+u+'-'+v+'.png';
    if(!tiles.has(key)) tiles.set(key,PNG.sync.read(file(key,'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+zoom+'/'+u+'/'+v+'.png')).data);
    const t=tiles.get(key),k=((i%256)+(j%256)*256)*4;
    return t[k]*256+t[k+1]+t[k+2]/256-32768;
  }
  const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
  return (1-v)*((1-u)*at(i,j)+u*at(i+1,j))+v*((1-u)*at(i,j+1)+u*at(i+1,j+1));
}
const base=round(dem(0,0,14));
const heights=Array.from({length:81*81},(_,i)=>round(dem((i%81-40)*10,(Math.floor(i/81)-40)*10,14)-base));
const peaks=[ [500,3000],[3000,12000] ].map(([start,end])=>Array.from({length:512},(_,i)=>{
  const a=i*Math.PI/256;
  let slope=0;
  for(let r=start;r<=end;r+=75) slope=Math.max(slope,(dem(Math.cos(a)*r,Math.sin(a)*r,11)-base)/r);
  return Math.round(slope*10000)/10000;
}));
const nearby=([x,z])=>Math.max(Math.abs(x),Math.abs(z))<270;
const paths=roads.map(({properties:p,geometry:g})=>[p.short_name,g.coordinates.map(local)]).filter(([,line])=>line.some(nearby));
const homes=structures.filter(f=>f.properties.LAYER==='STRUC_BUILDING').map(f=>[f.id,f.geometry.coordinates.map(r=>r.slice(0,-1).map(local))]).filter(([,rings])=>rings[0].some(nearby));
console.log({base,roads:paths.length,homes:homes.length},paths.filter(([n,l])=>l.some(([x,z])=>Math.hypot(x,z)<70)).map(([n,l])=>[n,l[0],l.at(-1)]));
writeFileSync('src/config/aspen.json',JSON.stringify({lon,lat,angle,base,heights,peaks,paths,homes})+'\n');
