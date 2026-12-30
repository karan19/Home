import { Color, MeshStandardMaterial } from 'three';
import { surfaceLibrary, surfaceUniforms } from '../shared/surfaceLibrary.js';
import { directSun } from './orbitalLight.js';
import { homeLongitude, homeRadius } from './spaceMap.js';
import { saturnOptics, saturnReflection } from './saturnLight.js';

// Share the live Seattle sky colours, including twilight and cloud cover.
export const launchSky={
  padHorizon:{value:new Color('#d6e5eb')},padZenith:{value:new Color('#3987cf')},
};

// Flight hardware can be inspected on the pad, in cruise and outside
// the station. Fade the pad lighting continuously as the atmosphere thins.
// Use bind-space coordinates for the weave so it stays on the bending suit.
export function flightFinish(solar,kind,options={}) {
  const material=new MeshStandardMaterial({vertexColors:true,...options});
  material.userData.flight=true;
  const fabric=kind==='fabric', rock=kind==='rock', glass=kind==='glass'||kind==='visor';
  const hull=kind==='hull';
  const atSaturn=solar && (hull || kind==='glass');
  material.customProgramCacheKey=()=> 'orbiter-v5/'+kind+(solar?'/flight':'/pad');
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,surfaceUniforms,solar?.uniforms);
    if(kind==='glass') Object.assign(shader.uniforms,launchSky);
    if(solar && glass) Object.assign(shader.uniforms,solar.glass);
    if(atSaturn) Object.assign(shader.uniforms,solar.saturn);
    const parked=kind==='glass' && !solar;
    const varying='varying vec3 flightPoint,flightRest;\n'+(hull?'varying vec4 skinPlate;\n':'')+
      (parked?'varying vec3 padUp;\n':'');
    shader.vertexShader=(hull?'attribute vec4 plateSize;\n':'')+varying+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 fp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        fp=instanceMatrix*fp;
      #endif
      flightPoint=(modelMatrix*fp).xyz;
      flightRest=position;
      ${parked?'padUp=normalize(modelMatrix[1].xyz);':''}
      ${hull?'skinPlate=plateSize;':''}
    `);
    shader.fragmentShader=varying+surfaceLibrary+(solar ? 'uniform float vacuum;\n'+directSun : '')+
      (solar && glass ? celestialMirror : '')+
      (atSaturn ? 'uniform mat4 worldToSaturn; uniform bool inSaturnLight;\n'+saturnOptics+(glass?saturnReflection:'') : '')+
      shader.fragmentShader;
    if(!glass) {
      const scale=rock?'1.45':fabric?'3.85':'.64';
      const id=rock?'7.':fabric?'3.':'2.';
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        vec2 panelUV=projectFace(flightRest)*${scale};
        vec4 patina=materialAt(${id},panelUV);
        float coating=dot(diffuseColor.rgb,vec3(.25,.62,.13));
        diffuseColor.rgb*=max(.4,1.+patina.b*${rock?'1.05':fabric?'.52':'.61'});
        roughnessFactor=clamp(roughnessFactor+.38*patina.a,.18,.97);
        ${hull?tiles:''}
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        normal=finishNormal(normal,-vViewPosition,panelUV,patina.rg*${rock?'1.56':fabric?'.97':'.54'});
      `);
    }
    if(kind==='glass') shader.fragmentShader='uniform vec3 padHorizon,padZenith;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',`
      ${solar?'if(vacuum<1.)':''} {
        vec3 surfaceNormal=normalize(normal*mat3(viewMatrix));
        vec3 look=normalize(cameraPosition-flightPoint);
        vec3 reflected=reflect(-look,surfaceNormal);
        ${parked?`
          float elevation=dot(reflected,padUp);
          float dip=.31;
        `:`
          vec3 radial=(worldToOrbit*vec4(flightPoint,1.)).xyz+vec3(0.,${homeRadius},0.);
          float elevation=dot(mat3(worldToOrbit)*reflected,normalize(radial));
          float dip=sqrt(max(0.,1.-${homeRadius**2}/dot(radial,radial)));
        `}
        float horizon=elevation+dip;
        vec3 sky=mix(padZenith,padHorizon,exp(-3.8*max(0.,horizon)));
        vec3 sea=padHorizon*mix(vec3(.049,.132,.161),vec3(.24,.395,.45),smoothstep(-.38,0.,horizon));
        vec3 world=mix(sea,sky,smoothstep(-.014,.022,horizon));
        float fresnel=pow(1.-clamp(dot(look,surfaceNormal),0.,1.),5.);
        outgoingLight+=world*(.132+.76*fresnel)*vec3(.79,.93,1.);
      }
      #include <opaque_fragment>
    `);
    if(solar) shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(vacuum>.001) {
        vec3 nWorld=normalize(normal*mat3(viewMatrix));
        vec3 viewRay=normalize(cameraPosition-flightPoint);
        vec3 lightRay=normalize(solarVector*mat3(worldToOrbit));
        float mu=max(dot(nWorld,lightRay),0.);
        float lit=sunlightAt(flightPoint,nWorld);
        ${atSaturn?`
        vec3 saturnPoint=(worldToSaturn*vec4(flightPoint,1.)).xyz;
        if(inSaturnLight) lit*=gasShadow(saturnPoint)*iceShadow(saturnPoint);
        `:''}
        float rimPow=pow(1.-clamp(dot(nWorld,viewRay),0.,1.),4.);
        vec3 reflection=reflect(-viewRay,nWorld);
        float streak=max(0.,dot(reflection,lightRay));
        vec3 paint=diffuseColor.rgb;
        vec3 lightTint=vec3(1.,.972,.915);
        float rough=roughnessFactor;
        float specular=pow(streak,mix(1250.,8.,sqrt(rough)))*(.18/rough)*lit;
        vec3 ambient=vec3(.085,.112,.164)+vec3(.114,.110,.099)*max(dot(nWorld,viewRay),0.);
        ${atSaturn?`
        if(inSaturnLight) {
          vec3 saturnFace=normalize(mat3(worldToSaturn)*nWorld);
          float bounce=max(0.,dot(saturnFace,-normalize(saturnPoint)));
          ambient=ambient*(.29+.59*lit)+vec3(.32,.23,.13)*bounce/dot(saturnPoint,saturnPoint);
        }
        `:''}
        vec3 result=paint*(ambient+lightTint*(mu*lit*1.28))+
                    lightTint*specular+vec3(.062,.088,.122)*rimPow;
        ${rock?'result=paint*(vec3(.05,.06,.075)+lightTint*(mu*lit*1.7));':''}
        ${glass?glazing(kind):''}
        outgoingLight=mix(outgoingLight,result,vacuum);
      }
      #include <opaque_fragment>
    `);
  };
  return material;
}

const tiles=`
  // Darken the recess just inside the rolled lip. Keep the two rows of
  // flush fasteners in panel coordinates as the spacecraft pitches.
  vec2 sheet=skinPlate.zw;
  vec2 metres=skinPlate.xy*sheet;
  float px=max(.0007,max(length(dFdx(metres)),length(dFdy(metres))));
  if(min(sheet.x,sheet.y)>.095 && coating>.065) {
    vec2 side=min(metres,sheet-metres);
    float gap=min(side.x,side.y);
    vec2 count=max(vec2(1.),floor((sheet-.056)/.225+.5));
    vec2 spacing=(sheet-.056)/count;
    vec2 pitch=abs(fract((metres-.028)/spacing+.5)-.5)*spacing;
    float d=min(length(vec2(pitch.x,side.y-.028)),length(vec2(side.x-.028,pitch.y)));
    float bolt=(1.-smoothstep(.009-px,.011+px,d))*(1.-smoothstep(.014,.045,px));
    float bevel=exp(-gap*42.)*(.38+.26*patina.b);
    float edge=(1.-smoothstep(.002-px,.004+px,gap))*.51;
    float seam=(1.-smoothstep(.02,.14,px))*(edge+bevel);
    float reentry=smoothstep(2.3,5.35,flightRest.z)+.75*smoothstep(3.2,5.,-flightRest.z);
    diffuseColor.rgb*=max(.22,1.-seam-.86*bolt);
    diffuseColor.rgb*=1.-vec3(.136,.19,.23)*reentry*(.57+patina.b);
    diffuseColor.rgb+=vec3(.24,.27,.31)*bolt*(1.-smoothstep(.004-px,.005+px,d));
    roughnessFactor=clamp(roughnessFactor+.19*seam-.24*bolt,.15,.96);
  }
  // Carbon tiles are staggered to break up seams on the darker belly.
  if(coating<.05 && flightRest.y<1.67) {
    vec2 uv=panelUV*6.6;
    uv.x+=.5*mod(floor(uv.y),2.);
    vec2 line=abs(fract(uv)-.5);
    float fade=1.-smoothstep(.12,.55,max(fwidth(uv.x),fwidth(uv.y)));
    float hash=fract(sin(dot(floor(uv),vec2(15.92,67.372)))*267.77);
    diffuseColor.rgb*=1.+fade*(.33*(hash-.5)-.65*smoothstep(.43,.48,max(line.x,line.y)));
    roughnessFactor=.81;
  }
`;
// Trace from the glass in the reflected direction. Hits are shaded in
// orbital space, then transformed back into the source sphere's UV frame.
const celestialMirror=`
  uniform sampler2D mirrorEarth,mirrorMoon;
  uniform vec4 earthSphere,moonSphere;
  uniform mat3 toEarth,toMoon;
  void reflectGlobe(vec4 sphere,vec3 origin,vec3 ray,bool moon,inout float limit,inout vec3 light) {
    vec3 delta=sphere.xyz-origin;
    float ahead=dot(delta,ray);
    vec3 offset=ahead*ray-delta;
    float disc=sphere.w*sphere.w-dot(offset,offset);
    if(disc<=0. || ahead<=0.) return;
    float distanceAlong=ahead-sqrt(disc);
    if(distanceAlong<=0. || distanceAlong>=limit) return;
    limit=distanceAlong;
    vec3 n=normalize(ray*distanceAlong-delta);
    vec3 s=moon ? toMoon*n : toEarth*n;
    float u=moon ? atan(-s.x,-s.z)*.159154943 : atan(s.z,-s.x)*.159154943+${homeLongitude};
    vec2 atlas=vec2(fract(u),.5+asin(clamp(s.y,-1.,1.))*.318309886);
    vec3 surface=moon ? textureLod(mirrorMoon,atlas,2.3).rgb : textureLod(mirrorEarth,atlas,1.6).rgb;
    float incidence=max(0.,dot(n,solarVector));
    float limb=1.-max(dot(-ray,n),0.);
    light=surface*(.022+1.51*sqrt(incidence));
    if(!moon) light+=vec3(.11,.29,.61)*pow(limb,4.);
  }
`;

function glazing(kind) {
  const face=kind==='visor';
  return `
    vec3 local=mat3(worldToOrbit)*reflection;
    vec3 origin=(worldToOrbit*vec4(flightPoint,1.)).xyz;
    float limit=1.e6;
    vec3 gold=vec3(1.,.54,.17);
    vec3 reflectedSky=vec3(.003,.007,.014);
    ${face?'':`if(inSaturnLight) {
      reflectedSky=reflectSaturn(saturnPoint,normalize(mat3(worldToSaturn)*reflection),reflectedSky);
    } else`} {
      reflectGlobe(earthSphere,origin,local,false,limit,reflectedSky);
      reflectGlobe(moonSphere,origin,local,true,limit,reflectedSky);
    }
    result=${face?'paint*(.13+lit*.21)+gold*reflectedSky*1.26':'paint*.145+(.25+.63*rimPow)*reflectedSky'}+
      rimPow*vec3(.24,.31,.38)+lightTint*lit*(pow(streak,1200.)*6.+pow(streak,56.)*.27);
  `;
}
