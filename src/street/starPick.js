import { MathUtils, Matrix3, Raycaster, Vector2, Vector3 } from 'three';

export const constellations={
  And:'Andromeda',Ant:'Antlia',Aps:'Apus',Aql:'Aquila',Aqr:'Aquarius',Ara:'Ara',Ari:'Aries',Aur:'Auriga',
  Boo:'Boötes',CMa:'Canis Major',CMi:'Canis Minor',CVn:'Canes Venatici',Cae:'Caelum',Cam:'Camelopardalis',
  Cap:'Capricornus',Car:'Carina',Cas:'Cassiopeia',Cen:'Centaurus',Cep:'Cepheus',Cet:'Cetus',Cha:'Chamaeleon',
  Cir:'Circinus',Cnc:'Cancer',Col:'Columba',Com:'Coma Berenices',CrA:'Corona Australis',CrB:'Corona Borealis',
  Crt:'Crater',Cru:'Crux',Crv:'Corvus',Cyg:'Cygnus',Del:'Delphinus',Dor:'Dorado',Dra:'Draco',Equ:'Equuleus',
  Eri:'Eridanus',For:'Fornax',Gem:'Gemini',Gru:'Grus',Her:'Hercules',Hor:'Horologium',Hya:'Hydra',Hyi:'Hydrus',
  Ind:'Indus',LMi:'Leo Minor',Lac:'Lacerta',Leo:'Leo',Lep:'Lepus',Lib:'Libra',Lup:'Lupus',Lyn:'Lynx',Lyr:'Lyra',
  Men:'Mensa',Mic:'Microscopium',Mon:'Monoceros',Mus:'Musca',Nor:'Norma',Oct:'Octans',Oph:'Ophiuchus',
  Ori:'Orion',Pav:'Pavo',Peg:'Pegasus',Per:'Perseus',Phe:'Phoenix',Pic:'Pictor',PsA:'Piscis Austrinus',
  Psc:'Pisces',Pup:'Puppis',Pyx:'Pyxis',Ret:'Reticulum',Scl:'Sculptor',Sco:'Scorpius',Sct:'Scutum',
  Ser:'Serpens',Sex:'Sextans',Sge:'Sagitta',Sgr:'Sagittarius',Tau:'Taurus',Tel:'Telescopium',
  TrA:'Triangulum Australe',Tri:'Triangulum',Tuc:'Tucana',UMa:'Ursa Major',UMi:'Ursa Minor',Vel:'Vela',
  Vir:'Virgo',Vol:'Volans',Vul:'Vulpecula',
};

// Mirror the point shader in CSS pixels. The sky has no parallax so only
// rotations, including the observer's local horizon, enter the projection.
export function nearestStar(attributes,uniforms,world,camera,{width,height},x,y,tolerance,index) {
  if (!camera.isPerspectiveCamera || !width || !height || uniforms.starlight.value<.04) return;
  const {position,magnitude}=attributes;
  const view=new Matrix3().setFromMatrix4(camera.matrixWorldInverse).multiply(new Matrix3().setFromMatrix4(world));
  const p=camera.projectionMatrix.elements;
  const d=new Vector3(),v=new Vector3();
  let best=tolerance*tolerance, hit;
  const end=index==null ? position.count : index+1;
  for (let i=index ?? 0;i<end;i++) {
    d.fromBufferAttribute(position,i).applyMatrix3(uniforms.stars.value);
    if (uniforms.ground.value && d.y<=0) continue;
    v.copy(d).applyMatrix3(view);
    if (v.z>=0) continue;
    const u=-v.x*p[0]/v.z-p[8], w=-v.y*p[5]/v.z-p[9];
    if (Math.abs(u)>1 || Math.abs(w)>1) continue;
    const sx=(u+1)*width*.5, sy=(1-w)*height*.5;
    const distance=(sx-x)**2+(sy-y)**2;
    if (distance>=best || d.distanceTo(uniforms.moon.value)<uniforms.moonRadius.value ||
        d.distanceTo(uniforms.sun.value)<uniforms.sunRadius.value) continue;
    const mag=magnitude.getX(i);
    const extinction=uniforms.ground.value ? MathUtils.smoothstep(d.y,0,.28) : 1;
    const opacity=(.23+1.14*MathUtils.clamp((6.5-mag)/7,0,1))*extinction*uniforms.starlight.value;
    if (opacity<.08) continue;
    best=distance;
    hit={index:i,x:sx,y:sy,u,w,mag,alt:Math.asin(MathUtils.clamp(d.y,-1,1))*180/Math.PI,
      az:MathUtils.euclideanModulo(Math.atan2(d.x,-d.z)*180/Math.PI,360)};
  }
  return hit;
}

// Only test occlusion for the one candidate after the pointer settles.
// Stop at the first opaque foreground object. Ignore helpers and glazing.
export function obscured(hit,camera,root) {
  const ray=new Raycaster(),hits=[];
  ray.setFromCamera(new Vector2(hit.u,hit.w),camera);
  ray.near=camera.near;
  ray.far=camera.far;
  function blocked(node) {
    if (!node.visible || node.userData.skipExport) return false;
    if (node.isMesh && node.layers.test(camera.layers) && node.material?.depthWrite!==false) {
      hits.length=0;
      node.raycast(ray,hits);
      if (hits.length) return true;
    }
    return node.children.some(blocked);
  }
  return !!root && blocked(root);
}

export function lightYears(parsecs) {
  return parsecs==null ? 'Unknown' : (parsecs*3.26156).toLocaleString('en-US',{maximumSignificantDigits:3})+' ly';
}
