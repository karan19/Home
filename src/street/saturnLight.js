import { Matrix4 } from 'three';
import { equatorKm, poleKm, saturnRadius, saturnRotation, saturnSun } from './saturnSystem.js';

// Compute the large translations on the CPU in double precision. Glass
// rays and hull shadows then share the planet's small, local coordinates.
const toLocal=new Matrix4().makeRotationFromQuaternion(saturnRotation).transpose();
const radii=new Matrix4().makeScale(1/saturnRadius,1/saturnRadius,1/saturnRadius);
export function saturnLightFrame(out,center,worldToOrbit) {
  return out.makeTranslation(-center.x,-center.y,-center.z).multiply(worldToOrbit)
    .premultiply(toLocal).premultiply(radii);
}

// NASA VTAD's original glTF UV interval is 74,268 to 140,479 km.
// Keep the same radial profile and solar vector for the planet, rings,
// reflected rays and the light transmitted onto the ship.
export const saturnOptics=`
  uniform sampler2D saturnIce;
  const vec3 saturnDay=vec3(${saturnSun.toArray().join(',')});
  const float polar=${poleKm/equatorKm};
  const float km=${equatorKm}.;
  vec4 band(float r) {
    float u=(r*km-74268.318)/66210.446;
    vec4 value=texture2D(saturnIce,vec2(u,.5));
    value.a*=step(0.,u)*step(u,1.);
    return value;
  }
  float iceTransmission(float density,float elevation) {
    return pow(max(.0001,1.-density),.51/max(.032,abs(elevation)));
  }
  float iceShadow(vec3 p) {
    float hit=-p.y/saturnDay.y;
    float depth=band(length((p+saturnDay*hit).xz)).a;
    return hit>0. ? iceTransmission(depth,saturnDay.y) : 1.;
  }
  float gasShadow(vec3 p) {
    vec3 oblate=vec3(1.,1./polar,1.);
    vec3 ray=normalize(saturnDay*oblate);
    p*=oblate;
    float d=length(p-ray*min(0.,dot(p,ray)));
    return smoothstep(.994,1.006,d);
  }
`;

export const saturnClouds=`
  uniform sampler2D saturnGas;
  vec3 shadeClouds(vec3 p,vec3 v,vec3 gas) {
    vec3 n=normalize(p*vec3(1.,1./(polar*polar),1.));
    float mu=dot(n,saturnDay),view=clamp(dot(n,v),0.,1.);
    float rim=1.-view;
    gas=clamp((gas-vec3(.65,.51,.365))*1.48+vec3(.69,.548,.393),.04,1.2);
    float shadow=iceShadow(p);
    float day=smoothstep(-.082,.075,mu);
    float light=(.135+.99*pow(max(0.,mu),.60))*(.07+.93*shadow);
    vec3 haze=vec3(.48,.65,.88)*(.165*pow(rim,2.8)+.22*pow(rim,12.));
    vec3 daylight=gas*light+haze*(.11+.89*shadow);
    vec3 night=gas*(.002+.011*exp(-abs(p.y)*4.))+vec3(.0004,.0009,.0021);
    vec3 colour=mix(night,daylight,day);
    colour+=vec3(.18,.32,.57)*.075*pow(rim,7.)*smoothstep(-.52,.14,mu);
    // Roll off only the brightest highlights instead of clipping the
    // detail of the equatorial cloud bands at the subsolar point.
    vec3 hot=max(colour-.75,vec3(0.));
    return colour-hot+.25*(1.-exp(-4.*hot));
  }
`;
export const saturnRings=`
  vec4 shadeIce(vec3 p,vec3 v) {
    float r=length(p.xz);
    vec4 particles=band(r);
    float alpha=1.-iceTransmission(particles.a,v.y);
    float direct=gasShadow(p);
    float top=smoothstep(-.016,.016,v.y);
    float forward=pow(max(0.,-dot(v,saturnDay)),6.);
    float bounce=.048*pow(1./r,2.);
    float darkSide=.048+.48*iceTransmission(particles.a,saturnDay.y)+.16*forward;
    float iceLight=mix(darkSide,.25+.61*particles.a,top);
    vec3 colour=particles.rgb*(bounce+direct*iceLight)*vec3(.965,.958,.946)+vec3(.001,.0015,.002);
    return vec4(colour,alpha);
  }
`;

// Solve the ray against the flattened planet first. A reflection of ice
// is visible only when the ray reaches the ring plane before the clouds.
export const saturnReflection=saturnClouds+saturnRings+`
  vec3 reflectSaturn(vec3 p,vec3 ray,vec3 sky) {
    vec3 flatten=vec3(1.,1./polar,1.);
    vec3 q=p*flatten, d=ray*flatten;
    float a=dot(d,d), b=-dot(q,d), disc=b*b-a*(dot(q,q)-1.);
    float limit=1.e5;
    if(disc>0. && b>0.) {
      limit=(b-sqrt(disc))/a;
      vec3 hit=p+ray*limit;
      vec2 uv=vec2(.5+atan(hit.x,hit.z)*.159154943,.5+asin(clamp(hit.y/polar,-1.,1.))*.318309886);
      sky=shadeClouds(hit,-ray,textureLod(saturnGas,uv,2.2).rgb);
    }
    if(p.y*ray.y<0.) {
      float at=-p.y/ray.y;
      if(at<limit) {
        vec4 ring=shadeIce(p+ray*at,-ray);
        sky=mix(sky,ring.rgb,ring.a);
      }
    }
    return sky;
  }
`;
