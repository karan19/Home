// StatsBomb Open Data, match 3869321, event indices 1493, 3016, 3206,
// 3381, 3572, 4661 and 4684–4703. Positions in the attacking 120×80 frame.
// https://github.com/statsbomb/open-data/blob/master/data/events/3869321.json
// Shot freeze frames anchor the runs. Interpolation, offscreen players,
// bench clearance, ball arcs and keeper reactions are reconstructed.
import {players} from '../../config/foosball.js';
import {routes} from '../loft/shootout.js';

const changes={
  ARG:{3:[77,8,3],11:[111,25,11],26:[105,26,4],7:[65,7,5],13:[77,13,6],9:[80,9,22]},
  FRA:{1:[0,23,23],4:[0,4,4],18:[0,2,2],5:[0,5,5],8:[45,15,20],
    7:[45,7,11],14:[64,17,9],22:[0,22,22],11:[112,8,12],9:[0,21,21],10:[77,10,19]}
};
export function quarterShirt(player,minute){
  const sub=changes[player.team][player.number];
  return sub?sub[minute>=sub[0]?2:1]:player.number;
}
const indexOf=(side,number,minute)=>players.findIndex(p=>p.side===side && quarterShirt(p,minute)===number);
const slot=(side,number,minute)=>players[indexOf(side,number,minute)].number;

// Touch time, shirt, length, width, outgoing arc in metres, contact height.
// A and D hold named attacking and defending positions at the shot.
const plays=[
  {
    id:'35',minute:35,name:'Molina',clock:2036.69,side:1,before:'0–0',after:'1–0',
    touches:[[0,26,80,69],[.418,26,81.5,69.2,.08],[.756,10,74.2,71.1],
      [1.69,10,76,66],[2.8,10,78.8,59.8],[4,10,82,52],[5.333,10,85.6,44.9,.08],
      [6.273,26,103.4,50.6],[7.4,26,109.1,42.4,.19],[8.058,0,120,36.5,0,.2]],
    A:{20:[87.8,29.9],10:[97.7,39.7],9:[102.8,41.6],8:[98.1,23.7]},
    D:{23:[113.9,41.4],21:[97.3,46.7],5:[94.8,41.7],15:[94.5,38],17:[103.9,45.2],
      2:[104.3,39],4:[108.4,43.5],22:[100.6,26.3]},
    paths:{26:[[0,79.4,69],[.418,81,69.5],[3,89,65],[5.333,98,58.7],[6.273,102.8,51],
      [7.4,108.55,42.78],[8.16,112,38],[10,115,31]],
      10:[[0,72.5,72],[.756,73.8,71.6],[1.69,75.6,66.6],[2.8,78.4,60.4],
        [4,81.6,52.5],[5.333,84.96,45.08],[7.4,97.7,39.7],[10,100,39]]},
    defense:{23:[[0,117,43],[5.33,115,42],[7.4,113.9,41.4],[8,112.7,40.5]]},dive:-1
  },{
    id:'73',minute:73,name:'Messi',clock:4356.169,side:1,before:'1–0',after:'2–0',left:true,
    touches:[[0,0,108,40],[3.2,10,108,40,.33],[3.99,0,120,43.3,0,1.4]],
    paths:{10:[[0,102,42],[1,103,41.5],[2.6,105.5,40.7],[3.2,107.32,40.18],[4,109,39]]},
    D:{23:[119.5,40]},dive:-1,penalty:true
  },{
    id:'83',minute:83,name:'Weghorst',clock:4933.707,side:-1,before:'2–0',after:'2–1',header:true,
    touches:[[0,20,82.4,62.1],[.292,20,82.4,62.1,.17],[1.407,11,91.8,78.6],
      [2.205,11,91.8,76.8,2.05],[3.6,19,108.7,46.4,.76,1.91],[4.914,0,120,37.2,0,1.9]],
    A:{21:[79.1,38.7],4:[108.6,32.1],9:[110.4,33.9],22:[99.9,58.1],5:[109.7,38.5],8:[103.1,18.6]},
    D:{5:[105.2,48.8],3:[101.1,56.4],20:[92.9,68.9],22:[91.8,65.3],10:[83.4,40.9],
      24:[102,40.2],25:[109.7,44.5],19:[109.6,40.2],26:[106.9,32.7],6:[109.6,35.1],23:[117.3,42]},
    paths:{19:[[0,99,42],[2.205,104,43.5],[3.6,108.44,46.45],[4.3,111,46],[6,113,41]],
      20:[[0,81.8,62],[.292,81.9,61.7],[3.6,85.9,70.7]],
      11:[[0,89,77],[1.407,91.2,78.5],[2.205,91.38,77.35],[3.6,90.6,77.7]]},dive:-1
  },{
    id:'bench',minute:89,name:'Paredes',clock:5275.8,side:1,before:'2–1',after:'2–1',result:'OUT',
    touches:[[0,0,48,65],[2.04,0,44.4,71],[3.12,5,45,74,.31],[3.68,0,49,83,0,1.15]],
    paths:{5:[[0,44,60],[2.04,43.6,70.8],[3.12,44.7,73.35],[5,45.7,76]]},
    defense:{5:[[0,48,65.6],[2.04,44.5,71.7],[5,43,72]],4:[[0,32,60],[3,39,69],[5,44,74]]},
    D:{23:[115,40]},dive:1
  },{
    id:'101',minute:101,name:'Weghorst',clock:6029.349,side:-1,before:'2–1',after:'2–2',left:true,
    touches:[[0,0,96.8,31.8],[1.962,20,96.8,31.8,.018],[2.657,19,107.3,35.4],
      [3.35,19,111.8,39.9,.11],[4.344,0,120,42.2,0,.2]],
    A:{21:[109.6,44.1],9:[108,38.7],22:[108.7,48.6],4:[106.7,50.5],5:[115.4,48.6],8:[97.6,31.6]},
    D:{19:[111.1,39.2],3:[108.9,50],24:[112.6,40.8],25:[113,46.8],10:[108.2,45],5:[107.1,38.6],
      20:[108.2,36.6],6:[110.2,38.3],26:[109.5,35.1],22:[105.9,36.3],23:[117.6,39.8]},
    paths:{8:[[0,96,29.6],[2,96.7,29.3],[3.35,97.6,31.6]],20:[[0,93.2,30.5],[1.962,96.15,31.7],[3.35,97.3,35.1]],
      19:[[0,108,36.1],[1.962,107.6,36.1],[2.657,106.97,35.96],[3.35,111.18,39.65],[4.4,114,41],[6,116,46]]},
    defense:{26:[[0,107,31],[2,107,31],[3.35,109.5,35.1]],6:[[0,107,32],[2,107,32],[3.35,110.2,38.3]],
      20:[[0,107,33],[2,107,33],[3.35,108.2,36.6]],22:[[0,107,34],[2,107,34],[3.35,105.9,36.3]]},dive:1
  },{
    id:'post',minute:121,name:'Fernández',clock:7204.395,side:1,before:'2–2',after:'2–2',result:'POST',
    touches:[[0,10,106.1,70],[2.292,10,106.1,70,.15],[3.69,24,94.2,48.7],
      [4.65,24,97.2,49.3,.39],[5.627,0,120,36,0,.4]],
    A:{5:[109.6,31.1],19:[108.6,32.6],3:[91.5,32.8],20:[105.9,38.7],6:[108.3,36.1],
      22:[107.4,43],4:[110.4,49.6],11:[110.1,63.9]},
    D:{20:[108.2,39.1],12:[110.3,58],19:[107.5,44.7],21:[107.7,34],9:[109.7,34],22:[109.7,38.2],
      4:[110.1,35.7],5:[109.4,43.2],11:[100.4,49.7],2:[103.6,59.9],23:[117.7,41.3]},
    paths:{10:[[0,106.7,70.3],[2.292,106.4,70.55],[4.65,102.4,65.4]],
      24:[[0,91,46],[3.69,93.6,48.4],[4.65,96.6,49.52],[6,100,48]]},dive:-1
  }
];

function fieldRuns(play,strike){
  const {side,minute,paths,defense,A,D,penalty}=play;
  const ranks=[0,0];
  return players.map((p,i)=>{
    const attack=p.side===side, n=quarterShirt(p,minute);
    const path=(attack?paths:defense)?.[n];
    if(path)return path;
    const rank=ranks[Number(attack)]++;
    let [x,z]=(attack?A:D)?.[n]??(p.keeper?[16,40]:
      penalty?[100-(rank%3),22+rank*3.8+Number(attack)]:
      [play.id==='bench'?25+rank*3:54+rank*3,10+((i*13)%55)]);
    if(p.keeper)return [[0,x,z],[strike,x,z],[strike+.7,x-.7,z+play.dive*1.5]];
    const speed=penalty?0:minute===101?.25:minute===35?2.9:1.3;
    return [[0,x-strike*speed,z+Math.sin(i)*speed],[strike,x,z],[strike+2,x+2.3,z+Math.cos(i)]];
  });
}

// Transform the authored contacts once. The miniature and POV share the
// same flight, including the two parries, the miss and the post rebound.
function build(play){
  const {minute,side,kick,team=side,result='GOAL',dive}=play;
  const [strike,number]=play.touches.at(-2);
  const scorer=slot(team,number,minute);
  const [goalTime,,u,v]=play.touches.at(-1);
  const frames=play.touches.map(([t,,x,z,h=0,y=.132])=>
    [t,(x-60)*.875,y,(z-40)*.85,h]);
  const last=frames.at(-1),z=last[3];
  if(kick||play.penalty)frames[0][1]=frames[1][1]=41.5;
  if(result==='SAVE'){
    last[1]=dive<0?51.15:51.26;
    last[4]=.42;
    frames.push([goalTime+.61,46,.132,z*1.8,.21],[goalTime+1.55,41,.132,z*2.3,0]);
  }else if(result==='POST'){
    last[1]=52.42; last[3]=-3.52; last[4]=.34;
    frames.push([goalTime+.64,44,.132,-8,.15],[goalTime+1.6,36,.132,-13,0]);
  }else if(result==='GOAL'){
    frames.push([goalTime+.115,54.33,last[2],z,.06],[goalTime+.7,53.45,.132,z*.98,0]);
  }else if(result==='OUT'){
    frames.push([goalTime+.44,-10.4,.132,35.6,.14],[goalTime+1.3,-10.9,.132,34.7,0]);
  }else frames.push([goalTime+.36,54,.132,z*1.35,0]);
  const touches=play.touches.map(([t,n,x,z])=>[t,n?slot(team,n,minute):0,x,z]);
  touches.push([goalTime+.12,0,u,v],[goalTime+.7,0,u,v]);
  const runs=kick?routes(team,scorer,strike,dive):fieldRuns(play,strike);
  const id='ned-'+play.id;
  const goal={id,quarter:true,minute,side,team,kick,scorer,clock:play.clock,frames,runs,touches,
    goalTime,result,scored:result==='GOAL',before:play.before,after:play.after,
    header:play.header,left:play.left,diveDirection:dive*side,
    diveStart:result==='OUT'?100:result==='SAVE'?goalTime-.44:goalTime-.55,
    end:goalTime+3.6};
  return {goal,id,name:play.name,number,strike,eyeIndex:indexOf(team,number,minute),start:kick?-.65:-1.5,
    end:goalTime+2.22,audio:(!kick || kick===10) && result!=='OUT'?'/netherlands/'+play.id+'.mp3':null};
}

const attempts=[
  ['Van Dijk',4,'SAVE',37.2,1.2,.401,-1],
  ['Messi',10,'GOAL',38.7,.2,.82,1,true],
  ['Berghuis',11,'SAVE',42.9,.9,.339,1,true],
  ['Paredes',5,'GOAL',36.6,1.5,.418,1],
  ['Koopmeiners',20,'GOAL',43.7,1.1,.64,-1,true],
  ['Montiel',4,'GOAL',42.8,1.4,.639,-1],
  ['Weghorst',19,'GOAL',36.7,.2,.622,1],
  ['Fernández',24,'WIDE',35.4,.5,.33,-1],
  ['De Jong',9,'GOAL',37.7,.2,.772,1],
  ['Lautaro Martínez',22,'GOAL',36.4,1.6,.605,-1]
];
const score=[0,0];
export const quarterKicks=attempts.map(([name,n,result,z,height,flight,dive,left],i)=>{
  const team=i%2?1:-1, before=score.join('–'), run=i===9?2.42:1.95+(i%3)*.21;
  if(result==='GOAL')score[team===1?0:1]++;
  return build({id:'pk'+(i+1),kick:i+1,team,side:1,minute:120,name,result,dive,left,before,after:score.join('–'),
    touches:[[0,0,108,40],[run,n,108,40,.09],[run+flight,0,120,z,0,height]]});
});
export const quarterPlays=plays.map(build);
export const quarterGoals=quarterPlays.filter(r=>r.goal.scored);
function alternate(r,id,name,number,keeper=false){
  const {team,minute}=r.goal;
  return {...r,id:'ned-'+id,name,number,goal:{...r.goal,id:'ned-'+id,keeperView:keeper},
    eyeIndex:indexOf(keeper?-team:team,number,minute)};
}
export const quarterAngles=[
  alternate(quarterPlays[0],'assist','Messi',10),
  alternate(quarterPlays[4],'free-kick','Koopmeiners',20),
  alternate(quarterKicks[0],'save1','Martínez',23,true),
  alternate(quarterKicks[2],'save3','Martínez',23,true)
];
export const quarterReplays=[...quarterPlays,...quarterKicks,...quarterAngles];
