import {
  Bone, BufferGeometry, CanvasTexture, Color, Float32BufferAttribute,
  MeshStandardMaterial, Skeleton, SkinnedMesh, SRGBColorSpace, Uint16BufferAttribute,
} from 'three';
import { players } from '../../config/foosball.js';
import { shirtAt } from '../loft/foosballFinish.js';

const skin = ['#95563a','#db976d','#80432b','#b8704b','#65402e','#e5ad87','#aa6545'];
const hair = ['#251a18','#3c2419','#19161a','#38241c','#1d1514'];
const boots = ['#ffe58f','#e74d32','#e3edee','#202733','#d5ff52','#ff8656'];
const white = '#f7f9ff', dark = '#111e33', sky = '#4eb5e4', gold = '#fdd581';
const strip = p => p.keeper ? (p.side === 1 ? '#10b471' : '#ffa72f') : p.side === 1 ? white : '#142f61';

// The final two cells hold neutral facial shading and a plain white swatch.
// The face is tinted by the skin colour on each mesh.
const faceCell = 22;
function paintFace(ctx) {
  ctx.save();
  ctx.translate(1024, 1280);
  for (const x of [98,158]) {
    ctx.fillStyle = '#73665e';
    ctx.fillRect(x-13, 111, 26, 5);
    ctx.fillStyle = '#433a36';
    ctx.fillRect(x-7, 123, 14, 6);
  }
  ctx.fillStyle = '#ae8e7f';
  ctx.fillRect(112, 185, 32, 4);
  ctx.restore();
}

function kits() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d');
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  ctx.fillStyle = 'white';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  paintFace(ctx);
  let last;
  function update(minute) {
    if (last === minute) return;
    last = minute;
    players.forEach((player,i) => {
      const striped = player.side === 1 && !player.keeper;
      const ink = striped || player.keeper ? dark : gold;
      ctx.save();
      ctx.translate(i%4*512, Math.floor(i/4)*256);
      ctx.fillStyle = strip(player);
      ctx.fillRect(0,0,512,256);
      if (striped) {
        ctx.fillStyle = sky;
        for (let x=0;x<512;x+=64) ctx.fillRect(x+16,0,32,256);
        ctx.fillStyle = white;
        ctx.fillRect(316,33,136,174);
      } else {
        // Tonal panels along the rib cage and fine side seams.
        ctx.fillStyle = 'rgba(4,14,37,.22)';
        ctx.fillRect(0,46,32,210);
        ctx.fillRect(224,46,64,210);
        ctx.fillRect(480,46,32,210);
        ctx.fillStyle = 'rgba(230,231,240,.18)';
        ctx.fillRect(254,50,4,206);
      }
      ctx.fillStyle = ink;
      ctx.fillRect(0,6,512,12);
      ctx.fillRect(0,243,512,4);
      ctx.textAlign = 'center';
      ctx.font = '900 76px Arial, sans-serif';
      ctx.fillText(String(shirtAt(player,minute)),128,162,98);
      ctx.font = '900 136px Arial, sans-serif';
      ctx.fillText(String(shirtAt(player,minute)),384,182,125);
      ctx.font = 'bold 23px Arial, sans-serif';
      ctx.fillText(player.team,384,66);
      // Small embroidered shield and shoulder piping.
      ctx.fillStyle = gold;
      ctx.beginPath(); ctx.moveTo(165,56); ctx.lineTo(181,56);
      ctx.lineTo(180,71); ctx.lineTo(173,77); ctx.lineTo(166,71); ctx.fill();
      ctx.fillStyle = striped ? dark : ink;
      for (const x of [9,241,253,265,497]) ctx.fillRect(x,0,6,46);
      ctx.restore();
    });
    map.needsUpdate = true;
  }
  return {map,update};
}

// All 22 rigs share one skin and one material. Each ring gives local height,
// half-width, half-depth, forward and lateral offsets, then parent bone weight.
export function makeSquads() {
  const bones = [], xyz = [], uv = [], rgb = [], ids = [], weights = [], indices = [];
  const colour = new Color(), seams = [];
  function joint(parent, x=0, y=0, z=0) {
    const bone = new Bone();
    bone.position.set(x,y,z);
    bone.userData.slot = bones.length;
    bone.userData.rest = bone.position.clone();
    if (parent) bone.userData.rest.add(parent.userData.rest);
    bones.push(bone);
    parent?.add(bone);
    return bone;
  }
  function surface(bone, paint, rings, sides=10, cell=-1) {
    colour.set(paint);
    const base = xyz.length/3;
    const rest = bone.userData.rest;
    for (let row=0;row<rings.length;row++) {
      const [y,w,d,dz=0,dx=0,parentWeight=0] = rings[row];
      seams.push([xyz.length/3,xyz.length/3+sides]);
      for (let col=0;col<=sides;col++) {
        const u=col/sides, angle=u*Math.PI*2;
        xyz.push(rest.x-Math.cos(angle)*w+dx,rest.y+y,rest.z+Math.sin(angle)*d+dz);
        rgb.push(colour.r,colour.g,colour.b);
        if (cell<0) uv.push(.96,.04);
        else {
          const v = cell === faceCell ? y/.25 : (y-.015)/.575;
          uv.push((cell%4+.004+.992*u)/4,1-(Math.floor(cell/4)+.99-.98*v)/6);
        }
        ids.push(bone.userData.slot,bone.parent?.userData.slot ?? 0,0,0);
        weights.push(1-parentWeight,parentWeight,0,0);
        if (!row || !col) continue;
        const n=base+row*(sides+1)+col, m=n-sides-1;
        indices.push(m-1,m,n-1, m,n,n-1);
      }
    }
  }
  const rigs=players.map((p,i)=>{
    const root=joint(), trunk=joint(root), head=joint(trunk,0,.604,.022);
    const a=p.side===1, top=strip(p), accent=p.keeper?dark:a?sky:gold;
    const shorts=p.keeper?top:a?'#18212d':white, sock=p.keeper?top:a?white:'#e62f42';
    const tone=skin[(i*3+Math.floor(i/4))%skin.length];
    const shoe=boots[(i*5+Math.floor(i/3))%boots.length];
    const trim = p.keeper ? dark : a ? white : '#284370';
    const hairColor = hair[i%hair.length];
    // The jersey drapes over the waistband and tapers below the rib cage.
    surface(root,shorts,[
      [-.129,.028,.042],[-.104,.135,.096,-.014],[-.058,.177,.12,-.009],
      [.015,.173,.115],[.063,.162,.111],
    ],14);
    surface(trunk,'#ffffff',[
      [.015,.171,.121,0,0,.94],[.03,.181,.126,0,0,.79],[.061,.174,.119,-.002,0,.56],
      [.095,.173,.118,.003,0,.27],[.155,.156,.106],[.223,.161,.108],
      [.303,.18,.12,.003],[.406,.2,.132,.01],[.463,.21,.121,.006],
      [.505,.213,.11],[.532,.195,.103],[.555,.147,.091],[.583,.078,.072],
    ],20,i);
    surface(trunk,a && !p.keeper ? dark : accent,[
      [.564,.13,.092],[.577,.108,.084],[.586,.08,.075],[.582,.061,.063],
    ],16);
    surface(trunk,tone,[[.567,.072,.071],[.621,.063,.067,.017],[.674,.066,.073,.024]],12);

    // A compact jaw, brow, ears and tapered crop read from either side of the field.
    surface(head,tone,[
      [.023,.009,.015,.062],[.03,.041,.044,.049],[.057,.068,.079,.02],
      [.098,.082,.094,.012],[.13,.084,.096,.006],[.156,.086,.099,.003],
      [.191,.083,.093],[.22,.064,.073],[.238,.02,.025],
    ],16,faceCell);
    const tuft=.005*(i%4);
    surface(head,hairColor,[
      [.085,.052,.034,-.055],[.124,.081,.069,-.034],[.153,.087,.085,-.019],
      [.179,.09,.102],[.204,.086,.097,.001],[.231+tuft,.066,.077,.004],
      [.243+tuft,.042,.054,.011],[.248+tuft,.001,.001,.014],
    ],14);
    surface(head,tone,[[.081,.015,.01,.101],[.094,.017,.019,.105],[.135,.008,.01,.094]],7);
    for (const side of [-1,1]) {
      const ear = side * .081;
      surface(head,tone,[[.085,.004,.007,0,ear],[.11,.013,.018,0,ear],[.137,.005,.011,0,ear]],7);
    }
    const limbs=[-1,1].map(sign=>{
      const arm=joint(trunk,.196*sign,.48,0), forearm=joint(arm,0,-.313,0);
      const thigh=joint(root,.097*sign,0,0), shin=joint(thigh,0,-.445,0);
      const foot=joint(shin,0,-.439,0);

      // Use the forearm's local origin at the elbow. Positive heights transition
      // into the biceps and rotate with the upper arm.
      surface(forearm,tone,[
        [-.283,.027,.031],[-.222,.031,.036],[-.149,.039,.046],[-.087,.049,.053,.004],
        [-.045,.048,.05,0,0,.09],[-.011,.043,.045,-.004,0,.36],
        [.016,.045,.049,0,0,.68],[.063,.049,.055,.002,0,1],
        [.112,.055,.063,.004,0,1],[.18,.057,.065,0,0,1],
      ]);
      surface(arm,top,[
        [-.177,.064,.072],[-.139,.066,.075],[-.071,.071,.081],
        [-.017,.074,.084],[.019,.068,.073,0,0,.12],
        [.047,.045,.053,0,-.014*sign,.18],[.061,.012,.018,0,-.03*sign,.28],
      ],12);
      surface(arm,accent,[[-.183,.065,.073],[-.165,.066,.074]]);
      surface(arm,p.keeper || a ? dark : '#db3447',[[-.176,.066,.074],[-.169,.067,.075]]);
      const glove = p.keeper ? 1.38 : 1;
      const palm = p.keeper ? '#e6f3ca' : tone;
      surface(forearm,palm,[
        [-.398,.005,.01,.017],[-.386,.021*glove,.035*glove,.011],
        [-.349,.027*glove,.044*glove,.003],[-.308,.03*glove,.04*glove],
        [-.277,.027,.032],[-.26,.027,.032],
      ],8);
      surface(forearm,palm,[
        [-.369,.007,.009,.041],[-.337,.016,.018,.045*glove],[-.31,.012,.014,.031*glove],
      ],7);
      if (p.keeper) surface(forearm,dark,[[-.301,.04,.045],[-.264,.035,.039]]);
      else if (i%4===0 && sign===1) surface(forearm,white,[[-.275,.03,.034],[-.238,.033,.037]]);

      // Close-fitting shorts, a defined kneecap and a calf that narrows into
      // the ankle keep the running silhouette legible in the wide shot.
      surface(thigh,shorts,[
        [-.247,.085,.1,.006],[-.209,.089,.102,.003],[-.13,.096,.111],
        [-.065,.099,.118,-.006,0,.08],[.001,.09,.11,-.006,0,.48],[.033,.083,.092,0,0,.82],
      ],12);
      surface(thigh,trim,[[-.249,.086,.101,.006],[-.237,.087,.102,.006]],12);
      surface(shin,tone,[
        [-.112,.055,.054],[-.058,.051,.055,.001],[-.03,.054,.059,.003,0,.12],
        [0,.058,.069,.004,0,.49],[.031,.057,.062,.004,0,.86],
        [.077,.065,.073,.006,0,1],[.158,.078,.092,.007,0,1],[.235,.084,.094,0,0,1],
      ],12);
      surface(shin,sock,[
        [-.461,.037,.044],[-.407,.035,.042],[-.347,.036,.043],
        [-.277,.043,.051,-.005],[-.206,.056,.063,-.013],[-.156,.061,.067,-.014],
        [-.115,.06,.062,-.006],[-.08,.057,.06],
      ]);
      surface(shin,p.keeper ? dark : a ? sky : white,[[-.114,.061,.064,-.005],[-.086,.06,.063,-.002]]);
      surface(shin,sock,[[-.1,.062,.065,-.004],[-.094,.061,.064,-.003]]);
      // Quarter, tongue, contrasting sole plate and short studs. The toe and
      // ground-contact points match the kick and stride solver.
      surface(foot,shoe,[
        [-.062,.049,.141,.068],[-.05,.055,.146,.07],[-.031,.054,.144,.069],
        [-.019,.053,.122,.048],[-.003,.047,.094,.026],[.02,.044,.065,-.002],[.038,.039,.048,-.003],
      ],12);
      surface(foot,'#161c2b',[
        [-.069,.001,.001,.067],[-.068,.048,.138,.067],[-.059,.054,.144,.068],
      ],12);
      for (const z of [-.029,.147]) {
        surface(foot,trim,[[-.077,.031,.015,z],[-.067,.035,.022,z]],6);
      }
      return {sign,arm,forearm,thigh,shin,foot};
    });
    return {root,trunk,head,limbs,scale:p.keeper?1.055:.968+(i*7%12)*.005};
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
  geometry.setAttribute('skinIndex',new Uint16BufferAttribute(ids,4));
  geometry.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Duplicate seam vertices carry the two ends of the UV wrap. Average their
  // normals to prevent a vertical crease on every arm, shin and jersey.
  const normal = geometry.getAttribute('normal');
  for (const [a,b] of seams) {
    const x = normal.getX(a)+normal.getX(b);
    const y = normal.getY(a)+normal.getY(b);
    const z = normal.getZ(a)+normal.getZ(b);
    const length = Math.hypot(x,y,z) || 1;
    normal.setXYZ(a,x/length,y/length,z/length);
    normal.setXYZ(b,x/length,y/length,z/length);
  }
  const atlas=kits();
  const material=new MeshStandardMaterial({map:atlas.map,vertexColors:true,roughness:.83});
  const mesh=new SkinnedMesh(geometry,material);
  mesh.name='Stadium_Squads';
  mesh.frustumCulled=false;
  for(const {root} of rigs) mesh.add(root);
  // A shared bind space lets elbows and knees bend through a continuous skin.
  const skeleton=new Skeleton(bones);
  mesh.bind(skeleton);
  return {mesh,rigs,update:atlas.update,dispose(){
    skeleton.dispose(); geometry.dispose(); material.dispose(); atlas.map.dispose();
  }};
}
