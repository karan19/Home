import { installBuildingLights } from './buildingLights.js';
import { finishKind, installReflection, installSurface } from './surfaceFinish.js';
import { ShaderChunk } from 'three';
import { lanternArc, lanternLight } from './lanternLight.js';
import { carLights, headlightBeam } from './carLights.js';
import { lanternShadow } from './lanternShadow.js';

// The street has a single directional shadow. Room fixtures have no
// shadow maps or cookies, so we can skip the entire BRDF outside a light's
// radius, and avoid unrolling dozens of copies of the physical shader.
const local = `
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
  for (int i = 0; i < NUM_POINT_LIGHTS; ++i) {
    PointLight lamp = pointLights[i];
    if (dot(lamp.color,lamp.color)==0.) continue;
    vec3 delta = lamp.position - geometryPosition;
    if (lamp.distance > 0. && dot(delta, delta) >= lamp.distance * lamp.distance) continue;
    if (dot(delta, geometryNormal) <= 0.) continue;
    getPointLightInfo(lamp, geometryPosition, directLight);
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
  for (int i = 0; i < NUM_SPOT_LIGHTS; ++i) {
    SpotLight lamp = spotLights[i];
    if (dot(lamp.color,lamp.color)==0.) continue;
    vec3 delta = lamp.position - geometryPosition;
    if (lamp.distance > 0. && dot(delta, delta) >= lamp.distance * lamp.distance) continue;
    if (dot(delta, geometryNormal) <= 0.) continue;
    getSpotLightInfo(lamp, geometryPosition, directLight);
    if (!directLight.visible) continue;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
#endif
`;

// Only the stair rails and landing use thin strip lights. Keep their LTC
// reflections nearby, fading the small contribution over the last metres.
const strips = `
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
  for (int i = 0; i < NUM_RECT_AREA_LIGHTS; ++i) {
    RectAreaLight strip = rectAreaLights[i];
    if (dot(strip.color,strip.color)==0.) continue;
    vec3 delta = strip.position - geometryPosition;
    float d2 = dot(delta, delta);
    if (d2 >= 36.) continue;
    strip.color *= 1. - smoothstep(16., 36., d2);
    RE_Direct_RectArea(strip, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
  }
#endif
`;

function streetChunk(chunk) {
  const start = chunk.indexOf('#if ( NUM_POINT_LIGHTS');
  const sun = chunk.indexOf('#if ( NUM_DIR_LIGHTS');
  const area = chunk.indexOf('#if ( NUM_RECT_AREA_LIGHTS');
  const indirect = chunk.indexOf('#if defined( RE_IndirectDiffuse');
  if (!(start > 0 && start < sun && sun < area && area < indirect)) return chunk;
  // Preserve stock rendering if a future lamp needs a shadow or projector.
  const physical = chunk.slice(0, start) + local + chunk.slice(sun, area) + strips + chunk.slice(indirect);
  return `#if NUM_SPOT_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 || NUM_SPOT_LIGHT_MAPS > 0
    ${chunk}
  #else
    ${physical}
  #endif`;
}

const lighting = streetChunk(ShaderChunk.lights_fragment_begin);

// Patch only this view's surfaces. Preserve the room bounce, wood grain,
// and character shaders and restore shared GLTF materials on teardown.
export function streetMaterials(anisotropy=8) {
  const patched = new Map(), filtered = new Map();
  const copies=new Set(), borrowed=new Map();
  const arc={value:lanternArc(false,false)}, shadow=lanternShadow(), headlights=carLights();
  function install(material,object) {
    if (!material?.isMeshStandardMaterial) return material;
    const previous=patched.get(material);
    if (previous && !object.isFittedProp) return material;
    let room=object;
    while(room && !room.userData.buildingRig) room=room.parent;
    const zone=room?.userData.buildingRig;
    if(previous) {
      if(previous.zone===zone) return material;
      // GLTF clones share the loader's materials. Two copies of a prop
      // in different rooms need different light uniforms. One material
      // per extra room is enough. All texture and geometry data stay shared.
      previous.variants??=new Map();
      if(!previous.variants.has(zone)) {
        const variant=material.clone();
        variant.onBeforeCompile=previous.onBeforeCompile;
        variant.customProgramCacheKey=previous.customProgramCacheKey;
        copies.add(variant);
        previous.variants.set(zone,install(variant,object));
      }
      return previous.variants.get(zone);
    }
    // Restrict the lantern calculation to the street and passing residents.
    let parent=object;
    while(parent && !parent.userData.lanternReceiver) parent=parent.parent;
    const receiver=!!parent, paving=parent?.userData.lanternPaving;
    for(const map of [material.map,material.normalMap,material.roughnessMap,material.aoMap]) {
      if(!map || map.isVideoTexture || !map.generateMipmaps || map.anisotropy>=anisotropy) continue;
      if(!filtered.has(map)) filtered.set(map,map.anisotropy);
      map.anisotropy=anisotropy;
      map.needsUpdate=true;
    }
    const finish=finishKind(material);
    const shiny=!material.userData.ownReflection && !material.userData.flight && !material.emissiveMap && !material.map?.isVideoTexture &&
      (material.roughness<.62 || material.metalness>.17 || material.opacity<.85);
    const { onBeforeCompile, customProgramCacheKey } = material;
    const key = customProgramCacheKey.call(material);
    material.onBeforeCompile = function(shader, renderer) {
      onBeforeCompile.call(this, shader, renderer);
      installSurface(shader,finish);
      if(shiny) installReflection(shader);
      if(zone) installBuildingLights(shader,zone);
      if(receiver) {
        if(paving) shadow.install(shader);
        headlights.install(shader);
        shader.uniforms.lanternArc=arc;
        shader.fragmentShader='uniform vec4 lanternArc;\n'+shader.fragmentShader;
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',receiver ? lighting+lanternLight+headlightBeam : lighting);
    };
    material.customProgramCacheKey = () => key + '/street-local/' + finish+(zone?'/building'+zone.count+'-'+zone.taskStrips+(zone.lab?'-lab':''):'')+(shiny?'/reflection':'')+(paving?'/paving':receiver?'/lantern':'');
    material.needsUpdate = true;
    function restore() {
      patched.delete(material);
      material.removeEventListener('dispose', restore);
      material.onBeforeCompile = onBeforeCompile;
      material.customProgramCacheKey = customProgramCacheKey;
      material.needsUpdate = true;
    }
    material.addEventListener('dispose', restore);
    patched.set(material,{restore,zone,onBeforeCompile,customProgramCacheKey});
    return material;
  }
  return {
    shadow,headlights,
    setLanterns(street,night) {
      lanternArc(street,night,arc.value);
    },
    update(root) {
      let actor=null;
      root.traverse(object => {
        if(object.userData.lanternCaster) actor=object;
        if(!object.material) return;
        const prior=borrowed.get(object);
        const material=prior?.assigned===object.material ? prior.original : object.material;
        let local;
        if (Array.isArray(material)) {
          const list=material.map(m=>install(m,object));
          local=list.every((m,i)=>m===material[i]) ? material : list;
        } else local=install(material,object);
        if(local!==material) borrowed.set(object,{original:material,assigned:local});
        else if(prior) borrowed.delete(object);
        if(local!==object.material) object.material=local;
      });
      shadow.bind(actor);
    },
    dispose() {
      shadow.dispose();
      for (const [map,original] of filtered) {
        map.anisotropy=original;
        map.needsUpdate=true;
      }
      filtered.clear();
      for(const [object,{original,assigned}] of borrowed)
        if(object.material===assigned) object.material=original;
      borrowed.clear();
      for (const {restore} of patched.values()) restore();
      for(const copy of copies) copy.dispose();
      copies.clear();
    },
  };
}
