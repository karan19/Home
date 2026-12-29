import test from 'node:test';
import assert from 'node:assert/strict';
import { Line3, Vector3 } from 'three';
import { planting } from '../src/street/planting.js';
import { hedgeGeometry, rootGeometry, treeGeometry } from '../src/street/treeGeometry.js';
import { road, routeTo } from '../src/street/plan.js';

const { groups, bushes, roots } = planting();
const kinds = [...new Set(groups.map(group => group.kind))];
const forms = Object.fromEntries(kinds.map(kind => [kind,treeGeometry(kind)]));

test('the 109 trees share their transforms from the roots to the canopy and leave the walks clear', () => {
  const trunk = groups.flatMap(group => group.wood);
  assert.equal(trunk.length,109);
  assert.equal(new Set(trunk.map(([x,,z]) => x+','+z)).size,trunk.length);
  const pose = item => [...item.slice(0,6),item[7]];
  assert.deepEqual(trunk.map(pose),groups.flatMap(group => group.leaves).map(pose));
  assert.deepEqual(trunk.map(pose).sort(),roots.map(pose).sort());
  const walks = ['office','gym','cafe'].flatMap(id => {
    const points=routeTo(id).map(([x,z]) => new Vector3(x,0,z));
    return points.slice(1).map((p,i) => new Line3(points[i],p));
  });
  for (const [x,,z] of [...trunk,...bushes]) {
    assert.ok(z < road.near || z > road.far);
    const base = new Vector3(x,0,z);
    for (const line of walks) {
      const nearest = line.closestPointToPoint(base,true,new Vector3());
      assert.ok(base.distanceTo(nearest) > .85, 'plant too close to walk at '+[x,z]);
    }
  }
});

test('rebuilding a street reproduces the same branching, with separate leaf and bark UVs', () => {
  assert.deepEqual(planting(),{groups,bushes,roots});
  for (const kind of kinds) {
    const { wood, leaves } = forms[kind];
    const again = treeGeometry(kind);
    for (const part of ['wood','leaves']) {
      assert.deepEqual(forms[kind][part].attributes.position.array,again[part].attributes.position.array);
    }
    leaves.computeBoundingBox();
    assert.ok(leaves.boundingBox.max.y > .92 && leaves.boundingBox.max.y < 1.12);
    assert.ok(leaves.boundingBox.min.y > (kind==='pine' ? .08 : .34));
    assert.ok(leaves.attributes.uv.array.every(x => x >= 0 && x <= 1));
    assert.ok(wood.attributes.uv.array.some(x => x > 1));
  }
});

test('instanced planting stays within its geometry budget with valid normals and texture coordinates', () => {
  const hedge=hedgeGeometry(), root=rootGeometry();
  let tris = (hedge.index.count*bushes.length + root.index.count*roots.length)/3;
  for (const {kind,wood,leaves} of groups) {
    tris += (forms[kind].wood.index.count*wood.length + forms[kind].leaves.index.count*leaves.length)/3;
  }
  assert.ok(tris < 180000);
  assert.ok(groups.length*2+2 <= 18);
  for (const geometry of [hedge,root,...Object.values(forms).flatMap(pair=>[pair.wood,pair.leaves])]) {
    const {position,normal,uv,color}=geometry.attributes;
    for (const data of [position,normal,uv,color]) {
      assert.equal(data.count,position.count);
      assert.ok(data.array.every(Number.isFinite));
    }
    assert.ok(geometry.index.array.every(i => i < position.count));
    for (let i=0; i<normal.count; i++) {
      assert.ok(new Vector3().fromBufferAttribute(normal,i).length()>.999);
      if (geometry === root) assert.ok(normal.getY(i)>.9);
    }
  }
});
