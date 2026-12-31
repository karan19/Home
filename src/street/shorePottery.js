import { Color, Float32BufferAttribute, LatheGeometry, SphereGeometry, TorusGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { diningZ, placeSettings, tops } from './beachPlan.js';

const glaze='#edebda',rim='#b6aca1',celadon='#6d9992',teal='#245f59',tone='#aa7a4e';

// One indexed mesh per room. A continuous profile turns around the lip
// and down the inside, including the foot ring, so an empty vessel has
// depth even when looking straight into it.
function clayBatch() {
  const pieces=[],tint=new Color();
  function add(g,x,y,z,colour) {
    const attr=g.attributes.position;
    const colors=new Float32Array(attr.count*3);
    for(let i=0;i<attr.count;i++) {
      const value=typeof colour==='function'?colour(i,attr):colour;
      tint.set(value).multiplyScalar(.981+.019*Math.sin(55*attr.getY(i)));
      tint.toArray(colors,3*i);
    }
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    pieces.push(g.translate(x,y,z));
  }
  function turn(x,y,z,rows,sides=32) {
    add(new LatheGeometry(rows.map(([r,h])=>new Vector2(r,h)),sides),x,y,z,
      i=>rows[i%rows.length][2]);
  }
  function finish() {
    const mesh=mergeGeometries(pieces);
    for(const g of pieces) g.dispose();
    return mesh;
  }
  return {turn,add,finish};
}

function fruitBowl({turn,add}) {
  const x=-1.639,y=tops.bar,z=4.278;
  turn(x,y,z,[[0,.004,rim],[.077,0,teal],[.084,.004,teal],[.084,.015,teal],
    [.118,.023,teal],[.152,.04,teal],[.18,.071,celadon],[.202,.114,teal],
    [.203,.121,teal],[.201,.125,glaze],[.194,.125,glaze],[.19,.12,teal],
    [.181,.10,celadon],[.163,.074,glaze],[.141,.054,rim],[.11,.039,rim],[0,.024,rim]],52);
  const fruit=['#cb5f10','#ce890d','#d48408','#da7406','#db9b24','#e88211'];
  for(let i=0;i<6;i++) {
    const a=i*Math.PI*.4,r=i===5?.013:.093+.007*Math.cos(i*4.3);
    const px=x+r*Math.cos(a),pz=z+r*Math.sin(a);
    const py=y+(i===5?.145:.088+.006*Math.sin(i*2));
    const size=.048+.006*Math.sin(i*3.6);
    const ball=new SphereGeometry(1,28,18),p=ball.attributes.position;
    for(let j=0;j<p.count;j++) {
      const t=p.getY(j),bump=1+.016*Math.sin(p.getX(j)*8)*Math.sin(p.getZ(j)*7);
      p.setXYZ(j,size*p.getX(j)*bump,size*t*(1.033-.09*Math.abs(t)**21),
        size*p.getZ(j)*bump*(i%2?1.08:1));
    }
    ball.computeVertexNormals();
    ball.rotateZ(.37*Math.sin(a)).rotateX(.51*Math.cos(a));
    const base=new Color(fruit[i]),c=new Color();
    add(ball,px,py,pz,(j,attr)=>c.copy(base).multiplyScalar(
      .69+.31*attr.getY(j)/size+.067*Math.cos(j*43.5)));
    if(i===5 || i===2) {
      add(new SphereGeometry(1,12,8).scale(.008,.004,.007),px,py+size*.868,pz+.019,'#5f5621');
      add(new SphereGeometry(1,16,8).scale(.032,.003,.014).rotateZ(.37).rotateY(.56),
        px+.027,py+size*.94+.01,pz+.004,'#536835');
    }
  }
}

export function galleyPottery() {
  const batch=clayBatch(),{turn,add}=batch;
  const plate=(x,y,z,r,edge)=>turn(x,y,z,[
    [0,.006,rim],[r*.49,0,rim],[r*.55,.002,rim],[r*.56,.011,glaze],
    [r*.77,.018,glaze],[r*.97,.035,glaze],[r,.039,edge],[r,.042,edge],
    [r*.973,.043,edge],[r*.83,.033,glaze],[r*.71,.023,glaze],[r*.55,.018,glaze],[0,.018,glaze]]);
  for(const x of placeSettings) plate(x,tops.dining,diningZ,.187,teal);
  for(let i=0;i<6;i++) plate(-2.489,1.606+i*.024,7.212,.162,i%3?rim:teal);
  for(const [i,x] of [-2.546,-2.266,-1.988].entries()) {
    const h=[.245,.198,.179][i],r=.093;
    turn(x,2.068,7.213,[[0,0,rim],[r-.01,0,rim],[r,.012,glaze],[r,h-.018,glaze],
      [r-.006,h-.009,glaze],[r-.011,h-.006,celadon],[r-.011,h,teal],[r-.003,h,tone],
      [r,h+.008,tone],[r-.002,h+.021,'#d0a678'],[r-.009,h+.024,tone],[0,h+.024,tone]]);
  }
  for(const [i,x] of [-1.865,-1.654,-1.443,-1.232].entries()) {
    const y=1.605,z=7.193+.027*Math.sin(i*5),c=[glaze,celadon,glaze,'#b16847'][i];
    turn(x,y,z,[[0,0,rim],[.045,0,rim],[.046,.009,rim],[.057,.016,c],
      [.062,.083,c],[.064,.123,c],[.063,.127,rim],[.059,.128,glaze],
      [.057,.124,glaze],[.053,.079,glaze],[.048,.02,rim],[0,.015,rim]]);
    const yaw=.33+.79*Math.sin(i*2.35);
    add(new TorusGeometry(.031,.007,9,24).scale(1,1.24,1).rotateY(yaw),
      x+.065*Math.cos(yaw),y+.071,z-.065*Math.sin(yaw),c);
  }
  fruitBowl(batch);
  return batch.finish();
}

export function washBasin() {
  const {turn,finish}=clayBatch();
  // Raised porcelain vessel on the suite washstand with a pop-up waste.
  turn(-1.02,.8975,4.78,[
    [0,0,rim],[.118,0,rim],[.121,.012,rim],[.153,.023,glaze],[.19,.049,glaze],
    [.217,.092,glaze],[.235,.148,glaze],[.235,.168,glaze],[.231,.173,glaze],
    [.22,.173,glaze],[.216,.165,glaze],[.211,.139,glaze],[.193,.095,glaze],
    [.167,.068,glaze],[.132,.048,glaze],[.042,.031,rim],[.034,.027,'#555448'],
    [.031,.038,tone],[.024,.04,'#dec695'],[0,.04,'#ab8b60'],
  ],56);
  return finish();
}
