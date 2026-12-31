import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute,
  LatheGeometry, Quaternion, SphereGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lampPost } from '../config/outsideCoordinates.js';

const iron='#28443c', edge='#395c53', black='#172d29', brass='#cc9953', bronze='#886339';
const copper='#38574e', shade='#182a27';
const up=new Vector3(0,1,0);

// All four panes share an open, square frustum. Split the normals at
// the corners to give each face its own reflection of the sky.
function square(y0,y1,lower,upper,open=false) {
  const scale=Math.SQRT1_2;
  const g=new CylinderGeometry(upper*scale,lower*scale,y1-y0,4,1,open,Math.PI/4)
    .translate(0,(y0+y1)/2,0).toNonIndexed();
  g.computeVertexNormals();
  g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
  return g;
}

function turned(profile,n=12) {
  return new LatheGeometry(profile.map(([y,r])=>new Vector2(r,y)),n);
}

function bar(a,b,r,n=8) {
  const start=new Vector3(...a), end=new Vector3(...b);
  const length=start.distanceTo(end);
  const q=new Quaternion().setFromUnitVectors(up,end.clone().sub(start).normalize());
  const mid=start.lerp(end,.5);
  return new CylinderGeometry(r,r,length,n,1,true).applyQuaternion(q).translate(mid.x,mid.y,mid.z);
}

function bead(x,y,z,r,height=r) {
  return new SphereGeometry(1,8,5).scale(r,height,r).translate(x,y,z);
}

// A ribbed iron shaft, wider at the foot. The recesses catch light
// independently even when a post is viewed nearly end-on down the road.
function fluted(y0,y1,r0,r1,depth) {
  const g=new CylinderGeometry(r1,r0,y1-y0,48,1,true);
  const v=g.attributes.position;
  for(let i=0;i<v.count;i++) {
    const f=1-depth*[0,.22,1,.22][i%4];
    v.setXYZ(i,v.getX(i)*f,v.getY(i),v.getZ(i)*f);
  }
  g.computeVertexNormals();
  return g.translate(0,(y0+y1)/2,0);
}

export function lanternGeometry(garden=false) {
  // Bake the blacking, verdigris and highlights into a single metal batch.
  const cast=[];
  const add=(g,tint=iron)=>{
    const rgb=new Color(tint);
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3) rgb.toArray(colors,i);
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    cast.push(g);
  };
  const band=(y,r,h,tint=brass)=>add(turned([[y-h*.5,r*.94],[y-h*.31,r],[y+h*.31,r],[y+h*.5,r*.94]]),tint);

  // The base is 23 cm across. Narrow the shaft from 8.6 to 6.2 cm.
  add(turned([[0,lampPost.foot],[.044,lampPost.foot],[.057,.105],[.064,.094],
    [.116,.094],[.134,.083],[.15,.088],[.162,.082]],8),black);
  add(fluted(.16,.615,.082,.073,.112));
  add(turned([[.614,.073],[.63,.082],[.651,.082],[.665,.07],[.69,.069],
    [.708,.075],[.721,.07],[.763,.047],[.79,.044],[.795,.052],[.808,.052],[.82,.043]]),edge);
  band(.66,.075,.011,bronze);
  add(fluted(.818,2.425,.043,.031,.081));
  band(.841,.046,.009,bronze);
  add(turned([[2.416,.031],[2.429,.039],[2.451,.04],[2.472,.031],[2.538,.032],
    [2.567,.044],[2.587,.044],[2.61,.035],[2.66,.033],[2.676,.049],[2.69,.05],
    [2.702,.042],[2.718,.044],[2.735,.061],[2.76,.077]]));
  band(2.583,.046,.008,bronze);
  band(2.706,.048,.009);

  // A short lamplighter's rest. No projecting arms on the garden variant.
  if(!garden) {
    add(bar([0,2.625,-.276],[0,2.625,.276],.012));
    for(const side of [-1,1]) {
      const scroll=[[.028,2.472],[.074,2.502],[.119,2.56],[.15,2.599],[.196,2.613],
        [.228,2.585],[.221,2.552],[.195,2.548],[.184,2.564],[.195,2.582]];
      const curve=new CatmullRomCurve3(scroll.map(([z,y])=>new Vector3(0,y,z*side)));
      add(new TubeGeometry(curve,18,.008,5),edge);
      add(bead(0,2.582,.195*side,.011),bronze);
      add(bar([0,2.625,.25*side],[0,2.625,.264*side],.018),bronze);
      add(bead(0,2.625,.28*side,.023,.021),edge);
    }
  }

  // A 34 cm copper hood over a flared, clear window. Both lantern sizes
  // take the same catalogue bulb. Only the stem below the socket changes.
  add(square(2.75,2.778,.118,.214),black);
  add(square(2.778,2.786,.221,.221),bronze);
  add(square(2.786,2.802,.216,.188),iron);
  const scale=garden?lampPost.gardenScale:1;
  const seat=lampPost.bulbY-lampPost.glassCenter/scale;
  add(turned([[2.801,.042],[2.81,.042],[2.82,.021],[2.834,.01],
    [seat-.012,.009],[seat-.003,.014],[seat,.014],[seat+.016/scale,.012],
    [seat+.016/scale,.008],[seat,.008]]),bronze);
  band(seat-.012,.012,.006);
  const glass=square(2.799,3.102,.181,.284,true);
  for(const a of [-1,1]) for(const b of [-1,1]) {
    add(bar([a*.092,2.794,b*.092],[a*.144,3.106,b*.144],.009));
    add(bead(a*.095,2.811,b*.095,.011,.015),bronze);
    add(bar([a*.156,3.133,b*.156],[a*.044,3.217,b*.044],.004,5),edge);
  }

  // Folded roof, drip edge, vent cap and finial.
  add(square(3.098,3.117,.303,.311),iron);
  add(square(3.117,3.123,.327,.327),bronze);
  add(square(3.123,3.135,.34,.34),black);
  add(square(3.135,3.215,.334,.093),copper);
  add(square(3.215,3.227,.1,.1),bronze);
  add(turned([[3.222,.043],[3.274,.043],[3.279,.054],[3.286,.054],
    [3.302,.041],[3.31,.017],[3.332,.016]]),shade);
  for(let i=0;i<10;i++) {
    add(new BoxGeometry(.008,.05,.006).translate(0,3.25,.044).rotateY(i*Math.PI/5),edge);
  }
  add(bead(0,3.336,0,.021,.024),bronze);
  add(turned([[3.35,.012],[3.37,.016],[lampPost.height,0]],8),iron);

  return {metal:mergeGeometries(cast),glass};
}
