import {quarterGoals,quarterKicks,quarterShirt} from '../stadium/quarter';
import {replayFor} from '../stadium/replays';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useGLTF, useProgress } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { Bone, MathUtils, Matrix4, Skeleton, Vector3 } from 'three';
import { players, rods, gripCenter, rodHeight } from '../../config/foosball';
import { TableReplayContext } from './TableReplayContext';
import { shootout, advanceKick } from './shootout';
import FoosballBase from './FoosballBase';
import FoosballPitch from './FoosballPitch';
import ReplayScore from './ReplayScore';
import { paintedHead, tableParts } from './foosballParts';
import { jerseyAtlas, matchPlate } from './foosballFinish';
import { foldTime, replayBlend, shaftScale, stadiumStage, DECK_LIFT, tableZoom, frameTable, goals, goalPicker, START, PITCH_Y, BALL_RADIUS } from './goalReplay';
import { FIGURE_SCALE, MATCH_RADIUS, tableMotion, frameCloseUp } from './tableMotion';

const nedGoals=quarterGoals.map(r=>r.goal), nedKicks=quarterKicks.map(r=>r.goal);
const TableMatch = React.lazy(() => import('./TableMatch'));
const { lerp, smoothstep } = MathUtils;

function makeLineup() {
  const bones = players.map(({ x, z, team, number }) => {
    const bone = new Bone();
    bone.name = team + number;
    bone.position.set(x, rodHeight, z);
    bone.updateMatrixWorld();
    return bone;
  });
  const skeleton = new Skeleton(bones);
  const faces = players.map(p => new Matrix4().makeRotationY(p.side * Math.PI / 2).setPosition(0, 1.045 - rodHeight, 0));
  const matrix = new Matrix4(), point = new Vector3();
  const startBall = new Vector3(.008, PITCH_Y + BALL_RADIUS, .043);
  const ground = new Matrix4().makeRotationX(-Math.PI / 2);
  const shadow = (mesh, i, x, z, width) => {
    matrix.makeScale(width, width, 1).premultiply(ground);
    mesh.setMatrixAt(i, matrix.setPosition(x, PITCH_Y + .0005, z));
  };

  function draw(state, heads, shadows, ball, shafts, toys, squad, deck, handle) {
    const { goal, blend } = state;
    const time = state.seconds ?? START;
    const extension = shaftScale(goal, state.folding ?? time);
    handle.position.z = gripCenter + .046 * (1 - extension);
    shafts.visible = extension > .001;
    shafts.children.forEach((half, i) => {
      half.scale.z = .5 * extension;
      half.position.z = (i ? 1 : -1) * .395 * (1 - half.scale.z);
    });

    // Put away the carvings before the players emerge. No moving rods
    // intersect a footballer, even when the user skips or cancels a goal.
    const size = 1 - smoothstep(blend, 0, .17);
    deck.position.y = DECK_LIFT * stadiumStage(blend, 'lift');
    toys.visible = size > .001;
    if (squad) {
      squad.visible = blend > .61;
      squad.position.y = PITCH_Y - .13 * (1 - smoothstep(blend, .61, 1));
    }
    if (toys.visible) {
      bones.forEach((bone, i) => {
        bone.position.y = lerp(PITCH_Y, rodHeight, size);
        bone.scale.setScalar(size);
        bone.updateMatrix();
        heads.setMatrixAt(i, matrix.multiplyMatrices(bone.matrix, faces[i]));
        shadow(shadows, i+1, bone.position.x, bone.position.z, .106 * size);
      });
      heads.instanceMatrix.needsUpdate = true;
    }

    tableMotion.ballAt(goal, time, point).multiplyScalar(FIGURE_SCALE);
    point.y += PITCH_Y;
    const radius = lerp(BALL_RADIUS, MATCH_RADIUS, blend);
    ball.scale.setScalar(radius / BALL_RADIUS);
    ball.position.lerpVectors(startBall, point, blend);
    ball.rotation.set((ball.position.z - startBall.z) / radius, 0, -(ball.position.x - startBall.x) / radius);
    shadow(shadows, 0, ball.position.x, ball.position.z, 3.2 * radius);
    shadows.count = toys.visible ? players.length + 1 : 1;
    shadows.instanceMatrix.needsUpdate = true;
  }
  return { skeleton, bones, draw };
}

export default function FinalTable() {
  const { scene } = useGLTF('/models/loft-foosball/wooden-player.glb');
  const { camera, controls } = useThree();
  const handle = useRef();
  const root = useRef(), heads = useRef(), ball = useRef(), shafts = useRef();
  const shadows = useRef(), toys = useRef(), squad = useRef(), deck = useRef();
  const setTable = React.useContext(TableReplayContext);
  const [loaded, setLoaded] = useState(false);
  const [quarter,setQuarter]=useState(false);
  const pickFinal=useMemo(()=>goalPicker(),[]);
  const pickQuarter=useMemo(()=>goalPicker(Math.random,nedGoals),[]);
  const pickGoal=()=>playback.current.goal.quarter?pickQuarter():pickFinal();
  const playback = useRef({ goal: goals[0], seconds: null, folding: null, blend: 0, dirty: true, focused: false, paused: false, closeUp:false });
  const tablePreview = useRef(new URLSearchParams(window.location.search).get('view') === 'final');
  const lineup = useMemo(makeLineup, []);
  const parts = useMemo(() => ({
    ...tableParts(), head: paintedHead(scene.children[0].geometry),

  }), [scene]);
  useEffect(() => {
    // Refresh the shadow instances even when a hot reload rebuilds an idle table.
    playback.current.dirty = true;
    return () => {
      Object.values(parts).forEach(part => part.dispose());
      lineup.skeleton.dispose();
    };
  }, [parts, lineup]);

  const jerseys=useMemo(()=>jerseyAtlas(quarter,quarter?quarterShirt:undefined),[quarter]);
  useEffect(()=>()=>jerseys.dispose(),[jerseys]);
  const plate=useMemo(()=>matchPlate(quarter),[quarter]);
  useEffect(()=>()=>plate.dispose(),[plate]);

  function stop() {
    if (playback.current.focused) tableZoom(camera, 1);
    Object.assign(playback.current, {seconds:null, folding:null, focused:false, dirty:true, paused:false, closeUp:false});
    setTable(null);
  }

  useEffect(() => {
    const escape = event => { if (event.key === 'Escape') stop(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [setTable]);

  function updateDock() {
    const state = playback.current;
    const kicks=state.goal.quarter?nedKicks:shootout;
    setTable({
      quarter:!!state.goal.quarter,total:kicks.length,
      switchMatch:ned=>playTable(ned?nedGoals[0]:goals[0]),
      replay: replayFor(state.goal),
      shootout: () => playTable(kicks[0]), kick: state.goal.kick, finalScore: kicks.at(-1).after,
      paused: state.paused, ended: state.seconds == null, closeUp: state.closeUp, stop,
      zoom() {
        state.closeUp = !state.closeUp;
        if (state.seconds == null && state.closeUp) return playTable(state.goal.kick ? kicks[0] : state.goal);
        if (state.closeUp) followBall(state);
        else frameTable(camera, controls, root.current.getWorldPosition(center), true, playback.current.seconds!=null);
        updateDock();
      },
      toggle() {
        if (state.seconds == null) return playTable(state.goal.kick ? kicks[0] : state.goal);
        state.paused = !state.paused;
        updateDock();
      },
      next: () => playTable(pickGoal()),
    });
  }

  function playTable(goal) {
    setLoaded(true);
    setQuarter(!!goal.quarter);
    const seconds = playback.current.blend === 1 ? 0 : START;
    Object.assign(playback.current, {goal, seconds, folding:null, focused:true, paused:false, dirty:true});
    if (controls && !playback.current.closeUp) frameTable(camera, controls, root.current.getWorldPosition(center), true, playback.current.seconds!=null);
    updateDock();
  }

  function toggleHandle(event) {
    event.stopPropagation();
    if (event.delta > 4) return;
    const state = playback.current;
    if (state.seconds == null || state.folding != null) {
      playTable(pickGoal());
      return;
    }
    state.folding = foldTime(state.goal, state.seconds);
    if(controls) frameTable(camera,controls,root.current.getWorldPosition(center),true);
    state.paused = false;
    state.closeUp = false;
    setTable(null);
  }

  const center = useMemo(() => new Vector3(), []);
  const aspect = useRef(camera.aspect);
  function followBall({goal, seconds}) {
    frameCloseUp(camera, controls.target, deck.current.getWorldPosition(center), goal, seconds);
    controls.update();
  }

  useEffect(() => {
    if (!controls) return;
    // Give the viewer control immediately if they start orbiting or zooming.
    const freeCamera = () => {
      if (!playback.current.closeUp) return;
      playback.current.closeUp = false;
      updateDock();
    };
    controls.addEventListener('start', freeCamera);
    const wheel = event => { if (event.target === controls.domElement) freeCamera(); };
    window.addEventListener('wheel', wheel, true);
    return () => {
      controls.removeEventListener('start', freeCamera);
      window.removeEventListener('wheel', wheel, true);
    };
  }, [controls]);

  useFrame((_, delta) => {
    const state = playback.current;
    if (aspect.current !== camera.aspect) {
      aspect.current = camera.aspect;
      if (state.focused && controls) {
        if (state.closeUp) followBall(state);
        else frameTable(camera, controls, root.current.getWorldPosition(center), true, playback.current.seconds!=null);
      }
    }
    if (state.focused && controls && camera.position.distanceTo(root.current.getWorldPosition(center)) > Math.max(7, 2.5 / camera.aspect)) stop();
    if (tablePreview.current && controls && !useProgress.getState().active) {
      tablePreview.current = false;
      state.focused = true;
      frameTable(camera, controls, root.current.getWorldPosition(center), true, playback.current.seconds!=null);
    }
    if ((state.seconds == null || state.paused) && !state.dirty) return;
    // The first replay may still be fetching the rig. Wait for its mount
    // before starting the clock, so the opening pass can never be skipped.
    if (state.folding != null) {
      state.folding += Math.min(delta, .1) * 1.6;
      if (state.folding >= state.goal.end) state.seconds = state.folding = null;
    } else if (state.seconds != null && !state.paused && squad.current) {
      state.seconds += Math.min(delta, .1);
      if (advanceKick(state,state.goal.quarter?nedKicks:shootout)) updateDock();
      if (state.seconds >= state.goal.end) {
        state.seconds = null;
        if (state.focused && controls) {
          state.closeUp = false;
          frameTable(camera, controls, center, true);
        }
        updateDock();
      }
    }
    state.blend = replayBlend(state.goal, state.folding ?? state.seconds ?? START);
    lineup.draw(state, heads.current, shadows.current, ball.current, shafts.current, toys.current, squad.current, deck.current, handle.current);
    if (state.closeUp && state.seconds != null) followBall(state);
    state.dirty = false;
  }, -2);

  return <group ref={root} name="Lusail_2022">
    <FoosballBase />
    <group ref={deck} name="Rising_pitch">
      <FoosballPitch ballRef={ball} shadowsRef={shadows} />
      {loaded && <Suspense fallback={null}>
        <TableMatch quarter={quarter} playback={playback} squadRef={squad} />
      </Suspense>}
      <ReplayScore playback={playback} />
    </group>
    <mesh geometry={parts.body} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={.53}/>
    </mesh>
    <mesh geometry={parts.metal}>
      <meshStandardMaterial vertexColors metalness={.34} roughness={.28}/>
    </mesh>
    <group ref={shafts}>
      {[-1, 1].map(side => <mesh key={side} geometry={parts.shafts}>
        <meshStandardMaterial vertexColors metalness={.34} roughness={.28}/>
      </mesh>)}
    </group>
    <group ref={toys}>
      {lineup.bones.map(bone => <primitive key={bone.name} object={bone} />)}
      <skinnedMesh geometry={parts.figures} skeleton={lineup.skeleton} frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={.53}/>
      </skinnedMesh>
      <skinnedMesh geometry={parts.shirts} skeleton={lineup.skeleton} frustumCulled={false}>
        <meshStandardMaterial map={jerseys} emissiveMap={jerseys} emissive="white" emissiveIntensity={.35} roughness={.58}/>
      </skinnedMesh>
      <instancedMesh ref={heads} args={[parts.head, undefined, players.length]} frustumCulled={false} name="Carved_Players">
        <meshStandardMaterial vertexColors roughness={.64}/>
      </instancedMesh>
    </group>
    {[-1, 1].map(side => <mesh key={side} position={[0, .934, side * .4455]} rotation-y={side < 0 ? Math.PI : 0}>
      <planeGeometry args={[.42, .045]}/>
      <meshStandardMaterial map={plate} emissiveMap={plate} emissive="white" emissiveIntensity={.45} roughness={.48}/>
    </mesh>)}
    <group name="Stadium_toggle" ref={handle} position={[rods[0].x, rodHeight, gripCenter]}>
      <mesh geometry={parts.handle}>
        <meshStandardMaterial vertexColors metalness={.26} roughness={.36}/>
      </mesh>
      {/* A little extra room for touch, confined to the protruding rod. */}
      <mesh position-z={-.036} userData={{skipExport:true}} onClick={toggleHandle}
        onPointerOver={e => { e.stopPropagation(); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}>
        <boxGeometry args={[.145, .12, .334]}/>
        <meshBasicMaterial visible={false}/>
      </mesh>
    </group>
  </group>;
}
