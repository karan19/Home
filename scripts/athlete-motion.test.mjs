import { shootout } from '../src/components/loft/shootout.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { players } from '../src/config/foosball.js';
import { goals, PITCH_Y } from '../src/components/loft/goalReplay.js';
import { tableMotion, FIGURE_SCALE, frameCloseUp } from '../src/components/loft/tableMotion.js';
import { makeSquads } from '../src/components/stadium/athleteKit.js';
import { createMotion } from '../src/components/stadium/athleteMotion.js';
import { stadiumBallAt } from '../src/components/stadium/stadiumMotion.js';

// Exercise the real joints and skin on the CPU. Canvas is only used to paint kits.
function squads() {
  const previous = globalThis.document;
  const ctx = new Proxy({}, { get: () => () => {} });
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try { return makeSquads(); }
  finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

function contacts() {
  return {
    matrices: [], instanceMatrix: {},
    setMatrixAt(i,matrix) { this.matrices[i] = matrix.clone(); },
  };
}

test('miniature parent transforms preserve the pitch-local skin, gloves and boot shadows', () => {
  const goal = goals.find(g => g.minute === 108);
  const model = squads(), stand = new Group();
  stand.add(model.mesh);
  const reference = contacts(), underParent = contacts();
  function measure(shadows) {
    const pose = createMotion(tableMotion);
    for (const time of [4.12,4.19,4.25,4.27]) pose(model,shadows,goal,time);
    stand.updateMatrixWorld(true);
    model.mesh.skeleton.update();
    const inverse = stand.matrixWorld.clone().invert();
    const local = model.mesh.skeleton.bones.map(bone =>
      new Vector3().setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverse));
    for (let i = 0; i < model.mesh.geometry.attributes.position.count; i += 131) {
      local.push(model.mesh.getVertexPosition(i,new Vector3()));
    }
    return local;
  }
  const before = measure(reference);
  stand.position.set(-2.75,7.4,1.55);
  stand.rotation.set(.23,-1.37,.055);
  stand.scale.setScalar(FIGURE_SCALE);
  const after = measure(underParent);
  before.forEach((v,i)=>assert.ok(v.distanceTo(after[i]) < .0001, 'transformed joint or skin ' + i));
  for (const [i,m] of reference.matrices.entries()) {
    const delta = new Matrix4().copy(underParent.matrices[i]);
    assert.ok(delta.elements.every((n,j)=>Math.abs(m.elements[j]-n)<1e-6));
  }
  model.dispose();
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
    model.dispose();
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
  model.dispose();
});

test('miniature runs keep their distance from each other and the cabinet', () => {
  const points = players.map(() => new Vector3());
  for (const goal of [...goals, ...shootout]) {
    for (let t = 0; t < goal.goalTime + 1.9; t += .02) {
      for (const [i, point] of points.entries()) {
        tableMotion.playerAt(goal, i, t, point).multiplyScalar(FIGURE_SCALE);
        assert.ok(Math.abs(point.x) < .713 && Math.abs(point.z) < .355);
        for (let j = 0; j < i; j++) assert.ok(point.distanceTo(points[j]) > .043);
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
  model.dispose();
});
