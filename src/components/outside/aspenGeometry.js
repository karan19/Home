import {facades} from './aspenFacades.js';
import survey from '../../config/aspenRoofs.json' with {type:'json'};
import {BufferGeometry,Color,Float32BufferAttribute,ShapeUtils,Vector2,PlaneGeometry} from 'three';
import {homes,height,peaks} from '../../utils/aspen.js';

function batch(){
  const positions=[],colors=[],tint=new Color();
  function tri(a,b,c,color){
    positions.push(...a,...b,...c);
    tint.set(color);
    for(let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b);
  }
  function quad(a,b,c,d,color){tri(a,b,c,color);tri(a,c,d,color);}
  function finish(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    return g;
  }
  return {tri,quad,finish};
}

export function land(){
  const mesh=new PlaneGeometry(560,560,280,280).rotateX(-Math.PI/2);
  const pos=mesh.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,height(pos.getX(i),pos.getZ(i)));
  mesh.computeVertexNormals();
  return mesh;
}

export function mountain(layer){
  const mesh=batch(),r=layer?520:450;
  const point=(i,f)=>[r*Math.cos(i*Math.PI/256),r*f,r*Math.sin(i*Math.PI/256)];
  const samples=peaks[layer];
  for(let i=0;i<512;i++){
    const a=samples[i],b=samples[(i+1)%512];
    const shade=new Color(layer?'#92adbf':'#546f7c').multiplyScalar(.94+Math.max(-.22,Math.min(.28,(b-a)*26)));
    mesh.quad(point(i,-.25),point(i,a),point(i+1,b),point(i+1,-.25),shade);
  }
  const geometry=mesh.finish();
  const {position,color}=geometry.attributes;
  const haze=new Color('#b2c7d4'),tone=new Color();
  for(let i=0;i<position.count;i++){
    const t=Math.min(1,Math.max(0,position.getY(i)/(r*.28)));
    tone.fromBufferAttribute(color,i).lerp(haze,1-t*.94);
    color.setXYZ(i,tone.r,tone.g,tone.b);
  }
  return geometry;
}

const siding=['#8d5039','#dfd4bd','#867d70','#698081','#b89170','#f3e5cc','#936446'];
const roofs=['#35444b','#57443c','#4c5255','#623e35'];
// Split projected roof triangles at the ridge. Retain the surveyed outline
// and courtyards even when roofs are concave or have narrow additions.
function split(poly,axis,mid,sign){
  const out=[];
  poly.forEach((a,i)=>{
    const b=poly[(i+1)%poly.length],u=a[axis]-mid,v=b[axis]-mid;
    if(u*sign>=0) out.push(a);
    if(u*v<0) out.push(a.map((n,j)=>n+(b[j]-n)*u/(u-v)));
  });
  return out;
}
export function architecture(){
  const walls=batch(),glass=batch();
  for(const [id,rings] of homes){
    const outer=rings[0],xs=outer.map(p=>p[0]),zs=outer.map(p=>p[1]);
    const w=Math.max(...xs)-Math.min(...xs),d=Math.max(...zs)-Math.min(...zs);
    const fit=survey[id];
    const axis=fit?.axis??(w<d?0:1);
    const coords=axis?zs:xs,lo=Math.min(...coords),hi=Math.max(...coords);
    const fallback=(w*d<100?1:id%6===0?3:2)*3.05;
    const section=fit?.section??[[lo,fallback],[(lo+hi)/2,fallback+Math.min(3.5,(hi-lo)*.34)],[hi,fallback]];
    const breaks=section.slice(1,-1).map(p=>p[0]);
    const base=Math.max(...outer.map(([x,z])=>height(x,z)))+.14;
    const eave=base+Math.min(...section.map(p=>p[1]));
    function roof(p){
      const q=p[axis];
      const i=section.findIndex(([u],k)=>k>0&&q<=u);
      if(i<0) return [p[0],base+section.at(-1)[1],p[1]];
      const [x,y]=section[i-1], [x2,y2]=section[i];
      return [p[0],base+y+(q-x)*(y2-y)/(x2-x),p[1]];
    }
    const outline=rings.map(r=>r.map(p=>new Vector2(...p)));
    const points=rings.flat();
    const custom=facades[id];
    const roofColor=custom?.roof??roofs[id%4];
    for(const face of ShapeUtils.triangulateShape(outline[0],outline.slice(1))){
      let rest=face.map(i=>points[i]);
      for(const cut of [...breaks,Infinity]){
        const piece=split(rest,axis,cut,-1).map(roof);
        for(let i=2;i<piece.length;i++) walls.tri(piece[0],piece[i-1],piece[i],roofColor);
        rest=split(rest,axis,cut,1);
        if(!rest.length)break;
      }
    }
    const detail=!!custom||Math.hypot(xs[0],zs[0])<100;
    const paint=custom?.paint??siding[id%siding.length],trim=custom?.trim??(id%3?'#eadcca':'#453633');
    custom?.build(walls,glass,base);
    for(const ring of rings){
      const dir=ShapeUtils.isClockWise(ring.map(p=>new Vector2(...p)))?1:-1;
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        if(len<.001) continue;
        function pt(t,y,o){return [a[0]+(dx*t-dir*dz*o)/len,y,a[1]+(dz*t+dir*dx*o)/len];}
        function panel(l,r,y,h,o,color,target=walls){
          target.quad(pt(l,y,o),pt(r,y,o),pt(r,y+h,o),pt(l,y+h,o),color);
        }
        panel(0,len,Math.min(height(...a),height(...b))-1,base-Math.min(height(...a),height(...b))+1.44,0,'#73685e');
        panel(0,len,base+.44,eave-base-.44,0,paint);
        const cuts=[0,...breaks.map(mid=>(mid-a[axis])/(b[axis]-a[axis])*len)
          .filter(t=>t>0&&t<len).sort((a,b)=>a-b),len];
        const top=t=>roof([a[0]+dx*t/len,a[1]+dz*t/len])[1];
        const localEave=Math.min(...cuts.map(top));
        const floors=Math.max(1,Math.floor((localEave-base+.3)/3));
        const front=custom?.front(a,b);
        if(detail&&!front){
          const seam=new Color(paint).multiplyScalar(.65);
          for(let y=base+.52;y<localEave-.18;y+=.19) panel(0,len,y,.014,.008,seam);
        }
        for(let i=1;i<cuts.length;i++){
          const l=cuts[i-1],r=cuts[i],yl=roof([a[0]+dx*l/len,a[1]+dz*l/len])[1],yr=roof([a[0]+dx*r/len,a[1]+dz*r/len])[1];
          walls.quad(pt(l,eave,0),pt(r,eave,0),pt(r,yr,0),pt(l,yl,0),paint);
          if(front && id===10564) continue; // The false front conceals this roof edge.
          walls.quad(pt(l,yl,0),pt(r,yr,0),pt(r,yr,.32),pt(l,yl,.32),roofColor);
          walls.quad(pt(l,yl,.32),pt(r,yr,.32),pt(r,yr-.21,.32),pt(l,yl-.21,.32),'#372f2b');
        }
        if(front||len<2.1) continue;
        const count=Math.max(1,Math.floor(len/3.2));
        if(detail){
          panel(0,.15,base+.44,localEave-base-.44,.015,trim);
          for(let f=1;f<floors;f++)panel(0,len,base+f*3.05,.18,.02,trim);
        }
        for(let f=0;f<floors;f++)for(let k=0;k<count;k++){
          const x=len*(k+.5)/count,y=base+f*3.05+.77;
          if(y+1.79>Math.min(top(x-.83),top(x+.83))-.12)continue;
          if(f===0&&k===Math.floor(count/2)&&count>=2){
            if(detail){
              const [px,,pz]=pt(x,base,.6);
              const drop=Math.max(.14,base-height(px,pz)),steps=Math.min(7,Math.ceil(drop/.18));
              for(let step=0;step<steps;step++){
                const y=base-step*drop/steps,o=.13+step*.3;
                walls.quad(pt(x-1,y,o),pt(x+1,y,o),pt(x+1,y,o+.3),pt(x-1,y,o+.3),'#ae9d86');
                panel(x-1,x+1,y-drop/steps-.16,drop/steps+.16,o+.3,'#776555');
                for(const edge of [x-1,x+1]) walls.quad(pt(edge,y,o),pt(edge,y,o+.3),pt(edge,base-drop-.45,o+.3),pt(edge,base-drop-.45,o),'#756555');
              }
              walls.quad(pt(x-1.29,base+2.66,0),pt(x+1.29,base+2.66,0),pt(x+1.29,base+2.53,1.05),pt(x-1.29,base+2.53,1.05),'#473933');
              panel(x-1.29,x+1.29,base+2.4,.13,1.05,trim);
            }
            panel(x-.74,x+.74,base,2.51,.035,trim);
            panel(x-.59,x+.59,base,2.39,.05,'#623823');
            panel(x-.39,x+.39,y+.42,.97,.065,'#ffcc81',glass);
            continue;
          }
          panel(x-.83,x+.83,y-.1,1.89,.04,trim);
          panel(x-.72,x+.72,y,1.66,.06,'#ffcd8c',glass);
          if(detail){
            panel(x-.039,x+.039,y,1.66,.082,'#3b3933');
            panel(x-.73,x+.73,y+1.08,.064,.084,'#3b3933');
            panel(x-.94,x+.94,y-.12,.12,.13,'#554334');
          }
        }
      }
    }
  }
  return [walls.finish(),glass.finish()];
}
