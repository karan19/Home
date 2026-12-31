import { Matrix4, Vector4 } from 'three';
import { shopfronts } from './shopfronts.js';
import { KITCHEN } from '../config/groundFloorCoordinates.js';
import { placementOffsets } from '../config/furnitureLayout.js';
import { cabinetLights } from '../components/ground-floor/kitchen/millwork.js';

const cooking=placementOffsets({}).cooking;
const kitchen=KITCHEN.kitchen.position.map((n,i)=>n+cooking[i]);

// Each set is in entrance coordinates, looking out along +Z.
// Each strip is [x,y,z,power,halfWidth,halfHeight,throw,mirrorX].
// The nearest point on a short diffuser gives a soft highlight, while
// layers of the building beyond its throw are never charged for a BRDF.
const designs={
  home:{
    position:[0,0,4],yaw:0,size:[5.3,9,9.2],storey:3,taskStrips:cabinetLights.length,
    lamps:[
      [-2.058,1.766,.512,1.57,0,.178,1.61],[2.72,1.766,.449,1.437,0,.18,1.54],
      [.9,2.621,.844,3.74,1.015,0,3.32],[4.299,8.87,.546,1.13,.579,0,2.53,1],
      [.9,5.574,.465,1.385,1.072,0,2.56],[4.416,.269,.536,.838,.426,0,2.36,1],
      [2.975,4.384,-8.782,.497,1.826,0,1.882],[3.05,8.351,-8.501,.979,.76,0,1.755],
      ...cabinetLights.map(([x,y,z,w,power])=>[kitchen[0]+x,y-.029,kitchen[2]+z-4,power,w/2,0,1.214]),
    ],
  },
  cafe:{
    ...shopfronts.cafe,size:[5.75,3.61,9.2],
    lamps:[
      [1.278,2.186,.503,3.7,.016,.12,3.2,1],[1.646,3.784,.559,2.69,.18,0,1.39,1],
      [4.374,3.77,.519,2.301,.171,0,1.37,1],[3.415,2.35,1.03,5.15,1.86,0,3.632,1],
      [0,2.902,-6.314,4.769,2.829,0,3.416],[0,2.86,-8.133,2.435,3.235,0,2.535],
      [2.638,2.643,-2.046,5.267,.661,0,3.766,1],[4.68,2.612,-4.94,2.54,0,0,3.89,1],
    ],
  },
  office:{
    ...shopfronts.office,size:[8.18,3.45,10.72],
    lamps:[
      [.759,2.586,1.145,3.76,.65,0,3.37,1],[4.62,2.818,.702,1.953,2.61,0,2.49,1],
      [7.898,1.557,.763,.713,0,1.03,1.58,1],[-5.011,1.169,.671,.37,1.17,0,.95],
      [0,2.842,-1.74,5.81,2.65,0,3.91],[0,2.425,-7.054,6.36,2.87,0,3.616],
      [-5.47,2.873,-8.19,7.216,1.028,0,4.033],[5.421,2.829,-4.347,5.65,.995,0,4.104],
    ],
  },
  gym:{
    ...shopfronts.gym,size:[6.4,4.57,9.06],
    lamps:[
      [1.355,1.768,.335,.766,0,.738,1.43,1],[6.199,2.039,.403,1.811,0,.112,2.07,1],
      [3.821,2.189,.092,3.414,2.104,0,3.143,1],[3.51,2.867,-2.267,9.36,1.825,0,4.239,1],
      [3.3,2.867,-6.713,8.72,1.804,0,4.173,1],[0,3.006,.318,.763,2.1,0,1.664],
      [3.15,2.867,-4.535,6.53,1.841,0,3.781,1],[-3.831,2.781,-1.09,4.236,1.029,0,3.613],
    ],
  },
  marina:{
    position:[-5.55,.38,6.7],yaw:0,size:[3.32,4.92,7.6],
    lamps:[
      [2.63,2.167,.424,1.375,0,.158,2.35,1],[2.94,2.319,-3.801,1.639,0,0,2.406,1],
      [2.94,2.319,-1.282,1.438,0,0,2.34,1],[2.94,2.319,-6.319,1.438,0,0,2.34,1],
      [0,2.712,-7.211,1.269,1.47,0,1.794],[3.895,2.55,-3.8,1.004,0,0,2.48],
      [3.31,.85,1.059,1.52,0,0,2.152],[.847,.85,1.059,1.52,0,0,2.152],
    ],
  },
  lab:{
    position:[0,.72,-5.4],yaw:Math.PI,size:[8,7.32,10.8],storey:3.66,
    lamps:[
      ...[2.92,6.58].flatMap(y=>[-1.9,-5.4,-8.94].map(z=>[3.08,y,z,9.18,2.456,0,4.5,1])),
      [1.635,2.61,1.04,5.25,.819,0,3.63,1], [1.635,2.61,-11.84,4.65,.819,0,3.56,1],
      [-3.51,2.433,-6.84,5.12,.996,0,2.77],[0,2.433,-7.29,3.691,.696,0,2.44],
      [6.84,4.32,-5.5,3.55,.28,1.4,2.98],[-6.84,8.12,-5.3,2.78,.28,1.4,2.75],
      [-2.67,9.88,-2.74,4.61,2.28,0,3.92],[-2.67,9.88,-8.06,4.61,2.28,0,3.92],
    ],
  },
  beach:{
    position:[0,.83,-1.25],yaw:Math.PI,size:[5.35,6.21,8.95],storey:3.1,taskStrips:1,
    lamps:[
      [4.28,2.642,-.814,3.11,.15,0,3.453,1],[1.47,2.642,-.814,2.973,.21,0,3.491,1],
      [-1.12,6.014,-3.502,1.53,3.745,0,2.829],[0,2.704,.019,.457,4.92,0,1.405],
      [0,.016,.514,.306,1.922,0,1.456],[-4.136,5.865,-2.47,1.826,.573,0,3.156],
      [5.215,1.774,.236,.913,0,.132,1.72,1],[4.217,2.375,-4.89,1.721,0,0,2.83],
      [1.83,1.509,-8.337,1.25,.835,0,1.17],
    ],
  },
};

export function buildingLights(id) {
  const {position,yaw,size,storey=0,lamps,taskStrips=0}=designs[id];
  const mount=new Matrix4().makeRotationY(yaw).setPosition(...position).invert();
  const uniforms={
    worldToBuilding:{value:new Matrix4()},roomBounds:{value:new Vector4(...size,storey)},
    roomLightsOn:{value:0},roomClosed:{value:1},
    diffuser:{value:lamps.map(([x,y,z,power])=>new Vector4(x,y,z,power))},
    spread:{value:lamps.map(([,,,,w,h,r,m=0])=>new Vector4(w,h,1/(r*r),m))},
  };
  return {
    uniforms, count:lamps.length, taskStrips, lab:id==='lab',
    update(matrix,night,open) {
      uniforms.worldToBuilding.value.copy(matrix).invert().premultiply(mount);
      uniforms.roomLightsOn.value=night?1:0;
      uniforms.roomClosed.value=open?0:1;
    },
  };
}

export function installBuildingLights(shader,zone) {
  if(!shader.vertexShader) return;
  Object.assign(shader.uniforms,zone.uniforms);
  const common='uniform mat4 worldToBuilding; varying vec3 buildingPoint;\n';
  shader.vertexShader=common+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    buildingPoint=(worldToBuilding*vec4(cameraPosition+mvPosition.xyz*mat3(viewMatrix),1.)).xyz;
  `);
  shader.fragmentShader=common+`
    uniform vec4 roomBounds,diffuser[${zone.count}],spread[${zone.count}];
    uniform float roomLightsOn,roomClosed;
  `+shader.fragmentShader.replace('#include <lights_fragment_end>',`
    vec3 rb=buildingPoint;
    vec3 bn=normalize(mat3(worldToBuilding)*inverseTransformDirection(nonPerturbedNormal,viewMatrix));
    vec3 clearanceB=vec3(roomBounds.x-abs(rb.x),roomBounds.y-rb.y,roomBounds.z+rb.z);
    // The short return on the cutaway still has indirect shade. Keep
    // the landing lights independent of how much sky enters the facade.
    float edgeRoom=min(clearanceB.x,min(clearanceB.z,min(clearanceB.y,rb.y)));
    float shelter=smoothstep(-.08,.15,edgeRoom)*smoothstep(.02,3.41,-rb.z);
    float floorB=roomBounds.w>.1?mod(rb.y+.06,roomBounds.w):rb.y;
    float shadowEdge=min(min(clearanceB.x+abs(bn.x),clearanceB.z+abs(bn.z)),floorB+abs(bn.y));
    float nearFloor=exp(-3.93*max(0.,shadowEdge));
    irradiance*=1.-shelter*(.12+.197*roomClosed+.37*nearFloor);
    irradiance+=shelter*vec3(.082,.047,.017)*(1.-abs(bn.y))*exp(-.795*max(0.,floorB));
    if(roomLightsOn>.5 && edgeRoom> -3.5 && rb.z<4.) {
      vec3 incidents=vec3(0.);
      for(int j=0;j<${zone.count};j++){
        vec4 lamp=diffuser[j],rangeB=spread[j];
        // Only the lights attached to the removable façade disappear.
        if(roomClosed<.5 && lamp.z>=0.) continue;
        if(lamp.z< -1. && lamp.y<roomBounds.y && rb.y>roomBounds.y+.015) continue;
        vec3 modulePoint=rb;
        modulePoint.x=mix(rb.x,abs(rb.x),rangeB.w);
        vec3 deltaB=lamp.xyz-modulePoint;
        deltaB.xy-=clamp(deltaB.xy,-rangeB.xy,rangeB.xy);
        float distB=dot(deltaB,deltaB);
        float dropB=max(0.,1.-distB*rangeB.z);
        ${zone.taskStrips?`
          // Recessed cabinet diffusers have a lip across the top and
          // closed ends. Fade the pool just beyond each cabinet cheek.
          if(j>=${zone.count-zone.taskStrips}) {
            dropB*=.24+.76*smoothstep(-.024,.136,deltaB.y);
            dropB*=1.-.74*smoothstep(.015,.352,abs(deltaB.x));
          }`:''}
        if (dropB<=0.) continue;
        deltaB.x*=mix(1.,sign(rb.x),rangeB.w);
        float lambertB=max(0.,dot(bn,deltaB))*inversesqrt(.02+distB);
        vec3 tintBld=lamp.z< -1. && roomBounds.x>6. ? vec3(1.,.901,.781) : vec3(1.,.637,.342);
        incidents+=tintBld*lamp.w*dropB*dropB*(.057+lambertB)/(.143+distB);
      }
      ${zone.lab?`
        // The pendant diffusers are baffled on top. Bounce a little of
        // their warm floor light into faces and the cedar reveals instead.
        float storeyLab=mod(max(.0,rb.y+.02),roomBounds.w);
        float insetLab=min(roomBounds.x-abs(rb.x),min(-rb.z,roomBounds.z+rb.z));
        float roomLab=smoothstep(-.46,.53,insetLab)*(1.-smoothstep(7.21,7.39,rb.y));
        incidents*=1.-.954*roomLab*smoothstep(2.53,3.164,storeyLab)*max(0.,-bn.y);
        incidents+=roomLab*vec3(.78,.612,.448)*(.46+.48*max(0.,bn.y));
        // Recessed lines throw light down the cladding and low garden
        // lighting catches the outer edges of the sedges and guardrail.
        float edgeLab=abs(abs(rb.z+5.4)-5.73);
        float coveLab=exp(-edgeLab*3.21)*smoothstep(.76,3.31,storeyLab);
        float bedLab=exp(-abs(abs(rb.z+5.4)-4.83)*2.32)*smoothstep(7.26,7.75,rb.y);
        float railLab=exp(-abs(abs(rb.z+5.4)-6.51)*2.24)*smoothstep(2.11,3.46,abs(rb.x))*(1.-smoothstep(.72,1.8,rb.y));
        incidents+=vec3(1.,.627,.343)*(1.63*coveLab+1.45*bedLab+1.77*railLab);
      `:''}
      irradiance+=incidents;
    }
    #include <lights_fragment_end>
  `);
}
