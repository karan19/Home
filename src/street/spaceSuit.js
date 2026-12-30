import {
  BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, SkinnedMesh, SphereGeometry,
  Uint16BufferAttribute, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const shell='#f6f6ef', textile='#d9e0e2', fold='#a8b8c2', trim='#637686';
const seal='#172938', rubber='#263947', orange='#e97124', copper='#bd773a';
const cyan='#77f7ff', gold='#ffbf57';
const tau=2*Math.PI, origin=new Matrix4();
const v=(x,y,z)=>new Vector3(x,y,z);

// Assemble in the resident's original metre-scale bind space. Each rigid
// panel follows its joint, with overlapping fabric bellows over the hinges.
// The entire suit shares one draw, plus one for the reflective gold glass.
function tailor(skeleton,eva) {
  const bones=new Map(skeleton.bones.map((b,i)=>[b.name,i]));
  const bind=skeleton.boneInverses.map(m=>m.clone().invert());
  const point=name=>v().setFromMatrixPosition(bind[bones.get(name)]);
  const position=[],color=[],skin=[],weights=[],index=[];
  const tint=new Color(), p=v();
  let frame=origin, joint=0;
  function attach(name,basis=origin) {
    joint=bones.get(name);
    frame=basis;
  }
  function limb(name,end) {
    const a=point(name);
    const b=end ? point(end) : a.clone().add(v(0,1,0).transformDirection(bind[bones.get(name)]));
    const up=a.clone().sub(b).normalize();
    const side=v().crossVectors(up,v(0,0,1)).normalize();
    attach(name,new Matrix4().makeBasis(side,up,v().crossVectors(side,up)).setPosition(a));
    return a.distanceTo(b);
  }
  function vertex(x,y,z,tone) {
    p.set(x,y,z).applyMatrix4(frame);
    position.push(p.x,p.y,p.z);
    tint.set(tone);
    color.push(tint.r,tint.g,tint.b);
    skin.push(joint,0,0,0);
    weights.push(1,0,0,0);
  }
  function solid(geometry,x,y,z,tone) {
    const offset=position.length/3, vertices=geometry.attributes.position;
    for(let i=0;i<vertices.count;i++) vertex(x+vertices.getX(i),y+vertices.getY(i),z+vertices.getZ(i),tone);
    if(geometry.index) for(const i of geometry.index.array) index.push(i+offset);
    else for(let i=0;i<vertices.count;i++) index.push(offset+i);
    geometry.dispose();
  }
  function box(x,y,z,w,h,d,tone,r=0) {
    solid(r ? new RoundedBoxGeometry(w,h,d,1,r) : new BoxGeometry(w,h,d),x,y,z,tone);
  }
  function oval(x,y,z,w,h,d,tone,n=12) {
    solid(new SphereGeometry(1,n,Math.max(6,n/2)).scale(w,h,d),x,y,z,tone);
  }
  // Profile rows are ordered from bottom to top. Edge colours represent
  // shadows between quilted folds without using more textures or lights.
  function profile(rows,segments=14) {
    const start=position.length/3;
    rows.forEach(([y,w,d,c],row)=>{
      for(let i=0;i<segments;i++) {
        const angle=tau*i/segments;
        vertex(w*Math.sin(angle),y,d*Math.cos(angle),c);
        if(row) {
          const a=start+(row-1)*segments+i, b=start+(row-1)*segments+(i+1)%segments;
          index.push(a,b,a+segments,b,b+segments,a+segments);
        }
      }
    });
  }
  function band(y,w,d,h,c) {
    profile([[y-h/2,w*.9,d*.9,c],[y-h*.38,w,d,c],[y+h*.38,w,d,c],[y+h/2,w*.9,d*.9,c]],20);
  }
  // A swept profile turns back inside the lip to form the nozzle throat.
  // The four cold-gas pods stay rigidly coupled to the life-support frame.
  function jet(x,y,z,direction,r) {
    const up=v(...direction), side=v().crossVectors(up,Math.abs(up.x)>.9?v(0,1,0):v(1,0,0));
    const basis=new Matrix4().makeBasis(side,up,v().crossVectors(side,up));
    attach('Spine',basis.scale(v(r,r,r)).setPosition(x,y,z));
    profile([[-.2,.86,.86,seal],[.15,1,1,trim],[.28,1,1,seal],[.36,.7,.7,rubber],
      [.93,.94,.94,trim],[1,.95,.95,fold],[1,.77,.77,copper],[.8,.69,.69,seal],
      [.46,.4,.4,'#071521'],[.46,0,0,'#071521']],12);
    attach('Spine');
  }
  function finish() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(position,3));
    g.setAttribute('color',new Float32BufferAttribute(color,3));
    g.setAttribute('skinIndex',new Uint16BufferAttribute(skin,4));
    g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    g.setIndex(index);
    g.computeVertexNormals();
    position.length=color.length=skin.length=weights.length=index.length=0;
    return g;
  }

  attach('Hips');
  oval(0,.933,-.006,.183,.144,.137,textile,20);
  band(.985,.183,.144,.061,seal);
  box(0,.986,.144,.101,.055,.018,trim,.007);
  box(0,.986,.155,.068,.03,.006,orange);
  attach('Spine02');
  for(let i=0;i<5;i++) band(1.015+i*.029,.169,.134,.036,i%2?fold:textile);
  attach('Spine');
  profile([[1.072,.142,.109,fold],[1.108,.177,.141,textile],[1.168,.192,.147,shell],
    [1.309,.209,.148,shell],[1.373,.207,.13,textile],[1.42,.152,.115,shell],[1.437,.04,.04,trim]],24);
  // Pressure regulator and two umbilical couplings on the chest.
  box(0,1.293,.137,.232,.144,.06,seal,.018);
  box(0,1.295,.167,.222,.126,.018,shell,.009);
  box(0,1.31,.178,.176,.052,.008,rubber);
  box(-.032,1.31,.183,.089,.024,.004,cyan);
  for(let i=0;i<4;i++) box(-.064+.042*i,1.26,.18,.028,.016,.012,i===3?orange:trim);
  for(const s of [-1,1]) {
    oval(.091*s,1.16,.127,.036,.037,.023,seal);
    oval(.091*s,1.16,.143,.025,.026,.017,s<0?orange:trim);
    oval(.091*s,1.16,.153,.017,.018,.01,rubber);
    box(.13*s,1.319,.106,.03,.167,.026,trim,.008);
    box(.13*s,1.36,.124,.031,.035,.012,orange);
  }
  // Rigid life-support chassis, twin flasks, cooling fins and berth number.
  box(0,1.227,-.16,.328,.45,.155,rubber,.035);
  for(const s of [-1,1]) {
    oval(.146*s,1.208,-.212,.052,.211,.068,fold);
    for(const y of [1.107,1.321]) box(.157*s,y,-.216,.067,.033,.124,seal,.012);
    box(.143*s,1.239,-.253,.035,.368,.046,shell,.013);
    box(.143*s,1.337,-.277,.033,.069,.004,orange);
    box(.143*s,1.132,-.277,.03,.04,.005,trim);
    box(.131*s,1.443,-.19,.052,.035,.075,trim,.007);
  }
  box(0,1.233,-.242,.259,.447,.123,shell,.026);
  box(0,1.403,-.302,.192,.042,.009,seal,.004);
  for(const s of [-1,1]) box(.063*s,1.404,-.309,.039,.015,.006,cyan);
  box(0,1.287,-.307,.19,.147,.015,seal,.007);
  box(0,1.229,-.316,.187,.018,.004,orange);
  box(.044,1.3,-.316,.016,.082,.004,shell);
  box(.055,1.333,-.316,.03,.016,.004,shell);
  box(.044,1.267,-.316,.046,.015,.004,shell);
  box(-.055,1.3,-.316,.015,.082,.004,shell);
  box(-.007,1.32,-.316,.015,.042,.004,shell);
  for(const y of [1.333,1.3,1.267]) box(-.031,y,-.316,.055,.015,.004,shell);
  for(let i=0;i<6;i++) box(0,1.091+i*.017,-.305,.17,.009,.008,i===5?seal:trim);
  box(0,1.051,-.302,.104,.023,.012,rubber);
  if (eva) {
    for (const s of [-1,1]) {
      const x=.176*s;
      box(x,1.219,-.283,.079,.392,.086,rubber,.012);
      box(x,1.219,-.327,.066,.231,.027,textile,.008);
      box(x,1.219,-.342,.049,.144,.009,seal);
      for(let i=0;i<4;i++) box(x,1.174+.03*i,-.348,.034,.016,.005,i===3?orange:cyan);
      for (const end of [-1,1]) {
        const y=1.219+.159*end;
        box(x,y,-.297,.112,.115,.115,shell,.017);
        box(x,y-end*.062,-.314,.09,.021,.07,orange);
        jet(x,y,-.354,[0,0,-1],.045);
        jet(.231*s,y,-.297,[s,0,0],.033);
        jet(x,y+end*.057,-.297,[0,end,0],.033);
      }
    }
  }
  const aerialX=eva ? .145 : .113, aerialZ=eva ? -.25 : -.198;
  box(aerialX,eva ? 1.5 : 1.506,aerialZ,.012,eva ? .151 : .139,.012,seal);
  box(aerialX,1.578,aerialZ,.014,.018,.014,orange);

  for(const [name,s] of [['Left',1],['Right',-1]]) {
    const arm=limb(name+'Arm',name+'ForeArm');
    oval(0,-.024,0,.098,.104,.112,textile);
    profile([[-arm,.066,.066,fold],[-.224,.074,.074,textile],[-.214,.071,.071,fold],
      [-.185,.081,.081,shell],[-.162,.075,.075,fold],[-.149,.082,.082,textile],
      [-.092,.088,.088,shell],[-.038,.087,.088,textile]]);
    band(-.11,.09,.09,.037,s<0?trim:orange);
    box(.092*s,-.034,0,.017,.073,.084,seal,.008);
    box(.102*s,-.032,0,.007,.038,.053,s<0?cyan:gold);
    const forearm=limb(name+'ForeArm',name+'Hand');
    oval(0,0,0,.074,.079,.075,trim);
    profile([[-forearm,.047,.053,seal],[-.21,.066,.07,fold],[-.202,.064,.069,shell],
      [-.176,.073,.073,shell],[-.151,.067,.07,fold],[-.126,.075,.075,textile],
      [-.079,.077,.078,shell],[-.067,.071,.072,fold],[-.04,.077,.077,textile],[-.008,.068,.069,trim]]);
    band(-.227,.067,.07,.052,seal);
    band(-.217,.069,.072,.018,orange);
    if(s===1) {
      box(0,-.133,.072,.098,.101,.033,trim,.01);
      box(0,-.133,.091,.079,.075,.009,seal);
      box(0,-.119,.097,.054,.029,.004,cyan);
    }
    limb(name+'Hand');
    oval(0,-.056,0,.048,.092,.062,shell);
    for(let i=0;i<4;i++) {
      const z=.036-.024*i;
      oval(-.008*s,-.123,z,.029,.052-.004*Math.abs(i-1),.015,fold);
      oval(-.019*s,-.151,z,.023,.026,.013,rubber);
    }
    oval(-.031*s,-.086,.049,.023,.052,.025,textile);
    const thigh=limb(name+'UpLeg',name+'Leg');
    profile([[-thigh,.067,.069,trim],[-.324,.08,.084,textile],[-.287,.084,.091,shell],
      [-.267,.075,.079,fold],[-.245,.086,.094,textile],[-.124,.091,.108,shell],
      [-.061,.093,.111,textile],[.044,.092,.11,fold]]);
    band(-.302,.084,.09,.027,trim);
    box(.088*s,-.169,.003,.036,.128,.137,textile,.014);
    box(.107*s,-.134,.003,.014,.044,.128,shell,.005);
    box(.116*s,-.143,.003,.006,.029,.034,orange);
    const shin=limb(name+'Leg',name+'Foot');
    oval(0,0,0,.081,.086,.084,trim);
    box(0,-.02,.07,.112,.111,.045,shell,.018);
    profile([[-shin,.058,.064,rubber],[-.303,.071,.076,fold],[-.237,.075,.081,shell],
      [-.219,.068,.077,fold],[-.2,.078,.085,textile],[-.128,.081,.089,shell],
      [-.091,.076,.08,fold],[-.059,.078,.083,textile],[-.031,.069,.072,trim]]);
    band(-.27,.077,.082,.03,orange);
    band(-.318,.075,.078,.049,seal);
    const heel=point(name+'Foot');
    const boot=new Matrix4().makeRotationY(.23*s).setPosition(heel.x,0,heel.z);
    attach(name+'Foot',boot);
    box(0,.092,0,.14,.144,.16,textile,.032);
    box(0,.06,.036,.14,.073,.257,shell,.026);
    box(0,.03,.036,.144,.032,.265,rubber,.013);
    box(0,.047,.036,.141,.014,.261,trim,.006);
    // Rock the heel up so it rolls into the same contact as the walk clip.
    for(let i=0;i<8;i++) {
      const z=-.078+i*.032;
      box(0,.009+Math.max(0,-z)*.15,z,.126,.018,.018,seal);
    }
  }
  attach('neck');
  band(1.428,.155,.147,.067,seal);
  band(1.448,.16,.15,.015,copper);
  band(1.467,.156,.146,.023,shell);
  attach('Head');
  oval(0,1.617,0,.165,.184,.163,shell,32);
  for(const s of [-1,1]) {
    oval(.156*s,1.605,.002,.025,.067,.061,seal);
    oval(.168*s,1.605,.002,.02,.054,.048,fold);
    oval(.177*s,1.605,.002,.013,.035,.033,orange);
    box(.097*s,1.731,.091,.053,.043,.066,seal,.012);
    box(.097*s,1.731,.126,.036,.024,.008,cyan);
  }
  box(0,1.582,-.155,.156,.054,.018,trim,.007);
  box(0,1.582,-.166,.123,.025,.011,seal);
  box(0,1.582,-.173,.074,.008,.004,cyan);
  // Deep curved faceplate with an amber horizon, blue upper reflection
  // and narrow inset seal. The glints follow the curvature of the glass.
  function lens(w,h,r,paint) {
    const start=position.length/3,cols=32;
    for(let row=0;row<=20;row++) {
      const t=row/10-1, b=t*h,cos=Math.cos(b);
      for(let i=0;i<=cols;i++) {
        const u=2*i/cols-1, a=u*w*(1-.13*t**6);
        vertex(.165*r*cos*Math.sin(a),1.625+.18*r*Math.sin(b),.163*r*cos*Math.cos(a),paint(u,t));
        if(row && i) {
          const j=start+(row-1)*(cols+1)+i-1;
          index.push(j,j+1,j+cols+1,j+1,j+cols+2,j+cols+1);
        }
      }
    }
  }
  lens(1.23,.704,1.053,()=>seal);
  lens(1.15,.63,1.076,()=>copper);
  const suit=finish();
  const sky=new Color('#122238'), horizon=new Color('#b05615'), sunlit=new Color('#ffcb62');
  const reflection=new Color(), glare=new Color('#fff7d9');
  lens(1.112,.584,1.094,(u,t)=>{
    const a=t+.09*u*u;
    if(a<=0) reflection.copy(sunlit).lerp(horizon,Math.min(1,-a+.12));
    else if(a<.12) reflection.copy(sunlit).lerp(horizon,.12+.88*a/.12);
    else reflection.copy(horizon).lerp(sky,Math.min(1,Math.sqrt((a-.12)*1.6)));
    const gleam=Math.exp(-100*((u+.5)**2+(t-.47)**2));
    return reflection.multiplyScalar(.94-.52*u**4).lerp(glare,gleam);
  });
  return {suit,visor:finish()};
}

export function equipSuit(rig,{eva=false}={}) {
  const original=[];
  rig.scene.traverse(o=>{if(o.isSkinnedMesh && o.visible) original.push(o);});
  const skeleton=original[0].skeleton;
  const {suit,visor}=tailor(skeleton,eva);
  const layers=[
    new SkinnedMesh(suit,new MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.08})),
    new SkinnedMesh(visor,new MeshBasicMaterial({vertexColors:true,toneMapped:false})),
  ];
  // Keep the original shoes available to the walker's live contact solver.
  for(const o of original) o.visible=false;
  for(const [i,mesh] of layers.entries()) {
    mesh.name=i?'Kestrel visor':'Kestrel pressure suit';
    mesh.frustumCulled=false;
    mesh.bind(skeleton,origin);
    rig.scene.add(mesh);
  }
  return ()=>{
    for(const o of original) o.visible=true;
    for(const mesh of layers) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  };
}
