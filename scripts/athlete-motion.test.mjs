import { shootout } from '../src/components/loft/shootout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { players } from '../src/config/foosball.js';
import { goals, PITCH_Y } from '../src/components/loft/goalReplay.js';
import { tableMotion, FIGURE_SCALE, frameCloseUp } from '../src/components/loft/tableMotion.js';
import {makeDrivers as squads} from '../src/components/stadium/playerDrivers.js';
import {createPlayer,keeperIndex} from '../src/components/stadium/playerRig.js';
import {personalize} from '../src/components/stadium/playerAppearance.js';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import { createMotion } from '../src/components/stadium/athleteMotion.js';
import { stadiumBallAt } from '../src/components/stadium/stadiumMotion.js';

async function loadKit(name){
  const bytes=readFileSync(`public/models/${name}.glb`);
  const length=bytes.readUInt32LE(12);
  const json=JSON.parse(bytes.subarray(20,20+length));
  delete json.images;
  delete json.textures;
  json.materials=[{}];
  bytes.write(JSON.stringify(json).padEnd(length),20,length);
  const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  return scene;
}
const keeperSource=await loadKit('keeper');

function contacts() {
  return {
    matrices: [], instanceMatrix: {},
    setMatrixAt(i,matrix) { this.matrices[i] = matrix.clone(); },
  };
}

test('miniature parent transforms preserve the pitch-local skin, gloves and boot shadows', () => {
  const goal = goals.find(g => g.minute === 108);
  const model = squads(), stand = new Group();
  const keeper=createPlayer(keeperSource,model.rigs[keeperIndex],true);
  stand.add(model.mesh,keeper.model);
  const reference = contacts(), underParent = contacts();
  function measure(shadows) {
    const pose = createMotion(tableMotion);
    for (const time of [4.12,4.19,4.25,4.27]) pose(model,shadows,goal,time);
    keeper.update();
    stand.updateMatrixWorld(true);
    keeper.skin.skeleton.update();
    const inverse = stand.matrixWorld.clone().invert();
    const local = keeper.skin.skeleton.bones.map(bone =>
      new Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse));
    for (let i = 0; i < keeper.skin.geometry.attributes.position.count; i += 131) {
      local.push(keeper.skin.getVertexPosition(i,new Vector3()).applyMatrix4(keeper.skin.matrixWorld).applyMatrix4(inverse));
    }
    return local;
  }
  const before = measure(reference);
  stand.position.set(-2.75,7.4,1.55);
  stand.rotation.set(.23,-1.37,.055);
  stand.scale.setScalar(FIGURE_SCALE);
  const after = measure(underParent);
  keeper.dispose();
  before.forEach((v,i)=>assert.ok(v.distanceTo(after[i]) < .0001, 'transformed joint or skin ' + i));
  for (const [i,m] of reference.matrices.entries()) {
    const delta = new Matrix4().copy(underParent.matrices[i]);
    assert.ok(delta.elements.every((n,j)=>Math.abs(m.elements[j]-n)<1e-6));
  }

});

for (const [label, motion] of [['Stadium',undefined],['Table',tableMotion]]) {
  test(label + ' boot and header contacts follow all six replays', () => {
    const model=squads(), animate=createMotion(motion), shadows=contacts();
    const ball=new Vector3(), spot=new Vector3();
    for (const goal of goals) {
      for (const [time,number] of goal.touches) {
        if (!number) continue;
        for (let frame=15;frame>=0;frame--) animate(model,shadows,goal,time-frame/60);
        (motion?.ballAt ?? stadiumBallAt)(goal,time,ball);
        const rig=model.rigs[players.findIndex(p=>p.side===goal.side && p.number===number)];
        const distance = goal.minute===81 && time===3.904
          ? spot.set(0,.132,.11).applyMatrix4(rig.head.matrixWorld).distanceTo(ball)
          : Math.min(...rig.limbs.map(l=>spot.set(0,-.022,.175).applyMatrix4(l.foot.matrixWorld).distanceTo(ball)));
        assert.ok(distance<(motion ? .195 : .153), goal.minute + '′ at ' + time + 's missed by ' + distance);
      }
    }

  });
}

test('a planted foot holds its pitch position during a running stride', () => {
  const model=squads(), shadows=contacts(), animate=createMotion({
    playerAt: (_,i,t,out)=>out.set(4*t,0,2*i),
    ballAt: (_,t,out)=>out.set(4*t+20,.11,0),
  });
  const goal=goals[1], leg=model.rigs[1].limbs[0];
  const prev=new Vector3(), now=new Vector3();
  let longest=0, consecutive=0, lift=0;
  for (let frame=0;frame<120;frame++) {
    animate(model,shadows,goal,frame/60);
    now.setFromMatrixPosition(leg.foot.matrixWorld);
    consecutive=now.y<.09 && now.distanceTo(prev)<.003 ? consecutive+1 : 0;
    longest=Math.max(longest,consecutive);
    lift=Math.max(lift,now.y);
    prev.copy(now);
  }
  assert.ok(longest>=5 && lift>.23, 'needs a support phase and a lifted recovery phase');

});

test('table players are midway between real scale and the original figures',()=>{
  const model=squads();
  for(const rig of model.rigs){
    const height=1.76*1.115*rig.scale/1.055*FIGURE_SCALE;
    assert.ok(height/1.408>.045 && height/1.408<.054);
  }
});

test('miniature runs keep their distance from each other and the cabinet', () => {
  const points = players.map(() => new Vector3());
  for (const goal of [...goals, ...shootout]) {
    for (let t = 0; t < goal.goalTime + 1.9; t += .02) {
      for (const [i, point] of points.entries()) {
        tableMotion.playerAt(goal, i, t, point).multiplyScalar(FIGURE_SCALE);
        assert.ok(Math.abs(point.x) < .713 && Math.abs(point.z) < .36 - .5*FIGURE_SCALE);
        for (let j = 0; j < i; j++) assert.ok(point.distanceTo(points[j]) > .68*FIGURE_SCALE);
      }
    }
  }
});

test('the tabletop close-up keeps every pass and shot in frame, including portrait screens', () => {
  const origin = new Vector3(.42, 6, -.8), target = new Vector3(), ball = new Vector3();
  for (const aspect of [.45, 1, 16/9]) {
    const camera = new PerspectiveCamera(50, aspect, .1, 1000);
    for (const goal of [...goals, ...shootout]) {
      for (let t = 0; t <= goal.goalTime + .55; t += .02) {
        frameCloseUp(camera, target, origin, goal, t);
        camera.updateMatrixWorld();
        tableMotion.ballAt(goal, t, ball).multiplyScalar(FIGURE_SCALE).add(origin);
        ball.y += PITCH_Y;
        ball.project(camera);
        assert.ok(Math.abs(ball.x) < .94 && Math.abs(ball.y) < .82 && ball.z < 1,
          goal.minute + '′ cropped at ' + t + 's');
      }
    }
  }
});

test('shootout boots and the saving glove reach the ball', () => {
  const model = squads(), animate = createMotion(tableMotion), shadows = contacts();
  for (const goal of shootout) {
    for (const save of goal.result === 'SAVE' ? [false,true] : [false]) {
      const time = save ? goal.goalTime : goal.touches[1][0];
      for (let frame=30;frame>=0;frame--) animate(model,shadows,goal,time-frame/60);
      const ball = tableMotion.ballAt(goal,time,new Vector3());
      const index = players.findIndex(p => save ? p.keeper && p.side !== goal.team :
        p.side === goal.team && p.number === goal.scorer);
      const distance = Math.min(...model.rigs[index].limbs.map(limb =>
        (save ? new Vector3(0,-.35,0).applyMatrix4(limb.forearm.matrixWorld)
          : new Vector3(0,-.022,.175).applyMatrix4(limb.foot.matrixWorld)).distanceTo(ball)));
      assert.ok(distance < .205, 'Kick ' + goal.kick + (save ? ' glove ' : ' boot ') + distance);
    }
  }

});

test('first-person keeper GLB clears the chip and lands on the pitch',()=>{
  const model=squads(),animate=createMotion(),shadows=contacts();
  const keeper=createPlayer(keeperSource,model.rigs[keeperIndex],true);
  const goal=goals.find(g=>g.minute===36),ball=new Vector3(),p=new Vector3();
  const {skin}=keeper;
  assert.equal(skin.skeleton.bones.length,24);
  for(let t=9.35;t<10.6;t+=.01){
    animate(model,shadows,goal,t);
    keeper.update();
    keeper.model.updateMatrixWorld(true);
    skin.skeleton.update();
    stadiumBallAt(goal,t,ball);
    let ground=Infinity,clearance=Infinity;
    for(let i=0;i<skin.geometry.attributes.position.count;i++){
      skin.getVertexPosition(i,p).applyMatrix4(skin.matrixWorld);
      ground=Math.min(ground,p.y);
      clearance=Math.min(clearance,p.distanceTo(ball));
    }
    assert.ok(clearance>.132,'ball intersects at '+t);
    assert.ok(ground>-.03 && (t<10.35 || ground<.03),'pitch clearance '+ground+' at '+t);
  }
  keeper.dispose();

});

test('22 distinct GLB skins and independent skeletons follow the table and full-scale actions', async()=>{
  const [arg,fra,gk]=await Promise.all(['argentina','france','argentina-keeper'].map(loadKit));
  const model=squads();
  const team=players.map((p,i)=>{
    const instance=createPlayer(p.side===1?(p.keeper?gk:arg):(p.keeper?keeperSource:fra),model.rigs[i],p.keeper);
    instance.release=personalize(instance.skin,i,p.keeper);
    return instance;
  });
  assert.equal(new Set(team.map(p=>p.skin.skeleton.bones[0])).size,22);
  const faces=new Set();
  let triangles=0;
  for(const {skin} of team){
    const pos=skin.geometry.attributes.position;
    let signature=0;
    for(let i=0;i<pos.count;i++)if(pos.getY(i)>1.5)signature+=pos.getZ(i);
    faces.add(signature);
    triangles+=skin.geometry.index.count/3;
  }
  assert.equal(faces.size,22);
  assert.ok(triangles<250000);
  const ball=new Vector3(),vertex=new Vector3(),shadows=contacts();
  for(const motion of [undefined,tableMotion]){
    const pose=createMotion(motion);
    for(const goal of motion?[...goals,...shootout]:goals){
      const events=goal.touches.filter(t=>t[1]);
      if(goal.result==='SAVE')events.push([goal.goalTime,0]);
      for(const [time,number] of events){
        const slot=players.findIndex(p=>number?p.side===(goal.team??goal.side)&&p.number===number:p.keeper&&p.side!==goal.team);
        for(let frame=20;frame>=0;frame--)pose(model,shadows,goal,time-frame/60);
        const player=team[slot],skin=player.skin;
        player.update();
        player.model.updateMatrixWorld(true);
        skin.skeleton.update();
        (motion?.ballAt??stadiumBallAt)(goal,time,ball);
        const header=goal.minute===81&&time===3.904;
        let nearest=Infinity;
        const pos=skin.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          if(number && (header?pos.getY(i)<1.5:pos.getY(i)>.13))continue;
          if(!number && Math.abs(pos.getX(i))<.32)continue;
          skin.getVertexPosition(i,vertex).applyMatrix4(skin.matrixWorld);
          nearest=Math.min(nearest,vertex.distanceTo(ball));
        }
        assert.ok(nearest < (motion ? .18 : .15),goal.minute+' at '+time+' missed '+nearest);
      }
    }
  }
  team.forEach(p=>{p.release();p.dispose()});
});

test('keepers bend on recovery and stop sliding after the dive in both directions',()=>{
  const team=squads(),animate=createMotion(),shadows=contacts();
  for(const goal of [...goals,...shootout]){
    const index=players.findIndex(p=>p.keeper && p.side!==(goal.team??goal.side));
    const {root,trunk,limbs}=team.rigs[index];
    const pose=dt=>animate(team,shadows,goal,goal.diveStart+dt);
    pose(.4);
    const support=limbs.find(l=>l.sign===goal.side*goal.diveDirection);
    const knee=support.shin.quaternion.clone();
    const elbow=limbs[1].forearm.quaternion.clone();
    pose(.85);
    const chest=trunk.quaternion.clone();
    pose(1.8);
    assert.ok(chest.angleTo(trunk.quaternion)>.25);
    assert.ok(knee.angleTo(support.shin.quaternion)>.18);
    assert.ok(elbow.angleTo(limbs[1].forearm.quaternion)>.25);
    const hip=root.position.clone();
    pose(2.25);
    assert.ok(hip.distanceTo(root.position)<.02);
  }
});

test('captured strides and mirrored finishes give normalized, repeatable poses after seeking',()=>{
  const model=squads(), animate=createMotion(), shadows=contacts();
  for(const goal of [...goals,...shootout]){
    const i=players.findIndex(p=>p.side===(goal.team??goal.side) && p.number===goal.scorer);
    const rig=model.rigs[i];
    const time=goal.touches.at(-4)[0]-.17;
    const read=()=>{
      animate(model,shadows,goal,time);
      return [rig.trunk,...rig.limbs.flatMap(l=>[l.arm,l.forearm,l.thigh,l.shin,l.foot])]
        .map(bone=>bone.quaternion.clone());
    };
    const first=read();
    animate(model,shadows,goal,goal.goalTime);
    read().forEach((q,j)=>{
      assert.ok(Math.abs(q.length()-1)<1e-6);
      assert.ok(q.angleTo(first[j])<1e-6);
    });
  }
});

import { llorisReplay } from '../src/components/stadium/replays.js';
import { runnerView } from '../src/components/stadium/runnerCamera.js';

test('stoppage time POV keeps Messi in view and tips the ball over with the left glove',()=>{
  const r=llorisReplay,g=r.goal, model=squads(), animate=createMotion(r);
  assert.equal(g.before,g.after);
  assert.equal(r.eyeIndex,keeperIndex);
  const keeper=createPlayer(keeperSource,model.rigs[r.eyeIndex],true);
  const {skin}=keeper, ball=new Vector3(), vertex=new Vector3();
  const camera=new PerspectiveCamera();
  for(const aspect of [.48,1,1.78]){
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    for(let f=0;f<=120;f++){
      const t=g.goalTime-.01*f;
      runnerView(camera,g,t,{yaw:0,pitch:0});
      camera.updateMatrixWorld();
      stadiumBallAt(g,t,ball).project(camera);
      assert.ok(Math.max(Math.abs(ball.x),Math.abs(ball.y),Math.abs(ball.z))<1);
    }
  }
  animate(model,contacts(),g,g.goalTime);
  keeper.update();
  keeper.model.updateMatrixWorld(true);
  skin.skeleton.update();
  stadiumBallAt(g,g.goalTime,ball);
  let nearest=Infinity;
  for(let i=0;i<skin.geometry.attributes.position.count;i++){
    if(skin.geometry.attributes.position.getX(i)<.32)continue;
    skin.getVertexPosition(i,vertex).applyMatrix4(skin.matrixWorld);
    nearest=Math.min(nearest,vertex.distanceTo(ball));
  }
  assert.ok(Math.abs(nearest-.132)<.015,'glove to ball centre '+nearest);
  stadiumBallAt(g,g.goalTime+.22,ball);
  assert.ok(ball.x>52.5 && ball.y>2.44+.132);
  keeper.dispose();
});

import { martinezReplay, replayById, nextReplay } from '../src/components/stadium/replays.js';
test('Martínez closes down Kolo Muani and deflects the shot with his left boot',async()=>{
  const r=martinezReplay,g=r.goal, model=squads(), animate=createMotion(r);
  assert.equal(replayById('martinez'),r);
  assert.equal(nextReplay(r).id,'pk1');
  assert.equal(g.before,g.after);
  const keeper=createPlayer(await loadKit('argentina-keeper'),model.rigs[r.eyeIndex],true);
  const {skin}=keeper, ball=new Vector3(), vertex=new Vector3();
  animate(model,contacts(),g,g.goalTime);
  keeper.update();
  keeper.model.updateMatrixWorld(true);
  skin.skeleton.update();
  stadiumBallAt(g,g.goalTime,ball);
  let nearest=Infinity;
  for(let i=0;i<skin.geometry.attributes.position.count;i++){
    const a=skin.geometry.attributes.position;
    if(a.getX(i)<0 || a.getY(i)>.16)continue;
    skin.getVertexPosition(i,vertex).applyMatrix4(skin.matrixWorld);
    nearest=Math.min(nearest,vertex.distanceTo(ball));
  }
  assert.ok(Math.abs(nearest-.132)<.015,'boot to ball centre '+nearest);
  const camera=new PerspectiveCamera();
  for(const aspect of [.48,1,1.78]){
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    for(let f=0;f<=440;f++){
      const t=g.goalTime+(f-410)*.01;
      runnerView(camera,g,t,{yaw:0,pitch:0});
      camera.updateMatrixWorld();
      stadiumBallAt(g,t,ball).project(camera);
      assert.ok(Math.max(Math.abs(ball.x),Math.abs(ball.y),Math.abs(ball.z))<1,'lost ball at '+t);
    }
  }
  assert.ok(stadiumBallAt(g,g.goalTime+.4,ball).x>-43);
  keeper.dispose();
});

import {quarterKicks} from '../src/components/stadium/quarter.js';
test('both quarter-final penalty saves meet the correct glove',async()=>{
  const source=await loadKit('argentina-red-keeper');
  for(const i of [0,2]){
    const r=quarterKicks[i],g=r.goal,model=squads(), animate=createMotion(r);
    const keeper=createPlayer(source,model.rigs[0],true);
    animate(model,contacts(),g,g.goalTime);
    keeper.update();
    keeper.model.updateMatrixWorld(true);
    const {skin}=keeper,vertex=new Vector3();
    skin.skeleton.update();
    const ball=stadiumBallAt(g,g.goalTime,new Vector3());
    let nearest=Infinity;
    for(let j=0;j<skin.geometry.attributes.position.count;j++){
      if(skin.geometry.attributes.position.getX(j)*g.diveDirection<.32)continue;
      skin.getVertexPosition(j,vertex).applyMatrix4(skin.matrixWorld);
      nearest=Math.min(nearest,vertex.distanceTo(ball));
    }
    assert.ok(Math.abs(nearest-.132)<.016,"glove to ball centre "+nearest);
    keeper.dispose();
  }
});
