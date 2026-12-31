import { MathUtils } from 'three';
import { addresses } from './addresses.js';
import { driveway } from '../config/outsideCoordinates.js';
import { coastAt, midZ } from './planet.js';
import { nearestX } from './piers.js';
import { road } from './plan.js';
import { streetVehicles } from './parkedCars.js';

// The player stays low in the disc to show more of the road ahead. Use the
// same wrapped metres as collision detection, even when looking back.
const stops=[
  ['home','Home',0,12,10],['gym','Gym',25,13,10],
  ['cafe','Café',.6,12,9],['office','Office',26,16,11],
];
export function drawDriveMap(c,run) {
  const d=run.drive, car=d.car;
  const k=MathUtils.lerp(2.57,1.8,Math.abs(d.speed)/car.spec.limit);
  const angle=-Math.PI/2-car.yaw;
  const dx=x=>nearestX(x,car.x)-car.x;
  const rect=(x,z,w,h,color)=>{
    c.fillStyle=color;
    c.fillRect(x-w/2,z-h/2,w,h);
  };
  c.setTransform(2,0,0,2,0,0);
  c.fillStyle='#23483f';
  c.fillRect(0,0,160,160);
  c.save();
  c.translate(80,96);
  c.rotate(angle);
  c.scale(k,k);
  c.translate(0,-car.z);
  for(const s of [-1,1]) {
    c.beginPath();
    c.moveTo(-65,midZ+s*80);
    for(let x=-65;x<=66;x+=2) c.lineTo(x,midZ+s*coastAt(car.x+x,s));
    c.lineTo(66,midZ+s*80);
    c.fillStyle='#1a334a';
    c.fill();
    c.strokeStyle='#658786';
    c.lineWidth=.72;
    c.stroke();
  }
  rect(dx(driveway.x),4,driveway.width,14,'#67847b');
  rect(0,midZ,145,12,'#74867c');
  rect(0,midZ,145,road.far-road.near+.52,'#ede4d0');
  rect(0,midZ,145,road.far-road.near,'#1c2c33');
  for(let i=-11;i<=11;i++) rect(6*i-car.x%6,midZ,3,.22,'#b1bcb7');
  for(const {x,z} of streetVehicles) rect(dx(x),z,5.44,2.27,'#506065');
  for(const [id,,z,w,h] of stops) {
    const x=dx(addresses[id]);
    if(Math.abs(x)>60) continue;
    rect(x,z,w+1.1,h+1.1,'#9da59a');
    rect(x,z,w,h,'#536b64');
    for(let i=-4;i<=4;i++) rect(x,midZ+i*.75,2.45,.25,'#eee9d9');
  }
  for(const other of run.cars) {
    if(other===car) continue;
    c.save();
    c.translate(dx(other.x),other.z);
    c.rotate(other.yaw);
    rect(0,0,other.size.length,other.size.width,'#e1ce9c');
    c.restore();
  }
  c.restore();
  for(const [id,label,z] of stops) {
    const u=dx(addresses[id]),v=z-car.z;
    const x=80+k*(u*Math.cos(angle)-v*Math.sin(angle)),y=96+k*(v*Math.cos(angle)+u*Math.sin(angle));
    if(Math.hypot(x-80,y-80)>62) continue;
    c.font='bold 11px system-ui';
    c.textAlign='center';
    c.lineWidth=3.5;
    c.strokeStyle='#172a2b';
    c.strokeText(label,x,y+4);
    c.fillStyle='#fff9e9';
    c.fillText(label,x,y+4);
  }
  c.lineJoin='round';
  c.beginPath();
  c.moveTo(80,85);
  c.lineTo(88,104);
  c.lineTo(80,100.5);
  c.lineTo(72,104);
  c.closePath();
  c.strokeStyle='#142329';
  c.lineWidth=3.6;
  c.stroke();
  c.fillStyle='#ffac6a';
  c.fill();
  const northX=80+Math.sin(angle)*67,northY=80-Math.cos(angle)*67;
  c.fillStyle='#0e1e29';
  c.beginPath();
  c.arc(northX,northY,8.2,0,Math.PI*2);
  c.fill();
  c.fillStyle='#efebdc';
  c.textAlign='center';
  c.font='bold 10px system-ui';
  c.fillText('N',northX,northY+3.5);
}
