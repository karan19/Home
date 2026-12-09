import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { players } from '../../config/foosball.js';
import { stadiumBallAt, stadiumPlayerAt } from './stadiumMotion.js';

const { smoothstep, clamp, lerp } = MathUtils;
const { sin, cos, PI, atan2, hypot } = Math;
const windowAt = (t, a, b, c, d) => smoothstep(t,a,b) * (1-smoothstep(t,c,d));

// Solve the two leg segments in the sagittal plane, holding the boot level
// on the planted portion of a stride and angling the toe on the recovery.
function leg(limb, down, forward, toe, spread, twist) {
  const a=.445, b=.439;
  const r=clamp(hypot(down,forward),.16,a+b-.0001);
  const hip=-atan2(forward,down)-Math.acos((r*r+a*a-b*b)/(2*r*a));
  const knee=PI-Math.acos((a*a+b*b-r*r)/(2*a*b));
  limb.thigh.rotation.set(hip,0,limb.sign*spread,'ZXY');
  limb.shin.rotation.x=knee;
  limb.foot.rotation.set(toe-hip-knee, twist, -limb.sign*spread, 'XYZ');
}

export function createMotion({playerAt=stadiumPlayerAt, ballAt=stadiumBallAt, paceScale=1, miniature=false} = {}) {
  const pitchFromWorld=new Matrix4();
  const position=new Vector3(), before=new Vector3(), after=new Vector3(), ball=new Vector3();
  const boot=new Vector3(), strike=new Vector3(), shadow=new Matrix4();
  const down=new Vector3(0,-1,0), aimGlove=new Quaternion(), toGlove=new Vector3();
  const phases=players.map(()=>({
    angle:0, phase:0, feet:[{anchor:new Vector3()},{anchor:new Vector3()}],
  }));
  let lastGoal, lastTime;
  return function pose(squads, shadows, goal, t) {
    if (lastGoal === goal && t === lastTime) return;
    const reset=lastGoal!==goal || t<lastTime || t-lastTime>.14;
    const dt=reset?0:Math.min(t-lastTime,.12);
    lastGoal=goal;
    lastTime=t;
    squads.update(goal.minute);
    // Motion and shadow coordinates belong to the pitch. The skin matrices
    // include its transformed ancestors, even on the miniature table.
    squads.mesh.updateWorldMatrix(true,false);
    pitchFromWorld.copy(squads.mesh.matrixWorld).invert();
    ballAt(goal,t,ball);
    for (let i=0;i<players.length;i++) {
      const p=players[i], rig=squads.rigs[i], state=phases[i];
      const {root,trunk,head,scale}=rig;
      const attack=p.side===(goal.team ?? goal.side);
      const saving=p.keeper && !attack;
      const scorer=attack && p.number===goal.scorer;
      playerAt(goal,i,t,position);
      playerAt(goal,i,t-.13,before);
      playerAt(goal,i,t+.13,after);
      const dx=after.x-before.x, dz=after.z-before.z;
      const speed=hypot(dx,dz)/.26;
      const effectiveSpeed=speed*paceScale;
      const run=smoothstep(effectiveSpeed,1,6.8);
      const pace=smoothstep(effectiveSpeed,.08,1.3);
      const toBall=atan2(ball.x-position.x,ball.z-position.z);
      let contact;
      if (attack) {
        for (const touch of goal.touches) {
          if (touch[1]===p.number && Math.abs(t-touch[0])<.42 &&
            (!contact || Math.abs(t-touch[0])<Math.abs(t-contact[0]))) contact=touch;
        }
      }
      const since=contact?t-contact[0]:1;
      const header=contact && goal.minute===81 && contact[0]===3.904;
      const volley=contact && goal.minute===81 && contact[0]===6.427;
      const shot=contact && goal.touches.at(-4)===contact;
      const control=contact && goal.touches[goal.touches.indexOf(contact)+1]?.[1]===p.number;
      const power=control ? .15 : shot ? 1 : .62;
      const action=windowAt(since,shot?-.4:-.31,-.157,.092,shot ? .405 : .31);
      const load=windowAt(since,-.375,-.192,-.164,-.008);
      const drive=windowAt(since,0,.105,.12,.365);

      const dive=saving?smoothstep(t,goal.diveStart,goal.diveStart+(goal.minute === 80 ? .42 : .51)):0;
      const prep=saving?windowAt(t,goal.diveStart-.76,goal.diveStart-.28,goal.diveStart,goal.diveStart+.3):0;
      const celebrate=scorer && goal.scored!==false;
      const cheer=celebrate?smoothstep(t,goal.goalTime+.06,goal.goalTime+.61):0;
      const leap=header ? .16*action : celebrate ? .21*windowAt(t-goal.goalTime,.28,.57,.59,.9):0;
      const focus=saving?0:smoothstep(effectiveSpeed,.36,2.4);
      let desired=atan2(lerp(sin(toBall),dx/(hypot(dx,dz)||1),focus),
        lerp(cos(toBall),dz/(hypot(dx,dz)||1),focus));
      if (saving) desired=-goal.side*PI/2;
      let footSign=1, reach=.37, height=.085;
      if (contact) {
        playerAt(goal,i,contact[0],boot);
        ballAt(goal,contact[0],strike);
        const aim=atan2(strike.x-boot.x,strike.z-boot.z);
        footSign=goal.minute===23 || goal.minute===108 && scorer ? 1 : -1;
        const diff=aim-footSign*.16-desired;
        desired+=action*atan2(sin(diff),cos(diff));
        reach=hypot(strike.x-boot.x,strike.z-boot.z)/scale-(miniature ? .313 : .266);
        height=clamp(strike.y/scale-.007,.08,.81);
      }
      const turn=desired-state.angle;
      state.angle=reset?desired:state.angle+atan2(sin(turn),cos(turn))*(1-Math.exp(-dt*(10+19*action)));
      // Frequency rises from walking to sprinting. Ground contact gets
      // shorter as speed rises, leaving a flight phase between footfalls.
      const cadence=clamp(effectiveSpeed/(.96+.38*effectiveSpeed),0,2.48);
      state.phase=reset?(i*.317)%1:(state.phase+dt*cadence)%1;
      const stance=clamp((.46+.29*run)*cadence/Math.max(speed,.1),.165,.55);
      const amplitude=clamp(speed*stance/Math.max(.1,2*cadence),0,.39)*pace;
      const wave=cos(state.phase*2*PI+PI*(.5-stance));
      const hipTurn=(load-drive)*power*footSign;
      const landing=saving?smoothstep(t,goal.diveStart+.21,goal.diveStart+.68):0;
      let hips=.945-.065*run+.048*run*wave*wave-.13*prep-.067*action;
      const yawCos=cos(state.angle), yawSin=sin(state.angle);
      for (let j=0;j<2;j++) {
        const foot=state.feet[j], side=rig.limbs[j].sign;
        const cycle=(state.phase+(side===1?0:.5))%1;
        const swing=clamp((cycle-stance)/(1-stance),0,1);
        const strikeLeg=side===footSign && !header;
        const kick=strikeLeg?action:0, plant=header?0:action-kick;
        const onPitch=cycle<stance && pace>.1 && kick<.01;
        const rear=Math.sin(PI*swing);
        const recovery=rear*rear*(1.32-.68*swing);
        let forward=amplitude*(1-2*Math.min(cycle/stance,1)+2*smoothstep(swing,.12,.95))
          -.14*run*sin(2*PI*swing);
        let lateral=.034+.14*prep;
        const standingFoot=plant>.79 && since>-.15 && since<.13;
        if (standingFoot || onPitch) {
          // Store a stance in pitch coordinates, then invert the pelvis yaw
          // each frame. A planted boot stays in place even while turning.
          if (reset || !foot.planted || foot.support!==standingFoot) {
            const x=side*(.097+lateral)*scale;
            const z=(standingFoot ? clamp(-since*speed,-.22,.27) : forward)*scale;
            foot.anchor.set(position.x+x*yawCos+z*yawSin,0,position.z+z*yawCos-x*yawSin);
          }
          const x=(foot.anchor.x-position.x)/scale, z=(foot.anchor.z-position.z)/scale;
          forward=clamp(x*yawSin+z*yawCos,-.40,.40);
          lateral=clamp(side*(x*yawCos-z*yawSin)-.097,-.085,.20);
        }
        foot.planted=standingFoot || onPitch;
        foot.support=standingFoot;
        const lift=pace*recovery*(.085+.305*run);
        if (!standingFoot) forward=lerp(forward,.07,plant);
        const swingZ=reach-(reach+.12+.39*power)*load+.22*drive*power;
        foot.forward=lerp(forward,swingZ,kick);
        foot.lateral=lerp(lateral,.004,kick);
        foot.toe=lerp(.78*recovery*run*(1-plant),.85*load*power-.18*drive,kick);
        foot.height=lerp(.079+lift*(1-plant),height+.40*load*power+.33*drive*power,kick);
        foot.height=Math.max(foot.height,.079+.205*Math.max(0,sin(foot.toe)));
        foot.twist=side*(.075+kick*(1-power)*.41);
        // Stay within leg reach as the weight transfers over the support boot.
        const rise=Math.sqrt(Math.max(0,.88**2-foot.forward**2-foot.lateral**2));
        hips=Math.min(hips,foot.height+rise);
      }
      root.scale.setScalar(scale);
      root.position.set(position.x,scale*lerp(hips+leap+.155*sin(dive*PI),.231,landing),position.z);
      if (saving && miniature && goal.minute===108) {
        // The miniature's rebound is lower and closer than the stadium shot.
        const crouch=windowAt(t,3.91,4.24,4.29,4.56);
        hips-=.15*crouch;
        root.position.y-=.15*crouch*scale;
        root.position.z-=.12*goal.diveDirection*crouch;
      }
      root.rotation.set(goal.diveDirection*dive*1.49,state.angle,0,'XYZ');
      trunk.rotation.set((.05+.18*run+.21*prep-.13*cheer+.13*drive*power-(volley ? .29 : .06)*action)*(1-dive),
        -.145*wave*pace*(1-action)+.36*hipTurn, .04*wave*pace+.105*footSign*action);
      head.rotation.set(-.63*trunk.rotation.x+.11*action,
        clamp(atan2(sin(toBall-state.angle),cos(toBall-state.angle)),-.86,.86)*(1-dive),0);
      for (let j=0;j<2;j++) {
        const limb=rig.limbs[j], foot=state.feet[j], side=limb.sign;
        const down=hips-foot.height;
        leg(limb,lerp(hypot(down,foot.lateral),.832-.12*side,dive),lerp(foot.forward,.078*side,dive),
          foot.toe*(1-dive),lerp(atan2(foot.lateral,Math.max(.09,down)),.016,dive),foot.twist);
        const armSwing=side*wave*pace;
        const balance=(side===footSign ? .36 : .92)*power*action;
        const liftArm=lerp(.14+.11*run+.33*prep+balance,1.96+.095*sin(t*5+side),cheer);
        const pump=.14+.24*run+(.27+.56*run)*armSwing-.24*prep;
        limb.arm.rotation.set(lerp(lerp(pump,-.42*side*hipTurn,action),-.25,dive),0,
          side*lerp(liftArm,2.84+.24*landing,dive),'ZXY');
        limb.forearm.rotation.x=lerp(-.23-.34*pace-.80*run-.16*armSwing,-.14,Math.max(dive,cheer,.74*action));
      }
      // The two saves contact different heights. Orient the nearest glove
      // toward the interception point, keeping the upper arm at full length.
      if (saving && (goal.minute===108 || goal.minute===80 || goal.result==='SAVE')) {
        const rebound=goal.minute===108;
        const targetTime=rebound?4.27:goal.goalTime-(goal.kick ? 0 : .047);
        const weight=windowAt(t-targetTime,-.22,-.03,.014,.26);
        if (weight>0) {
          const limb=rig.limbs[rebound || miniature ? 1 : 0];
          ballAt(goal,targetTime,toGlove);
          toGlove.applyMatrix4(squads.mesh.matrixWorld);
          trunk.worldToLocal(toGlove).sub(limb.arm.position).normalize();
          aimGlove.setFromUnitVectors(down,toGlove);
          limb.arm.quaternion.slerp(aimGlove,weight);
          limb.forearm.rotation.x*=1-weight;
        }
      }
      // One diffuse shadow beneath the body and two tighter boot contacts.
      root.updateMatrixWorld(true);
      shadow.makeScale(1.35,1,.81+dive).setPosition(position.x,.013,position.z);
      shadows.setMatrixAt(i*3,shadow);
      for (let j=0;j<2;j++) {
        boot.setFromMatrixPosition(rig.limbs[j].foot.matrixWorld).applyMatrix4(pitchFromWorld);
        const size=clamp(.52-.82*boot.y,0,.48);
        shadow.makeScale(size,1,size).setPosition(boot.x,.016,boot.z);
        shadows.setMatrixAt(i*3+1+j,shadow);
      }
    }
    shadows.instanceMatrix.needsUpdate=true;
  };
}
