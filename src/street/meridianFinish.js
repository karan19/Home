import { Vector3 } from 'three';
import { orbitalSun } from './spaceMap.js';
import { directSun } from './orbitalLight.js';
import { surfaceLibrary, surfaceUniforms } from '../shared/surfaceLibrary.js';
import { modulePlates } from './meridianPlates.js';

export function stationFinishes(solar) {
  const plates=modulePlates();
  const sunlight=new Vector3(-orbitalSun.x,orbitalSun.y,-orbitalSun.z);
  const shared={...solar.uniforms,...surfaceUniforms,sunlight:{value:sunlight},
    plates:{value:plates},visibility:{value:1},sealed:{value:0}};
  const uniforms={};
  for(const name of ['habitat','fixed','coupler','jaws','bridge']) {
    uniforms[name]={...shared,phase:{value:0},extension:{value:1},offset:{value:0}};
  }
  function update(flight,root) {
    shared.visibility.value=flight.visibility ?? 1;
    shared.sealed.value=flight.latch;
    uniforms.habitat.phase.value=flight.stationAngle;
    uniforms.coupler.phase.value=uniforms.jaws.phase.value=flight.portAngle;
    uniforms.bridge.extension.value=flight.bridge;
    uniforms.bridge.offset.value=(1-flight.bridge)*root;
  }
  return {uniforms,update,dispose:()=>plates.dispose()};
}

export const stationVertex=`
  attribute vec4 finishTint;
  varying vec4 finish;
  varying vec3 point,eye,world,bindPoint;
  varying vec2 decal;
  uniform float phase,extension,offset;
  void main() {
    float s=sin(phase), c=cos(phase);
    mat3 spin=mat3(c,s,0., -s,c,0., 0.,0.,1.);
    world=(modelMatrix*vec4(position,1.)).xyz;
    bindPoint=position;
    vec4 view=modelViewMatrix*vec4(position,1.);
    point=spin*vec3(position.xy,position.z*extension+offset);
    eye=spin*(-view.xyz*normalMatrix);
    decal=uv;
    finish=finishTint;
    gl_Position=projectionMatrix*view;
  }
`;

export const stationFragment=`
  varying vec4 finish;
  varying vec3 point,eye,world,bindPoint;
  varying vec2 decal;
  ${directSun}
  ${surfaceLibrary}
  uniform float visibility,sealed;
  uniform vec3 sunlight;
  uniform sampler2D plates;
  vec3 glass(vec2 p, vec3 view,vec3 lamp) {
    float radius=length(p);
    vec2 uv=p-.33*view.xy;
    float lower=exp(-8.*abs(uv.y+.43))*(1.-smoothstep(.42,.84,abs(uv.x)));
    float glint=exp(-22.*abs(p.y-.25*p.x-.48+.5*view.x));
    vec3 dark=vec3(.009,.016,.023);
    vec3 pane=dark+vec3(.064,.12,.16)*smoothstep(-.25,.97,uv.y);
    pane+=lamp*(.19+.85*lower)*exp(-3.*abs(uv.y+.43));
    pane+=vec3(.36,.52,.6)*(.56*glint+.23*pow(radius,4.));
    return mix(pane,dark,smoothstep(.83,.96,radius));
  }
  void main() {
    vec3 color=finish.rgb;
    vec3 dx=dFdx(point),dy=dFdy(point);
    vec3 n=normalize(cross(dx,dy));
    vec3 v=normalize(eye);
    // Subtle normal relief follows the local UV axes on the thermal
    // covers. Attenuate it smoothly before the fine grain aliases.
    if (finish.w>1.5) {
      vec3 tile=texture2D(plates,decal).rgb;
      color*=tile;
      float h=dot(tile,vec3(.01,.014,.006));
      vec3 u=cross(dy,n),w=cross(n,dx);
      vec3 slope=(dFdx(h)*u+dFdy(h)*w)/max(.00001,dot(dx,u));
      n=normalize(n-slope*(1.-smoothstep(.045,.23,length(dx)+length(dy))));
    } else {
      vec2 margin=min(decal,1.-decal);
      float visible=1.-smoothstep(.035,.24,length(fwidth(decal)));
      color*=1.-visible*.34*(1.-smoothstep(.0,.052,min(margin.x,margin.y)));
    }
    vec2 uv=projectFace(bindPoint)/2.5;
    vec4 wear=materialAt(2.,uv);
    n=finishNormal(n,point,uv,wear.rg*.9);
    color*=max(.36,1.+wear.b*.68);
    vec3 worldFace=normalize(cross(dFdx(world),dFdy(world)));
    float shadow=sunlightAt(world,worldFace);
    float key=max(0.,dot(n,sunlight))*shadow;
    vec3 bounce=normalize(vec3(.53,-.34,.55));
    float reflectance=max(0.,dot(n,bounce));
    float rim=pow(1.-clamp(dot(n,v),0.,1.),4.);
    float power=48.-wear.a*38.;
    float shine=pow(max(0.,dot(n,normalize(sunlight+v))),power);
    float gleam=pow(max(0.,dot(n,normalize(bounce+v))),19.);
    vec3 ambient=vec3(.012,.017,.026)+vec3(.041,.054,.068)*max(0.,n.z);
    vec3 keyLight=vec3(2.28,2.16,1.97)*key;
    vec3 reflectedLight=vec3(.13,.19,.255)*reflectance;
    vec3 paint=color*(ambient+keyLight+reflectedLight);
    paint+=vec3(.84,.87,.96)*(.78*shine*key+.065*gleam+.04*rim);
    float hatch=length(point.xy-vec2(3.6,-.23));
    float wash=exp(-.67*hatch-1.04*abs(point.z-18.18));
    paint+=color*vec3(.44,.31,.18)*wash;
    vec3 exposed=paint;
    if (finish.w<-.5) exposed=glass(2.*decal-1.,v,color);
    if (finish.w>.5 && finish.w<1.5) {
      exposed=1.43*color;
      if ((hatch<1.14 && point.z>18.15 && point.z<18.26) ||
          (length(point.xy)<1.1 && point.z>23.3))
        exposed=mix(exposed,vec3(.11,1.24,.43),sealed);
    }
    gl_FragColor=vec4(exposed*visibility,1.);
    #include <colorspace_fragment>
  }
`;
