import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MathUtils, RepeatWrapping, SphereGeometry } from 'three';

const width=1024, height=512;
const {clamp,smoothstep}=MathUtils;
const at=(x,y)=>y*width+(x & (width-1));

// Keep the visible maria and ray systems from the LROC photograph. The
// relief is illustrative, with larger bowls centred on prominent markings
// in that image and progressively smaller impacts scattered over the globe.
const basins=[
  [480,379,5.6],[455,228,5.4],[419,231,3.8],[485,109,7.2],
  [277,212,6.8],[544,336,8.6],[654,248,5],[736,363,5.8],
  [791,95,9],[879,316,9.7],[736,332,6.9],[317,271,5.3],
];

export function lunarGeometry(radius) {
  let seed=19;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const relief=new Float32Array(width*height);
  const metres=radius*2*Math.PI/width;
  // Interpolated, periodic height noise breaks up the rims and ridges.
  for (const step of [32,8,2]) {
    const count=width/step;
    const noise=Float32Array.from({length:count*(1+height/step)},()=>random()-.5);
    for (let y=0;y<height;y++) {
      const row=Math.floor(y/step)*count, t=(y%step)/step;
      for (let x=0;x<width;x+=step) {
        const i=row+x/step, j=row+(x/step+1)%count;
        const a=noise[i]*(1-t)+noise[i+count]*t, b=noise[j]*(1-t)+noise[j+count]*t;
        const gain=.08*Math.sqrt(step);
        for (let k=0;k<step;k++) relief[at(x+k,y)]+=(a+(b-a)*k/step)*gain;
      }
    }
  }
  function impact(cx,cy,r) {
    const stretch=Math.max(.18,Math.sin(Math.PI*cy/height));
    const extent=r*1.5, depth=(.8+.4*random())*r*metres;
    const left=Math.floor(cx-extent/stretch), right=cx+extent/stretch;
    for (let y=Math.max(0,Math.floor(cy-extent));y<Math.min(height,cy+extent);y++) {
      for (let x=left;x<right;x++) {
        const i=at(x,y);
        const d=Math.sqrt(((x-cx)*stretch)**2+(y-cy)**2)/r+.18*relief[i];
        if (d>1.5) continue;
        const floor=1-smoothstep(d,.44,.96);
        const peak=r>6 ? .066*(1-smoothstep(d,0,.35)) : 0;
        const rim=d<1 ? smoothstep(d,.78,1) : 1-smoothstep(d,1,1.5);
        relief[i]+=depth*(.058*rim-.135*floor+peak);
      }
    }
  }
  for (const [count,size] of [[54,13],[480,5.9],[5100,2.5]]) {
    for (let i=0;i<count;i++) {
      const cy=height*Math.acos(2*random()-1)/Math.PI;
      impact(width*random(),cy,size*(.49+.65*random()));
    }
  }
  for (const [x,y,r] of basins) impact(x,y,r);

  // One height field for both the silhouette and the filtered normal map.
  // Height rows start at the north pole, opposite Three's texture V.
  const data=new Uint8ClampedArray(width*height*4);
  for (let y=0;y<height;y++) {
    const latitude=Math.sin(y*Math.PI/height);
    const scale=smoothstep(latitude,0,.23);
    const east=scale/(metres*2*Math.max(latitude,.18));
    for (let x=0;x<width;x++) {
      const i=at(x,y), j=i*4;
      const dx=relief[at(x-1,y)]-relief[at(x+1,y)];
      const dy=relief[Math.min(i+width,relief.length-1)]-relief[Math.max(0,i-width)];
      data[j]=128+dx*east*180;
      data[j+1]=128+dy*scale*90/metres;
      data[j+2]=128+relief[i]*scale*115;
      data[j+3]=random()*255;
    }
  }
  const slopes=new DataTexture(new Uint8Array(data.buffer),width,height);
  slopes.wrapS=slopes.wrapT=RepeatWrapping;
  slopes.generateMipmaps=true;
  slopes.minFilter=LinearMipmapLinearFilter;
  slopes.magFilter=LinearFilter;
  slopes.needsUpdate=true;
  const geometry=new SphereGeometry(radius,256,128,-Math.PI/2);
  const {position,normal,uv}=geometry.attributes;
  for (let i=0;i<position.count;i++) {
    const x=Math.round(uv.getX(i)*width), y=Math.round((1-uv.getY(i))*height);
    const h=y===height ? 0 : relief[at(x,y)]*smoothstep(Math.sin(Math.PI*y/height),0,.23);
    const r=radius+clamp(h,-1.6,1.6);
    const px=r*normal.getX(i), py=r*normal.getY(i), pz=r*normal.getZ(i);
    // Include the outer vertices of triangles that cross the six-metre
    // touchdown circle, so all three feet sit on exactly the same plane.
    const level=pz>0 ? 1-smoothstep(Math.hypot(px,py),8.9,11) : 0;
    position.setXYZ(i,px,py,pz+(radius-pz)*level);
  }
  geometry.computeBoundingSphere();
  return {geometry,slopes};
}
