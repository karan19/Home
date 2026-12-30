import { RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three';
import { elevationBytes } from './lunarGeometry.js';
import { lunarTier } from './missionScale.js';

const distant='/lroc_color_poles_1k.jpg';

// Only upgrade within a journey. Looking away from the Moon or leaving
// the telescope should never restart a download or replace a better map.
export function streamLunarMaps(flight,uniforms,setElevation,invalidate,loader=new TextureLoader(),get=fetch) {
  const abort=new AbortController();
  const {signal}=abort;
  const maps=new Set();
  let tier=-1;
  flight.lunarAssets=flight.lunarExpected=0;
  function settle() {
    if(signal.aborted) return;
    flight.lunarAssets++;
    invalidate();
  }
  function load(name,path,repeat=false) {
    flight.lunarExpected++;
    maps.add(loader.load(path,map=>{
      if(signal.aborted) return;
      if(name==='surfaceMap') {
        const old=uniforms.surfaceMap.value;
        // A slow initial JPEG can arrive after a telescope map.
        if(old && path===distant) {
          maps.delete(map);
          map.dispose();
          return settle();
        }
        if(old) {
          maps.delete(old);
          old.dispose();
        }
        map.colorSpace=SRGBColorSpace;
      }
      map.wrapS=RepeatWrapping;
      if(repeat) map.wrapT=RepeatWrapping;
      map.anisotropy=4;
      uniforms[name].value=map;
      uniforms.mapped.value=!!uniforms.surfaceMap.value;
      uniforms.measured.value=!!uniforms.slopes.value;
      uniforms.granular.value=!!(uniforms.dustMap.value && uniforms.rockMap.value);
      settle();
    },undefined,settle));
  }
  async function heights() {
    flight.lunarExpected++;
    try {
      const response=await get('/surfaces/lola.bin',{signal});
      if(!response.ok) throw new Error('Missing lunar height data');
      const bytes=await response.arrayBuffer();
      if(bytes.byteLength!==elevationBytes) throw new Error('Unexpected lunar height grid');
      if(!signal.aborted) setElevation(bytes);
    } catch(error) {
      if(!signal.aborted) {
        console.warn(error);
        setElevation(null);
      }
    } finally {
      settle();
    }
  }
  function update() {
    if(tier===2 || signal.aborted) return;
    const next=lunarTier(flight);
    if(next<=tier) return;
    if(next===0) load('surfaceMap',distant);
    else if(tier<1) {
      load('surfaceMap','/surfaces/lroc.webp');
      load('slopes','/surfaces/lola.webp');
    }
    if(next===2) {
      heights();
      load('dustMap','/surfaces/dust.webp',true);
      load('rockMap','/surfaces/basalt.webp',true);
    }
    tier=next;
  }
  function dispose() {
    abort.abort();
    for(const name of ['surfaceMap','slopes','dustMap','rockMap']) uniforms[name].value=null;
    uniforms.mapped.value=uniforms.measured.value=uniforms.granular.value=false;
    for(const map of maps) map.dispose();
    maps.clear();
  }
  return {update,dispose};
}
