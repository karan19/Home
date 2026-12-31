import { Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';

// The two shoe shadows and the soft patch under the body share one
// transparent draw. Calculate the height of each end of a sole in the
// local floor frame so a heel can lift while the toe is still planted.
export function soleShadows(scene,floor) {
  const joints=['LeftFoot','LeftToeBase','RightFoot','RightToeBase'].map(name=>scene.getObjectByName(name));
  const inverse=new Matrix4();
  const sole=joints.map(()=>new Vector3());
  const tread=new Vector2();
  const mesh=new Mesh(new PlaneGeometry(1.82,1.82),new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{sole:{value:sole},tread:{value:tread}},
    vertexShader:`
      varying vec2 floorPoint;
      void main() {
        floorPoint=vec2(position.x,-position.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 sole[4];
      uniform vec2 tread;
      varying vec2 floorPoint;
      float contact(vec2 p,vec3 heel,vec3 toe) {
        vec2 along=toe.xz-heel.xz;
        // The joints are inside the shoe, 2 cm ahead of the heel and
        // 6 cm short of the front of the toe box.
        float t=clamp(dot(p-heel.xz,along)/max(.0001,dot(along,along)),-.21,1.57);
        float h=max(0.,mix(heel.y,toe.y,clamp(t,0.,1.)));
        vec2 v=p-heel.xz-t*along;
        float r=.067+.49*h;
        float d=dot(v,v)/(r*r);
        return exp(-h*12.4)*(.48*exp(-d)+.19*exp(-d*.207));
      }
      void main(){
        float shade=contact(floorPoint,sole[0],sole[1])+contact(floorPoint,sole[2],sole[3]);
        shade+=.248*exp(-8.65*dot(floorPoint,floorPoint));
        // Cut off the projection at the leading and trailing edges of a stair.
        shade*=1.-smoothstep(tread.y-.018,tread.y,abs(floorPoint.y-tread.x));
        gl_FragColor=vec4(.012,.008,.005,min(.73,shade));
      }`,
  }));
  mesh.name='Resident shoe contact';
  mesh.userData.skipExport=true;
  mesh.rotation.x=-Math.PI/2;
  mesh.raycast=()=>{};
  floor.add(mesh);
  return {
    mesh,
    update(m,lift=0) {
      mesh.visible=!m.water && !m.driving && !m.pilot;
      if(!mesh.visible) return;
      const stairs=m.stairs;
      const level=stairs ? -stairs.lift : 0;
      mesh.position.y=level+lift+.009;
      if(stairs) {
        const {index,flight,p}=stairs;
        tread.set((index-p)*flight.depth*flight.sign,flight.depth*.5);
      } else tread.set(0,1);
      floor.updateWorldMatrix(true,false);
      inverse.copy(floor.matrixWorld).invert();
      for(let i=0;i<4;i++) {
        const point=joints[i].getWorldPosition(sole[i]).applyMatrix4(inverse);
        point.y=Math.max(0,point.y-level-(i%2?.034:.134));
      }
    },
    dispose() {
      floor.remove(mesh);
      mesh.material.dispose();
      mesh.geometry.dispose();
    },
  };
}
