import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Closed panels with a common perimeter. Bias the samples toward the seam,
// where both layers gather. Keep the crease in object space as the cushion
// is squeezed, tilted or scaled into a bench pad.
export function pillowGeometry(n=30) {
  const points=[], colours=[], faces=[], loop=[];
  const parameter=i=>Math.sin((i/n-.5)*Math.PI);
  const index=(face,i,j)=>face*(n+1)**2+j*(n+1)+i;
  for(let face=0;face<2;face++) {
    const sign=face?1:-1;
    for(let j=0;j<=n;j++) for(let i=0;i<=n;i++) {
      const u=parameter(i),v=parameter(j);
      const border=(1-u*u)*(1-v*v);
      const pinch=Math.pow(Math.abs(u*v),5);
      const a=u*(.462+.041*v*v-.035*pinch);
      const b=v*(.46+.044*u*u-.029*pinch)-.009*Math.sin(7*u+v);
      const crease=1-.098*Math.cos(24*v+6*u)*u**8-.075*Math.cos(29*u-v*4)*v**8;
      const c=sign*.504*Math.pow(border,.433)*crease+.047*Math.sin(3*u+v)*v*v;
      points.push(a,b,c);
      const tone=.66+.34*Math.min(1,border*18)-.08*Math.max(0,-v);
      colours.push(tone,tone,tone);
      if(i && j) {
        const k=index(face,i,j),p=k-n-1;
        if(face) faces.push(p-1,p,k,k,k-1,p-1);
        else faces.push(p-1,k,p,k,p-1,k-1);
      }
    }
  }
  const shell=new BufferGeometry();
  shell.setAttribute('position',new Float32BufferAttribute(points,3));
  shell.setAttribute('color',new Float32BufferAttribute(colours,3));
  shell.setIndex(faces);
  shell.computeVertexNormals();
  for(const sample of [k=>[k,0],k=>[n,k],k=>[n-k,n],k=>[0,n-k]]) {
    for(let k=0;k<n;k+=2) loop.push(new Vector3().fromArray(points,3*index(0,...sample(k))));
  }
  const piping=new TubeGeometry(new CatmullRomCurve3(loop,true),Math.max(32,Math.round(n*3.2)),.009,6,true);
  piping.deleteAttribute('uv');
  piping.setAttribute('color',new Float32BufferAttribute(new Float32Array(piping.attributes.position.count*3).fill(.73),3));
  const result=mergeGeometries([shell,piping]);
  shell.dispose();
  piping.dispose();
  return result;
}

// Pleated paper, with a warm core and a shadow just inside each rolled rim.
export function shadeGeometry() {
  const points=[],colours=[],faces=[],tone=new Color(),segments=96;
  const profile=[[0,-.485,.98],[.94,-.485,.86],[.976,-.5,.35],[1,-.499,.32],
    [1,-.472,.54],[.992,-.45,.71],[.961,-.34,.87],[.925,-.22,.97],
    [.875,0,1.18],[.816,.276,.89],[.766,.446,.68],[.77,.472,.46],
    [.771,.499,.33],[.754,.499,.31],[.74,.459,.74],[0,.459,.92]];
  for(let j=0;j<profile.length;j++) {
    const [r,y,value]=profile[j];
    for(let i=0;i<segments;i++) {
      const t=2*Math.PI*i/segments;
      const fold=i%2 && j>4 && j<11?.017:0;
      points.push((r+fold)*Math.sin(t),y,(r+fold)*Math.cos(t));
      tone.setScalar(value*(.963+.027*Math.sin(13*t)+.014*Math.sin(51*t)));
      tone.toArray(colours,colours.length);
      if(!j) continue;
      const p=j*segments+i,q=j*segments+(i+1)%segments;
      faces.push(p-segments,q-segments,p,p,q-segments,q);
    }
  }
  const result=new BufferGeometry();
  result.setAttribute('position',new Float32BufferAttribute(points,3));
  result.setAttribute('color',new Float32BufferAttribute(colours,3));
  result.setIndex(faces);
  result.computeVertexNormals();
  return result;
}


function cloth(points,colors,indices) {
  const mesh=new BufferGeometry();
  mesh.setAttribute('position',new Float32BufferAttribute(points,3));
  mesh.setAttribute('color',new Float32BufferAttribute(colors,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

// Fit the folded blanket around the rounded foot of the imported bed.
// The hanging end has more slack than the part resting on the mattress.
export function runnerGeometry() {
  const points=[],colors=[],indices=[],tone=new Color();
  const teal='#4b8680', flax='#ede1c7', pine='#244f51', brass='#bc8961';
  const rows=[
    [-.748,.786,0],[-.733,.793,0],[-.738,.804,0],[-.759,.81,0],[-.785,.801,0],
    [-.809,.796,0],[-.832,.799,0],[-.868,.804,0],[-.925,.79,0],[-.989,.781,0],
    [-1.037,.768,.05],[-1.081,.751,.13],[-1.121,.707,.34],[-1.143,.64,.6],[-1.151,.599,.7],
    [-1.155,.571,.73],[-1.158,.556,.78],[-1.159,.543,.8],[-1.159,.526,.82],
    [-1.16,.515,.84],[-1.161,.482,.88],[-1.16,.467,.9],[-1.162,.452,.94],
    [-1.163,.436,.96],[-1.164,.418,1],[-1.151,.415,1],
  ];
  const n=112;
  function sample(u,j) {
    const [z,y,hang]=rows[j];
    const fold=.017*Math.sin(15*u+hang)+.011*Math.sin(31*u+1.4*hang)
      +.006*Math.cos(63*u+.6*hang)+.015*Math.cos(8*u-.2);
    const edge=u**8;
    return [.887*u+.021*hang*Math.sin(4*u),
      y-.078*edge+(.005+.021*hang)*Math.sin(6*u+2)+.018*hang*u+fold*.19*(1-hang),
      z+.027*u*(1-hang)+.013*Math.cos(7*u)*(1-hang)+fold*hang];
  }
  for(let j=0;j<rows.length;j++) for(let i=0;i<=n;i++) {
    const u=i/n*2-1;
    points.push(...sample(u,j));
    const stripe=[2,5,6,15,16,19,20,23,24].includes(j)?flax:
      j===17 || j===22 ? brass:j===4 || j===14 || j===21?pine:teal;
    tone.set(i===1 || i===n-1 ? pine:stripe)
      .multiplyScalar(.84+.075*Math.sin(i*1.97)+.097*Math.cos(u*15+j*.063));
    tone.toArray(colors,colors.length);
    if(i && j) {
      const k=j*(n+1)+i;
      indices.push(k-n-2,k-n-1,k,k,k-1,k-n-2);
    }
  }
  for(let i=0;i<92;i++) {
    const u=i/46-.989;
    const [x,y,z]=sample(u,24);
    const k=points.length/3;
    const s=.061+.013*Math.sin(i*57),sway=.009*Math.sin(i*7);
    for(let j=0;j<4;j++) {
      const t=j/3,w=j===1?.0035:j===2?.008:.006;
      const a=x+t*sway,b=y-t*s,c=z-.009-.007*Math.sin(t*2.7);
      points.push(a-w,b,c,a+w,b,c+.001);
      tone.set(j===1?pine:flax).multiplyScalar(.82+.15*Math.sin(i*3));
      tone.toArray(colors,colors.length);
      tone.toArray(colors,colors.length);
      if(j) {
        const a=k+j*2;
        indices.push(a-2,a-1,a,a,a-1,a+1);
      }
    }
  }
  return cloth(points,colors,indices);
}

export function curtainGeometry() {
  const points=[],colors=[],indices=[],n=94;
  for(let j=0;j<=20;j++) for(let i=0;i<=n;i++) {
    const t=j/20, u=i/n, phase=u*51+.43*Math.sin(9*u+3*t)*(1-t);
    const pleat=Math.cos(phase)+.12*Math.cos(phase*3);
    const slack=1-t;
    points.push(.088*pleat+.024*Math.sin(7*u+2*slack)*slack,.995*t+.002*Math.sin(phase),
      (u-.5)*(.476+.106*slack)+.013*Math.sin(phase*2));
    const light=(.804-.173*pleat)*(j===1 || j===19?.77:1);
    colors.push(light,light,light);
    if(i && j) {
      const k=j*(n+1)+i;
      indices.push(k-n-2,k-n-1,k,k,k-1,k-n-2);
    }
  }
  return cloth(points,colors,indices);
}
