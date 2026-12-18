import { BufferGeometry, Float32BufferAttribute } from 'three';
import { seeded } from './streets.js';

// A single instanced crown. Each spray grows radially from the branch,
// with a fold down its midrib and a darker underside near the stem.
export function crownGeometry(pine) {
  const random = seeded(pine ? 931 : 312);
  const positions=[], colors=[], uv=[], indices=[];
  const count=pine ? 52 : 48;
  for(let i=0;i<count;i++){
    const a=i*2.39996+random()*.46;
    const c=Math.cos(a), s=Math.sin(a), t=i/count;
    const length=pine ? (.12+.24*(1-t))*(.74+.38*random()) : .26+.31*random();
    const lift=pine ? .05+.32*t*t+.12*random() : -.35+1.65*t;
    const leader=pine && i===count-1;
    const reach=leader ? .008 : Math.cos(lift)*length;
    const rise=leader ? .083 : Math.sin(lift)*length;
    const base=pine ? .14+.71*t : .06*t;
    const tone=(.67+.48*random())*(.51+.65*t);
    const start=positions.length/3;
    for(const v of [0,1]) for(const u of [-1,0,1]){
      const side=u*length*(leader ? .42 : .53);
      const y=base+rise*v-Math.abs(u)*length*.19;
      positions.push(c*reach*v-s*side,y,s*reach*v+c*side);
      uv.push(.5+.5*u,v);
      const shade=tone*(v ? 1.24 : .31);
      colors.push(shade,shade,shade);
    }
    for(const j of [start,start+1]) indices.push(j,j+1,j+3,j+1,j+4,j+3);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
