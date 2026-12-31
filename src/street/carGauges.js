import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';

const sweep=1.48*Math.PI;
function dial(c,x,y,radius,max,value,step,label,accent) {
  c.save();
  c.translate(x,y);
  c.fillStyle='#0a0f14';
  c.strokeStyle='#a9b1bc';
  c.lineWidth=2;
  c.beginPath();
  c.arc(0,0,radius,0,Math.PI*2);
  c.fill();
  c.stroke();
  const angle=v=>sweep*(v/max-.5);
  c.lineWidth=1.7;
  c.textAlign='center';
  c.font='bold 10px system-ui';
  for(let i=0;i<=max*4/step;i++) {
    const t=angle(i*step/4);
    const large=i%4===0;
    const x=Math.sin(t),y=-Math.cos(t);
    c.fillStyle=c.strokeStyle=i>max*3.45/step?'#ff553b':'#f2f2eb';
    c.beginPath();
    c.moveTo(x*(radius-4),y*(radius-4));
    c.lineTo(x*(radius-(large?12:7)),y*(radius-(large?12:7)));
    c.stroke();
    if(large) c.fillText(String(i*step/4),x*(radius-20),y*(radius-20)+3);
  }
  c.fillStyle='#c8dbe3';
  c.font='9px system-ui';
  c.fillText(label,0,radius*.57);
  c.rotate(angle(Math.min(max,value)));
  c.fillStyle=accent;
  c.beginPath();
  c.moveTo(0,8-radius);
  c.lineTo(3.7,10);
  c.lineTo(-3.7,10);
  c.fill();
  c.fillStyle='#a7adb1';
  c.beginPath();
  c.arc(0,0,4,0,Math.PI*2);
  c.fill();
  c.restore();
}

// A small emissive instrument cluster fitted behind the rim. Refresh only
// while the driver can see it, at the resolution of the dashboard needles.
export function carGauges(car,body,owned) {
  if(typeof document==='undefined') return;
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=176;
  const c=canvas.getContext('2d'),mc=car.model==='mclaren';
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  const material=new MeshBasicMaterial({map:texture,toneMapped:false,alphaTest:.5});
  const width=mc?.35:.389;
  const geometry=new PlaneGeometry(width,width*canvas.height/canvas.width);
  const panel=new Mesh(geometry,material);
  panel.rotation.set(.22,Math.PI,0,'XYZ');
  panel.position.set(car.spec.wheel[0],mc?.754:.808,mc?.576:.304);
  body.add(panel);
  owned.push(geometry,material,texture);
  let lastRPM,lastSpeed,lastGear,lastGas,lastMetric;
  return d=>{
    const speed=Math.round(Math.abs(d.speed)*(d.metric?3.6:2.236936)),rpm=Math.round(d.rpm/50)*50;
    const gas=Math.round(d.gas*50)*2;
    const gear=d.gear<0?'R':!speed?'N':d.gear;
    if(lastRPM===rpm && lastSpeed===speed && lastGear===gear && lastGas===gas && lastMetric===d.metric) return;
    lastGas=gas;
    lastMetric=d.metric;
    lastRPM=rpm;
    lastSpeed=speed;
    lastGear=gear;
    c.clearRect(0,0,512,176);
    const accent=mc?'#ff8d32':'#ff432e';
    dial(c,123,96,64,d.metric?240:160,speed,d.metric?30:20,d.metric?'km/h':'MPH',accent);
    dial(c,389,96,64,100,gas,20,'LOAD %',accent);
    dial(c,256,87,81,8,rpm/1000,1,'×1000',accent);
    c.fillStyle=accent;
    c.font='bold 29px system-ui';
    c.textAlign='center';
    c.fillText(gear,256,121);
    c.fillStyle='#f3f7fb';
    c.font='bold 19px system-ui';
    c.fillText(speed,123,118);
    texture.needsUpdate=true;
  };
}
