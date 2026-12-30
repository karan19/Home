import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, OrthographicCamera, PerspectiveCamera, Vector3,
} from 'three';
import { streetBatches } from '../src/street/streetBatches.js';
import { countStreetTriangles } from '../src/street/streetExport.js';
import { landscapeGeometry, walkTerrainRanges } from '../src/street/planetTerrain.js';

function row() {
  const mesh=new InstancedMesh(new BoxGeometry(1,1,1),undefined,5);
  for(let i=0;i<mesh.count;i++) {
    mesh.setMatrixAt(i,new Matrix4().makeTranslation((i-2)*7,0,-9));
    mesh.setColorAt(i,new Color(i/4,.25,0));
  }
  return mesh;
}

function inspect(mesh) {
  const matrix=new Matrix4(), colour=new Color();
  return Array.from({length:mesh.count},(_,i)=>{
    mesh.getMatrixAt(i,matrix);
    mesh.getColorAt(i,colour);
    const x=matrix.elements[12];
    assert.equal(colour.r,(x/7+2)/4);
    return x;
  });
}

test('street instances keep paint, shadow casters and the export when reordered for the walker',()=>{
  const mesh=row(), original=inspect(mesh), originalRender=mesh.onBeforeRender;
  const camera=new PerspectiveCamera(60,1,.1,100);
  const light=new OrthographicCamera(-1,1,1,-1,.1,30);
  const batches=streetBatches();
  const clear=batches.add(mesh);
  batches.update(camera);
  const version=mesh.instanceMatrix.version;
  mesh.onBeforeRender(null,null,camera);
  assert.deepEqual(inspect(mesh),[0]);
  mesh.onAfterRender();
  assert.deepEqual(inspect(mesh),[0,-14,-7,7,14]);
  assert.equal(countStreetTriangles(mesh),60);
  batches.update(camera);
  assert.equal(mesh.instanceMatrix.version,version);
  camera.position.x=.02;
  batches.update(camera);
  assert.equal(mesh.instanceMatrix.version,version,'no upload until membership changes');

  light.position.x=-14;
  light.updateMatrixWorld();
  mesh.onBeforeShadow(null,mesh,camera,light);
  assert.deepEqual(inspect(mesh),[0,-14],'unseen caster is still available to the light');
  mesh.onAfterShadow();
  mesh.onBeforeRender(null,null,light);
  assert.equal(mesh.count,5);
  mesh.onAfterRender();
  light.position.x=40;
  light.updateMatrixWorld();
  mesh.onBeforeShadow(null,mesh,camera,light);
  assert.equal(mesh.count,0);
  mesh.onAfterShadow();
  assert.equal(mesh.count,5);

  const parent=new Group().add(mesh);
  parent.position.x=7;
  batches.update(camera);
  mesh.onBeforeRender(null,null,camera);
  assert.deepEqual(inspect(mesh),[-7]);
  mesh.onAfterRender();
  camera.rotation.y=Math.PI;
  batches.update(camera);
  mesh.onBeforeRender(null,null,camera);
  assert.equal(mesh.count,0);
  mesh.onAfterRender();
  light.position.x=21;
  batches.update(light);
  mesh.onBeforeRender(null,null,light);
  assert.deepEqual(inspect(mesh),[14]);
  mesh.onAfterRender();
  clear();
  assert.equal(mesh.onBeforeRender,originalRender);
  assert.deepEqual(inspect(mesh),original);
  assert.equal(countStreetTriangles(mesh),60);
});

test('the coast draws only intersecting bands without losing any in-frame vertices or changing the mesh',()=>{
  const ground=landscapeGeometry(true);
  const mesh=Object.assign(new Mesh(ground),walkTerrainRanges(ground));
  mesh.position.y=-.25;
  mesh.updateMatrixWorld();
  const camera=new PerspectiveCamera(70,.9,.1,127);
  const clip=new Matrix4(),p=new Vector3();
  const index=ground.index, positions=ground.attributes.position;
  assert.equal(ground.groups.reduce((a,g)=>a+g.count,0),index.count);
  for(const [x,y,z,dx,dz] of [[0,2,10,20,9],[82,2,9,79,42],[-151,3,19,-175,12],[132,11,103,144,71]]) {
    camera.position.set(x,y,z);
    camera.lookAt(dx,0,dz);
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    let drawn=0, hits=0;
    for(const group of ground.groups) {
      mesh.onBeforeRender(null,null,camera,ground,null,group);
      const {start,count}=ground.drawRange;
      assert.ok(start>=group.start && start+count<=group.start+group.count);
      drawn+=count;
      for(let i=group.start;i<group.start+group.count;i++) {
        p.fromBufferAttribute(positions,index.getX(i)).applyMatrix4(clip);
        if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1) continue;
        hits++;
        assert.ok(i>=start && i<start+count);
      }
      mesh.onAfterRender();
      assert.deepEqual(ground.drawRange,{start:0,count:Infinity});
    }
    assert.ok(hits>0 && drawn<index.count*.55);
  }
  assert.equal(ground.index,index);
  ground.dispose();
});
