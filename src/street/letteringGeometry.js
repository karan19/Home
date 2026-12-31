import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, Vector3 } from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import outlines from './signFonts.json' with { type:'json' };

// The shaded returns and bevel are part of the same draw as the face.
// Outlines from Three's Optimer and Helvetiker. See lettering-license.txt.
export function castLetters(text,width,height,spacing=0,slant=0,finish='#ffedc4') {
  const data=text==='Chapter 19'?outlines.optimer_regular:outlines.helvetiker_bold;
  const glyphs={};
  for(const [key,letter] of Object.entries(data.glyphs)) {
    glyphs[key]={...letter,ha:letter.ha+spacing*data.resolution};
  }
  const geometry=new TextGeometry(text,{
    font:new Font({...data,glyphs}),size:1,depth:.081,curveSegments:5,
    bevelEnabled:true,bevelThickness:.009,bevelSize:.006,bevelSegments:1,
  });
  geometry.clearGroups();
  geometry.applyMatrix4(new Matrix4().makeShear(0,0,slant,0,0,0));
  geometry.computeBoundingBox();
  const size=geometry.boundingBox.getSize(new Vector3());
  geometry.center().scale(width/size.x,height/size.y,height/size.y);
  const position=geometry.attributes.position;
  const color=[],paint=new Color(finish),edge=new Color('#967344'),rim=new Color('#fff2c7');
  const depth=height*size.z/size.y;
  for(let i=0;i<position.count;i++) {
    const z=position.getZ(i)/depth;
    const c=z>.488?paint:z>.39?rim:edge;
    color.push(c.r,c.g,c.b);
  }
  geometry.setAttribute('color',new Float32BufferAttribute(color,3));
  geometry.translate(0,0,depth*.5);
  return geometry;
}

// A tensioned striped cover wraps a round leading rail and hangs freely
// below it. Each gore has its own stitched hem and a slight dip between
// the stays. Profile and lower edge are continuous across the two awnings.
export const canopyWidth=4.58;
export function bakeryCanopies() {
  const vertices=[],colors=[],indices=[];
  const canvas=[new Color('#225045'),new Color('#e9ddbd')];
  const piped=new Color('#dcc799'),pitch=canopyWidth/19,segments=12;
  const add=(x,y,z,c,factor)=>{
    vertices.push(x,y,z);
    colors.push(c.r*factor,c.g*factor,c.b*factor);
  };
  for(const side of [-1,1]) for(let i=0;i<19;i++) {
    const c=canvas[i%2],center=side*3.415;
    for(let j=0;j<=segments;j++) {
      const u=j/segments,t=(i+u)/19;
      const x=center+(t-.5)*canopyWidth;
      const edge=.032*Math.sin(Math.PI*t),fold=Math.sin(Math.PI*u);
      const seam=j===0 || j===segments;
      const first=vertices.length/3;
      // Small sag in the woven spans, most apparent along the seam.
      for(let k=0;k<=9;k++) {
        const q=k/9,arc=Math.sin(q*Math.PI);
        add(x,2.997-.392*q-(.036+.015*fold)*arc-edge*q,.033+1.183*q,c,
          (seam?.83:1)*(.84+.16*q));
      }
      for(let k=1;k<=5;k++) {
        const a=k*Math.PI/10;
        add(x,2.56+.045*Math.cos(a)-edge,1.216+.045*Math.sin(a),c,seam?.83:1);
      }
      const hem=2.469-edge-.077*Math.pow(Math.max(0,fold),.73);
      const z=1.26+.009*fold-.004*Math.sin(t*15);
      add(x,hem+.015,z,c,seam?.81:.94);
      add(x,hem+.012,z+.002,piped,.9);
      add(x,hem,z+.003,piped,.86);
      const rows=vertices.length/3-first;
      if (j>0) for(let k=0;k<rows-1;k++) {
        const a=first+k-rows,b=first+k;
        indices.push(a,a+1,b,b,a+1,b+1);
      }
    }
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
