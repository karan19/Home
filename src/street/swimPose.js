import { MathUtils, Quaternion, Vector3 } from 'three';
import { solveLimb } from '../components/character/residentIK.js';

const {lerp,smoothstep,clamp}=MathUtils;
const {sin,cos,PI}=Math;
const tau=PI*2;

// Wrist offsets from each moving shoulder, in metres. Catch below the
// surface, push past the hip, then recover elbow-first over the water.
const crawl=[
  [.032,-.041,.508],[.064,-.109,.474],[.093,-.258,.36],
  [.06,-.368,.146],[.009,-.346,-.121],[.014,-.25,-.347],
  [.053,-.102,-.487],[.148,.036,-.399],[.232,.143,-.226],
  [.314,.174,.006],[.254,.11,.222],[.137,.059,.405],
];
// A streamlined glide, out-sweep and recovery below the surface.
const pull=[
  [-.081,.004,.511],[-.063,.006,.514],[.02,-.015,.509],
  [.185,-.076,.45],[.28,-.149,.242],[.18,-.196,.037],
  [-.01,-.21,-.074],[-.12,-.16,.036],[-.15,-.082,.216],
  [-.132,-.036,.36],[-.102,-.012,.465],[-.085,.005,.507],
];

function sample(keys,cycle,k) {
  const n=keys.length, x=(cycle%1)*n, i=Math.floor(x), u=x-i;
  const a=keys[(i+n-1)%n][k],b=keys[i][k],c=keys[(i+1)%n][k],d=keys[(i+2)%n][k];
  return b+.5*u*(c-a+u*(2*a-5*b+4*c-d+u*(-a+3*b-3*c+d)));
}

// Use the resident's normal skinned mesh. The walking mixer resets all
// bones every frame, so coming ashore leaves no residual shoulder or hip IK.
export function createSwimPose(scene,actor) {
  const bone=name=>scene.getObjectByName(name);
  const hips=bone('Hips'),back=bone('Spine01'),chest=bone('Spine'),neck=bone('neck'),head=bone('Head');
  const sides=['Left','Right'].map((name,i)=>({
    side:i?-1:1,upper:bone(name+'Arm'),fore:bone(name+'ForeArm'),hand:bone(name+'Hand'),
    thigh:bone(name+'UpLeg'),calf:bone(name+'Leg'),foot:bone(name+'Foot'),
  }));
  const hip=new Vector3(),target=new Vector3(),pole=new Vector3(),origin=new Vector3();
  const down=new Vector3(),zero=new Vector3(),turn=new Quaternion(),q=new Quaternion();

  return function swim(w) {
    const {weight:k,stroke,submerged:under}=w;
    const leap=Math.sin(PI*(w.transfer ?? 0));
    const brace=w.ledge?leap:0;
    if (k<=0 && leap<=0) return;
    const effort=smoothstep(w.effort,.01,.83);
    const push=clamp(w.vertical/1.75,-1,1)*under;
    const move=Math.max(effort,Math.abs(push)*.86);
    const a=tau*stroke;
    const roll=-sin(a)*.38*move*(1-under);
    const rise=sin(2*a)*.032;
    const angle=lerp(.155+rise+under*.37,lerp(1.255+rise,1.485+.78*push,under),move);
    const breath=move*(1-under)*smoothstep(-sin(a),.29,1);

    // Lean about the pelvis while keeping the nape on the waterline.
    // The feet travel aft as the shoulders roll, instead of pivoting on land.
    actor.worldToLocal(hips.getWorldPosition(hip));
    const y=lerp(hip.y,1.435-.468*cos(angle)-.07*move*(1-under),k)-.15*brace;
    scene.rotation.x=k*angle+.18*leap+.36*brace;
    scene.position.add(zero.set(0,y,-.19*move*k).sub(hip.sub(scene.position).applyQuaternion(scene.quaternion)));
    hips.rotateY(k*.34*roll);
    back.rotateY(k*.36*roll);
    chest.rotateY(k*.30*roll);
    chest.rotateX(-k*.1*move);
    neck.rotateX(-k*(.075+move*(.43-.30*under)));
    head.rotateX(-k*(.1+move*(.45-.26*under)));
    neck.rotateY(.43*breath*k);
    head.rotateY(.65*breath*k);

    for (const {side:s,thigh,calf,foot} of sides) {
      const kick=sin(3*a)*s;
      const fold=smoothstep(stroke%1,.33,.625)*(1-smoothstep(stroke%1,.647,.91));
      const hipFlex=lerp(.55+.27*cos(a)*s,lerp(.081+.218*kick,.045+.55*fold,under),move);
      const knee=lerp(1.07+.42*sin(a)*s,lerp(.085+.19*(1+s*sin(3*a-1.08)),.092+1.32*fold,under),move);
      thigh.rotateX(-k*hipFlex);
      // Lead the climb with one knee while both hands reach for the
      // deck. Gather both knees a little on the jump down.
      thigh.rotateX(-leap*(w.ledge?(s>0?1.37:.47):.51));
      thigh.rotateZ(-s*k*lerp(.19+.12*sin(a)*s,-.016+under*.305*fold,move));
      calf.rotateX(k*knee);
      calf.rotateX(leap*(w.ledge?(s>0?1.38:.68):.87));
      foot.rotateX(k*(.19+move*(.48-.28*fold*under)));
    }
    scene.updateMatrixWorld(true);

    for (const {side:s,upper,fore,hand} of sides) {
      const phase=stroke+(s<0?.5:0);
      actor.worldToLocal(upper.getWorldPosition(origin));
      const strokeAt=i=>lerp(sample(crawl,phase,i),sample(pull,stroke,i),under);
      const x=lerp(.215+.159*sin(a),strokeAt(0),move);
      const y=lerp(-.13-.065*cos(a*2),strokeAt(1),move);
      const z=lerp(.228-.158*sin(a),strokeAt(2),move);
      const tilt=.78*push;
      target.set(s*x,y*cos(tilt)-z*sin(tilt),z*cos(tilt)+y*sin(tilt)).add(origin);
      if (w.ledge) target.lerp(zero.set(s*.256,w.ledge.y+.046,w.ledge.z),Math.min(1,brace*2.8));
      else if (leap) target.lerp(zero.set(s*.635,1.28,-.136),leap);
      const recovering=smoothstep(phase%1,.4,.64)*(1-smoothstep(phase%1,.8,1));
      pole.set(s*.39,lerp(-.3,.12+.42*recovering*(1-under),move),-.21).add(origin);
      actor.localToWorld(target);
      actor.localToWorld(pole);
      const reach=Math.min(1,k+1.3*leap);
      solveLimb(upper,fore,hand,target,pole,reach);
      // Extend the hand along its forearm, keeping a relaxed wrist during
      // recovery. The rig uses local +Y for the axis down the fingers.
      fore.getWorldQuaternion(q);
      down.set(0,1,0).applyQuaternion(q);
      target.sub(fore.getWorldPosition(origin)).normalize();
      turn.setFromUnitVectors(down,target);
      turn.multiply(q).premultiply(q.invert());
      hand.quaternion.slerp(turn,reach);
      hand.rotateX(k*(.13+.17*recovering));
      hand.rotateY(k*s*(.78-.36*under));
    }
    scene.updateMatrixWorld(true);
  };
}
