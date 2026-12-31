import { MathUtils } from 'three';
import { labSite, pathStart } from './piers.js';
import { board, bridgeHeight, chairPark, desk, drone, labFrame, labLevels, labX, robot } from './labPlan.js';
import { advanceExperiment, newExperiment, startTraining, testRobot } from './labVision.js';
import { leaveSkyView } from './streetScale.js';
import { pavementY } from './plan.js';
import { stepAt } from './walker.js';

const {abs,hypot,atan2,sin,cos,PI}=Math;
const {lerp,clamp}=MathUtils;
const {deck}=labSite;
export const flightTime=17;
export const actionLabels={
  desk:'Work at desk', board:'Change whiteboard', drone:'Fly survey drone', flying:'Survey in flight',
  robot:'Run sorting test', pick:'Train at the centre desk',
};

export function startLab(run,room) {
  // Destinations are ordinary free-walk positions. All routes join the
  // same deck and both doors open automatically on approach.
  const rooms={
    street:[0,pathStart-1.16-labSite.z,0],
    desk:[0,-1.16,deck],
    robot:[robot.x,-1.03,deck],
    meeting:[-1.27,-1.51,labLevels[1],2.128],
    roof:[-2.07,drone.z-1.91,labLevels[2],2.78],
  };
  const [x,z,y,yaw=PI/2]=Object.hasOwn(rooms,room)?rooms[room]:[0,-15.5,bridgeHeight(labSite.z-15.5)];
  Object.assign(run,{distance:labSite.x+x,z:labSite.z+z,elevation:y,yaw,pitch:room==='roof'?.287:.185,boom:4.48});
  if(room==='meeting') {
    run.lab={job:newExperiment(),page:0,boardMix:1,reading:{yaw,pitch:run.pitch,boom:run.boom}};
  }
  return run;
}

export function nearLabAction(run) {
  if(!run?.manual || run.swim || run.drive || run.boat.aboard || run.z<labSite.z-5.4 || run.z>labSite.z+5.4) return;
  const x=labX(run.distance),z=run.z-labSite.z,y=run.elevation;
  if(y===deck) {
    if(abs(x-desk.x)<1.48 && z>desk.z-3.05 && z<desk.z+.18) return 'desk';
    if(abs(x-robot.x)<1.6 && z>robot.z-2.68 && z<robot.z-.7)
      return ['ready','done'].includes(run.lab?.job.phase)?'robot':run.lab?.job.phase==='test'?undefined:'pick';
  }
  if(y===labLevels[1] && abs(x-board.x)<2.45 && z>board.z-3.62 && z<board.z-.24) return 'board';
  if(y===labLevels[2] && hypot(x-drone.x,z-drone.z)<3.65) return run.lab?.flight!=null?'flying':'drone';
}

function redraw(run) {
  run.updateHelm?.();
  run.invalidate?.();
}
function clearKeys(run) {
  run.keys.clear();
  run.showKeys?.(new Set());
}
export function leaveDesk(run) {
  const seat=run.lab?.seat;
  if(!seat || seat.leaving) return;
  seat.leaving=true;
  seat.time=Math.min(seat.time,3.54);
  clearKeys(run);
  redraw(run);
}

function approach(run) {
  leaveSkyView(run);
  clearKeys(run);
  const x=labX(run.distance),z=run.z-labSite.z;
  // Route around the parked chair even if the operator came from its
  // right hand side. The last step always faces into the keyboard.
  const points=[[x,z]];
  const chairZ=desk.z+chairPark.z;
  if(z>desk.z || (x>chairPark.x && z>=chairZ)) {
    // The slim strip between the chair and the desk is walkable.
    points.push([x,desk.z]);
  } else if(x>chairPark.x) {
    const front=Math.min(z,chairZ-.684);
    points.push([x,front],[0,front]);
  } else if(x>.11) points.push([0,z]);
  else if(z<desk.z-.55) points.push([0,desk.z-.5]);
  points.push([desk.x,desk.z]);
  const path=[];
  let length=0;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i];
    const d=hypot(bx-ax,bz-az);
    if(d>.00001) {
      path.push({ax,az,bx,bz,start:length,d});
      length+=d;
    }
  }
  return {eye:run.eye,close:!!run.eye,origin:run.distance-x,time:0,path,length,travel:0,leaving:false};
}

export function labInput(run,key) {
  const seat=run?.lab?.seat;
  if(!seat) {
    if(key!=='e') return false;
    const action=nearLabAction(run);
    if(!action) return false;
    const lab=run.lab??={job:newExperiment(),page:0};
    if(action==='desk') lab.seat=approach(run);
    if(action==='robot') testRobot(lab.job);
    if(action==='board') {
      lab.page=(lab.page+1)%3;
      lab.reading={yaw:run.yaw,pitch:run.pitch,boom:run.boom};
    }
    if(action==='drone') {
      lab.flight=0;
      lab.watch={yaw:run.yaw,pitch:run.pitch};
    }
    redraw(run);
    return true;
  }
  if(key==='escape') return false;
  const job=run.lab.job;
  if(!seat.leaving) {
    if(key==='v') {
      if(job.phase==='test') seat.watchDesk=!seat.watchDesk;
      else seat.close=!seat.close;
    }
    if(key==='r' && job.phase!=='test' && job.phase!=='train') run.lab.job=newExperiment(job.round+1);
    if(key==='backspace' && job.phase==='label') job.labels.pop();
    if((key==='1' || key==='2') && job.phase==='label' && job.labels.length<job.examples.length) job.labels.push(Number(key)-1);
    if(key==='e') {
      if(job.phase==='label') startTraining(job);
      else if(job.phase!=='test') {
        seat.watchDesk=false;
        testRobot(job);
      }
    }
  }
  redraw(run);
  return ['w','a','s','d','shift','e','v','r','1','2','backspace','f'].includes(key);
}

export const labBusy=run=>run.lab && (run.lab.seat || run.lab.flight!=null ||
  (run.lab.boardMix>0 && run.lab.boardMix<1) ||
  run.lab.job.phase==='train' || run.lab.job.phase==='test');

export function labStatus(run) {
  const lab=run.lab;
  if(!lab?.seat) return '';
  const {job,seat}=lab;
  return [seat.leaving,!!seat.close,!!seat.watchDesk,job.round,job.phase,job.labels.length,job.epoch,job.sorted,Math.floor(job.progress)].join('/');
}

export function advanceLab(run,dt,t) {
  const lab=run.lab;
  if(!lab) return;
  const view=lab.reading;
  if(view || lab.boardMix) {
    if(view && (run.keys.size || run.yaw!==view.yaw || run.pitch!==view.pitch || run.boom!==view.boom)) lab.reading=null;
    lab.boardMix=clamp((lab.boardMix??0)+(lab.reading?1:-1)*dt*2.34,0,1);
  }
  if(lab.flight!=null) {
    lab.flight+=dt;
    if(lab.flight>=flightTime) lab.flight=null;
    if(lab.flight==null || run.keys.size || lab.watch?.yaw!==run.yaw || lab.watch?.pitch!==run.pitch) lab.watch=null;
  }
  advanceExperiment(lab.job,dt);
  const {seat}=lab;
  if(!seat) return;
  const last=run.motion;
  if(seat.leaving) {
    seat.time=Math.max(0,seat.time-dt*1.87);
    if(seat.time===0) {
      lab.seat=null;
      clearKeys(run);
      return;
    }
  }
  const targetX=seat.origin+desk.x, targetZ=labSite.z+desk.z;
  const x=run.distance,z=run.z;
  if(!seat.leaving && seat.travel<seat.length) {
    seat.travel=Math.min(seat.travel+dt*1.64,seat.length);
    const span=seat.path.find(p=>p.start+p.d>seat.travel);
    if(span) {
      const u=(seat.travel-span.start)/span.d;
      run.distance=seat.origin+lerp(span.ax,span.bx,u);
      run.z=labSite.z+lerp(span.az,span.bz,u);
    } else {
      run.distance=targetX;
      run.z=targetZ;
    }
  }
  const moved=hypot(run.distance-x,run.z-z),gait=(last?.gait??0)+moved;
  const step=stepAt(gait);
  const heading=last?.heading??PI/2-run.yaw;
  const target=moved && seat.length-seat.travel>.155?atan2(run.distance-x,run.z-z):0;
  const turn=atan2(sin(target-heading),cos(target-heading));
  const angle=heading+clamp(turn,-10*dt,10*dt);
  const speed=Math.max((last?.speed??0)-dt*10,dt?moved/dt:0);
  if(!seat.leaving && seat.travel>=seat.length && speed<.025 && abs(turn)<.01) seat.time+=dt;
  seat.view=MathUtils.damp(seat.view??Number(!!seat.eye),seat.close?1:0,7,dt);
  seat.sort=MathUtils.damp(seat.sort??0,lab.job.phase==='test' && !seat.watchDesk?1:0,6,dt);
  const frame=labFrame(run.distance,run.z,deck);
  return {...frame,y:frame.y+pavementY,manual:true,distance:run.distance,heading:angle,
    speed,gait,step,t,footfall:moved>0 && step!==last?.step,
    deskTime:seat.time<12 ? seat.time : 3.7+(seat.time-12)%8.3};
}
