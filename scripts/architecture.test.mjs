import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BoxGeometry, DoubleSide, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera,
  Raycaster, ShaderLib, Vector3,
} from 'three';
import { BACK, EAST, FRONT, WEST } from '../src/config/footprint.js';
import { KITCHEN } from '../src/config/groundFloorCoordinates.js';
import { cabinetLights, plumbing, steelBasin, stoneCounter } from '../src/components/ground-floor/kitchen/millwork.js';
import { steppingStones } from '../src/components/outside/lawnGeometry.js';
import { architecturalFinish, buildOccupancy } from '../src/street/architecture.js';
import { beachKitchen, tops } from '../src/street/beachPlan.js';
import { galleyPottery, washBasin } from '../src/street/shorePottery.js';
import { benchGeometry } from '../src/street/benchGeometry.js';
import { center, dockHardware, harborGlass, harborJoinery } from '../src/street/boathouse.js';
import { buildingLights, installBuildingLights } from '../src/street/buildingLights.js';
import { bayTrees } from '../src/street/borderPlants.js';
import { buildingLots, fitFootings } from '../src/street/buildingLots.js';
import { facadeView, homeOverview } from '../src/street/facadeView.js';
import { homeLayout } from '../src/street/homeWalk.js';
import { buildHouseWalls, houseReveals, rearGlass, houseLintels } from '../src/street/houseFacade.js';
import { beachUV, sandContacts } from '../src/street/islandFinishes.js';
import { cabana, palms, pathLights } from '../src/street/islandGarden.js';
import { island } from '../src/street/islandLayout.js';
import { bakeryCanopies, castLetters } from '../src/street/letteringGeometry.js';
import { cafePots, places } from '../src/street/plan.js';
import { lapLength, midZ } from '../src/street/planet.js';
import { shopFloor, shops } from '../src/street/shopWalk.js';
import { finishRoomSurface, roomFinishes } from '../src/street/roomSurfaces.js';
import { shopfronts, solarModules } from '../src/street/shopfronts.js';
import { blocked, clearance, solid } from '../src/street/walkBounds.js';
import { createBoat } from '../src/street/waterfront.js';
import { waterfrontView } from '../src/street/waterfrontCamera.js';

function near(actual,expected,epsilon=1.e-5) {
  assert.ok(Math.abs(actual-expected)<epsilon,actual+' should be near '+expected);
}

function batch(build) {
  const boxes=[],tube=()=>{};
  build({box:(...args)=>boxes.push(args),rod:tube,tube,glow:tube});
  return boxes;
}

test('light reaches the house through every window opening, with a solid sill and head',()=>{
  const walls=new Mesh(buildHouseWalls(),new MeshBasicMaterial({side:DoubleSide}));
  const ray=new Raycaster();
  ray.far=1.16;
  let count=0;
  for(const {east,openings} of houseReveals) {
    for (const [a,b,low,high] of openings) {
      const u=(a+b)*.5;
      const hit=y=>{
        ray.set(east ? new Vector3(EAST+.5,y,u):new Vector3(u,y,BACK-.5),
          east?new Vector3(-1,0,0):new Vector3(0,0,1));
        return ray.intersectObject(walls).length>0;
      };
      assert.equal(hit((low+high)/2),false);
      assert.ok(hit(low-.042) && hit(high+.042));
      const panes=rearGlass.filter(([x,y,z])=>(east?x<EAST && x>EAST-.25:z>BACK && z<BACK+.25) &&
        (east?z:x)>a && (east?z:x)<b && y>low && y<high);
      assert.ok(panes.length && panes.every(([,y,,,h])=>y-h/2>low && y+h/2<high));
      count++;
    }
  }
  assert.equal(count,13);
  const {position,rangeHood}=KITCHEN.kitchen;
  const flue=position[0]+rangeHood.position[0];
  for (const x of [flue-.154,flue,flue+.154]) {
    ray.set(new Vector3(x,2.387,BACK-.5),new Vector3(0,0,1));
    assert.ok(ray.intersectObject(walls).length,'solid wall behind the extractor flue');
  }
  const hoodLight=cabinetLights.find(([x])=>x===rangeHood.position[0]);
  assert.ok(hoodLight && Math.abs(hoodLight[1]-rangeHood.position[1])<.016);
  walls.geometry.dispose();
  walls.material.dispose();
});

test('front steps, stair approach, garden door and balcony are open, fixed glass is solid',()=>{
  const full=homeLayout(),inside=homeLayout({},true,true,false);
  for(const lintel of houseLintels) {
    assert.ok(full.camera.includes(lintel));
    assert.ok(!inside.camera.includes(lintel));
  }
  for(const [x,y,z] of [[0,.1,FRONT+.09],[WEST,.1,2.4],[1,3,3.91],[-2,.1,3.71]]) {
    assert.equal(blocked(full.boxes,x,y,z),false);
  }
  for(const point of [[2.55,.1,4.09],[WEST,.1,0],[3,3,3.91],[0,6,4.09]]) {
    assert.ok(blocked(full.boxes,...point));
    assert.ok(!blocked(inside.boxes,...point));
  }
  const wall=[solid(.35,0,.14,3,3)];
  near(clearance(wall,0,1.45,0,0,0,4.25),4.25);
  assert.ok(clearance(wall,0,1.45,0,Math.PI,0,4.25)<.12);
});

test('ambient shade follows a tilted element without filling its entire bounding box',()=>{
  const field=buildOccupancy([[0,1,0,4,.56,.3,'#fff',Math.PI/4]]);
  const tex=field.structureField.value,{data,width,height}=tex.image;
  const sample=(x,y,z)=>{
    const p=new Vector3(x,y,z).sub(field.structureStart.value).divideScalar(field.structurePitch.value).floor();
    return data[p.x+width*(p.y+p.z*height)];
  };
  assert.equal(sample(1,1,-1),255);
  assert.equal(sample(1,1,1),0);
  assert.ok(tex.generateMipmaps);
  tex.dispose();
  for(const shop of Object.values(shopfronts)) {
    const texture=buildOccupancy(batch(shop.build)).structureField.value;
    const {data,width,height,depth}=texture.image;
    assert.ok(data.some(value=>value>100));
    assert.ok(width<=144 && height<=112 && depth<=144);
    assert.equal(data.length,width*height*depth);
    texture.dispose();
  }
});

test('light strips stay attached to entrances across the globe and at night',()=>{
  for(const id of ['home','cafe','office','gym','marina','beach']) {
    const zone=buildingLights(id),u=zone.uniforms;
    assert.equal(zone.count,8+(id==='home'?cabinetLights.length:id==='beach'?1:0));
    assert.equal(u.diffuser.value.length,zone.count);
    assert.equal(u.spread.value.length,zone.count);
    for(const lamp of u.diffuser.value) assert.ok(lamp.w>0 && lamp.toArray().every(Number.isFinite));
    for(const street of [false,true]) {
      const parent=buildingLots(street)[id]?.matrix ?? new Matrix4().makeRotationY(.43).setPosition(19,1,81);
      zone.update(parent,true,false);
      assert.equal(u.roomLightsOn.value,1);
      assert.equal(u.roomClosed.value,1);
      if(shopfronts[id]) {
        const {yaw,position}=shopfronts[id];
        const world=new Matrix4().makeRotationY(yaw).setPosition(...position).premultiply(parent);
        const lamp=new Vector3().copy(u.diffuser.value[0]);
        near(lamp.clone().applyMatrix4(world).applyMatrix4(u.worldToBuilding.value).distanceTo(lamp),0);
      }
      zone.update(parent,false,true);
      assert.equal(u.roomLightsOn.value,0);
      assert.equal(u.roomClosed.value,0);
    }
  }
});

test('architectural shaders keep Three lighting and the material coordinates for every finish',()=>{
  const zone=buildingLights('cafe');
  const field=buildOccupancy([[0,0,0,1,1,1]]);
  for(const kind of ['architecture',...roomFinishes]) {
    const shader={...ShaderLib.standard,uniforms:{}};
    if(kind==='architecture') architecturalFinish(shader,field);
    else finishRoomSurface(shader,kind);
    installBuildingLights(shader,zone);
    assert.match(shader.vertexShader,/buildingPoint=\(worldToBuilding/);
    assert.match(shader.fragmentShader,/irradiance\+=incidents/);
    assert.match(shader.fragmentShader,/#include <lights_fragment_end>/);
    assert.doesNotMatch(shader.fragmentShader,/undefined|NaN/);
    assert.equal(shader.uniforms.roomBounds,zone.uniforms.roomBounds);
    if(kind==='architecture') assert.match(shader.fragmentShader,/textureLod\(structureField/);
    else assert.match(shader.fragmentShader,/normal=finishNormal/);
  }
  field.structureField.value.dispose();
});

test('the camera frames the whole storefront on different screens and local horizons',()=>{
  for(const [id,{yaw,position}] of Object.entries(shopfronts)) {
    const lot=buildingLots(true)[id];
    const basis=new Matrix4().makeRotationY(yaw).setPosition(...position).premultiply(lot.matrix);
    const [w,h,d]=places[id].size;
    for(const [width,height] of [[320,665],[375,812],[844,390],[870,985],[1440,900]]) {
      const {eye,target,up,fov,offset}=facadeView(id,width,height);
      const camera=new PerspectiveCamera(fov,width/height,.05,300);
      camera.position.copy(eye);
      camera.up.copy(up);
      camera.setViewOffset(width,height,0,offset,width,height);
      camera.lookAt(target);
      camera.updateMatrixWorld();
      const top=id==='gym'?4.82:h+.58;
      for(const x of [-w/2,w/2]) for(const y of [0,top]) for(const z of [-d,.55]) {
        const p=new Vector3(x,y,z).applyMatrix4(basis).project(camera);
        assert.ok(Math.abs(p.x)<.97 && Math.abs(p.y)<.95 && Math.abs(p.z)<1,id+' at '+width+' × '+height);
      }
    }
  }
});

test('the skylight admits daylight and each inclined solar panel has a mounting frame',()=>{
  const boxes=batch(shopfronts.cafe.build);
  for(const x of [-2.86,-.34,1.87]) {
    const opaque=boxes.filter(([bx,by,bz,w,h,d])=>by>3.482 && Math.abs(x-bx)<w/2 && Math.abs(-4.05-bz)<d/2);
    assert.deepEqual(opaque,[]);
  }
  const frames=batch(shopfronts.office.build);
  assert.equal(solarModules.length,10);
  for(const [x,y,z,w,h,d,,,pitch] of solarModules) {
    const base=frames.find(([bx,by,bz,bw,bh,bd,,,angle])=>bx===x && Math.abs(z-bz)<.01 &&
      bw>w && bd>d && pitch===angle && by<y);
    assert.ok(base);
    const thickness=(y-base[1])*Math.cos(pitch)+(z-base[2])*Math.sin(pitch);
    near(thickness,(h+base[4])/2,.003);
    assert.ok(y-h/2+Math.sin(pitch)*d/2>3.64);
  }
});

test('physical shop and waterfront lettering has face, depth and bevel at the intended size',()=>{
  for(const name of ['Chapter 19','Studio','GYM','MARINA','BOATHOUSE']) {
    const g=castLetters(name,2.44,.357,.03,.11);
    const size=g.boundingBox.getSize(new Vector3());
    near(size.x,2.44);
    near(size.y,.357);
    near(g.boundingBox.min.z,0);
    assert.ok(size.z>.018 && size.z<.098);
    assert.equal(g.attributes.position.count,g.attributes.color.count);
    g.dispose();
  }
  const awning=bakeryCanopies();
  awning.computeBoundingBox();
  assert.ok(awning.boundingBox.min.y>2.32 && awning.boundingBox.max.z>1.1);
  assert.ok(awning.attributes.position.array.every((v,i)=>i%3!==0 || Math.abs(v)>1.1));
  awning.dispose();
});

test('pavement seating has one geometry with rounded slats, hardware and four grounded footplates',()=>{
  const g=benchGeometry();
  assert.ok(g.attributes.position.count/3<5000);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
  assert.equal(g.attributes.color.count,g.attributes.position.count);
  assert.ok(g.boundingBox.min.y<=0 && g.boundingBox.max.y<.98);
  assert.ok(g.boundingBox.max.x<.98 && g.boundingBox.min.x>-.98);
  const feet=new Set();
  for(let i=0;i<g.attributes.position.count;i++) {
    const p=new Vector3().fromBufferAttribute(g.attributes.position,i);
    if(p.y<.004) feet.add(Math.sign(p.x)+','+Math.sign(p.z));
  }
  assert.equal(feet.size,4);
  g.dispose();
});

test('five clear boathouse windows look through siding and door leaves, hardware stays out of the slip',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide}),unit=new BoxGeometry();
  const pieces=batch(harborJoinery).map(([x,y,z,w,h,d,,yaw=0,pitch=0,roll=0])=>{
    const mesh=new Mesh(unit,material);
    mesh.scale.set(w,h,d);
    mesh.rotation.set(pitch,yaw,roll,'YXZ');
    mesh.position.set(x,y,z);
    mesh.updateMatrixWorld();
    return mesh;
  });
  assert.equal(harborGlass.length,5);
  for(const [x,y,z,,,,,yaw] of harborGlass) {
    const normal=new Vector3(Math.sin(yaw),0,Math.cos(yaw));
    for(const s of [-1,1]) {
      const p=new Vector3(x+s*.37*Math.cos(yaw),y+.211,z-s*.37*Math.sin(yaw));
      const ray=new Raycaster(p.addScaledVector(normal,.56),normal.negate(),0,1.12);
      assert.equal(ray.intersectObjects(pieces).length,0);
      normal.negate();
    }
  }
  material.dispose();
  unit.dispose();
  const g=dockHardware(),pos=g.attributes.position;
  assert.ok((g.index?.count ?? pos.count)/3<15000);
  for(let i=0;i<pos.count;i++) if(pos.getY(i)<2.12)
    assert.ok(Math.abs(pos.getX(i)-center)>1.28);
  g.dispose();
});

test('island contact shade is confined to the sand, and the camera clears the leaning palm',()=>{
  const map=sandContacts(384);
  const {width,data}=map.image;
  const at=(x,z)=>{
    const [u,v]=beachUV(x,z);
    return data[Math.floor(v*width)*width+Math.floor(u*width)];
  };
  for(const [x,z] of [cabana,...palms,...pathLights]) assert.ok(at(x,z)<165);
  assert.equal(data[0],255);
  assert.equal(at(15,15),255);
  map.dispose();
  const view=waterfrontView({distance:island.x-9.6,z:island.z-5.08,pitch:.17,boom:5.19,
    yaw:Math.PI/2,elevation:.38,boat:createBoat()});
  assert.ok(view.back>1.5 && view.back<4.5);
});

test('the drain is recessed through the worktop, the tap clears the rim and the stones clear the porch',()=>{
  const {sink,countertop}=KITCHEN.kitchen;
  const top=countertop.positionY+countertop.height/2, floor=top-sink.basin.height;
  const mat=new MeshBasicMaterial();
  const stone=new Mesh(stoneCounter(),mat),bowl=new Mesh(steelBasin(),mat),tap=new Mesh(plumbing(),mat);
  const cast=(x,z,mesh)=>{
    const ray=new Raycaster(new Vector3(sink.positionX+x,2,sink.positionZ+z),new Vector3(0,-1,0));
    return ray.intersectObject(mesh)[0]?.point.y;
  };
  for(const x of [-.18,.18]) for(const z of [-.1,.1]) {
    assert.equal(cast(x,z,stone),undefined);
    near(cast(x,z,bowl),floor,.021);
  }
  near(cast(.306,0,stone),top);
  near(cast(0,0,tap),floor,.01);
  assert.ok(cast(0,-.139,tap)>top+.27);
  for(const mesh of [stone,bowl,tap]) mesh.geometry.dispose();
  mat.dispose();
  assert.ok(steppingStones[0][1]-.25>FRONT+.647);
  for(let i=1;i<steppingStones.length;i++) assert.ok(steppingStones[i][1]-steppingStones[i-1][1]>.5);
});

test('the townhouse front steps stay above the dock in landscape and portrait',()=>{
  const dir=new Vector3(-.38,.31,1).normalize(),center=new Vector3(.2,3.65,.4);
  for(const [w,h,margin] of [[320,665,193],[375,812,193],[568,320,145],[844,390,148],
    [812,571,171],[1280,720,119],[870,985,171],[1440,900,119]]) {
    const camera=new PerspectiveCamera(50,w/h,.035,240);
    const {distance,offset}=homeOverview(w,h);
    camera.position.copy(center).addScaledVector(dir,distance);
    camera.setViewOffset(w,h,0,offset,w,h);
    camera.lookAt(center);
    camera.updateMatrixWorld();
    for(const x of [WEST-.27,EAST+.24]) for(const y of [-.25,9.46]) for(const z of [BACK-.25,FRONT+.49]) {
      const p=new Vector3(x,y,z).applyMatrix4(buildingLots(true).home.matrix).project(camera);
      const screenY=(1-p.y)*h/2;
      assert.ok(Math.abs(p.x)<.979 && screenY>15 && screenY<h-margin,w+' × '+h+' at '+p.toArray());
    }
  }
});

test('the bay trees sit on the café terrace and leave walking space beside each chair',()=>{
  const trees=bayTrees(cafePots);
  trees.computeBoundingBox();
  const {min,max}=trees.boundingBox;
  near(min.y,.017);
  assert.ok(min.x>-6.5 && max.x<6.5 && min.z>0 && max.z<2.23);
  assert.ok(max.y>1.68 && max.y<2);
  for(const [x,z] of cafePots) {
    assert.equal(shopFloor(shops.cafe,x,z),null);
    for (let v=.45;v<2.15;v+=.05)
      near(shopFloor(shops.cafe,Math.sign(x)*5.39,v),.015);
  }
  trees.dispose();
});

test('grass contact shade fades away from each storefront and follows the wrap',()=>{
  const p=new Vector3();
  for(const street of [true,false]) for(const id of ['cafe','office','gym']) {
    const lot=buildingLots(street)[id];
    const {size:[width,,depth],door:[,front]}=places[id];
    const z=front+Math.sign(front-midZ)*depth/2;
    // The landscape spans one lap each way from the street origin.
    for(const turn of street?[0,-Math.sign(lot.streetCenter)]:[0]) {
      const edge=lot.streetCenter+lapLength*turn+width/2;
      const contact=d=>fitFootings(p.copy(lot.origin),edge+d,z,street);
      assert.ok(contact(0)<contact(.42) && contact(.42)<contact(.77));
      near(contact(1),1);
    }
  }
});

test('the beach kitchen and suite have hollow basins, fitted taps and a rim around the fruit bowl',()=>{
  const {sink}=beachKitchen,mat=new MeshBasicMaterial();
  const meshes=[stoneCounter(beachKitchen),steelBasin(beachKitchen),plumbing(beachKitchen),
    galleyPottery(),washBasin()].map(g=>new Mesh(g,mat));
  const [counter,basin,metal,dishes,wash]=meshes;
  const down=(mesh,x,z)=>new Raycaster(new Vector3(x,3,z),new Vector3(0,-1,0)).intersectObject(mesh)[0]?.point.y;
  near(down(counter,0,0),tops.galley);
  assert.equal(down(counter,sink.positionX,sink.positionZ),undefined);
  near(down(basin,sink.positionX,sink.positionZ),tops.galley-sink.basin.height,.01);
  near(down(metal,sink.positionX,sink.positionZ),tops.galley-sink.basin.height,.01);
  const faucet=down(metal,sink.positionX,0);
  assert.ok(faucet>tops.galley+.31 && faucet<1.522);
  near(down(dishes,-1.639+.196,4.278),tops.bar+.125,.002);
  assert.ok(down(dishes,-1.639,4.278)>tops.bar+.162);
  assert.ok(down(wash,-1.02+.225,4.78)-down(wash,-1.02,4.78)>.125);
  for(const mesh of meshes) {
    assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
    mesh.geometry.dispose();
  }
  mat.dispose();
});
