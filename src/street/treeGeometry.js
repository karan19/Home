import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

// Each prototype is one metre high. Share the wood and foliage buffers across
// the street, including when time, weather, or the camera changes.
function surface() {
  return { positions:[], colors:[], uv:[], indices:[] };
}

function geometry({ positions, colors, uv, indices }, colorSize = 3) {
  const result = new BufferGeometry();
  result.setAttribute('position', new Float32BufferAttribute(positions,3));
  result.setAttribute('uv', new Float32BufferAttribute(uv,2));
  result.setAttribute('color', new Float32BufferAttribute(colors,colorSize));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

const radial = (angle, radius, y) => new Vector3(radius*Math.cos(angle),y,radius*Math.sin(angle));

// A continuous taper through the bends, with the bark grain running up the limb.
function branch(wood, path, radii, sides) {
  const axis = path.at(-1).clone().sub(path[0]).normalize();
  const across = new Vector3(0,0,1).cross(axis).normalize();
  const other = axis.clone().cross(across);
  let height = 0;
  path.forEach((center,step) => {
    if (step) height += center.distanceTo(path[step-1]);
    for (let i=0; i<=sides; i++) {
      const angle = 2*Math.PI*i/sides;
      const radius = radii[step] * (step === 0 && sides >= 8 && i%2 === 0 ? 1.38 : 1);
      const point = center.clone().addScaledVector(across,Math.cos(angle)*radius)
        .addScaledVector(other,Math.sin(angle)*radius);
      const n = wood.positions.length/3;
      wood.positions.push(point.x,point.y,point.z);
      wood.uv.push(i/sides,height*5);
      const shade = step ? 1 : .54;
      wood.colors.push(shade,shade,shade);
      if (step && i) {
        const previous = n - sides - 1;
        wood.indices.push(previous-1,previous,n-1,previous,n,n-1);
      }
    }
  });
}

// Fold the two halves of a leafy twig down from its midrib. These sprays
// grow from the actual forks and stay fixed in space as the camera orbits.
function spray(leaves, base, angle, lift, length, tone) {
  const start = leaves.positions.length/3;
  const tip = radial(angle,Math.cos(lift)*length,Math.sin(lift)*length).add(base);
  const side = radial(angle+Math.PI/2,.52*length,0);
  for (const v of [0,1]) {
    const center = v ? tip : base;
    for (const u of [-1,0,1]) {
      leaves.positions.push(center.x+u*side.x,center.y-Math.abs(u)*.16*length,center.z+u*side.z);
      leaves.uv.push(.5+.5*u,v);
      const shade = tone*(v ? 1.35 : .38);
      leaves.colors.push(shade,shade,shade);
    }
  }
  for (const i of [start,start+1]) leaves.indices.push(i,i+1,i+3,i+1,i+4,i+3);
}

export function treeGeometry(kind) {
  const wood = surface(), leaves = surface();
  const pine = kind === 'pine', wide = kind === 'spreading';
  let seed = pine ? 931 : wide ? 312 : 47;
  const random = () => (seed = seed*16807 % 2147483647)/2147483647;

  // Root flare, clear lower trunk, and a leader that drifts as it rises.
  const foot = new Vector3(0,-.012,0);
  const path = [foot,new Vector3(0,.044,0),new Vector3(.009,.2,-.003)];
  const radii = [.043,.027,.023];
  for (let i=0; i<=6; i++) {
    path.push(radial(i*.81,(pine ? .004 : .016)*(1+random()),.35+i*.075));
    radii.push(.021-.003*i);
  }
  if (pine) {
    path.push(new Vector3(0,.96,0));
    radii.push(.001);
    for (let i=0; i<112; i++) {
      const t=i/112, length=(.285-.209*t)*(.81+.28*random());
      const base=new Vector3(0,.19+.753*t,0);
      spray(leaves,base,i*2.4+random()*.32,-.25+.89*t+random()*.36,length,.68+.57*t);
    }
    spray(leaves,path.at(-1),0,Math.PI/2,.06,1.2);
  } else {
    for (let i=0; i<13; i++) {
      const t=i/13, angle=i*2.4+.5*random();
      const origin=path[3+Math.floor(i/2)];
      const reach=(wide ? .215 : .175)*(.81+.32*Math.sin(3.9*t)-.16*t)*(.73+random()*.39);
      const rise=(.13+.076*random())*(1-.63*t*t);
      const elbow=origin.clone().add(radial(angle-.24,reach*.46,rise*.63));
      const tip=origin.clone().add(radial(angle,reach,rise));
      const radius=.012*(1-.68*t);
      branch(wood,[origin,elbow,tip],[radius,radius*.54,.002],5);
      for (const fork of [-1,0,1]) {
        const yaw=angle+fork*(.68+random()*.57);
        const bud = fork ? elbow.clone().add(radial(yaw,reach*.53,.01+.095*random())) : tip;
        if (fork) branch(wood,[elbow,bud],[radius*.51,.0018],4);
        for (let j=0; j<5; j++) {
          const pitch = -.35+.31*j+random()*.5+.19*t;
          const length = (.153+.082*random())*(1-.21*t*t);
          spray(leaves,bud,yaw+2.4*j+random()*.75,pitch,length,(.69+.55*t)*(.76+random()*.5));
        }
      }
    }
  }
  branch(wood,path,radii,10);
  return { wood:geometry(wood), leaves:geometry(leaves) };
}

// A low mound that fades into the lawn. Vertex alpha also lets the pavement
// show through at the edge without a hard circular seam.
export function rootGeometry() {
  const root = surface(), sides = 20;
  const rings = [[.015,.009,1],[.051,.005,.93],[.082,.001,.53],[.16,-.002,0]];
  rings.forEach(([radius,y,alpha],ring) => {
    for (let i=0; i<sides; i++) {
      const r = radius*(1+.12*Math.sin(i*9)+.07*Math.cos(i*4));
      const point = radial(i*2*Math.PI/sides,r,y);
      root.positions.push(point.x,y,point.z);
      root.uv.push(.5+point.x*2,.5+point.z*2);
      root.colors.push(1,.68+.1*ring,.51+.13*ring,alpha);
      if (ring) {
        const a = ring*sides+i, b = ring*sides+(i+1)%sides;
        root.indices.push(a-sides,b-sides,a, a,b-sides,b);
      }
    }
  });
  return geometry(root,4);
}

export function hedgeGeometry() {
  const leaves = surface();
  for (let i=0; i<48; i++) {
    const t=i/48, angle=i*2.4;
    const base=radial(angle,.09,.06+.39*t);
    spray(leaves,base,angle,.09+1.39*t,.4+.16*t+.05*Math.sin(i*8),.47+.51*t);
  }
  return geometry(leaves);
}
