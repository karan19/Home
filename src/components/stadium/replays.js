import { stoppage } from './lloris.js';
import { players } from '../../config/foosball.js';
import { goals } from '../loft/finalEvents.js';
import { shootout } from '../loft/shootout.js';

// Table slots are stand-ins for substitutes. Use the actual kick order for
// the caption, and the slot for the body that the camera replaces.
const takers = [
  ['Mbappé',10], ['Messi',10], ['Coman',20], ['Dybala',21],
  ['Tchouaméni',8], ['Paredes',5], ['Kolo Muani',12], ['Montiel',4],
];
export const replays = [...goals,...shootout].map(goal=>{
  const [name,number] = goal.kick ? takers[goal.kick-1] :
    [goal.minute===36?'Di María':goal.side===1?'Messi':'Mbappé',goal.scorer];
  const id = goal.kick ? 'pk'+goal.kick : String(goal.minute);
  const eyeIndex=players.findIndex(p=>p.side===(goal.team??goal.side) && p.number===goal.scorer);
  // WorldCupFinal cuts straight to the last shootout attempt.
  const audio = goal.kick && goal.kick<8 ? null :
    goal.minute===36 ? '/audio/di-maria-run.mp3' : '/audio/final-'+id+'.mp3';
  return {id,goal,name,number,eyeIndex,audio,strike:goal.touches.at(-4)[0],
    start:goal.kick?-.65:-2.1,end:goal.goalTime+(goal.kick && goal.kick<8?1.85:2.94)};
});
export const llorisReplay={id:'lloris',goal:stoppage,name:'Lloris',number:1,
  eyeIndex:players.findIndex(p=>p.keeper && p.team==='FRA'),audio:'/audio/final-lloris.mp3',
  strike:stoppage.touches.at(-4)[0],start:0,end:stoppage.end};
export const replayById=id=>id==='lloris'?llorisReplay:replays.find(r=>r.id===(id==='11'?'36':id));
export const replayFor=goal=>goal.keeperView?llorisReplay:replayById(goal.kick?'pk'+goal.kick:String(goal.minute));
export const nextReplay=r=>r===llorisReplay?replayById("108"):replays[(replays.indexOf(r)+1)%replays.length];
export const footSignFor=goal=>goal.kick ? ([2,4].includes(goal.kick)?1:-1) :
  (goal.keeperView || goal.minute===23 || goal.minute===108 ? 1 : -1);
