import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';

// Keep the original attributes, materials, bounds and transforms. Each distinct
// GLB geometry needs only one alternate index, even with many chairs or cups.
function distantGeometry(full, index) {
  const low = new BufferGeometry();
  low.attributes = { ...full.attributes };
  low.setIndex(new BufferAttribute(index, 1));
  low.boundingBox = full.boundingBox?.clone() ?? null;
  low.boundingSphere = full.boundingSphere?.clone() ?? null;
  low.fullDetail = full;
  return low;
}

function fullRaycast(ray, hits) {
  const low = this.geometry;
  this.geometry = low.fullDetail;
  try { Mesh.prototype.raycast.call(this, ray, hits); }
  finally { this.geometry = low; }
}

function restore(mesh) {
  if (mesh.raycast !== fullRaycast) return;
  mesh.geometry = mesh.geometry.fullDetail;
  delete mesh.raycast;
}

function eligible(mesh, geometry) {
  return mesh.isFittedProp && !mesh.isSkinnedMesh && !mesh.isInstancedMesh &&
    (mesh.raycast === Mesh.prototype.raycast || mesh.raycast === fullRaycast) &&
    !Array.isArray(mesh.material) && !geometry.groups.length &&
    !Object.keys(geometry.morphAttributes).length && geometry.index?.count >= 6000 * 3 &&
    geometry.attributes.position.array instanceof Float32Array &&
    geometry.drawRange.start === 0 && geometry.drawRange.count >= geometry.index.count;
}

export function createStreetDetail(startWorker, invalidate) {
  const cache = new Map(), pending = [];
  const bounds = new Vector3(), scale = new Vector3();
  let props = new Map(), accessories = new Map(), worker, stopped = false, lastZoom;

  function stop() {
    stopped = true;
    worker?.terminate();
    pending.length = 0;
  }

  function next() {
    if (!pending.length) {
      worker.terminate();
      worker = null;
      invalidate();
      return;
    }
    // Limit memory to a single structured clone in flight. Never transfer
    // the live GLTFLoader buffers or make the first frame wait for the job.
    const full = pending[0], p = full.attributes.position;
    worker.postMessage({ indices: full.index.array, positions: p.array,
      stride: p.data?.stride ?? 3, offset: p.offset ?? 0 });
  }

  function refresh(root) {
    if (!root || stopped) return;
    const current = new Map(), small = new Map();
    root.traverse(mesh => {
      if (mesh.userData.accessorySpan && (mesh.visible || accessories.has(mesh))) {
        mesh.updateWorldMatrix(true, false);
        small.set(mesh, {
          center: new Vector3().setFromMatrixPosition(mesh.matrixWorld),
          size: mesh.userData.accessorySpan * mesh.matrixWorld.getMaxScaleOnAxis(),
        });
      }
      if (!mesh.isFittedProp) return;
      const full = mesh.geometry.fullDetail ?? mesh.geometry;
      if (!eligible(mesh, full)) return;
      if (!cache.has(full)) {
        cache.set(full, null);
        pending.push(full);
      }
      mesh.updateWorldMatrix(true, false);
      if (!full.boundingBox) full.computeBoundingBox();
      full.boundingBox.getSize(bounds).multiply(scale.setFromMatrixScale(mesh.matrixWorld));
      const center = full.boundingBox.getCenter(new Vector3()).applyMatrix4(mesh.matrixWorld);
      current.set(mesh, { full, center, size: Math.max(bounds.x, bounds.y, bounds.z) });
    });
    for (const mesh of props.keys()) if (!current.has(mesh)) restore(mesh);
    for (const node of accessories.keys()) if (!small.has(node)) node.visible = true;
    props = current;
    accessories = small;
    lastZoom = undefined;
    if (worker || !pending.length) return;
    try { worker = startWorker(); }
    catch { stop(); return; } // Worker unavailable: retain the complete scene.
    worker.onerror = stop;
    worker.onmessage = ({ data }) => {
      if (stopped) return;
      const full = pending.shift();
      if (data.length && data.length < full.index.count) {
        cache.set(full, distantGeometry(full, data));
        lastZoom = undefined;
      }
      next();
    };
    next();
  }

  function update(camera, height, walkingHeight = 0) {
    // The street camera has a single scale. Home has a perspective lens,
    // so use the near side of each prop to err towards more detail.
    const focal = height * camera.projectionMatrix.elements[5] / 2;
    if (camera.isOrthographicCamera && lastZoom === focal) return;
    lastZoom = camera.isOrthographicCamera ? focal : undefined;
    if (camera.isPerspectiveCamera) camera.updateMatrixWorld();
    // Coffee cups, potted herbs, cameras, etc. Keep the entire room at
    // nearby stops. In distant windows use the CSS-pixel footprint so an
    // automatic DPR change cannot make individual items flash in and out.
    for (const [node, { center, size }] of accessories) {
      if (!walkingHeight || !camera.isPerspectiveCamera) {
        node.visible = true;
        continue;
      }
      const depth = -bounds.copy(center).applyMatrix4(camera.matrixWorldInverse).z - size;
      const pixels = size * walkingHeight * camera.projectionMatrix.elements[5] / (2 * Math.max(depth, 1));
      if (depth < 42 || pixels > 7) node.visible = true;
      else if (depth > 48 && pixels < 6) node.visible = false;
    }
    for (const [mesh, { full, center, size }] of props) {
      const low = cache.get(full);
      if (!low) continue;
      const depth = camera.isPerspectiveCamera
        ? Math.max(camera.near, -bounds.copy(center).applyMatrix4(camera.matrixWorldInverse).z - size) : 1;
      const zoom = focal / depth;
      const pixels = size * zoom;
      if (pixels > 90 || zoom > 180) restore(mesh);
      else if (pixels < 74 && zoom < 155 && mesh.geometry === full) {
        mesh.geometry = low;
        mesh.raycast = fullRaycast;
      }
    }
  }

  function dispose() {
    stop();
    for (const mesh of props.keys()) restore(mesh);
    for (const low of cache.values()) if (low) {
      // Disposing a Three geometry normally releases every attribute buffer.
      // The loader owns these vertices, we own only the simplified index.
      low.attributes = {};
      low.dispose();
    }
    cache.clear();
    props.clear();
    for (const node of accessories.keys()) node.visible = true;
    accessories.clear();
  }
  return { refresh, update, dispose };
}
