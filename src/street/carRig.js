import {
  BufferGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { carGauges } from './carGauges.js';

const {abs}=Math;
const splitParts=new WeakMap();

// The Carrera is baked by material, but the panel, handle, mirror and
// side glass retain disconnected vertex islands. Keep each island intact
// so the door opens along the actual seam, including its tapered corners.
function carreraDoors(indices,points,scale) {
  const parent=Uint32Array.from({length:points.count},(_,i)=>i);
  function root(i) {
    while(parent[i]!==i) { parent[i]=parent[parent[i]]; i=parent[i]; }
    return i;
  }
  for(let i=0;i<indices.length;i+=3) {
    const a=root(indices[i]);
    parent[root(indices[i+1])]=a;
    parent[root(indices[i+2])]=a;
  }
  const fixed=new Uint8Array(points.count);
  for(let i=0;i<points.count;i++) {
    const z=points.getZ(i)*scale;
    if(abs(points.getX(i))*scale<.55 || points.getY(i)*scale<.23 || z<-.62 || z>.73) fixed[root(i)]=1;
  }
  return i=>!fixed[root(i)];
}

// Only split the occupied car. Keep the shared GLB attributes and give
// each moving part an index into them. In the Carrera the bake combined
// the four wheels, so classify the wheel assemblies about their axles.
function partName(car,name,material,x,y,z) {
  const left=x>0,front=z>0,side=left?'L':'R';
  const {front:f,rear:r}=car.spec;
  const mc=car.model==='mclaren';
  if(mc) {
    if(name.includes('STEERING_WHEEL')) return 'steering';
    if(/DOOR_|MIRROR_|GLASS_(LEFT|RIGHT)_mm/.test(name)) return 'door'+side;
    if(/_WHEEL_mm/.test(name)) return (material.endsWith('_ext')?'caliper':'wheel')+(front?'F':'B')+side;
    if(name.includes('REARBUMPER_mm_lights') && y>.40 && y<.65) return 'reverse';
    if(name.includes('WING_REAR') && material.endsWith('_windows')) return 'stop';
    if(/TAILLIGHT_LENS|_BRAKES_/.test(name)) return 'tail';
    if(name.includes('CHASSIS_mm_lights')) return 'head';
  } else {
    if (material==='rubber' || material==='Material.001' ||
        ((material==='plastic'||material==='silver') && abs(x)>.60 &&
          (y-.334)**2+(z-(front?f:-r))**2<.284**2))
      return (material==='Material.001'?'caliper':'wheel')+(front?'F':'B')+side;
    if(material==='lights') return 'head';
    if(material==='tex_shiny' && z< -2 && y<.46 && abs(x)>.35) return 'reverse';
    if(material==='tex_shiny' && z< -1.74 && y>.64 && abs(x)>.4) return 'tail';
    if(material==='silver' && abs(x)>.81 && y>.85 && z>.1 && z<.27) return 'door'+side;
  }
  return 'body';
}

function split(car,batch) {
  if(splitParts.has(batch)) return splitParts.get(batch);
  const {geometry,parts,scale,material}=batch;
  const indices=geometry.index.array,points=geometry.attributes.position;
  const door=car.model==='carrera' && ['window','plastic','paint'].includes(material.name)
    ? carreraDoors(indices,points,scale) : null;
  const groups=new Map();
  let offset=0;
  const a=new Vector3(),b=new Vector3();
  for(const {name,count} of parts) {
    const end=offset+count;
    for(;offset<end;offset+=3) {
      a.fromBufferAttribute(points,indices[offset]);
      a.add(b.fromBufferAttribute(points,indices[offset+1]));
      a.add(b.fromBufferAttribute(points,indices[offset+2])).multiplyScalar(scale/3);
      const id=door?.(indices[offset]) ? (a.x>0?'doorL':'doorR') : partName(car,name,material.name,a.x,a.y,a.z);
      if(!groups.has(id)) groups.set(id,[]);
      groups.get(id).push(indices[offset],indices[offset+1],indices[offset+2]);
    }
  }
  splitParts.set(batch,groups);
  return groups;
}

// The exterior-only Carrera has smoked windows. Build the dash, steering
// wheel, bucket seats and interior panels behind the actual glass.
function cabin(body,steering,doors,owned) {
  const leather=new MeshStandardMaterial({color:'#222429',roughness:.71});
  const alloy=new MeshStandardMaterial({color:'#999896',metalness:.68,roughness:.34});
  owned.push(leather,alloy);
  const pad=(x,y,z,w,h,d,r=.018,angle=0)=>new RoundedBoxGeometry(w,h,d,2,r)
    .rotateX(angle).translate(x,y,z);
  const attach=(parent,geometries,material)=>{
    const geometry=mergeGeometries(geometries);
    parent.add(new Mesh(geometry,material));
    owned.push(geometry);
  };
  const bolster=(from,to,w,depth)=>{
    const a=new Vector3(...from),b=new Vector3(...to),v=b.clone().sub(a);
    const center=a.lerp(b,.5);
    return pad(0,0,0,w,v.length(),depth,.016)
      .applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),v.normalize()))
      .translate(center.x,center.y,center.z);
  };
  const cushions=[
    pad(0,.705,.546,1.48,.216,.48,.06),pad(0,.808,.614,1.42,.083,.294,.032),
    pad(.31,.801,.431,.46,.11,.212,.041),pad(0,.35,.049,.237,.248,1.26,.05),
    pad(0,.19,0,1.505,.09,1.86),pad(0,.478,-.854,1.42,.479,.32),
    pad(0,1.193,-.274,1.002,.031,.82),
    pad(0,1.165,.136,1.079,.059,.069,.022,.2),
    pad(0,1.124,.259,.222,.064,.037,.012),
    pad(0,1.155,.208,.029,.03,.124,.012,.39),
    pad(0,.756,.316,.227,.076,.022,.009),
  ];
  for(const s of [1,-1]) {
    cushions.push(
      bolster([s*.671,.821,.534],[s*.532,1.165,.103],.071,.095),
      bolster([s*.521,1.17,.105],[s*.543,1.161,-.644],.077,.061),
      pad(s*.316,.288,-.155,.443,.132,.53,.046),
      pad(s*.316,.641,-.433,.44,.687,.121,.05,-.218),
      pad(s*.316,.989,-.511,.262,.213,.106,.045,-.218),
      pad(s*.766,.653,-.83,.128,.44,.667));
    attach(doors[s===1?0:1].panel,[pad(s*.775,.565,-.006,.082,.56,1.107,.035),
      pad(s*.7,.568,-.164,.067,.064,.599)],leather);
  }
  attach(body,cushions,leather);
  const trim=[pad(0,.709,.294,1.34,.011,.018,.005),pad(0,1.124,.239,.209,.052,.004,.002)];
  for(const x of [-.618,-.058,.058,.618]) {
    trim.push(new TorusGeometry(.043,.0045,8,32).toNonIndexed().translate(x,.779,.297));
    for(let i=-2;i<=2;i++) trim.push(pad(x,.779+i*.012,.298,.078-.006*Math.abs(i),.003,.008,.001));
  }
  attach(body,trim,alloy);
  const rim=new Mesh(new TorusGeometry(.162,.017,10,40),leather);
  steering.add(rim);
  owned.push(rim.geometry);
  attach(steering,[pad(0,0,0,.304,.032,.026),pad(0,-.091,0,.03,.127,.024)],alloy);
  attach(steering,[pad(0,0,0,.142,.105,.085,.03)],leather);
}

export function createCarRig(car,batches) {
  const body=new Group(),groups={body},owned=[],wheels=[],doors=[],front=[],rear=[],reverse=[],stop=[];
  const mc=car.model==='mclaren';
  const {track,tyres,wheel}=car.spec;
  const steering=new Group();
  steering.position.fromArray(wheel);
  body.add(steering);
  groups.steering=steering;
  for(const s of [1,-1]) {
    const side=s===1?'L':'R';
    const hinge=new Group(),panel=new Group();
    hinge.position.set(s*(mc?.795:.807),mc?.694:.669,mc?.684:.587);
    panel.position.copy(hinge.position).negate();
    hinge.add(panel);
    body.add(hinge);
    groups['door'+side]=panel;
    doors.push({hinge,panel,s});
  }
  for(const axle of [0,1]) for(const side of [1,-1]) {
    const swivel=new Group(),wheel=new Group();
    const at=axle===0?car.spec.front:-car.spec.rear;
    const suffix=(axle?'B':'F')+(side>0?'L':'R');
    swivel.position.set(side*track,tyres[axle],at);
    swivel.add(wheel);
    body.add(swivel);
    groups['caliper'+suffix]=swivel;
    groups['wheel'+suffix]=wheel;
    wheels.push({swivel,wheel,at,side,r:tyres[axle]});
  }
  for (const batch of batches) {
    if(batch.model!==car.model) continue;
    const {scale,material,geometry,paint}=batch;
    const surface=material.clone();
    surface.userData.carGloss=batch.glossy;
    owned.push(surface);
    if(paint) surface.color.set(car.tint);
    if(material.name==='window') {
      surface.transparent=true;
      surface.depthWrite=false;
      surface.opacity=.43;
      surface.roughness=.13;
    }
    for(const [name,indices] of split(car,batch)) {
      const part=new BufferGeometry();
      part.attributes={...geometry.attributes};
      part.setIndex(indices);
      owned.push(part);
      let finish=surface;
      if(['head','tail','reverse','stop'].includes(name)) {
        finish=surface.clone();
        finish.emissive.set(name==='head'?'#ffeeda':name==='reverse'?'#fffcf1':'#ff1205');
        finish.emissiveMap=finish.map;
        if (name==='reverse') {
          finish.emissiveMap=null;
          reverse.push(finish);
        } else if (name==='tail' || name==='stop') {
          finish.emissiveMap=null;
          finish.color.set('#891316');
          finish.metalness=.12;
          finish.roughness=.3;
          finish.opacity=1;
          finish.transparent=false;
          finish.depthWrite=true;
          (name==='tail'?rear:stop).push(finish);
        } else front.push(finish);
        owned.push(finish);
      }
      const mesh=new Mesh(part,finish);
      mesh.name=name+' '+material.name;
      mesh.scale.setScalar(scale);
      mesh.castShadow=mesh.receiveShadow=!finish.transparent;
      const parent=groups[name]??body;
      if(name==='steering' || name.startsWith('caliper')) mesh.position.copy(parent.position).negate();
      if(name.startsWith('wheel')) mesh.position.copy(parent.parent.position).negate();
      parent.add(mesh);
    }
  }
  if(!mc) cabin(body,steering,doors,owned);
  const gauges=carGauges(car,body,owned);
  function pose(d,m,night) {
    if(d.cockpit) gauges?.(d);
    const headlights=d.lights??night;
    for(const material of reverse) material.emissiveIntensity=d.speed<-.04?4:0;
    for(const material of stop) material.emissiveIntensity=d.braking?4.6:.05;
    for(const material of front) material.emissiveIntensity=headlights?3.4:.054;
    for(const material of rear) material.emissiveIntensity=d.braking?5.1:headlights?1.65:.08;
    for(const {s,hinge} of doors) {
      const progress=d.door.side===s?d.open:0;
      hinge.rotation.set(mc?progress*.98:0,-s*progress*(mc?.52:.92),mc?s*progress*.36:0,'YXZ');
    }
    steering.rotation.z=d.steer*.89;
    for(const [i,{swivel,wheel,side,r,at}] of wheels.entries()) {
      const angle=i<2?d.turn:0;
      swivel.rotation.y=Math.atan2(Math.sin(angle),Math.cos(angle)-side*track*Math.sin(angle)/(car.spec.front+car.spec.rear));
      swivel.position.y=r+m.heights[i]-m.lift+at*m.trim-side*track*m.bank;
      wheel.rotation.x=d.spin/r%(2*Math.PI);
    }
  }
  return {body,wheels,doors,pose,dispose:()=>owned.forEach(resource=>resource.dispose())};
}
