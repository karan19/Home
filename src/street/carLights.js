import { Euler, Matrix4, Vector4 } from 'three';

// Keep the light pattern aligned with the car across the curved road and
// lap seam. Shared uniforms avoid recompiling every building when a driver
// gets in, brakes or turns the headlights on.
export function carLights() {
  const pose=new Matrix4(), turn=new Matrix4(), rotation=new Euler(), lamps=new Vector4(0,0,0,0);
  const transform={value:pose}, levels={value:lamps};
  return {
    update(run,night) {
      const m=run?.motion,d=run?.drive;
      if(!d || !m?.driving) { lamps.set(0,0,0,0); return; }
      const lit=d.lights??night;
      const reverse=d.speed<-.04;
      lamps.set(lit?1:0,d.braking?1:lit?.19:0,reverse?1:0,lit || d.braking || reverse ? 1:0);
      if(!lamps.w) return;
      pose.makeRotationFromEuler(rotation.set(m.latitude,0,m.angle,'ZXY')).setPosition(m.x,m.y,m.z)
        .multiply(turn.makeRotationFromEuler(rotation.set(m.trim*.55,m.heading,m.bank,'YXZ'))).invert();
    },
    install(shader) {
      shader.uniforms.worldToCar=transform;
      shader.uniforms.carLamps=levels;
      shader.fragmentShader='uniform mat4 worldToCar;\nuniform vec4 carLamps;\n'+shader.fragmentShader;
    },
  };
}

// Each lamp has a broad near field and a focused lobe below the horizon.
// The same falloff lights road textures, the curb and other cars using
// their own normals and roughness. The reversing lamps share the rear lobe.
export const headlightBeam=`
  #if defined( RE_Direct )
  if (carLamps.w>0.) {
    vec3 p=(worldToCar*vec4(cameraPosition-vViewPosition*mat3(viewMatrix),1.)).xyz;
    bool front=p.z>2.05 && p.z<34. && carLamps.x>0.;
    bool rear=p.z< -2.05 && p.z> -8. && carLamps.y+carLamps.z>0.;
    if ((front || rear) && abs(p.x)<12.) {
      for (int i=0; i<2; i++) {
        float side=float(i)*2.-1.;
        vec3 delta=vec3(side*.69,front?.59:.67,front?2.05:-2.05)-p;
        float d2=dot(delta,delta);
        float d=abs(delta.z);
        float x=abs(delta.x+.047*side*d);
        float lateral=1.-smoothstep(.13*d+.14,.49*d+.47,x);
        if (front && lateral<=0.) continue;
        vec3 direction=mat3(viewMatrix)*(delta*mat3(worldToCar))*inversesqrt(max(.0001,d2));
        if (dot(direction,geometryNormal)<=0.) continue;
        vec3 flux;
        if (front) {
          float cutoff=smoothstep(-.034*d-.09,.012*d+.015,delta.y);
          float lower=1.-smoothstep(.074*d,.32*d+.04,delta.y);
          float beam=.18+.82*(1.-smoothstep(.01*d,.25*d+.27,x));
          float range=1.-smoothstep(17.,31.95,d);
          float focus=beam*lateral*lower*cutoff*range;
          flux=vec3(1.,.924,.76)*focus*940.;
        } else {
          float spread=smoothstep(.0,.7,d)*(1.-smoothstep(2.5,5.9,d))*(1.-smoothstep(.4,1.1+.71*d,x));
          flux=spread*(vec3(6.7,.18,.047)*carLamps.y+vec3(31.,31.,27.)*carLamps.z);
        }
        directLight.direction=direction;
        directLight.color=flux/max(front?5.5:1.,d2);
        directLight.visible=true;
        RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      }
    }
  }
  #endif
`;
