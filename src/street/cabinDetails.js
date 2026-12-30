import { Color, Vector3 } from 'three';
import { pillowGeometry } from './textiles.js';

const {sin,cos,PI}=Math;
export const leather=1, linen=2, foliage=3, enamel=4;

// Rounded cushion edge, a recessed welt and a shallow crown. Draw each
// backrest flute with the same profile turned toward the central aisle.
export function seatCushion(x,z,back,quad) {
  const s=Math.sign(x);
  const edge=back?.031:.057,halfX=back?.328:.493,halfZ=back?.0735:.321;
  const profile=back ? [[0,.012,.5],[.018,0,.92],[.037,.003,1],[.046,.019,1.19],[.05,.035,1.2]] :
    [[.286,.035,.3],[.306,.008,.51],[.344,0,.75],[.473,0,.89],[.489,.006,.87],
      [.492,.005,.39],[.497,0,1.53],[.503,.005,1.21],[.517,.022,1.1],[.526,.045,1.21]];
  const base=new Color(back?'#1b5356':'#296668');
  const local=(a,h,b)=>back?[x+s*(.381-h),.841+a,z+b]:[x+a,h,z+b];
  let last;
  for(const [height,inset,tint] of profile) {
    const contour=[];
    for(let i=0;i<4;i++) for(let j=0;j<=3;j++) {
      const axis=(i+.5)*PI/2,angle=(i+j/3)*PI/2;
      const a=Math.sign(cos(axis))*(halfX-edge)+(edge-inset)*cos(angle);
      const b=Math.sign(sin(axis))*(halfZ-edge)+(edge-inset)*sin(angle);
      const key=back?.88+.24*a+.12*sin(angle):.87-.19*a*s+.095*cos(angle);
      contour.push([local(a,height,b),base.clone().multiplyScalar(tint*key)]);
    }
    if(last) for(let i=0;i<contour.length;i++) {
      const j=(i+1)%contour.length;
      quad(last[i][0],last[j][0],contour[j][0],contour[i][0],last[i][1],last[j][1],contour[j][1],contour[i][1]);
    }
    last=contour;
  }
  const center=local(0,back?.057:.538,0),crown=base.clone().multiplyScalar(1.18);
  for(let i=0;i<last.length;i+=2) {
    const [a,b,c]=[last[i],last[i+1],last[(i+2)%last.length]];
    quad(a[0],b[0],c[0],center,a[1],b[1],c[1],crown);
  }
}

// Narrow stems widen into ribbed leaves. Changing the twist along each
// midrib exposes both sides, including the silver underside at the tip.
export function cabinPlant(x,y,z,seed,count,height,reach,quad) {
  const green=new Color(),edge=new Color(),rib=new Color();
  const shades=['#437044','#427153','#598254','#3c725f','#6d884e'];
  for(let i=0;i<count;i++) {
    const k=i/(count-1),a=i*2.39996+seed,dx=sin(a),dz=cos(a);
    const curl=.5+.5*cos(4.1*i+seed);
    const length=reach*(1-.74*k)*(.78+.22*curl);
    const rise=height*(.53+.41*k+.06*sin(12.65*i+seed));
    const blade=length*.046+.035;
    const petiole=.22+.16*curl;
    green.set(shades[(i+Math.floor(seed*7))%shades.length]);
    edge.copy(green).multiplyScalar(.38+.14*k);
    rib.copy(green).lerp(new Color('#95a868'),.34);
    let last;
    const rows=height>1?6:9;
    for(let j=-1;j<=rows;j++) {
      const u=Math.max(0,j/rows),t=j<0?0:petiole+(1-petiole)*u;
      const r=.023+length*(.38*t+.62*t*t);
      const lift=rise*(1-(1-t)**1.44)-length*(.55+.27*curl)*t**4;
      const width=j<=0?.0035:.0004+blade*Math.pow(sin(PI*u),.76)*(1.39-.73*u);
      const twist=.26*sin(8*a+5*t)+.63*(2*curl-1)*t;
      const lateral=t*t*.054*sin(3*a+4*t);
      const row=[];
      for(const s of [-1,-.049,.049,1]) {
        const q=s*width;
        const offset=lateral+q*cos(twist);
        const depth=lift+q*sin(twist)-Math.abs(q)*(.45+.28*cos(t*8+a))-.08*width*s*sin(12*t);
        const p=[x+dx*r+dz*offset,y+depth,z+dz*r-dx*offset];
        const tone=(Math.abs(s)> .5 ? edge:rib).clone().multiplyScalar(
          (.42+.76*t+.18*k)*(1+.23*s*sin(4*a+.7))*(1-.18*u**3));
        row.push([p,tone]);
      }
      if(last) for(let m=0;m<3;m++) {
        const [a,b,c,d]=[last[m],last[m+1],row[m+1],row[m]];
        quad(a[0],b[0],c[0],d[0],a[1],b[1],c[1],d[1]);
      }
      last=row;
    }
  }
}

// Fit small piped cushions along the arc of each banquette. Bake the
// contact shadow and warm lamp spill into the shared cabin vertex buffer.
export function deckPillows(positions,colours,indices,materials) {
  const shell=pillowGeometry(12);
  const {position,normal,color}=shell.attributes;
  const pt=new Vector3(),tint=new Color(),up=new Vector3(0,1,0);
  for(let i=0;i<4;i++) for(const side of [-1,1]) {
    const offset=positions.length/3;
    const angle=i*PI/2+PI/4+side*.364;
    const hue=new Color(side>0?'#2b686a':'#b45534');
    const lean=.38+.055*sin(i*7+side);
    const tilt=side*(.07+.12*cos(i+.8));
    for(let j=0;j<position.count;j++) {
      pt.fromBufferAttribute(position,j);
      const h=pt.y;
      pt.set(pt.x*.472,pt.y*.405,pt.z*.187);
      pt.applyAxisAngle(axisZ,tilt).applyAxisAngle(axisX,lean);
      pt.set(pt.x,pt.y+.551,pt.z+2.998).applyAxisAngle(up,-angle);
      pt.toArray(positions,positions.length);
      const light=.84+.49*h-.22*normal.getZ(j)+.31*normal.getY(j);
      tint.copy(hue).multiplyScalar(color.getX(j)*light).toArray(colours,colours.length);
      materials.push(linen);
    }
    for(const index of shell.index.array) indices.push(offset+index);
  }
  shell.dispose();
}
const axisX=new Vector3(1,0,0),axisZ=new Vector3(0,0,1);
