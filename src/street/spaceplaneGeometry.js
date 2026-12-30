import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

const cream='#ebeae2', white='#faf9f0', grey='#c9ced0', cool='#a3acb1', amber='#ee8a22',
  black='#141b25', graphite='#303843', titanium='#697683', trim='#586371', steel='#adb9be';
const sides=[-1,1], tau=2*Math.PI;
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const shift=(a,d)=>a.map((v,i)=>v+d[i]);
const between=([a,b,c,d],u,v)=>mix(mix(a,b,u),mix(d,c,u),v);
function patch(points,left,right,bottom,top) {
  return [[left,bottom],[right,bottom],[right,top],[left,top]].map(([u,v])=>between(points,u,v));
}

// Build the hull, windows and small fittings in material batches. Independent
// vertices preserve the hard chines, chamfers and two-tone thermal tiles.
function batch() {
  const positions=[], colors=[], shade=new Color();
  function tri(a,b,c,tone) {
    positions.push(...a,...b,...c);
    for (let i=0;i<3;i++) {
      const value=Array.isArray(tone) ? tone[i] : tone;
      shade.set(value).toArray(colors,colors.length);
    }
  }
  function quad([a,b,c,d],tone) {
    if (Array.isArray(tone)) {
      tri(a,b,c,tone);
      tri(c,d,a,[tone[2],tone[3],tone[0]]);
    } else {
      tri(a,b,c,tone);
      tri(c,d,a,tone);
    }
  }
  function rod(a,b,r,tone,r2=r,n=10) {
    const axis=new Vector3().subVectors(new Vector3(...b),new Vector3(...a)).normalize();
    const u=new Vector3(...(Math.abs(axis.y)>.95?[1,0,0]:[0,1,0])).cross(axis).normalize();
    const v=new Vector3().crossVectors(axis,u);
    const radial=i=>u.clone().multiplyScalar(Math.cos(i*tau/n)).addScaledVector(v,Math.sin(i*tau/n));
    const p=(center,i,radius)=>shift(center,radial(i).multiplyScalar(radius).toArray());
    for(let i=0;i<n;i++) {
      const l=p(a,i,r), m=p(a,i+1,r), k=p(b,i+1,r2), j=p(b,i,r2);
      quad([l,m,k,j],tone);
      tri(a,m,l,tone);
      tri(b,j,k,tone);
    }
  }
  function shell(first,last,tone) {
    first.forEach((a,j)=>{
      const k=(j+1)%first.length;
      quad([a,first[k],last[k],last[j]],Array.isArray(tone)?tone[j]:tone);
    });
  }
  function finish() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  return {tri,quad,rod,shell,finish};
}

// The gap and beveled edge are actual geometry. No coplanar line decals.
function panel(body,points,color,depth,gap=.019) {
  const lip=patch(points,gap,1-gap,gap,1-gap).map(p=>shift(p,depth));
  body.shell(points,lip,trim);
  body.quad(lip,color);
}

function cabin({body,glass,light}) {
  // Longitudinal stations run from the ceramic nose cap to the aft bulkhead.
  const stations=[
    [5.5,.31,1.75,1.65,1.51],[5.08,.62,1.89,1.68,1.38],[4.1,.93,2.05,1.69,1.20],
    [3.31,1.12,2.135,1.71,1.10],[2.15,1.34,2.19,1.73,.99],[.46,1.50,2.24,1.74,.975],
    [-.53,1.55,2.26,1.74,.97],[-2.34,1.53,2.24,1.74,1.01],[-3.8,1.37,2.2,1.71,1.07],
    [-4.51,1.08,2.08,1.67,1.23],
  ];
  for (const side of sides) {
    const section=([z,w,roof,chine,keel])=>[
      [0,roof,z],[side*w*.68,roof-.045,z],[side*w*.92,chine+.13,z],
      [side*w,chine,z],[side*w*.96,chine-.112,z],[side*w*.69,keel,z],[0,keel,z],
    ];
    const frames=stations.map(section);
    for (let i=1;i<frames.length;i++) {
      const front=frames[i-1], back=frames[i];
      for(let j=0;j<6;j++) {
        const p=[front[j],front[j+1],back[j+1],back[j]];
        if (j===5 && i>1) {
          const tiles=i>4?3:2;
          for(let k=0;k<tiles;k++) {
            const tile=patch(p,0,1,k/tiles,(k+1)/tiles);
            panel(body,tile,(i+k)%3?'#202934':'#29333f',[0,-.012,0],.016);
          }
        } else if (i===1 || j>=3) body.quad(p,j===4?graphite:black);
        else if (j===2) body.quad(p,i===3 || i===4 ? amber : cool);
        else panel(body,p,j ? grey : cream,[side*j*.005,.009,0],.008);
      }
    }
    for(const f of [frames[0],frames.at(-1)]) {
      for(let j=1;j<f.length-1;j++) body.tri(f[0],f[j],f[j+1],graphite);
    }
    // Recessed navigation cameras and attitude jets under the chine.
    for (const z of [4.62,4.8]) {
      const p=[side*(.63+(5.08-z)*.28),1.69,z];
      body.rod(p,shift(p,[.052*side,0,.017]),.069,black,.055);
    }
    light.rod([side*.156,1.63,5.507],[side*.276,1.63,5.507],.024,'#fcf0c4');

    // A wraparound visor with narrow load-bearing pillars and sealed gaskets.
    const lower=[[0,2.089,4.08],[.735,2.102,3.76],[1.047,2.086,3.28],[1.205,2.09,2.02],[1.25,2.115,.74]];
    const upper=[[0,3.071,2.42],[.67,3.013,2.28],[.878,2.879,2.04],[.994,2.863,1.36],[1.01,2.848,.62]];
    const mirror=([x,y,z])=>[side*x,y,z];
    for(let i=1;i<lower.length;i++) {
      const p=[lower[i-1],lower[i],upper[i],upper[i-1]].map(mirror);
      const inset=patch(p,i===1?.03:.045,.955,.06,.94);
      body.shell(p,inset,black);
      const pane=patch(inset,.016,.984,.018,.982).map(v=>shift(v,[-side*.009,-.01,-.007]));
      body.shell(inset,pane,titanium);
      glass.quad(pane,['#101e30','#0e253e','#377696','#6d9eb0']);
      const [a,b,c,d]=p;
      body.quad([a,b,shift(b,[0,-.33,0]),shift(a,[0,-.33,0])],graphite);
      body.rod(a,b,.031,black);
      body.rod(d,c,.039,grey);
      body.rod(b,c,i===2?.046:.031,i===2?grey:graphite);
    }
    // The overhead cockpit skin and the narrowing crew cabin.
    const crown=[[0,3.117,2.04],[0,3.139,1.36],[0,3.103,.62]];
    const lip=upper.slice(2).map(([x,y,z])=>[x*.77,y+.195,z]);
    body.tri(...[upper[0],upper[1],upper[2]].map(mirror),cream);
    body.tri(...[upper[0],upper[2],lip[0]].map(mirror),cream);
    body.tri(...[upper[0],lip[0],crown[0]].map(mirror),cream);
    for(let i=1;i<crown.length;i++) {
      body.quad([upper[i+1],upper[i+2],lip[i],lip[i-1]].map(mirror),grey);
      panel(body,[lip[i-1],lip[i],crown[i],crown[i-1]].map(mirror),white,[0,.009,0]);
    }
    let previous=[lower.at(-1),upper.at(-1),lip.at(-1),crown.at(-1)].map(mirror);
    for (const [z,w,h] of [[.33,1.25,3.088],[-.63,1.21,3.015],[-2.63,.994,2.79],[-3.85,.88,2.51],[-4.48,.74,2.085]]) {
      const row=[[w,2.025,z],[w*.82,h-.24,z],[w*.62,h-.06,z],[0,h,z]].map(mirror);
      for (let i=0;i<3;i++) {
        const p=[previous[i],previous[i+1],row[i+1],row[i]];
        if (z===.33) body.quad(p,i===1?amber:grey);
        else if (z===-2.63 && i===0) {
          // Pressure hatches with a pair of recessed observation windows.
          panel(body,p,cream,[side*.006,.01,0],.015);
          for(const j of [.08,.54]) {
            const frame=patch(p,.44,.81,j,j+.38).map(a=>shift(a,[side*.026,0,0]));
            body.quad(frame,black);
            const window=patch(frame,.09,.91,.06,.94).map(a=>shift(a,[side*.009,0,0]));
            glass.quad(window,['#173345','#5797ab','#5c95a3','#133344']);
          }
        } else if (z===-2.63 && i===2) {
          // Twin radiator galleries either side of the dorsal spine.
          body.quad(p,graphite);
          for (let j=0;j<12;j++) {
            const v=.044+j*.077;
            body.quad(patch(p,.09,.91,v,v+.046).map(a=>shift(a,[0,.019,0])),j%2?titanium:trim);
          }
        } else panel(body,p,i===1?grey:cream,[side*.006,.01,0],.015);
      }
      previous=row;
    }
    body.quad(previous,graphite);
    body.rod([side*.12,3.064,-.55],[side*.096,2.832,-2.65],.035,amber);
    body.rod([side*.27,2.02,-4.523],[side*.74,2.02,-4.523],.036,'#962b20');
    light.rod([side*.29,2.02,-4.553],[side*.71,2.02,-4.553],.014,'#ff7248');
    for (let i=0;i<6;i++) {
      const y=1.45+i*.078;
      body.rod([side*.45,y,-4.515],[side*(.71+.034*i),y,-4.515],.027,titanium,.027,5);
    }
  }
  // The docking coupling between the two main bells is independent of
  // both thrust systems. Six locks clamp the central service hatch.
  let from=-4.49;
  for (const [z,r,tone] of [[-4.56,.393,trim],[-4.63,.334,grey],[-4.643,.285,black],[-4.664,.213,titanium]]) {
    body.rod([0,1.657,from],[0,1.657,z],r,tone,r,18);
    from=z;
  }
  for (let i=0;i<6;i++) {
    const x=.309*Math.cos(i*tau/6), y=1.657+.309*Math.sin(i*tau/6);
    body.rod([x,y,-4.628],[x,y,-4.666],.044,amber,.036,6);
  }
}

function wing({body,light},side) {
  const outline=[[1.04,3.04,-3.61],[2.39,.95,-4.02],[3.02,.24,-4.11],
    [4.05,-1.12,-3.87],[4.23,-1.36,-3.80],[4.50,-1.71,-3.65]];
  // Top skins share a level reference for the registration markings. The
  // leading edges sweep forward to meet the cabin's shoulder chines.
  const chord=([x,nose,tail])=>[
    [side*x,1.571,nose],[side*x,1.765,nose-.15],[side*x,1.82,nose-.28],
    [side*x,1.82,tail+.64],[side*x,1.751,tail+.56],[side*x,1.60,tail],
    [side*x,1.49,tail+.07],[side*x,1.363,tail+.66],[side*x,1.36,nose-.38],
  ];
  const frames=outline.map(chord);
  for (let i=1;i<frames.length;i++) {
    const a=frames[i-1],b=frames[i];
    const colors=[graphite,cool,i===4 ? amber : i===5 ? graphite : cream,trim,grey,black,graphite,black,graphite];
    for(let j=0;j<a.length;j++) {
      const k=(j+1)%a.length, patch=[a[j],b[j],b[k],a[k]];
      if (j===2 || j===4) panel(body,patch,colors[j],[0,.012,0],.01);
      else body.quad(patch,colors[j]);
    }
  }
  const tip=frames.at(-1);
  for(let i=1;i<tip.length-1;i++) body.tri(tip[0],tip[i],tip[i+1],titanium);
  const lamp=side===1 ? '#ff4331' : '#5affc9';
  light.rod([side*4.487,1.69,-2.37],[side*4.487,1.69,-1.88],.047,lamp);
  light.rod([side*4.46,1.61,-3.20],[side*4.46,1.61,-3.58],.036,'#d5f4ff');
  for(const z of [-1.45,-3.03]) for (let j=0;j<3;j++) {
    const x=side*(3.21+j*.185);
    body.rod([x,1.823,z],[x,1.849,z],.076,trim,.064);
    body.rod([x,1.847,z],[x,1.854,z],.043,black);
  }
  // Canted trapezoidal tail with a dark flexure and split rudder.
  const fin=([x,y,z,tail,w])=>[
    [side*x,y,z],[side*(x+w),y,z-.24],[side*(x+w*.79),y,tail+.18],
    [side*x,y,tail],[side*(x-w*.85),y,tail+.16],[side*(x-w),y,z-.24],
  ];
  const profile=[[2.17,1.94,-1.51,-4.35,.164],[2.44,2.46,-2.20,-4.39,.12],
    [2.92,3.52,-3.44,-4.68,.072],[3.02,3.76,-3.72,-4.74,.057],[3.06,3.85,-3.83,-4.77,.05]].map(fin);
  for(let j=1;j<profile.length;j++) {
    const tone=[null,grey,cream,amber,black][j];
    body.shell(profile[j-1],profile[j],[trim,tone,grey,graphite,tone,trim]);
  }
  for(let i=1;i<5;i++) body.tri(profile[4][0],profile[4][i],profile[4][i+1],black);
  const rudder=patch([profile[1][1],profile[1][2],profile[2][2],profile[2][1]],.72,.95,.02,.98);
  body.quad(rudder.map(p=>shift(p,[side*.01,0,0])),trim);
  light.rod([side*3.065,3.852,-4.46],[side*3.065,3.852,-4.67],.027,'#ffcab2');
}

const nozzleZ=-5.45, engineX=1.94, engineY=1.76;
function engine({body,light,core},side) {
  const x=side*engineX;
  const n=24;
  const ring=([z,r,sy=1])=>Array.from({length:n},(_,i)=>{
    const a=(i+.5)*tau/n;
    return [x+r*Math.cos(a),engineY+sy*r*Math.sin(a),z];
  });
  const rows=[[1.50,.29,.76],[1.33,.4,.83],[.96,.563,.94],[.82,.59,.95],[.61,.614,.97],
    [-.48,.693],[-.89,.69],[-1.93,.713],[-2.97,.754],[-3.94,.739],
    [-4.08,.706],[-4.36,.679],[-4.5,.615],[-4.77,.551],[-4.97,.58],
    [-5.36,.672],[nozzleZ,.685],[nozzleZ,.583],[-5.04,.455],[-4.97,.434]].map(ring);
  const palette=[trim,grey,amber,black,cream,cool,cream,white,grey,amber,trim,titanium,
    graphite,steel,trim,graphite,steel,black,titanium];
  for(let j=1;j<rows.length;j++) {
    const tone=palette[j-1];
    if (j<5 || j>9) body.shell(rows[j-1],rows[j],tone);
    else {
      for(let i=0;i<n;i++) {
        const k=(i+1)%n;
        const p=[rows[j-1][i],rows[j-1][k],rows[j][k],rows[j][i]];
        if (i>11) body.quad(p,graphite);
        else if ((j===6 || j===9) && i>=3 && i<=7) {
          body.quad(p,black);
          for(let l=0;l<4;l++) body.quad(patch(p,.06,.94,.08+l*.24,.18+l*.24)
            .map(a=>shift(a,[0,.013,0])),titanium);
        } else panel(body,p,tone,[.014*Math.cos((i+1)*tau/n),.014*Math.sin((i+1)*tau/n),0],.025);
      }
    }
  }
  // Cold black intake with a slatted throat and amber inspection stripe.
  const duct=ring([1.507,.233,.76]);
  body.shell(rows[0],duct,steel);
  for (let j=1;j<n-1;j++) body.tri(duct[0],duct[j],duct[j+1],black);
  for(let j=-2;j<=2;j++) {
    body.rod([x+j*.067,1.645,1.518],[x+j*.067,1.875,1.518],.012,trim,.012,5);
  }
  light.rod([x-.117,1.831,1.524],[x+.117,1.831,1.524],.018,'#91e1ff');
  // Exposed heat exchanger, actuator rods, liner and concentric plasma rings.
  for (let j=0;j<n;j++) {
    const a=(j+.5)*tau/n;
    const point=(z,r)=>[x+r*Math.cos(a),engineY+r*Math.sin(a),z];
    body.rod(point(-4.38,.666),point(-4.90,.582),.021,j%2?trim:steel,.019,6);
    body.rod(point(-5.0,.576),point(-5.35,.671),.016,titanium,.019,5);
    body.rod(point(-5.38,.575),point(-5.03,.442),.016,trim,.012,5);
  }
  for (const [z,r,tone] of [[-4.994,.438,'#3989ce'],[-5.015,.362,'#8fe8ff'],[-5.027,.296,'#327abb'],[-5.043,.237,'#c2faff']]) {
    core.rod([x,engineY,z+.01],[x,engineY,z],r,tone,r,n);
  }
}

const lifts=[[-.79,1.06,2.23],[.79,1.06,2.23],[-engineX,1.06,-3.08],[engineX,1.06,-3.08]];
function liftJets({body,core}) {
  for(const [x,y,z] of lifts) {
    body.rod([x,y+.27,z],[x,y-.104,z],.29,graphite,.337,16);
    body.rod([x,y-.10,z],[x,y-.15,z],.337,titanium,.345,16);
    core.rod([x,y-.15,z],[x,y-.162,z],.261,'#8ee8ff',.261,16);
  }
}

// Three articulated assemblies. Each rotates about its trunnion so the
// polished piston and diagonal braces move as one during retraction.
function undercarriage(side) {
  const {rod,shell,quad,finish}=batch();
  const h=side?1.23:1.21;
  const pivot=[0,0,0], foot=[side*.34,.126-h,side?-.30:.14];
  const axle=mix(pivot,foot,.92);
  rod(pivot,foot,.095,titanium,.068);
  rod(pivot,mix(pivot,foot,.49),.15,graphite,.129);
  rod(mix(pivot,foot,.44),mix(pivot,foot,.58),.143,steel,.143);
  rod(mix(pivot,foot,.54),mix(pivot,foot,.62),.146,amber,.141);
  rod(mix(pivot,foot,.75),foot,.092,steel,.12);
  for(const s of sides) {
    rod([s*.21,0,.23],axle,.049,trim,.038,7);
    rod(shift(foot,[s*.17,0,0]),shift(foot,[s*.11,0,0]),.089,steel,.097);
  }
  const sole=(w,d,y)=>[[-w,-d+.12],[-w+.1,-d],[w-.1,-d],[w,-d+.12],[w,d-.12],[w-.1,d],[-w+.1,d],[-w,d-.12]]
    .map(([x,z])=>[foot[0]+x,y-h,foot[2]+z]);
  const bottom=sole(.227,.39,0), edge=sole(.227,.39,.061),top=sole(.173,.34,.129);
  shell(bottom,edge,black);
  shell(edge,top,titanium);
  for(const row of [top,bottom]) {
    quad([row[0],row[3],row[4],row[7]],trim);
    quad([row[0],row[1],row[2],row[3]],trim);
    quad([row[4],row[5],row[6],row[7]],trim);
  }
  return {position:[side*engineX,h,side?-2.04:2.98],sign:side?-1:1,geometry:finish()};
}

export function kestrelGeometry() {
  const parts={body:batch(),glass:batch(),light:batch(),core:batch()};
  cabin(parts);
  for(const side of sides) {
    wing(parts,side);
    engine(parts,side);
  }
  liftJets(parts);
  return {body:parts.body.finish(),glass:parts.glass.finish(),light:parts.light.finish(),
    core:parts.core.finish(),legs:[-1,0,1].map(undercarriage)};
}

// Each exhaust pair is one alpha-graded mesh, scaled along its thrust axis.
export function jets(vertical) {
  const positions=[], colors=[], indices=[];
  const sources=vertical ? lifts : sides.map(s=>[s*engineX,engineY,nozzleZ]);
  for (const [x,y,z] of sources) {
    const radius=vertical?.223:.479;
    for(const [height,size,alpha] of [[0,.92,.62],[.08,1,.43],[.27,.62,.24],[.38,.74,.135],[1,.015,0]]) {
      for(let i=0;i<=16;i++) {
        const j=positions.length/3;
        const a=i*tau/16,r=radius*size;
        positions.push(x+r*Math.cos(a),vertical?-height:y+r*Math.sin(a),vertical?z+r*Math.sin(a):-height);
        colors.push(.59*(1-height),.86-height*.37,1,alpha);
        if (i && height) indices.push(j-18,j-17,j,j-18,j,j-1);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(positions,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,4));
  g.setIndex(indices);
  return g;
}
