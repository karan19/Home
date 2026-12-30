import { MathUtils, SphereGeometry } from 'three';

const cols=384, rows=192;
export const elevationBytes=cols*rows*2;
const lunarRadiusMetres=1737400;

export function lunarGeometry(radius,buffer) {
  const geometry=new SphereGeometry(radius,cols,rows,-Math.PI/2);
  const {position,normal}=geometry.attributes;
  if (buffer && buffer.byteLength!==elevationBytes) throw new Error('Unexpected LOLA height grid');
  const field=buffer ? new DataView(buffer) : null;
  const elevation=(i,j)=>field ? field.getInt16(2*(j*cols+(i+cols)%cols),true)*.5 : 0;
  // Samples lie at pixel centres. Average adjacent cells at each vertex,
  // wrap longitude, and close each pole with one shared elevation.
  const scale=radius/lunarRadiusMetres*2.6;
  for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
    const k=i+(cols+1)*j;
    const metres=j===0 || j===rows ? 0 :
      .25*(elevation(i-1,j-1)+elevation(i,j-1)+elevation(i-1,j)+elevation(i,j));
    const r=radius+scale*metres;
    const x=r*normal.getX(k), y=r*normal.getY(k), z=r*normal.getZ(k);
    // The apron and the walker's support triangles share exactly this mesh.
    const level=z>0 ? 1-MathUtils.smoothstep(Math.hypot(x,y),8.2,12.7) : 0;
    position.setXYZ(k,x,y,z+(radius-z)*level);
  }
  geometry.computeBoundingSphere();
  return {geometry};
}
